import Link from "next/link";

export function RoomsTabs({
  exchangeId,
  active,
}: {
  exchangeId: string;
  active: "assignments" | "layout";
}) {
  const base = `/exchanges/${exchangeId}/rooms`;
  return (
    <div className="flex gap-2" style={{ borderBottom: "1px solid var(--border)", paddingBottom: ".75rem" }}>
      <Link href={base} className={active === "assignments" ? "el-btn" : "el-btn-outline"} style={{ padding: ".4rem .9rem", fontSize: ".8rem" }}>
        Assignments
      </Link>
      <Link href={`${base}?view=layout`} className={active === "layout" ? "el-btn" : "el-btn-outline"} style={{ padding: ".4rem .9rem", fontSize: ".8rem" }}>
        Floor plan
      </Link>
    </div>
  );
}
