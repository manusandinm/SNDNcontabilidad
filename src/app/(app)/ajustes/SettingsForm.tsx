"use client";

import { useState, useTransition } from "react";
import { Check } from "lucide-react";
import { saveSettings } from "@/app/actions/settings";
import { NumberInput } from "@/components/NumberInput";
import { Button, Card, Field, SectionLabel } from "@/components/ui";
import { amortizationPerHour, DEFAULT_SETTINGS, electricityPerHour, type CostSettings } from "@/lib/costing";
import { eur } from "@/lib/format";

type Key = keyof CostSettings;
type FieldDef = { key: Key; label: string; suffix: string; hint?: string; percent?: boolean };

const GROUPS: { title: string; fields: FieldDef[] }[] = [
  {
    title: "Material y mano de obra",
    fields: [
      { key: "materialPricePerKg", label: "Precio del filamento", suffix: "€/kg", hint: "Se usa para todos los materiales" },
      { key: "laborRatePerHour", label: "Coste hora de trabajo", suffix: "€/h", hint: "Diseño, montaje y empaquetado" },
      { key: "assemblyMinutesPerUnit", label: "Montaje y caja por unidad", suffix: "min", hint: "Valor por defecto en cada pieza" },
      { key: "margin", label: "Margen sobre coste", suffix: "%", hint: "100 % = se cobra el doble del coste", percent: true },
      { key: "ivaRate", label: "IVA de los presupuestos", suffix: "%", percent: true },
    ],
  },
  {
    title: "Packaging",
    fields: [
      { key: "packagingFixed", label: "Fijo por pedido", suffix: "€" },
      { key: "packagingPerUnit", label: "Por unidad", suffix: "€" },
    ],
  },
  {
    title: "Impresora y electricidad",
    fields: [
      { key: "electricityPricePerKwh", label: "Precio de la luz", suffix: "€/kWh" },
      { key: "printerPowerKw", label: "Consumo medio", suffix: "kW" },
      { key: "printerCost", label: "Precio de la impresora", suffix: "€" },
      { key: "amortizationYears", label: "Años de amortización", suffix: "años" },
      { key: "activeDaysPerYear", label: "Días activa al año", suffix: "días" },
      { key: "hoursPerDay", label: "Horas de impresión al día", suffix: "h" },
      { key: "failureRate", label: "Tasa de fallos", suffix: "%", percent: true },
      { key: "wearRate", label: "Desgaste de componentes", suffix: "%", percent: true },
    ],
  },
];

export function SettingsForm({ initial }: { initial: CostSettings }) {
  const [values, setValues] = useState<CostSettings>(initial);
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const setValue = (k: Key, v: number | null) => setValues((s) => ({ ...s, [k]: v ?? 0 }));

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
      <div className="grid gap-6">
        {GROUPS.map((g) => (
          <Card key={g.title}>
            <SectionLabel className="mb-5">{g.title}</SectionLabel>
            <div className="grid gap-4 sm:grid-cols-2">
              {g.fields.map((f) => (
                <Field key={f.key} label={f.label} hint={f.hint}>
                  <NumberInput
                    value={f.percent ? values[f.key] * 100 : values[f.key]}
                    onChange={(n) => setValue(f.key, n === null ? null : f.percent ? n / 100 : n)}
                    suffix={f.suffix}
                  />
                </Field>
              ))}
            </div>
          </Card>
        ))}
      </div>
      <aside className="xl:sticky xl:top-6 xl:self-start">
        <Card tone="cream" className="grid gap-3 text-sm">
          <p className="font-bold">Costes por hora de impresión</p>
          <div className="flex justify-between">
            <span className="text-muted">Electricidad</span>
            <span className="num font-semibold">{eur(electricityPerHour(values))}/h</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted">Amortización impresora</span>
            <span className="num font-semibold">{eur(amortizationPerHour(values))}/h</span>
          </div>
          <p className="text-xs text-muted">
            Los cambios se aplican a los presupuestos nuevos. Los ya creados guardan sus propios ajustes y se pueden
            actualizar desde su pantalla de edición.
          </p>
          {message && (
            <p className={message.ok ? "font-semibold text-pos" : "font-semibold text-neg"}>{message.text}</p>
          )}
          <Button
            disabled={pending}
            onClick={() =>
              start(async () => {
                const res = await saveSettings(values);
                setMessage(res.ok ? { ok: true, text: "Ajustes guardados" } : { ok: false, text: res.error ?? "Error" });
              })
            }
          >
            <Check size={16} /> {pending ? "Guardando…" : "Guardar ajustes"}
          </Button>
          <Button variant="ghost" type="button" onClick={() => setValues(DEFAULT_SETTINGS)}>
            Restaurar valores por defecto
          </Button>
        </Card>
      </aside>
    </div>
  );
}
