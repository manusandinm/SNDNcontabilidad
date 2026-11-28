"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Copy, Layers, Plus, RefreshCw, Trash2 } from "lucide-react";
import { saveQuote } from "@/app/actions/quotes";
import { NumberInput } from "@/components/NumberInput";
import { Button, Card, cx, Field, SectionLabel } from "@/components/ui";
import {
  computeItem,
  computeTotals,
  MATERIALS,
  newItem,
  priceLadder,
  PRINT_TYPES,
  type CostSettings,
  type QuoteItemInput,
} from "@/lib/costing";
import { addDays, eur, hoursLabel, num, pct } from "@/lib/format";
import { QUOTE_STATUSES, type Quote, type QuoteStatus } from "@/lib/types";

type Header = {
  clientName: string;
  clientContact: string;
  title: string;
  date: string;
  validUntil: string;
  status: QuoteStatus;
  notes: string;
};

export function QuoteEditor({
  quote,
  currentSettings,
  today,
}: {
  quote: Quote | null;
  currentSettings: CostSettings;
  today: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [header, setHeader] = useState<Header>(
    quote
      ? {
          clientName: quote.clientName,
          clientContact: quote.clientContact,
          title: quote.title,
          date: quote.date,
          validUntil: quote.validUntil,
          status: quote.status,
          notes: quote.notes,
        }
      : {
          clientName: "",
          clientContact: "",
          title: "",
          date: today,
          validUntil: addDays(today, 30),
          status: "borrador",
          notes: "",
        },
  );
  const [settings, setSettings] = useState<CostSettings>(quote?.settings ?? currentSettings);
  const [items, setItems] = useState<QuoteItemInput[]>(quote?.items ?? [newItem({ quantity: 1 })]);
  const [selected, setSelected] = useState(0);

  const settingsOutdated = JSON.stringify(settings) !== JSON.stringify(currentSettings);
  const totals = useMemo(() => computeTotals(items, settings), [items, settings]);
  const selectedItem = items[Math.min(selected, items.length - 1)];

  const set = <K extends keyof Header>(k: K, v: Header[K]) => setHeader((h) => ({ ...h, [k]: v }));
  const updateItem = (i: number, patch: Partial<QuoteItemInput>) =>
    setItems((list) => list.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));

  function submit() {
    setError(null);
    startTransition(async () => {
      const res = await saveQuote({ ...header, items, settings }, quote?.id ?? null);
      if (res.ok) router.push(`/presupuestos/${res.id}`);
      else setError(res.error);
    });
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="grid gap-6">
        <Card>
          <SectionLabel className="mb-5">Cliente</SectionLabel>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Cliente">
              <input
                className="input"
                value={header.clientName}
                onChange={(e) => set("clientName", e.target.value)}
                placeholder="Restaurante Bestial"
              />
            </Field>
            <Field label="Contacto" hint="Email, teléfono o persona de contacto">
              <input
                className="input"
                value={header.clientContact}
                onChange={(e) => set("clientContact", e.target.value)}
                placeholder="hola@cliente.com"
              />
            </Field>
            <Field label="Título de la propuesta" className="sm:col-span-2">
              <input
                className="input"
                value={header.title}
                onChange={(e) => set("title", e.target.value)}
                placeholder="Posavasos decorativo con acabado bicolor"
              />
            </Field>
            <Field label="Fecha">
              <input type="date" className="input" value={header.date} onChange={(e) => set("date", e.target.value)} />
            </Field>
            <Field label="Válido hasta">
              <input
                type="date"
                className="input"
                value={header.validUntil}
                onChange={(e) => set("validUntil", e.target.value)}
              />
            </Field>
            <Field label="Estado">
              <select
                className="input"
                value={header.status}
                onChange={(e) => set("status", e.target.value as QuoteStatus)}
              >
                {QUOTE_STATUSES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </Card>

        {settingsOutdated && (
          <div className="flex flex-col gap-3 rounded-2xl bg-cream p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
            <p>
              Este presupuesto usa los ajustes de costes que había cuando se creó. Los ajustes actuales son distintos.
            </p>
            <Button variant="ghost" type="button" onClick={() => setSettings(currentSettings)}>
              <RefreshCw size={16} /> Usar ajustes actuales
            </Button>
          </div>
        )}

        {items.map((item, i) => (
          <ItemCard
            key={item.id}
            index={i}
            item={item}
            settings={settings}
            active={i === selected}
            onFocus={() => setSelected(i)}
            onChange={(patch) => updateItem(i, patch)}
            onDuplicate={() => setItems((l) => [...l.slice(0, i + 1), { ...item, id: newItem().id }, ...l.slice(i + 1)])}
            onRemove={
              items.length > 1
                ? () => {
                    setItems((l) => l.filter((_, idx) => idx !== i));
                    setSelected(0);
                  }
                : undefined
            }
          />
        ))}

        <button
          type="button"
          onClick={() => {
            setItems((l) => [...l, newItem()]);
            setSelected(items.length);
          }}
          className="flex items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line py-5 font-bold text-muted transition-colors hover:border-brand hover:text-ink"
        >
          <Plus size={18} /> Añadir otra pieza
        </button>

        <Card>
          <Field label="Notas para el cliente" hint="Aparecen en la propuesta: plazos, condiciones, acabados…">
            <textarea
              className="input min-h-24"
              value={header.notes}
              onChange={(e) => set("notes", e.target.value)}
              placeholder="Plazo de entrega: 10 días laborables desde la aceptación."
            />
          </Field>
        </Card>
      </div>

      <aside className="xl:sticky xl:top-6 xl:self-start">
        <div className="grid gap-4">
          <Card tone="band" className="grid gap-4">
            <p className="text-sm font-bold uppercase tracking-wide">Precio para el cliente</p>
            <div>
              <p className="num text-4xl font-extrabold tracking-tight">{eur(totals.subtotal)}</p>
              <p className="text-sm">+ IVA ({pct(settings.ivaRate)}) = {eur(totals.total)}</p>
            </div>
            {items.length === 1 && items[0].quantity > 0 && (
              <div className="flex items-center gap-3 rounded-xl bg-white/70 px-4 py-3">
                <span className="rounded-lg bg-white px-3 py-1 font-extrabold">{num(items[0].quantity)} uds</span>
                <span className="num text-xl font-extrabold">{eur(computeItem(items[0], settings).unitPrice)}</span>
                <span className="text-sm">/ unidad</span>
              </div>
            )}
          </Card>

          <Card className="grid gap-2 text-sm">
            <Row label="Coste total" value={eur(totals.totalCost)} />
            <Row
              label="Beneficio"
              value={eur(totals.profit)}
              strong
              className={totals.profit >= 0 ? "text-pos" : "text-neg"}
            />
            <Row label="Margen sobre precio" value={totals.subtotal ? pct(totals.profit / totals.subtotal) : "—"} />
            <Row label="Unidades" value={num(totals.units)} />
          </Card>

          {selectedItem && (
            <Card className="text-sm">
              <div className="mb-3 flex items-center gap-2 font-bold">
                <Layers size={16} className="text-brand-strong" />
                Precio según cantidad
                <span className="truncate font-normal text-muted">· {selectedItem.name || `Pieza ${selected + 1}`}</span>
              </div>
              <table className="num w-full">
                <thead>
                  <tr className="text-left text-xs text-muted">
                    <th className="pb-1 font-semibold">Uds</th>
                    <th className="pb-1 text-right font-semibold">Coste/ud</th>
                    <th className="pb-1 text-right font-semibold">Precio/ud</th>
                  </tr>
                </thead>
                <tbody>
                  {priceLadder(selectedItem, settings).map((r) => (
                    <tr
                      key={r.quantity}
                      className={cx(
                        "border-t border-line",
                        r.quantity === selectedItem.quantity && "bg-brand-soft font-bold",
                      )}
                    >
                      <td className="py-1.5">{r.quantity}</td>
                      <td className="py-1.5 text-right text-muted">{eur(r.unitCost)}</td>
                      <td className="py-1.5 text-right">{eur(r.unitPrice)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}

          {error && <p className="rounded-xl bg-[#fbe6e2] px-4 py-3 text-sm font-semibold text-neg">{error}</p>}
          <Button onClick={submit} disabled={pending} className="py-3 text-base">
            {pending ? "Guardando…" : quote ? "Guardar cambios" : "Guardar presupuesto"}
          </Button>
        </div>
      </aside>
    </div>
  );
}

function Row({ label, value, strong, className }: { label: string; value: string; strong?: boolean; className?: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-muted">{label}</span>
      <span className={cx("num", strong ? "font-extrabold" : "font-semibold", className)}>{value}</span>
    </div>
  );
}

function ItemCard({
  index,
  item,
  settings,
  active,
  onFocus,
  onChange,
  onDuplicate,
  onRemove,
}: {
  index: number;
  item: QuoteItemInput;
  settings: CostSettings;
  active: boolean;
  onFocus: () => void;
  onChange: (patch: Partial<QuoteItemInput>) => void;
  onDuplicate: () => void;
  onRemove?: () => void;
}) {
  const c = computeItem(item, settings);
  const hours = Math.floor(item.printHoursPerUnit);
  const minutes = Math.round((item.printHoursPerUnit - hours) * 60);

  return (
    <div onFocusCapture={onFocus} onClick={onFocus}>
      <Card className={cx("transition-shadow", active && "ring-2 ring-brand")}>
        <div className="mb-5 flex items-center justify-between gap-3">
          <SectionLabel className="flex-1">Pieza {index + 1}</SectionLabel>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={onDuplicate}
              className="rounded-lg p-2 text-muted hover:bg-cream hover:text-ink"
              title="Duplicar pieza"
            >
              <Copy size={16} />
            </button>
            {onRemove && (
              <button
                type="button"
                onClick={onRemove}
                className="rounded-lg p-2 text-muted hover:bg-[#fbe6e2] hover:text-neg"
                title="Quitar pieza"
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-6">
          <Field label="Nombre de la pieza" className="sm:col-span-4">
            <input
              className="input"
              value={item.name}
              onChange={(e) => onChange({ name: e.target.value })}
              placeholder="Posavasos ciervo bicolor"
            />
          </Field>
          <Field label="Cantidad" className="sm:col-span-2">
            <NumberInput value={item.quantity} onChange={(n) => onChange({ quantity: Math.round(n ?? 0) })} suffix="uds" />
          </Field>

          <Field label="Material" className="sm:col-span-3">
            <select className="input" value={item.material} onChange={(e) => onChange({ material: e.target.value })}>
              {MATERIALS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Tipo de impresión" className="sm:col-span-3">
            <select className="input" value={item.printType} onChange={(e) => onChange({ printType: e.target.value })}>
              {PRINT_TYPES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Material por unidad" hint={`A ${eur(settings.materialPricePerKg)}/kg`} className="sm:col-span-2">
            <NumberInput value={item.gramsPerUnit} onChange={(n) => onChange({ gramsPerUnit: n ?? 0 })} suffix="g" />
          </Field>
          <Field label="Tiempo de impresión por unidad" className="sm:col-span-4">
            <div className="grid grid-cols-2 gap-2">
              <NumberInput
                value={hours}
                onChange={(h) => onChange({ printHoursPerUnit: Math.floor(h ?? 0) + minutes / 60 })}
                suffix="h"
              />
              <NumberInput
                value={minutes}
                onChange={(m) => onChange({ printHoursPerUnit: hours + Math.min(59, m ?? 0) / 60 })}
                suffix="min"
              />
            </div>
          </Field>

          <Field label="Diseño (total)" hint={`${eur(settings.laborRatePerHour)}/h`} className="sm:col-span-2">
            <NumberInput value={item.designHours} onChange={(n) => onChange({ designHours: n ?? 0 })} suffix="h" />
          </Field>
          <Field label="Montaje y caja por unidad" hint="Vacío = valor de ajustes" className="sm:col-span-2">
            <NumberInput
              value={item.assemblyMinutesPerUnit}
              onChange={(n) => onChange({ assemblyMinutesPerUnit: n })}
              placeholder={String(settings.assemblyMinutesPerUnit).replace(".", ",")}
              suffix="min"
            />
          </Field>
          <Field label="Margen" hint="Vacío = valor de ajustes" className="sm:col-span-2">
            <NumberInput
              value={item.margin === null ? null : item.margin * 100}
              onChange={(n) => onChange({ margin: n === null ? null : n / 100 })}
              placeholder={String(settings.margin * 100)}
              suffix="%"
            />
          </Field>

          <Field label="Extras por unidad" hint="NFC, imanes, tornillería…" className="sm:col-span-2">
            <NumberInput value={item.extrasPerUnit} onChange={(n) => onChange({ extrasPerUnit: n ?? 0 })} suffix="€" />
          </Field>
          <Field label="Descripción de extras" className="sm:col-span-3">
            <input
              className="input"
              value={item.extrasLabel}
              onChange={(e) => onChange({ extrasLabel: e.target.value })}
              placeholder="Etiqueta NFC"
            />
          </Field>
          <label className="flex items-center gap-2 self-end pb-3 text-sm font-semibold sm:col-span-1">
            <input
              type="checkbox"
              className="size-4 accent-[#141414]"
              checked={item.includePackaging}
              onChange={(e) => onChange({ includePackaging: e.target.checked })}
            />
            Packaging
          </label>
        </div>

        <div className="mt-5 grid gap-x-6 gap-y-1.5 rounded-xl bg-cream p-4 text-sm sm:grid-cols-2">
          <Row label="Impresión por unidad" value={eur(c.printCostPerUnit)} />
          <Row label={`Mano de obra (${hoursLabel(c.designHours + c.assemblyHours)})`} value={eur(c.labor)} />
          <Row label="Extras" value={eur(c.extras)} />
          <Row label="Packaging" value={eur(c.packaging)} />
          <Row label="Coste por unidad" value={eur(c.unitCost)} strong />
          <Row label="Precio por unidad" value={eur(c.unitPrice)} strong />
          <details className="sm:col-span-2">
            <summary className="mt-1 cursor-pointer text-xs font-semibold text-muted">Desglose de impresión por unidad</summary>
            <div className="mt-2 grid gap-x-6 gap-y-1 text-xs sm:grid-cols-2">
              <Row label="Plástico" value={eur(c.material)} />
              <Row label="Electricidad" value={eur(c.electricity)} />
              <Row label="Amortización impresora" value={eur(c.amortization)} />
              <Row label={`Fallos (${pct(settings.failureRate)})`} value={eur(c.failures)} />
              <Row label={`Desgaste (${pct(settings.wearRate)})`} value={eur(c.wear)} />
            </div>
          </details>
        </div>
      </Card>
    </div>
  );
}
