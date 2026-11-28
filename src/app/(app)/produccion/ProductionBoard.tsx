"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, CalendarClock, Check, Flag, Trash2, Wrench } from "lucide-react";
import { addEvent, deleteEvent, moveJob } from "@/app/actions/production";
import { NumberInput } from "@/components/NumberInput";
import { Button, Card, cx, Field, Pill, SectionLabel } from "@/components/ui";
import { dateLong, hoursShort } from "@/lib/format";
import { addDaysIso, buildPlan, simulateNewJob, weekdayOf, type DayPlan } from "@/lib/planner";
import type { PlannerInput } from "@/lib/production";
import { EVENT_KINDS, type EventKind, type ProductionEvent, type ProductionJob } from "@/lib/types";

const WEEK = ["L", "M", "X", "J", "V", "S", "D"];
const MONTHS_SHORT = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

type JobMeta = Pick<ProductionJob, "id" | "title" | "clientName" | "totalHours" | "dueDate" | "status"> & { done: number };

export function ProductionBoard({
  input,
  jobs,
  events,
  acceptedQuotes,
}: {
  input: PlannerInput;
  jobs: JobMeta[];
  events: ProductionEvent[];
  acceptedQuotes: { id: string; label: string; hours: number }[];
}) {
  const plan = useMemo(() => buildPlan(input), [input]);
  const jobById = useMemo(() => Object.fromEntries(jobs.map((j) => [j.id, j])), [jobs]);
  const [selected, setSelected] = useState(input.today);

  // Calendario: 6 semanas desde el lunes de esta semana.
  const start = addDaysIso(input.today, -((weekdayOf(input.today) + 6) % 7));
  const cells = Array.from({ length: 42 }, (_, i) => addDaysIso(start, i));
  const planByDate = Object.fromEntries(plan.days.map((d) => [d.date, d]));
  const dueByDate: Record<string, JobMeta[]> = {};
  for (const j of jobs) if (j.dueDate && j.status !== "entregado" && j.status !== "cancelado") (dueByDate[j.dueDate] ??= []).push(j);
  const eventsByDate: Record<string, ProductionEvent[]> = {};
  for (const e of events) (eventsByDate[e.date] ??= []).push(e);
  const windowH = Math.max(0, input.settings.printDayEnd - input.settings.printDayStart);

  return (
    <div className="grid gap-6">
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card className="p-3 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="font-bold">Calendario de impresión</p>
            <p className="text-xs text-muted">
              Franja {input.settings.printDayStart}:00–{input.settings.printDayEnd}:00 · {windowH} h/día
            </p>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-xs font-bold text-muted">
            {WEEK.map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {cells.map((date) => (
              <DayCell
                key={date}
                date={date}
                today={input.today}
                day={planByDate[date]}
                enabled={input.settings.printWeekdays.includes(weekdayOf(date))}
                windowH={windowH}
                past={date < input.today}
                printedPast={(eventsByDate[date] ?? []).filter((e) => e.kind === "impresion").reduce((s, e) => s + e.hours, 0)}
                dues={dueByDate[date] ?? []}
                jobById={jobById}
                selected={selected === date}
                onSelect={() => setSelected(date)}
                showMonth={date === start || date.endsWith("-01")}
              />
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-4 rounded-full bg-brand" /> Ocupado (planificado)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-4 rounded-full bg-[#c9c1b6]" /> Impreso / no disponible
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Flag size={12} className="text-neg" /> Fecha de entrega
            </span>
          </div>
        </Card>

        <DayPanel
          date={selected}
          today={input.today}
          day={planByDate[selected]}
          events={eventsByDate[selected] ?? []}
          dues={dueByDate[selected] ?? []}
          jobs={jobs}
          jobById={jobById}
        />
      </div>

      <Simulator input={input} acceptedQuotes={acceptedQuotes} />

      <Queue input={input} plan={plan} jobById={jobById} />
    </div>
  );
}

function DayCell({
  date,
  today,
  day,
  enabled,
  windowH,
  past,
  printedPast,
  dues,
  jobById,
  selected,
  onSelect,
  showMonth,
}: {
  date: string;
  today: string;
  day: DayPlan | undefined;
  enabled: boolean;
  windowH: number;
  past: boolean;
  printedPast: number;
  dues: JobMeta[];
  jobById: Record<string, JobMeta>;
  selected: boolean;
  onSelect: () => void;
  showMonth: boolean;
}) {
  const d = Number(date.slice(8, 10));
  const m = Number(date.slice(5, 7)) - 1;
  // Barra sobre la franja completa del día: gris = ya no disponible (bloqueos u horas
  // ya pasadas hoy) o impreso en días pasados; amarillo = planificado.
  const unavailable = day ? Math.max(0, day.window - day.capacity) : 0;
  const plannedPct = day && windowH ? (day.used / windowH) * 100 : 0;
  const grayPct = windowH ? Math.min(100, ((past ? printedPast : unavailable) / windowH) * 100) : 0;

  return (
    <button
      type="button"
      onClick={onSelect}
      className={cx(
        "flex min-h-[92px] flex-col gap-1 rounded-xl border p-1.5 text-left transition-colors sm:min-h-[104px] sm:p-2",
        selected ? "border-ink ring-1 ring-ink" : "border-line hover:border-ink/30",
        !enabled && "bg-[repeating-linear-gradient(135deg,#faf7f2,#faf7f2_6px,#f1ece4_6px,#f1ece4_8px)]",
        past && enabled && "bg-[#faf8f4]",
        date === today && "bg-brand-soft",
      )}
    >
      <div className="flex items-center justify-between">
        <span className={cx("text-xs font-bold sm:text-sm", past && "text-muted", date === today && "rounded-full bg-ink px-1.5 text-white")}>
          {d}
          {showMonth && <span className="ml-1 font-normal text-muted">{MONTHS_SHORT[m]}</span>}
        </span>
        {dues.length > 0 && <Flag size={13} className="text-neg" aria-label="Fecha de entrega" />}
      </div>
      {enabled ? (
        <>
          <div className="flex h-1.5 overflow-hidden rounded-full bg-[#efe9df]">
            <div className="bg-[#c9c1b6]" style={{ width: `${grayPct}%` }} />
            {!past && <div className="bg-brand" style={{ width: `${Math.min(100 - grayPct, plannedPct)}%` }} />}
          </div>
          <span className="num text-[0.68rem] leading-tight text-muted sm:text-xs">
            {past
              ? printedPast
                ? `${hoursShort(printedPast)} impresas`
                : "—"
              : day
                ? day.free < 0.05
                  ? "Lleno"
                  : `${hoursShort(day.free)} libres`
                : "—"}
          </span>
          {!past &&
            day?.allocations.slice(0, 2).map((a) => (
              <span key={a.jobId} className="hidden truncate text-[0.7rem] leading-tight sm:block">
                {jobById[a.jobId]?.title ?? "—"}
              </span>
            ))}
          {!past && (day?.allocations.length ?? 0) > 2 && (
            <span className="hidden text-[0.7rem] text-muted sm:block">+{day!.allocations.length - 2} más</span>
          )}
        </>
      ) : (
        <span className="text-[0.68rem] text-muted">Sin impresión</span>
      )}
    </button>
  );
}

function DayPanel({
  date,
  today,
  day,
  events,
  dues,
  jobs,
  jobById,
}: {
  date: string;
  today: string;
  day: DayPlan | undefined;
  events: ProductionEvent[];
  dues: JobMeta[];
  jobs: JobMeta[];
  jobById: Record<string, JobMeta>;
}) {
  const [pending, start] = useTransition();
  const [kindChoice, setKind] = useState<EventKind>("impresion");
  const [jobId, setJobId] = useState<string>("");
  const [hours, setHours] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const isFuture = date > today;
  // En días futuros solo tiene sentido anotar paradas o notas.
  const allowedKinds = EVENT_KINDS.filter((k) => !isFuture || k.id === "bloqueo" || k.id === "nota");
  const kind: EventKind = allowedKinds.some((k) => k.id === kindChoice) ? kindChoice : "bloqueo";
  const activeJobs = jobs.filter((j) => j.status === "pendiente" || j.status === "imprimiendo");

  function submit(payload: { kind: EventKind; jobId: string | null; hours: number; note: string }) {
    setError(null);
    start(async () => {
      const res = await addEvent({ ...payload, date });
      if (!res.ok) setError(res.error);
      else {
        setHours(null);
        setNote("");
      }
    });
  }

  return (
    <Card className="grid content-start gap-4 xl:sticky xl:top-6 xl:self-start">
      <div>
        <p className="text-sm font-semibold capitalize text-muted">
          {new Date(`${date}T12:00:00`).toLocaleDateString("es-ES", { weekday: "long" })}
        </p>
        <p className="text-xl font-extrabold">{dateLong(date)}</p>
      </div>

      {dues.length > 0 && (
        <div className="rounded-xl bg-[#fbe6e2] px-3 py-2 text-sm">
          <p className="flex items-center gap-1.5 font-bold text-neg">
            <Flag size={14} /> Entregas este día
          </p>
          {dues.map((j) => (
            <Link key={j.id} href={`/produccion/${j.id}`} className="block truncate hover:underline">
              {j.title}
              {j.clientName && <span className="text-muted"> · {j.clientName}</span>}
            </Link>
          ))}
        </div>
      )}

      {day && (
        <div className="grid gap-1 text-sm">
          <div className="flex justify-between">
            <span className="text-muted">Disponible</span>
            <span className="num font-semibold">{hoursShort(day.capacity)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted">Planificado</span>
            <span className="num font-semibold">{hoursShort(day.used)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted">Libre</span>
            <span className="num font-bold text-pos">{hoursShort(day.free)}</span>
          </div>
          {day.blocked > 0 && (
            <div className="flex justify-between">
              <span className="text-muted">No disponible</span>
              <span className="num font-semibold text-neg">{hoursShort(day.blocked)}</span>
            </div>
          )}
        </div>
      )}

      {day && day.allocations.length > 0 && (
        <div>
          <SectionLabel className="mb-2">Plan</SectionLabel>
          <ul className="grid gap-2">
            {day.allocations.map((a) => (
              <li key={a.jobId} className="flex items-center justify-between gap-2 text-sm">
                <Link href={`/produccion/${a.jobId}`} className="min-w-0 truncate font-semibold hover:underline">
                  {jobById[a.jobId]?.title}
                </Link>
                <span className="flex shrink-0 items-center gap-2">
                  <span className="num text-muted">{hoursShort(a.hours)}</span>
                  {!isFuture && (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => submit({ kind: "impresion", jobId: a.jobId, hours: Math.round(a.hours * 100) / 100, note: "" })}
                      className="inline-flex items-center gap-1 rounded-full bg-ink px-2.5 py-1 text-xs font-bold text-white hover:bg-ink-soft disabled:opacity-50"
                      title="Registrar estas horas como impresas"
                    >
                      <Check size={12} /> Hecho
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {events.length > 0 && (
        <div>
          <SectionLabel className="mb-2">Registro</SectionLabel>
          <ul className="grid gap-1.5 text-sm">
            {events.map((e) => (
              <li key={e.id} className="flex items-start justify-between gap-2">
                <span className="min-w-0">
                  <span className="font-semibold">{EVENT_KINDS.find((k) => k.id === e.kind)?.label}</span>
                  {e.hours > 0 && <span className="num text-muted"> · {hoursShort(e.hours)}</span>}
                  {e.jobId && jobById[e.jobId] && <span className="block truncate text-xs text-muted">{jobById[e.jobId].title}</span>}
                  {e.note && <span className="block text-xs text-muted">{e.note}</span>}
                </span>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => confirm("¿Borrar este registro?") && start(() => deleteEvent(e.id))}
                  className="rounded-lg p-1 text-muted hover:bg-[#fbe6e2] hover:text-neg"
                  title="Borrar"
                >
                  <Trash2 size={14} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid gap-3 rounded-xl bg-cream p-3">
        <p className="flex items-center gap-1.5 text-sm font-bold">
          <Wrench size={14} /> Registrar en este día
        </p>
        <select className="input" value={kind} onChange={(e) => setKind(e.target.value as EventKind)}>
          {allowedKinds.map((k) => (
            <option key={k.id} value={k.id}>
              {k.label}
            </option>
          ))}
        </select>
        {(kind === "impresion" || kind === "fallo") && (
          <select className="input" value={jobId} onChange={(e) => setJobId(e.target.value)}>
            <option value="">{kind === "impresion" ? "¿Qué trabajo?" : "Trabajo (opcional)"}</option>
            {(kind === "impresion" ? activeJobs : jobs).map((j) => (
              <option key={j.id} value={j.id}>
                {j.title}
              </option>
            ))}
          </select>
        )}
        {kind !== "nota" && (
          <Field label={kind === "bloqueo" ? "Horas sin impresora" : kind === "fallo" ? "Horas perdidas" : "Horas impresas"}>
            <div className="flex gap-2">
              <NumberInput value={hours} onChange={setHours} suffix="h" />
              {kind === "bloqueo" && day && (
                <button
                  type="button"
                  className="shrink-0 rounded-xl border border-line bg-surface px-3 text-xs font-bold hover:border-ink/30"
                  onClick={() => setHours(day.window)}
                >
                  Todo el día
                </button>
              )}
            </div>
          </Field>
        )}
        <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Nota (opcional)" />
        {error && <p className="text-sm font-semibold text-neg">{error}</p>}
        <Button
          disabled={pending}
          onClick={() => submit({ kind, jobId: jobId || null, hours: hours ?? 0, note })}
          className="w-full"
        >
          {pending ? "Guardando…" : "Guardar"}
        </Button>
        <p className="text-xs text-muted">
          {kind === "bloqueo"
            ? "Esas horas se quitan de la capacidad y el plan se reorganiza."
            : kind === "fallo"
              ? "Queda anotado. Las horas pendientes del trabajo no cambian: habrá que reimprimir."
              : kind === "impresion"
                ? "Descuenta horas del trabajo. Lo no impreso se pasa solo a los días siguientes."
                : "Anotación libre para el historial."}
        </p>
      </div>
    </Card>
  );
}

function lateLabel(finish: string | null, lateDays: number, due: string | null) {
  if (!finish) return <Pill tone="neg">No cabe en 2 años</Pill>;
  if (!due) return <Pill tone="muted">Sin fecha</Pill>;
  if (lateDays > 0) return <Pill tone="neg">{lateDays} {lateDays === 1 ? "día" : "días"} tarde</Pill>;
  return <Pill tone="pos">A tiempo</Pill>;
}

function Simulator({ input, acceptedQuotes }: { input: PlannerInput; acceptedQuotes: { id: string; label: string; hours: number }[] }) {
  const [hours, setHours] = useState<number | null>(null);
  const [due, setDue] = useState("");
  const [quoteId, setQuoteId] = useState("");
  const sim = hours && hours > 0 ? simulateNewJob(input, hours, due || null) : null;

  return (
    <Card tone="cream">
      <div className="mb-4 flex items-center gap-2">
        <CalendarClock className="text-brand-strong" />
        <p className="text-lg font-extrabold">¿Cuándo puedo entregar un pedido nuevo?</p>
      </div>
      <div className="grid gap-4 md:grid-cols-[1fr_1fr_1fr]">
        <Field label="Desde un presupuesto aceptado" hint="Opcional: rellena las horas">
          <select
            className="input"
            value={quoteId}
            onChange={(e) => {
              setQuoteId(e.target.value);
              const q = acceptedQuotes.find((x) => x.id === e.target.value);
              if (q) setHours(Math.round(q.hours * 100) / 100);
            }}
          >
            <option value="">—</option>
            {acceptedQuotes.map((q) => (
              <option key={q.id} value={q.id}>
                {q.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Horas de impresión">
          <NumberInput value={hours} onChange={setHours} suffix="h" />
        </Field>
        <Field label="Fecha que pide el cliente">
          <input type="date" className="input" value={due} min={input.today} onChange={(e) => setDue(e.target.value)} />
        </Field>
      </div>
      {sim && (
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <div className="rounded-xl bg-white p-4">
            <p className="text-sm font-semibold text-muted">Al final de la cola</p>
            <p className="mt-1 text-2xl font-extrabold">{sim.atEnd.finish ? dateLong(sim.atEnd.finish) : "No cabe"}</p>
            <div className="mt-2">{lateLabel(sim.atEnd.finish, sim.atEnd.lateDays, due || null)}</div>
            <p className="mt-2 text-xs text-muted">Sin mover nada de lo que ya está planificado.</p>
          </div>
          <div className="rounded-xl bg-white p-4">
            <p className="text-sm font-semibold text-muted">Colándolo por fecha de entrega</p>
            <p className="mt-1 text-2xl font-extrabold">{sim.byDueDate.finish ? dateLong(sim.byDueDate.finish) : "No cabe"}</p>
            <div className="mt-2">{lateLabel(sim.byDueDate.finish, sim.byDueDate.lateDays, due || null)}</div>
            <p className="mt-2 text-xs text-muted">
              {sim.byDueDate.delayed.length === 0
                ? "Ningún otro pedido se retrasa."
                : `Se retrasarían: ${sim.byDueDate.delayed.map((d) => `${d.title} (${d.lateDays} d tarde)`).join(", ")}.`}
            </p>
          </div>
        </div>
      )}
      {quoteId && (
        <div className="mt-4">
          <Link
            href={`/produccion/nuevo?presupuesto=${quoteId}${due ? `&entrega=${due}` : ""}`}
            className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-bold text-white hover:bg-ink-soft"
          >
            Pasar este presupuesto a producción
          </Link>
        </div>
      )}
    </Card>
  );
}

function Queue({
  input,
  plan,
  jobById,
}: {
  input: PlannerInput;
  plan: ReturnType<typeof buildPlan>;
  jobById: Record<string, JobMeta>;
}) {
  const [pending, start] = useTransition();
  if (input.jobs.length === 0) {
    return (
      <Card>
        <SectionLabel className="mb-2">Cola de impresión</SectionLabel>
        <p className="text-sm text-muted">No hay nada en cola. La impresora está libre.</p>
      </Card>
    );
  }
  return (
    <div>
      <SectionLabel className="mb-3">Cola de impresión</SectionLabel>
      <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="bg-cream text-left">
            <tr>
              <th className="w-10 px-3 py-3 font-bold">#</th>
              <th className="px-3 py-3 font-bold">Trabajo</th>
              <th className="px-3 py-3 font-bold">Progreso</th>
              <th className="px-3 py-3 font-bold">Empieza</th>
              <th className="px-3 py-3 font-bold">Termina</th>
              <th className="px-3 py-3 font-bold">Entrega</th>
              <th className="px-3 py-3 font-bold">Estado</th>
              <th className="px-3 py-3" />
            </tr>
          </thead>
          <tbody>
            {input.jobs.map((pj, i) => {
              const j = jobById[pj.id];
              const p = plan.jobs[pj.id];
              const pct = j && j.totalHours ? Math.min(100, (j.done / j.totalHours) * 100) : 0;
              return (
                <tr key={pj.id} className="border-t border-line">
                  <td className="px-3 py-3 font-bold text-muted">{i + 1}</td>
                  <td className="max-w-[240px] px-3 py-3">
                    <Link href={`/produccion/${pj.id}`} className="block truncate font-semibold hover:underline">
                      {j?.title}
                    </Link>
                    {j?.clientName && <span className="block truncate text-xs text-muted">{j.clientName}</span>}
                  </td>
                  <td className="px-3 py-3">
                    <div className="h-1.5 w-24 overflow-hidden rounded-full bg-[#efe9df]">
                      <div className="h-full bg-brand" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="num text-xs text-muted">
                      {hoursShort(j?.done ?? 0)} de {hoursShort(j?.totalHours ?? 0)}
                    </span>
                  </td>
                  <td className="num px-3 py-3">{p.start ? dateLong(p.start) : "—"}</td>
                  <td className="num px-3 py-3 font-semibold">{p.finish ? dateLong(p.finish) : "—"}</td>
                  <td className="num px-3 py-3">{pj.dueDate ? dateLong(pj.dueDate) : "—"}</td>
                  <td className="px-3 py-3">{lateLabel(p.finish, p.lateDays, pj.dueDate)}</td>
                  <td className="px-3 py-3">
                    <div className="flex justify-end gap-1">
                      <button
                        type="button"
                        disabled={pending || i === 0}
                        onClick={() => start(() => moveJob(pj.id, -1))}
                        className="rounded-lg p-1.5 text-muted hover:bg-cream hover:text-ink disabled:opacity-30"
                        title="Subir en la cola"
                      >
                        <ArrowUp size={16} />
                      </button>
                      <button
                        type="button"
                        disabled={pending || i === input.jobs.length - 1}
                        onClick={() => start(() => moveJob(pj.id, 1))}
                        className="rounded-lg p-1.5 text-muted hover:bg-cream hover:text-ink disabled:opacity-30"
                        title="Bajar en la cola"
                      >
                        <ArrowDown size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-muted">
        La impresora sigue este orden y reparte cada trabajo en las horas libres de cada día. Los nuevos se colocan
        según su fecha de entrega; usa las flechas para cambiar prioridades.
      </p>
    </div>
  );
}
