"use client";

import { useState, useTransition } from "react";
import { PackageCheck } from "lucide-react";
import { setJobStatus } from "@/app/actions/production";

/** Marca un trabajo como entregado con la fecha elegida (por defecto, hoy). */
export function DeliverButton({ id, today }: { id: string; today: string }) {
  const [pending, start] = useTransition();
  const [date, setDate] = useState(today);
  return (
    <div className="flex items-center gap-2">
      <input
        type="date"
        className="input w-auto py-1.5 text-sm"
        value={date}
        max={today}
        onChange={(e) => setDate(e.target.value)}
        aria-label="Fecha de entrega real"
      />
      <button
        type="button"
        disabled={pending || !date}
        onClick={() => start(() => setJobStatus(id, "entregado", date))}
        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-ink px-3.5 py-2 text-xs font-bold text-white hover:bg-ink-soft disabled:opacity-50"
      >
        <PackageCheck size={14} /> Entregado
      </button>
    </div>
  );
}
