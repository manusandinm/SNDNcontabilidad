const eurFmt = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" });
const eurFmt0 = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const numFmt = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 2 });
const pctFmt = new Intl.NumberFormat("es-ES", { style: "percent", maximumFractionDigits: 1 });

export const eur = (n: number) => eurFmt.format(Number.isFinite(n) ? n : 0);
export const eur0 = (n: number) => eurFmt0.format(Number.isFinite(n) ? n : 0);
export const num = (n: number) => numFmt.format(Number.isFinite(n) ? n : 0);
export const pct = (n: number) => pctFmt.format(Number.isFinite(n) ? n : 0);

export const MONTHS = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

/** "2026-11-28" → "28/11/2026". */
export function dateEs(iso: string): string {
  if (!iso) return "";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

/** "2026-11-28" → "28 nov 2026". */
export function dateLong(iso: string): string {
  if (!iso) return "";
  const d = new Date(`${iso.slice(0, 10)}T12:00:00`);
  return d.toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" });
}

/** Fecha de hoy en la zona horaria de Madrid, formato YYYY-MM-DD. */
export function todayIso(): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(new Date());
}

/** Hora actual en Madrid en decimal (14:30 → 14.5). */
export function nowHourMadrid(): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Madrid",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const h = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
  const m = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  return h + m / 60;
}

/** Horas decimales con una cifra: 4,5 h. */
export function hoursShort(h: number): string {
  const r = Math.round(h * 10) / 10;
  return `${r.toLocaleString("es-ES")} h`;
}

export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Horas decimales → "3 h 18 min". */
export function hoursLabel(h: number): string {
  const total = Math.round(h * 60);
  const hh = Math.floor(total / 60);
  const mm = total % 60;
  if (hh && mm) return `${hh} h ${mm} min`;
  if (hh) return `${hh} h`;
  return `${mm} min`;
}
