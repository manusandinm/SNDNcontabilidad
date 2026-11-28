"use client";

import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";
import { eur, MONTHS } from "@/lib/format";


const GRID = "#efe9df";
const AXIS = "#8a837b";

const compact = (v: number) => {
  const a = Math.abs(v);
  if (a >= 10000) return `${Math.round(v / 1000)}K €`;
  return `${Math.round(v).toLocaleString("es-ES")} €`;
};

type Key = { key: string; label: string; color: string; kind: "bar" | "line" };

export function Legend({ items }: { items: { label: string; color: string; kind: "bar" | "line" }[] }) {
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-soft">
      {items.map((i) => (
        <span key={i.label} className="inline-flex items-center gap-2">
          {i.kind === "bar" ? (
            <span className="size-3 rounded-[3px]" style={{ background: i.color }} />
          ) : (
            <span className="relative inline-block h-0.5 w-4" style={{ background: i.color }}>
              <span className="absolute -top-[3px] left-1/2 size-2 -translate-x-1/2 rounded-full" style={{ background: i.color }} />
            </span>
          )}
          {i.label}
        </span>
      ))}
    </div>
  );
}

function ChartTooltip({ active, payload, label, keys }: TooltipContentProps<number, string> & { keys: Key[] }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload as Record<string, number>;
  return (
    <div className="rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm shadow-lg">
      <p className="mb-1 font-bold">{label}</p>
      {keys.map((k) => (
        <div key={k.key} className="flex items-center justify-between gap-6">
          <span className="inline-flex items-center gap-2 text-muted">
            <span className="size-2.5 rounded-full" style={{ background: k.color }} />
            {k.label}
          </span>
          <span className="num font-semibold text-ink">{eur(row[k.key] ?? 0)}</span>
        </div>
      ))}
    </div>
  );
}

/** Barras mensuales de dos series + una línea (misma escala en €, un solo eje). */
export function MonthlyChart({
  data,
  keys,
  height = 300,
  upToMonth = 11,
}: {
  data: Record<string, number>[];
  keys: Key[];
  height?: number;
  /** Último mes con datos (0-11). La línea se corta después para no pintar meses futuros como 0. */
  upToMonth?: number;
}) {
  const lineKeys = keys.filter((k) => k.kind === "line").map((k) => k.key);
  const rows = data.map((d, i) => {
    const row: Record<string, number | string | null> = { ...d, name: MONTHS[i] };
    if (i > upToMonth) for (const k of lineKeys) row[k] = null;
    return row;
  });
  return (
    <div className="grid gap-3">
      <Legend items={keys} />
      <div style={{ height }} className="w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={rows} margin={{ top: 10, right: 8, bottom: 0, left: 4 }} barGap={2} barCategoryGap="22%">
            <CartesianGrid vertical={false} stroke={GRID} strokeWidth={1} />
            <XAxis dataKey="name" tickLine={false} axisLine={{ stroke: GRID }} tick={{ fill: AXIS, fontSize: 12 }} />
            <YAxis
              tickLine={false}
              axisLine={false}
              tick={{ fill: AXIS, fontSize: 12 }}
              tickFormatter={compact}
              width={64}
            />
            <ReferenceLine y={0} stroke="#d8d0c4" />
            <Tooltip
              cursor={{ fill: "rgba(20,20,20,0.04)" }}
              content={(props) => <ChartTooltip {...(props as TooltipContentProps<number, string>)} keys={keys} />}
            />
            {keys
              .filter((k) => k.kind === "bar")
              .map((k) => (
                <Bar key={k.key} dataKey={k.key} name={k.label} fill={k.color} maxBarSize={24} radius={[4, 4, 0, 0]} />
              ))}
            {keys
              .filter((k) => k.kind === "line")
              .map((k) => (
                <Line
                  key={k.key}
                  dataKey={k.key}
                  name={k.label}
                  type="linear"
                  stroke={k.color}
                  strokeWidth={2}
                  dot={{ r: 4, fill: k.color, stroke: "#fff", strokeWidth: 2 }}
                  activeDot={{ r: 6, fill: k.color, stroke: "#fff", strokeWidth: 2 }}
                />
              ))}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
