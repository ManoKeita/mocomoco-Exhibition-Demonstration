import type { ServiceId } from "@/types/api";

export interface ServiceLabel {
  id: ServiceId;
  displayName: string;
  variant: "primary" | "neutral";
}

export const SERVICE_LABELS: ServiceLabel[] = [
  { id: "mocovoice", displayName: "モコボイス", variant: "primary" },
  { id: "openai", displayName: "A社", variant: "neutral" },
  { id: "anthropic", displayName: "B社", variant: "neutral" },
];

export const SERVICE_ORDER: ServiceId[] = SERVICE_LABELS.map((s) => s.id);

export function getLabel(id: ServiceId): ServiceLabel {
  return (
    SERVICE_LABELS.find((s) => s.id === id) ?? {
      id,
      displayName: id,
      variant: "neutral",
    }
  );
}
