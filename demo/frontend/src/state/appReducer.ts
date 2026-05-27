import type { ServiceId, ServiceResult, CompareResponse } from "@/types/api";

export type ServicePhase = "idle" | "pending" | "done" | "error";

export interface ServiceState {
  phase: ServicePhase;
  transcript: string;
  minutes: string;
  errorMessage: string;
  elapsedMs: number;
  startedAt: number | null;
}

export type RecordingPhase = "idle" | "recording" | "uploading";

export interface RecordingState {
  phase: RecordingPhase;
  startedAt: number | null;
}

export interface AppState {
  recording: RecordingState;
  services: Record<ServiceId, ServiceState>;
  lastResult: CompareResponse | null;
  globalError: string | null;
}

export type Action =
  | { type: "START_RECORD"; at: number }
  | { type: "STOP_RECORD" }
  | { type: "UPLOAD_BEGIN"; at: number }
  | { type: "SERVICE_RESULT"; result: ServiceResult }
  | { type: "GLOBAL_ERROR"; message: string | null }
  | { type: "CACHE_LAST_RESULT"; res: CompareResponse }
  | { type: "RESET" };

export function initialServiceState(): ServiceState {
  return {
    phase: "idle",
    transcript: "",
    minutes: "",
    errorMessage: "",
    elapsedMs: 0,
    startedAt: null,
  };
}

export function initialAppState(): AppState {
  return {
    recording: { phase: "idle", startedAt: null },
    services: {
      mocovoice: initialServiceState(),
      openai: initialServiceState(),
      anthropic: initialServiceState(),
    },
    lastResult: null,
    globalError: null,
  };
}

function allPending(): Record<ServiceId, ServiceState> {
  const now = Date.now();
  const mk = (): ServiceState => ({
    ...initialServiceState(),
    phase: "pending",
    startedAt: now,
  });
  return {
    mocovoice: mk(),
    openai: mk(),
    anthropic: mk(),
  };
}

export function appReducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case "START_RECORD":
      return {
        ...state,
        recording: { phase: "recording", startedAt: action.at },
        globalError: null,
      };
    case "STOP_RECORD":
      return {
        ...state,
        recording: { phase: "idle", startedAt: null },
      };
    case "UPLOAD_BEGIN":
      return {
        ...state,
        recording: { phase: "uploading", startedAt: action.at },
        services: allPending(),
        globalError: null,
      };
    case "SERVICE_RESULT": {
      const r = action.result;
      const cur = state.services[r.service];
      const phase: ServicePhase = r.status === "ok" ? "done" : "error";
      return {
        ...state,
        services: {
          ...state.services,
          [r.service]: {
            ...cur,
            phase,
            transcript: r.transcript ?? "",
            minutes: r.minutes ?? "",
            errorMessage: r.error ?? "",
            elapsedMs: r.elapsed_ms ?? 0,
          },
        },
      };
    }
    case "GLOBAL_ERROR":
      return { ...state, globalError: action.message };
    case "CACHE_LAST_RESULT":
      return { ...state, lastResult: action.res };
    case "RESET":
      return initialAppState();
    default:
      return state;
  }
}
