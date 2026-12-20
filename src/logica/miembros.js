// Flujos J y K · Editar o borrar un gasto, salir de un grupo y eliminar la cuenta.
// Reglas puras, compartidas por las pantallas y por el backend simulado.
//
// Hallazgos de la auditoría de la app actual que esto cubre:
// - Se podía editar y borrar un gasto desde el inicio; el rediseño lo había perdido (el brief pide mostrar
//   quién agregó o editó cada gasto: principio 5, «Confianza visible»).
// - Había «Eliminar cuenta» y «Desvincular pareja» en Ajustes. Google Play exige poder borrar la cuenta desde la app.

import { saldosNetos, deudasSimplificadas, deudasDisponibles, saldoDeDeudas } from './balances';
import { esMultimoneda, saldoPorMoneda } from './cambio';

/** Miembros actuales + quienes salieron o borraron su cuenta (sus gastos siguen en el historial). */
export function todosLosMiembros(grupo) {
  return [...(grupo?.miembros ?? []), ...(grupo?.exMiembros ?? [])];
}

/** Nombre para mostrar: «Bruno (salió)» o «Cuenta eliminada» si ya no está. */
export function nombreDeLista(lista, id, t) {
  const m = lista.find((x) => x.id === id);
  if (!m) return '—';
  if (m.eliminado) return t('miembros.cuentaEliminada');
  if (m.salio) return t('miembros.salio', { nombre: m.nombre });
  return m.nombre;
}
export const nombreMiembro = (grupo, id, t) => nombreDeLista(todosLosMiembros(grupo), id, t);

/**
 * Saldos pendientes de una persona en un grupo. Informativo: se puede salir o eliminar la cuenta igual
 * (decisión de Valeria, 19 dic 2026). Las deudas se quedan en el grupo para cobrarlas o pagarlas después,
 * y antes de salir se ofrece enviar los gastos y saldos por correo o en PDF.
 *   neto: saldo en la moneda del grupo (grupos de una moneda)
 *   porMoneda: saldo por moneda (viajes, flujo G)
 *   porConfirmar: pagos tuyos o hacia ti que esperan confirmación
 */
export function pendientesDe(usuarioId, { grupo, gastos, pagos, unificaciones = [] }) {
  const multi = esMultimoneda(grupo, gastos, unificaciones);
  const porConfirmar = pagos.filter((p) => p.estado === 'por_confirmar' && (p.de === usuarioId || p.para === usuarioId)).length;
  const neto = multi ? 0 : saldoDeDeudas(
    deudasDisponibles(deudasSimplificadas(saldosNetos(todosLosMiembros(grupo), gastos, pagos)), pagos, grupo.moneda),
    usuarioId,
  );
  const porMoneda = multi ? saldoPorMoneda(usuarioId, { grupo, gastos, pagos, unificaciones }, { soloDisponible: true }) : {};
  const libre = neto === 0 && porConfirmar === 0 && Object.keys(porMoneda).length === 0;
  return { libre, neto, porMoneda, porConfirmar, multi };
}

/** Solo quien creó el gasto lo puede editar o borrar (decisión de Valeria, 19 dic 2026). */
export const puedeEditarGasto = (gasto, usuarioId) => gasto.creadoPor === usuarioId;

/**
 * ¿Por qué no se puede editar ni borrar este gasto, ni siquiera quien lo creó? null = se puede.
 * Validado por Valeria (19 dic 2026).
 *   'unificado': ya entró en una unificación de saldos; esas deudas quedaron fijas (flujo G).
 *   'salio': participa alguien que ya salió del grupo; su cuenta quedó en cero y no se reabre.
 */
export function motivoBloqueoGasto(gasto, grupo, unificaciones = []) {
  if (gasto.borrado) return 'borrado';
  if (unificaciones.some((u) => u.gastosIds.includes(gasto.id))) return 'unificado';
  const fuera = new Set((grupo?.exMiembros ?? []).map((m) => m.id));
  if (fuera.has(gasto.pagadoPor) || Object.keys(gasto.partes ?? {}).some((id) => fuera.has(id))) return 'salio';
  return null;
}

// La división «cambia» si cambia el método o quién participa. En partes iguales, que las partes cambien al cambiar el monto
// no es un cambio de división; con montos o porcentajes, sí cuenta cada parte.
const division = (g) => {
  const quienes = Object.entries(g.partes ?? {}).filter(([, v]) => v > 0).sort(([a], [b]) => a.localeCompare(b));
  return JSON.stringify([g.metodo, g.metodo === 'iguales' ? quienes.map(([k]) => k) : g.metodo === 'porcentaje' ? quienes.map(([k, v]) => [k, Math.round((v * 10000) / g.monto)]) : quienes]);
};
/** Qué cambió entre dos versiones de un gasto, para el historial («Cambió el monto y la categoría»). */
export function camposCambiados(antes, despues, monedaGrupo) {
  const CAMPOS = [
    ['monto', (g) => g.monto], ['moneda', (g) => g.moneda ?? monedaGrupo], ['descripcion', (g) => g.descripcion], ['categoria', (g) => g.categoria],
    ['pagadoPor', (g) => g.pagadoPor], ['division', division], ['recurrente', (g) => !!g.recurrente],
  ];
  const nuevo = { ...antes, ...despues };
  return CAMPOS.filter(([, f]) => f(antes) !== f(nuevo)).map(([k]) => k);
}
