import { Suspense } from "react";
import Link from "next/link";
import { Info } from "lucide-react";
import { MonthlyChart } from "@/components/charts";
import { SERIES } from "@/lib/chart-colors";
import { Card, cx, EmptyState, LoadingBlock, PageHeader, SectionLabel, Stat } from "@/components/ui";
import { listTransactions } from "@/lib/data";
import { eur, eur0, MONTHS, pct, todayIso } from "@/lib/format";
import { availableYears, buildCashFlow, buildIva, buildPartners, buildPnl, type CategoryRow } from "@/lib/reports";

export const metadata = { title: "Informes" };

const moneyCell = (v: number) => (Math.abs(v) < 0.005 ? "—" : eur0(v));

function CategoryRows({ rows, year }: { rows: CategoryRow[]; year: string }) {
  return rows.map((r) => (
    <tr key={r.id} className="border-t border-line hover:bg-[#fffbef]">
      <td className="sticky left-0 bg-surface py-2 pl-4 pr-3">
        <Link
          href={`/movimientos?anio=${year}&q=${encodeURIComponent(r.label)}`}
          className="hover:underline"
          title="Ver y editar los movimientos"
        >
          {r.label}
        </Link>
      </td>
      {r.months.map((v, i) => (
        <td key={i} className="px-2 py-2 text-right text-ink-soft">
          {moneyCell(v)}
        </td>
      ))}
      <td className="px-4 py-2 text-right font-semibold">{eur0(r.total)}</td>
    </tr>
  ));
}

function TotalRow({ label, values, total, className }: { label: string; values: number[]; total: number; className?: string }) {
  return (
    <tr className={cx("border-t border-ink/15 font-bold", className)}>
      <td className="sticky left-0 bg-inherit py-2.5 pl-4 pr-3">{label}</td>
      {values.map((v, i) => (
        <td key={i} className="px-2 py-2.5 text-right">
          {moneyCell(v)}
        </td>
      ))}
      <td className="px-4 py-2.5 text-right">{eur0(total)}</td>
    </tr>
  );
}

async function Reports({ searchParams }: { searchParams: PageProps<"/informes">["searchParams"] }) {
  const sp = await searchParams;
  const txs = await listTransactions();
  const years = availableYears(txs, todayIso().slice(0, 4));
  const year = typeof sp.anio === "string" && years.includes(sp.anio) ? sp.anio : years[0];

  const pnl = buildPnl(txs, year);
  const cf = buildCashFlow(txs, year);
  const partnersYear = buildPartners(txs, year);
  const partnersAll = buildPartners(txs, null);
  const iva = buildIva(txs, year);
  const hasData = txs.some((t) => t.date.startsWith(year));
  const today = todayIso();
  const upToMonth = year === today.slice(0, 4) ? Number(today.slice(5, 7)) - 1 : 11;

  return (
    <>
      <div className="mb-6 flex flex-wrap gap-2">
        {years.map((y) => (
          <Link
            key={y}
            href={`/informes?anio=${y}`}
            className={cx(
              "rounded-full px-4 py-2 text-sm font-bold transition-colors",
              y === year ? "bg-ink text-white" : "border border-line bg-surface hover:border-ink/30",
            )}
          >
            {y}
          </Link>
        ))}
      </div>

      {!hasData && (
        <div className="mb-6">
          <EmptyState
            title={`Sin movimientos en ${year}`}
            text="Los informes se rellenan solos a medida que registras gastos e ingresos."
          />
        </div>
      )}

      {/* ---------- Pérdidas y ganancias ---------- */}
      <section id="pyg" className="scroll-mt-6">
        <SectionLabel className="mb-4">Pérdidas y ganancias {year}</SectionLabel>
        <div className="mb-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Ingresos" value={eur(pnl.totalIncome)} sub="Sin IVA" />
          <Stat label="Gastos" value={eur(pnl.totalExpense)} sub="Sin IVA" />
          <Stat
            label="Resultado"
            value={eur(pnl.result)}
            tone={pnl.result >= 0 ? "pos" : "neg"}
            sub={pnl.result >= 0 ? "Beneficio" : "Pérdida"}
          />
          <Stat
            label="Margen"
            value={pnl.totalIncome ? pct(pnl.result / pnl.totalIncome) : "—"}
            sub="Resultado / ingresos"
          />
        </div>
        <Card className="mb-4">
          <p className="mb-4 font-bold">Ingresos, gastos y resultado por mes</p>
          <MonthlyChart
            upToMonth={upToMonth}
            data={pnl.months.map((m) => ({ income: m.income, expense: m.expense, result: m.result }))}
            keys={[
              { key: "income", label: "Ingresos", color: SERIES.income, kind: "bar" },
              { key: "expense", label: "Gastos", color: SERIES.expense, kind: "bar" },
              { key: "result", label: "Resultado", color: SERIES.line, kind: "line" },
            ]}
          />
        </Card>
        <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
          <table className="num w-full min-w-[1100px] text-sm">
            <thead className="bg-cream">
              <tr>
                <th className="sticky left-0 bg-cream py-3 pl-4 pr-3 text-left font-bold">Concepto</th>
                {MONTHS.map((m) => (
                  <th key={m} className="px-2 py-3 text-right font-bold">
                    {m}
                  </th>
                ))}
                <th className="px-4 py-3 text-right font-bold">Total</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td colSpan={14} className="px-4 pb-1 pt-3 text-xs font-bold uppercase tracking-wide text-muted">
                  Ingresos
                </td>
              </tr>
              <CategoryRows rows={pnl.income} year={year} />
              <TotalRow
                label="Total ingresos"
                values={pnl.months.map((m) => m.income)}
                total={pnl.totalIncome}
                className="bg-brand-soft"
              />
              <tr>
                <td colSpan={14} className="px-4 pb-1 pt-4 text-xs font-bold uppercase tracking-wide text-muted">
                  Gastos
                </td>
              </tr>
              <CategoryRows rows={pnl.expense} year={year} />
              <TotalRow
                label="Total gastos"
                values={pnl.months.map((m) => m.expense)}
                total={pnl.totalExpense}
                className="bg-[#f6efe6]"
              />
              <TotalRow
                label="Resultado"
                values={pnl.months.map((m) => m.result)}
                total={pnl.result}
                className="bg-brand-band text-base"
              />
            </tbody>
          </table>
        </div>
        <p className="mt-3 flex items-start gap-2 text-sm text-muted">
          <Info size={16} className="mt-0.5 shrink-0" />
          <span>
            Importes sin IVA. Pulsa una categoría para ver y editar sus movimientos.
            {pnl.outside.length > 0 && (
              <>
                {" "}
                No computan en el resultado (sí en el cash flow):{" "}
                {pnl.outside.map((o) => `${o.label} ${eur(o.total)}`).join(" · ")}.
              </>
            )}
          </span>
        </p>
      </section>

      {/* ---------- Cash flow ---------- */}
      <section id="cashflow" className="mt-12 scroll-mt-6">
        <SectionLabel className="mb-4">Cash flow {year}</SectionLabel>
        <div className="mb-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Saldo inicial" value={eur(cf.opening)} sub={`A 1 de enero de ${year}`} />
          <Stat label="Entradas" value={eur(cf.totalIn)} sub="Con IVA" />
          <Stat label="Salidas" value={eur(cf.totalOut)} sub="Con IVA" />
          <Stat label="Saldo final" value={eur(cf.closing)} tone={cf.closing >= 0 ? "pos" : "neg"} sub="Caja acumulada" />
        </div>
        <Card className="mb-4">
          <p className="mb-4 font-bold">Entradas, salidas y saldo acumulado</p>
          <MonthlyChart
            upToMonth={upToMonth}
            data={cf.months.map((m) => ({ inflow: m.inflow, outflow: m.outflow, balance: m.balance }))}
            keys={[
              { key: "inflow", label: "Entradas", color: SERIES.income, kind: "bar" },
              { key: "outflow", label: "Salidas", color: SERIES.expense, kind: "bar" },
              { key: "balance", label: "Saldo acumulado", color: SERIES.line, kind: "line" },
            ]}
          />
        </Card>
        <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
          <table className="num w-full min-w-[1100px] text-sm">
            <thead className="bg-cream">
              <tr>
                <th className="sticky left-0 bg-cream py-3 pl-4 pr-3 text-left font-bold">Concepto</th>
                {MONTHS.map((m) => (
                  <th key={m} className="px-2 py-3 text-right font-bold">
                    {m}
                  </th>
                ))}
                <th className="px-4 py-3 text-right font-bold">Total</th>
              </tr>
            </thead>
            <tbody>
              <TotalRow label="Entradas" values={cf.months.map((m) => m.inflow)} total={cf.totalIn} className="font-semibold" />
              <TotalRow label="Salidas" values={cf.months.map((m) => -m.outflow)} total={-cf.totalOut} className="font-semibold" />
              <TotalRow
                label="Flujo neto"
                values={cf.months.map((m) => m.net)}
                total={cf.totalIn - cf.totalOut}
                className="bg-[#f6efe6]"
              />
              <TotalRow
                label="Saldo acumulado"
                values={cf.months.map((m) => m.balance)}
                total={cf.closing}
                className="bg-brand-band text-base"
              />
            </tbody>
          </table>
        </div>
      </section>

      {/* ---------- Cuentas, socios, IVA ---------- */}
      <section className="mt-12 grid gap-6 lg:grid-cols-3">
        <Card>
          <p className="mb-3 font-bold">Por cuenta · {year}</p>
          {cf.accounts.length === 0 ? (
            <p className="text-sm text-muted">Sin movimientos.</p>
          ) : (
            <table className="num w-full text-sm">
              <thead className="text-left text-xs text-muted">
                <tr>
                  <th className="pb-2 font-semibold">Cuenta</th>
                  <th className="pb-2 text-right font-semibold">Entra</th>
                  <th className="pb-2 text-right font-semibold">Sale</th>
                  <th className="pb-2 text-right font-semibold">Neto</th>
                </tr>
              </thead>
              <tbody>
                {cf.accounts.map((a) => (
                  <tr key={a.account} className="border-t border-line">
                    <td className="py-2 font-semibold">
                      <Link href={`/movimientos?anio=${year}&q=${encodeURIComponent(a.account)}`} className="hover:underline">
                        {a.account}
                      </Link>
                    </td>
                    <td className="py-2 text-right">{eur0(a.inflow)}</td>
                    <td className="py-2 text-right">{eur0(a.outflow)}</td>
                    <td className={cx("py-2 text-right font-bold", a.net < 0 ? "text-neg" : "text-pos")}>{eur0(a.net)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>

        <Card>
          <p className="mb-1 font-bold">Socios</p>
          <p className="mb-3 text-xs text-muted">
            Lo que cada uno ha puesto (gastos pagados + aportaciones) menos lo que se ha quedado (cobros en su cuenta +
            retiradas). Saldo positivo = la empresa le debe dinero.
          </p>
          {[
            { title: year, rows: partnersYear },
            { title: "Desde el inicio", rows: partnersAll },
          ].map((block) => (
            <table key={block.title} className="num mb-3 w-full text-sm last:mb-0">
              <thead className="text-left text-xs text-muted">
                <tr>
                  <th className="pb-1.5 font-semibold">{block.title}</th>
                  <th className="pb-1.5 text-right font-semibold">Pagado</th>
                  <th className="pb-1.5 text-right font-semibold">Cobrado</th>
                  <th className="pb-1.5 text-right font-semibold">Aportado</th>
                  <th className="pb-1.5 text-right font-semibold">Saldo</th>
                </tr>
              </thead>
              <tbody>
                {block.rows.map((p) => (
                  <tr key={p.person} className="border-t border-line">
                    <td className="py-2 font-semibold">{p.person}</td>
                    <td className="py-2 text-right">{eur0(p.paid)}</td>
                    <td className="py-2 text-right">{eur0(p.received)}</td>
                    <td className="py-2 text-right">{eur0(p.contributed - p.withdrawn)}</td>
                    <td className="py-2 text-right font-bold">{eur0(p.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ))}
        </Card>

        <Card>
          <p className="mb-1 font-bold">IVA por trimestre · {year}</p>
          <p className="mb-3 text-xs text-muted">Orientativo para el modelo 303. Positivo = a pagar a Hacienda.</p>
          <table className="num w-full text-sm">
            <thead className="text-left text-xs text-muted">
              <tr>
                <th className="pb-2 font-semibold" />
                <th className="pb-2 text-right font-semibold">Repercutido</th>
                <th className="pb-2 text-right font-semibold">Soportado</th>
                <th className="pb-2 text-right font-semibold">Saldo</th>
              </tr>
            </thead>
            <tbody>
              {iva.map((q) => (
                <tr key={q.quarter} className="border-t border-line">
                  <td className="py-2 font-semibold">{q.quarter}T</td>
                  <td className="py-2 text-right">{eur(q.output)}</td>
                  <td className="py-2 text-right">{eur(q.input)}</td>
                  <td className={cx("py-2 text-right font-bold", q.balance > 0 ? "text-neg" : "text-pos")}>
                    {eur(q.balance)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </section>
    </>
  );
}

export default function ReportsPage({ searchParams }: PageProps<"/informes">) {
  return (
    <>
      <PageHeader
        title="Informes"
        highlight="de actividad"
        subtitle="Pérdidas y ganancias, cash flow, cuentas, socios e IVA. Se calculan solos a partir de los movimientos."
      />
      <Suspense fallback={<LoadingBlock />}>
        <Reports searchParams={searchParams} />
      </Suspense>
    </>
  );
}
