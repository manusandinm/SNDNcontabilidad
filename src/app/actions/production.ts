"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { doneHoursByJob, positionForDueDate, queuedJobs } from "@/lib/production";
import { eventSchema, firstError, jobSchema } from "@/lib/schemas";
import { requireUser } from "@/lib/session";
import type { JobStatus, ProductionEventInput, ProductionJob, ProductionJobInput } from "@/lib/types";

export type JobResult = { ok: true; id: string } | { ok: false; error: string };

function revalidateAll(quoteId?: string | null) {
  revalidatePath("/produccion");
  revalidatePath("/");
  if (quoteId) revalidatePath(`/presupuestos/${quoteId}`);
}

const toInput = (j: ProductionJob): ProductionJobInput => {
  const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = j;
  return rest;
};

export async function saveJob(input: unknown, id: string | null): Promise<JobResult> {
  await requireUser();
  const parsed = jobSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const data = parsed.data as ProductionJobInput;
  try {
    if (id) {
      const job = await db().updateJob(id, data);
      revalidateAll(job.quoteId);
      return { ok: true, id: job.id };
    }
    // Nuevo: se coloca en la cola según su fecha de entrega.
    const queue = queuedJobs(await db().listJobs());
    const job = await db().createJob({ ...data, position: positionForDueDate(queue, data.dueDate) });
    // Pasar a producción implica que el cliente ha aceptado el presupuesto.
    if (job.quoteId) {
      const q = await db().getQuote(job.quoteId);
      if (q && q.status !== "aceptado") {
        const { id: _i, number: _n, createdAt: _c, updatedAt: _u, ...rest } = q;
        await db().updateQuote(q.id, { ...rest, status: "aceptado" });
        revalidatePath("/presupuestos");
      }
    }
    revalidateAll(job.quoteId);
    return { ok: true, id: job.id };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

/** Sube o baja un trabajo en la cola. */
export async function moveJob(id: string, direction: -1 | 1): Promise<void> {
  await requireUser();
  const queue = queuedJobs(await db().listJobs());
  const i = queue.findIndex((j) => j.id === id);
  const k = i + direction;
  if (i < 0 || k < 0 || k >= queue.length) return;
  const a = queue[i];
  const b = queue[k];
  // Intercambia posiciones (si coinciden, separa un poco).
  const pa = a.position === b.position ? b.position + direction * 0.5 : b.position;
  await db().updateJob(a.id, { ...toInput(a), position: pa });
  await db().updateJob(b.id, { ...toInput(b), position: a.position });
  revalidateAll();
}

export async function setJobStatus(id: string, status: JobStatus, deliveredAt?: string | null): Promise<void> {
  await requireUser();
  const job = await db().getJob(id);
  if (!job) throw new Error("Trabajo no encontrado");
  let position = job.position;
  // Si vuelve a la cola, va al final para no colarse sin querer.
  if (!["pendiente", "imprimiendo"].includes(job.status) && ["pendiente", "imprimiendo"].includes(status)) {
    const queue = queuedJobs(await db().listJobs());
    position = (queue.at(-1)?.position ?? 0) + 1;
  }
  await db().updateJob(id, {
    ...toInput(job),
    status,
    position,
    deliveredAt: status === "entregado" ? (deliveredAt ?? job.deliveredAt) : job.deliveredAt,
  });
  revalidateAll(job.quoteId);
}

export async function deleteJob(id: string): Promise<void> {
  await requireUser();
  const job = await db().getJob(id);
  await db().deleteJob(id);
  revalidateAll(job?.quoteId);
}

export type EventResult = { ok: true } | { ok: false; error: string };

export async function addEvent(input: unknown): Promise<EventResult> {
  await requireUser();
  const parsed = eventSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const data = parsed.data as ProductionEventInput;
  if ((data.kind === "impresion" || data.kind === "bloqueo") && data.hours <= 0) {
    return { ok: false, error: "Indica las horas." };
  }
  if (data.kind === "impresion" && !data.jobId) return { ok: false, error: "Elige el trabajo impreso." };
  try {
    await db().createEvent(data);
    // Al registrar impresión, el estado del trabajo avanza solo.
    if (data.kind === "impresion" && data.jobId) {
      const job = await db().getJob(data.jobId);
      if (job && (job.status === "pendiente" || job.status === "imprimiendo")) {
        const done = doneHoursByJob(await db().listEvents())[job.id] ?? 0;
        const status: JobStatus = done + 1e-6 >= job.totalHours ? "impreso" : "imprimiendo";
        if (status !== job.status) await db().updateJob(job.id, { ...toInput(job), status });
      }
    }
    revalidateAll();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export async function deleteEvent(id: string): Promise<void> {
  await requireUser();
  await db().deleteEvent(id);
  revalidateAll();
}
