import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_SETTINGS, type CostSettings, type QuoteItemInput } from "../costing";
import type {
  EventKind,
  JobStatus,
  Person,
  ProductionEvent,
  ProductionEventInput,
  ProductionJob,
  ProductionJobInput,
  Quote,
  QuoteInput,
  QuoteStatus,
  Transaction,
  TransactionInput,
  TransactionKind,
} from "../types";
import { nextQuoteNumber, receiptFileName, type Repo } from "./repo";

const BUCKET = "recibos";

type QuoteRow = {
  id: string;
  number: string;
  client_name: string;
  client_contact: string;
  title: string;
  date: string;
  valid_until: string | null;
  status: string;
  notes: string;
  items: QuoteItemInput[];
  settings: CostSettings;
  created_at: string;
  updated_at: string;
};

type TransactionRow = {
  id: string;
  kind: string;
  date: string;
  concept: string;
  counterparty: string;
  category: string;
  amount: number | string;
  iva_rate: number | string;
  person: string;
  account: string;
  notes: string;
  receipt_path: string | null;
  quote_id: string | null;
  created_at: string;
  updated_at: string;
};

const quoteFromRow = (r: QuoteRow): Quote => ({
  id: r.id,
  number: r.number,
  clientName: r.client_name,
  clientContact: r.client_contact,
  title: r.title,
  date: r.date,
  validUntil: r.valid_until ?? "",
  status: r.status as QuoteStatus,
  notes: r.notes,
  items: r.items ?? [],
  settings: { ...DEFAULT_SETTINGS, ...(r.settings ?? {}) },
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const quoteToRow = (q: QuoteInput) => ({
  client_name: q.clientName,
  client_contact: q.clientContact,
  title: q.title,
  date: q.date,
  valid_until: q.validUntil || null,
  status: q.status,
  notes: q.notes,
  items: q.items,
  settings: q.settings,
});

const txFromRow = (r: TransactionRow): Transaction => ({
  id: r.id,
  kind: r.kind as TransactionKind,
  date: r.date,
  concept: r.concept,
  counterparty: r.counterparty,
  category: r.category,
  amount: Number(r.amount),
  ivaRate: Number(r.iva_rate),
  person: r.person as Person,
  account: r.account,
  notes: r.notes,
  receiptPath: r.receipt_path,
  quoteId: r.quote_id,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const txToRow = (t: TransactionInput) => ({
  kind: t.kind,
  date: t.date,
  concept: t.concept,
  counterparty: t.counterparty,
  category: t.category,
  amount: t.amount,
  iva_rate: t.ivaRate,
  person: t.person,
  account: t.account,
  notes: t.notes,
  receipt_path: t.receiptPath,
  quote_id: t.quoteId,
});

type JobRow = {
  id: string;
  quote_id: string | null;
  title: string;
  client_name: string;
  total_hours: number | string;
  due_date: string | null;
  status: string;
  position: number | string;
  delivered_at: string | null;
  notes: string;
  created_at: string;
  updated_at: string;
};

type EventRow = {
  id: string;
  job_id: string | null;
  date: string;
  kind: string;
  hours: number | string;
  note: string;
  created_at: string;
};

const jobFromRow = (r: JobRow): ProductionJob => ({
  id: r.id,
  quoteId: r.quote_id,
  title: r.title,
  clientName: r.client_name,
  totalHours: Number(r.total_hours),
  dueDate: r.due_date,
  status: r.status as JobStatus,
  position: Number(r.position),
  deliveredAt: r.delivered_at,
  notes: r.notes,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const jobToRow = (j: ProductionJobInput) => ({
  quote_id: j.quoteId,
  title: j.title,
  client_name: j.clientName,
  total_hours: j.totalHours,
  due_date: j.dueDate,
  status: j.status,
  position: j.position,
  delivered_at: j.deliveredAt,
  notes: j.notes,
});

const eventFromRow = (r: EventRow): ProductionEvent => ({
  id: r.id,
  jobId: r.job_id,
  date: r.date,
  kind: r.kind as EventKind,
  hours: Number(r.hours),
  note: r.note,
  createdAt: r.created_at,
});

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(`Supabase: ${res.error.message}`);
  return res.data;
}

export function createSupabaseRepo(url: string, secretKey: string): Repo {
  // Clave secreta (solo servidor): salta RLS. Las tablas tienen RLS activado
  // sin políticas, así que la clave pública no da acceso a nada.
  const sb: SupabaseClient = createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const nowIso = () => new Date().toISOString();

  return {
    kind: "supabase",

    async getSettings() {
      const data = check(await sb.from("settings").select("data").eq("id", 1).maybeSingle());
      return { ...DEFAULT_SETTINGS, ...((data?.data as Partial<CostSettings>) ?? {}) };
    },
    async saveSettings(settings) {
      check(await sb.from("settings").upsert({ id: 1, data: settings, updated_at: nowIso() }));
    },

    async listQuotes() {
      const rows = check(
        await sb.from("quotes").select("*").order("date", { ascending: false }).order("number", { ascending: false }),
      );
      return (rows as QuoteRow[]).map(quoteFromRow);
    },
    async getQuote(id) {
      const row = check(await sb.from("quotes").select("*").eq("id", id).maybeSingle());
      return row ? quoteFromRow(row as QuoteRow) : null;
    },
    async createQuote(input) {
      const year = Number(input.date.slice(0, 4)) || new Date().getFullYear();
      // Reintenta si dos personas crean un presupuesto a la vez (número único en BD).
      for (let attempt = 0; attempt < 3; attempt++) {
        const existing = check(await sb.from("quotes").select("number").like("number", `P-${year}-%`));
        const number = nextQuoteNumber(
          (existing as { number: string }[]).map((r) => r.number),
          year,
        );
        const res = await sb
          .from("quotes")
          .insert({ ...quoteToRow(input), number })
          .select("*")
          .single();
        if (!res.error) return quoteFromRow(res.data as QuoteRow);
        if (res.error.code !== "23505") throw new Error(`Supabase: ${res.error.message}`);
      }
      throw new Error("No se pudo generar un número de presupuesto único");
    },
    async updateQuote(id, input) {
      const row = check(
        await sb
          .from("quotes")
          .update({ ...quoteToRow(input), updated_at: nowIso() })
          .eq("id", id)
          .select("*")
          .single(),
      );
      return quoteFromRow(row as QuoteRow);
    },
    async deleteQuote(id) {
      check(await sb.from("quotes").delete().eq("id", id));
    },

    async listTransactions() {
      const rows = check(
        await sb
          .from("transactions")
          .select("*")
          .order("date", { ascending: false })
          .order("created_at", { ascending: false }),
      );
      return (rows as TransactionRow[]).map(txFromRow);
    },
    async getTransaction(id) {
      const row = check(await sb.from("transactions").select("*").eq("id", id).maybeSingle());
      return row ? txFromRow(row as TransactionRow) : null;
    },
    async createTransaction(input) {
      const row = check(await sb.from("transactions").insert(txToRow(input)).select("*").single());
      return txFromRow(row as TransactionRow);
    },
    async updateTransaction(id, input) {
      const row = check(
        await sb
          .from("transactions")
          .update({ ...txToRow(input), updated_at: nowIso() })
          .eq("id", id)
          .select("*")
          .single(),
      );
      return txFromRow(row as TransactionRow);
    },
    async deleteTransaction(id) {
      check(await sb.from("transactions").delete().eq("id", id));
    },

    async listJobs() {
      const rows = check(
        await sb.from("production_jobs").select("*").order("position").order("created_at"),
      );
      return (rows as JobRow[]).map(jobFromRow);
    },
    async getJob(id) {
      const row = check(await sb.from("production_jobs").select("*").eq("id", id).maybeSingle());
      return row ? jobFromRow(row as JobRow) : null;
    },
    async createJob(input) {
      const row = check(await sb.from("production_jobs").insert(jobToRow(input)).select("*").single());
      return jobFromRow(row as JobRow);
    },
    async updateJob(id, input) {
      const row = check(
        await sb
          .from("production_jobs")
          .update({ ...jobToRow(input), updated_at: nowIso() })
          .eq("id", id)
          .select("*")
          .single(),
      );
      return jobFromRow(row as JobRow);
    },
    async deleteJob(id) {
      check(await sb.from("production_jobs").delete().eq("id", id));
    },

    async listEvents() {
      const rows = check(
        await sb
          .from("production_events")
          .select("*")
          .order("date", { ascending: false })
          .order("created_at", { ascending: false }),
      );
      return (rows as EventRow[]).map(eventFromRow);
    },
    async createEvent(input: ProductionEventInput) {
      const row = check(
        await sb
          .from("production_events")
          .insert({ job_id: input.jobId, date: input.date, kind: input.kind, hours: input.hours, note: input.note })
          .select("*")
          .single(),
      );
      return eventFromRow(row as EventRow);
    },
    async deleteEvent(id) {
      check(await sb.from("production_events").delete().eq("id", id));
    },

    async saveReceipt(fileName, bytes, contentType) {
      const rel = receiptFileName(fileName);
      const { error } = await sb.storage.from(BUCKET).upload(rel, bytes, { contentType, upsert: false });
      if (error) throw new Error(`Supabase Storage: ${error.message}`);
      return rel;
    },
    async getReceipt(p) {
      const { data, error } = await sb.storage.from(BUCKET).download(p);
      if (error || !data) return null;
      return { bytes: new Uint8Array(await data.arrayBuffer()), contentType: data.type || "application/octet-stream" };
    },
    async deleteReceipt(p) {
      await sb.storage.from(BUCKET).remove([p]);
    },
  };
}
