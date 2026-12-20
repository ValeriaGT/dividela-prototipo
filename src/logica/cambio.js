// Viaje con varias monedas (flujo G).
// - Cada gasto se guarda en la moneda en que se pagó (gasto.moneda) con el cambio de ESE día (gasto.cambio).
// - Antes de unificar, el balance se muestra por moneda + un total aproximado en la moneda de cada persona.
// - Al unificar, cada deuda queda en la moneda de quien cobra, con el cambio del día de cada gasto, y ya no cambia.
// Funciones puras: las usan las pantallas y la simulación del backend.

import { deudasDisponibles, deudasSimplificadas, saldosNetos } from './balances';

/**
 * @typedef {Object} Cambio        foto de las tasas de un día
 * @property {string} fecha        'AAAA-MM-DD'
 * @property {string} base         moneda pivote de las tasas (p. ej. 'USD')
 * @property {Object<string, number>} tasas   cuántas unidades de cada moneda vale 1 de la base
 */

/** Convierte unidades menores entre monedas con una foto de tasas. Todas las monedas usan 2 decimales (ver formato.js). */
export function convertir(monto, de, a, cambio) {
  if (de === a) return monto;
  const tDe = cambio?.tasas?.[de];
  const tA = cambio?.tasas?.[a];
  if (!tDe || !tA) return monto; // sin tasa: se deja igual y la UI lo marca (no debería pasar)
  return Math.round((monto * tA) / tDe);
}

/** Tasa «1 de → x a» para mostrarla en el resumen. */
export const tasa = (de, a, cambio) => (cambio?.tasas?.[de] && cambio?.tasas?.[a] ? cambio.tasas[a] / cambio.tasas[de] : null);

export const monedaDe = (gasto, monedaGrupo) => gasto.moneda ?? monedaGrupo;

/** Gastos que aún no entran en ninguna unificación. */
export function gastosPorUnificar(gastos, unificaciones = []) {
  const usados = new Set(unificaciones.flatMap((u) => u.gastosIds));
  return gastos.filter((g) => !usados.has(g.id));
}

/**
 * El grupo trabaja con varias monedas si ya unificó alguna vez o si algún gasto está en otra moneda
 * distinta a la del grupo. Si no, todo funciona como antes (una sola moneda, saldos simplificados).
 */
export function esMultimoneda(grupo, gastos, unificaciones = []) {
  return unificaciones.length > 0 || gastos.some((g) => monedaDe(g, grupo.moneda) !== grupo.moneda);
}

/** Antes de unificar: cuánto debe o le deben a una persona en cada moneda. { THB: -120000, USD: 2500 } */
export function balancePorMoneda(gastos, usuarioId, monedaGrupo) {
  const r = {};
  for (const g of gastos) {
    const m = monedaDe(g, monedaGrupo);
    let efecto = 0;
    if (g.pagadoPor === usuarioId) efecto += g.monto;
    efecto -= g.partes?.[usuarioId] ?? 0;
    if (efecto) r[m] = (r[m] ?? 0) + efecto;
  }
  return Object.fromEntries(Object.entries(r).filter(([, v]) => v !== 0));
}

/** Total aproximado en la moneda de la persona, con el cambio de HOY (solo referencia: puede variar). */
export function totalAproximado(porMoneda, monedaPersona, cambioHoy) {
  return Object.entries(porMoneda).reduce((a, [m, v]) => a + convertir(v, m, monedaPersona, cambioHoy), 0);
}

/**
 * Unificar: deudas entre cada par de personas, en la moneda de quien cobra.
 * Para cada par (A, B) se suma lo que A le debe a B por cada gasto, convertido a la moneda de B con el cambio
 * del día del gasto, y se resta lo que B le debe a A convertido igual. Si queda positivo, A le debe a B en la
 * moneda de B; si no, se hace la misma cuenta en la moneda de A.
 * No se simplifican deudas entre 3 o más personas: así cada deuda se explica con los gastos de ese par.
 * @param {{id: string, moneda: string}[]} miembros
 * @returns {{de: string, para: string, monto: number, moneda: string}[]}
 */
export function calcularUnificacion(miembros, gastos, monedaGrupo) {
  const deudas = [];
  for (let i = 0; i < miembros.length; i += 1) {
    for (let j = i + 1; j < miembros.length; j += 1) {
      const A = miembros[i]; const B = miembros[j];
      // neto(en): positivo = A le debe a B, expresado en la moneda `en`
      const neto = (en) => gastos.reduce((acc, g) => {
        const m = monedaDe(g, monedaGrupo);
        let x = 0;
        if (g.pagadoPor === B.id) x += g.partes?.[A.id] ?? 0;
        if (g.pagadoPor === A.id) x -= g.partes?.[B.id] ?? 0;
        return acc + (x ? convertir(x, m, en, g.cambio) : 0);
      }, 0);
      const enB = neto(B.moneda);
      if (enB > 0) { deudas.push({ de: A.id, para: B.id, monto: enB, moneda: B.moneda }); continue; }
      const enA = -neto(A.moneda);
      if (enA > 0) deudas.push({ de: B.id, para: A.id, monto: enA, moneda: A.moneda });
    }
  }
  return deudas;
}

/** Detalle por gasto para el resumen: cuánto suma o resta a la deuda de `de` con `para`, en la moneda de `para`. */
export function detalleDeuda(deuda, gastos, monedaGrupo) {
  return gastos.map((g) => {
    const m = monedaDe(g, monedaGrupo);
    let x = 0;
    if (g.pagadoPor === deuda.para) x += g.partes?.[deuda.de] ?? 0;
    if (g.pagadoPor === deuda.de) x -= g.partes?.[deuda.para] ?? 0;
    if (!x) return null;
    return { gasto: g, original: x, moneda: m, convertido: convertir(x, m, deuda.moneda, g.cambio), tasa: tasa(m, deuda.moneda, g.cambio) };
  }).filter(Boolean);
}

/**
 * Lo que queda de las deudas unificadas después de los pagos (en la misma moneda y entre las mismas personas).
 * Los pagos «por confirmar» se cuentan aparte para mostrarlos como en el flujo D.
 */
export function deudasUnificadasRestantes(unificaciones, pagos) {
  const clave = (d) => `${d.de}|${d.para}|${d.moneda}`;
  const total = {};
  for (const u of unificaciones) for (const d of u.deudas) total[clave(d)] = (total[clave(d)] ?? 0) + d.monto;
  const pagado = {}; const pendiente = {};
  for (const p of pagos) {
    if (!p.moneda) continue;
    const k = clave(p);
    if (p.estado === 'confirmado') pagado[k] = (pagado[k] ?? 0) + p.monto;
    if (p.estado === 'por_confirmar') pendiente[k] = (pendiente[k] ?? 0) + p.monto;
  }
  return Object.entries(total).map(([k, monto]) => {
    const [de, para, moneda] = k.split('|');
    return { de, para, moneda, monto: Math.max(0, monto - (pagado[k] ?? 0)), porConfirmar: pendiente[k] ?? 0 };
  }).filter((d) => d.monto > 0);
}

/** Regla compartida entre el saldo del grupo y el registro de pagos. */
export function deudasDelGrupo(grupo, gastos, pagos, unificaciones) {
  const multi = esMultimoneda(grupo, gastos, unificaciones);
  const deudas = multi ? deudasUnificadasRestantes(unificaciones, pagos)
    : deudasSimplificadas(saldosNetos(grupo.miembros, gastos, pagos));
  return { multi, deudas, disponibles: deudasDisponibles(deudas, pagos, grupo.moneda) };
}

/** Saldo de una persona por moneda en un grupo con varias monedas: deudas unificadas que quedan + gastos por unificar. */
export function saldoPorMoneda(usuarioId, { grupo, gastos, pagos, unificaciones }, { soloDisponible = false } = {}) {
  const r = balancePorMoneda(gastosPorUnificar(gastos, unificaciones), usuarioId, grupo.moneda);
  const unificadas = deudasUnificadasRestantes(unificaciones, pagos);
  const deudas = soloDisponible ? deudasDisponibles(unificadas, pagos, grupo.moneda) : unificadas;
  for (const d of deudas) {
    const signo = d.para === usuarioId ? 1 : d.de === usuarioId ? -1 : 0;
    if (signo) r[d.moneda] = (r[d.moneda] ?? 0) + signo * d.monto;
  }
  return Object.fromEntries(Object.entries(r).filter(([, v]) => v !== 0));
}
