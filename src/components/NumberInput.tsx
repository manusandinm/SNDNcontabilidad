"use client";

import { useState } from "react";
import { cx } from "./ui";

/** Convierte "4,5" o "4.5" en 4.5. Devuelve null si está vacío o no es un número. */
export function parseDecimal(s: string): number | null {
  const t = s.trim().replace(/\s/g, "").replace(",", ".");
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

function show(n: number | null): string {
  if (n === null || !Number.isFinite(n)) return "";
  return String(Math.round(n * 10000) / 10000).replace(".", ",");
}

/**
 * Campo numérico que acepta coma decimal.
 * Guarda el texto mientras se escribe y avisa con el número ya interpretado.
 */
export function NumberInput({
  value,
  onChange,
  placeholder,
  suffix,
  className,
  name,
  min = 0,
}: {
  value: number | null;
  onChange: (n: number | null) => void;
  placeholder?: string;
  suffix?: string;
  className?: string;
  name?: string;
  min?: number;
}) {
  const [text, setText] = useState(show(value));
  const [lastValue, setLastValue] = useState(value);

  // Si el valor cambia desde fuera (p. ej. al rellenar con un ticket), refleja el cambio.
  if (value !== lastValue) {
    setLastValue(value);
    if (parseDecimal(text) !== value) setText(show(value));
  }

  const invalid = text.trim() !== "" && (parseDecimal(text) === null || (parseDecimal(text) ?? 0) < min);

  return (
    <div className="relative">
      <input
        name={name}
        inputMode="decimal"
        autoComplete="off"
        className={cx("input num", suffix && "pr-12", invalid && "border-neg", className)}
        value={text}
        placeholder={placeholder}
        onChange={(e) => {
          setText(e.target.value);
          const n = parseDecimal(e.target.value);
          const next = n !== null && n >= min ? n : null;
          setLastValue(next);
          onChange(next);
        }}
      />
      {suffix && (
        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted">
          {suffix}
        </span>
      )}
    </div>
  );
}
