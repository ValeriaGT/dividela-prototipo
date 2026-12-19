// TASAS DE CAMBIO SIMULADAS. No son reales ni se deben usar fuera del prototipo.
// Sirven para ver el flujo: cada día «varía» un poco (±1,5 %) de forma fija, así dos gastos de días distintos
// tienen cambios distintos y se nota que se usa el cambio del día del gasto.
// En la app real, desarrollo define la fuente de tasas (ver INTEGRACION.md › Varias monedas).

const BASE = 'USD';
// Valores de referencia inventados (1 USD = x). [SUPUESTO] solo para la demo.
const REFERENCIA = { USD: 1, INR: 83, EUR: 0.92, GBP: 0.79, AED: 3.67, COP: 4000, MXN: 17, THB: 36 };

const diaNumero = (fechaIso) => Math.floor(new Date(fechaIso).getTime() / 86400000);

/** Foto de tasas para el día de `fechaIso`. */
export function cambioDelDia(fechaIso = new Date().toISOString()) {
  const d = diaNumero(fechaIso);
  const tasas = {};
  Object.entries(REFERENCIA).forEach(([m, v], i) => {
    if (m === BASE) { tasas[m] = 1; return; }
    const variacion = 1 + 0.015 * Math.sin(d * 0.9 + i * 1.7);
    tasas[m] = Number((v * variacion).toPrecision(6));
  });
  return { fecha: new Date(d * 86400000).toISOString().slice(0, 10), base: BASE, tasas, simulado: true };
}
