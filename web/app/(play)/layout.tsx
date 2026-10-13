export default function PlayLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="el-live-participant">
      <div className="participant-header">
        <span className="el-logo">ErasmusLive</span>
      </div>
      <div className="participant-body">{children}</div>
    </div>
  );
}
