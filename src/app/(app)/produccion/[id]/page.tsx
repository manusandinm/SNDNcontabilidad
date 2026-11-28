import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileText, ReceiptEuro } from "lucide-react";
import { Card, LoadingBlock, PageHeader, SectionLabel } from "@/components/ui";
import { quotePrintHours } from "@/lib/costing";
import { getJob, getQuote, getSettings, listEvents, listJobs } from "@/lib/data";
import { dateLong, hoursShort, nowHourMadrid, todayIso } from "@/lib/format";
import { doneHoursByJob, plannerInput } from "@/lib/production";
import { EVENT_KINDS } from "@/lib/types";
import { JobForm } from "../JobForm";

export const metadata = { title: "Trabajo de producción" };

async function Content({ params }: { params: PageProps<"/produccion/[id]">["params"] }) {
  const { id } = await params;
  const [job, jobs, events, settings] = await Promise.all([getJob(id), listJobs(), listEvents(), getSettings()]);
  if (!job) notFound();
  const quote = job.quoteId ? await getQuote(job.quoteId) : null;
  const today = todayIso();
  const input = plannerInput(jobs, events, settings, today, nowHourMadrid());
  const done = doneHoursByJob(events)[job.id] ?? 0;
  const history = events.filter((e) => e.jobId === job.id);
  const { id: _id, createdAt: _c, updatedAt: _u, ...initial } = job;

  return (
    <>
      <PageHeader title={job.title} subtitle={job.clientName || undefined} />
      {quote && (
        <div className="mb-6 flex flex-wrap gap-2">
          <Link
            href={`/presupuestos/${quote.id}`}
            className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-sm font-bold hover:border-ink/30"
          >
            <FileText size={16} /> Ver presupuesto {quote.number}
          </Link>
          {job.status === "entregado" && (
            <Link
              href={`/movimientos/nuevo?presupuesto=${quote.id}`}
              className="inline-flex items-center gap-2 rounded-full bg-brand px-4 py-2 text-sm font-bold hover:bg-brand-strong"
            >
              <ReceiptEuro size={16} /> Registrar cobro
            </Link>
          )}
        </div>
      )}
      <JobForm
        id={job.id}
        initial={initial}
        input={input}
        doneHours={done}
        quoteHours={quote ? { raw: quotePrintHours(quote.items), failureRate: quote.settings.failureRate } : null}
        today={today}
      />
      <Card className="mt-6">
        <SectionLabel className="mb-3">Historial de impresión e incidencias</SectionLabel>
        {history.length === 0 ? (
          <p className="text-sm text-muted">
            Sin registros. Desde el calendario de Producción puedes marcar lo impreso cada día, fallos y paradas.
          </p>
        ) : (
          <ul className="grid gap-2 text-sm">
            {history.map((e) => (
              <li key={e.id} className="flex items-start justify-between gap-3 border-t border-line pt-2 first:border-0 first:pt-0">
                <span>
                  <span className="font-semibold">{EVENT_KINDS.find((k) => k.id === e.kind)?.label}</span>
                  {e.note && <span className="block text-xs text-muted">{e.note}</span>}
                </span>
                <span className="num shrink-0 text-right text-muted">
                  {dateLong(e.date)}
                  {e.hours > 0 && <span className="block font-semibold text-ink">{hoursShort(e.hours)}</span>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

export default function JobPage({ params }: PageProps<"/produccion/[id]">) {
  return (
    <>
      <Link href="/produccion" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink">
        <ArrowLeft size={16} /> Producción
      </Link>
      <Suspense fallback={<LoadingBlock />}>
        <Content params={params} />
      </Suspense>
    </>
  );
}
