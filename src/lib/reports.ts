/**
 * Informes: cuenta de pérdidas y ganancias, cash flow, socios e IVA.
 *
 * - PyG: importes SIN IVA (base imponible) y solo categorías que computan
 *   (no incluye inversiones en equipos ni aportaciones/retiradas de socios).
 * - Cash flow: importes reales con IVA, todos los movimientos.
 */
import { baseAmount, CATEGORIES, categoryById, PEOPLE, type Person, type Transaction } from "./types";

const zeros = () => Array.from({ length: 12 }, () => 0);
const monthOf = (t: Transaction) => Number(t.date.slice(5, 7)) - 1;
const inYear = (t: Transaction, year: string) => t.date.startsWith(year);

export type CategoryRow = { id: string; label: string; months: number[]; total: number };

export type Pnl = {
  months: { month: number; income: number; expense: number; result: number }[];
  income: CategoryRow[];
  expense: CategoryRow[];
  totalIncome: number;
  totalExpense: number;
  result: number;
  /** Movimientos que mueven caja pero no computan en PyG (con IVA). */
  outside: { id: string; label: string; total: number }[];
};

export function buildPnl(txs: Transaction[], year: string): Pnl {
  const rows = new Map<string, CategoryRow>();
  const outside = new Map<string, number>();
  for (const c of CATEGORIES) if (c.pnl) rows.set(c.id, { id: c.id, label: c.label, months: zeros(), total: 0 });

  for (const t of txs) {
    if (!inYear(t, year)) continue;
    const cat = categoryById(t.category);
    if (!cat.pnl) {
      outside.set(cat.id, (outside.get(cat.id) ?? 0) + t.amount);
      continue;
    }
    let row = rows.get(cat.id);
    if (!row) {
      row = { id: cat.id, label: cat.label, months: zeros(), total: 0 };
      rows.set(cat.id, row);
    }
    const v = baseAmount(t);
    row.months[monthOf(t)] += v;
    row.total += v;
  }

  const all = [...rows.values()];
  const kindOf = (id: string) => CATEGORIES.find((c) => c.id === id)?.kind ?? "gasto";
  const income = all.filter((r) => kindOf(r.id) === "ingreso" && r.total !== 0);
  const expense = all.filter((r) => kindOf(r.id) === "gasto" && r.total !== 0).sort((a, b) => b.total - a.total);

  const months = zeros().map((_, m) => {
    const inc = income.reduce((s, r) => s + r.months[m], 0);
    const exp = expense.reduce((s, r) => s + r.months[m], 0);
    return { month: m, income: inc, expense: exp, result: inc - exp };
  });
  const totalIncome = income.reduce((s, r) => s + r.total, 0);
  const totalExpense = expense.reduce((s, r) => s + r.total, 0);

  return {
    months,
    income,
    expense,
    totalIncome,
    totalExpense,
    result: totalIncome - totalExpense,
    outside: [...outside.entries()].map(([id, total]) => ({ id, label: categoryById(id).label, total })),
  };
}

export type CashFlow = {
  opening: number;
  months: { month: number; inflow: number; outflow: number; net: number; balance: number }[];
  totalIn: number;
  totalOut: number;
  closing: number;
  accounts: { account: string; inflow: number; outflow: number; net: number }[];
};

export function buildCashFlow(txs: Transaction[], year: string): CashFlow {
  const signed = (t: Transaction) => (t.kind === "ingreso" ? t.amount : -t.amount);
  const opening = txs.filter((t) => t.date < `${year}-01-01`).reduce((s, t) => s + signed(t), 0);
  const inflow = zeros();
  const outflow = zeros();
  const accounts = new Map<string, { inflow: number; outflow: number }>();

  for (const t of txs) {
    if (!inYear(t, year)) continue;
    const m = monthOf(t);
    if (t.kind === "ingreso") inflow[m] += t.amount;
    else outflow[m] += t.amount;
    const key = t.account.trim() || "Sin cuenta";
    const a = accounts.get(key) ?? { inflow: 0, outflow: 0 };
    if (t.kind === "ingreso") a.inflow += t.amount;
    else a.outflow += t.amount;
    accounts.set(key, a);
  }

  let balance = opening;
  const months = zeros().map((_, m) => {
    const net = inflow[m] - outflow[m];
    balance += net;
    return { month: m, inflow: inflow[m], outflow: outflow[m], net, balance };
  });
  const totalIn = inflow.reduce((a, b) => a + b, 0);
  const totalOut = outflow.reduce((a, b) => a + b, 0);

  return {
    opening,
    months,
    totalIn,
    totalOut,
    closing: opening + totalIn - totalOut,
    accounts: [...accounts.entries()]
      .map(([account, v]) => ({ account, ...v, net: v.inflow - v.outflow }))
      .sort((a, b) => Math.abs(b.net) - Math.abs(a.net)),
  };
}

export type PartnerRow = {
  person: Person;
  /** Gastos de la empresa pagados por el socio. */
  paid: number;
  /** Cobros de clientes que han entrado en cuentas del socio. */
  received: number;
  /** Aportaciones de capital. */
  contributed: number;
  /** Retiradas de dinero. */
  withdrawn: number;
  /** Saldo a favor del socio: lo que ha puesto menos lo que se ha quedado. */
  balance: number;
};

/**
 * Cuánto dinero ha puesto y recibido cada socio.
 * Sirve para saber quién ha adelantado más y cuadrar cuentas entre Manu y Hugo.
 */
export function buildPartners(txs: Transaction[], year: string | null): PartnerRow[] {
  return PEOPLE.map((person) => {
    const mine = txs.filter((t) => t.person === person && (!year || inYear(t, year)));
    const sum = (f: (t: Transaction) => boolean) => mine.filter(f).reduce((s, t) => s + t.amount, 0);
    const paid = sum((t) => t.kind === "gasto" && t.category !== "retiradas");
    const withdrawn = sum((t) => t.kind === "gasto" && t.category === "retiradas");
    const received = sum((t) => t.kind === "ingreso" && t.category !== "aportaciones");
    const contributed = sum((t) => t.kind === "ingreso" && t.category === "aportaciones");
    return { person, paid, received, contributed, withdrawn, balance: paid + contributed - received - withdrawn };
  });
}

export type IvaQuarter = { quarter: number; output: number; input: number; balance: number };

/** IVA repercutido (cobrado en ventas) y soportado (pagado en compras), por trimestre. */
export function buildIva(txs: Transaction[], year: string): IvaQuarter[] {
  const q = [1, 2, 3, 4].map((quarter) => ({ quarter, output: 0, input: 0, balance: 0 }));
  for (const t of txs) {
    if (!inYear(t, year)) continue;
    const cat = categoryById(t.category);
    if (!cat.pnl && cat.id !== "inversion") continue; // aportaciones/retiradas no llevan IVA
    const iva = t.amount - baseAmount(t);
    const row = q[Math.floor(monthOf(t) / 3)];
    if (t.kind === "ingreso") row.output += iva;
    else row.input += iva;
  }
  for (const r of q) r.balance = r.output - r.input;
  return q;
}

export function availableYears(txs: Transaction[], current: string): string[] {
  return [...new Set([current, ...txs.map((t) => t.date.slice(0, 4))])].sort().reverse();
}
