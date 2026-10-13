"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireActiveMembership, requireUser } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { ExchangeSchema, type FormState } from "@/lib/validation";

function parseExchangeForm(formData: FormData) {
  return ExchangeSchema.safeParse({
    name: formData.get("name"),
    location: formData.get("location") || undefined,
    country: formData.get("country") || undefined,
    start_date: formData.get("start_date"),
    end_date: formData.get("end_date"),
  });
}

export async function createExchange(
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  const membership = await requireActiveMembership();
  const user = await requireUser();

  const validated = parseExchangeForm(formData);
  if (!validated.success) {
    return { errors: validated.error.flatten().fieldErrors as Record<string, string[]> };
  }

  const supabase = await createClient();
  const { data: exchange, error } = await supabase
    .from("exchanges")
    .insert({ ...validated.data, org_id: membership.orgId, created_by: user.id })
    .select("id")
    .single();

  if (error) {
    console.error("[createExchange]", error);
    return { message: "Could not create the exchange. Try again." };
  }

  revalidatePath("/dashboard");
  redirect(`/exchanges/${exchange.id}`);
}

export async function updateExchange(
  exchangeId: string,
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireActiveMembership();

  const validated = parseExchangeForm(formData);
  if (!validated.success) {
    return { errors: validated.error.flatten().fieldErrors as Record<string, string[]> };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("exchanges")
    .update(validated.data)
    .eq("id", exchangeId);

  if (error) {
    console.error("[updateExchange]", error);
    return { message: "Could not save changes. Try again." };
  }

  revalidatePath("/dashboard");
  revalidatePath(`/exchanges/${exchangeId}`);
  return { message: "Saved.", ok: true };
}

const EXCHANGE_STATUSES = ["draft", "active", "completed", "archived"] as const;
export type ExchangeStatus = (typeof EXCHANGE_STATUSES)[number];

export async function setExchangeStatus(exchangeId: string, status: ExchangeStatus) {
  await requireActiveMembership();
  if (!EXCHANGE_STATUSES.includes(status)) return;

  const supabase = await createClient();
  await supabase.from("exchanges").update({ status }).eq("id", exchangeId);

  revalidatePath("/dashboard");
  revalidatePath(`/exchanges/${exchangeId}`);
}
