"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FileText, Loader2, Paperclip, ScanLine, Trash2, X } from "lucide-react";
import { deleteTransaction, saveTransaction, uploadReceipt } from "@/app/actions/transactions";
import { NumberInput } from "@/components/NumberInput";
import { Button, Card, cx, Field, SectionLabel } from "@/components/ui";
import { eur } from "@/lib/format";
import { CATEGORIES, IVA_RATES, PEOPLE, type Person, type TransactionInput, type TransactionKind } from "@/lib/types";

/** Reduce fotos grandes en el navegador para que suban rápido y quepan en el límite del servidor. */
async function shrinkImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
  if (file.size < 1.2 * 1024 * 1024) return file;
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file;
  const max = 2000;
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
  if (!blob) return file;
  return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
}

export function TransactionForm({
  id,
  initial,
  accounts,
}: {
  id: string | null;
  initial: TransactionInput;
  accounts: string[];
}) {
  const router = useRouter();
  const [tx, setTx] = useState<TransactionInput>(initial);
  const [saving, startSave] = useTransition();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: "ok" | "warn"; text: string } | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const set = <K extends keyof TransactionInput>(k: K, v: TransactionInput[K]) => setTx((t) => ({ ...t, [k]: v }));
  const categories = CATEGORIES.filter((c) => c.kind === tx.kind);
  const base = tx.amount / (1 + tx.ivaRate / 100);

  function setKind(kind: TransactionKind) {
    setTx((t) => ({
      ...t,
      kind,
      category: CATEGORIES.find((c) => c.id === t.category)?.kind === kind ? t.category : kind === "gasto" ? "material" : "ventas",
    }));
  }

  async function handleFile(original: File) {
    setError(null);
    setNotice(null);
    setUploading(true);
    try {
      const file = await shrinkImage(original);
      const fd = new FormData();
      fd.append("file", file);
      const res = await uploadReceipt(fd);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      const d = res.data;
      setTx((t) => ({
        ...t,
        receiptPath: res.receiptPath,
        ...(d
          ? {
              kind: d.kind,
              date: d.date ?? t.date,
              counterparty: d.counterparty || t.counterparty,
              concept: d.concept || t.concept,
              amount: d.total ?? t.amount,
              ivaRate: IVA_RATES.includes(d.ivaRate) ? d.ivaRate : t.ivaRate,
              category: d.category,
              notes: [t.notes, d.documentNumber && `Nº documento: ${d.documentNumber}`, d.notes].filter(Boolean).join("\n"),
            }
          : {}),
      }));
      setNotice(
        d
          ? { tone: "ok", text: "Datos leídos del documento. Revísalos antes de guardar." }
          : { tone: "warn", text: res.warning ?? "Archivo adjuntado." },
      );
    } catch (e) {
      setError((e as Error).message || "No se pudo subir el archivo.");
    } finally {
      setUploading(false);
    }
  }

  function submit() {
    setError(null);
    startSave(async () => {
      const res = await saveTransaction(tx, id);
      if (res.ok) {
        router.push("/movimientos");
        router.refresh();
      } else setError(res.error);
    });
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="grid gap-6">
        <div className="grid grid-cols-2 gap-2 rounded-2xl border border-line bg-surface p-1.5 sm:w-96">
          {(["gasto", "ingreso"] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKind(k)}
              className={cx(
                "rounded-xl py-2.5 font-bold capitalize transition-colors",
                tx.kind === k ? (k === "gasto" ? "bg-ink text-white" : "bg-brand text-ink") : "text-muted hover:text-ink",
              )}
            >
              {k}
            </button>
          ))}
        </div>

        {/* Ticket / factura */}
        {tx.receiptPath ? (
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-cream p-4">
            <a
              href={`/api/recibos/${tx.receiptPath}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-3 font-semibold hover:underline"
            >
              <FileText className="text-brand-strong" /> Ver ticket o factura adjunta
            </a>
            <button
              type="button"
              onClick={() => set("receiptPath", null)}
              className="rounded-lg p-2 text-muted hover:bg-white hover:text-neg"
              title="Quitar adjunto"
            >
              <X size={18} />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const f = e.dataTransfer.files?.[0];
              if (f) void handleFile(f);
            }}
            disabled={uploading}
            className={cx(
              "flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed px-6 py-8 text-center transition-colors",
              dragOver ? "border-brand bg-brand-soft" : "border-line bg-surface hover:border-brand",
            )}
          >
            {uploading ? (
              <>
                <Loader2 className="animate-spin text-brand-strong" size={30} />
                <span className="font-bold">Leyendo el documento…</span>
                <span className="text-sm text-muted">Tarda unos segundos</span>
              </>
            ) : (
              <>
                <ScanLine className="text-brand-strong" size={32} strokeWidth={1.7} />
                <span className="font-bold">Sube una foto del ticket o la factura en PDF</span>
                <span className="text-sm text-muted">Rellenamos los campos por ti. También puedes escribirlos a mano.</span>
              </>
            )}
          </button>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="image/*,application/pdf"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleFile(f);
            e.target.value = "";
          }}
        />
        {notice && (
          <p
            className={cx(
              "rounded-xl px-4 py-3 text-sm font-semibold",
              notice.tone === "ok" ? "bg-[#e3f3e9] text-pos" : "bg-cream text-ink-soft",
            )}
          >
            {notice.text}
          </p>
        )}

        <Card>
          <SectionLabel className="mb-5">Datos del {tx.kind}</SectionLabel>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Concepto" className="sm:col-span-2">
              <input
                className="input"
                value={tx.concept}
                onChange={(e) => set("concept", e.target.value)}
                placeholder={tx.kind === "gasto" ? "Bobinas PLA negro y beige" : "Pedido posavasos Restaurante Bestial"}
              />
            </Field>
            <Field label={tx.kind === "gasto" ? "Proveedor" : "Cliente"}>
              <input
                className="input"
                value={tx.counterparty}
                onChange={(e) => set("counterparty", e.target.value)}
                placeholder={tx.kind === "gasto" ? "Amazon" : "Restaurante Bestial"}
              />
            </Field>
            <Field label="Fecha">
              <input type="date" className="input" value={tx.date} onChange={(e) => set("date", e.target.value)} />
            </Field>
            <Field label="Categoría">
              <select className="input" value={tx.category} onChange={(e) => set("category", e.target.value)}>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </Field>
            <div className="grid grid-cols-[1fr_110px] gap-3">
              <Field label="Importe total (IVA incluido)">
                <NumberInput value={tx.amount || null} onChange={(n) => set("amount", n ?? 0)} suffix="€" />
              </Field>
              <Field label="IVA">
                <select className="input" value={tx.ivaRate} onChange={(e) => set("ivaRate", Number(e.target.value))}>
                  {IVA_RATES.map((r) => (
                    <option key={r} value={r}>
                      {r} %
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          </div>
        </Card>

        <Card>
          <SectionLabel className="mb-5">Quién y desde dónde</SectionLabel>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <span className="mb-1.5 block text-sm font-semibold">
                {tx.kind === "gasto" ? "Lo ha pagado" : "Lo ha cobrado"}
              </span>
              <div className="grid grid-cols-2 gap-2">
                {PEOPLE.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => set("person", p as Person)}
                    className={cx(
                      "rounded-xl border px-4 py-2.5 font-bold transition-colors",
                      tx.person === p ? "border-ink bg-ink text-white" : "border-line bg-surface hover:border-ink/30",
                    )}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
            <Field label="Cuenta" hint="Texto libre: Revolut Hugo, Imagin Manu, efectivo…">
              <input
                className="input"
                list="accounts"
                value={tx.account}
                onChange={(e) => set("account", e.target.value)}
                placeholder={`Revolut ${tx.person}`}
              />
              <datalist id="accounts">
                {accounts.map((a) => (
                  <option key={a} value={a} />
                ))}
              </datalist>
            </Field>
            <Field label="Notas" className="sm:col-span-2">
              <textarea className="input min-h-20" value={tx.notes} onChange={(e) => set("notes", e.target.value)} />
            </Field>
          </div>
        </Card>
      </div>

      <aside className="xl:sticky xl:top-6 xl:self-start">
        <Card tone={tx.kind === "gasto" ? "dark" : "band"} className="grid gap-3">
          <p className="text-sm font-bold uppercase tracking-wide">{tx.kind === "gasto" ? "Sale" : "Entra"}</p>
          <p className="num text-4xl font-extrabold tracking-tight">{eur(tx.amount)}</p>
          <div className={cx("grid gap-1 text-sm", tx.kind === "gasto" ? "text-white/70" : "text-ink-soft")}>
            <div className="flex justify-between">
              <span>Base imponible</span>
              <span className="num">{eur(base)}</span>
            </div>
            <div className="flex justify-between">
              <span>IVA ({tx.ivaRate} %)</span>
              <span className="num">{eur(tx.amount - base)}</span>
            </div>
            <div className="flex justify-between">
              <span>{tx.person}</span>
              <span>{tx.account || "—"}</span>
            </div>
          </div>
        </Card>
        {error && <p className="mt-4 rounded-xl bg-[#fbe6e2] px-4 py-3 text-sm font-semibold text-neg">{error}</p>}
        <div className="mt-4 grid gap-2">
          <Button onClick={submit} disabled={saving || uploading} className="py-3 text-base">
            {saving ? "Guardando…" : id ? "Guardar cambios" : `Guardar ${tx.kind}`}
          </Button>
          {!tx.receiptPath && (
            <Button variant="ghost" type="button" onClick={() => fileRef.current?.click()} disabled={uploading}>
              <Paperclip size={16} /> Adjuntar ticket
            </Button>
          )}
          {id && (
            <Button
              variant="danger"
              type="button"
              disabled={saving}
              onClick={() => {
                if (!confirm("¿Eliminar este movimiento? No se puede deshacer.")) return;
                startSave(async () => {
                  await deleteTransaction(id);
                  router.push("/movimientos");
                  router.refresh();
                });
              }}
            >
              <Trash2 size={16} /> Eliminar
            </Button>
          )}
        </div>
      </aside>
    </div>
  );
}
