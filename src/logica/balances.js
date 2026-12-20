// Cálculo de balances. Funciones puras: el backend puede reutilizarlas o calcular lo mismo en el servidor.
// Montos en unidades menores (enteros). Ver contrato en src/servicios/contrato.js.

/**
 * Reparte un total entre participantes según el método de división.
 * @param {number} total
 * @param {'iguales'|'montos'|'porcentaje'} metodo
 * @param {string[]} participantes  ids de usuario
 * @param {Object<string, number>} valores  montos (unidades menores) o porcentajes (0–100) por id
 * @returns {{ partes: Object<string, number>, diferencia: number, diferenciaPct?: number }}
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
  // Validar el porcentaje aunque el monto faltante redondee a cero.
  const porcentajes = participantes.map((id) => Number(valores[id] ?? 0));
  const sumaPct = porcentajes.reduce((suma, valor) => suma + valor, 0);
  const diferenciaPct = 100 - sumaPct;
  if (Math.abs(diferenciaPct) > 0.001) {
    participantes.forEach((id, i) => { partes[id] = Math.round(total * porcentajes[i] / 100); });
    return { partes, diferencia: Math.round(total * diferenciaPct / 100), diferenciaPct };
  }
  // Dar los centavos sobrantes a las fracciones mayores evita que alguna parte quede negativa.
  const exactas = porcentajes.map((pct) => total * pct / sumaPct);
  const redondeadas = exactas.map(Math.floor);
  const porResto = exactas.map((monto, i) => ({ i, resto: monto - redondeadas[i] })).sort((a, b) => b.resto - a.resto);
  const faltan = total - redondeadas.reduce((suma, monto) => suma + monto, 0);
  porResto.slice(0, faltan).forEach(({ i }) => { redondeadas[i] += 1; });
  participantes.forEach((id, i) => { partes[id] = redondeadas[i]; });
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

/** Saldo sobre el que se puede actuar. Un pago pendiente solo reserva la deuda del mismo par y moneda. */
export function deudasDisponibles(deudas, pagos, monedaGrupo) {
  const porConfirmar = new Map();
  const clave = ({ de, para, moneda }) => JSON.stringify([de, para, moneda ?? monedaGrupo]);
  for (const pago of pagos) {
    if (pago.estado !== 'por_confirmar') continue;
    const k = clave(pago);
    porConfirmar.set(k, (porConfirmar.get(k) ?? 0) + pago.monto);
  }
  return deudas.map((deuda) => ({
    ...deuda, monto: Math.max(0, deuda.monto - (porConfirmar.get(clave(deuda)) ?? 0)),
  })).filter(({ monto }) => monto > 0);
}

export function saldoDeDeudas(deudas, usuarioId) {
  return deudas.reduce((total, { de, para, monto }) => total + (para === usuarioId ? monto : de === usuarioId ? -monto : 0), 0);
}

/** Agrupa las deudas exigibles por moneda y dirección sin compensar pagos entre personas. */
export function montosDeDeudasPorMoneda(deudas, usuarioId, monedaGrupo) {
  const montos = new Map();
  for (const deuda of deudas) {
    const signo = deuda.para === usuarioId ? 1 : deuda.de === usuarioId ? -1 : 0;
    if (!signo) continue;
    const moneda = deuda.moneda ?? monedaGrupo;
    const clave = `${moneda}-${signo}`;
    const anterior = montos.get(clave)?.neto ?? 0;
    montos.set(clave, { moneda, neto: anterior + signo * deuda.monto });
  }
  return Array.from(montos.values());
}

export function pagosPorConfirmarPorMoneda(pagos, usuarioId, monedaGrupo) {
  const montos = {};
  for (const pago of pagos) {
    if (pago.estado !== 'por_confirmar' || (pago.de !== usuarioId && pago.para !== usuarioId)) continue;
    const moneda = pago.moneda ?? monedaGrupo;
    montos[moneda] = (montos[moneda] ?? 0) + pago.monto;
  }
  return montos;
}

/** Lo que un gasto significa para una persona: +le deben, −debe, null si no participa ni pagó. */
export function efectoGastoPara(gasto, usuarioId) {
  const parte = gasto.partes[usuarioId] ?? 0;
  if (gasto.pagadoPor === usuarioId) return gasto.monto - parte;
  if (parte > 0) return -parte;
  return null;
}
