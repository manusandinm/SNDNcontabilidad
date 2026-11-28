import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight, FileText, Plus, Printer, ReceiptEuro, ScanLine, Wallet } from "lucide-react";
import { MonthlyChart } from "@/components/charts";
import { SERIES } from "@/lib/chart-colors";
import { StatusPill } from "@/components/StatusPill";
import { ButtonLink, Card, LoadingBlock, PageHeader, SectionLabel, Stat } from "@/components/ui";
import { computeTotals } from "@/lib/costing";
import { getSettings, listEvents, listJobs, listQuotes, listTransactions } from "@/lib/data";
import { dateEs, dateLong, eur, nowHourMadrid, pct, todayIso } from "@/lib/format";
import { buildPlan, loadRatio } from "@/lib/planner";
import { plannerInput } from "@/lib/production";
import { buildCashFlow, buildPnl } from "@/lib/reports";

async function Dashboard() {
  const [txs, quotes, jobs, events, settings] = await Promise.all([
    listTransactions(),
    listQuotes(),
    listJobs(),
    listEvents(),
    getSettings(),
  ]);
  const prodInput = plannerInput(jobs, events, settings, todayIso(), nowHourMadrid());
  const prodPlan = buildPlan(prodInput);
  const nextDeliveries = prodInput.jobs
    .filter((j) => j.dueDate)
    .sort((a, b) => a.dueDate!.localeCompare(b.dueDate!))
    .slice(0, 3);
  const year = todayIso().slice(0, 4);
  const pnl = buildPnl(txs, year);
  const cf = buildCashFlow(txs, year);
  const open = quotes.filter((q) => q.status === "enviado" || q.status === "borrador").slice(0, 5);
  const openValue = quotes
    .filter((q) => q.status === "enviado")
    .reduce((s, q) => s + computeTotals(q.items, q.settings).subtotal, 0);

  return (
    <>
      <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label={`Ingresos ${year}`} value={eur(pnl.totalIncome)} sub="Sin IVA" icon={<ReceiptEuro size={16} />} />
        <Stat label={`Gastos ${year}`} value={eur(pnl.totalExpense)} sub="Sin IVA" icon={<ReceiptEuro size={16} />} />
        <Stat
          label="Resultado"
          value={eur(pnl.result)}
          tone={pnl.result >= 0 ? "pos" : "neg"}
          sub={<Link href="/informes#pyg" className="font-semibold hover:underline">Ver pérdidas y ganancias →</Link>}
        />
        <Stat
          label="Caja acumulada"
          value={eur(cf.closing)}
          icon={<Wallet size={16} />}
          sub={<Link href="/informes#cashflow" className="font-semibold hover:underline">Ver cash flow →</Link>}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Card>
          <p className="mb-4 font-bold">Cash flow {year}</p>
          <MonthlyChart
            height={260}
            upToMonth={Number(todayIso().slice(5, 7)) - 1}
            data={cf.months.map((m) => ({ inflow: m.inflow, outflow: m.outflow, balance: m.balance }))}
            keys={[
              { key: "inflow", label: "Entradas", color: SERIES.income, kind: "bar" },
              { key: "outflow", label: "Salidas", color: SERIES.expense, kind: "bar" },
              { key: "balance", label: "Saldo acumulado", color: SERIES.line, kind: "line" },
            ]}
          />
        </Card>

        <div className="grid content-start gap-4">
          <Link href="/movimientos/nuevo" className="group">
            <Card tone="band" className="flex items-center gap-4 transition-transform group-hover:-translate-y-0.5">
              <ScanLine size={34} strokeWidth={1.7} />
              <div className="flex-1">
                <p className="text-lg font-extrabold">Registrar un gasto</p>
                <p className="text-sm">Sube la foto del ticket y listo</p>
              </div>
              <ArrowRight />
            </Card>
          </Link>
          <Link href="/presupuestos/nuevo" className="group">
            <Card tone="cream" className="flex items-center gap-4 transition-transform group-hover:-translate-y-0.5">
              <FileText size={34} strokeWidth={1.7} className="text-brand-strong" />
              <div className="flex-1">
                <p className="text-lg font-extrabold">Nuevo presupuesto</p>
                <p className="text-sm text-muted">Costes y precio al momento</p>
              </div>
              <ArrowRight />
            </Card>
          </Link>
          <Link href="/produccion" className="group block min-w-0">
            <Card className="transition-transform group-hover:-translate-y-0.5">
              <div className="flex items-center gap-3">
                <Printer size={22} className="shrink-0 text-brand-strong" />
                <p className="font-extrabold">Producción</p>
              </div>
              <p className="mt-1 text-sm text-muted">
                Impresora al {pct(loadRatio(prodPlan, 7))} los próximos 7 días
              </p>
              {nextDeliveries.length === 0 ? (
                <p className="mt-2 text-sm text-muted">Sin entregas pendientes.</p>
              ) : (
                <ul className="mt-2 grid gap-1 text-sm">
                  {nextDeliveries.map((j) => {
                    const late = prodPlan.jobs[j.id]?.lateDays ?? 0;
                    return (
                      <li key={j.id} className="flex justify-between gap-3">
                        <span className="min-w-0 truncate">{j.title}</span>
                        <span className={`num shrink-0 ${late > 0 ? "font-bold text-neg" : "text-muted"}`}>
                          {dateLong(j.dueDate!)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          </Link>
        </div>
      </div>

      <div className="mt-8 grid gap-6 xl:grid-cols-2">
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <SectionLabel className="flex-1">Últimos movimientos</SectionLabel>
            <Link href="/movimientos" className="ml-4 text-sm font-semibold text-muted hover:text-ink">
              Ver todos
            </Link>
          </div>
          {txs.length === 0 ? (
            <p className="text-sm text-muted">Todavía no hay movimientos.</p>
          ) : (
            <ul className="grid">
              {txs.slice(0, 6).map((t) => (
                <li key={t.id} className="border-t border-line first:border-0">
                  <Link href={`/movimientos/${t.id}`} className="flex items-center justify-between gap-4 py-2.5 hover:opacity-80">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{t.concept}</span>
                      <span className="text-xs text-muted">
                        {dateEs(t.date)} · {t.person} · {t.account || "—"}
                      </span>
                    </span>
                    <span className={`num whitespace-nowrap font-bold ${t.kind === "ingreso" ? "text-pos" : ""}`}>
                      {t.kind === "ingreso" ? "+" : "−"}
                      {eur(t.amount)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <SectionLabel className="flex-1">Presupuestos abiertos</SectionLabel>
            <span className="ml-4 text-sm text-muted">
              Enviados: <b className="num text-ink">{eur(openValue)}</b>
            </span>
          </div>
          {open.length === 0 ? (
            <p className="text-sm text-muted">No hay presupuestos pendientes.</p>
          ) : (
            <ul className="grid">
              {open.map((q) => (
                <li key={q.id} className="border-t border-line first:border-0">
                  <Link href={`/presupuestos/${q.id}`} className="flex items-center justify-between gap-4 py-2.5 hover:opacity-80">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{q.clientName}</span>
                      <span className="text-xs text-muted">
                        {q.number} · {dateEs(q.date)}
                      </span>
                    </span>
                    <span className="flex items-center gap-3">
                      <span className="num font-bold">{eur(computeTotals(q.items, q.settings).subtotal)}</span>
                      <StatusPill status={q.status} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}

export default function HomePage() {
  return (
    <>
      <PageHeader
        title="Hola,"
        highlight="así va SNDN."
        subtitle="Resumen del año: resultado, caja y lo último que ha pasado."
        actions={
          <ButtonLink href="/movimientos/nuevo">
            <Plus size={16} /> Registrar gasto
          </ButtonLink>
        }
      />
      <Suspense fallback={<LoadingBlock />}>
        <Dashboard />
      </Suspense>
    </>
  );
}
