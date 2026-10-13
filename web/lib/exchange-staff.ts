import type { SupabaseClient } from "@supabase/supabase-js";

/** The exchange's assigned staff roster (not the full org member list) — matches ModalStaff's shape. */
export async function fetchExchangeStaffOptions(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: SupabaseClient<any>,
  exchangeId: string,
): Promise<{ orgMemberId: string; name: string }[]> {
  const { data } = await supabase
    .from("exchange_staff")
    .select("org_member_id, org_members(email, role)")
    .eq("exchange_id", exchangeId);

  return (data ?? []).map((row) => {
    const member = row.org_members as unknown as { email: string | null; role: string } | null;
    return { orgMemberId: row.org_member_id, name: member?.email ?? member?.role ?? "?" };
  });
}
