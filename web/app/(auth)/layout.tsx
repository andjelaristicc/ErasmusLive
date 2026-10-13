export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="el-auth-backdrop flex flex-1 items-center justify-center px-4 py-16">
      <div className="relative z-10 flex w-full max-w-sm flex-col gap-6">
        <div className="text-center">
          <div className="el-logo text-3xl">ErasmusLive</div>
        </div>
        <div className="el-card flex flex-col gap-4 p-8">{children}</div>
      </div>
    </div>
  );
}
