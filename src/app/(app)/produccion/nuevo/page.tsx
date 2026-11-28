import { Suspense } from "react";
import { LoadingBlock, PageHeader } from "@/components/ui";
import { quotePrintHours } from "@/lib/costing";
import { getQuote, getSettings, listEvents, listJobs } from "@/lib/data";
import { nowHourMadrid, todayIso } from "@/lib/format";
import { plannerInput } from "@/lib/production";
import type { ProductionJobInput } from "@/lib/types";
import { JobForm } from "../JobForm";

export const metadata = { title: "Nuevo trabajo" };

async function Form({ searchParams }: { searchParams: PageProps<"/produccion/nuevo">["searchParams"] }) {
  const sp = await searchParams;
  const [jobs, events, settings] = await Promise.all([listJobs(), listEvents(), getSettings()]);
  const today = todayIso();
  const input = plannerInput(jobs, events, settings, today, nowHourMadrid());

  let initial: ProductionJobInput = {
    quoteId: null,
    title: "",
    clientName: "",
    totalHours: 0,
    dueDate: typeof sp.entrega === "string" ? sp.entrega : null,
    status: "pendiente",
    position: 0,
    deliveredAt: null,
    notes: "",
  };
  let quoteHours: { raw: number; failureRate: number } | null = null;

  if (typeof sp.presupuesto === "string") {
    const q = await getQuote(sp.presupuesto);
    if (q) {
      const raw = quotePrintHours(q.items);
      quoteHours = { raw, failureRate: q.settings.failureRate };
      const units = q.items.reduce((s, i) => s + i.quantity, 0);
      initial = {
        ...initial,
        quoteId: q.id,
        title: `${q.number} · ${q.title || q.items.map((i) => i.name).filter(Boolean).join(", ") || `${units} uds`}`.slice(0, 200),
        clientName: q.clientName,
        totalHours: Math.round(raw * (1 + q.settings.failureRate) * 100) / 100,
      };
    }
  }

  return <JobForm id={null} initial={initial} input={input} doneHours={0} quoteHours={quoteHours} today={today} />;
}

export default function NewJobPage({ searchParams }: PageProps<"/produccion/nuevo">) {
  return (
    <>
      <PageHeader
        title="Pasar a"
        highlight="producción"
        subtitle="Indica la fecha de entrega acordada: la app lo coloca en la cola y te dice si llega a tiempo."
      />
      <Suspense fallback={<LoadingBlock />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </>
  );
}
