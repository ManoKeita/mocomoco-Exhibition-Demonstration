"use client";

import { HealthDot } from "./HealthDot";

export function Header() {
  return (
    <header className="border-b border-[var(--mv-border)] bg-[var(--mv-card)]">
      <div className="mx-auto flex max-w-[1400px] items-center justify-between px-6 py-4">
        <BubbleLogo />
        <HealthDot />
      </div>
    </header>
  );
}

function BubbleLogo() {
  return (
    <div
      className="relative inline-flex items-center rounded-2xl px-5 py-2.5"
      style={{ background: "var(--mv-primary)" }}
      aria-label="モコボイス"
    >
      <span className="text-2xl font-bold leading-none tracking-wide text-white">
        モコボイス
      </span>
      <span
        aria-hidden
        className="absolute -bottom-2 left-5 h-4 w-4 rotate-45"
        style={{ background: "var(--mv-primary)" }}
      />
    </div>
  );
}
