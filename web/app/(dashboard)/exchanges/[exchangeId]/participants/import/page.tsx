import { requireActiveMembership } from "@/lib/dal";
import { CsvImportWizard } from "@/components/participants/csv-import-wizard";
import { BackButton } from "@/components/ui/back-button";

export default async function ImportParticipantsPage({
  params,
}: {
  params: Promise<{ exchangeId: string }>;
}) {
  const { exchangeId } = await params;
  await requireActiveMembership();

  return (
    <div className="max-w-3xl">
      <BackButton label="Participants" />
      <h2 className="mb-6 mt-3 text-sm font-semibold">Import participants from CSV</h2>
      <CsvImportWizard exchangeId={exchangeId} />
    </div>
  );
}
