import { Suspense } from "react";
import { LoadingBlock, PageHeader } from "@/components/ui";
import { computeTotals } from "@/lib/costing";
import { getQuote, listTransactions } from "@/lib/data";
import { todayIso } from "@/lib/format";
import { currentUser } from "@/lib/session";
import type { TransactionInput } from "@/lib/types";
import { TransactionForm } from "../TransactionForm";

export const metadata = { title: "Nuevo movimiento" };

async function Form({ searchParams }: { searchParams: PageProps<"/movimientos/nuevo">["searchParams"] }) {
  const sp = await searchParams;
  const [user, transactions] = await Promise.all([currentUser(), listTransactions()]);
  const person = user ?? "Manu";
  const accounts = [...new Set(transactions.map((t) => t.account).filter(Boolean))].sort();
  // Última cuenta usada por esta persona, para ahorrar escribirla cada vez.
  const lastAccount = transactions.find((t) => t.person === person && t.account)?.account ?? "";

  let initial: TransactionInput = {
    kind: sp.tipo === "ingreso" ? "ingreso" : "gasto",
    date: todayIso(),
    concept: "",
    counterparty: "",
    category: sp.tipo === "ingreso" ? "ventas" : "material",
    amount: 0,
    ivaRate: 21,
    person,
    account: lastAccount,
    notes: "",
    receiptPath: null,
    quoteId: null,
  };

  // Registrar el cobro de un presupuesto: rellena cliente, concepto e importe.
  if (typeof sp.presupuesto === "string") {
    const q = await getQuote(sp.presupuesto);
    if (q) {
      const totals = computeTotals(q.items, q.settings);
      initial = {
        ...initial,
        kind: "ingreso",
        category: "ventas",
        counterparty: q.clientName,
        concept: `${q.number} · ${q.title || q.items.map((i) => i.name).filter(Boolean).join(", ")}`.slice(0, 300),
        amount: totals.total,
        ivaRate: Math.round(q.settings.ivaRate * 100),
        quoteId: q.id,
      };
    }
  }

  return <TransactionForm id={null} initial={initial} accounts={accounts} />;
}

export default function NewTransactionPage({ searchParams }: PageProps<"/movimientos/nuevo">) {
  return (
    <>
      <PageHeader title="Nuevo" highlight="movimiento" subtitle="Registra una compra, un cobro o cualquier entrada o salida de dinero." />
      <Suspense fallback={<LoadingBlock />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </>
  );
}
