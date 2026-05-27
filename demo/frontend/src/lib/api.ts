import type { CompareResponse, HealthResponse } from "@/types/api";

const COMPARE_TIMEOUT_MS = 210_000;
const HEALTH_TIMEOUT_MS = 5_000;

const BACKEND_ORIGIN = (process.env.NEXT_PUBLIC_BACKEND_ORIGIN || "").replace(/\/$/, "");
const u = (path: string) => `${BACKEND_ORIGIN}${path}`;

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
    this.name = "ApiError";
  }
}

export async function postCompare(audio: Blob, filename = "audio.webm"): Promise<CompareResponse> {
  const fd = new FormData();
  fd.append("file", audio, filename);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), COMPARE_TIMEOUT_MS);

  try {
    const res = await fetch(u("/api/compare"), {
      method: "POST",
      body: fd,
      signal: controller.signal,
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new ApiError(text || `HTTP ${res.status}`, res.status);
    }
    return (await res.json()) as CompareResponse;
  } finally {
    clearTimeout(timer);
  }
}

export async function getHealth(): Promise<HealthResponse> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), HEALTH_TIMEOUT_MS);
  try {
    const res = await fetch(u("/health"), { signal: controller.signal });
    if (!res.ok) throw new ApiError(`HTTP ${res.status}`, res.status);
    return (await res.json()) as HealthResponse;
  } finally {
    clearTimeout(timer);
  }
}
