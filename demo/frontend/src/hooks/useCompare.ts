"use client";

import { useCallback, useState } from "react";
import { postCompare, ApiError } from "@/lib/api";
import { useApp } from "@/state/AppContext";
import { safeNetworkMessage } from "@/lib/safeError";
import type { CompareResponse } from "@/types/api";

export interface UseCompare {
  submitting: boolean;
  submit: (blob: Blob, filename?: string) => Promise<CompareResponse | null>;
}

function mimeToExt(mime: string): string {
  const lower = (mime || "").toLowerCase();
  if (lower.startsWith("audio/webm")) return "webm";
  if (lower.startsWith("audio/mp4") || lower.startsWith("audio/m4a")) return "m4a";
  if (lower.startsWith("audio/mpeg") || lower.startsWith("audio/mp3")) return "mp3";
  if (
    lower.startsWith("audio/wav") ||
    lower.startsWith("audio/wave") ||
    lower.startsWith("audio/x-wav")
  )
    return "wav";
  if (lower.startsWith("audio/ogg")) return "ogg";
  return "webm";
}

function buildFilename(mime: string): string {
  const ts = new Date().toISOString().replace(/[^0-9]/g, "").slice(0, 14);
  return `demo-${ts}.${mimeToExt(mime)}`;
}

export function useCompare(): UseCompare {
  const { dispatch } = useApp();
  const [submitting, setSubmitting] = useState(false);

  const submit = useCallback(
    async (blob: Blob, filename?: string): Promise<CompareResponse | null> => {
      setSubmitting(true);
      dispatch({ type: "UPLOAD_BEGIN", at: Date.now() });
      try {
        const resolvedName = filename ?? buildFilename(blob.type);
        const res = await postCompare(blob, resolvedName);

        for (const r of res.results) {
          dispatch({ type: "SERVICE_RESULT", result: r });
        }
        dispatch({ type: "CACHE_LAST_RESULT", res });
        return res;
      } catch (e) {
        if (typeof console !== "undefined") {
          // eslint-disable-next-line no-console
          console.warn("compare error:", e instanceof ApiError ? `${e.status}` : e);
        }
        dispatch({ type: "GLOBAL_ERROR", message: safeNetworkMessage() });
        return null;
      } finally {
        setSubmitting(false);
      }
    },
    [dispatch],
  );

  return { submitting, submit };
}
