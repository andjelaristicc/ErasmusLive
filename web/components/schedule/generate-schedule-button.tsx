"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { generateDays } from "@/lib/actions/schedule";

export function GenerateScheduleButton({ exchangeId }: { exchangeId: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function handleClick() {
    setPending(true);
    await generateDays(exchangeId);
    router.refresh();
  }

  return (
    <button type="button" onClick={handleClick} disabled={pending} className="el-btn">
      {pending ? "Generating..." : "Generate schedule from exchange dates"}
    </button>
  );
}
