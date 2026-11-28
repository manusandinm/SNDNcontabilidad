"use client";

import { Button } from "@/components/ui";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-xl rounded-2xl border border-line bg-surface p-8 text-center">
      <p className="text-2xl font-extrabold">Algo ha fallado</p>
      <p className="mt-2 text-muted">
        No se han podido cargar los datos. Si acabas de desplegar, revisa las variables de entorno de Supabase en Vercel.
      </p>
      {error.digest && <p className="mt-2 font-mono text-xs text-muted">Ref: {error.digest}</p>}
      <Button className="mt-6" onClick={reset}>
        Reintentar
      </Button>
    </div>
  );
}
