"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { ParticipantSchema, type FormState } from "@/lib/validation";
import { isWithinExchangeWindow, ARRIVAL_BUFFER_DAYS } from "@/lib/utils/dates";
import type { Database } from "@/types/database.types";
import type { SupabaseClient } from "@supabase/supabase-js";

type ParticipantInsert = Database["public"]["Tables"]["participants"]["Insert"];

const PARTICIPANT_FIELDS = [
  "full_name",
  "country",
  "email",
  "phone",
  "role",
  "arrival_at",
  "departure_at",
  "notes",
] as const;

function parseParticipantForm(formData: FormData) {
  return ParticipantSchema.safeParse({
    full_name: formData.get("full_name"),
    country: formData.get("country") || undefined,
    email: formData.get("email") || undefined,
    phone: formData.get("phone") || undefined,
    role: formData.get("role"),
    arrival_at: formData.get("arrival_at") || undefined,
    departure_at: formData.get("departure_at") || undefined,
    notes: formData.get("notes") || undefined,
  });
}

/** Echo submitted values back so a failed form can repopulate instead of going blank. */
function echoValues(formData: FormData): Record<string, string> {
  return Object.fromEntries(
    PARTICIPANT_FIELDS.map((f) => [f, String(formData.get(f) ?? "")]),
  );
}

async function getExchangeDates(supabase: SupabaseClient<Database>, exchangeId: string) {
  const { data } = await supabase
    .from("exchanges")
    .select("start_date, end_date")
    .eq("id", exchangeId)
    .maybeSingle();
  return data;
}

/** Returns field-level errors for arrival_at/departure_at outside the exchange's window, or null if fine. */
function checkArrivalWindow(
  values: { arrival_at?: string; departure_at?: string },
  exchange: { start_date: string; end_date: string },
): Record<string, string[]> | null {
  const errors: Record<string, string[]> = {};
  const rangeMsg = `Must be within ${ARRIVAL_BUFFER_DAYS} days of the exchange dates (${exchange.start_date} to ${exchange.end_date}).`;

  if (values.arrival_at && !isWithinExchangeWindow(values.arrival_at, exchange.start_date, exchange.end_date)) {
    errors.arrival_at = [rangeMsg];
  }
  if (
    values.departure_at &&
    !isWithinExchangeWindow(values.departure_at, exchange.start_date, exchange.end_date)
  ) {
    errors.departure_at = [rangeMsg];
  }
  return Object.keys(errors).length > 0 ? errors : null;
}

export async function createParticipant(
  exchangeId: string,
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  const membership = await requireActiveMembership();

  const validated = parseParticipantForm(formData);
  if (!validated.success) {
    return {
      errors: validated.error.flatten().fieldErrors as Record<string, string[]>,
      values: echoValues(formData),
    };
  }

  const supabase = await createClient();

  const exchange = await getExchangeDates(supabase, exchangeId);
  if (exchange) {
    const windowErrors = checkArrivalWindow(validated.data, exchange);
    if (windowErrors) return { errors: windowErrors, values: echoValues(formData) };
  }

  const { email, ...rest } = validated.data;
  const { error } = await supabase.from("participants").insert({
    ...rest,
    email: email || null,
    org_id: membership.orgId,
    exchange_id: exchangeId,
  });

  if (error) {
    console.error("[createParticipant]", error);
    return { message: "Could not add participant. Try again.", values: echoValues(formData) };
  }

  revalidatePath(`/exchanges/${exchangeId}/participants`);
  return { ok: true };
}

export async function updateParticipant(
  participantId: string,
  exchangeId: string,
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireActiveMembership();

  const validated = parseParticipantForm(formData);
  if (!validated.success) {
    return {
      errors: validated.error.flatten().fieldErrors as Record<string, string[]>,
      values: echoValues(formData),
    };
  }

  const supabase = await createClient();

  const exchange = await getExchangeDates(supabase, exchangeId);
  if (exchange) {
    const windowErrors = checkArrivalWindow(validated.data, exchange);
    if (windowErrors) return { errors: windowErrors, values: echoValues(formData) };
  }

  const { email, ...rest } = validated.data;
  const { error } = await supabase
    .from("participants")
    .update({ ...rest, email: email || null })
    .eq("id", participantId);

  if (error) {
    console.error("[updateParticipant]", error);
    return { message: "Could not save changes. Try again.", values: echoValues(formData) };
  }

  revalidatePath(`/exchanges/${exchangeId}/participants`);
  return { message: "Saved.", ok: true, values: echoValues(formData) };
}

/**
 * Separate from the main form's `notes` field, which CSV import also writes
 * into — this one is never touched by import, only by staff typing directly
 * here, so re-importing a roster can't silently overwrite someone's opinion.
 */
export async function saveParticipantStaffNotes(
  participantId: string,
  exchangeId: string,
  staffNotes: string,
) {
  await requireActiveMembership();
  const supabase = await createClient();

  const { error } = await supabase
    .from("participants")
    .update({ staff_notes: staffNotes || null })
    .eq("id", participantId);

  if (error) {
    console.error("[saveParticipantStaffNotes]", error);
    return { error: "Could not save." };
  }

  revalidatePath(`/exchanges/${exchangeId}/participants/${participantId}`);
  return { ok: true };
}

export async function deleteParticipant(participantId: string, exchangeId: string) {
  await requireActiveMembership();

  const supabase = await createClient();
  await supabase.from("participants").delete().eq("id", participantId);

  revalidatePath(`/exchanges/${exchangeId}/participants`);
  revalidatePath("/participants");
  // Back to the global list, not the exchange's own tab — the detail page
  // this is called from isn't nested under the exchange section anymore.
  redirect("/participants");
}

const KNOWN_FIELDS = new Set([
  "full_name",
  "country",
  "email",
  "phone",
  "role",
  "arrival_at",
  "departure_at",
  "notes",
]);

// Only accept unambiguous ISO-ish datetimes here. Formats like "10/1/2026" are
// genuinely ambiguous (month/day order varies by locale) — guessing wrong would
// silently put someone's arrival on the wrong day, which is worse than just
// asking the organizer to fix it by hand. Anything else lands in custom_fields
// instead, so the value is never lost, just not auto-applied.
const ISO_DATETIME_RE = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2})?$/;

export type ImportRow = Record<string, string>;
export type ImportMapping = Record<string, string>; // csv header -> target field | "custom" | "ignore"

export async function importParticipants(
  exchangeId: string,
  rows: ImportRow[],
  mapping: ImportMapping,
): Promise<{ inserted: number; skipped: number; warnings: string[] }> {
  const membership = await requireActiveMembership();
  const supabase = await createClient();
  const exchange = await getExchangeDates(supabase, exchangeId);

  const warnings: string[] = [];
  let skipped = 0;

  const toInsert: ParticipantInsert[] = [];

  rows.forEach((row, i) => {
    const record: Record<string, unknown> = {
      org_id: membership.orgId,
      exchange_id: exchangeId,
      custom_fields: {} as Record<string, string>,
    };
    const customFields = record.custom_fields as Record<string, string>;

    for (const [header, target] of Object.entries(mapping)) {
      const value = row[header]?.trim();
      if (!value || target === "ignore") continue;

      if (target === "custom") {
        customFields[header] = value;
      } else if (target === "arrival_at" || target === "departure_at") {
        const isoValue = value.replace(" ", "T");
        if (!ISO_DATETIME_RE.test(value)) {
          customFields[header] = value;
          warnings.push(
            `Row ${i + 2}: "${header}" value "${value}" isn't in an unambiguous date format — kept as a custom field, set it manually.`,
          );
        } else if (exchange && !isWithinExchangeWindow(isoValue, exchange.start_date, exchange.end_date)) {
          customFields[header] = value;
          warnings.push(
            `Row ${i + 2}: "${header}" value "${value}" is too far from the exchange dates (${exchange.start_date} to ${exchange.end_date}) — kept as a custom field, check it manually.`,
          );
        } else {
          record[target] = isoValue;
        }
      } else if (KNOWN_FIELDS.has(target)) {
        record[target] = value;
      }
    }

    if (!record.full_name) {
      skipped++;
      warnings.push(`Row ${i + 2}: no name mapped, skipped.`);
      return;
    }
    if (!record.role) record.role = "participant";
    toInsert.push(record as unknown as ParticipantInsert);
  });

  if (toInsert.length === 0) {
    return { inserted: 0, skipped, warnings };
  }

  const { error } = await supabase.from("participants").insert(toInsert);
  if (error) {
    console.error("[importParticipants]", error);
    return { inserted: 0, skipped: rows.length, warnings: [`Import failed: ${error.message}`] };
  }

  revalidatePath(`/exchanges/${exchangeId}/participants`);
  return { inserted: toInsert.length, skipped, warnings };
}
