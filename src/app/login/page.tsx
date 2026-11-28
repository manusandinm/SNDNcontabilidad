import { Suspense } from "react";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "Acceso" };

async function Form({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : "/";
  return <LoginForm next={next} configured={Boolean(process.env.APP_PASSWORD)} />;
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="flex flex-col justify-center px-6 py-12 sm:px-16">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-sndn.svg" alt="SNDN Works" className="mb-12 h-10 w-auto self-start" />
        <h1 className="text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
          Las cuentas claras,
          <br />
          <span className="text-brand-strong">listas para producir.</span>
        </h1>
        <p className="mt-4 max-w-md text-lg text-muted">
          Presupuestos, gastos, ingresos y resultados de SNDN Works en un solo sitio.
        </p>
        <div className="mt-10 max-w-sm">
          <Suspense>
            <Form searchParams={searchParams} />
          </Suspense>
        </div>
      </div>
      <div className="relative hidden overflow-hidden bg-cream lg:block">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_30%,#fff4cc_0,transparent_55%)]" />
        <div className="absolute bottom-12 left-12 right-12 rounded-2xl bg-brand-band p-8">
          <p className="text-sm font-bold uppercase tracking-wide">Ejemplo de presupuesto</p>
          <div className="mt-4 flex flex-wrap items-baseline gap-x-6 gap-y-2">
            <span className="rounded-xl bg-white px-4 py-2 text-2xl font-extrabold">250 uds</span>
            <span className="text-4xl font-extrabold">4,50 €</span>
            <span className="text-lg">/ unidad + IVA</span>
          </div>
        </div>
      </div>
    </div>
  );
}
