import Link from "next/link";

export function FormsList({
  exchangeId,
  forms,
  responseCounts,
}: {
  exchangeId: string;
  forms: { id: string; title: string; kind: "application" | "generic"; is_open: boolean }[];
  responseCounts: Record<string, number>;
}) {
  if (forms.length === 0) {
    return (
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
          <path d="M8 3h8l4 4v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" />
          <path d="M16 3v4h4" />
          <path d="M9 12h6M9 16h6" />
        </svg>
        <div>
          <p className="el-empty-title">No forms yet</p>
          <p className="el-empty-body">Create a blank form, an application form, or start from a template.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {forms.map((form) => (
        <Link
          key={form.id}
          href={`/exchanges/${exchangeId}/forms/${form.id}`}
          className="el-card flex items-center justify-between"
          style={{ padding: "1rem 1.25rem" }}
        >
          <div className="flex items-center gap-3">
            <span style={{ fontWeight: 600, color: "var(--text)" }}>{form.title}</span>
            <span className="tag" style={{ background: "var(--bg4)", color: "var(--text2)" }}>
              {form.kind === "application" ? "Application" : "Generic form"}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="el-muted">{responseCounts[form.id] ?? 0} responses</span>
            <span className={`el-badge ${form.is_open ? "el-badge-success" : ""}`}>
              {form.is_open ? "Open" : "Closed"}
            </span>
          </div>
        </Link>
      ))}
    </div>
  );
}
