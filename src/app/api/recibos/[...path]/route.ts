import { db } from "@/lib/db";
import { currentUser } from "@/lib/session";

// Sirve tickets y facturas guardados, solo a usuarios con sesión.
export async function GET(_req: Request, ctx: RouteContext<"/api/recibos/[...path]">) {
  if (!(await currentUser())) return new Response("No autorizado", { status: 401 });
  const { path } = await ctx.params;
  const rel = path.map(decodeURIComponent).join("/");
  if (rel.includes("..")) return new Response("Ruta no válida", { status: 400 });

  const file = await db().getReceipt(rel);
  if (!file) return new Response("No encontrado", { status: 404 });

  return new Response(Buffer.from(file.bytes), {
    headers: {
      "Content-Type": file.contentType,
      "Content-Disposition": "inline",
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
