import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Factory, Layers, Package, PaintBucket, PencilRuler, Printer, Truck } from "lucide-react";
import { StatusPill } from "@/components/StatusPill";
import { Card, LoadingBlock, Pill, SectionLabel } from "@/components/ui";
import { computeItem, computeTotals, MATERIALS, PRINT_TYPES, quotePrintHours } from "@/lib/costing";
import { getQuote, getSettings, listEvents, listJobs } from "@/lib/data";
import { dateLong, eur, hoursLabel, hoursShort, nowHourMadrid, num, pct, todayIso } from "@/lib/format";
import { buildPlan, daysBetween } from "@/lib/planner";
import { doneHoursByJob, plannerInput } from "@/lib/production";
import { JOB_STATUSES, type ProductionJob, type Quote } from "@/lib/types";
import { QuoteActions } from "./QuoteActions";

export const metadata = { title: "Presupuesto" };

const label = (list: readonly { id: string; label: string }[], id: string) => list.find((x) => x.id === id)?.label ?? id;

function Proposal({ quote }: { quote: Quote }) {
  const s = quote.settings;
  const totals = computeTotals(quote.items, s);
  const single = quote.items.length === 1 ? quote.items[0] : null;
  const singleCost = single ? computeItem(single, s) : null;
  const hasDesign = quote.items.some((i) => i.designHours > 0);
  const printTypes = [...new Set(quote.items.map((i) => label(PRINT_TYPES, i.printType)))];
  const materials = [...new Set(quote.items.map((i) => label(MATERIALS, i.material)))];

  const includes = [
    hasDesign && { icon: PencilRuler, text: "Diseño exclusivo" },
    { icon: Factory, text: "Fabricación incluida" },
    { icon: Layers, text: `${num(totals.units)} unidades` },
    { icon: PaintBucket, text: printTypes.join(" · ") },
  ].filter(Boolean) as { icon: typeof Factory; text: string }[];

  return (
    <article className="print-area mx-auto max-w-4xl overflow-hidden rounded-3xl border border-line bg-surface shadow-[0_10px_40px_rgba(20,20,20,0.06)]">
      <div className="px-6 pt-8 sm:px-12 sm:pt-12">
        <div className="flex items-start justify-between gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-sndn.svg" alt="SNDN Works" className="h-10 w-auto" />
          <div className="text-right text-sm">
            <p className="font-bold">Propuesta {quote.number}</p>
            <p className="text-muted">{dateLong(quote.date)}</p>
          </div>
        </div>

        <h1 className="mt-10 text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
          {quote.title || "Diseño y fabricación a medida,"}
          <br />
          <span className="text-brand-strong">para {quote.clientName}.</span>
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-ink-soft">
          Propuesta de {hasDesign ? "diseño y " : ""}fabricación en impresión 3D ({materials.join(", ")}).
        </p>

        <SectionLabel className="mt-10">Incluye</SectionLabel>
        <div className="mt-5 grid grid-cols-2 gap-y-5 sm:grid-cols-4">
          {includes.map(({ icon: Icon, text }, i) => (
            <div
              key={text}
              className={`flex flex-col items-center gap-2 px-3 text-center ${i > 0 ? "sm:border-l sm:border-brand" : ""}`}
            >
              <Icon size={34} strokeWidth={1.6} className="text-brand-strong" />
              <span className="text-[0.95rem] leading-tight">{text}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-10 px-6 sm:px-12">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b-2 border-ink text-left">
              <th className="py-2 font-bold">Pieza</th>
              <th className="hidden py-2 font-bold sm:table-cell">Acabado</th>
              <th className="py-2 text-right font-bold">Uds</th>
              <th className="py-2 text-right font-bold">Precio/ud</th>
              <th className="py-2 text-right font-bold">Importe</th>
            </tr>
          </thead>
          <tbody>
            {quote.items.map((it, idx) => {
              const c = computeItem(it, s);
              return (
                <tr key={it.id} className="border-b border-line">
                  <td className="py-3">
                    <p className="font-semibold">{it.name || `Pieza ${idx + 1}`}</p>
                    {it.extrasLabel && <p className="text-xs text-muted">Incluye: {it.extrasLabel}</p>}
                  </td>
                  <td className="hidden py-3 text-muted sm:table-cell">
                    {label(MATERIALS, it.material)} · {label(PRINT_TYPES, it.printType)}
                  </td>
                  <td className="num py-3 text-right">{num(it.quantity)}</td>
                  <td className="num py-3 text-right">{eur(c.unitPrice)}</td>
                  <td className="num py-3 text-right font-semibold">{eur(c.totalPrice)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-8 grid gap-4 px-6 sm:grid-cols-2 sm:px-12">
        <div className="flex gap-5 rounded-2xl bg-cream p-6">
          <Package size={44} strokeWidth={1.5} className="shrink-0" />
          <div className="border-l border-brand pl-5">
            <p className="text-lg font-extrabold">Qué se entrega</p>
            <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-ink-soft">
              {quote.notes ||
                `${hasDesign ? "Desarrollo del diseño final y f" : "F"}abricación completa de la tirada acordada, preparada para su entrega.`}
            </p>
          </div>
        </div>
        <div className="flex gap-5 rounded-2xl border border-line p-6">
          <Truck size={44} strokeWidth={1.5} className="shrink-0 text-brand-strong" />
          <div className="border-l border-brand pl-5">
            <p className="text-lg font-extrabold">Condiciones</p>
            <p className="mt-1 text-sm leading-relaxed text-ink-soft">
              Precios sin IVA ({pct(s.ivaRate)}).
              {quote.validUntil && <> Propuesta válida hasta el {dateLong(quote.validUntil)}.</>}
            </p>
          </div>
        </div>
      </div>

      <div className="m-4 mt-8 rounded-3xl bg-brand-band px-6 py-6 sm:m-6 sm:px-10">
        {single && singleCost ? (
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-between">
            <span className="rounded-2xl bg-white px-6 py-3 text-3xl font-extrabold">{num(single.quantity)} uds</span>
            <span className="text-center">
              <span className="num text-4xl font-extrabold">{eur(singleCost.unitPrice)}</span>
              <span className="ml-2 text-lg">/ unidad + IVA</span>
            </span>
            <span className="text-center">
              <span className="text-xl font-extrabold">Total: </span>
              <span className="num text-4xl font-extrabold">{eur(totals.subtotal)}</span>
              <span className="ml-1 text-lg">+ IVA</span>
            </span>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-between">
            <span className="rounded-2xl bg-white px-6 py-3 text-3xl font-extrabold">{num(totals.units)} uds</span>
            <span className="text-lg">
              Subtotal <b className="num">{eur(totals.subtotal)}</b> · IVA <b className="num">{eur(totals.iva)}</b>
            </span>
            <span>
              <span className="text-xl font-extrabold">Total: </span>
              <span className="num text-4xl font-extrabold">{eur(totals.total)}</span>
            </span>
          </div>
        )}
        <p className="mt-4 text-center text-sm italic">
          Incluye {hasDesign ? "diseño, " : ""}fabricación y preparación del pedido.
        </p>
      </div>
    </article>
  );
}

function InternalBreakdown({ quote }: { quote: Quote }) {
  const s = quote.settings;
  const totals = computeTotals(quote.items, s);
  return (
    <Card className="no-print mx-auto mt-8 max-w-4xl">
      <SectionLabel className="mb-4">Solo interno · costes</SectionLabel>
      <div className="overflow-x-auto">
        <table className="num w-full min-w-[640px] text-sm">
          <thead className="text-left text-xs text-muted">
            <tr>
              <th className="pb-2 font-semibold">Pieza</th>
              <th className="pb-2 text-right font-semibold">Impresión</th>
              <th className="pb-2 text-right font-semibold">Mano de obra</th>
              <th className="pb-2 text-right font-semibold">Extras</th>
              <th className="pb-2 text-right font-semibold">Packaging</th>
              <th className="pb-2 text-right font-semibold">Coste</th>
              <th className="pb-2 text-right font-semibold">Precio</th>
              <th className="pb-2 text-right font-semibold">Beneficio</th>
            </tr>
          </thead>
          <tbody>
            {quote.items.map((it, i) => {
              const c = computeItem(it, s);
              return (
                <tr key={it.id} className="border-t border-line">
                  <td className="py-2 font-semibold">
                    {it.name || `Pieza ${i + 1}`}
                    <span className="block text-xs font-normal text-muted">
                      {num(it.gramsPerUnit)} g · {hoursLabel(it.printHoursPerUnit)} por ud ·{" "}
                      {hoursLabel(c.designHours + c.assemblyHours)} de trabajo
                    </span>
                  </td>
                  <td className="py-2 text-right">{eur(c.printCostTotal)}</td>
                  <td className="py-2 text-right">{eur(c.labor)}</td>
                  <td className="py-2 text-right">{eur(c.extras)}</td>
                  <td className="py-2 text-right">{eur(c.packaging)}</td>
                  <td className="py-2 text-right font-semibold">{eur(c.totalCost)}</td>
                  <td className="py-2 text-right font-semibold">{eur(c.totalPrice)}</td>
                  <td className="py-2 text-right font-bold text-pos">{eur(c.profit)}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-ink font-extrabold">
              <td className="py-2">Total</td>
              <td colSpan={4} />
              <td className="py-2 text-right">{eur(totals.totalCost)}</td>
              <td className="py-2 text-right">{eur(totals.subtotal)}</td>
              <td className="py-2 text-right text-pos">{eur(totals.profit)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="mt-3 text-xs text-muted">
        Calculado con: filamento {eur(s.materialPricePerKg)}/kg · mano de obra {eur(s.laborRatePerHour)}/h · margen{" "}
        {pct(s.margin)} · fallos {pct(s.failureRate)}.
      </p>
    </Card>
  );
}

/** Estado de producción del pedido: pasar a la cola o ver en qué punto está. */
function ProductionStatus({
  quote,
  job,
  plan,
  done,
}: {
  quote: Quote;
  job: ProductionJob | null;
  plan: { finish: string | null; lateDays: number } | null;
  done: number;
}) {
  const hours = quotePrintHours(quote.items);
  if (!job) {
    if (quote.status === "rechazado") return null;
    return (
      <Card tone={quote.status === "aceptado" ? "band" : "cream"} className="no-print mx-auto mb-6 max-w-4xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Printer className="shrink-0" />
            <div>
              <p className="font-bold">
                {quote.status === "aceptado" ? "Aceptado: falta pasarlo a producción" : "Producción"}
              </p>
              <p className="text-sm">
                {hoursShort(hours)} de impresión ({hoursShort(hours * (1 + quote.settings.failureRate))} con margen de fallos)
              </p>
            </div>
          </div>
          <Link
            href={`/produccion/nuevo?presupuesto=${quote.id}`}
            className="rounded-full bg-ink px-4 py-2 text-sm font-bold text-white hover:bg-ink-soft"
          >
            Pasar a producción
          </Link>
        </div>
      </Card>
    );
  }
  const status = JOB_STATUSES.find((s) => s.id === job.status)?.label ?? job.status;
  const deliveredLate = job.deliveredAt && job.dueDate ? daysBetween(job.dueDate, job.deliveredAt) : null;
  return (
    <Card className="no-print mx-auto mb-6 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Printer className="shrink-0 text-brand-strong" />
          <div>
            <p className="font-bold">
              Producción: {status}
              {job.dueDate && <span className="font-normal text-muted"> · entrega comprometida {dateLong(job.dueDate)}</span>}
            </p>
            <p className="text-sm text-muted">
              {job.status === "entregado"
                ? `Entregado el ${job.deliveredAt ? dateLong(job.deliveredAt) : "—"}`
                : job.status === "impreso"
                  ? "Impreso, pendiente de entregar"
                  : job.status === "cancelado"
                    ? "Cancelado"
                    : `${hoursShort(done)} de ${hoursShort(job.totalHours)} impresas · termina el ${plan?.finish ? dateLong(plan.finish) : "—"}`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {plan && job.dueDate && (plan.lateDays > 0 ? <Pill tone="neg">{plan.lateDays} d tarde</Pill> : <Pill tone="pos">A tiempo</Pill>)}
          {deliveredLate !== null && (deliveredLate > 0 ? <Pill tone="neg">{deliveredLate} d tarde</Pill> : <Pill tone="pos">A tiempo</Pill>)}
          <Link
            href={`/produccion/${job.id}`}
            className="rounded-full border border-line px-4 py-2 text-sm font-bold hover:border-ink/30"
          >
            Ver trabajo
          </Link>
        </div>
      </div>
    </Card>
  );
}

async function QuoteView({ params }: { params: PageProps<"/presupuestos/[id]">["params"] }) {
  const { id } = await params;
  const [quote, jobs, events, settings] = await Promise.all([getQuote(id), listJobs(), listEvents(), getSettings()]);
  if (!quote) notFound();
  const job = jobs.find((j) => j.quoteId === quote.id) ?? null;
  let plan: { finish: string | null; lateDays: number } | null = null;
  if (job && (job.status === "pendiente" || job.status === "imprimiendo")) {
    plan = buildPlan(plannerInput(jobs, events, settings, todayIso(), nowHourMadrid())).jobs[job.id] ?? null;
  }
  const done = job ? (doneHoursByJob(events)[job.id] ?? 0) : 0;
  return (
    <>
      <div className="no-print mx-auto mb-6 flex max-w-4xl flex-col gap-4">
        <Link href="/presupuestos" className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink">
          <ArrowLeft size={16} /> Presupuestos
        </Link>
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <h1 className="whitespace-nowrap text-2xl font-extrabold">{quote.number}</h1>
            <StatusPill status={quote.status} />
          </div>
          <QuoteActions id={quote.id} status={quote.status} />
        </div>
      </div>
      <ProductionStatus quote={quote} job={job} plan={plan} done={done} />
      <Proposal quote={quote} />
      <InternalBreakdown quote={quote} />
    </>
  );
}

export default function QuotePage({ params }: PageProps<"/presupuestos/[id]">) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <QuoteView params={params} />
    </Suspense>
  );
}
