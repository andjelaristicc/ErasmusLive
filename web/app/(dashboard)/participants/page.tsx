import Link from "next/link";
import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";

export default async function AllParticipantsPage() {
  const membership = await requireActiveMembership();
  const supabase = await createClient();

  const { data: exchanges } = await supabase
    .from("exchanges")
    .select("id, name")
    .eq("org_id", membership.orgId);
  const exchangeNameById = new Map((exchanges ?? []).map((e) => [e.id, e.name]));

  const { data: participants } = await supabase
    .from("participants")
    .select("id, exchange_id, full_name, email, country")
    .eq("org_id", membership.orgId)
    .order("full_name", { ascending: true });

  const rows = participants ?? [];

  // Flag likely duplicates: same email (when set) or same name+country appearing
  // on more than one exchange — the common real case being someone who applied
  // to, or was carried over between, multiple exchanges.
  const keyFor = (p: { full_name: string; email: string | null; country: string | null }) =>
    (p.email?.trim().toLowerCase() || `${p.full_name.trim().toLowerCase()}|${(p.country ?? "").trim().toLowerCase()}`);
  const countByKey = new Map<string, number>();
  for (const p of rows) {
    const k = keyFor(p);
    countByKey.set(k, (countByKey.get(k) ?? 0) + 1);
  }
  const duplicateKeys = new Set([...countByKey.entries()].filter(([, n]) => n > 1).map(([k]) => k));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-lg font-bold">Participants</h1>
        <p className="el-muted text-sm">
          Every participant across every exchange. Rows highlighted in orange share an email (or
          name + country) with another row — check whether that&apos;s the same person signed up
          twice.
        </p>
      </div>

      {!rows.length ? (
        <div className="el-card p-8 text-center">
          <p className="el-muted text-sm">No participants yet. Add them from an exchange&apos;s Participants tab.</p>
        </div>
      ) : (
        <div className="el-card overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[var(--text3)]" style={{ borderBottom: "1px solid var(--border)" }}>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Email</th>
                <th className="px-4 py-3 font-medium">Country</th>
                <th className="px-4 py-3 font-medium">Exchange</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => {
                const isDup = duplicateKeys.has(keyFor(p));
                return (
                  <tr
                    key={p.id}
                    style={{
                      borderBottom: "1px solid var(--border)",
                      background: isDup ? "rgba(245,158,11,.08)" : undefined,
                    }}
                  >
                    <td className="px-4 py-3">
                      <Link
                        href={`/exchanges/${p.exchange_id}/participants/${p.id}`}
                        className="font-medium hover:underline"
                      >
                        {p.full_name}
                      </Link>
                      {isDup && (
                        <span className="ml-2 rounded-full px-2 py-0.5 text-[10px] font-bold" style={{ background: "rgba(245,158,11,.18)", color: "var(--accent4)" }}>
                          possible duplicate
                        </span>
                      )}
                    </td>
                    <td className="el-muted px-4 py-3">{p.email ?? "—"}</td>
                    <td className="el-muted px-4 py-3">{p.country ?? "—"}</td>
                    <td className="px-4 py-3">
                      <Link href={`/exchanges/${p.exchange_id}/participants`} className="hover:underline" style={{ color: "var(--accent2)" }}>
                        {exchangeNameById.get(p.exchange_id) ?? "?"}
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
