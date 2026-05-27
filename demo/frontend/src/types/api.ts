// backend/app/services/base.py の ServiceResult と 1:1 で揃えること。
export type ServiceId = "mocovoice" | "openai" | "anthropic";
export type ServiceStatus = "ok" | "error" | "timeout";

export interface ServiceResult {
  service: ServiceId;
  status: ServiceStatus;
  transcript: string;
  minutes: string;
  error: string;
  elapsed_ms: number;
}

export interface AudioPayload {
  content_type: string;
  filename: string;
  size_bytes: number;
}

export interface CompareResponse {
  results: ServiceResult[];
  audio: AudioPayload;
}

export interface HealthResponse {
  status: string;
  services: Record<ServiceId, boolean>;
  max_audio_seconds: number;
}
