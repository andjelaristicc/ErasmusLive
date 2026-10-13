import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { DeleteFileButton } from "@/components/files/delete-file-button";

function formatBytes(bytes: number | null) {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default async function FilesPage({
  params,
  searchParams,
}: {
  params: Promise<{ exchangeId: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { exchangeId } = await params;
  const { error } = await searchParams;
  await requireActiveMembership();
  const supabase = await createClient();

  const [{ data: files }, { data: days }, { data: activities }] = await Promise.all([
    supabase
      .from("files")
      .select("id, file_name, mime_type, size_bytes, day_id, activity_id, created_at")
      .eq("exchange_id", exchangeId)
      .order("created_at", { ascending: false }),
    supabase
      .from("days")
      .select("id, date, day_number")
      .eq("exchange_id", exchangeId)
      .order("day_number", { ascending: true }),
    supabase
      .from("activities")
      .select("id, title, day_id")
      .eq("exchange_id", exchangeId)
      .order("sort_order", { ascending: true }),
  ]);

  const dayLabel = (dayId: string | null) => {
    const day = days?.find((d) => d.id === dayId);
    return day ? `Day ${day.day_number} (${day.date})` : null;
  };
  const activityLabel = (activityId: string | null) => {
    const activity = activities?.find((a) => a.id === activityId);
    return activity ? activity.title : null;
  };

  return (
    <div>
      <h2 className="mb-3 text-sm font-semibold">Upload file</h2>
      <form
        action={`/exchanges/${exchangeId}/files/upload`}
        method="POST"
        encType="multipart/form-data"
        className="flex flex-wrap items-end gap-3"
      >
        <div className="flex flex-col gap-1.5">
          <label className="el-label">File</label>
          <input type="file" name="file" required className="el-input" />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="el-label">Day (optional)</label>
          <select name="day_id" defaultValue="" className="el-input">
            <option value="">General</option>
            {days?.map((d) => (
              <option key={d.id} value={d.id}>
                Day {d.day_number} ({d.date})
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="el-label">Activity (optional)</label>
          <select name="activity_id" defaultValue="" className="el-input">
            <option value="">None</option>
            {activities?.map((a) => (
              <option key={a.id} value={a.id}>
                {a.title}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="el-btn">
          Upload
        </button>
      </form>
      <p className="el-muted mt-2">Max 15MB per file.</p>
      {error && <p className="el-error mt-2">{error}</p>}

      <h2 className="mb-3 mt-8 text-sm font-semibold">
        {files?.length ?? 0} file{files?.length === 1 ? "" : "s"}
      </h2>

      {!files?.length ? (
        <p className="el-muted">No files uploaded yet.</p>
      ) : (
        <div className="el-card overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr
                className="text-left text-[var(--text3)]"
                style={{ borderBottom: "1px solid var(--border)" }}
              >
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Attached to</th>
                <th className="px-4 py-3 font-medium">Size</th>
                <th className="px-4 py-3 font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {files.map((f) => (
                <tr key={f.id} style={{ borderBottom: "1px solid var(--border)" }}>
                  <td className="px-4 py-3">
                    <a
                      href={`/exchanges/${exchangeId}/files/${f.id}/download`}
                      className="font-medium text-[var(--text)] hover:text-[var(--accent2)]"
                    >
                      {f.file_name}
                    </a>
                  </td>
                  <td className="px-4 py-3 text-[var(--text2)]">
                    {activityLabel(f.activity_id) ?? dayLabel(f.day_id) ?? "General"}
                  </td>
                  <td className="px-4 py-3 text-[var(--text2)]">{formatBytes(f.size_bytes)}</td>
                  <td className="px-4 py-3 text-right">
                    <DeleteFileButton fileId={f.id} exchangeId={exchangeId} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
