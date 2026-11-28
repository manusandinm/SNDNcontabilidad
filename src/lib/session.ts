import { cookies } from "next/headers";
import { authRequired, SESSION_COOKIE, verifySessionToken } from "./auth";
import type { Person } from "./types";

/**
 * Usuario actual. En local sin APP_PASSWORD no hay login y se asume "Manu".
 * Devuelve null si hace falta login y la sesión no es válida.
 */
export async function currentUser(): Promise<Person | null> {
  const store = await cookies();
  const user = await verifySessionToken(store.get(SESSION_COOKIE)?.value);
  if (user) return user;
  return authRequired() ? null : "Manu";
}

/** Para Server Actions y Route Handlers: se pueden llamar con un POST directo, así que se comprueba siempre. */
export async function requireUser(): Promise<Person> {
  const user = await currentUser();
  if (!user) throw new Error("No autorizado");
  return user;
}
