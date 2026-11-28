import { Suspense } from "react";
import { notFound } from "next/navigation";
import { LoadingBlock, PageHeader } from "@/components/ui";
import { getQuote, getSettings } from "@/lib/data";
import { todayIso } from "@/lib/format";
import { QuoteEditor } from "../../QuoteEditor";

export const metadata = { title: "Editar presupuesto" };

async function Editor({ params }: { params: PageProps<"/presupuestos/[id]/editar">["params"] }) {
  const { id } = await params;
  const [quote, settings] = await Promise.all([getQuote(id), getSettings()]);
  if (!quote) notFound();
  return (
    <>
      <PageHeader title="Editar" highlight={quote.number} subtitle={quote.clientName} />
      <QuoteEditor quote={quote} currentSettings={settings} today={todayIso()} />
    </>
  );
}

export default function EditQuotePage({ params }: PageProps<"/presupuestos/[id]/editar">) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <Editor params={params} />
    </Suspense>
  );
}
