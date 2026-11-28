"use client";

import { useTransition } from "react";
import { Copy, Pencil, Printer, ReceiptEuro, Trash2 } from "lucide-react";
import { deleteQuote, duplicateQuote, setQuoteStatus } from "@/app/actions/quotes";
import { Button, ButtonLink } from "@/components/ui";
import { QUOTE_STATUSES, type QuoteStatus } from "@/lib/types";

export function QuoteActions({ id, status }: { id: string; status: QuoteStatus }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        className="input w-auto py-2 font-semibold"
        value={status}
        disabled={pending}
        onChange={(e) => start(() => setQuoteStatus(id, e.target.value as QuoteStatus))}
        aria-label="Estado del presupuesto"
      >
        {QUOTE_STATUSES.map((s) => (
          <option key={s.id} value={s.id}>
            {s.label}
          </option>
        ))}
      </select>
      <Button variant="primary" onClick={() => window.print()}>
        <Printer size={16} /> Imprimir / PDF
      </Button>
      <ButtonLink variant="ghost" href={`/presupuestos/${id}/editar`}>
        <Pencil size={16} /> Editar
      </ButtonLink>
      <Button variant="ghost" disabled={pending} onClick={() => start(() => duplicateQuote(id))}>
        <Copy size={16} /> Duplicar
      </Button>
      <ButtonLink variant="ghost" href={`/movimientos/nuevo?presupuesto=${id}`}>
        <ReceiptEuro size={16} /> Registrar cobro
      </ButtonLink>
      <Button
        variant="danger"
        disabled={pending}
        onClick={() => {
          if (confirm("¿Eliminar este presupuesto? No se puede deshacer.")) start(() => deleteQuote(id));
        }}
      >
        <Trash2 size={16} />
      </Button>
    </div>
  );
}
