// Cálculo de balances. Funciones puras: el backend puede reutilizarlas o calcular lo mismo en el servidor.
// Montos en unidades menores (enteros). Ver contrato en src/servicios/contrato.js.

/**
 * Reparte un total entre participantes según el método de división.
 * @param {number} total
 * @param {'iguales'|'montos'|'porcentaje'} metodo
 * @param {string[]} participantes  ids de usuario
 * @param {Object<string, number>} valores  montos (unidades menores) o porcentajes (0–100) por id
 * @returns {{ partes: Object<string, number>, diferencia: number }}  diferencia ≠ 0 → la suma no coincide
 */
export function repartir(total, metodo, participantes, valores = {}) {
  const partes = {};
  if (participantes.length === 0) return { partes, diferencia: total };
  if (metodo === 'iguales') {
    const base = Math.floor(total / participantes.length);
    let resto = total - base * participantes.length;
    for (const id of participantes) { partes[id] = base + (resto > 0 ? 1 : 0); resto -= 1; }
    return { partes, diferencia: 0 };
  }
  if (metodo === 'montos') {
    let suma = 0;
    for (const id of participantes) { partes[id] = Math.round(valores[id] ?? 0); suma += partes[id]; }
    return { partes, diferencia: total - suma };
  }
  // porcentaje
  let sumaPct = 0;
  for (const id of participantes) sumaPct += Number(valores[id] ?? 0);
  if (Math.abs(sumaPct - 100) > 0.001) {
    for (const id of participantes) partes[id] = Math.round((total * (valores[id] ?? 0)) / 100);
    return { partes, diferencia: Math.round((total * (100 - sumaPct)) / 100) };
  }
  let asignado = 0;
  participantes.forEach((id, i) => {
    partes[id] = i === participantes.length - 1 ? total - asignado : Math.round((total * valores[id]) / 100);
    asignado += partes[id];
  });
  return { partes, diferencia: 0 };
}

/**
 * Saldo neto por miembro: positivo = le deben, negativo = debe.
 * Solo cuentan los pagos confirmados. Los «por confirmar» se muestran aparte (flujo D, supuesto).
 */
export function saldosNetos(miembros, gastos, pagos) {
  const neto = Object.fromEntries(miembros.map((m) => [m.id, 0]));
  for (const g of gastos) {
    neto[g.pagadoPor] = (neto[g.pagadoPor] ?? 0) + g.monto;
    for (const [id, parte] of Object.entries(g.partes)) neto[id] = (neto[id] ?? 0) - parte;
  }
  for (const p of pagos) {
    if (p.estado !== 'confirmado') continue;
    neto[p.de] = (neto[p.de] ?? 0) + p.monto;
    neto[p.para] = (neto[p.para] ?? 0) - p.monto;
  }
  return neto;
}

/** Simplifica deudas: quién le paga a quién, con el menor número de pagos (algoritmo voraz). */
export function deudasSimplificadas(neto) {
  const deudores = Object.entries(neto).filter(([, v]) => v < 0).map(([id, v]) => ({ id, v: -v })).sort((a, b) => b.v - a.v);
  const acreedores = Object.entries(neto).filter(([, v]) => v > 0).map(([id, v]) => ({ id, v })).sort((a, b) => b.v - a.v);
  const deudas = [];
  let i = 0, j = 0;
  while (i < deudores.length && j < acreedores.length) {
    const monto = Math.min(deudores[i].v, acreedores[j].v);
    if (monto > 0) deudas.push({ de: deudores[i].id, para: acreedores[j].id, monto });
    deudores[i].v -= monto; acreedores[j].v -= monto;
    if (deudores[i].v === 0) i += 1;
    if (acreedores[j].v === 0) j += 1;
  }
  return deudas;
}

/** Lo que una gasto significa para una persona: +le deben, −debe, null si no participa ni pagó. */
export function efectoGastoPara(gasto, usuarioId) {
  const parte = gasto.partes[usuarioId] ?? 0;
  if (gasto.pagadoPor === usuarioId) return gasto.monto - parte;
  if (parte > 0) return -parte;
  return null;
}
