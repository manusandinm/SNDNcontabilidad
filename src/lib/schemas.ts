import { z } from "zod";
import { PEOPLE, QUOTE_STATUSES } from "./types";

const money = z.coerce.number().finite().min(0);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha no válida");

export const settingsSchema = z.object({
  materialPricePerKg: money,
  electricityPricePerKwh: money,
  printerPowerKw: money,
  printerCost: money,
  amortizationYears: z.coerce.number().positive(),
  activeDaysPerYear: z.coerce.number().positive().max(366),
  hoursPerDay: z.coerce.number().positive().max(24),
  failureRate: z.coerce.number().min(0).max(1),
  wearRate: z.coerce.number().min(0).max(1),
  laborRatePerHour: money,
  assemblyMinutesPerUnit: money,
  packagingFixed: money,
  packagingPerUnit: money,
  margin: z.coerce.number().min(0).max(20),
  ivaRate: z.coerce.number().min(0).max(1),
  printDayStart: z.coerce.number().min(0).max(24).default(8),
  printDayEnd: z.coerce.number().min(0).max(24).default(23),
  printWeekdays: z.array(z.number().int().min(0).max(6)).max(7).default([0, 1, 2, 3, 4, 5, 6]),
});

export const jobSchema = z
  .object({
    quoteId: z.string().max(60).nullable(),
    title: z.string().trim().min(1, "Falta el nombre del trabajo").max(200),
    clientName: z.string().trim().max(200),
    totalHours: z.coerce.number().finite().positive("Las horas de impresión deben ser mayores que 0").max(10_000),
    dueDate: z.union([isoDate, z.null()]),
    status: z.enum(["pendiente", "imprimiendo", "impreso", "entregado", "cancelado"]),
    position: z.coerce.number().finite(),
    deliveredAt: z.union([isoDate, z.null()]),
    notes: z.string().max(5000),
  })
  .refine((j) => j.status !== "entregado" || j.deliveredAt, {
    message: "Indica la fecha real de entrega",
    path: ["deliveredAt"],
  });

export const eventSchema = z.object({
  jobId: z.string().max(60).nullable(),
  date: isoDate,
  kind: z.enum(["impresion", "fallo", "bloqueo", "nota"]),
  hours: z.coerce.number().finite().min(0).max(24),
  note: z.string().max(2000),
});

export const quoteItemSchema = z.object({
  id: z.string().min(1).max(40),
  name: z.string().trim().max(200),
  material: z.string().max(40),
  printType: z.string().max(40),
  quantity: z.coerce.number().int().min(1).max(1_000_000),
  gramsPerUnit: money,
  printHoursPerUnit: money,
  designHours: money,
  assemblyMinutesPerUnit: money.nullable(),
  extrasPerUnit: money,
  extrasLabel: z.string().max(120),
  includePackaging: z.boolean(),
  margin: z.coerce.number().min(0).max(20).nullable(),
});

export const quoteSchema = z.object({
  clientName: z.string().trim().min(1, "Falta el nombre del cliente").max(200),
  clientContact: z.string().trim().max(300),
  title: z.string().trim().max(200),
  date: isoDate,
  validUntil: z.union([isoDate, z.literal("")]),
  status: z.enum(QUOTE_STATUSES.map((s) => s.id) as [string, ...string[]]),
  notes: z.string().max(5000),
  items: z.array(quoteItemSchema).min(1, "Añade al menos una pieza").max(100),
  settings: settingsSchema,
});

export const transactionSchema = z.object({
  kind: z.enum(["gasto", "ingreso"]),
  date: isoDate,
  concept: z.string().trim().min(1, "Falta el concepto").max(300),
  counterparty: z.string().trim().max(200),
  category: z.string().min(1).max(60),
  amount: z.coerce.number().finite().positive("El importe debe ser mayor que 0").max(10_000_000),
  ivaRate: z.coerce.number().min(0).max(100),
  person: z.enum(PEOPLE),
  account: z.string().trim().max(120),
  notes: z.string().max(5000),
  receiptPath: z.string().max(300).nullable(),
  quoteId: z.string().max(60).nullable(),
});

export function firstError(e: z.ZodError): string {
  const issue = e.issues[0];
  return issue?.message ?? "Datos no válidos";
}
