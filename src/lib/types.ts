import type { CostSettings, QuoteItemInput } from "./costing";

export const PEOPLE = ["Manu", "Hugo"] as const;
export type Person = (typeof PEOPLE)[number];

export type TransactionKind = "gasto" | "ingreso";

export const QUOTE_STATUSES = [
  { id: "borrador", label: "Borrador" },
  { id: "enviado", label: "Enviado" },
  { id: "aceptado", label: "Aceptado" },
  { id: "rechazado", label: "Rechazado" },
] as const;
export type QuoteStatus = (typeof QUOTE_STATUSES)[number]["id"];

export type Quote = {
  id: string;
  /** Número visible, p. ej. P-2026-007. */
  number: string;
  clientName: string;
  clientContact: string;
  title: string;
  date: string; // YYYY-MM-DD
  validUntil: string; // YYYY-MM-DD
  status: QuoteStatus;
  notes: string;
  items: QuoteItemInput[];
  /** Copia de los ajustes usados al crear el presupuesto: cambiar los ajustes no altera presupuestos antiguos. */
  settings: CostSettings;
  createdAt: string;
  updatedAt: string;
};

export type QuoteInput = Omit<Quote, "id" | "number" | "createdAt" | "updatedAt">;

export type Transaction = {
  id: string;
  kind: TransactionKind;
  date: string; // YYYY-MM-DD
  concept: string;
  /** Proveedor (gastos) o cliente (ingresos). */
  counterparty: string;
  category: string;
  /** Importe total con IVA, siempre positivo. */
  amount: number;
  /** Tipo de IVA en %, p. ej. 21. */
  ivaRate: number;
  person: Person;
  /** Cuenta de la que sale o a la que entra el dinero, texto libre ("Revolut Hugo"). */
  account: string;
  notes: string;
  /** Ruta interna del ticket o factura adjunta. */
  receiptPath: string | null;
  quoteId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type TransactionInput = Omit<Transaction, "id" | "createdAt" | "updatedAt">;

export type Category = {
  id: string;
  label: string;
  kind: TransactionKind;
  /**
   * Si cuenta en la cuenta de pérdidas y ganancias.
   * Las inversiones en equipos y las aportaciones de socios mueven caja
   * pero no son gasto ni ingreso del ejercicio.
   */
  pnl: boolean;
};

export const CATEGORIES: Category[] = [
  { id: "ventas", label: "Ventas de productos", kind: "ingreso", pnl: true },
  { id: "diseno", label: "Servicios de diseño", kind: "ingreso", pnl: true },
  { id: "otros-ingresos", label: "Otros ingresos", kind: "ingreso", pnl: true },
  { id: "aportaciones", label: "Aportaciones de socios", kind: "ingreso", pnl: false },
  { id: "material", label: "Material y filamento", kind: "gasto", pnl: true },
  { id: "componentes", label: "Componentes (NFC, imanes…)", kind: "gasto", pnl: true },
  { id: "packaging", label: "Packaging y envíos", kind: "gasto", pnl: true },
  { id: "recambios", label: "Herramientas y recambios", kind: "gasto", pnl: true },
  { id: "software", label: "Software y suscripciones", kind: "gasto", pnl: true },
  { id: "marketing", label: "Marketing y publicidad", kind: "gasto", pnl: true },
  { id: "comisiones", label: "Comisiones y bancos", kind: "gasto", pnl: true },
  { id: "otros-gastos", label: "Otros gastos", kind: "gasto", pnl: true },
  { id: "inversion", label: "Inversión en equipos", kind: "gasto", pnl: false },
  { id: "retiradas", label: "Retiradas de socios", kind: "gasto", pnl: false },
];

export function categoryById(id: string): Category {
  return (
    CATEGORIES.find((c) => c.id === id) ?? {
      id,
      label: id,
      kind: "gasto",
      pnl: true,
    }
  );
}

export const IVA_RATES = [21, 10, 4, 0];

// ---------- Producción ----------

export const JOB_STATUSES = [
  { id: "pendiente", label: "En cola" },
  { id: "imprimiendo", label: "Imprimiendo" },
  { id: "impreso", label: "Impreso" },
  { id: "entregado", label: "Entregado" },
  { id: "cancelado", label: "Cancelado" },
] as const;
export type JobStatus = (typeof JOB_STATUSES)[number]["id"];

/** Estados que siguen ocupando la impresora. */
export const QUEUED_STATUSES: JobStatus[] = ["pendiente", "imprimiendo"];

export type ProductionJob = {
  id: string;
  quoteId: string | null;
  title: string;
  clientName: string;
  /** Horas de impresión necesarias. */
  totalHours: number;
  /** Fecha de entrega comprometida (YYYY-MM-DD). */
  dueDate: string | null;
  status: JobStatus;
  /** Orden en la cola: menor = antes. */
  position: number;
  /** Fecha real de entrega. */
  deliveredAt: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
};

export type ProductionJobInput = Omit<ProductionJob, "id" | "createdAt" | "updatedAt">;

export const EVENT_KINDS = [
  { id: "impresion", label: "Impresión realizada" },
  { id: "fallo", label: "Fallo de impresión" },
  { id: "bloqueo", label: "Impresora no disponible" },
  { id: "nota", label: "Nota" },
] as const;
export type EventKind = (typeof EVENT_KINDS)[number]["id"];

export type ProductionEvent = {
  id: string;
  jobId: string | null;
  date: string;
  kind: EventKind;
  hours: number;
  note: string;
  createdAt: string;
};

export type ProductionEventInput = Omit<ProductionEvent, "id" | "createdAt">;

/** Base imponible (sin IVA). */
export function baseAmount(t: Pick<Transaction, "amount" | "ivaRate">): number {
  return t.amount / (1 + (t.ivaRate || 0) / 100);
}
