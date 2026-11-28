"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createSessionToken, passwordMatches, SESSION_COOKIE, SESSION_DAYS } from "@/lib/auth";
import { PEOPLE, type Person } from "@/lib/types";

export type LoginState = { error?: string };

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const password = String(formData.get("password") ?? "");
  const user = String(formData.get("user") ?? "");
  const next = String(formData.get("next") ?? "/");

  if (!process.env.APP_PASSWORD) {
    return { error: "Falta configurar APP_PASSWORD en las variables de entorno." };
  }
  if (!(PEOPLE as readonly string[]).includes(user)) return { error: "Elige quién eres." };
  if (!(await passwordMatches(password))) {
    // Pequeña pausa para frenar intentos por fuerza bruta.
    await new Promise((r) => setTimeout(r, 800));
    return { error: "Contraseña incorrecta." };
  }

  const store = await cookies();
  store.set(SESSION_COOKIE, await createSessionToken(user as Person), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
  // Solo redirige dentro de la propia app.
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/");
}

export async function logout() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  redirect("/login");
}
