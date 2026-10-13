"use client";

import { useRouter } from "next/navigation";

// Browser-history back, not a link to one fixed parent page — useful on any
// "detail" page reached by clicking into a list (a participant, a session,
// an exchange) so getting back doesn't depend on the sidebar nav.
export function BackButton({ label = "Back" }: { label?: string }) {
  const router = useRouter();

  return (
    <button
      type="button"
      onClick={() => router.back()}
      style={{
        alignSelf: "flex-start",
        display: "inline-flex",
        alignItems: "center",
        gap: ".3rem",
        background: "transparent",
        border: "none",
        color: "var(--text3)",
        fontSize: ".85rem",
        fontWeight: 600,
        cursor: "pointer",
        padding: ".2rem 0",
      }}
      onMouseOver={(e) => (e.currentTarget.style.color = "var(--text)")}
      onMouseOut={(e) => (e.currentTarget.style.color = "var(--text3)")}
    >
      ← {label}
    </button>
  );
}
