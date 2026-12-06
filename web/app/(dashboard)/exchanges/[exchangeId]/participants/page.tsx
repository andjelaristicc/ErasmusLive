import Link from "next/link";
import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { createParticipant } from "@/lib/actions/participants";
import { ParticipantForm } from "@/components/participants/participant-form";

const ROLE_LABEL: Record<string, string> = {
  participant: "Participant",
  group_leader: "Group leader",
  staff_observer: "Staff / observer",
};

export default async function ParticipantsPage({
  params,
}: {
  params: Promise<{ exchangeId: string }>;
}) {
  const { exchangeId } = await params;
  await requireActiveMembership();
  const supabase = await createClient();

  const { data: participants } = await supabase
    .from("participants")
    .select("id, full_name, role, country, email, arrival_at, departure_at")
    .eq("exchange_id", exchangeId)
    .order("full_name", { ascending: true });

  const rows = participants ?? [];
  const countryCount = new Set(rows.map((p) => p.country).filter(Boolean)).size;

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h2 className="mb-3 text-sm font-semibold">Add participant</h2>
        <div className="el-card p-4">
          <ParticipantForm
            action={createParticipant.bind(null, exchangeId)}
            submitLabel="Add participant"
            compact
          />
        </div>
      </div>

      <div>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">Roster</h2>
            <p className="el-stat-line mt-0.5">
              <span className="num">{rows.length}</span> participant{rows.length === 1 ? "" : "s"}
              {countryCount > 0 && (
                <>
                  {" "}
                  · <span className="num">{countryCount}</span> countr{countryCount === 1 ? "y" : "ies"}
                </>
              )}
            </p>
          </div>
          <div className="flex gap-2">
            <Link href={`/exchanges/${exchangeId}/participants/import`} className="el-btn-outline">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 15V4M7 9l5-5 5 5M5 20h14" />
              </svg>
              Import CSV
            </Link>
            <a href={`/exchanges/${exchangeId}/participants/export`} className="el-btn-outline">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
              </svg>
              Export CSV
            </a>
          </div>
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
              <p className="el-empty-body">
                Add people one at a time with the form above, or import a full roster from a CSV
                export.
              </p>
              <div className="el-empty-actions">
                <Link href={`/exchanges/${exchangeId}/participants/import`} className="el-btn-outline">
                  Import CSV
                </Link>
              </div>
            </div>
          </div>
        ) : (
          <div className="el-table-wrap">
            <table className="el-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Country</th>
                  <th>Role</th>
                  <th>Arrival</th>
                  <th>Departure</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <Link
                        href={`/participants/${p.id}`}
                        className="font-medium text-[var(--text)] hover:text-[var(--accent2)]"
                      >
                        {p.full_name}
                      </Link>
                      {p.email && (
                        <div style={{ fontSize: 12, color: "var(--text2)" }}>{p.email}</div>
                      )}
                    </td>
                    <td>{p.country || "—"}</td>
                    <td>{ROLE_LABEL[p.role]}</td>
                    <td className="num">
                      {p.arrival_at ? new Date(p.arrival_at).toLocaleString() : "—"}
                    </td>
                    <td className="num">
                      {p.departure_at ? new Date(p.departure_at).toLocaleString() : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
