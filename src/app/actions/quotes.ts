"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { firstError, quoteSchema } from "@/lib/schemas";
import { requireUser } from "@/lib/session";
import type { QuoteInput, QuoteStatus } from "@/lib/types";

export type SaveResult = { ok: true; id: string } | { ok: false; error: string };

export async function saveQuote(input: unknown, id: string | null): Promise<SaveResult> {
  await requireUser();
  const parsed = quoteSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const data = parsed.data as QuoteInput;
  try {
    const quote = id ? await db().updateQuote(id, data) : await db().createQuote(data);
    revalidatePath("/presupuestos");
    revalidatePath("/");
    return { ok: true, id: quote.id };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export async function setQuoteStatus(id: string, status: QuoteStatus) {
  await requireUser();
  const q = await db().getQuote(id);
  if (!q) throw new Error("Presupuesto no encontrado");
  const { id: _id, number: _n, createdAt: _c, updatedAt: _u, ...rest } = q;
  await db().updateQuote(id, { ...rest, status });
  revalidatePath(`/presupuestos/${id}`);
  revalidatePath("/presupuestos");
}

export async function duplicateQuote(id: string) {
  await requireUser();
  const q = await db().getQuote(id);
  if (!q) throw new Error("Presupuesto no encontrado");
  const { id: _id, number: _n, createdAt: _c, updatedAt: _u, ...rest } = q;
  const copy = await db().createQuote({ ...rest, status: "borrador", title: rest.title ? `${rest.title} (copia)` : "" });
  revalidatePath("/presupuestos");
  redirect(`/presupuestos/${copy.id}/editar`);
}

export async function deleteQuote(id: string) {
  await requireUser();
  await db().deleteQuote(id);
  revalidatePath("/presupuestos");
  revalidatePath("/");
  redirect("/presupuestos");
}
