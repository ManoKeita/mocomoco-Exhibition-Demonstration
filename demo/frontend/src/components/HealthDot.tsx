"use client";

import { useHealth } from "@/hooks/useHealth";

export function HealthDot() {
  const { status, lastCheckedAt } = useHealth(30_000);

  const color =
    status === "ok"
      ? "bg-emerald-500"
      : status === "down"
        ? "bg-[var(--mv-error)]"
        : "bg-gray-300";

  const label =
    status === "ok"
      ? "Backend OK"
      : status === "down"
        ? "Backend ダウン"
        : "確認中";

  const time = lastCheckedAt ? new Date(lastCheckedAt).toLocaleTimeString("ja-JP") : "-";

  return (
    <div className="flex items-center gap-2 text-xs text-[var(--mv-text-sub)]" title={`最終確認: ${time}`}>
      <span className={`inline-block h-2.5 w-2.5 rounded-full ${color}`} />
      <span>{label}</span>
    </div>
  );
}
