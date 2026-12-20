// Implementación SIMULADA del contrato (src/servicios/contrato.js).
// Guarda todo en memoria y en AsyncStorage para que el prototipo recuerde los cambios.
// Agrega una espera corta a cada llamada para que se vean los estados de carga.
// Desarrollo NO debe reutilizar este archivo: es solo para probar la interfaz.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { crearSemilla } from './semilla';
import { ErrorApi, CODIGOS_ERROR } from '../contrato';
import { cambioDelDia } from './tasas';
import { calcularUnificacion, gastosPorUnificar, convertir, monedaDe, deudasDelGrupo } from '../../logica/cambio';
import { derivarAvisos, PREFERENCIAS_INICIALES } from '../../logica/notificaciones';
import { pendientesDe, motivoBloqueoGasto, camposCambiados } from '../../logica/miembros';
import { enlaceInvitacion, normalizarCodigo } from '../../logica/invitacion';
import { registrarCategoriasPropias } from '../../logica/categorias';

const CLAVE = 'dividela-prototipo/v3'; // v3: gastos en varias monedas (flujo G)
const ESPERA_MS = 350;
const esperar = (ms = ESPERA_MS) => new Promise((r) => setTimeout(r, ms));
const id = (p) => `${p}_${Math.random().toString(36).slice(2, 9)}`;
const ahora = () => new Date().toISOString();
const ALFABETO_CODIGO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sin 0/O, 1/I/L

let db = null;
let escritura = Promise.resolve();
const oyentes = new Set();
const fallosDemo = new Set();
const borradoresSinPersistir = new WeakSet();

async function cargar() {
  if (db) return db;
  try {
    const guardado = await AsyncStorage.getItem(CLAVE);
    db = guardado ? JSON.parse(guardado) : crearSemilla();
  } catch {
    db = crearSemilla();
  }
  // Datos guardados antes del flujo I: Bruno y Chetan ya tienen los avisos activados; Ana todavía no (para probar la hoja que los pide).
  if (!db.avisos) db.avisos = { permisos: { u_bruno: { permiso: 'concedido' }, u_chetan: { permiso: 'concedido' } }, preferencias: {}, leidos: {}, leidosAntesDe: new Date(Date.now() - 2 * 86400000).toISOString() };
  return db;
}
function enCola(fn) {
  const operacion = escritura.then(fn);
  escritura = operacion.catch(() => { /* un fallo no bloquea el siguiente intento */ });
  return operacion;
}

async function guardar(notificar = true, { exigirPersistencia = false } = {}) {
  // Tomar el estado en el turno de escritura incluye cualquier formulario guardado en un turno anterior.
  const operacion = enCola(() => AsyncStorage.setItem(CLAVE, JSON.stringify(db)));
  if (exigirPersistencia) await operacion;
  else await operacion.catch(() => { /* otras pantallas pueden seguir en memoria */ });
  if (notificar) oyentes.forEach((fn) => fn());
}

/** El formulario solo se confirma cuando se pudo escribir. «aplicar» actualiza el borrador y el dato en un solo paso. */
async function guardarFormulario(preparar, { simular = true } = {}) {
  const usuarioId = yo().id;
  await esperar();
  return enCola(async () => {
    const u = yo();
    if (u.id !== usuarioId) throw new ErrorApi(CODIGOS_ERROR.NO_AUTORIZADO);
    const { aplicar, resultado } = preparar(u);
    if (simular && fallosDemo.delete(usuarioId)) throw new ErrorApi(CODIGOS_ERROR.SIN_CONEXION);
    const vigente = db;
    const copia = { ...vigente };
    aplicar(copia);
    try {
      await AsyncStorage.setItem(CLAVE, JSON.stringify(copia));
    } catch {
      throw new ErrorApi(CODIGOS_ERROR.GUARDADO_NO_DISPONIBLE);
    }
    if (db === vigente) {
      aplicar(vigente);
      oyentes.forEach((fn) => fn());
    }
    return resultado;
  });
}

function estadoBorrador(datos) {
  return datos ? { datos, persistido: !borradoresSinPersistir.has(datos) } : null;
}

async function persistirBorrador(borrador, anterior, leer, poner) {
  if (borrador) borradoresSinPersistir.add(borrador);
  poner(borrador);
  try {
    await guardar(false, { exigirPersistencia: true });
    if (borrador) borradoresSinPersistir.delete(borrador);
  } catch (error) {
    if (!borrador && anterior && !leer()) poner(anterior);
    throw error;
  }
}

const borradorGasto = (estado, usuarioId, grupoId, gastoId) => estado.borradoresGasto?.[usuarioId]?.[grupoId]?.[gastoId ?? 'nuevo'];

function ponerBorradorGasto(estado, usuarioId, grupoId, gastoId, borrador) {
  const clave = gastoId ?? 'nuevo';
  const anteriores = estado.borradoresGasto ?? {};
  const deLaPersona = anteriores[usuarioId] ?? {};
  const delGrupo = { ...deLaPersona[grupoId] };
  if (borrador) delGrupo[clave] = borrador;
  else delete delGrupo[clave];
  estado.borradoresGasto = { ...anteriores, [usuarioId]: { ...deLaPersona, [grupoId]: delGrupo } };
}

function ponerBorradorGrupo(estado, usuarioId, borrador) {
  const borradores = { ...estado.borradoresGrupo };
  if (borrador) borradores[usuarioId] = borrador;
  else delete borradores[usuarioId];
  estado.borradoresGrupo = borradores;
}
function yo() {
  const usuario = db.usuarios[db.sesion];
  if (!usuario || usuario.eliminado) throw new ErrorApi(CODIGOS_ERROR.NO_AUTORIZADO);
  return usuario;
}
async function entrarEnDemo(usuarioId) {
  const usuario = db.usuarios[usuarioId];
  if (!usuario || usuario.eliminado) throw new ErrorApi(CODIGOS_ERROR.CREDENCIALES_INVALIDAS);
  db.sesion = usuario.id;
  await guardar();
  return { ...usuario };
}
function quitarCodigosTelegram(usuarioId) {
  for (const [codigo, datos] of Object.entries(db.codigosTelegram ?? {})) {
    if (datos.uid === usuarioId) delete db.codigosTelegram[codigo];
  }
}
function verGrupo(g) {
  registrarCategoriasPropias(g.categoriasPropias); // flujo P: para mostrar su nombre e ícono en cualquier pantalla
  return {
    // Flujos J y K: quienes salieron o borraron su cuenta. Sus gastos siguen en el historial; el nombre de una cuenta eliminada no se guarda.
    exMiembros: (g.exMiembrosIds ?? []).map((uid) => {
      const u = db.usuarios[uid];
      return { id: uid, nombre: u?.eliminado ? null : u?.nombre ?? null, idioma: u?.eliminado ? null : u?.idioma, moneda: u?.moneda ?? g.moneda, salio: true, eliminado: !!u?.eliminado };
    }),
    id: g.id, nombre: g.nombre, tipo: g.tipo, moneda: g.moneda, codigo: g.codigo, creadoPor: g.creadoPor, creadoEn: g.creadoEn,
    presupuesto: g.presupuesto ? { ...g.presupuesto, porCategoria: { ...g.presupuesto.porCategoria } } : null, // flujo H
    categoriasPropias: (g.categoriasPropias ?? []).map((c) => ({ ...c })), // flujo P
    miembros: g.miembrosIds.map((uid) => {
      const u = db.usuarios[uid];
      return { id: u.id, nombre: u.nombre, idioma: u.idioma, moneda: u.moneda ?? g.moneda };
    }),
  };
}
/** Lo que le falta saldar a una persona en un grupo (flujos J y K). */
function pendientesEnGrupo(g, usuarioId) {
  return pendientesDe(usuarioId, { grupo: verGrupo(g), gastos: db.gastos.filter((x) => x.grupoId === g.id && !x.borrado),
    pagos: db.pagos.filter((p) => p.grupoId === g.id), unificaciones: (db.unificaciones ?? []).filter((x) => x.grupoId === g.id) });
}
/**
 * Sale del grupo, aunque tenga saldos: sus gastos, pagos y deudas se quedan para cobrarlas o pagarlas después.
 * Los pagos que esperaban su confirmación cuentan como hechos (ya no podrá confirmarlos; queda el comprobante). [SUPUESTO]
 * Si era la última persona, el grupo se borra (validado por Valeria).
 */
function sacarDelGrupo(g, usuarioId) {
  db.pagos.filter((p) => p.grupoId === g.id && p.para === usuarioId && p.estado === 'por_confirmar')
    .forEach((p) => Object.assign(p, { estado: 'confirmado', resueltoEn: ahora(), sinConfirmar: true }));
  const borradoresPersona = db.borradoresGasto?.[usuarioId];
  if (borradoresPersona) delete borradoresPersona[g.id];
  g.miembrosIds = g.miembrosIds.filter((x) => x !== usuarioId);
  g.exMiembrosIds = [...new Set([...(g.exMiembrosIds ?? []), usuarioId])];
  if (g.miembrosIds.length === 0) {
    delete db.grupos[g.id];
    for (const coleccion of ['gastos', 'pagos', 'recordatoriosCobro', 'unificaciones']) {
      db[coleccion] = (db[coleccion] ?? []).filter((dato) => dato.grupoId !== g.id);
    }
    for (const borradores of Object.values(db.borradoresGasto ?? {})) delete borradores[g.id];
  }
}
function gastoEditable(gastoId) {
  const x = db.gastos.find((y) => y.id === gastoId);
  if (!x || x.creadoPor !== db.sesion) throw new ErrorApi(CODIGOS_ERROR.NO_AUTORIZADO); // solo quien lo creó
  const g = grupoDeMiembro(x.grupoId);
  if (motivoBloqueoGasto(x, verGrupo(g), (db.unificaciones ?? []).filter((u) => u.grupoId === g.id))) throw new ErrorApi(CODIGOS_ERROR.GASTO_BLOQUEADO);
  return x;
}
function grupoDeMiembro(grupoId) {
  const g = db.grupos[grupoId];
  if (!g || !g.miembrosIds.includes(db.sesion)) throw new ErrorApi(CODIGOS_ERROR.NO_AUTORIZADO);
  return g;
}
function saldoParaPago(grupo, de, para, moneda) {
  const gastos = db.gastos.filter((g) => g.grupoId === grupo.id && !g.borrado);
  const pagos = db.pagos.filter((p) => p.grupoId === grupo.id);
  const unificaciones = (db.unificaciones ?? []).filter((u) => u.grupoId === grupo.id);
  const { multi, disponibles } = deudasDelGrupo(verGrupo(grupo), gastos, pagos, unificaciones);
  const divisa = moneda ?? grupo.moneda;
  const monto = disponibles.find((d) => d.de === de && d.para === para && (d.moneda ?? grupo.moneda) === divisa)?.monto ?? 0;
  return { monto, moneda: divisa, esMultimoneda: multi };
}
function validarMontoPago(grupo, de, para, monto, moneda) {
  if (de === para || !Number.isSafeInteger(monto) || monto <= 0) throw new ErrorApi(CODIGOS_ERROR.DATOS_INVALIDOS);
  const saldo = saldoParaPago(grupo, de, para, moneda);
  if (monto > saldo.monto) throw new ErrorApi(CODIGOS_ERROR.PAGO_EXCEDE_SALDO, null, saldo);
  return saldo;
}
function pagoPendienteDelGrupo(pagoId, actor, estado) {
  const p = db.pagos.find((x) => x.id === pagoId);
  if (!p || p[actor] !== yo().id) throw new ErrorApi(CODIGOS_ERROR.NO_AUTORIZADO);
  grupoDeMiembro(p.grupoId);
  if (p.estado !== 'por_confirmar' && p.estado !== estado) throw new ErrorApi(CODIGOS_ERROR.PAGO_YA_RESUELTO);
  return p;
}
async function resolverPago(pagoId, estadoFinal) {
  await cargar();
  return guardarFormulario(() => {
    const p = pagoPendienteDelGrupo(pagoId, 'para', estadoFinal);
    const resuelto = p.estado === estadoFinal ? p : { ...p, estado: estadoFinal, resueltoEn: ahora() };
    return { resultado: { ...resuelto }, aplicar: (estado) => {
      if (resuelto !== p) estado.pagos = estado.pagos.map((pago) => pago.id === pagoId ? resuelto : pago);
    } };
  }, { simular: false });
}
/** Nombre de categoría propia: obligatorio y sin repetir dentro del grupo (sin distinguir mayúsculas). */
function validarCategoria(g, nombre, exceptoId) {
  const limpio = String(nombre ?? '').trim();
  if (!limpio) throw new ErrorApi(CODIGOS_ERROR.DATOS_INVALIDOS);
  if ((g.categoriasPropias ?? []).some((x) => x.id !== exceptoId && x.nombre.toLowerCase() === limpio.toLowerCase())) throw new ErrorApi(CODIGOS_ERROR.CATEGORIA_REPETIDA);
  return limpio;
}
const normalizarCorreo = (c) => String(c ?? '').trim().toLowerCase();

export const apiSimulada = {
  // ---------- Sesión
  async obtenerSesion() {
    await cargar();
    if (db.sesion && (!db.usuarios[db.sesion] || db.usuarios[db.sesion].eliminado)) db.sesion = null;
    return db.sesion ? { moneda: 'INR', ...db.usuarios[db.sesion] } : null;
  },
  async crearCuenta({ nombre, correo, celular, contrasena, idioma }) {
    await cargar(); await esperar();
    const clave = normalizarCorreo(correo);
    if (db.credenciales[clave]) throw new ErrorApi(CODIGOS_ERROR.CORREO_EN_USO);
    const u = { id: id('u'), nombre: nombre.trim(), correo: clave, celular, idioma, moneda: 'INR', premium: false };
    db.usuarios[u.id] = u; db.credenciales[clave] = { uid: u.id, contrasena }; db.sesion = u.id; await guardar();
    return { ...u };
  },
  async iniciarSesion({ correo, contrasena }) {
    await cargar(); await esperar();
    const c = db.credenciales[normalizarCorreo(correo)];
    if (!c || c.contrasena !== contrasena) throw new ErrorApi(CODIGOS_ERROR.CREDENCIALES_INVALIDAS);
    return entrarEnDemo(c.uid);
  },
  /** No revela si el correo tiene cuenta. En la app real: sendPasswordResetEmail de Firebase. */
  async recuperarContrasena() {
    await cargar(); await esperar();
  },
  async entrarConApple() {
    await cargar(); await esperar();
    return entrarEnDemo('u_ana');
  },
  async entrarConGoogle() {
    await cargar(); await esperar();
    return entrarEnDemo('u_ana');
  },
  async cerrarSesion() {
    await cargar(); db.sesion = null; await guardar();
  },
  async actualizarIdioma(idioma) {
    await cargar(); const u = yo(); u.idioma = idioma; await guardar();
    return { ...u };
  },
  /** Moneda por defecto para los grupos NUEVOS. No cambia la de los grupos que ya existen. */
  async actualizarMoneda(moneda) {
    await cargar(); const u = yo(); u.moneda = moneda; await guardar();
    return { ...u };
  },

  // ---------- Flujo L · Ajustes de la cuenta: nombre, contraseña y apariencia
  /** El nombre nuevo se ve en todos sus grupos (se lee de la cuenta, no se copia en cada gasto). */
  async actualizarNombre(nombre) {
    await cargar(); await esperar(); const u = yo();
    const limpio = String(nombre ?? '').trim();
    if (!limpio) throw new ErrorApi(CODIGOS_ERROR.DATOS_INVALIDOS);
    u.nombre = limpio; await guardar();
    return { ...u };
  },
  /** 'sistema' (por defecto, brief sección 7) | 'claro' | 'oscuro'. */
  async actualizarTema(tema) {
    await cargar(); const u = yo(); u.tema = tema; await guardar();
    return { ...u };
  },
  /** Lo que Cuenta necesita saber además del perfil. `conContrasena`: falso si solo entra con Google o Apple. */
  async obtenerAjustesCuenta() {
    await cargar(); const u = yo();
    return { conContrasena: !!(u.correo && db.credenciales[u.correo]), telegram: u.telegram ? { ...u.telegram } : null };
  },
  /** En la app real: reauthenticateWithCredential + updatePassword de Firebase Auth. */
  async cambiarContrasena({ actual, nueva }) {
    await cargar(); await esperar(); const u = yo();
    const c = u.correo && db.credenciales[u.correo];
    if (!c) throw new ErrorApi(CODIGOS_ERROR.NO_AUTORIZADO);
    if (c.contrasena !== actual) throw new ErrorApi(CODIGOS_ERROR.CREDENCIALES_INVALIDAS);
    if (String(nueva ?? '').length < 6) throw new ErrorApi(CODIGOS_ERROR.DATOS_INVALIDOS);
    c.contrasena = nueva; await guardar();
  },

  // ---------- Flujo O · Vincular Telegram (como la app original: código de un solo uso, 10 minutos, solo Premium)
  async generarCodigoTelegram() {
    await cargar(); await esperar(); const u = yo();
    if (!u.premium) throw new ErrorApi(CODIGOS_ERROR.REQUIERE_PREMIUM);
    const codigo = Array.from({ length: 8 }, () => ALFABETO_CODIGO[Math.floor(Math.random() * ALFABETO_CODIGO.length)]).join('');
    const expiraEn = new Date(Date.now() + 10 * 60000).toISOString();
    db.codigosTelegram = { ...(db.codigosTelegram ?? {}), [codigo]: { uid: u.id, expiraEn } };
    await guardar();
    return { codigo, expiraEn };
  },

  // ---------- Flujo P · Categorías propias del grupo (crear, editar, borrar; las de Dividela no se tocan)
  async crearCategoria(grupoId, { nombre, icono }) {
    await cargar(); await esperar(); const g = grupoDeMiembro(grupoId);
    const limpio = validarCategoria(g, nombre);
    const c = { id: id('cat'), nombre: limpio, icono, creadaPor: db.sesion, creadaEn: ahora() };
    g.categoriasPropias = [...(g.categoriasPropias ?? []), c]; await guardar();
    return { ...c };
  },
  async editarCategoria(grupoId, categoriaId, { nombre, icono }) {
    await cargar(); await esperar(); const g = grupoDeMiembro(grupoId);
    const c = (g.categoriasPropias ?? []).find((x) => x.id === categoriaId);
    if (!c) throw new ErrorApi(CODIGOS_ERROR.DATOS_INVALIDOS);
    Object.assign(c, { nombre: validarCategoria(g, nombre, categoriaId), icono }); await guardar();
    return { ...c };
  },
  /** Como en la app original: si tiene gastos, no se borra (se puede editar). Se quita también su límite del presupuesto. */
  async borrarCategoria(grupoId, categoriaId) {
    await cargar(); await esperar(); const g = grupoDeMiembro(grupoId);
    const cantidad = db.gastos.filter((x) => x.grupoId === grupoId && !x.borrado && x.categoria === categoriaId).length;
    if (cantidad > 0) throw new ErrorApi(CODIGOS_ERROR.CATEGORIA_EN_USO, null, { cantidad });
    g.categoriasPropias = (g.categoriasPropias ?? []).filter((x) => x.id !== categoriaId);
    if (g.presupuesto?.porCategoria) delete g.presupuesto.porCategoria[categoriaId];
    await guardar();
  },

  // ---------- Grupos
  async listarGrupos() {
    await cargar(); await esperar(); const u = yo();
    return Object.values(db.grupos).filter((g) => g.miembrosIds.includes(u.id)).map(verGrupo);
  },
  async obtenerGrupo(grupoId) {
    await cargar(); await esperar(150);
    return verGrupo(grupoDeMiembro(grupoId));
  },
  async obtenerBorradorGrupo(usuarioId) {
    await cargar();
    if (yo().id !== usuarioId) throw new ErrorApi(CODIGOS_ERROR.NO_AUTORIZADO);
    return estadoBorrador(db.borradoresGrupo?.[usuarioId]);
  },
  async guardarBorradorGrupo(usuarioId, borrador) {
    await cargar();
    if (yo().id !== usuarioId) throw new ErrorApi(CODIGOS_ERROR.NO_AUTORIZADO);
    const leer = () => db.borradoresGrupo?.[usuarioId];
    await persistirBorrador(borrador, leer(), leer, (datos) => ponerBorradorGrupo(db, usuarioId, datos));
  },
  async crearGrupo({ nombre, tipo, moneda }) {
    await cargar();
    return guardarFormulario((u) => {
      if (!nombre.trim()) throw new ErrorApi(CODIGOS_ERROR.DATOS_INVALIDOS);
      let codigo;
      do { codigo = Array.from({ length: 6 }, () => ALFABETO_CODIGO[Math.floor(Math.random() * ALFABETO_CODIGO.length)]).join(''); }
      while (Object.values(db.grupos).some((g) => g.codigo === codigo));
      const g = { id: id('g'), nombre: nombre.trim(), tipo, moneda: moneda ?? u.moneda ?? 'INR', miembrosIds: [u.id], codigo, creadoPor: u.id, creadoEn: ahora() };
      const borrador = db.borradoresGrupo?.[u.id];
      return { resultado: verGrupo(g), aplicar: (estado) => {
        estado.grupos = { ...estado.grupos, [g.id]: g };
        if (borrador && estado.borradoresGrupo?.[u.id] === borrador) ponerBorradorGrupo(estado, u.id, null);
      } };
    });
  },
  async vistaPreviaCodigo(codigo) {
    await cargar(); await esperar();
    const g = Object.values(db.grupos).find((x) => x.codigo === normalizarCodigo(codigo));
    if (!g) throw new ErrorApi(CODIGOS_ERROR.CODIGO_INVALIDO);
    return {
      grupo: { id: g.id, nombre: g.nombre, tipo: g.tipo, cantidadMiembros: g.miembrosIds.length },
      invitadoPor: db.usuarios[g.creadoPor]?.nombre ?? '',
      yaEresMiembro: !!db.sesion && g.miembrosIds.includes(db.sesion), // abriste un enlace de un grupo donde ya estás
    };
  },
  async unirseConCodigo(codigo) {
    await cargar(); await esperar(); const u = yo();
    const g = Object.values(db.grupos).find((x) => x.codigo === normalizarCodigo(codigo));
    if (!g) throw new ErrorApi(CODIGOS_ERROR.CODIGO_INVALIDO);
    if (!g.miembrosIds.includes(u.id)) g.miembrosIds.push(u.id);
    g.exMiembrosIds = (g.exMiembrosIds ?? []).filter((x) => x !== u.id); // volvió con una invitación nueva
    await guardar();
    return verGrupo(g);
  },
  async obtenerInvitacion(grupoId) {
    await cargar(); const g = grupoDeMiembro(grupoId);
    return { codigo: g.codigo, enlace: enlaceInvitacion(g.codigo) };
  },

  // ---------- Gastos
  async listarGastos(grupoId) {
    await cargar(); await esperar(); grupoDeMiembro(grupoId);
    return db.gastos.filter((x) => x.grupoId === grupoId && !x.borrado).sort((a, b) => b.fecha.localeCompare(a.fecha)).map((x) => ({ ...x }));
  },
  async obtenerBorradorGasto(usuarioId, grupoId, gastoId) {
    await cargar();
    if (yo().id !== usuarioId) throw new ErrorApi(CODIGOS_ERROR.NO_AUTORIZADO);
    grupoDeMiembro(grupoId);
    return estadoBorrador(borradorGasto(db, usuarioId, grupoId, gastoId));
  },
  async guardarBorradorGasto(usuarioId, grupoId, gastoId, borrador) {
    await cargar();
    if (yo().id !== usuarioId) throw new ErrorApi(CODIGOS_ERROR.NO_AUTORIZADO);
    grupoDeMiembro(grupoId);
    const leer = () => borradorGasto(db, usuarioId, grupoId, gastoId);
    await persistirBorrador(borrador, leer(), leer, (datos) => ponerBorradorGasto(db, usuarioId, grupoId, gastoId, datos));
  },
  async agregarGasto(grupoId, datos) {
    await cargar();
    return guardarFormulario((u) => {
      const g = grupoDeMiembro(grupoId);
      if (g.miembrosIds.length < 2) throw new ErrorApi(CODIGOS_ERROR.GRUPO_SIN_COMPANIA);
      const partes = Object.entries(datos.partes);
      if (!datos.descripcion?.trim() || !Number.isSafeInteger(datos.monto) || datos.monto <= 0 ||
        !g.miembrosIds.includes(datos.pagadoPor) || partes.some(([miembro, parte]) => !g.miembrosIds.includes(miembro) || !Number.isSafeInteger(parte) || parte < 0)) {
        throw new ErrorApi(CODIGOS_ERROR.DATOS_INVALIDOS);
      }
      if (partes.reduce((suma, [, parte]) => suma + parte, 0) !== datos.monto) throw new ErrorApi(CODIGOS_ERROR.SUMA_NO_COINCIDE);
      // El backend guarda el cambio del día junto al gasto: así la unificación usa el cambio de cuando se agregó.
      const gasto = { id: id('x'), grupoId, fecha: ahora(), creadoPor: u.id, recurrente: false, moneda: g.moneda, ...datos, cambio: cambioDelDia() };
      const borrador = borradorGasto(db, u.id, grupoId);
      return { resultado: { ...gasto }, aplicar: (estado) => {
        estado.gastos = [...estado.gastos, gasto];
        if (borrador && borradorGasto(estado, u.id, grupoId) === borrador) ponerBorradorGasto(estado, u.id, grupoId, null, null);
      } };
    });
  },
  /** Solo para «Deshacer» justo después de agregarlo: lo quita sin dejar rastro. Para borrar un gasto guardado, borrarGasto. */
  async eliminarGasto(gastoId) {
    await cargar(); db.gastos = db.gastos.filter((x) => x.id !== gastoId); await guardar();
  },
  // ---------- Flujo J: ver, editar y borrar un gasto. Solo quien lo creó puede editarlo o borrarlo (decisión de Valeria, 19 dic 2026);
  // cada cambio queda en el historial del gasto y le llega un aviso a todo el grupo.
  /** Incluye los borrados (se ven con «Ana borró este gasto»), para que un aviso viejo no lleve a un error. */
  async obtenerGasto(gastoId) {
    await cargar(); await esperar(150);
    const x = db.gastos.find((y) => y.id === gastoId);
    if (!x) throw new ErrorApi(CODIGOS_ERROR.NO_AUTORIZADO);
    grupoDeMiembro(x.grupoId);
    return { ...x, historial: [...(x.historial ?? [])] };
  },
  async editarGasto(gastoId, datos) {
    await cargar();
    return guardarFormulario((u) => {
      const x = gastoEditable(gastoId);
      const suma = Object.values(datos.partes).reduce((a, b) => a + b, 0);
      if (suma !== datos.monto) throw new ErrorApi(CODIGOS_ERROR.SUMA_NO_COINCIDE);
      const campos = camposCambiados(x, datos, db.grupos[x.grupoId].moneda);
      const borrador = borradorGasto(db, u.id, x.grupoId, gastoId);
      // El cambio del día se conserva; los nuevos datos se publican juntos con su historial.
      const editado = campos.length ? {
        ...x, descripcion: datos.descripcion, categoria: datos.categoria, monto: datos.monto, moneda: datos.moneda,
        pagadoPor: datos.pagadoPor, metodo: datos.metodo, partes: datos.partes, recurrente: !!datos.recurrente,
        historial: [...(x.historial ?? []), { por: u.id, fecha: ahora(), campos }],
      } : x;
      return { resultado: { ...editado }, aplicar: (estado) => {
        if (campos.length) estado.gastos = estado.gastos.map((g) => g.id === x.id ? editado : g);
        if (borrador && borradorGasto(estado, u.id, x.grupoId, gastoId) === borrador) ponerBorradorGasto(estado, u.id, x.grupoId, gastoId, null);
      } };
    });
  },
  /** No desaparece: queda marcado como borrado (quién y cuándo), sale del balance y se avisa a quienes participaban. */
  async borrarGasto(gastoId) {
    await cargar(); await esperar(); const u = yo();
    const x = gastoEditable(gastoId);
    x.borrado = { por: u.id, fecha: ahora() }; await guardar();
  },
  async restaurarGasto(gastoId) {
    await cargar(); const x = db.gastos.find((y) => y.id === gastoId);
    if (!x) throw new ErrorApi(CODIGOS_ERROR.NO_AUTORIZADO);
    grupoDeMiembro(x.grupoId); delete x.borrado; await guardar();
  },

  // ---------- Flujo K: salir del grupo y eliminar la cuenta.
  async salirDelGrupo(grupoId) {
    await cargar(); await esperar(); const u = yo(); const g = grupoDeMiembro(grupoId);
    sacarDelGrupo(g, u.id); await guardar();
  },
  /** Grupos donde la persona todavía debe, le deben o tiene pagos por confirmar (informativo: no impide eliminar la cuenta). */
  async listarPendientesCuenta() {
    await cargar(); await esperar(); const u = yo();
    return Object.values(db.grupos).filter((g) => g.miembrosIds.includes(u.id))
      .map((g) => ({ grupoId: g.id, nombre: g.nombre, moneda: g.moneda, ...pendientesEnGrupo(g, u.id) }))
      .filter((p) => !p.libre);
  },
  /** El historial compartido conserva una referencia mínima para que los saldos sigan cuadrando. */
  async eliminarCuenta(usuarioId) {
    await cargar(); await esperar();
    const u = yo();
    if (u.id !== usuarioId) throw new ErrorApi(CODIGOS_ERROR.NO_AUTORIZADO);
    const anterior = JSON.stringify(db);
    const grupos = Object.values(db.grupos).filter((g) => g.miembrosIds.includes(u.id));
    grupos.forEach((g) => sacarDelGrupo(g, u.id));
    for (const [correo, credencial] of Object.entries(db.credenciales)) {
      if (credencial.uid === u.id) delete db.credenciales[correo];
    }
    for (const pago of db.pagos) {
      if (pago.de === u.id && (pago.comprobanteUri || pago.comprobanteDemo)) {
        delete pago.comprobanteUri;
        delete pago.comprobanteDemo;
        pago.comprobanteRetirado = true;
      }
    }
    for (const gasto of db.gastos) {
      if (gasto.creadoPor === u.id) delete gasto.comprobanteUri;
    }
    quitarCodigosTelegram(u.id);
    if (db.borradoresGasto) delete db.borradoresGasto[u.id];
    if (db.borradoresGrupo) delete db.borradoresGrupo[u.id];
    fallosDemo.delete(u.id);
    delete db.avisos.permisos[u.id]; delete db.avisos.preferencias[u.id]; delete db.avisos.leidos[u.id];
    db.usuarios[u.id] = { id: u.id, eliminado: true };
    db.sesion = null;
    try {
      await guardar(true, { exigirPersistencia: true });
    } catch (error) {
      db = JSON.parse(anterior);
      throw error;
    }
  },
  async leerRecibo(uri) {
    await cargar(); const u = yo();
    if (!u.premium) throw new ErrorApi(CODIGOS_ERROR.REQUIERE_PREMIUM);
    await esperar(1200);
    // Simulación de OCR: en la app real esto lo hace la función processReceiptDirect.
    return { monto: 64000, descripcion: 'Supermercado', categoria: 'mercado', fecha: ahora(), uri };
  },

  // ---------- Pagos
  async listarPagos(grupoId) {
    await cargar(); await esperar(); grupoDeMiembro(grupoId);
    return db.pagos.filter((p) => p.grupoId === grupoId).sort((a, b) => b.creadoEn.localeCompare(a.creadoEn)).map((p) => ({ ...p }));
  },
  async obtenerSaldoParaPago(grupoId, para, moneda) {
    await cargar(); await esperar(150);
    return saldoParaPago(grupoDeMiembro(grupoId), yo().id, para, moneda);
  },
  async registrarPago({ grupoId, para, monto, metodo, comprobanteUri, moneda }) {
    await cargar();
    return guardarFormulario((u) => {
      const grupo = grupoDeMiembro(grupoId);
      if (metodo !== 'transferencia' && metodo !== 'efectivo') throw new ErrorApi(CODIGOS_ERROR.DATOS_INVALIDOS);
      if (metodo === 'transferencia' && !comprobanteUri) throw new ErrorApi(CODIGOS_ERROR.FALTA_COMPROBANTE);
      const saldo = validarMontoPago(grupo, u.id, para, monto, moneda);
      // Si la persona salió del grupo no puede confirmar el pago.
      const salio = !grupo.miembrosIds.includes(para);
      const p = { id: id('p'), grupoId, de: u.id, para, monto, moneda: saldo.esMultimoneda ? saldo.moneda : null, metodo,
        comprobanteUri: metodo === 'transferencia' ? comprobanteUri : null, estado: salio ? 'confirmado' : 'por_confirmar',
        marcadoPor: 'pagador', creadoEn: ahora(), recordatorios: [],
        ...(salio ? { resueltoEn: ahora(), sinConfirmar: true } : {}) };
      return { resultado: { ...p }, aplicar: (estado) => { estado.pagos = [...estado.pagos, p]; } };
    });
  },
  async marcarMePagaron({ grupoId, de, monto, moneda }) {
    await cargar();
    return guardarFormulario((u) => {
      const saldo = validarMontoPago(grupoDeMiembro(grupoId), de, u.id, monto, moneda);
      const p = { id: id('p'), grupoId, de, para: u.id, monto, moneda: saldo.esMultimoneda ? saldo.moneda : null,
        metodo: 'efectivo', comprobanteUri: null, estado: 'confirmado', marcadoPor: 'receptor',
        creadoEn: ahora(), resueltoEn: ahora(), recordatorios: [] };
      return { resultado: { ...p }, aplicar: (estado) => { estado.pagos = [...estado.pagos, p]; } };
    }, { simular: false });
  },
  async confirmarPago(pagoId) {
    return resolverPago(pagoId, 'confirmado');
  },
  async rechazarPago(pagoId) {
    return resolverPago(pagoId, 'rechazado');
  },
  async recordarConfirmacion(pagoId) {
    await cargar(); await esperar();
    const p = pagoPendienteDelGrupo(pagoId, 'de');
    p.recordatorios.push(ahora()); await guardar();
    return { ...p };
  },

  // ---------- Recordatorio de cobro
  async enviarRecordatorioCobro({ grupoId, para, monto, canal }) {
    await cargar(); await esperar(); const u = yo(); grupoDeMiembro(grupoId);
    const mes = ahora().slice(0, 7);
    const ya = db.recordatoriosCobro.find((r) => r.grupoId === grupoId && r.de === u.id && r.para === para && r.mes === mes);
    if (ya) throw new ErrorApi(CODIGOS_ERROR.RECORDATORIO_YA_ENVIADO);
    const r = { grupoId, de: u.id, para, monto, canal, mes, enviadoEn: ahora() };
    db.recordatoriosCobro.push(r); await guardar();
    return { enviadoEn: r.enviadoEn };
  },

  async ultimoRecordatorioCobro({ grupoId, para }) {
    await cargar(); await esperar(150); const u = yo(); grupoDeMiembro(grupoId);
    const mes = ahora().slice(0, 7);
    const r = db.recordatoriosCobro.find((x) => x.grupoId === grupoId && x.de === u.id && x.para === para && x.mes === mes);
    return r ? { enviadoEn: r.enviadoEn } : null;
  },

  // ---------- Resumen
  async obtenerResumenMes(grupoId, mes) {
    await cargar(); await esperar(); grupoDeMiembro(grupoId);
    // Prototipo: si el mes no tiene gastos, usa los últimos 31 días para que el resumen tenga contenido.
    let lista = db.gastos.filter((x) => x.grupoId === grupoId && !x.borrado && x.fecha.startsWith(mes));
    if (lista.length === 0) lista = db.gastos.filter((x) => x.grupoId === grupoId && !x.borrado && Date.now() - new Date(x.fecha) < 31 * 86400000);
    // Gastos en otra moneda: se pasan a la del grupo con el cambio del día de cada gasto.
    const g = db.grupos[grupoId];
    const enGrupo = (x) => convertir(x.monto, monedaDe(x, g.moneda), g.moneda, x.cambio);
    const porCat = {}; const porPersona = {};
    for (const x of lista) { porCat[x.categoria] = (porCat[x.categoria] ?? 0) + enGrupo(x); porPersona[x.pagadoPor] = (porPersona[x.pagadoPor] ?? 0) + enGrupo(x); }
    return {
      mes, total: lista.reduce((a, x) => a + enGrupo(x), 0), cantidadGastos: lista.length,
      porCategoria: Object.entries(porCat).map(([categoria, monto]) => ({ categoria, monto })).sort((a, b) => b.monto - a.monto),
      porPersona: Object.entries(porPersona).map(([usuarioId, pagado]) => ({ usuarioId, pagado })).sort((a, b) => b.pagado - a.pagado),
    };
  },

  // ---------- Presupuesto del mes (flujo H): opcional, por grupo; lo puede cambiar cualquier miembro.
  async guardarPresupuesto(grupoId, { total, porCategoria = {}, modo = 'total' }) {
    await cargar(); await esperar(); const u = yo(); const g = grupoDeMiembro(grupoId);
    const limpio = Object.fromEntries(Object.entries(porCategoria).filter(([, v]) => v > 0));
    const suma = Object.values(limpio).reduce((a, b) => a + b, 0);
    if (!(total > 0) || suma > total || (modo === 'suma' && suma !== total)) throw new ErrorApi(CODIGOS_ERROR.DATOS_INVALIDOS);
    g.presupuesto = { total, porCategoria: limpio, modo: modo === 'suma' ? 'suma' : 'total', actualizadoPor: u.id, actualizadoEn: ahora() };
    await guardar();
    return verGrupo(g).presupuesto;
  },
  async quitarPresupuesto(grupoId) {
    await cargar(); await esperar(); const g = grupoDeMiembro(grupoId);
    delete g.presupuesto; await guardar();
  },

  // ---------- Varias monedas (flujo G)
  /** Tasas de hoy, para el total aproximado («puede variar»). */
  async obtenerCambioHoy() {
    await cargar(); return cambioDelDia();
  },
  async listarUnificaciones(grupoId) {
    await cargar(); grupoDeMiembro(grupoId);
    return (db.unificaciones ?? []).filter((x) => x.grupoId === grupoId).sort((a, b) => a.fecha.localeCompare(b.fecha)).map((x) => ({ ...x }));
  },
  /**
   * Cualquier miembro puede unificar [SUPUESTO]. Entran los gastos que aún no estaban en una unificación;
   * cada deuda queda en la moneda de quien cobra y no vuelve a cambiar. Los gastos que se agreguen después
   * quedan para una nueva unificación.
   */
  async unificarSaldos(grupoId) {
    await cargar(); await esperar(); const u = yo(); const g = grupoDeMiembro(grupoId);
    db.unificaciones = db.unificaciones ?? [];
    const previas = db.unificaciones.filter((x) => x.grupoId === grupoId);
    const pendientes = gastosPorUnificar(db.gastos.filter((x) => x.grupoId === grupoId && !x.borrado), previas);
    if (pendientes.length === 0) throw new ErrorApi(CODIGOS_ERROR.NADA_POR_UNIFICAR);
    // Incluye a quienes salieron: sus deudas del viaje también se unifican (se cobran o pagan después).
    const miembros = [...g.miembrosIds, ...(g.exMiembrosIds ?? [])].map((uid) => ({ id: uid, moneda: db.usuarios[uid].moneda ?? g.moneda }));
    const un = { id: id('un'), grupoId, fecha: ahora(), por: u.id, gastosIds: pendientes.map((x) => x.id),
      deudas: calcularUnificacion(miembros, pendientes, g.moneda) };
    db.unificaciones.push(un); await guardar();
    // En la app real: notificación a todo el grupo con el saldo final de cada persona.
    return { ...un };
  },

  // ---------- Notificaciones (flujo I). En la app real: expo-notifications + Cloud Functions que mandan el push.
  async listarNotificaciones() {
    await cargar(); await esperar(150); const u = yo();
    const leidos = new Set(db.avisos.leidos[u.id] ?? []);
    const prefs = { ...PREFERENCIAS_INICIALES, ...db.avisos.preferencias[u.id] };
    return derivarAvisos({ usuarioId: u.id, grupos: Object.values(db.grupos), gastos: db.gastos, pagos: db.pagos,
      recordatoriosCobro: db.recordatoriosCobro, unificaciones: db.unificaciones ?? [] })
      .map((a) => ({ ...a, grupoNombre: db.grupos[a.grupoId]?.nombre ?? '', grupoMoneda: db.grupos[a.grupoId]?.moneda ?? 'INR', actorNombre: a.actor ? db.usuarios[a.actor]?.nombre ?? '' : null,
        // leidosAntesDe: solo datos de prueba, para que la demo no arranque con todo sin leer.
        leido: leidos.has(a.id) || (!!db.avisos.leidosAntesDe && a.fecha < db.avisos.leidosAntesDe), alTelefono: prefs[a.categoria] !== false }));
  },
  async marcarNotificacionLeida(avisoId) {
    await cargar(); const u = yo();
    const lista = new Set(db.avisos.leidos[u.id] ?? []); lista.add(avisoId);
    db.avisos.leidos[u.id] = [...lista]; await guardar();
  },
  async marcarTodasLeidas() {
    await cargar(); const u = yo();
    const todos = derivarAvisos({ usuarioId: u.id, grupos: Object.values(db.grupos), gastos: db.gastos, pagos: db.pagos,
      recordatoriosCobro: db.recordatoriosCobro, unificaciones: db.unificaciones ?? [] }).map((a) => a.id);
    db.avisos.leidos[u.id] = [...new Set([...(db.avisos.leidos[u.id] ?? []), ...todos])]; await guardar();
  },
  /** Preferencias de cada persona (no del grupo ni de la pareja) + estado del permiso del teléfono. */
  async obtenerPreferenciasAvisos() {
    await cargar(); const u = yo();
    return { categorias: { ...PREFERENCIAS_INICIALES, ...db.avisos.preferencias[u.id] }, permiso: 'sin_preguntar', ...db.avisos.permisos[u.id] };
  },
  async guardarPreferenciasAvisos(categorias) {
    await cargar(); await esperar(150); const u = yo();
    db.avisos.preferencias[u.id] = { ...PREFERENCIAS_INICIALES, ...db.avisos.preferencias[u.id], ...categorias }; await guardar();
    return { ...db.avisos.preferencias[u.id] };
  },
  /**
   * Resultado de pedir el permiso. 'concedido' | 'denegado' vienen del diálogo del teléfono;
   * 'pospuesto' es «Ahora no» en la hoja de Dividela (antes del diálogo del sistema).
   * En la app real: Notifications.requestPermissionsAsync() y, si se concede, registrar el token del teléfono.
   */
  async registrarPermisoAvisos(resultado) {
    await cargar(); const u = yo();
    db.avisos.permisos[u.id] = resultado === 'pospuesto'
      ? { ...db.avisos.permisos[u.id], permiso: 'sin_preguntar', pospuestoEn: ahora() }
      : { permiso: resultado, respondidoEn: ahora() };
    await guardar();
    return { ...db.avisos.permisos[u.id] };
  },

  // ---------- Premium
  async obtenerPremium() {
    await cargar(); return { activo: !!yo().premium };
  },

  // ---------- Cambios en vivo
  suscribirse(fn) { oyentes.add(fn); return () => oyentes.delete(fn); },

  // ---------- Solo para el prototipo (no forman parte del contrato)
  demo: {
    async listarPersonas() { await cargar(); return Object.values(db.usuarios).filter((u) => !u.eliminado).map((u) => ({ ...u })); },
    async verComo(usuarioId) { await cargar(); return entrarEnDemo(usuarioId); },
    async fijarPremium(usuarioId, activo) {
      await cargar();
      const u = yo();
      if (u.id !== usuarioId) throw new ErrorApi(CODIGOS_ERROR.NO_AUTORIZADO);
      u.premium = activo;
      delete u.compraGooglePlay; // bandera de versiones anteriores de la demo; nunca hubo una compra real
      if (!activo) {
        delete u.telegram;
        quitarCodigosTelegram(u.id);
      }
      await guardar();
      return { ...u };
    },
    /** Flujo O: simula que la persona envió «/start CÓDIGO» al bot de Telegram. */
    async simularBotTelegram(codigo) {
      await cargar(); await esperar(); const u = yo();
      if (!u.premium) throw new ErrorApi(CODIGOS_ERROR.REQUIERE_PREMIUM);
      const c = db.codigosTelegram?.[codigo];
      if (!c || c.uid !== u.id || Date.parse(c.expiraEn) < Date.now()) throw new ErrorApi(CODIGOS_ERROR.CODIGO_VENCIDO);
      delete db.codigosTelegram[codigo];
      u.telegram = { vinculadoEn: ahora() }; await guardar();
      return { ...u };
    },
    /** Flujo O: simula «/unlink» en el bot (en la app original se desvincula desde Telegram). */
    async simularDesvincularTelegram() { await cargar(); const u = yo(); delete u.telegram; await guardar(); return { ...u }; },
    async simularFalloGuardado() { await cargar(); fallosDemo.add(yo().id); },
    async reiniciar() { fallosDemo.clear(); db = crearSemilla(); db.sesion = 'u_ana'; await guardar(); },
    /** Vuelve el permiso de avisos de la persona en sesión a «sin preguntar», para probar otra vez la hoja. */
    async reiniciarPermisoAvisos() { await cargar(); const u = yo(); db.avisos.permisos[u.id] = { permiso: 'sin_preguntar' }; await guardar(); },
    /** Simula que el teléfono tiene los avisos bloqueados (la persona los apagó en Ajustes de Android). */
    async bloquearAvisos() { await cargar(); const u = yo(); db.avisos.permisos[u.id] = { permiso: 'denegado', respondidoEn: ahora() }; await guardar(); },
  },
};
