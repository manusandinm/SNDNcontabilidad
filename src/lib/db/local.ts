import { promises as fs } from "node:fs";
import path from "node:path";
import { DEFAULT_SETTINGS, type CostSettings } from "../costing";
import type { Quote, QuoteInput, Transaction, TransactionInput } from "../types";
import { nextQuoteNumber, receiptFileName, type Repo } from "./repo";

type Data = {
  settings: CostSettings;
  quotes: Quote[];
  transactions: Transaction[];
};

const DIR = path.join(process.cwd(), ".data");
const FILE = path.join(DIR, "db.json");
const RECEIPTS = path.join(DIR, "recibos");

// Serializa las escrituras para no pisar cambios concurrentes.
let queue: Promise<unknown> = Promise.resolve();

async function read(): Promise<Data> {
  try {
    const raw = await fs.readFile(FILE, "utf8");
    const data = JSON.parse(raw) as Partial<Data>;
    return {
      settings: { ...DEFAULT_SETTINGS, ...(data.settings ?? {}) },
      quotes: data.quotes ?? [],
      transactions: data.transactions ?? [],
    };
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") {
      return { settings: DEFAULT_SETTINGS, quotes: [], transactions: [] };
    }
    throw e;
  }
}

async function write(data: Data) {
  await fs.mkdir(DIR, { recursive: true });
  const tmp = `${FILE}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(data, null, 2), "utf8");
  await fs.rename(tmp, FILE);
}

function mutate<T>(fn: (data: Data) => T | Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    const data = await read();
    const result = await fn(data);
    await write(data);
    return result;
  });
  queue = run.catch(() => undefined);
  return run;
}

const now = () => new Date().toISOString();

function safeReceiptPath(p: string): string {
  const full = path.resolve(RECEIPTS, p);
  if (!full.startsWith(path.resolve(RECEIPTS) + path.sep)) throw new Error("Ruta de recibo no válida");
  return full;
}

const CONTENT_TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  pdf: "application/pdf",
};

export const localRepo: Repo = {
  kind: "local",

  async getSettings() {
    return (await read()).settings;
  },
  async saveSettings(settings) {
    await mutate((d) => {
      d.settings = settings;
    });
  },

  async listQuotes() {
    const { quotes } = await read();
    return [...quotes].sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number));
  },
  async getQuote(id) {
    return (await read()).quotes.find((q) => q.id === id) ?? null;
  },
  async createQuote(input: QuoteInput) {
    return mutate((d) => {
      const year = Number(input.date.slice(0, 4)) || new Date().getFullYear();
      const q: Quote = {
        ...input,
        id: crypto.randomUUID(),
        number: nextQuoteNumber(
          d.quotes.map((x) => x.number),
          year,
        ),
        createdAt: now(),
        updatedAt: now(),
      };
      d.quotes.push(q);
      return q;
    });
  },
  async updateQuote(id, input) {
    return mutate((d) => {
      const i = d.quotes.findIndex((q) => q.id === id);
      if (i < 0) throw new Error("Presupuesto no encontrado");
      d.quotes[i] = { ...d.quotes[i], ...input, updatedAt: now() };
      return d.quotes[i];
    });
  },
  async deleteQuote(id) {
    await mutate((d) => {
      d.quotes = d.quotes.filter((q) => q.id !== id);
      for (const t of d.transactions) if (t.quoteId === id) t.quoteId = null;
    });
  },

  async listTransactions() {
    const { transactions } = await read();
    return [...transactions].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  },
  async getTransaction(id) {
    return (await read()).transactions.find((t) => t.id === id) ?? null;
  },
  async createTransaction(input: TransactionInput) {
    return mutate((d) => {
      const t: Transaction = { ...input, id: crypto.randomUUID(), createdAt: now(), updatedAt: now() };
      d.transactions.push(t);
      return t;
    });
  },
  async updateTransaction(id, input) {
    return mutate((d) => {
      const i = d.transactions.findIndex((t) => t.id === id);
      if (i < 0) throw new Error("Movimiento no encontrado");
      d.transactions[i] = { ...d.transactions[i], ...input, updatedAt: now() };
      return d.transactions[i];
    });
  },
  async deleteTransaction(id) {
    await mutate((d) => {
      d.transactions = d.transactions.filter((t) => t.id !== id);
    });
  },

  async saveReceipt(fileName, bytes) {
    const rel = receiptFileName(fileName);
    const full = safeReceiptPath(rel);
    await fs.mkdir(path.dirname(full), { recursive: true });
    await fs.writeFile(full, bytes);
    return rel;
  },
  async getReceipt(p) {
    try {
      const bytes = await fs.readFile(safeReceiptPath(p));
      const ext = p.split(".").pop()?.toLowerCase() ?? "";
      return { bytes: new Uint8Array(bytes), contentType: CONTENT_TYPES[ext] ?? "application/octet-stream" };
    } catch {
      return null;
    }
  },
  async deleteReceipt(p) {
    await fs.rm(safeReceiptPath(p), { force: true });
  },
};
