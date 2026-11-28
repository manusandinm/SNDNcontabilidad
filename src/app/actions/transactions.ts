"use server";

import Anthropic from "@anthropic-ai/sdk";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { isSupportedReceipt, readReceipt, receiptReadingEnabled, type ReceiptData } from "@/lib/receipt";
import { firstError, transactionSchema } from "@/lib/schemas";
import { requireUser } from "@/lib/session";
import type { TransactionInput } from "@/lib/types";

export type TxResult = { ok: true; id: string } | { ok: false; error: string };

function revalidateAll() {
  revalidatePath("/movimientos");
  revalidatePath("/informes");
  revalidatePath("/");
}

export async function saveTransaction(input: unknown, id: string | null): Promise<TxResult> {
  await requireUser();
  const parsed = transactionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const data = parsed.data as TransactionInput;
  try {
    if (id) {
      const before = await db().getTransaction(id);
      const tx = await db().updateTransaction(id, data);
      // Si se cambió o quitó el ticket, borra el archivo anterior.
      if (before?.receiptPath && before.receiptPath !== data.receiptPath) {
        await db().deleteReceipt(before.receiptPath).catch(() => undefined);
      }
      revalidateAll();
      return { ok: true, id: tx.id };
    }
    const tx = await db().createTransaction(data);
    revalidateAll();
    return { ok: true, id: tx.id };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export async function deleteTransaction(id: string): Promise<void> {
  await requireUser();
  const tx = await db().getTransaction(id);
  await db().deleteTransaction(id);
  if (tx?.receiptPath) await db().deleteReceipt(tx.receiptPath).catch(() => undefined);
  revalidateAll();
}

export type UploadResult =
  | { ok: true; receiptPath: string; data: ReceiptData | null; warning?: string }
  | { ok: false; error: string };

const MAX_BYTES = 4 * 1024 * 1024;

/** Guarda el ticket y, si está configurado, lo lee con Claude para rellenar el formulario. */
export async function uploadReceipt(formData: FormData): Promise<UploadResult> {
  await requireUser();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "No se ha recibido ningún archivo." };
  if (file.size > MAX_BYTES) return { ok: false, error: "El archivo pesa más de 4 MB." };
  const type = file.type || "application/octet-stream";
  if (!isSupportedReceipt(type)) {
    return { ok: false, error: "Formato no admitido. Sube una foto (JPG, PNG, WEBP) o un PDF." };
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  let receiptPath: string;
  try {
    receiptPath = await db().saveReceipt(file.name || "ticket", bytes, type);
  } catch (e) {
    return { ok: false, error: `No se pudo guardar el archivo: ${(e as Error).message}` };
  }

  if (!receiptReadingEnabled()) {
    return {
      ok: true,
      receiptPath,
      data: null,
      warning: "Archivo adjuntado. La lectura automática no está configurada (falta ANTHROPIC_API_KEY): rellena los campos a mano.",
    };
  }

  try {
    const data = await readReceipt(bytes, type);
    return { ok: true, receiptPath, data };
  } catch (e) {
    let msg = "No se ha podido leer el documento automáticamente.";
    if (e instanceof Anthropic.AuthenticationError) msg = "La clave ANTHROPIC_API_KEY no es válida.";
    else if (e instanceof Anthropic.RateLimitError) msg = "Demasiadas lecturas seguidas: espera un momento y vuelve a probar.";
    else if (e instanceof Anthropic.APIError) msg = `Error del servicio de lectura (${e.status ?? "sin respuesta"}).`;
    else if (e instanceof Error) msg = e.message;
    console.error("uploadReceipt:", e);
    return { ok: true, receiptPath, data: null, warning: `Archivo adjuntado. ${msg} Rellena los campos a mano.` };
  }
}
