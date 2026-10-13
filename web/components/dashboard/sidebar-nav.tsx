"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = [
  { href: "/dashboard", label: "Exchanges" },
  { href: "/my-schedule", label: "My Schedule" },
  { href: "/staff", label: "Staff" },
  { href: "/participants", label: "Participants" },
  { href: "/live", label: "Live Tools" },
  { href: "/live/results", label: "Results" },
  { href: "/tools", label: "Templates & Tools" },
  { href: "/settings/org", label: "Organization settings" },
];

export function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();

  // Longest matching prefix wins so e.g. /live/results highlights "Results"
  // rather than the shorter "/live" ("Live Tools") also matching.
  const activeHref = [...NAV]
    .filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  return (
    <nav className="flex flex-col gap-0.5 text-sm">
      {NAV.map((item) => {
        const active = item.href === activeHref;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className="rounded-[var(--radius)] px-2.5 py-1.5 transition"
            style={{
              color: active ? "var(--text)" : "var(--text2)",
              background: active ? "var(--bg3)" : "transparent",
              fontWeight: active ? 600 : 400,
            }}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
