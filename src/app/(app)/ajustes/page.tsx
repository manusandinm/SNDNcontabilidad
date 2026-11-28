import { Suspense } from "react";
import { Card, LoadingBlock, PageHeader } from "@/components/ui";
import { getSettings, storageKind } from "@/lib/data";
import { SettingsForm } from "./SettingsForm";

export const metadata = { title: "Ajustes" };

async function Content() {
  const [settings, kind] = await Promise.all([getSettings(), storageKind()]);
  return (
    <>
      <SettingsForm initial={settings} />
      <Card className="mt-6 text-sm">
        <p className="font-bold">Estado del sistema</p>
        <ul className="mt-2 grid gap-1 text-muted">
          <li>
            Base de datos:{" "}
            <b className="text-ink">{kind === "supabase" ? "Supabase" : "Fichero local (.data/db.json) — solo desarrollo"}</b>
          </li>
          <li>
            Lectura automática de tickets:{" "}
            <b className="text-ink">{process.env.ANTHROPIC_API_KEY ? "activada" : "sin configurar (falta ANTHROPIC_API_KEY)"}</b>
          </li>
        </ul>
      </Card>
    </>
  );
}

export default function SettingsPage() {
  return (
    <>
      <PageHeader
        title="Ajustes"
        highlight="de costes"
        subtitle="Los parámetros del Excel: precio del filamento, coste hora, margen e impresora."
      />
      <Suspense fallback={<LoadingBlock />}>
        <Content />
      </Suspense>
    </>
  );
}
