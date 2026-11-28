// Comprueba que el motor de costes da los mismos números que el Excel original.
// Ejecutar con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { computeItem, newItem, DEFAULT_SETTINGS } from "../src/lib/costing.ts";

// El Excel usa 20 €/kg; el resto de parámetros coincide con los valores por defecto.
const excel = { ...DEFAULT_SETTINGS, materialPricePerKg: 20 };
const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

const cajasBestial = (quantity: number) =>
  newItem({
    name: "Cajas Bestial",
    quantity,
    gramsPerUnit: 116.18,
    printHoursPerUnit: 5.16,
    designHours: 1,
    extrasPerUnit: 8.99 / 50, // NFC
  });

test("coste por pieza = Costes Rubi!D8", () => {
  close(computeItem(cajasBestial(1), excel).printCostPerUnit, 3.3547905454545455);
});

test("coste total y unitario para 1 unidad (Costes Rubi!D15-D16)", () => {
  const c = computeItem(cajasBestial(1), excel);
  close(c.totalCost, 16.134590545454547);
  close(c.unitCost, 16.134590545454547);
  assert.equal(c.unitPrice, 32.27); // PVP unitario 32,269… redondeado
});

test("escalado a 100 unidades (Costes Rubi!I15-I19)", () => {
  const c = computeItem(cajasBestial(100), excel);
  close(c.labor, 60); // (1 h diseño + 5 h montaje) × 10 €/h
  close(c.packaging, 12);
  close(c.totalCost, 425.4590545454546);
  assert.equal(c.unitPrice, 8.51);
  assert.equal(c.totalPrice, 851);
});

test("cactus grande sin extras (Costes Rubi!X8-X16)", () => {
  const c = computeItem(
    newItem({ quantity: 1, gramsPerUnit: 741.5, printHoursPerUnit: 37.18333333333333, designHours: 0.25, extrasPerUnit: 8.99 / 50 }),
    excel,
  );
  close(c.printCostPerUnit, 22.069430707070712);
  close(c.totalCost, 27.349230707070713);
});
