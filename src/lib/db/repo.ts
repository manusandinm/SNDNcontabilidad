import type { CostSettings } from "../costing";
import type {
  ProductionEvent,
  ProductionEventInput,
  ProductionJob,
  ProductionJobInput,
  Quote,
  QuoteInput,
  Transaction,
  TransactionInput,
} from "../types";

/**
 * Contrato común de almacenamiento. Hay dos implementaciones:
 * - Supabase (producción y desarrollo con base de datos real).
 * - Fichero JSON local en .data/ (desarrollo sin configurar nada).
 */
export interface Repo {
  readonly kind: "supabase" | "local";

  getSettings(): Promise<CostSettings>;
  saveSettings(settings: CostSettings): Promise<void>;

  listQuotes(): Promise<Quote[]>;
  getQuote(id: string): Promise<Quote | null>;
  createQuote(input: QuoteInput): Promise<Quote>;
  updateQuote(id: string, input: QuoteInput): Promise<Quote>;
  deleteQuote(id: string): Promise<void>;

  listTransactions(): Promise<Transaction[]>;
  getTransaction(id: string): Promise<Transaction | null>;
  createTransaction(input: TransactionInput): Promise<Transaction>;
  updateTransaction(id: string, input: TransactionInput): Promise<Transaction>;
  deleteTransaction(id: string): Promise<void>;

  listJobs(): Promise<ProductionJob[]>;
  getJob(id: string): Promise<ProductionJob | null>;
  createJob(input: ProductionJobInput): Promise<ProductionJob>;
  updateJob(id: string, input: ProductionJobInput): Promise<ProductionJob>;
  deleteJob(id: string): Promise<void>;

  listEvents(): Promise<ProductionEvent[]>;
  createEvent(input: ProductionEventInput): Promise<ProductionEvent>;
  deleteEvent(id: string): Promise<void>;

  /** Guarda un ticket o factura y devuelve su ruta interna. */
  saveReceipt(fileName: string, bytes: Uint8Array, contentType: string): Promise<string>;
  getReceipt(path: string): Promise<{ bytes: Uint8Array; contentType: string } | null>;
  deleteReceipt(path: string): Promise<void>;
}

export function nextQuoteNumber(existing: string[], year: number): string {
  const prefix = `P-${year}-`;
  let max = 0;
  for (const n of existing) {
    if (n.startsWith(prefix)) {
      const v = parseInt(n.slice(prefix.length), 10);
      if (Number.isFinite(v) && v > max) max = v;
    }
  }
  return `${prefix}${String(max + 1).padStart(3, "0")}`;
}

export function receiptFileName(original: string): string {
  const ext = (original.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5);
  const d = new Date();
  const month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  return `${month}/${crypto.randomUUID()}.${ext || "bin"}`;
}
