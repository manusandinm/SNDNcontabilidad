import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { LoadingBlock, PageHeader } from "@/components/ui";
import { getTransaction, listTransactions } from "@/lib/data";
import { TransactionForm } from "../TransactionForm";

export const metadata = { title: "Editar movimiento" };

async function Form({ params }: { params: PageProps<"/movimientos/[id]">["params"] }) {
  const { id } = await params;
  const [tx, all] = await Promise.all([getTransaction(id), listTransactions()]);
  if (!tx) notFound();
  const accounts = [...new Set(all.map((t) => t.account).filter(Boolean))].sort();
  const { id: _id, createdAt: _c, updatedAt: _u, ...input } = tx;
  return (
    <>
      <PageHeader title="Editar" highlight={tx.kind} subtitle={tx.concept} />
      <TransactionForm id={tx.id} initial={input} accounts={accounts} />
    </>
  );
}

export default function EditTransactionPage({ params }: PageProps<"/movimientos/[id]">) {
  return (
    <>
      <Link href="/movimientos" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink">
        <ArrowLeft size={16} /> Movimientos
      </Link>
      <Suspense fallback={<LoadingBlock />}>
        <Form params={params} />
      </Suspense>
    </>
  );
}
