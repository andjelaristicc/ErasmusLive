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

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h2 className="mb-3 text-sm font-semibold">Add participant</h2>
        <ParticipantForm
          action={createParticipant.bind(null, exchangeId)}
          submitLabel="Add participant"
          compact
        />
      </div>

      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold">
            {participants?.length ?? 0} participant{participants?.length === 1 ? "" : "s"}
          </h2>
          <div className="flex gap-3">
            <Link href={`/exchanges/${exchangeId}/participants/import`} className="el-btn-outline">
              Import CSV
            </Link>
            <a href={`/exchanges/${exchangeId}/participants/export`} className="el-btn-outline">
              Export CSV
            </a>
          </div>
        </div>

        {!participants?.length ? (
          <p className="el-muted">No participants yet.</p>
        ) : (
          <div className="el-card overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr
                  className="text-left text-[var(--text3)]"
                  style={{ borderBottom: "1px solid var(--border)" }}
                >
                  <th className="px-4 py-3 font-medium">Name</th>
                  <th className="px-4 py-3 font-medium">Role</th>
                  <th className="px-4 py-3 font-medium">Country</th>
                  <th className="px-4 py-3 font-medium">Arrival</th>
                  <th className="px-4 py-3 font-medium">Departure</th>
                </tr>
              </thead>
              <tbody>
                {participants.map((p) => (
                  <tr key={p.id} style={{ borderBottom: "1px solid var(--border)" }}>
                    <td className="px-4 py-3">
                      <Link
                        href={`/exchanges/${exchangeId}/participants/${p.id}`}
                        className="font-medium text-[var(--text)] hover:text-[var(--accent2)]"
                      >
                        {p.full_name}
                      </Link>
                    </td>
                    <td className="px-4 py-3">{ROLE_LABEL[p.role]}</td>
                    <td className="px-4 py-3">{p.country || "—"}</td>
                    <td className="px-4 py-3">
                      {p.arrival_at ? new Date(p.arrival_at).toLocaleString() : "—"}
                    </td>
                    <td className="px-4 py-3">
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
