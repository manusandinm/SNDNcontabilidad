import { Pill } from "./ui";
import { QUOTE_STATUSES, type QuoteStatus } from "@/lib/types";

export function StatusPill({ status }: { status: QuoteStatus }) {
  const label = QUOTE_STATUSES.find((s) => s.id === status)?.label ?? status;
  const tone = status === "aceptado" ? "pos" : status === "rechazado" ? "neg" : status === "enviado" ? "brand" : "muted";
  return <Pill tone={tone}>{label}</Pill>;
}
