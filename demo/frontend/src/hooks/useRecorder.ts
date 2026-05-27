"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export const MAX_RECORD_SECONDS = 30;

export type RecorderError =
  | { kind: "permission_denied"; message: string }
  | { kind: "not_supported"; message: string }
  | { kind: "empty_audio"; message: string }
  | { kind: "unknown"; message: string };

export interface UseRecorderOptions {
  maxSec?: number;
  // 30 秒経過で自動停止したときに、最後に確定した blob を渡す。
  // RecordBar はこのコールバックで「自動停止 → 自動送信」を実現する。
  onAutoStop?: (blob: Blob | null) => void;
}

export interface UseRecorder {
  isRecording: boolean;
  elapsedMs: number;
  remainingSec: number;
  error: RecorderError | null;
  start: () => Promise<void>;
  stop: () => Promise<Blob | null>;
  reset: () => void;
}

function pickMimeType(): string {
  if (typeof MediaRecorder === "undefined") return "audio/webm";
  const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];
  for (const t of candidates) {
    if (MediaRecorder.isTypeSupported(t)) return t;
  }
  return "audio/webm";
}

export function useRecorder(
  optsOrMaxSec: UseRecorderOptions | number = MAX_RECORD_SECONDS,
): UseRecorder {
  const opts: UseRecorderOptions =
    typeof optsOrMaxSec === "number" ? { maxSec: optsOrMaxSec } : optsOrMaxSec;
  const maxSec = opts.maxSec ?? MAX_RECORD_SECONDS;

  const onAutoStopRef = useRef<UseRecorderOptions["onAutoStop"]>(undefined);
  useEffect(() => {
    onAutoStopRef.current = opts.onAutoStop;
  }, [opts.onAutoStop]);

  const [isRecording, setIsRecording] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [error, setError] = useState<RecorderError | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef<number>(0);
  const tickRef = useRef<number | null>(null);
  const stopResolverRef = useRef<((b: Blob | null) => void) | null>(null);
  const autoStopRef = useRef<number | null>(null);

  const cleanup = useCallback(() => {
    if (tickRef.current) {
      window.clearInterval(tickRef.current);
      tickRef.current = null;
    }
    if (autoStopRef.current) {
      window.clearTimeout(autoStopRef.current);
      autoStopRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    mediaRecorderRef.current = null;
  }, []);

  const reset = useCallback(() => {
    cleanup();
    chunksRef.current = [];
    setElapsedMs(0);
    setError(null);
    setIsRecording(false);
  }, [cleanup]);

  const stop = useCallback(async (): Promise<Blob | null> => {
    const rec = mediaRecorderRef.current;
    if (!rec || rec.state === "inactive") {
      cleanup();
      setIsRecording(false);
      return null;
    }
    return new Promise<Blob | null>((resolve) => {
      stopResolverRef.current = resolve;
      try {
        rec.stop();
      } catch {
        resolve(null);
      }
    });
  }, [cleanup]);

  const start = useCallback(async () => {
    setError(null);
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setError({
        kind: "not_supported",
        message: "このブラウザは録音に対応していません。スタッフを呼んでください。",
      });
      return;
    }
    if (typeof MediaRecorder === "undefined") {
      setError({
        kind: "not_supported",
        message: "MediaRecorder が利用できません。スタッフを呼んでください。",
      });
      return;
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError({
        kind: "permission_denied",
        message: `マイクの使用が許可されていません (${msg})。ブラウザの権限を確認してください。`,
      });
      return;
    }

    const mimeType = pickMimeType();
    let rec: MediaRecorder;
    try {
      rec = new MediaRecorder(stream, { mimeType });
    } catch (e) {
      stream.getTracks().forEach((t) => t.stop());
      const msg = e instanceof Error ? e.message : String(e);
      setError({ kind: "unknown", message: `録音器の初期化に失敗しました: ${msg}` });
      return;
    }

    chunksRef.current = [];
    rec.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
    };
    rec.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: mimeType });
      cleanup();
      setIsRecording(false);
      if (!blob || blob.size === 0) {
        setError({
          kind: "empty_audio",
          message: "音声が取得できませんでした。もう一度お試しください。",
        });
        stopResolverRef.current?.(null);
      } else {
        stopResolverRef.current?.(blob);
      }
      stopResolverRef.current = null;
    };

    mediaRecorderRef.current = rec;
    streamRef.current = stream;
    startedAtRef.current = Date.now();
    setElapsedMs(0);
    setIsRecording(true);

    rec.start();

    tickRef.current = window.setInterval(() => {
      setElapsedMs(Date.now() - startedAtRef.current);
    }, 100);

    // 自動停止 + 自動送信
    autoStopRef.current = window.setTimeout(async () => {
      const blob = await stop();
      onAutoStopRef.current?.(blob);
    }, maxSec * 1000);
  }, [cleanup, maxSec, stop]);

  useEffect(() => {
    return () => {
      cleanup();
    };
  }, [cleanup]);

  const remainingSec = Math.max(0, maxSec - Math.floor(elapsedMs / 1000));

  return { isRecording, elapsedMs, remainingSec, error, start, stop, reset };
}
