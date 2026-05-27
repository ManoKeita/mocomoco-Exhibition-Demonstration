"use client";

import { useMemo } from "react";
import { CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { useApp } from "@/state/AppContext";
import { getLabel } from "@/lib/labels";
import { safeErrorMessage } from "@/lib/safeError";
import { diffMocovoiceTranscript } from "@/lib/diffTranscripts";
import type { ServiceId } from "@/types/api";
import type { ServiceState } from "@/state/appReducer";

interface Props {
  serviceId: ServiceId;
}

function StatusLine({ s }: { s: ServiceState }) {
  if (s.phase === "idle") {
    return <span className="text-[var(--mv-text-sub)]">待機中</span>;
  }
  if (s.phase === "pending") {
    return (
      <span className="inline-flex items-center gap-1 text-[var(--mv-primary)]">
        <Loader2 size={14} className="animate-spin" />
        処理中...
      </span>
    );
  }
  if (s.phase === "done") {
    return (
      <span className="inline-flex items-center gap-1 text-emerald-600">
        <CheckCircle2 size={14} />
        完了 ({(s.elapsedMs / 1000).toFixed(2)}s)
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-[var(--mv-error)]">
      <AlertCircle size={14} />
      エラー
    </span>
  );
}

function Skeleton() {
  return (
    <div className="space-y-2">
      <div className="skeleton h-3 w-11/12" />
      <div className="skeleton h-3 w-10/12" />
      <div className="skeleton h-3 w-8/12" />
    </div>
  );
}

export function ServiceColumn({ serviceId }: Props) {
  const { state } = useApp();
  const s = state.services[serviceId];
  const label = getLabel(serviceId);
  const isPrimary = label.variant === "primary";

  const cardStyle: React.CSSProperties = isPrimary
    ? {
        borderColor: "var(--mv-primary)",
        boxShadow: "0 1px 0 var(--mv-primary) inset, 0 4px 18px rgba(31, 111, 235, 0.08)",
      }
    : {
        borderColor: "var(--mv-border)",
      };

  const loading = s.phase === "pending";

  // mocoVoice カラムだけ transcript の文字単位差分ハイライトを出す。
  // 緑 = mocoVoice 独自 (他社両方に対応文字なし)、橙 = mocoVoice 弱点 (他社両方に別文字あり)
  const otherTranscripts = state.services;
  const mvSpans = useMemo(() => {
    if (!isPrimary) return null;
    if (s.phase !== "done" || !s.transcript) return null;
    const a = otherTranscripts.openai;
    const b = otherTranscripts.anthropic;
    if (a.phase !== "done" || b.phase !== "done") return null;
    return diffMocovoiceTranscript(s.transcript, a.transcript, b.transcript);
  }, [isPrimary, s.phase, s.transcript, otherTranscripts.openai, otherTranscripts.anthropic]);

  return (
    <article
      className="relative flex h-full flex-col overflow-hidden rounded-xl border bg-[var(--mv-card)] p-5 shadow-sm"
      style={cardStyle}
      data-service={serviceId}
    >
      <header className="mb-3 flex items-baseline justify-between">
        <h2
          className={
            isPrimary
              ? "text-3xl font-extrabold tracking-tight"
              : "text-xl font-bold tracking-tight"
          }
          style={{ color: isPrimary ? "var(--mv-primary)" : "var(--mv-text)" }}
        >
          {label.displayName}
        </h2>
        <div className="text-xs">
          <StatusLine s={s} />
        </div>
      </header>

      <section className="mb-4">
        <div className="mb-1 flex items-center justify-between">
          <h3 className="text-xs font-semibold text-[var(--mv-text-sub)]">文字起こし</h3>
          {mvSpans && mvSpans.some((sp) => sp.level !== "normal") && (
            <div className="flex items-center gap-2 text-[10px] text-[var(--mv-text-sub)]">
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-2 w-3 rounded-sm bg-emerald-200" />
                独自認識
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-2 w-3 rounded-sm bg-orange-200" />
                他社と差
              </span>
            </div>
          )}
        </div>
        <div
          className="scroll-thin max-h-40 min-h-[80px] overflow-y-auto rounded-md border border-[var(--mv-border)] bg-[var(--mv-bg)] p-3 text-sm leading-relaxed text-[var(--mv-text)]"
          aria-live="polite"
        >
          {loading ? (
            <Skeleton />
          ) : s.phase === "error" ? (
            <span
              className="text-[var(--mv-error)]"
              data-debug={s.errorMessage || ""}
            >
              {safeErrorMessage(s.errorMessage)}
            </span>
          ) : s.transcript ? (
            <span className="animate-fadeIn whitespace-pre-wrap">
              {mvSpans
                ? mvSpans.map((sp, i) =>
                    sp.level === "normal" ? (
                      <span key={i}>{sp.text}</span>
                    ) : (
                      <mark
                        key={i}
                        className={
                          sp.level === "green"
                            ? "rounded-sm bg-emerald-200/80 px-0.5 text-[var(--mv-text)]"
                            : "rounded-sm bg-orange-200/80 px-0.5 text-[var(--mv-text)]"
                        }
                        title={
                          sp.level === "green"
                            ? "mocoVoice 独自に拾った語"
                            : "A社・B社と異なる認識"
                        }
                      >
                        {sp.text}
                      </mark>
                    ),
                  )
                : s.transcript}
            </span>
          ) : (
            <span className="text-[var(--mv-text-sub)]">(まだ結果がありません)</span>
          )}
        </div>
      </section>

      <section>
        <h3 className="mb-1 text-xs font-semibold text-[var(--mv-text-sub)]">議事録</h3>
        <div
          className="scroll-thin max-h-72 min-h-[120px] overflow-y-auto rounded-md border border-[var(--mv-border)] bg-[var(--mv-bg)] p-3 text-sm leading-relaxed text-[var(--mv-text)]"
          aria-live="polite"
        >
          {loading ? (
            <Skeleton />
          ) : s.phase === "error" ? (
            <span className="text-[var(--mv-text-sub)]">—</span>
          ) : s.minutes ? (
            <span className="animate-fadeIn whitespace-pre-wrap">{s.minutes}</span>
          ) : (
            <span className="text-[var(--mv-text-sub)]">(議事録なし)</span>
          )}
        </div>
      </section>
    </article>
  );
}
