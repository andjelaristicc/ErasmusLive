"use client";

import { useState } from "react";
import { SidebarNav } from "@/components/dashboard/sidebar-nav";

export function DashboardShell({
  orgName,
  role,
  logoutAction,
  children,
}: {
  orgName: string;
  role: string;
  logoutAction: () => Promise<void>;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex h-screen flex-col overflow-hidden">
      <header
        className="flex shrink-0 items-center gap-3 px-3 py-2.5"
        style={{ borderBottom: "1px solid var(--border)", background: "rgba(255,255,255,.03)" }}
      >
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          className="flex flex-col justify-center gap-[3px] rounded-[var(--radius)] p-2"
          style={{ background: open ? "var(--bg3)" : "transparent" }}
        >
          <span style={{ width: 18, height: 2, background: "var(--text)", borderRadius: 1 }} />
          <span style={{ width: 18, height: 2, background: "var(--text)", borderRadius: 1 }} />
          <span style={{ width: 18, height: 2, background: "var(--text)", borderRadius: 1 }} />
        </button>
        <span className="el-logo text-base">ErasmusLive</span>
        <span className="truncate text-sm font-semibold text-[var(--text)]">{orgName}</span>
      </header>

      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {open && (
          <div
            className="fixed inset-0 z-10"
            style={{ background: "rgba(0,0,0,.4)" }}
            onClick={() => setOpen(false)}
          />
        )}

        <aside
          className="z-20 flex w-60 shrink-0 flex-col justify-between p-3 transition-transform"
          style={{
            position: "fixed",
            top: 0,
            bottom: 0,
            left: 0,
            background: "var(--bg2)",
            borderRight: "1px solid var(--border)",
            transform: open ? "translateX(0)" : "translateX(-100%)",
          }}
        >
          <div className="flex flex-col gap-5">
            <div className="el-logo px-1.5 text-base">ErasmusLive</div>
            <div className="px-1.5">
              <p className="truncate text-sm font-semibold text-[var(--text)]">{orgName}</p>
              <p className="text-xs capitalize text-[var(--text3)]">{role}</p>
            </div>
            <SidebarNav onNavigate={() => setOpen(false)} />
          </div>

          <form action={logoutAction}>
            <button type="submit" className="el-btn-outline w-full" style={{ padding: ".5rem 1rem", fontSize: ".85rem" }}>
              Log out
            </button>
          </form>
        </aside>

        <main className="min-h-0 flex-1 overflow-y-auto p-6">{children}</main>
      </div>
    </div>
  );
}
