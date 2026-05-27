"use client";

import { useEffect, useState } from "react";
import { getHealth } from "@/lib/api";
import type { HealthResponse } from "@/types/api";

export type HealthStatus = "unknown" | "ok" | "down";

export interface UseHealth {
  status: HealthStatus;
  detail: HealthResponse | null;
  lastCheckedAt: number | null;
}

export function useHealth(pollMs: number = 30_000): UseHealth {
  const [status, setStatus] = useState<HealthStatus>("unknown");
  const [detail, setDetail] = useState<HealthResponse | null>(null);
  const [lastCheckedAt, setLastCheckedAt] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    const check = async () => {
      try {
        const res = await getHealth();
        if (!alive) return;
        setDetail(res);
        setStatus("ok");
      } catch {
        if (!alive) return;
        setStatus("down");
        setDetail(null);
      } finally {
        if (alive) setLastCheckedAt(Date.now());
      }
    };
    void check();
    const id = window.setInterval(check, pollMs);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [pollMs]);

  return { status, detail, lastCheckedAt };
}
