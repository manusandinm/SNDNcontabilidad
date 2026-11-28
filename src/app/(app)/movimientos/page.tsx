import { Suspense } from "react";
import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, Paperclip, Plus, Search } from "lucide-react";
import { ButtonLink, Card, EmptyState, LoadingBlock, PageHeader } from "@/components/ui";
import { listTransactions } from "@/lib/data";
import { dateEs, eur, todayIso } from "@/lib/format";
import { categoryById, PEOPLE } from "@/lib/types";

export const metadata = { title: "Movimientos" };

type SP = Awaited<PageProps<"/movimientos">["searchParams"]>;
const str = (v: SP[string]) => (typeof v === "string" ? v : "");

async function List({ searchParams }: { searchParams: PageProps<"/movimientos">["searchParams"] }) {
  const sp = await searchParams;
  const all = await listTransactions();
  const years = [...new Set([todayIso().slice(0, 4), ...all.map((t) => t.date.slice(0, 4))])].sort().reverse();

  const year = str(sp.anio) || years[0];
  const kind = str(sp.tipo);
  const person = str(sp.persona);
  const q = str(sp.q).trim().toLowerCase();

  const rows = all.filter(
    (t) =>
      (year === "todos" || t.date.startsWith(year)) &&
      (!kind || t.kind === kind) &&
      (!person || t.person === person) &&
      (!q ||
        `${t.concept} ${t.counterparty} ${t.account} ${t.notes} ${categoryById(t.category).label}`.toLowerCase().includes(q)),
  );
  const income = rows.filter((t) => t.kind === "ingreso").reduce((s, t) => s + t.amount, 0);
  const expense = rows.filter((t) => t.kind === "gasto").reduce((s, t) => s + t.amount, 0);

  return (
    <>
      <form className="mb-6 grid gap-3 rounded-2xl border border-line bg-surface p-4 sm:grid-cols-2 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto]">
        <select name="anio" defaultValue={year} className="input">
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
          <option value="todos">Todos los años</option>
        </select>
        <select name="tipo" defaultValue={kind} className="input">
          <option value="">Gastos e ingresos</option>
          <option value="gasto">Solo gastos</option>
          <option value="ingreso">Solo ingresos</option>
        </select>
        <select name="persona" defaultValue={person} className="input">
          <option value="">Manu y Hugo</option>
          {PEOPLE.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        <div className="relative">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input name="q" defaultValue={str(sp.q)} placeholder="Buscar…" className="input pl-9" />
        </div>
        <button className="rounded-xl bg-ink px-5 py-2.5 text-sm font-bold text-white hover:bg-ink-soft">Filtrar</button>
      </form>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Card className="flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-muted">Entradas</p>
            <p className="num text-2xl font-extrabold text-pos">{eur(income)}</p>
          </div>
          <ArrowDownLeft className="text-pos" />
        </Card>
        <Card className="flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-muted">Salidas</p>
            <p className="num text-2xl font-extrabold text-neg">{eur(expense)}</p>
          </div>
          <ArrowUpRight className="text-neg" />
        </Card>
        <Card tone="band">
          <p className="text-sm font-semibold">Neto</p>
          <p className="num text-2xl font-extrabold">{eur(income - expense)}</p>
        </Card>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title={all.length ? "Nada con estos filtros" : "Aún no hay movimientos"}
          text={
            all.length
              ? "Prueba con otro año o quita la búsqueda."
              : "Registra la primera compra o el primer cobro. Puedes subir la foto del ticket y la app rellena los datos."
          }
          action={
            <ButtonLink href="/movimientos/nuevo">
              <Plus size={16} /> Nuevo movimiento
            </ButtonLink>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-line bg-surface">
          <table className="w-full text-sm">
            <thead className="bg-cream text-left">
              <tr>
                <th className="px-4 py-3 font-bold">Fecha</th>
                <th className="px-4 py-3 font-bold">Concepto</th>
                <th className="hidden px-4 py-3 font-bold lg:table-cell">Categoría</th>
                <th className="hidden px-4 py-3 font-bold md:table-cell">Persona · cuenta</th>
                <th className="px-4 py-3 text-right font-bold">Importe</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.id} className="relative border-t border-line hover:bg-[#fffbef]">
                  <td className="num whitespace-nowrap px-4 py-3 text-muted">{dateEs(t.date)}</td>
                  <td className="px-4 py-3">
                    <Link href={`/movimientos/${t.id}`} className="font-semibold after:absolute after:inset-0">
                      {t.concept}
                    </Link>
                    <span className="flex items-center gap-1.5 text-xs text-muted">
                      {t.counterparty}
                      {t.receiptPath && <Paperclip size={12} className="text-brand-strong" aria-label="Con ticket" />}
                    </span>
                  </td>
                  <td className="hidden px-4 py-3 text-muted lg:table-cell">{categoryById(t.category).label}</td>
                  <td className="hidden px-4 py-3 md:table-cell">
                    <span className="font-semibold">{t.person}</span>
                    <span className="text-muted"> · {t.account || "—"}</span>
                  </td>
                  <td
                    className={`num whitespace-nowrap px-4 py-3 text-right font-bold ${t.kind === "ingreso" ? "text-pos" : "text-ink"}`}
                  >
                    {t.kind === "ingreso" ? "+" : "−"}
                    {eur(t.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export default function TransactionsPage({ searchParams }: PageProps<"/movimientos">) {
  return (
    <>
      <PageHeader
        title="Gastos"
        highlight="e ingresos"
        subtitle="Cada compra y cada cobro, con quién lo pagó y desde qué cuenta."
        actions={
          <>
            <ButtonLink href="/movimientos/nuevo?tipo=ingreso" variant="ghost">
              <Plus size={16} /> Ingreso
            </ButtonLink>
            <ButtonLink href="/movimientos/nuevo">
              <Plus size={16} /> Gasto
            </ButtonLink>
          </>
        }
      />
      <Suspense fallback={<LoadingBlock />}>
        <List searchParams={searchParams} />
      </Suspense>
    </>
  );
}
