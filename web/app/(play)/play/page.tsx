import { ParticipantView } from "@/components/live/participant-view";

export default async function PlayPage({
  searchParams,
}: {
  searchParams: Promise<{ join?: string }>;
}) {
  const { join } = await searchParams;
  return <ParticipantView initialCode={join?.toUpperCase()} />;
}
