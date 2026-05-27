"use client";

import { useCallback } from "react";
import { Mic, Square, RotateCcw } from "lucide-react";
import { useRecorder, MAX_RECORD_SECONDS } from "@/hooks/useRecorder";
import { useCompare } from "@/hooks/useCompare";
import { useApp } from "@/state/AppContext";

export function RecordBar() {
  const compare = useCompare();
  const { state, dispatch } = useApp();

  // 30 秒で自動停止したときは、押し直してもらわずそのまま送信する
  const recorder = useRecorder({
    maxSec: MAX_RECORD_SECONDS,
    onAutoStop: async (blob) => {
      dispatch({ type: "STOP_RECORD" });
      if (blob && blob.size > 0) {
        await compare.submit(blob, `demo-${Date.now()}.webm`);
      }
    },
  });

  const handleStart = useCallback(async () => {
    dispatch({ type: "RESET" });
    dispatch({ type: "START_RECORD", at: Date.now() });
    await recorder.start();
  }, [dispatch, recorder]);

  const handleStop = useCallback(async () => {
    const blob = await recorder.stop();
    dispatch({ type: "STOP_RECORD" });
    if (blob && blob.size > 0) {
      await compare.submit(blob, `demo-${Date.now()}.webm`);
    }
  }, [compare, dispatch, recorder]);

  const handleReset = useCallback(() => {
    recorder.reset();
    dispatch({ type: "RESET" });
  }, [dispatch, recorder]);

  const isRecording = recorder.isRecording;
  const isUploading = compare.submitting;
  const remaining = recorder.remainingSec;
  const elapsed = Math.floor(recorder.elapsedMs / 1000);
  const recorderError = recorder.error;
  const globalError = state.globalError;

  return (
    <section
      className="mx-auto max-w-[1400px] px-6 py-5"
      aria-label="録音コントロール"
    >
      <div className="flex flex-col gap-3 rounded-xl border border-[var(--mv-border)] bg-[var(--mv-card)] p-5 shadow-sm md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-4">
          {!isRecording ? (
            <button
              type="button"
              onClick={handleStart}
              disabled={isUploading}
              className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition disabled:cursor-not-allowed disabled:opacity-50"
              style={{ background: "var(--mv-primary)" }}
            >
              <Mic size={18} />
              {isUploading ? "送信中..." : "録音開始"}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleStop}
              className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition"
              style={{ background: "var(--mv-error)" }}
            >
              <Square size={16} />
              停止して送信
            </button>
          )}

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 rounded-full border border-[var(--mv-border)] px-3 py-1.5 text-xs font-medium text-[var(--mv-text-sub)] hover:bg-[var(--mv-bg)]"
          >
            <RotateCcw size={14} />
            リセット
          </button>

          <div className="flex items-center gap-2 text-sm">
            {isRecording && (
              <span
                className="inline-block h-3 w-3 rounded-full animate-recPulse"
                style={{ background: "var(--mv-error)" }}
                aria-label="録音中"
              />
            )}
            <span className="font-mono text-[var(--mv-text)]">
              {String(elapsed).padStart(2, "0")}s
            </span>
            <span className="text-[var(--mv-text-sub)]">/ {MAX_RECORD_SECONDS}s</span>
            {isRecording && (
              <span className="text-[var(--mv-text-sub)]">
                (残り {remaining}s で自動停止)
              </span>
            )}
          </div>
        </div>

        {/* 簡易波形 (CSS アニメ) */}
        <div className="flex h-10 items-end gap-1" aria-hidden>
          {Array.from({ length: 24 }).map((_, i) => (
            <span
              key={i}
              className="block w-1.5 rounded-sm"
              style={{
                height: `${20 + (i % 5) * 6}px`,
                background: isRecording ? "var(--mv-primary)" : "var(--mv-border)",
                transformOrigin: "bottom",
                animation: isRecording
                  ? `waveBar 0.9s ease-in-out ${(i % 6) * 0.07}s infinite`
                  : "none",
              }}
            />
          ))}
        </div>
      </div>

      {(recorderError || globalError) && (
        <div
          className="mt-3 flex items-center justify-between rounded-lg border px-4 py-3 text-sm"
          style={{
            borderColor: "var(--mv-error)",
            background: "#FDECEC",
            color: "var(--mv-error)",
          }}
          role="alert"
        >
          <span>
            {recorderError?.message ?? globalError}
            {recorderError && (
              <span className="ml-2 text-[var(--mv-text-sub)]">[{recorderError.kind}]</span>
            )}
          </span>
          <button
            type="button"
            onClick={handleReset}
            className="ml-3 rounded-md border border-[var(--mv-error)] px-2 py-1 text-xs text-[var(--mv-error)] hover:bg-white"
          >
            やり直す
          </button>
        </div>
      )}
    </section>
  );
}
