"use server";

import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import { requireActiveMembership, requireUser } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import type { Question } from "@/lib/applications/types";
import type { Json } from "@/types/database.types";

export type ImportRow = Record<string, string>;
// CSV header -> "ignore" | "applicant_name" | "applicant_email" | "applicant_dob" | a question id
export type ApplicationImportMapping = Record<string, string>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeYesNo(value: string): string {
  const v = value.trim().toLowerCase();
  if (["yes", "y", "true", "1"].includes(v)) return "yes";
  if (["no", "n", "false", "0"].includes(v)) return "no";
  return v;
}

/**
 * Bulk-imports a CSV of past/external application-style answers (e.g. a
 * historical Google Forms export shaped like this form's questions) as real
 * `applications` rows against this form, pre-accepted — this is historical
 * roster data, not a live pending review, so there's no decision email and
 * no guardian-confirmation gate. Accepting them reuses the exact same
 * minimal participant-creation step decideApplication() does on a normal
 * accept, so the rich per-question answers (phone, dietary, etc.) stay
 * exactly where a normal applicant's do — viewable through the existing
 * Responses views, dietary/health routed through application_sensitive_data
 * — rather than inventing a second, less-protected storage path on
 * `participants` itself.
 */
export async function importApplicationResponses(
  formId: string,
  rows: ImportRow[],
  mapping: ApplicationImportMapping,
): Promise<{ inserted: number; skipped: number; warnings: string[] }> {
  const membership = await requireActiveMembership();
  const user = await requireUser();
  const supabase = await createClient();

  const { data: form } = await supabase
    .from("application_forms")
    .select("org_id, exchange_id, kind, questions, requires_guardian_consent_under_age")
    .eq("id", formId)
    .maybeSingle();
  if (!form) return { inserted: 0, skipped: rows.length, warnings: ["Form not found."] };
  if (form.kind !== "application") {
    return { inserted: 0, skipped: rows.length, warnings: ["Only application-kind forms can be imported this way."] };
  }

  const { data: exchange } = await supabase
    .from("exchanges")
    .select("start_date")
    .eq("id", form.exchange_id)
    .maybeSingle();

  const questions = ((form.questions as unknown as Question[]) ?? []).filter((q) => q.type !== "page_break");
  const questionById = new Map(questions.map((q) => [q.id, q]));

  const warnings: string[] = [];
  let skipped = 0;

  type Pending = {
    applicant_name: string;
    applicant_email: string;
    applicant_dob: string | null;
    is_minor: boolean;
    answers: Record<string, Json>;
    sensitive: { dietary_info?: string; health_accessibility?: string };
  };
  const pending: Pending[] = [];

  rows.forEach((row, i) => {
    let name = "";
    let email = "";
    let dob: string | null = null;
    const answers: Record<string, Json> = {};
    const sensitive: { dietary_info?: string; health_accessibility?: string } = {};

    for (const [header, target] of Object.entries(mapping)) {
      const raw = row[header]?.trim();
      if (!raw || target === "ignore") continue;

      if (target === "applicant_name") {
        name = raw;
      } else if (target === "applicant_email") {
        email = raw;
      } else if (target === "applicant_dob") {
        const parsed = new Date(raw);
        if (!Number.isNaN(parsed.getTime())) dob = parsed.toISOString().slice(0, 10);
      } else {
        const question = questionById.get(target);
        if (!question) continue;
        if (question.type === "dietary") sensitive.dietary_info = raw;
        else if (question.type === "health_accessibility") sensitive.health_accessibility = raw;
        else if (question.type === "yes_no") answers[question.id] = normalizeYesNo(raw);
        else if (question.type === "number") {
          const num = Number(raw);
          answers[question.id] = Number.isNaN(num) ? raw : num;
        } else {
          // Best-effort for every other type (short/long text, single/multi
          // choice, rating, phone, date, ranking) — stored as the raw string
          // rather than re-running the public form's strict validation,
          // since this is already-real external data, not a live submission
          // to police. Worst case it displays as plain text in Responses.
          answers[question.id] = raw;
        }
      }
    }

    if (!name) {
      skipped++;
      warnings.push(`Row ${i + 2}: no name mapped, skipped.`);
      return;
    }
    if (!email || !EMAIL_RE.test(email)) {
      skipped++;
      warnings.push(`Row ${i + 2}: missing or invalid email, skipped.`);
      return;
    }

    let isMinor = false;
    if (dob && exchange?.start_date) {
      const d = new Date(dob);
      const ref = new Date(exchange.start_date);
      let age = ref.getFullYear() - d.getFullYear();
      const hadBirthday =
        ref.getMonth() > d.getMonth() || (ref.getMonth() === d.getMonth() && ref.getDate() >= d.getDate());
      if (!hadBirthday) age -= 1;
      isMinor = age < (form.requires_guardian_consent_under_age ?? 18);
    }

    pending.push({
      applicant_name: name,
      applicant_email: email,
      applicant_dob: dob,
      is_minor: isMinor,
      answers,
      sensitive,
    });
  });

  if (pending.length === 0) {
    return { inserted: 0, skipped, warnings };
  }

  const { data: inserted, error } = await supabase
    .from("applications")
    .insert(
      pending.map((p) => ({
        org_id: form.org_id,
        exchange_id: form.exchange_id,
        application_form_id: formId,
        status: "accepted" as const,
        answers: p.answers as unknown as Json,
        applicant_name: p.applicant_name,
        applicant_email: p.applicant_email,
        applicant_dob: p.applicant_dob,
        is_minor: p.is_minor,
        status_token: randomUUID(),
        reviewed_by: user.id,
        reviewed_at: new Date().toISOString(),
        decision_notes: "Imported from CSV.",
      })),
    )
    .select("id");

  if (error || !inserted) {
    console.error("[importApplicationResponses]", error);
    return { inserted: 0, skipped: rows.length, warnings: [`Import failed: ${error?.message}`] };
  }

  const sensitiveRows = pending
    .map((p, i) => ({ application_id: inserted[i]?.id, org_id: form.org_id, ...p.sensitive }))
    .filter((s): s is { application_id: string; org_id: string; dietary_info?: string; health_accessibility?: string } =>
      Boolean(s.application_id && (s.dietary_info || s.health_accessibility)),
    );
  if (sensitiveRows.length > 0) {
    const { error: sensitiveError } = await supabase.from("application_sensitive_data").insert(sensitiveRows);
    if (sensitiveError) console.error("[importApplicationResponses] sensitive data", sensitiveError);
  }

  const { error: participantError } = await supabase.from("participants").insert(
    pending.map((p) => ({
      org_id: membership.orgId,
      exchange_id: form.exchange_id,
      full_name: p.applicant_name,
      email: p.applicant_email,
    })),
  );
  if (participantError) console.error("[importApplicationResponses] participants", participantError);

  revalidatePath(`/exchanges/${form.exchange_id}/forms/${formId}/responses`);
  revalidatePath(`/exchanges/${form.exchange_id}/participants`);
  revalidatePath("/participants");

  return { inserted: pending.length, skipped, warnings };
}
