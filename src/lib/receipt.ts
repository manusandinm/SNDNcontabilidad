/**
 * Lectura automática de tickets y facturas con Claude.
 * Recibe una imagen o un PDF y devuelve los campos de un movimiento.
 */
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { CATEGORIES } from "./types";

const categoryIds = CATEGORIES.map((c) => c.id) as [string, ...string[]];

export const ReceiptSchema = z.object({
  kind: z.enum(["gasto", "ingreso"]).describe("gasto si SNDN Works paga; ingreso si SNDN Works cobra (factura emitida por SNDN)"),
  date: z.string().nullable().describe("Fecha del documento en formato YYYY-MM-DD, o null si no aparece"),
  counterparty: z.string().describe("Nombre comercial del proveedor o cliente, corto (p. ej. 'Amazon', 'Bambu Lab')"),
  concept: z.string().describe("Descripción breve de lo comprado o vendido, en español, máximo 80 caracteres"),
  total: z.number().nullable().describe("Importe total pagado con IVA incluido, en euros, o null si no se lee"),
  ivaRate: z.number().describe("Tipo de IVA principal en porcentaje (21, 10, 4 o 0)"),
  category: z.enum(categoryIds).describe("Categoría contable más adecuada"),
  documentNumber: z.string().describe("Número de factura o ticket, o cadena vacía"),
  notes: z.string().describe("Observaciones útiles: varios tipos de IVA, moneda distinta del euro, datos dudosos. Cadena vacía si no hay"),
});

export type ReceiptData = z.infer<typeof ReceiptSchema>;

const SUPPORTED_IMAGES = ["image/jpeg", "image/png", "image/gif", "image/webp"] as const;
type ImageType = (typeof SUPPORTED_IMAGES)[number];

export function receiptReadingEnabled(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

export function isSupportedReceipt(contentType: string): boolean {
  return contentType === "application/pdf" || (SUPPORTED_IMAGES as readonly string[]).includes(contentType);
}

const categoryGuide = CATEGORIES.map((c) => `- ${c.id}: ${c.label} (${c.kind})`).join("\n");

const SYSTEM = `Lees tickets y facturas para la contabilidad de SNDN Works, un pequeño negocio de impresión 3D en España formado por dos socios.

Extrae los datos del documento tal como aparecen. Las fechas españolas suelen ir en formato día/mes/año: conviértelas a YYYY-MM-DD. El total es lo que realmente se pagó, con IVA incluido. Si hay varios tipos de IVA, usa el que afecta a la mayor parte del importe y explícalo en notes. Si un dato no se puede leer, no lo inventes: usa null o cadena vacía y dilo en notes.

Categorías disponibles:
${categoryGuide}

Pistas: filamento, bobinas y resinas son "material"; impresoras y equipos caros (más de 300 €) son "inversion"; boquillas, placas, herramientas y piezas de repuesto son "recambios"; cajas, bolsas, etiquetas y envíos son "packaging"; etiquetas NFC, imanes y tornillería son "componentes".`;

export async function readReceipt(bytes: Uint8Array, contentType: string): Promise<ReceiptData> {
  const client = new Anthropic();
  const data = Buffer.from(bytes).toString("base64");

  const source: Anthropic.Beta.BetaContentBlockParam =
    contentType === "application/pdf"
      ? { type: "document", source: { type: "base64", media_type: "application/pdf", data } }
      : { type: "image", source: { type: "base64", media_type: contentType as ImageType, data } };

  const response = await client.beta.messages.parse({
    model: "claude-opus-5-5",
    max_tokens: 4000,
    // Extracción sencilla: esfuerzo bajo para que responda rápido.
    output_config: { effort: "low", format: betaZodOutputFormat(ReceiptSchema) },
    // Si el modelo rechazara la petición, se reintenta con el modelo alternativo recomendado.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: SYSTEM,
    messages: [
      {
        role: "user",
        content: [source, { type: "text", text: "Extrae los datos de este documento." }],
      },
    ],
  });

  if (response.stop_reason === "refusal") {
    throw new Error("No se ha podido leer el documento automáticamente.");
  }
  if (!response.parsed_output) {
    throw new Error("La lectura automática no ha devuelto datos válidos.");
  }
  return response.parsed_output;
}
