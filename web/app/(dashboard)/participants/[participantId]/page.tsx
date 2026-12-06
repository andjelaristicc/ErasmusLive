import Link from "next/link";
import { notFound } from "next/navigation";
import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { updateParticipant } from "@/lib/actions/participants";
import { ParticipantForm } from "@/components/participants/participant-form";
import { DeleteParticipantButton } from "@/components/participants/delete-participant-button";
import { StaffNotesField } from "@/components/participants/staff-notes-field";
import { ParticipantDocumentsCard } from "@/components/participants/participant-documents-card";

// Deliberately NOT nested under /exchanges/[exchangeId]/ — a participant row
// belongs to one exchange, but staff reach this page from the global,
// cross-exchange Participants list just as often as from one exchange's own
// tab, and the exchange layout's shell (back-to-exchanges link, exchange
// tabs) made this page feel like "you're now managing an exchange" even
// when you only wanted to look at one person. This page stands on its own
// and sources exchange_id from the participant row itself, not the URL.
export default async function ParticipantDetailPage({
  params,
}: {
  params: Promise<{ participantId: string }>;
}) {
  const { participantId } = await params;
  const membership = await requireActiveMembership();
  const supabase = await createClient();

  const { data: participant } = await supabase
    .from("participants")
    .select("*")
    .eq("id", participantId)
    .maybeSingle();

  if (!participant) notFound();

  const exchangeId = participant.exchange_id;

  const { data: exchange } = await supabase
    .from("exchanges")
    .select("name")
    .eq("id", exchangeId)
    .maybeSingle();

  // A participant row belongs to exactly one exchange — the same real person
  // attending a second exchange gets a second, separate row. Surface that
  // here (rather than pretending this one row is the whole picture of the
  // person) by checking for other rows that look like the same human.
  let otherEnrollments: { id: string; exchange_id: string; full_name: string }[] = [];
  if (participant.email || participant.full_name) {
    const { data: possibleMatches } = await supabase
      .from("participants")
      .select("id, exchange_id, full_name, email, country")
      .eq("org_id", membership.orgId)
      .neq("id", participant.id);
    otherEnrollments = (possibleMatches ?? []).filter((p) =>
      participant.email
        ? p.email?.trim().toLowerCase() === participant.email.trim().toLowerCase()
        : p.full_name.trim().toLowerCase() === participant.full_name.trim().toLowerCase() &&
          (p.country ?? "").trim().toLowerCase() === (participant.country ?? "").trim().toLowerCase(),
    );
  }

  const customFields = Object.entries((participant.custom_fields as Record<string, string>) ?? {});

  const [{ data: uploadLink }, { data: documents }] = await Promise.all([
    supabase
      .from("participant_upload_links")
      .select("token, expires_at")
      .eq("participant_id", participantId)
      .maybeSingle(),
    supabase
      .from("participant_documents")
      .select("id, document_type, file_name, created_at")
      .eq("participant_id", participantId)
      .is("deleted_at", null)
      .order("created_at", { ascending: false }),
  ]);
  const activeUploadUrl =
    uploadLink && new Date(uploadLink.expires_at) > new Date()
      ? `${process.env.NEXT_PUBLIC_APP_URL}/upload/${uploadLink.token}`
      : null;

  return (
    <div className="max-w-6xl">
      <Link
        href="/participants"
        className="el-muted"
        style={{ display: "inline-flex", alignItems: "center", gap: ".3rem" }}
      >
        ← All participants
      </Link>
      <div className="mb-1 mt-3 flex items-center justify-between">
        <h2 className="text-lg font-semibold">{participant.full_name}</h2>
        <DeleteParticipantButton participantId={participant.id} exchangeId={exchangeId} />
      </div>
      <p className="el-muted mb-6">
        Enrolled in{" "}
        <Link href={`/exchanges/${exchangeId}/participants`} className="hover:underline" style={{ color: "var(--text2)", fontWeight: 600 }}>
          {exchange?.name ?? "this exchange"}
        </Link>
        {otherEnrollments.length > 0 && (
          <>
            {" "}
            · also possibly the same person in{" "}
            {otherEnrollments.map((o, i) => (
              <span key={o.id}>
                {i > 0 && ", "}
                <Link href={`/participants/${o.id}`} className="hover:underline" style={{ color: "var(--accent2)" }}>
                  another exchange
                </Link>
              </span>
            ))}{" "}
            — these are separate records, not linked automatically.
          </>
        )}
      </p>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
        <div className="el-card flex flex-col gap-4 p-5">
          <ParticipantForm
            action={updateParticipant.bind(null, participant.id, exchangeId)}
            defaultValues={participant}
            submitLabel="Save changes"
            compact
          />
        </div>

        <div className="flex flex-col gap-4">
          <StaffNotesField
            participantId={participant.id}
            exchangeId={exchangeId}
            initialValue={participant.staff_notes}
          />

          <ParticipantDocumentsCard
            participantId={participant.id}
            initialUploadUrl={activeUploadUrl}
            documents={documents ?? []}
          />

          {customFields.length > 0 && (
            <div className="el-card flex flex-col gap-2 p-4">
              <h3 className="el-eyebrow">Other imported fields</h3>
              <p className="el-muted">Not part of the standard form.</p>
              <div className="flex flex-col gap-1.5 text-sm">
                {customFields.map(([key, value]) => (
                  <p key={key} className="text-[var(--text2)]">
                    <span className="text-[var(--text3)]" style={{ fontFamily: "var(--font-mono)" }}>
                      {key}:
                    </span>{" "}
                    {value}
                  </p>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
