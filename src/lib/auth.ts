/**
 * Acceso con contraseña compartida (APP_PASSWORD) y cookie firmada con HMAC.
 * Usa Web Crypto, así que funciona igual en el proxy y en el servidor.
 */
import { PEOPLE, type Person } from "./types";

export const SESSION_COOKIE = "sndn_session";
export const SESSION_DAYS = 30;

const enc = new TextEncoder();

function secret(): string {
  return process.env.SESSION_SECRET || process.env.APP_PASSWORD || "";
}

/** La app exige contraseña si APP_PASSWORD está definida o si corre en Vercel. */
export function authRequired(): boolean {
  return Boolean(process.env.APP_PASSWORD) || Boolean(process.env.VERCEL);
}

async function hmac(data: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret()), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
  ]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(data));
  return Buffer.from(sig).toString("base64url");
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function passwordMatches(input: string): Promise<boolean> {
  const expected = process.env.APP_PASSWORD;
  if (!expected) return false;
  // Comparamos los HMAC para no filtrar la longitud ni el contenido por tiempos.
  return timingSafeEqual(await hmac(`pw:${input}`), await hmac(`pw:${expected}`));
}

export async function createSessionToken(user: Person): Promise<string> {
  const exp = Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000;
  const payload = `${user}.${exp}`;
  return `${payload}.${await hmac(payload)}`;
}

export async function verifySessionToken(token: string | undefined): Promise<Person | null> {
  if (!token || !secret()) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [user, exp, sig] = parts;
  if (!(PEOPLE as readonly string[]).includes(user)) return null;
  if (!/^\d+$/.test(exp) || Number(exp) < Date.now()) return null;
  if (!timingSafeEqual(sig, await hmac(`${user}.${exp}`))) return null;
  return user as Person;
}
