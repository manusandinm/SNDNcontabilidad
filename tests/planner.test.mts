// Pruebas del planificador de producción. Ejecutar con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildPlan, insertByDueDate, simulateNewJob, type ScheduleSettings } from "../src/lib/planner.ts";

// 8:00–23:00 todos los días = 15 h/día
const s: ScheduleSettings = { printDayStart: 8, printDayEnd: 23, printWeekdays: [0, 1, 2, 3, 4, 5, 6] };
const today = "2026-12-01"; // martes

test("un trabajo de 5 h empieza y acaba hoy si cabe", () => {
  const p = buildPlan({ jobs: [{ id: "a", title: "A", remainingHours: 5, dueDate: "2026-12-25" }], settings: s, blocks: [], today, nowHour: 8 });
  assert.equal(p.jobs.a.start, today);
  assert.equal(p.jobs.a.finish, today);
  assert.equal(p.days[0].used, 5);
  assert.equal(p.days[0].free, 10);
});

test("descuenta lo que ya ha pasado del día de hoy", () => {
  const p = buildPlan({ jobs: [{ id: "a", title: "A", remainingHours: 5, dueDate: null }], settings: s, blocks: [], today, nowHour: 20 });
  assert.equal(p.days[0].capacity, 3);
  assert.equal(p.jobs.a.finish, "2026-12-02");
  assert.equal(p.days[1].used, 2);
});

test("los trabajos se reparten en orden y en varios días", () => {
  const p = buildPlan({
    jobs: [
      { id: "a", title: "A", remainingHours: 20, dueDate: null },
      { id: "b", title: "B", remainingHours: 12, dueDate: "2026-12-02" },
    ],
    settings: s,
    blocks: [],
    today,
    nowHour: 0,
  });
  assert.equal(p.jobs.a.finish, "2026-12-02"); // 15 + 5
  assert.equal(p.jobs.b.start, "2026-12-02");
  assert.equal(p.jobs.b.finish, "2026-12-03"); // 10 + 2
  assert.equal(p.jobs.b.lateDays, 1);
  assert.equal(p.queueEnds, "2026-12-03");
});

test("los bloqueos y los días sin impresión quitan capacidad", () => {
  const weekdays: ScheduleSettings = { ...s, printWeekdays: [1, 2, 3, 4, 5] }; // lunes a viernes
  const p = buildPlan({
    jobs: [{ id: "a", title: "A", remainingHours: 40, dueDate: null }],
    settings: weekdays,
    blocks: [{ date: "2026-12-02", hours: 15 }], // miércoles parado entero
    today,
    nowHour: 0,
  });
  // mar 15, mié 0 (bloqueo), jue 15, vie 10 → termina el viernes 4
  assert.equal(p.days[1].capacity, 0);
  assert.equal(p.jobs.a.finish, "2026-12-04");
  // sábado y domingo sin franja
  assert.equal(p.days[4].window, 0);
});

test("insertar por fecha de entrega", () => {
  const q = insertByDueDate(
    [
      { id: "a", dueDate: "2026-12-10" },
      { id: "b", dueDate: "2026-12-20" },
      { id: "c", dueDate: null },
    ],
    { id: "n", dueDate: "2026-12-15" },
  );
  assert.deepEqual(
    q.map((x) => x.id),
    ["a", "n", "b", "c"],
  );
});

test("simulador: al final vs colado por fecha", () => {
  const sim = simulateNewJob(
    {
      jobs: [
        { id: "a", title: "A", remainingHours: 30, dueDate: "2026-12-20" },
      ],
      settings: s,
      blocks: [],
      today,
      nowHour: 0,
    },
    10,
    "2026-12-01",
  );
  // Al final: A ocupa 1 y 2 de dic; el nuevo acaba el 3 → 2 días tarde
  assert.equal(sim.atEnd.finish, "2026-12-03");
  assert.equal(sim.atEnd.lateDays, 2);
  // Colado: acaba hoy y A sigue a tiempo
  assert.equal(sim.byDueDate.finish, "2026-12-01");
  assert.equal(sim.byDueDate.lateDays, 0);
  assert.equal(sim.byDueDate.delayed.length, 0);
});

test("lo impreso hoy ocupa el hueco que queda de hoy", () => {
  const p = buildPlan({
    jobs: [{ id: "a", title: "A", remainingHours: 10, dueDate: null }],
    settings: s,
    blocks: [],
    today,
    nowHour: 15, // quedan 8 h de franja
    printedToday: 6,
  });
  assert.equal(p.days[0].capacity, 2);
  assert.equal(p.days[0].used, 2);
  assert.equal(p.jobs.a.finish, "2026-12-02");
});
