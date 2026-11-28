import { connection } from "next/server";
import { db } from "@/lib/db";

/**
 * Llamada diaria desde Vercel Cron (ver vercel.json).
 * Hace una consulta mínima para que el proyecto gratuito de Supabase
 * no se pause por inactividad (se pausa tras 7 días sin uso).
 */
export async function GET(request: Request) {
  await connection();
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("No autorizado", { status: 401 });
  }
  try {
    await db().getSettings();
    return Response.json({ ok: true, storage: db().kind, at: new Date().toISOString() });
  } catch (e) {
    return Response.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}
