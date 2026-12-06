export default function ApplyLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="el-phone-shell">
      <div className="el-phone-header">
        <div className="flex items-center gap-[10px]">
          <span className="el-phone-logo-badge">EL</span>
          <span className="el-logo text-base">ErasmusLive</span>
        </div>
      </div>
      <div className="el-phone-body">{children}</div>
    </div>
  );
}
