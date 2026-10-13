import { notFound } from "next/navigation";
import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { updateParticipant } from "@/lib/actions/participants";
import { ParticipantForm } from "@/components/participants/participant-form";
import { DeleteParticipantButton } from "@/components/participants/delete-participant-button";
import { BackButton } from "@/components/ui/back-button";

export default async function ParticipantDetailPage({
  params,
}: {
  params: Promise<{ exchangeId: string; participantId: string }>;
}) {
  const { exchangeId, participantId } = await params;
  await requireActiveMembership();
  const supabase = await createClient();

  const { data: participant } = await supabase
    .from("participants")
    .select("*")
    .eq("id", participantId)
    .maybeSingle();

  if (!participant) notFound();

  const customFields = Object.entries((participant.custom_fields as Record<string, string>) ?? {});

  return (
    <div className="max-w-2xl">
      <BackButton label="Participants" />
      <div className="mb-4 mt-3 flex items-center justify-between">
        <h2 className="text-base font-semibold">{participant.full_name}</h2>
        <DeleteParticipantButton participantId={participant.id} exchangeId={exchangeId} />
      </div>

      <ParticipantForm
        action={updateParticipant.bind(null, participant.id, exchangeId)}
        defaultValues={participant}
        submitLabel="Save changes"
      />

      {customFields.length > 0 && (
        <div className="mt-6">
          <h3 className="mb-2 text-sm font-semibold">
            Other imported fields (not part of the standard form)
          </h3>
          <div className="el-card p-4 text-sm">
            {customFields.map(([key, value]) => (
              <p key={key} className="text-[var(--text2)]">
                <span className="text-[var(--text3)]">{key}:</span> {value}
              </p>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
