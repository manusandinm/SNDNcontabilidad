/**
 * Planificador de producción para una sola impresora.
 *
 * Reparte las horas pendientes de cada trabajo, en el orden de la cola,
 * sobre las horas disponibles de cada día (franja de impresión menos bloqueos).
 * Un trabajo puede repartirse en varios días: un pedido de 250 piezas son
 * muchas placas. El plan se recalcula siempre desde "ahora", así que si un día
 * no se imprimió lo previsto, lo pendiente se desplaza solo.
 *
 * Código puro, sin dependencias: se usa en servidor y en el navegador.
 */

export type ScheduleSettings = {
  /** Hora de inicio de la franja de impresión (8 = 08:00). */
  printDayStart: number;
  /** Hora de fin (23 = 23:00). */
  printDayEnd: number;
  /** Días de la semana con impresión, 0 = domingo … 6 = sábado. */
  printWeekdays: number[];
};

export type PlanJob = {
  id: string;
  title: string;
  /** Horas de impresión que faltan. */
  remainingHours: number;
  /** Fecha de entrega comprometida (YYYY-MM-DD) o null. */
  dueDate: string | null;
};

/** Horas en que la impresora no está disponible un día concreto. */
export type PlanBlock = { date: string; hours: number };

export type DayPlan = {
  date: string;
  /** Horas de la franja ese día (0 si no se imprime ese día de la semana). */
  window: number;
  /** Horas bloqueadas por incidencias. */
  blocked: number;
  /** Horas disponibles para planificar (ya descontado lo que ha pasado del día de hoy). */
  capacity: number;
  allocations: { jobId: string; hours: number }[];
  used: number;
  free: number;
};

export type JobPlan = {
  start: string | null;
  finish: string | null;
  /** Días de retraso respecto a la fecha de entrega (0 si llega a tiempo o no tiene fecha). */
  lateDays: number;
  /** No cabe en el horizonte calculado. */
  unscheduled: boolean;
};

export type Plan = {
  days: DayPlan[];
  jobs: Record<string, JobPlan>;
  /** Último día con trabajo planificado (cuando se vacía la cola). */
  queueEnds: string | null;
};

const EPS = 1e-6;

export function addDaysIso(iso: string, n: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function weekdayOf(iso: string): number {
  return new Date(`${iso}T12:00:00Z`).getUTCDay();
}

export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);
}

export function windowHours(s: ScheduleSettings): number {
  return Math.max(0, s.printDayEnd - s.printDayStart);
}

/**
 * Construye el plan desde hoy.
 * @param nowHour hora actual en decimal (14.5 = 14:30) para descontar lo que ya ha pasado de hoy.
 * @param printedToday horas ya registradas como impresas hoy: ocupan el hueco que queda de hoy.
 * @param minDays días mínimos a devolver (para pintar el calendario aunque la cola sea corta).
 */
export function buildPlan({
  jobs,
  settings,
  blocks,
  today,
  nowHour,
  printedToday = 0,
  minDays = 42,
  maxDays = 730,
}: {
  jobs: PlanJob[];
  settings: ScheduleSettings;
  blocks: PlanBlock[];
  today: string;
  nowHour: number;
  printedToday?: number;
  minDays?: number;
  maxDays?: number;
}): Plan {
  const blockedByDate = new Map<string, number>();
  for (const b of blocks) blockedByDate.set(b.date, (blockedByDate.get(b.date) ?? 0) + Math.max(0, b.hours));

  const queue = jobs.map((j) => ({ ...j, left: Math.max(0, j.remainingHours) }));
  const result: Record<string, JobPlan> = {};
  for (const j of jobs) result[j.id] = { start: null, finish: null, lateDays: 0, unscheduled: false };

  const days: DayPlan[] = [];
  let qi = 0;
  while (qi < queue.length && queue[qi].left <= EPS) {
    result[queue[qi].id].finish = today;
    qi++;
  }
  let queueEnds: string | null = null;

  for (let i = 0; i < maxDays; i++) {
    const date = addDaysIso(today, i);
    const enabled = settings.printWeekdays.includes(weekdayOf(date));
    const window = enabled ? windowHours(settings) : 0;
    const blocked = enabled ? Math.min(window, blockedByDate.get(date) ?? 0) : 0;
    let capacity = window - blocked;
    if (i === 0 && enabled) {
      // Hoy: solo lo que queda de franja, menos lo que ya se ha registrado como impreso hoy.
      const remainingToday = Math.max(0, settings.printDayEnd - Math.max(settings.printDayStart, nowHour));
      capacity = Math.min(capacity, remainingToday) - Math.max(0, printedToday);
    }
    capacity = Math.max(0, capacity);

    const allocations: { jobId: string; hours: number }[] = [];
    let free = capacity;
    while (free > EPS && qi < queue.length) {
      const job = queue[qi];
      const take = Math.min(free, job.left);
      allocations.push({ jobId: job.id, hours: take });
      if (!result[job.id].start) result[job.id].start = date;
      job.left -= take;
      free -= take;
      if (job.left <= EPS) {
        result[job.id].finish = date;
        queueEnds = date;
        qi++;
      }
    }
    days.push({ date, window, blocked, capacity, allocations, used: capacity - free, free });
    if (qi >= queue.length && i + 1 >= minDays) break;
  }

  for (const j of queue) {
    const r = result[j.id];
    if (!r.finish) r.unscheduled = true;
    if (j.dueDate && r.finish) r.lateDays = Math.max(0, daysBetween(j.dueDate, r.finish));
  }
  return { days, jobs: result, queueEnds };
}

/** Inserta un trabajo en la cola por fecha de entrega (los que no tienen fecha van al final). */
export function insertByDueDate<T extends { dueDate: string | null }>(queue: T[], job: T): T[] {
  if (!job.dueDate) return [...queue, job];
  const idx = queue.findIndex((q) => !q.dueDate || q.dueDate > job.dueDate!);
  return idx < 0 ? [...queue, job] : [...queue.slice(0, idx), job, ...queue.slice(idx)];
}

export type Simulation = {
  /** Poniéndolo al final de la cola. */
  atEnd: { finish: string | null; lateDays: number };
  /** Colándolo según su fecha de entrega. */
  byDueDate: { finish: string | null; lateDays: number; delayed: { id: string; title: string; lateDays: number }[] };
};

/** ¿Cuándo estaría un pedido nuevo de `hours` horas para `dueDate`? */
export function simulateNewJob(
  args: Omit<Parameters<typeof buildPlan>[0], "jobs"> & { jobs: PlanJob[] },
  hours: number,
  dueDate: string | null,
): Simulation {
  const candidate: PlanJob = { id: "__nuevo__", title: "Pedido nuevo", remainingHours: hours, dueDate };
  const base = buildPlan(args);

  const end = buildPlan({ ...args, jobs: [...args.jobs, candidate] }).jobs[candidate.id];
  const byDuePlan = buildPlan({ ...args, jobs: insertByDueDate(args.jobs, candidate) });
  const by = byDuePlan.jobs[candidate.id];

  const delayed = args.jobs
    .filter((j) => byDuePlan.jobs[j.id].lateDays > base.jobs[j.id].lateDays)
    .map((j) => ({ id: j.id, title: j.title, lateDays: byDuePlan.jobs[j.id].lateDays }));

  return {
    atEnd: { finish: end.finish, lateDays: end.lateDays },
    byDueDate: { finish: by.finish, lateDays: by.lateDays, delayed },
  };
}

/** Carga media (0–1) de los próximos `n` días con franja de impresión. */
export function loadRatio(plan: Plan, n: number): number {
  let cap = 0;
  let used = 0;
  for (const d of plan.days.slice(0, n)) {
    cap += d.capacity;
    used += d.used;
  }
  return cap > 0 ? used / cap : 0;
}
