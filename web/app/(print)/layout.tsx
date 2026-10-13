export default function PrintLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen w-full bg-white text-black">
      <div className="mx-auto max-w-3xl px-8 py-10 print:px-0 print:py-0">{children}</div>
    </div>
  );
}
