"use server";

import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import { requireActiveMembership, requireUser } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Question } from "@/lib/applications/types";
import {
  sendApplicationReceivedEmail,
  sendGuardianConsentEmail,
  sendApplicationDecisionEmail,
} from "@/lib/email/resend";
import type { Json } from "@/types/database.types";

const MAX_DOC_SIZE_BYTES = 10 * 1024 * 1024;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type SubmitApplicationResult = {
  error?: string;
  fieldErrors?: Record<string, string>;
  statusToken?: string;
  isMinor?: boolean;
};

/**
 * Public, unauthenticated submission. Runs via the service-role client —
 * exactly the submitResponse() precedent in lib/actions/live-sessions.ts:
 * an anonymous applicant has no Supabase session for RLS to check, so
 * authorization (form is open, required fields present, minors have a
 * guardian) is reimplemented here in plain code instead.
 */
export async function submitApplication(
  formId: string,
  formData: FormData,
): Promise<SubmitApplicationResult> {
  // Honeypot: real users never see or fill this field (hidden via CSS in
  // ApplicationFormView). Pretend success so bots don't learn to avoid it.
  if (String(formData.get("website") ?? "").trim() !== "") {
    return { statusToken: randomUUID() };
  }

  const admin = createAdminClient();

  const { data: form } = await admin
    .from("application_forms")
    .select("id, org_id, exchange_id, questions, is_open, closes_at, kind, requires_guardian_consent_under_age")
    .eq("id", formId)
    .maybeSingle();

  const isPastDeadline = !!form?.closes_at && new Date(form.closes_at) <= new Date();
  if (!form || !form.is_open || isPastDeadline) {
    return { error: "This form isn't open right now." };
  }
  const exchangeId = form.exchange_id;
  const isGeneric = form.kind === "generic";

  const { data: exchange } = await admin
    .from("exchanges")
    .select("start_date")
    .eq("id", exchangeId)
    .maybeSingle();
  if (!exchange) return { error: "Exchange not found." };

  const fieldErrors: Record<string, string> = {};
  let applicantFirstName = "";
  let applicantSurname = "";
  let applicantName = "";
  let applicantEmail = "";
  let applicantDob = "";

  // Generic forms (just collect + show responses) skip the applicant
  // identity block entirely — no name/email/DOB required, no guardian flow.
  if (!isGeneric) {
    applicantFirstName = String(formData.get("applicant_first_name") ?? "").trim();
    applicantSurname = String(formData.get("applicant_surname") ?? "").trim();
    applicantName = `${applicantFirstName} ${applicantSurname}`.trim();
    applicantEmail = String(formData.get("applicant_email") ?? "").trim();
    applicantDob = String(formData.get("applicant_dob") ?? "").trim();

    if (!applicantFirstName) fieldErrors.applicant_first_name = "Your first name is required.";
    if (!applicantSurname) fieldErrors.applicant_surname = "Your surname is required.";
    if (!applicantEmail || !EMAIL_RE.test(applicantEmail)) {
      fieldErrors.applicant_email = "A valid email is required.";
    }
    if (!applicantDob || Number.isNaN(Date.parse(applicantDob))) {
      fieldErrors.applicant_dob = "Date of birth is required.";
    }

    // Cheap per-email spam guard — no new infrastructure, just a count query.
    if (applicantEmail) {
      const { count } = await admin
        .from("applications")
        .select("id", { count: "exact", head: true })
        .eq("application_form_id", form.id)
        .eq("applicant_email", applicantEmail)
        .gte("created_at", new Date(Date.now() - 60 * 60 * 1000).toISOString());
      if ((count ?? 0) >= 5) {
        fieldErrors.applicant_email = "Too many submissions from this email recently. Try again later.";
      }
    }
  }

  const questions = ((form.questions as unknown as Question[]) ?? []).filter(Boolean);
  const answers: Record<string, Json> = {};
  const sensitive: { dietary_info?: string; health_accessibility?: string } = {};
  const pendingUploads: { question: Extract<Question, { type: "file_upload" }>; file: File }[] = [];

  for (const q of questions) {
    const fieldKey = `q_${q.id}`;

    // Layout marker only — never validated, never stored.
    if (q.type === "page_break") continue;

    // A hidden (visibleIf-not-satisfied) question is never required and
    // never stored, regardless of whatever value the client submitted for
    // it — the client already doesn't render it, but a server-side skip is
    // needed too since a tampered request could still include a value.
    if (q.visibleIf && String(answers[q.visibleIf.questionId] ?? "") !== q.visibleIf.equals) {
      continue;
    }

    if (q.type === "file_upload") {
      const raw = formData.get(fieldKey);
      if (raw instanceof File && raw.size > 0) {
        if (raw.size > MAX_DOC_SIZE_BYTES) {
          fieldErrors[fieldKey] = "File is too large (max 10MB).";
        } else {
          pendingUploads.push({ question: q, file: raw });
        }
      } else if (q.required) {
        fieldErrors[fieldKey] = "This document is required.";
      }
      continue;
    }

    if (q.type === "multi_choice") {
      const values = formData.getAll(fieldKey).map(String).filter(Boolean);
      if (q.required && values.length === 0) fieldErrors[fieldKey] = "This field is required.";
      answers[q.id] = values;
      continue;
    }

    if (q.type === "ranking") {
      const validOptions = q.options.filter(Boolean);
      let order: string[] = [];
      try {
        order = JSON.parse(String(formData.get(fieldKey) ?? "[]"));
      } catch {
        order = [];
      }
      const isValidPermutation =
        Array.isArray(order) &&
        order.length === validOptions.length &&
        [...order].sort().join("\u0000") === [...validOptions].sort().join("\u0000");
      if (q.required && !isValidPermutation) {
        fieldErrors[fieldKey] = "Please order all the options.";
        continue;
      }
      answers[q.id] = isValidPermutation ? order : [];
      continue;
    }

    const value = String(formData.get(fieldKey) ?? "").trim();
    if (q.required && !value) {
      fieldErrors[fieldKey] = "This field is required.";
      continue;
    }

    if (q.type === "number" && value) {
      const num = Number(value);
      if (Number.isNaN(num)) {
        fieldErrors[fieldKey] = "Please enter a valid number.";
        continue;
      }
      if (q.min !== undefined && num < q.min) {
        fieldErrors[fieldKey] = `Must be at least ${q.min}.`;
        continue;
      }
      if (q.max !== undefined && num > q.max) {
        fieldErrors[fieldKey] = `Must be at most ${q.max}.`;
        continue;
      }
      answers[q.id] = num;
      continue;
    }

    if (q.type === "phone" && value) {
      if (!/^[+\d][\d\s().-]{5,20}$/.test(value)) {
        fieldErrors[fieldKey] = "Please enter a valid phone number.";
        continue;
      }
      answers[q.id] = value;
      continue;
    }

    if (q.type === "rating" && value) {
      const num = Number(value);
      if (Number.isNaN(num) || num < 1 || num > q.scale) {
        fieldErrors[fieldKey] = "Please select a valid rating.";
        continue;
      }
      answers[q.id] = num;
      continue;
    }

    if (q.type === "dietary") {
      if (value) sensitive.dietary_info = value;
    } else if (q.type === "health_accessibility") {
      if (value) sensitive.health_accessibility = value;
    } else {
      answers[q.id] = value;
    }
  }

  // Only require the separate sensitive-data consent when sensitive data was
  // actually captured this submission — a dietary/health question hidden by
  // a visibleIf condition the applicant didn't trigger shouldn't force it.
  const hasSensitiveAnswer = !!(sensitive.dietary_info || sensitive.health_accessibility);
  if (formData.get("consent_general") !== "on") {
    fieldErrors.consent_general = "You must agree to the data processing terms to apply.";
  }
  if (hasSensitiveAnswer && formData.get("consent_sensitive") !== "on") {
    fieldErrors.consent_sensitive =
      "Separate consent is required to share health/dietary/accessibility information.";
  }

  // Age is computed against the exchange's own start date (how old the
  // applicant will be *during* the exchange), not today. Generic forms have
  // no DOB field at all, so there's no minor/guardian concept for them.
  let isMinor = false;
  let guardianName = "";
  let guardianEmail = "";
  let guardianRelationship = "";
  if (!isGeneric) {
    if (applicantDob && !Number.isNaN(Date.parse(applicantDob))) {
      const dob = new Date(applicantDob);
      const ref = new Date(exchange.start_date);
      let age = ref.getFullYear() - dob.getFullYear();
      const hadBirthday =
        ref.getMonth() > dob.getMonth() || (ref.getMonth() === dob.getMonth() && ref.getDate() >= dob.getDate());
      if (!hadBirthday) age -= 1;
      isMinor = age < form.requires_guardian_consent_under_age;
    }

    guardianName = String(formData.get("guardian_name") ?? "").trim();
    guardianEmail = String(formData.get("guardian_email") ?? "").trim();
    guardianRelationship = String(formData.get("guardian_relationship") ?? "").trim();
    if (isMinor) {
      if (!guardianName) fieldErrors.guardian_name = "A parent/guardian name is required for minors.";
      if (!guardianEmail || !EMAIL_RE.test(guardianEmail)) {
        fieldErrors.guardian_email = "A valid parent/guardian email is required.";
      }
      if (!guardianRelationship) fieldErrors.guardian_relationship = "Relationship to applicant is required.";
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { fieldErrors };
  }

  const statusToken = randomUUID();
  const guardianConsentToken = isMinor ? randomUUID() : null;
  const status = isMinor ? "pending_guardian_confirmation" : "submitted";

  const { data: application, error } = await admin
    .from("applications")
    .insert({
      org_id: form.org_id,
      exchange_id: exchangeId,
      application_form_id: form.id,
      status,
      answers: answers as unknown as Json,
      applicant_name: isGeneric ? null : applicantName,
      applicant_email: isGeneric ? null : applicantEmail,
      applicant_dob: isGeneric ? null : applicantDob,
      is_minor: isMinor,
      status_token: statusToken,
      guardian_name: isMinor ? guardianName : null,
      guardian_email: isMinor ? guardianEmail : null,
      guardian_relationship: isMinor ? guardianRelationship : null,
      guardian_consent_token: guardianConsentToken,
    })
    .select("id")
    .single();

  if (error || !application) {
    console.error("[submitApplication]", error);
    return { error: "Could not submit your application. Please try again." };
  }

  if (sensitive.dietary_info || sensitive.health_accessibility) {
    await admin.from("application_sensitive_data").insert({
      application_id: application.id,
      org_id: form.org_id,
      dietary_info: sensitive.dietary_info ?? null,
      health_accessibility: sensitive.health_accessibility ?? null,
    });
  }

  for (const { question, file } of pendingUploads) {
    const storagePath = `${form.org_id}/${exchangeId}/${application.id}/${randomUUID()}-${file.name}`;
    const { error: uploadError } = await admin.storage
      .from("application-documents")
      .upload(storagePath, file, { contentType: file.type || undefined });
    if (uploadError) {
      console.error("[submitApplication] upload error:", uploadError);
      continue; // The application itself still succeeds; staff can follow up for a re-upload.
    }
    await admin.from("application_documents").insert({
      application_id: application.id,
      org_id: form.org_id,
      question_id: question.id,
      document_type: question.documentType,
      storage_path: storagePath,
      file_name: file.name,
      mime_type: file.type || null,
      size_bytes: file.size,
    });
  }

  // Generic forms just collect responses — no applicant identity, so no
  // status-check or guardian-consent email makes sense to send.
  if (!isGeneric) {
    try {
      if (isMinor && guardianConsentToken) {
        await sendGuardianConsentEmail({ to: guardianEmail, applicantName, confirmToken: guardianConsentToken });
      } else {
        await sendApplicationReceivedEmail({ to: applicantEmail, statusToken });
      }
    } catch (emailError) {
      console.error("[submitApplication] email failed:", emailError);
      // Application is saved regardless — email is best-effort, same convention as sendInviteEmail.
    }
  }

  return { statusToken, isMinor };
}

export async function getGuardianConsentPreview(token: string) {
  const admin = createAdminClient();
  const { data } = await admin
    .from("applications")
    .select("applicant_name, status")
    .eq("guardian_consent_token", token)
    .maybeSingle();
  return data;
}

/**
 * Requires an actual click (called from a client button, not on page load) —
 * a bare GET-based confirm link would get silently "clicked" by email
 * security scanners that pre-fetch links, which is an unacceptable way to
 * record a guardian's consent.
 */
export async function confirmGuardianConsent(token: string): Promise<{ ok: boolean; message: string }> {
  const admin = createAdminClient();

  const { data: application } = await admin
    .from("applications")
    .select("id, status, applicant_email, status_token")
    .eq("guardian_consent_token", token)
    .maybeSingle();

  if (!application) {
    return { ok: false, message: "This confirmation link is invalid or has already been used." };
  }
  if (application.status !== "pending_guardian_confirmation") {
    return { ok: true, message: "This application has already been confirmed." };
  }

  const { error } = await admin
    .from("applications")
    .update({ status: "submitted", guardian_consent_confirmed_at: new Date().toISOString() })
    .eq("id", application.id);

  if (error) {
    console.error("[confirmGuardianConsent]", error);
    return { ok: false, message: "Could not confirm consent. Please try again or contact the organizer." };
  }

  if (application.applicant_email) {
    try {
      await sendApplicationReceivedEmail({ to: application.applicant_email, statusToken: application.status_token });
    } catch (emailError) {
      console.error("[confirmGuardianConsent] email failed:", emailError);
    }
  }

  return { ok: true, message: "Thank you — the application has been confirmed and submitted for review." };
}

export async function getApplicationStatus(token: string) {
  const admin = createAdminClient();
  const { data } = await admin
    .from("applications")
    .select("applicant_name, status, submitted_at, decision_notes")
    .eq("status_token", token)
    .maybeSingle();
  return data;
}

// --- Staff-facing (authenticated, org-scoped) ---

async function revalidateResponsePaths(supabase: Awaited<ReturnType<typeof createClient>>, applicationId: string) {
  const { data: application } = await supabase
    .from("applications")
    .select("exchange_id, application_form_id")
    .eq("id", applicationId)
    .maybeSingle();
  if (!application) return;
  const base = `/exchanges/${application.exchange_id}/forms/${application.application_form_id}/responses`;
  revalidatePath(`${base}/list`);
  revalidatePath(`${base}/individual`);
}

export async function setApplicationFlag(applicationId: string, flagged: boolean) {
  await requireActiveMembership();
  const supabase = await createClient();
  await supabase.from("applications").update({ flagged }).eq("id", applicationId);
  await revalidateResponsePaths(supabase, applicationId);
}

/**
 * Saves a note without deciding — decideApplication() also writes
 * decision_notes, but only alongside an accept/reject. This lets staff jot
 * something down while still triaging.
 */
export async function saveApplicationNotes(applicationId: string, notes: string) {
  await requireActiveMembership();
  const supabase = await createClient();
  await supabase
    .from("applications")
    .update({ decision_notes: notes.trim() || null })
    .eq("id", applicationId);
  await revalidateResponsePaths(supabase, applicationId);
}

export async function revealSensitiveData(applicationId: string) {
  const membership = await requireActiveMembership();
  if (membership.role !== "owner" && membership.role !== "admin") {
    return { error: "Only owners and admins can view sensitive applicant data." };
  }
  const user = await requireUser();
  const supabase = await createClient();

  const { data } = await supabase
    .from("application_sensitive_data")
    .select("dietary_info, health_accessibility")
    .eq("application_id", applicationId)
    .maybeSingle();

  await supabase.from("application_access_log").insert({
    application_id: applicationId,
    org_id: membership.orgId,
    actor_user_id: user.id,
    action: "viewed_sensitive",
  });

  return { data: data ?? { dietary_info: null, health_accessibility: null } };
}

export async function decideApplication(applicationId: string, decision: "accepted" | "rejected", notes: string) {
  const membership = await requireActiveMembership();
  const user = await requireUser();
  const supabase = await createClient();

  const { data: application } = await supabase
    .from("applications")
    .select("exchange_id, application_form_id, applicant_name, applicant_email")
    .eq("id", applicationId)
    .maybeSingle();
  if (!application) return { error: "Application not found." };

  const { error } = await supabase
    .from("applications")
    .update({
      status: decision,
      decision_notes: notes.trim() || null,
      reviewed_by: user.id,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", applicationId);

  if (error) {
    console.error("[decideApplication]", error);
    return { error: "Could not save the decision." };
  }

  await supabase.from("application_access_log").insert({
    application_id: applicationId,
    org_id: membership.orgId,
    actor_user_id: user.id,
    action: "decision_made",
  });

  // Only application-kind forms have an applicant identity to create a
  // participant from or email a decision to — the UI never exposes Accept/
  // Decline for a generic form, but guard anyway since these columns are
  // nullable at the schema level now.
  if (decision === "accepted" && application.applicant_name && application.applicant_email) {
    await supabase.from("participants").insert({
      org_id: membership.orgId,
      exchange_id: application.exchange_id,
      full_name: application.applicant_name,
      email: application.applicant_email,
    });
  }

  if (application.applicant_email && application.applicant_name) {
    try {
      await sendApplicationDecisionEmail({
        to: application.applicant_email,
        applicantName: application.applicant_name,
        decision,
      });
    } catch (emailError) {
      console.error("[decideApplication] email failed:", emailError);
    }
  }

  const responsesBase = `/exchanges/${application.exchange_id}/forms/${application.application_form_id}/responses`;
  revalidatePath(responsesBase);
  revalidatePath(`${responsesBase}/list`);
  revalidatePath(`${responsesBase}/individual`);
  if (decision === "accepted") revalidatePath(`/exchanges/${application.exchange_id}/participants`);

  return { ok: true };
}
