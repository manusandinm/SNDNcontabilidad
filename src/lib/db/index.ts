import { localRepo } from "./local";
import type { Repo } from "./repo";
import { createSupabaseRepo } from "./supabase";

let cached: Repo | null = null;

/**
 * Devuelve el almacenamiento activo:
 * - Supabase si están SUPABASE_URL y SUPABASE_SECRET_KEY.
 * - Fichero local .data/db.json en desarrollo si no.
 */
export function db(): Repo {
  if (cached) return cached;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && key) {
    cached = createSupabaseRepo(url, key);
  } else if (process.env.VERCEL) {
    throw new Error(
      "Faltan SUPABASE_URL y SUPABASE_SECRET_KEY en las variables de entorno de Vercel. " +
        "En Vercel no se puede usar el almacenamiento local.",
    );
  } else {
    cached = localRepo;
  }
  return cached;
}
