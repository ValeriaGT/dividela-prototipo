// Flujo H · Presupuesto del mes (opcional, por grupo). Funciones puras: las usan las pantallas y la simulación.
// - Apagado por defecto: el grupo no tiene presupuesto hasta que alguien lo define (hallazgo de la auditoría:
//   la app actual crea uno de $2,400 que nadie configuró).
// - Un límite total del mes y, si se quiere, límites solo para algunas categorías.
// - Cuenta el gasto TOTAL del grupo en el mes (no la parte de cada persona) y NO cambia los saldos.
// - El estado se dice con texto e ícono, no solo con color.

import { claveDia } from './filtros';
import { convertir, monedaDe } from './cambio';

/**
 * @typedef {Object} Presupuesto
 * @property {number} total                       límite del mes en unidades menores de la moneda del grupo
 * @property {Object<string, number>} porCategoria límites opcionales por categoría (misma moneda)
 * @property {string} actualizadoPor
 * @property {string} actualizadoEn
 */

// Colores por tramo (pedido de Valeria, 18 dic 2026): menos del 50 % verde, desde el 50 % amarillo, al llegar al límite rojo.
export const UMBRAL_CERCA = 0.5;
// [SUPUESTO] El aviso al agregar un gasto sale desde el 80 % (umbral de la app actual, BudgetProgressCard),
// no desde el 50 %, para no avisar en casi todos los gastos. Falta validarlo con usuarios.
export const UMBRAL_AVISO = 0.8;

/** 'AAAA-MM' del mes en la hora local del teléfono. */
export const claveMes = (fecha = new Date()) => claveDia(fecha).slice(0, 7);

/** Monto del gasto en la moneda del grupo (los gastos en otra moneda se pasan con el cambio de su día). */
const enMonedaGrupo = (g, monedaGrupo) => convertir(g.monto, monedaDe(g, monedaGrupo), monedaGrupo, g.cambio);

export function gastosDelMes(gastos, mes = claveMes()) {
  return gastos.filter((g) => claveDia(g.fecha).slice(0, 7) === mes);
}

/** 'bien' (< 50 %) | 'cerca' (50 % a < 100 %) | 'limite' (justo 100 %) | 'pasado' (> 100 %) */
export function estadoDe(gastado, limite) {
  if (!limite) return 'bien';
  if (gastado > limite) return 'pasado';
  if (gastado === limite) return 'limite';
  if (gastado >= limite * UMBRAL_CERCA) return 'cerca';
  return 'bien';
}

/** ¿Hay que avisar al agregar el gasto? Desde el 80 % o al llegar/pasarse del límite. */
const mereceAviso = (gastado, limite) => !!limite && gastado >= limite * UMBRAL_AVISO;

const porcentaje = (gastado, limite) => (limite ? Math.round((gastado / limite) * 100) : 0);

/**
 * Progreso del mes. Las categorías con límite van primero, de más a menos usadas (las que se pasaron arriba);
 * después las que no tienen límite, de mayor a menor gasto.
 */
export function progresoPresupuesto(presupuesto, gastos, monedaGrupo, mes = claveMes()) {
  const delMes = gastosDelMes(gastos, mes);
  const porCat = {};
  for (const g of delMes) {
    const c = g.categoria ?? 'otro';
    porCat[c] = (porCat[c] ?? 0) + enMonedaGrupo(g, monedaGrupo);
  }
  const gastado = Object.values(porCat).reduce((a, b) => a + b, 0);
  const limites = presupuesto?.porCategoria ?? {};
  const conLimite = Object.entries(limites)
    .map(([categoria, limite]) => {
      const g = porCat[categoria] ?? 0;
      return { categoria, gastado: g, limite, pct: porcentaje(g, limite), estado: estadoDe(g, limite) };
    })
    .sort((a, b) => b.pct - a.pct);
  const sinLimite = Object.entries(porCat)
    .filter(([c]) => !(c in limites))
    .map(([categoria, g]) => ({ categoria, gastado: g }))
    .sort((a, b) => b.gastado - a.gastado);
  const total = presupuesto?.total ?? 0;
  return {
    mes, gastado, total, restante: total - gastado, pct: porcentaje(gastado, total), estado: estadoDe(gastado, total),
    conLimite, sinLimite, cantidadGastos: delMes.length,
  };
}

/**
 * Aviso al agregar un gasto: si con este gasto la categoría (o, si no tiene límite, el total) llega al umbral o se pasa.
 * Devuelve null si no hay nada que decir.
 */
export function avisoAlAgregar(presupuesto, gastos, monedaGrupo, { categoria, monto, moneda, cambio }) {
  if (!presupuesto || !monto) return null;
  const nuevo = convertir(monto, moneda ?? monedaGrupo, monedaGrupo, cambio);
  const p = progresoPresupuesto(presupuesto, gastos, monedaGrupo);
  const limiteCat = categoria ? presupuesto.porCategoria?.[categoria] : null;
  if (limiteCat) {
    const antes = p.conLimite.find((x) => x.categoria === categoria)?.gastado ?? 0;
    const despues = antes + nuevo;
    const estado = estadoDe(despues, limiteCat);
    if (mereceAviso(despues, limiteCat)) return { alcance: 'categoria', categoria, estado, despues, limite: limiteCat, pct: porcentaje(despues, limiteCat) };
  }
  const despues = p.gastado + nuevo;
  const estado = estadoDe(despues, p.total);
  if (mereceAviso(despues, p.total)) return { alcance: 'total', estado, despues, limite: p.total, pct: porcentaje(despues, p.total) };
  return null;
}
