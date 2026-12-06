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
        <p className="el-stat-line mt-1">
          <span className="num">{rows.length}</span> participant{rows.length === 1 ? "" : "s"} across{" "}
          <span className="num">{exchanges?.length ?? 0}</span> exchange
          {(exchanges?.length ?? 0) === 1 ? "" : "s"}
        </p>
        <p className="el-muted mt-1 text-sm">
          Rows highlighted in orange share an email (or name + country) with another row — check whether
          that&apos;s the same person signed up twice.
        </p>
      </div>

      {!rows.length ? (
        <div className="el-empty">
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            stroke="var(--text3)"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            style={{ flex: "none" }}
          >
            <path d="M17 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2" />
            <circle cx="10" cy="7" r="4" />
            <path d="M19 8v6M22 11h-6" />
          </svg>
          <div>
            <p className="el-empty-title">No participants yet</p>
            <p className="el-empty-body">Add them from an exchange&apos;s Participants tab.</p>
          </div>
        </div>
      ) : (
        <div className="el-table-wrap">
          <table className="el-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Country</th>
                <th>Exchange</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => {
                const isDup = duplicateKeys.has(keyFor(p));
                return (
                  <tr
                    key={p.id}
                    style={isDup ? { background: "rgba(245,158,11,.08)" } : undefined}
                  >
                    <td>
                      <Link
                        href={`/participants/${p.id}`}
                        className="font-medium hover:underline"
                      >
                        {p.full_name}
                      </Link>
                      {isDup && (
                        <span className="el-badge el-badge-warning el-badge-dot ml-2">
                          possible duplicate
                        </span>
                      )}
                    </td>
                    <td className="el-muted">{p.email ?? "—"}</td>
                    <td className="el-muted">{p.country ?? "—"}</td>
                    <td>
                      <Link
                        href={`/exchanges/${p.exchange_id}/participants`}
                        className="hover:underline"
                        style={{ color: "var(--accent2)" }}
                      >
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
