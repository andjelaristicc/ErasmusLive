"use server";

import { revalidatePath } from "next/cache";
import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";

export type ExchangeStaffRole = "team_leader" | "facilitator" | "logistics" | "support" | "other";

/** Assigns an org member to this exchange's staff roster, or changes their role if already assigned. */
export async function setExchangeStaffRole(
  exchangeId: string,
  orgMemberId: string,
  role: ExchangeStaffRole,
) {
  const membership = await requireActiveMembership();
  const supabase = await createClient();

  await supabase
    .from("exchange_staff")
    .upsert(
      { org_id: membership.orgId, exchange_id: exchangeId, org_member_id: orgMemberId, role },
      { onConflict: "exchange_id,org_member_id" },
    );

  revalidatePath(`/exchanges/${exchangeId}/staff`);
  revalidatePath(`/exchanges/${exchangeId}/schedule`);
  revalidatePath(`/exchanges/${exchangeId}`);
}

export async function removeStaffFromExchange(exchangeId: string, orgMemberId: string) {
  await requireActiveMembership();
  const supabase = await createClient();

  await supabase
    .from("exchange_staff")
    .delete()
    .eq("exchange_id", exchangeId)
    .eq("org_member_id", orgMemberId);

  revalidatePath(`/exchanges/${exchangeId}/staff`);
  revalidatePath(`/exchanges/${exchangeId}/schedule`);
  revalidatePath(`/exchanges/${exchangeId}`);
}
