/**
 * Motor de costes de impresión 3D.
 *
 * Replica las fórmulas del Excel "Calculadora Impresión 3D.xlsx"
 * (hojas "Costes" y "Costes Rubi"). Es código puro, sin dependencias,
 * para poder usarlo igual en servidor y en el navegador.
 */

export type CostSettings = {
  /** Precio del filamento en €/kg (Costes!C7). */
  materialPricePerKg: number;
  /** Precio de la luz en €/kWh (Costes!C9). */
  electricityPricePerKwh: number;
  /** Consumo medio de la impresora en kW (Costes!C10). */
  printerPowerKw: number;
  /** Precio de la impresora en € (Costes!C14). */
  printerCost: number;
  /** Años de amortización (Costes!C15). */
  amortizationYears: number;
  /** Días activa al año (Costes!C16). */
  activeDaysPerYear: number;
  /** Horas de impresión por día (Costes!C17). */
  hoursPerDay: number;
  /** Tasa de fallos, 0.1 = 10 % (Costes!C20). */
  failureRate: number;
  /** Desgaste de componentes, 0.02 = 2 % (Costes!C21). */
  wearRate: number;
  /** Coste hora de mano de obra en €/h (Costes!C22). */
  laborRatePerHour: number;
  /** Minutos de montaje y empaquetado por unidad (0,05 h = 3 min). */
  assemblyMinutesPerUnit: number;
  /** Coste fijo de packaging por pedido en €. */
  packagingFixed: number;
  /** Coste de packaging por unidad en €. */
  packagingPerUnit: number;
  /** Margen sobre coste, 1 = 100 % (precio = coste × 2). */
  margin: number;
  /** IVA aplicado en presupuestos, 0.21 = 21 %. */
  ivaRate: number;
  /** Producción: hora de inicio de la franja de impresión (8 = 08:00). */
  printDayStart: number;
  /** Producción: hora de fin de la franja (23 = 23:00). */
  printDayEnd: number;
  /** Producción: días con impresión, 0 = domingo … 6 = sábado. */
  printWeekdays: number[];
};

export const DEFAULT_SETTINGS: CostSettings = {
  materialPricePerKg: 15,
  electricityPricePerKwh: 0.15,
  printerPowerKw: 0.2,
  printerCost: 500,
  amortizationYears: 1,
  activeDaysPerYear: 330,
  hoursPerDay: 14,
  failureRate: 0.1,
  wearRate: 0.02,
  laborRatePerHour: 10,
  assemblyMinutesPerUnit: 3,
  packagingFixed: 2,
  packagingPerUnit: 0.1,
  margin: 1,
  ivaRate: 0.21,
  printDayStart: 8,
  printDayEnd: 23,
  printWeekdays: [0, 1, 2, 3, 4, 5, 6],
};

/** Horas de impresión de una línea: horas por unidad × unidades. */
export function itemPrintHours(item: Pick<QuoteItemInput, "printHoursPerUnit" | "quantity">): number {
  return Math.max(0, item.printHoursPerUnit || 0) * Math.max(0, item.quantity || 0);
}

/** Horas de impresión totales de un presupuesto (sin margen de fallos). */
export function quotePrintHours(items: Pick<QuoteItemInput, "printHoursPerUnit" | "quantity">[]): number {
  return items.reduce((s, it) => s + itemPrintHours(it), 0);
}

export const MATERIALS = [
  { id: "PLA", label: "PLA", density: 1.24 },
  { id: "PETG", label: "PETG", density: 1.27 },
  { id: "TECH", label: "TECH (copoliéster)", density: 1.26 },
  { id: "FILWOOD", label: "FilWood", density: 1.3 },
  { id: "TPU", label: "TPU (flexible)", density: 1.22 },
  { id: "ABS", label: "ABS / ASA", density: 1.05 },
] as const;

export const PRINT_TYPES = [
  { id: "mono", label: "Monocolor" },
  { id: "bicolor", label: "Bicolor / multicolor (AMS)" },
  { id: "alta", label: "Alta calidad (capa fina)" },
  { id: "rapida", label: "Rápida (capa gruesa)" },
] as const;

export type QuoteItemInput = {
  id: string;
  name: string;
  material: string;
  printType: string;
  /** Unidades a fabricar. */
  quantity: number;
  /** Gramos de material por unidad (lo que dice el laminador). */
  gramsPerUnit: number;
  /** Horas de impresión por unidad. */
  printHoursPerUnit: number;
  /** Horas de diseño para todo el pedido. */
  designHours: number;
  /** Minutos de montaje/empaquetado por unidad. Si es null se usa el de ajustes. */
  assemblyMinutesPerUnit: number | null;
  /** Coste de extras por unidad (NFC, imanes, tornillería…) en €. */
  extrasPerUnit: number;
  extrasLabel: string;
  /** Si se suma el coste de packaging (fijo + por unidad). */
  includePackaging: boolean;
  /** Margen específico de esta línea. Si es null se usa el de ajustes. */
  margin: number | null;
};

export type ItemCost = {
  // Coste de impresión de una unidad
  material: number;
  electricity: number;
  amortization: number;
  failures: number;
  wear: number;
  printCostPerUnit: number;
  // Totales de la línea
  printCostTotal: number;
  designHours: number;
  assemblyHours: number;
  labor: number;
  extras: number;
  packaging: number;
  totalCost: number;
  unitCost: number;
  margin: number;
  unitPrice: number;
  totalPrice: number;
  profit: number;
};

export function amortizationPerHour(s: CostSettings): number {
  const hoursPerYear = s.amortizationYears * s.activeDaysPerYear * s.hoursPerDay;
  return hoursPerYear > 0 ? s.printerCost / hoursPerYear : 0;
}

export function electricityPerHour(s: CostSettings): number {
  return s.electricityPricePerKwh * s.printerPowerKw;
}

/** Redondeo comercial a céntimos. */
export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/**
 * Calcula el coste y el precio de una línea de presupuesto.
 *
 * Fórmula de coste por pieza (Costes Rubi!D8):
 *   base     = material + electricidad + amortización
 *   fallos   = base × tasa de fallos
 *   desgaste = (electricidad + amortización) × desgaste
 *   pieza    = base + fallos + desgaste
 *
 * Después se suman mano de obra (diseño + montaje), extras y packaging,
 * y se aplica el margen: precio = coste × (1 + margen).
 */
export function computeItem(item: QuoteItemInput, s: CostSettings): ItemCost {
  const qty = Math.max(0, item.quantity || 0);
  const kg = Math.max(0, item.gramsPerUnit || 0) / 1000;
  const hours = Math.max(0, item.printHoursPerUnit || 0);

  const material = s.materialPricePerKg * kg;
  const electricity = hours * electricityPerHour(s);
  const amortization = hours * amortizationPerHour(s);
  const base = material + electricity + amortization;
  const failures = base * s.failureRate;
  const wear = (electricity + amortization) * s.wearRate;
  const printCostPerUnit = base + failures + wear;

  const printCostTotal = printCostPerUnit * qty;
  const assemblyMinutes = item.assemblyMinutesPerUnit ?? s.assemblyMinutesPerUnit;
  const assemblyHours = (assemblyMinutes / 60) * qty;
  const designHours = Math.max(0, item.designHours || 0);
  const labor = (designHours + assemblyHours) * s.laborRatePerHour;
  const extras = Math.max(0, item.extrasPerUnit || 0) * qty;
  const packaging = item.includePackaging && qty > 0 ? s.packagingFixed + s.packagingPerUnit * qty : 0;

  const totalCost = printCostTotal + labor + extras + packaging;
  const unitCost = qty > 0 ? totalCost / qty : 0;
  const margin = item.margin ?? s.margin;
  // El precio unitario se redondea a céntimos y el total sale de ese precio,
  // igual que en las propuestas a cliente (4,50 € × 250 = 1.125 €).
  const unitPrice = round2(unitCost * (1 + margin));
  const totalPrice = round2(unitPrice * qty);

  return {
    material,
    electricity,
    amortization,
    failures,
    wear,
    printCostPerUnit,
    printCostTotal,
    designHours,
    assemblyHours,
    labor,
    extras,
    packaging,
    totalCost,
    unitCost,
    margin,
    unitPrice,
    totalPrice,
    profit: totalPrice - totalCost,
  };
}

export type QuoteTotals = {
  totalCost: number;
  subtotal: number;
  iva: number;
  total: number;
  profit: number;
  units: number;
};

export function computeTotals(items: QuoteItemInput[], s: CostSettings): QuoteTotals {
  let totalCost = 0;
  let subtotal = 0;
  let units = 0;
  for (const it of items) {
    const c = computeItem(it, s);
    totalCost += c.totalCost;
    subtotal += c.totalPrice;
    units += Math.max(0, it.quantity || 0);
  }
  subtotal = round2(subtotal);
  const iva = round2(subtotal * s.ivaRate);
  return { totalCost, subtotal, iva, total: round2(subtotal + iva), profit: subtotal - totalCost, units };
}

/** Escalado de precios por cantidad, como las columnas 1/5/10/25/50/100 del Excel. */
export function priceLadder(
  item: QuoteItemInput,
  s: CostSettings,
  quantities: number[] = [1, 5, 10, 25, 50, 100, 250],
) {
  return quantities.map((q) => {
    const c = computeItem({ ...item, quantity: q }, s);
    return { quantity: q, unitCost: c.unitCost, unitPrice: c.unitPrice, totalPrice: c.totalPrice };
  });
}

export function newItem(partial: Partial<QuoteItemInput> = {}): QuoteItemInput {
  return {
    id: Math.random().toString(36).slice(2, 10),
    name: "",
    material: "PLA",
    printType: "mono",
    quantity: 1,
    gramsPerUnit: 0,
    printHoursPerUnit: 0,
    designHours: 0,
    assemblyMinutesPerUnit: null,
    extrasPerUnit: 0,
    extrasLabel: "",
    includePackaging: true,
    margin: null,
    ...partial,
  };
}
