"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function ResponsesSubTabs({ exchangeId, formId }: { exchangeId: string; formId: string }) {
  const pathname = usePathname();
  const base = `/exchanges/${exchangeId}/forms/${formId}/responses`;
  const tabs = [
    { label: "Summary", href: base },
    { label: "By question", href: `${base}/question` },
    { label: "Individual", href: `${base}/individual` },
    { label: "All respondents", href: `${base}/list` },
  ];

  // Anything under /question or /list stays on its own segment; everything
  // else (including the plain /individual and its ?id= deep link) counts
  // as Individual.
  const activeHref =
    pathname === base
      ? base
      : pathname.startsWith(`${base}/question`)
        ? `${base}/question`
        : pathname.startsWith(`${base}/list`)
          ? `${base}/list`
          : `${base}/individual`;

  return (
    <nav className="el-subtabs" aria-label="Response view">
      {tabs.map((tab) => (
        <Link key={tab.href} href={tab.href} className={`el-subtab ${tab.href === activeHref ? "active" : ""}`}>
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
