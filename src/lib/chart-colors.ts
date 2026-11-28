/**
 * Colores de series de los gráficos. Paleta validada con validate_palette.js
 * (modo claro sobre blanco): ingresos en ámbar de marca, gastos en terracota.
 * El ámbar tiene poco contraste con el fondo, por eso cada gráfico lleva leyenda
 * visible y su tabla de datos debajo.
 *
 * Vive fuera del módulo "use client" para poder usarse desde componentes de servidor.
 */
export const SERIES = {
  income: "#E8A200",
  expense: "#A65A2E",
  line: "#141414",
};
