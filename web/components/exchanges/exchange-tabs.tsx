"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function ExchangeTabs({ exchangeId }: { exchangeId: string }) {
  const pathname = usePathname();
  const tabs: { label: string; href: string; aliases?: string[] }[] = [
    { label: "Overview", href: `/exchanges/${exchangeId}` },
    { label: "Participants", href: `/exchanges/${exchangeId}/participants` },
    { label: "Forms", href: `/exchanges/${exchangeId}/forms` },
    { label: "Rooms", href: `/exchanges/${exchangeId}/rooms` },
    { label: "Staff", href: `/exchanges/${exchangeId}/staff` },
    { label: "Schedule", href: `/exchanges/${exchangeId}/schedule` },
    { label: "Files", href: `/exchanges/${exchangeId}/files` },
    { label: "Live Tools", href: `/exchanges/${exchangeId}/live` },
    { label: "Settings", href: `/exchanges/${exchangeId}/settings` },
  ];

  // Longest matching prefix wins, so /participants/[id] highlights
  // "Participants" rather than the shorter "Overview" href also matching.
  function matches(path: string) {
    return pathname === path || pathname.startsWith(`${path}/`);
  }
  const activeHref = [...tabs]
    .filter((tab) => matches(tab.href) || tab.aliases?.some(matches))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  return (
    <div className="mb-6 flex gap-1" style={{ borderBottom: "1px solid var(--border)" }}>
      {tabs.map((tab) => {
        const active = tab.href === activeHref;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className="px-3 py-2 text-sm font-medium transition"
            style={{
              color: active ? "var(--text)" : "var(--text2)",
              borderBottom: active ? "2px solid var(--accent2)" : "2px solid transparent",
            }}
          >
            {tab.label}
          </Link>
        );
      })}
    </div>
  );
}
