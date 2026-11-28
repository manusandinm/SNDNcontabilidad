import { Suspense } from "react";
import { LoadingBlock, PageHeader } from "@/components/ui";
import { getSettings } from "@/lib/data";
import { todayIso } from "@/lib/format";
import { QuoteEditor } from "../QuoteEditor";

export const metadata = { title: "Nuevo presupuesto" };

async function Editor() {
  const settings = await getSettings();
  return <QuoteEditor quote={null} currentSettings={settings} today={todayIso()} />;
}

export default function NewQuotePage() {
  return (
    <>
      <PageHeader
        title="Nuevo"
        highlight="presupuesto"
        subtitle="Rellena los datos de cada pieza. Los costes y el precio se calculan al momento."
      />
      <Suspense fallback={<LoadingBlock />}>
        <Editor />
      </Suspense>
    </>
  );
}
