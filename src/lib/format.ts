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
