/**
 * Une trabajos, registro de eventos y ajustes en las entradas del planificador.
 * Código puro: se usa en servidor (páginas) y en el navegador (simulador).
 */
import type { CostSettings } from "./costing";
import type { PlanBlock, PlanJob, ScheduleSettings } from "./planner";
import { QUEUED_STATUSES, type ProductionEvent, type ProductionJob } from "./types";

/** Horas ya impresas de cada trabajo (suma de eventos "impresion"). */
export function doneHoursByJob(events: ProductionEvent[]): Record<string, number> {
  const done: Record<string, number> = {};
  for (const e of events) if (e.kind === "impresion" && e.jobId) done[e.jobId] = (done[e.jobId] ?? 0) + e.hours;
  return done;
}

export function scheduleFrom(s: CostSettings): ScheduleSettings {
  return { printDayStart: s.printDayStart, printDayEnd: s.printDayEnd, printWeekdays: s.printWeekdays };
}

export function queuedJobs(jobs: ProductionJob[]): ProductionJob[] {
  return jobs
    .filter((j) => QUEUED_STATUSES.includes(j.status))
    .sort((a, b) => a.position - b.position || a.createdAt.localeCompare(b.createdAt));
}

export type PlannerInput = {
  jobs: PlanJob[];
  blocks: PlanBlock[];
  settings: ScheduleSettings;
  today: string;
  nowHour: number;
  printedToday: number;
};

export function plannerInput(
  jobs: ProductionJob[],
  events: ProductionEvent[],
  settings: CostSettings,
  today: string,
  nowHour: number,
): PlannerInput {
  const done = doneHoursByJob(events);
  return {
    jobs: queuedJobs(jobs).map((j) => ({
      id: j.id,
      title: j.clientName ? `${j.title} · ${j.clientName}` : j.title,
      remainingHours: Math.max(0, j.totalHours - (done[j.id] ?? 0)),
      dueDate: j.dueDate,
    })),
    blocks: events.filter((e) => e.kind === "bloqueo" && e.date >= today).map((e) => ({ date: e.date, hours: e.hours })),
    settings: scheduleFrom(settings),
    today,
    nowHour,
    printedToday: events.filter((e) => e.kind === "impresion" && e.date === today).reduce((s, e) => s + e.hours, 0),
  };
}

/** Posición para un trabajo nuevo: delante del primero que tenga una fecha de entrega posterior. */
export function positionForDueDate(queue: ProductionJob[], dueDate: string | null): number {
  if (queue.length === 0) return 1;
  const last = queue[queue.length - 1].position;
  if (!dueDate) return last + 1;
  const idx = queue.findIndex((q) => !q.dueDate || q.dueDate > dueDate);
  if (idx < 0) return last + 1;
  const after = queue[idx].position;
  const before = idx > 0 ? queue[idx - 1].position : after - 2;
  return (before + after) / 2;
}
