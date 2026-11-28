"use client";

import { useActionState, useState } from "react";
import { login, type LoginState } from "@/app/actions/auth";
import { Button, cx, Field } from "@/components/ui";
import { PEOPLE } from "@/lib/types";

export function LoginForm({ next, configured }: { next: string; configured: boolean }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  const [user, setUser] = useState<string>(PEOPLE[0]);

  if (!configured) {
    return (
      <div className="rounded-2xl bg-cream p-5 text-sm">
        <p className="font-bold">Falta la contraseña de acceso</p>
        <p className="mt-1 text-muted">
          Añade la variable <code className="font-mono">APP_PASSWORD</code> en Vercel (Settings → Environment Variables) y
          vuelve a desplegar.
        </p>
      </div>
    );
  }

  return (
    <form action={action} className="grid gap-5">
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="user" value={user} />
      <div>
        <span className="mb-1.5 block text-sm font-semibold">¿Quién eres?</span>
        <div className="grid grid-cols-2 gap-2">
          {PEOPLE.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setUser(p)}
              className={cx(
                "rounded-xl border px-4 py-3 text-left font-bold transition-colors",
                user === p ? "border-ink bg-ink text-white" : "border-line bg-surface hover:border-ink/30",
              )}
            >
              {p}
            </button>
          ))}
        </div>
      </div>
      <Field label="Contraseña">
        <input name="password" type="password" required autoComplete="current-password" className="input" />
      </Field>
      {state.error && <p className="text-sm font-semibold text-neg">{state.error}</p>}
      <Button type="submit" disabled={pending} className="py-3 text-base">
        {pending ? "Entrando…" : "Entrar"}
      </Button>
    </form>
  );
}
