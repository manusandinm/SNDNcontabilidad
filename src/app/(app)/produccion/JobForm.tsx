"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, Trash2 } from "lucide-react";
import { deleteJob, saveJob } from "@/app/actions/production";
import { NumberInput } from "@/components/NumberInput";
import { Button, Card, cx, Field, Pill, SectionLabel } from "@/components/ui";
import { dateLong, hoursShort } from "@/lib/format";
import { buildPlan, simulateNewJob } from "@/lib/planner";
import type { PlannerInput } from "@/lib/production";
import { JOB_STATUSES, type JobStatus, type ProductionJobInput } from "@/lib/types";

export function JobForm({
  id,
  initial,
  input,
  doneHours,
  quoteHours,
  today,
}: {
  id: string | null;
  initial: ProductionJobInput;
  input: PlannerInput;
  doneHours: number;
  /** Horas de impresión del presupuesto (sin margen) y su tasa de fallos. */
  quoteHours: { raw: number; failureRate: number } | null;
  today: string;
}) {
  const router = useRouter();
  const [job, setJob] = useState<ProductionJobInput>(initial);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof ProductionJobInput>(k: K, v: ProductionJobInput[K]) => setJob((j) => ({ ...j, [k]: v }));

  const inQueue = job.status === "pendiente" || job.status === "imprimiendo";
  const remaining = Math.max(0, job.totalHours - doneHours);

  // Vista previa con el planificador: cuándo terminaría con estos datos.
  const preview = useMemo(() => {
    if (!inQueue || remaining <= 0) return null;
    if (!id || !input.jobs.some((j) => j.id === id)) {
      const sim = simulateNewJob(input, remaining, job.dueDate);
      return { finish: sim.byDueDate.finish, lateDays: sim.byDueDate.lateDays, delayed: sim.byDueDate.delayed };
    }
    const plan = buildPlan({
      ...input,
      jobs: input.jobs.map((j) => (j.id === id ? { ...j, remainingHours: remaining, dueDate: job.dueDate } : j)),
    });
    return { finish: plan.jobs[id].finish, lateDays: plan.jobs[id].lateDays, delayed: [] };
  }, [id, input, inQueue, remaining, job.dueDate]);

  function submit() {
    setError(null);
    start(async () => {
      const res = await saveJob(job, id);
      if (res.ok) {
        router.push("/produccion");
        router.refresh();
      } else setError(res.error);
    });
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="grid gap-6">
        <Card>
          <SectionLabel className="mb-5">Trabajo</SectionLabel>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Qué hay que imprimir" className="sm:col-span-2">
              <input
                className="input"
                value={job.title}
                onChange={(e) => set("title", e.target.value)}
                placeholder="250 posavasos ciervo bicolor"
              />
            </Field>
            <Field label="Cliente">
              <input
                className="input"
                value={job.clientName}
                onChange={(e) => set("clientName", e.target.value)}
                placeholder="Restaurante Bestial"
              />
            </Field>
            <Field label="Fecha de entrega comprometida" hint="La que habéis acordado con el cliente">
              <input
                type="date"
                className="input"
                value={job.dueDate ?? ""}
                onChange={(e) => set("dueDate", e.target.value || null)}
              />
            </Field>
            <Field
              label="Horas de impresión totales"
              hint={doneHours > 0 ? `Ya impresas: ${hoursShort(doneHours)} · faltan ${hoursShort(remaining)}` : "Todas las placas del pedido"}
            >
              <NumberInput value={job.totalHours || null} onChange={(n) => set("totalHours", n ?? 0)} suffix="h" />
            </Field>
            {quoteHours && (
              <div className="grid content-end gap-2 text-sm">
                <span className="text-muted">Según el presupuesto:</span>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="rounded-full border border-line bg-surface px-3 py-1.5 font-semibold hover:border-ink/30"
                    onClick={() => set("totalHours", Math.round(quoteHours.raw * 100) / 100)}
                  >
                    {hoursShort(quoteHours.raw)}
                  </button>
                  <button
                    type="button"
                    className="rounded-full border border-line bg-surface px-3 py-1.5 font-semibold hover:border-ink/30"
                    onClick={() => set("totalHours", Math.round(quoteHours.raw * (1 + quoteHours.failureRate) * 100) / 100)}
                  >
                    {hoursShort(quoteHours.raw * (1 + quoteHours.failureRate))} con {Math.round(quoteHours.failureRate * 100)} % por fallos
                  </button>
                </div>
              </div>
            )}
          </div>
        </Card>

        <Card>
          <SectionLabel className="mb-5">Estado</SectionLabel>
          <div className="flex flex-wrap gap-2">
            {JOB_STATUSES.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() =>
                  setJob((j) => ({
                    ...j,
                    status: s.id as JobStatus,
                    deliveredAt: s.id === "entregado" ? (j.deliveredAt ?? today) : j.deliveredAt,
                  }))
                }
                className={cx(
                  "rounded-full border px-4 py-2 text-sm font-bold transition-colors",
                  job.status === s.id ? "border-ink bg-ink text-white" : "border-line bg-surface hover:border-ink/30",
                )}
              >
                {s.label}
              </button>
            ))}
          </div>
          {job.status === "entregado" && (
            <Field label="Fecha real de entrega" className="mt-4 max-w-xs">
              <input
                type="date"
                className="input"
                value={job.deliveredAt ?? ""}
                max={today}
                onChange={(e) => set("deliveredAt", e.target.value || null)}
              />
            </Field>
          )}
          <Field label="Notas" className="mt-4">
            <textarea
              className="input min-h-20"
              value={job.notes}
              onChange={(e) => set("notes", e.target.value)}
              placeholder="Colores, acabado, cómo se entrega…"
            />
          </Field>
        </Card>
      </div>

      <aside className="grid content-start gap-4 xl:sticky xl:top-6 xl:self-start">
        <Card tone="band" className="grid gap-2">
          <p className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide">
            <CalendarClock size={16} /> Previsión
          </p>
          {!inQueue ? (
            <p className="text-sm">
              {job.status === "entregado"
                ? `Entregado${job.deliveredAt ? ` el ${dateLong(job.deliveredAt)}` : ""}.`
                : job.status === "impreso"
                  ? "Impreso. Falta entregarlo."
                  : "Cancelado: no ocupa la impresora."}
            </p>
          ) : !preview ? (
            <p className="text-sm">Indica las horas de impresión.</p>
          ) : (
            <>
              <p className="text-sm">Terminaría de imprimirse el</p>
              <p className="text-3xl font-extrabold">{preview.finish ? dateLong(preview.finish) : "—"}</p>
              <div>
                {!job.dueDate ? (
                  <Pill tone="muted">Sin fecha de entrega</Pill>
                ) : preview.lateDays > 0 ? (
                  <Pill tone="neg">
                    {preview.lateDays} {preview.lateDays === 1 ? "día" : "días"} tarde
                  </Pill>
                ) : (
                  <Pill tone="pos">Llega a tiempo</Pill>
                )}
              </div>
              {preview.delayed.length > 0 && (
                <p className="text-xs">Retrasaría: {preview.delayed.map((d) => d.title).join(", ")}.</p>
              )}
              {!id && <p className="text-xs text-ink-soft">Se coloca en la cola según su fecha de entrega.</p>}
            </>
          )}
        </Card>
        {error && <p className="rounded-xl bg-[#fbe6e2] px-4 py-3 text-sm font-semibold text-neg">{error}</p>}
        <Button onClick={submit} disabled={pending} className="py-3 text-base">
          {pending ? "Guardando…" : id ? "Guardar cambios" : "Añadir a la cola"}
        </Button>
        {id && (
          <Button
            variant="danger"
            type="button"
            disabled={pending}
            onClick={() => {
              if (!confirm("¿Eliminar este trabajo y su registro? No se puede deshacer.")) return;
              start(async () => {
                await deleteJob(id);
                router.push("/produccion");
                router.refresh();
              });
            }}
          >
            <Trash2 size={16} /> Eliminar trabajo
          </Button>
        )}
      </aside>
    </div>
  );
}
