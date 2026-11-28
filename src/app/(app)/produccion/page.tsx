import { Suspense } from "react";
import Link from "next/link";
import { AlertTriangle, CalendarCheck, Gauge, Hourglass, Plus } from "lucide-react";
import { ButtonLink, Card, LoadingBlock, PageHeader, Pill, SectionLabel, Stat } from "@/components/ui";
import { quotePrintHours } from "@/lib/costing";
import { getSettings, listEvents, listJobs, listQuotes } from "@/lib/data";
import { addDays, dateLong, hoursShort, nowHourMadrid, pct, todayIso } from "@/lib/format";
import { buildPlan, daysBetween, loadRatio } from "@/lib/planner";
import { doneHoursByJob, plannerInput } from "@/lib/production";
import { DeliverButton } from "./DeliverButton";
import { ProductionBoard } from "./ProductionBoard";

export const metadata = { title: "Producción" };

async function Content() {
  const [jobs, events, settings, quotes] = await Promise.all([listJobs(), listEvents(), getSettings(), listQuotes()]);
  const today = todayIso();
  const input = plannerInput(jobs, events, settings, today, nowHourMadrid());
  const plan = buildPlan(input);
  const done = doneHoursByJob(events);

  const queuedHours = input.jobs.reduce((s, j) => s + j.remainingHours, 0);
  const late = input.jobs.filter((j) => plan.jobs[j.id].lateDays > 0 || plan.jobs[j.id].unscheduled);
  const freeFrom = plan.queueEnds ? (plan.days.find((d) => d.date === plan.queueEnds)?.free ? plan.queueEnds : addDays(plan.queueEnds, 1)) : today;

  const quotesInProduction = new Set(jobs.map((j) => j.quoteId).filter(Boolean));
  const acceptedQuotes = quotes
    .filter((q) => q.status === "aceptado" && !quotesInProduction.has(q.id))
    .map((q) => ({
      id: q.id,
      label: `${q.number} · ${q.clientName}`,
      // Horas de impresión con el margen de fallos de sus ajustes.
      hours: quotePrintHours(q.items) * (1 + q.settings.failureRate),
    }));

  const printed = jobs.filter((j) => j.status === "impreso");
  const delivered = jobs
    .filter((j) => j.status === "entregado")
    .sort((a, b) => (b.deliveredAt ?? "").localeCompare(a.deliveredAt ?? ""))
    .slice(0, 8);

  return (
    <>
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Horas en cola" value={hoursShort(queuedHours)} sub={`${input.jobs.length} trabajos`} icon={<Hourglass size={16} />} />
        <Stat
          label="Ocupación próximos 7 días"
          value={pct(loadRatio(plan, 7))}
          sub={`${pct(1 - loadRatio(plan, 7))} libre`}
          icon={<Gauge size={16} />}
        />
        <Stat
          label="Impresora libre desde"
          value={freeFrom === today ? "Hoy" : dateLong(freeFrom)}
          sub={freeFrom === today ? "Hay hueco ya" : `En ${daysBetween(today, freeFrom)} días`}
          icon={<CalendarCheck size={16} />}
        />
        <Stat
          label="Pedidos con retraso"
          value={String(late.length)}
          tone={late.length ? "neg" : "pos"}
          sub={late.length ? late.map((j) => j.title).join(", ") : "Todo llega a tiempo"}
          icon={<AlertTriangle size={16} />}
        />
      </div>

      {acceptedQuotes.length > 0 && (
        <Card tone="band" className="mb-6">
          <p className="font-bold">Presupuestos aceptados sin planificar</p>
          <ul className="mt-2 grid gap-2">
            {acceptedQuotes.map((q) => (
              <li key={q.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/70 px-3 py-2 text-sm">
                <span>
                  <b>{q.label}</b> <span className="text-ink-soft">· {hoursShort(q.hours)} de impresión</span>
                </span>
                <Link
                  href={`/produccion/nuevo?presupuesto=${q.id}`}
                  className="rounded-full bg-ink px-3.5 py-1.5 text-xs font-bold text-white hover:bg-ink-soft"
                >
                  Pasar a producción
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <ProductionBoard
        input={input}
        jobs={jobs.map((j) => ({
          id: j.id,
          title: j.title,
          clientName: j.clientName,
          totalHours: j.totalHours,
          dueDate: j.dueDate,
          status: j.status,
          done: done[j.id] ?? 0,
        }))}
        events={events}
        acceptedQuotes={acceptedQuotes}
      />

      <div className="mt-10 grid gap-6 xl:grid-cols-2">
        <Card>
          <SectionLabel className="mb-3">Impreso, pendiente de entregar</SectionLabel>
          {printed.length === 0 ? (
            <p className="text-sm text-muted">Nada pendiente de entrega.</p>
          ) : (
            <ul className="grid gap-3">
              {printed.map((j) => (
                <li key={j.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3 first:border-0 first:pt-0">
                  <span className="min-w-0">
                    <Link href={`/produccion/${j.id}`} className="block truncate font-semibold hover:underline">
                      {j.title}
                    </Link>
                    <span className="text-xs text-muted">
                      {j.clientName}
                      {j.dueDate && ` · entregar el ${dateLong(j.dueDate)}`}
                    </span>
                  </span>
                  <DeliverButton id={j.id} today={today} />
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <SectionLabel className="mb-3">Últimas entregas</SectionLabel>
          {delivered.length === 0 ? (
            <p className="text-sm text-muted">Todavía no hay entregas registradas.</p>
          ) : (
            <ul className="grid gap-2 text-sm">
              {delivered.map((j) => {
                const diff = j.dueDate && j.deliveredAt ? daysBetween(j.dueDate, j.deliveredAt) : null;
                return (
                  <li key={j.id} className="flex items-center justify-between gap-3 border-t border-line pt-2 first:border-0 first:pt-0">
                    <Link href={`/produccion/${j.id}`} className="min-w-0 truncate font-semibold hover:underline">
                      {j.title}
                      {j.clientName && <span className="font-normal text-muted"> · {j.clientName}</span>}
                    </Link>
                    <span className="flex shrink-0 items-center gap-2">
                      <span className="num text-muted">{j.deliveredAt ? dateLong(j.deliveredAt) : "—"}</span>
                      {diff !== null && (diff > 0 ? <Pill tone="neg">{diff} d tarde</Pill> : <Pill tone="pos">A tiempo</Pill>)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}

export default function ProductionPage() {
  return (
    <>
      <PageHeader
        title="Producción"
        highlight="y entregas"
        subtitle="Cola de impresión, capacidad de la impresora y fechas de entrega. El plan se recalcula solo con lo que registréis."
        actions={
          <ButtonLink href="/produccion/nuevo">
            <Plus size={16} /> Nuevo trabajo
          </ButtonLink>
        }
      />
      <Suspense fallback={<LoadingBlock />}>
        <Content />
      </Suspense>
    </>
  );
}
