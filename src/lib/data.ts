/**
 * Lecturas para páginas. Todas esperan a una petición real (connection())
 * para que los datos no se congelen en el HTML generado al compilar.
 */
import { connection } from "next/server";
import { db } from "./db";

export async function getSettings() {
  await connection();
  return db().getSettings();
}

export async function listQuotes() {
  await connection();
  return db().listQuotes();
}

export async function getQuote(id: string) {
  await connection();
  return db().getQuote(id);
}

export async function listTransactions() {
  await connection();
  return db().listTransactions();
}

export async function getTransaction(id: string) {
  await connection();
  return db().getTransaction(id);
}

export async function listJobs() {
  await connection();
  return db().listJobs();
}

export async function getJob(id: string) {
  await connection();
  return db().getJob(id);
}

export async function listEvents() {
  await connection();
  return db().listEvents();
}

export async function storageKind() {
  await connection();
  return db().kind;
}
