import { Suspense } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { StatusPill } from "@/components/StatusPill";
import { ButtonLink, EmptyState, LoadingBlock, PageHeader } from "@/components/ui";
import { computeTotals } from "@/lib/costing";
import { listQuotes } from "@/lib/data";
import { dateEs, eur, num } from "@/lib/format";

export const metadata = { title: "Presupuestos" };

async function QuoteList() {
  const quotes = await listQuotes();
  if (!quotes.length) {
    return (
      <EmptyState
        title="Aún no hay presupuestos"
        text="Crea el primero: indica material, tiempo de impresión y horas de trabajo, y la app calcula costes y precio."
        action={
          <ButtonLink href="/presupuestos/nuevo">
            <Plus size={16} /> Nuevo presupuesto
          </ButtonLink>
        }
      />
    );
  }
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface">
      <table className="w-full text-sm">
        <thead className="bg-cream text-left">
          <tr>
            <th className="px-4 py-3 font-bold">Nº</th>
            <th className="px-4 py-3 font-bold">Cliente</th>
            <th className="hidden px-4 py-3 font-bold md:table-cell">Propuesta</th>
            <th className="hidden px-4 py-3 font-bold sm:table-cell">Fecha</th>
            <th className="hidden px-4 py-3 text-right font-bold md:table-cell">Uds</th>
            <th className="px-4 py-3 text-right font-bold">Total (sin IVA)</th>
            <th className="px-4 py-3 font-bold">Estado</th>
          </tr>
        </thead>
        <tbody>
          {quotes.map((q) => {
            const t = computeTotals(q.items, q.settings);
            return (
              <tr key={q.id} className="border-t border-line hover:bg-[#fffbef]">
                <td className="px-4 py-3 font-semibold">
                  <Link href={`/presupuestos/${q.id}`} className="hover:underline">
                    {q.number}
                  </Link>
                </td>
                <td className="px-4 py-3">
                  <Link href={`/presupuestos/${q.id}`} className="font-semibold">
                    {q.clientName}
                  </Link>
                </td>
                <td className="hidden max-w-xs truncate px-4 py-3 text-muted md:table-cell">
                  {q.title || q.items.map((i) => i.name).filter(Boolean).join(", ")}
                </td>
                <td className="num hidden px-4 py-3 text-muted sm:table-cell">{dateEs(q.date)}</td>
                <td className="num hidden px-4 py-3 text-right md:table-cell">{num(t.units)}</td>
                <td className="num px-4 py-3 text-right font-bold">{eur(t.subtotal)}</td>
                <td className="px-4 py-3">
                  <StatusPill status={q.status} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function QuotesPage() {
  return (
    <>
      <PageHeader
        title="Presupuestos"
        highlight="para clientes"
        subtitle="Calcula costes con los mismos criterios del Excel y genera la propuesta lista para enviar."
        actions={
          <ButtonLink href="/presupuestos/nuevo">
            <Plus size={16} /> Nuevo presupuesto
          </ButtonLink>
        }
      />
      <Suspense fallback={<LoadingBlock />}>
        <QuoteList />
      </Suspense>
    </>
  );
}
