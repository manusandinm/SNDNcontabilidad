"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { firstError, settingsSchema } from "@/lib/schemas";
import { requireUser } from "@/lib/session";

export type SettingsState = { ok?: boolean; error?: string };

export async function saveSettings(input: unknown): Promise<SettingsState> {
  await requireUser();
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) return { error: firstError(parsed.error) };
  await db().saveSettings(parsed.data);
  revalidatePath("/ajustes");
  revalidatePath("/presupuestos/nuevo");
  return { ok: true };
}
