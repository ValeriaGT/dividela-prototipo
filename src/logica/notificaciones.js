// Flujo I · Notificaciones. Reglas puras: qué aviso le llega a quién y adónde lleva al tocarlo.
// En la app real esto lo decide el backend (Cloud Functions) y manda el push con expo-notifications;
// aquí se calcula a partir de los datos para que el prototipo muestre la bandeja y el aviso del teléfono.
//
// Hallazgos de la auditoría que esto corrige (app actual):
// - Las preferencias eran de la pareja (coupleSettings): si una persona apagaba algo, se apagaba para las dos. Aquí son de cada persona.
// - «Gasto nuevo» venía apagado aunque la invitación a activar avisos lo prometía. Aquí viene prendido.
// - Los textos del push estaban fijos en inglés. Aquí van en el idioma de quien los recibe.
// - Tocar un aviso de gasto llevaba al inicio. Aquí cada aviso lleva a su pantalla.
// - No había avisos de pagos (el saldo era instantáneo). Aquí son los más importantes (flujo D).

import { claveMes, progresoPresupuesto, UMBRAL_AVISO } from './presupuesto';

/** Categorías que la persona puede prender o apagar (Cuenta → Notificaciones). */
export const CATEGORIAS_AVISO = ['gastos', 'pagos', 'recordatorios', 'presupuesto', 'grupo'];

// [SUPUESTO] Todo prendido por defecto: son avisos de lo que pasa en tus grupos, no publicidad. Falta validarlo con usuarios.
export const PREFERENCIAS_INICIALES = Object.fromEntries(CATEGORIAS_AVISO.map((c) => [c, true]));

/** Tipo de aviso → categoría e ícono (Ionicons). */
export const TIPOS_AVISO = {
  gasto_nuevo: { categoria: 'gastos', icono: 'receipt-outline' },
  gasto_editado: { categoria: 'gastos', icono: 'create-outline' },   // flujo J
  gasto_borrado: { categoria: 'gastos', icono: 'trash-outline' },    // flujo J
  pago_por_confirmar: { categoria: 'pagos', icono: 'time-outline' },
  recordar_confirmar: { categoria: 'pagos', icono: 'time-outline' },
  pago_confirmado: { categoria: 'pagos', icono: 'checkmark-circle-outline' },
  pago_marcado: { categoria: 'pagos', icono: 'checkmark-circle-outline' },
  pago_rechazado: { categoria: 'pagos', icono: 'alert-circle-outline' },
  recordatorio_cobro: { categoria: 'recordatorios', icono: 'notifications-outline' },
  presupuesto_cerca: { categoria: 'presupuesto', icono: 'wallet-outline' },
  presupuesto_limite: { categoria: 'presupuesto', icono: 'wallet-outline' },
  saldos_unificados: { categoria: 'grupo', icono: 'git-merge-outline' },
};

// [SUPUESTO] La bandeja guarda los últimos 30 días.
export const DIAS_BANDEJA = 30;
// [SUPUESTO] Si la persona toca «Ahora no», la app no vuelve a preguntar en 7 días. Si dice que no en el diálogo
// del teléfono, no vuelve a preguntar nunca: solo se puede activar desde Cuenta → Notificaciones.
export const DIAS_SIN_PREGUNTAR = 7;

/** ¿Se puede mostrar la hoja que pide activar los avisos? (nunca al crear la cuenta; solo después de hacer algo) */
export function puedePreguntar({ permiso, pospuestoEn }, ahora = new Date()) {
  if (permiso === 'concedido' || permiso === 'denegado') return false;
  if (!pospuestoEn) return true;
  return ahora - new Date(pospuestoEn) > DIAS_SIN_PREGUNTAR * 86400000;
}

/**
 * Avisos de una persona a partir de los datos de sus grupos. Nunca avisa de lo que hizo la misma persona.
 * Cada aviso: { id, tipo, categoria, grupoId, fecha, actor, datos, ruta }.
 *   datos: lo que necesita el texto (montos en unidades menores, con su moneda).
 *   ruta: pantalla a la que lleva al tocarlo.
 */
export function derivarAvisos({ usuarioId, grupos, gastos, pagos, recordatoriosCobro = [], unificaciones = [] }, ahora = new Date()) {
  const desde = new Date(ahora.getTime() - DIAS_BANDEJA * 86400000).toISOString();
  const misGrupos = grupos.filter((g) => g.miembrosIds.includes(usuarioId));
  const ids = new Set(misGrupos.map((g) => g.id));
  const lista = [];
  const agregar = (a) => { if (a.fecha >= desde) lista.push({ ...a, categoria: TIPOS_AVISO[a.tipo].categoria }); };

  // Gasto nuevo: a quienes tienen parte. Gasto editado o borrado: a todo el grupo (decisión de Valeria, 19 dic 2026),
  // porque cambia el balance de todos. Cada aviso lleva al detalle del gasto (flujo J).
  for (const x of gastos) {
    if (!ids.has(x.grupoId)) continue;
    const ruta = `/grupo/${x.grupoId}/detalle?gasto=${x.id}`;
    const datos = { descripcion: x.descripcion, parte: x.partes?.[usuarioId] ?? 0, monto: x.monto, moneda: x.moneda };
    if (x.creadoPor !== usuarioId && x.partes?.[usuarioId] > 0 && !x.borrado) {
      agregar({ id: `gasto:${x.id}`, tipo: 'gasto_nuevo', grupoId: x.grupoId, fecha: x.fecha, actor: x.creadoPor, datos, ruta });
    }
    (x.historial ?? []).forEach((h, i) => {
      if (h.por !== usuarioId) agregar({ id: `gasto:${x.id}:editado:${i}`, tipo: 'gasto_editado', grupoId: x.grupoId, fecha: h.fecha, actor: h.por, datos, ruta });
    });
    if (x.borrado && x.borrado.por !== usuarioId) {
      agregar({ id: `gasto:${x.id}:borrado`, tipo: 'gasto_borrado', grupoId: x.grupoId, fecha: x.borrado.fecha, actor: x.borrado.por, datos, ruta });
    }
  }

  for (const p of pagos) {
    if (!ids.has(p.grupoId)) continue;
    const datos = { monto: p.monto, moneda: p.moneda };
    // Te toca a ti: alguien dice que te pagó (flujo D) y, si no respondes, te lo recuerda.
    if (p.para === usuarioId && p.marcadoPor === 'pagador') {
      // El aviso se queda en la bandeja, pero si ya respondiste ya no te pide confirmarlo.
      agregar({ id: `pago:${p.id}:marcado`, tipo: 'pago_por_confirmar', grupoId: p.grupoId, fecha: p.creadoEn, actor: p.de, datos: { ...datos, estado: p.estado }, ruta: `/grupo/${p.grupoId}` });
      if (p.estado === 'por_confirmar') {
        (p.recordatorios ?? []).forEach((f, i) => agregar({ id: `pago:${p.id}:recordatorio:${i}`, tipo: 'recordar_confirmar', grupoId: p.grupoId, fecha: f, actor: p.de, datos, ruta: `/grupo/${p.grupoId}` }));
      }
    }
    // Pagaste tú: la otra persona respondió.
    if (p.de === usuarioId && p.resueltoEn) {
      const tipo = p.marcadoPor === 'receptor' ? 'pago_marcado' : p.estado === 'confirmado' ? 'pago_confirmado' : p.estado === 'rechazado' ? 'pago_rechazado' : null;
      if (tipo) agregar({ id: `pago:${p.id}:${p.estado}`, tipo, grupoId: p.grupoId, fecha: p.resueltoEn, actor: p.para, datos, ruta: `/grupo/${p.grupoId}` });
    }
  }

  // Recordatorio de cobro por la app (flujo E). Por WhatsApp o SMS no pasa por aquí: lo manda la persona.
  for (const r of recordatoriosCobro) {
    if (r.para !== usuarioId || r.canal !== 'app' || !ids.has(r.grupoId)) continue;
    agregar({ id: `cobro:${r.grupoId}:${r.de}:${r.mes}`, tipo: 'recordatorio_cobro', grupoId: r.grupoId, fecha: r.enviadoEn, actor: r.de,
      datos: { monto: r.monto, moneda: r.moneda ?? null }, ruta: `/grupo/${r.grupoId}` });
  }

  // Viaje: alguien unificó los saldos (flujo G).
  for (const u of unificaciones) {
    if (!ids.has(u.grupoId) || u.por === usuarioId) continue;
    agregar({ id: `unificacion:${u.id}`, tipo: 'saldos_unificados', grupoId: u.grupoId, fecha: u.fecha, actor: u.por, datos: {}, ruta: `/grupo/${u.grupoId}` });
  }

  // Presupuesto del mes (flujo H): un solo aviso por tramo y por mes (80 % y al llegar al límite), a todo el grupo.
  // La app actual avisaba en 80, 90 y 100 %; se baja a dos para no repetir. [SUPUESTO]
  const mes = claveMes(ahora);
  for (const g of misGrupos) {
    if (!g.presupuesto) continue;
    const delGrupo = gastos.filter((x) => x.grupoId === g.id && !x.borrado);
    const prog = progresoPresupuesto(g.presupuesto, delGrupo, g.moneda, mes);
    if (!prog.total || prog.gastado < prog.total * UMBRAL_AVISO) continue;
    const limite = prog.gastado >= prog.total;
    // Fecha: la del último gasto del mes (el que lo hizo cruzar, o uno después).
    const ultimo = delGrupo.filter((x) => x.fecha.slice(0, 7) === mes).reduce((m, x) => (!m || x.fecha > m.fecha ? x : m), null);
    agregar({ id: `presupuesto:${g.id}:${mes}:${limite ? 'limite' : 'cerca'}`, tipo: limite ? 'presupuesto_limite' : 'presupuesto_cerca',
      grupoId: g.id, fecha: ultimo?.fecha ?? ahora.toISOString(), actor: null,
      datos: { pct: prog.pct, gastado: prog.gastado, total: prog.total, moneda: g.moneda }, ruta: `/grupo/${g.id}/presupuesto` });
  }

  return lista.sort((a, b) => b.fecha.localeCompare(a.fecha));
}

/** Grupos de la bandeja: «Hoy», «Ayer», «Esta semana», «Antes». */
export function tramoFecha(iso, ahora = new Date()) {
  const d = new Date(iso);
  const inicioHoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
  const dias = Math.floor((inicioHoy - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000);
  if (dias <= 0) return 'hoy';
  if (dias === 1) return 'ayer';
  if (dias < 7) return 'semana';
  return 'antes';
}
