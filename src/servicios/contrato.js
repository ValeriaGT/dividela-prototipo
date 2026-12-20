// CONTRATO DE DATOS ENTRE EL FRONT Y EL BACKEND
// ------------------------------------------------
// Las pantallas solo hablan con `api` (src/servicios/index.js). Hoy `api` es una simulación en memoria
// (src/servicios/mock). Para conectar el backend real, desarrollo implementa estas mismas funciones
// (por ejemplo con Firebase) y cambia una línea en src/servicios/index.js. Ver INTEGRACION.md.
//
// Reglas comunes:
// - Todas las funciones son async y devuelven objetos planos (serializables).
// - Montos: enteros en unidad menor (paise). ₹1,200 → 120000.
// - Fechas: texto ISO 8601 (new Date().toISOString()).
// - Errores esperados: lanzar ErrorApi con un `codigo` de CODIGOS_ERROR; la UI traduce el código.
// - Cambios en vivo: `suscribirse(fn)` avisa cuando cambian los datos (en Firebase: onSnapshot).

/**
 * @typedef {'es'|'en'|'hi'} Idioma
 * @typedef {'piso'|'hogar'|'amigos'|'pareja'} TipoGrupo
 * @typedef {'iguales'|'montos'|'porcentaje'} MetodoDivision
 * @typedef {'transferencia'|'efectivo'} MetodoPago   transferencia = transferencia o app de pagos (UPI, etc.)
 * @typedef {'por_confirmar'|'confirmado'|'rechazado'} EstadoPago
 * @typedef {'app'|'whatsapp'|'sms'} CanalRecordatorio
 *
 * @typedef {Object} Usuario
 * @property {string} id
 * @property {string} nombre
 * @property {string} correo         con el que inicia sesión
 * @property {string} celular        para que el grupo lo encuentre (no se usa para entrar)
 * @property {Idioma} idioma
 * @property {string} moneda         ISO 4217. Moneda por defecto de los grupos que crea y moneda en la que COBRA
 *                                   cuando un grupo unifica saldos en varias monedas (flujo G).
 * @property {boolean} premium
 *
 * @typedef {Object} Presupuesto       flujo H. Montos en unidades menores de la moneda del grupo.
 * @property {number} total            límite del mes para todo el grupo
 * @property {Object<string, number>} porCategoria  límites opcionales, solo para las categorías que el grupo elija
 * @property {'total'|'suma'} modo     'total': se pone el total y se reparte; 'suma': el total es la suma de las categorías
 * @property {string} actualizadoPor   id de usuario
 * @property {string} actualizadoEn    ISO 8601
 *
 * @typedef {Object} Aviso             flujo I
 * @property {string} id               estable: el mismo evento siempre da el mismo id (para marcar leído y no repetir el push)
 * @property {string} tipo             gasto_nuevo | pago_por_confirmar | recordar_confirmar | pago_confirmado | pago_marcado | pago_rechazado | recordatorio_cobro | presupuesto_cerca | presupuesto_limite | saldos_unificados
 * @property {string} categoria        gastos | pagos | recordatorios | presupuesto | grupo
 * @property {string} grupoId
 * @property {string} grupoNombre
 * @property {string} fecha            ISO 8601
 * @property {string|null} actorNombre quien hizo la acción
 * @property {Object} datos            montos en unidades menores + moneda
 * @property {string} ruta             pantalla a la que lleva al tocarlo
 * @property {boolean} leido
 * @property {boolean} alTelefono      false si la persona apagó esa categoría (igual queda en la bandeja)
 *
 * @typedef {Object} Grupo
 * @property {string} id
 * @property {string} nombre
 * @property {TipoGrupo} tipo
 * @property {string} moneda           ISO 4217, p. ej. 'INR'. Se elige al crear el grupo; es la moneda por defecto de sus gastos.
 * @property {Usuario[]} miembros      (solo id, nombre, idioma, moneda)
 * @property {{id: string, nombre: string|null, salio: true, eliminado: boolean}[]} exMiembros   flujo K: salieron o borraron su cuenta; sus gastos siguen en el historial
 * @property {Presupuesto|null} presupuesto  flujo H: opcional; null = el grupo no usa presupuesto (es lo de por defecto)
 * @property {string} codigo           6 caracteres sin 0/O/1/I/L
 * @property {string} creadoPor
 * @property {string} creadoEn
 *
 * @typedef {Object} Gasto
 * @property {string} id
 * @property {string} grupoId
 * @property {string} descripcion
 * @property {string} categoria        clave de CATEGORIAS (src/componentes/iconos.js)
 * @property {number} monto            en `moneda`
 * @property {string} moneda           ISO 4217 en que se pagó. Si falta, es la del grupo.
 * @property {Cambio} cambio           tasas del día en que se agregó (las pone el backend, no el teléfono)
 * @property {string} pagadoPor        id de usuario
 * @property {MetodoDivision} metodo
 * @property {Object<string, number>} partes   cuánto le toca a cada participante; suma = monto
 * @property {boolean} recurrente
 * @property {string} [comprobanteUri] foto del recibo (Premium)
 * @property {string} fecha
 * @property {string} creadoPor
 * @property {{por: string, fecha: string, campos: string[]}[]} [historial]   flujo J: cada edición (campos: monto, moneda, descripcion, categoria, pagadoPor, division, recurrente)
 * @property {{por: string, fecha: string}} [borrado]   flujo J: no se elimina; sale del balance y se ve como borrado
 *
 * @typedef {Object} Pago               saldo entre dos personas, por fuera de la app (sin datos bancarios)
 * @property {string} id
 * @property {string} grupoId
 * @property {string} de               quien paga
 * @property {string} para             quien recibe
 * @property {number} monto
 * @property {string|null} moneda      en grupos con varias monedas: la de quien cobra. null = la del grupo
 * @property {MetodoPago} metodo
 * @property {string} [comprobanteUri] OBLIGATORIO si metodo = 'transferencia'
 * @property {EstadoPago} estado
 * @property {'pagador'|'receptor'} marcadoPor   «Ya pagué» (pagador) o «Me pagaron» (receptor → confirmado directo)
 * @property {string} creadoEn
 * @property {string} [resueltoEn]
 * @property {string[]} recordatorios  fechas ISO de recordatorios enviados
 *
 * @typedef {Object} Cambio             foto de tasas de un día (ver src/logica/cambio.js)
 * @property {string} fecha            'AAAA-MM-DD'
 * @property {string} base             moneda pivote
 * @property {Object<string, number>} tasas   1 base = x de cada moneda
 *
 * @typedef {Object} Unificacion        cierre de un grupo con varias monedas (flujo G)
 * @property {string} id
 * @property {string} grupoId
 * @property {string} fecha
 * @property {string} por              quien tocó «Unificar saldos»
 * @property {string[]} gastosIds      gastos que entraron; los siguientes quedan para otra unificación
 * @property {{de: string, para: string, monto: number, moneda: string}[]} deudas   en la moneda de quien cobra; no cambian
 *
 * @typedef {Object} ResumenMes
 * @property {string} mes              'AAAA-MM'
 * @property {number} total
 * @property {{categoria: string, monto: number}[]} porCategoria
 * @property {{usuarioId: string, pagado: number}[]} porPersona
 * @property {number} cantidadGastos
 */

export const CODIGOS_ERROR = {
  CODIGO_INVALIDO: 'CODIGO_INVALIDO',           // código de grupo inexistente o vencido
  YA_ES_MIEMBRO: 'YA_ES_MIEMBRO',
  SUMA_NO_COINCIDE: 'SUMA_NO_COINCIDE',         // partes ≠ monto
  GRUPO_SIN_COMPANIA: 'GRUPO_SIN_COMPANIA',
  PAGO_EXCEDE_SALDO: 'PAGO_EXCEDE_SALDO',
  PAGO_YA_RESUELTO: 'PAGO_YA_RESUELTO',
  FALTA_COMPROBANTE: 'FALTA_COMPROBANTE',       // pago por transferencia sin comprobante
  REQUIERE_PREMIUM: 'REQUIERE_PREMIUM',
  RECORDATORIO_YA_ENVIADO: 'RECORDATORIO_YA_ENVIADO', // un recordatorio de cobro por persona en cada cierre (supuesto)
  SIN_CONEXION: 'SIN_CONEXION',
  GUARDADO_NO_DISPONIBLE: 'GUARDADO_NO_DISPONIBLE',
  NO_AUTORIZADO: 'NO_AUTORIZADO',
  CREDENCIALES_INVALIDAS: 'CREDENCIALES_INVALIDAS', // correo o contraseña incorrectos (no decir cuál, por seguridad)
  CORREO_EN_USO: 'CORREO_EN_USO',
  NADA_POR_UNIFICAR: 'NADA_POR_UNIFICAR',      // no hay gastos nuevos desde la última unificación
  DATOS_INVALIDOS: 'DATOS_INVALIDOS',          // p. ej. presupuesto sin límite total
  GASTO_BLOQUEADO: 'GASTO_BLOQUEADO',          // flujo J: el gasto ya entró en una unificación o participa alguien que salió
  CATEGORIA_EN_USO: 'CATEGORIA_EN_USO',        // flujo P: no se borra una categoría con gastos (como la app original); datos.cantidad
  CATEGORIA_REPETIDA: 'CATEGORIA_REPETIDA',    // flujo P: ya hay una categoría propia con ese nombre en el grupo
  CODIGO_VENCIDO: 'CODIGO_VENCIDO',            // flujo O: el código de Telegram pasó sus 10 minutos o ya se usó
};

export class ErrorApi extends Error {
  constructor(codigo, mensaje, datos) {
    super(mensaje ?? codigo);
    this.codigo = codigo;
    this.datos = datos; // detalle opcional, p. ej. { cantidad } en CATEGORIA_EN_USO
  }
}

/**
 * Funciones que debe exponer cualquier implementación de `api`.
 * (Lista de referencia; la simulación en src/servicios/mock/index.js las implementa todas.)
 *
 * Sesión
 *   obtenerSesion(): Promise<Usuario|null>
 *   crearCuenta({ nombre, correo, celular, contrasena, idioma }): Promise<Usuario>   // CORREO_EN_USO
 *   iniciarSesion({ correo, contrasena }): Promise<Usuario>   // CREDENCIALES_INVALIDAS
 *   recuperarContrasena(correo): Promise<void>     // siempre responde igual, exista o no la cuenta
 *   entrarConApple(): Promise<Usuario>             // solo iPhone
 *   entrarConGoogle(): Promise<Usuario>
 *   cerrarSesion(): Promise<void>
 *   actualizarIdioma(idioma): Promise<Usuario>
 *   actualizarMoneda(moneda): Promise<Usuario>    moneda por defecto para grupos nuevos
 *
 * Grupos (flujo A)
 *   listarGrupos(): Promise<Grupo[]>
 *   obtenerGrupo(grupoId): Promise<Grupo>
 *   obtenerBorradorGrupo(usuarioId): Promise<{ datos, persistido }|null>
 *   guardarBorradorGrupo(usuarioId, borrador): Promise<void> // null descarta; crearGrupo consume su borrador
 *   crearGrupo({ nombre, tipo, moneda }): Promise<Grupo>
 *   vistaPreviaCodigo(codigo): Promise<{ grupo: {id, nombre, tipo, cantidadMiembros}, invitadoPor: string, yaEresMiembro: boolean }>  // sin cuenta; yaEresMiembro → «Abrir el grupo»
 *   unirseConCodigo(codigo): Promise<Grupo>
 *   obtenerInvitacion(grupoId): Promise<{ codigo: string, enlace: string }>
 *
 * Gastos (flujo B y C)
 *   listarGastos(grupoId): Promise<Gasto[]>                // más reciente primero
 *   obtenerBorradorGasto(usuarioId, grupoId, gastoId?): Promise<{ datos, persistido }|null>
 *   guardarBorradorGasto(usuarioId, grupoId, gastoId, borrador): Promise<void> // null descarta; guardar un gasto consume su borrador
 *   agregarGasto(grupoId, datos): Promise<Gasto>           // valida SUMA_NO_COINCIDE
 *   eliminarGasto(gastoId): Promise<void>                  // usado por «Deshacer»
 *   leerRecibo(uri): Promise<{monto, descripcion, categoria, fecha}>  // Premium (OCR)
 *
 * Saldos y pagos (flujo D)
 *   listarPagos(grupoId): Promise<Pago[]>
 *   obtenerSaldoParaPago(grupoId, para, moneda?): Promise<{ monto: number, moneda: string }>
 *   registrarPago({ grupoId, para, monto, metodo, comprobanteUri }): Promise<Pago>   // «Ya pagué» → por_confirmar
 *   marcarMePagaron({ grupoId, de, monto }): Promise<Pago>                          // receptor → confirmado
 *     Ambos aceptan pagos parciales, pero nunca más de lo que se debe entre esas dos personas (la app ya lo impide;
 *     el backend debe rechazarlo con DATOS_INVALIDOS). Si no, al confirmarlo los saldos quedarían al revés.
 *   confirmarPago(pagoId): Promise<Pago>
 *   rechazarPago(pagoId): Promise<Pago>
 *   recordarConfirmacion(pagoId): Promise<Pago>
 *
 * Recordatorio de cobro (flujo E)
 *   enviarRecordatorioCobro({ grupoId, para, monto, canal }): Promise<{ enviadoEn, mensaje }>
 *     canal 'app' → notificación push; 'whatsapp'/'sms' → la app abre el mensaje listo (el backend solo registra)
 *   ultimoRecordatorioCobro({ grupoId, para }): Promise<{ enviadoEn } | null>
 *     el de este mes, si existe: la pantalla lo dice antes de que la persona escriba nada (uno por persona al mes)
 *
 * Resumen del mes (flujo C)
 *   obtenerResumenMes(grupoId, mes): Promise<ResumenMes>   // la UI lo muestra tras el video recompensado
 *
 * Varias monedas (flujo G) — para todos, no es Premium
 *   obtenerCambioHoy(): Promise<Cambio>                      // solo para el total aproximado
 *   listarUnificaciones(grupoId): Promise<Unificacion[]>
 *   unificarSaldos(grupoId): Promise<Unificacion>            // NADA_POR_UNIFICAR; avisa a todo el grupo
 *
 * Flujo H · Presupuesto del mes (opcional, por grupo; no cambia los saldos)
 *   guardarPresupuesto(grupoId, { total, porCategoria }): Promise<Presupuesto>  // DATOS_INVALIDOS si total ≤ 0
 *   quitarPresupuesto(grupoId): Promise<void>
 *   El progreso del mes se calcula en el cliente con src/logica/presupuesto.js (gastos del mes en la moneda del grupo).
 *   (agregarGasto acepta `moneda`; registrarPago y marcarMePagaron aceptan `moneda`)
 *
 * Flujo I · Notificaciones (preferencias de cada persona, no del grupo)
 *   listarNotificaciones(): Promise<Aviso[]>           // bandeja de los últimos 30 días, más reciente primero
 *   marcarNotificacionLeida(avisoId): Promise<void>
 *   marcarTodasLeidas(): Promise<void>
 *   obtenerPreferenciasAvisos(): Promise<{ categorias: Object<string, boolean>, permiso: 'sin_preguntar'|'concedido'|'denegado', pospuestoEn? }>
 *   guardarPreferenciasAvisos(categorias): Promise<Object<string, boolean>>   // gastos, pagos, recordatorios, presupuesto, grupo
 *   registrarPermisoAvisos('concedido'|'denegado'|'pospuesto'): Promise<...>  // + registrar el token de expo-notifications
 *   Quién recibe qué y adónde lleva cada aviso: src/logica/notificaciones.js (derivarAvisos). El push va en el idioma de quien lo recibe.
 *
 * Flujo J · Ver, editar y borrar un gasto (solo quien lo creó; cada cambio queda en el historial y avisa a todo el grupo)
 *   obtenerGasto(gastoId): Promise<Gasto>                  // incluye historial; también los borrados
 *   editarGasto(gastoId, datos): Promise<Gasto>            // SUMA_NO_COINCIDE, GASTO_BLOQUEADO, NO_AUTORIZADO si no lo creó
 *   borrarGasto(gastoId): Promise<void>                    // GASTO_BLOQUEADO, NO_AUTORIZADO si no lo creó; listarGastos ya no lo devuelve
 *   restaurarGasto(gastoId): Promise<void>                 // «Deshacer» del borrado
 *   Cuándo un gasto no se puede tocar: src/logica/miembros.js (motivoBloqueoGasto).
 *
 * Flujo K · Salir del grupo y eliminar la cuenta (se puede con saldos pendientes: las deudas se quedan en el grupo para cobrarlas después)
 *   salirDelGrupo(grupoId): Promise<void>                  // si era la última persona, el grupo se borra. Los pagos que esperaban su confirmación cuentan como hechos.
 *   listarPendientesCuenta(): Promise<{grupoId, nombre, moneda, neto, porMoneda, porConfirmar}[]>   // informativo
 *   eliminarCuenta(usuarioId): Promise<void>                // verifica sesión, elimina datos de la cuenta y conserva la referencia en el historial compartido.
 *   registrarPago hacia alguien que ya salió: queda confirmado (no puede confirmarlo) con su comprobante.
 *   Gastos y saldos por correo o PDF: se arman en el cliente (src/logica/exportar.js). En la app real, el correo puede llevar el PDF adjunto.
 *     Google Play exige además un enlace web para pedir el borrado sin la app. Firebase puede pedir volver a iniciar sesión (auth/requires-recent-login).
 *
 * Flujo L · Ajustes de la cuenta
 *   actualizarNombre(nombre): Promise<Usuario>             // DATOS_INVALIDOS si está vacío; el nombre nuevo se ve en todos sus grupos
 *   cambiarContrasena({ actual, nueva }): Promise<void>    // CREDENCIALES_INVALIDAS; Firebase: reauthenticateWithCredential + updatePassword
 *   actualizarTema('sistema'|'claro'|'oscuro'): Promise<Usuario>   // por defecto 'sistema' (brief, sección 7)
 *   obtenerAjustesCuenta(): Promise<{ conContrasena: boolean, telegram: { vinculadoEn } | null }>
 *
 * Premium · Flujo M (suscripción; RevenueCat + Google Play Billing en la app real)
 *   obtenerPremium(): Promise<{ activo: boolean }>
 *   Las compras y la restauración reales se conectan a la tienda en producción; la demo solo guarda su estado local.
 *   Cambiar de plan y cancelar: en Google Play (play.google.com/store/account/subscriptions), no en la app.
 *
 * Flujo O · Conectar Telegram (como la app original; solo Premium)
 *   generarCodigoTelegram(): Promise<{ codigo, expiraEn }>  // 8 caracteres, un solo uso, 10 minutos; REQUIERE_PREMIUM
 *   El bot consume el código con «/start CÓDIGO» (t.me/DividelaBot?start=CÓDIGO) y se desconecta con «/unlink».
 *   La app escucha el cambio (obtenerAjustesCuenta().telegram) para pasar a «Conectada».
 *
 * Flujo P · Categorías propias del grupo (las de Dividela no se tocan)
 *   crearCategoria(grupoId, { nombre, icono }): Promise<Categoria>          // CATEGORIA_REPETIDA, DATOS_INVALIDOS
 *   editarCategoria(grupoId, categoriaId, { nombre, icono }): Promise<Categoria>
 *   borrarCategoria(grupoId, categoriaId): Promise<void>                    // CATEGORIA_EN_USO (datos.cantidad) si tiene gastos; quita su límite del presupuesto
 *   Grupo.categoriasPropias: [{ id: 'cat_…', nombre, icono, creadaPor, creadaEn }]; Gasto.categoria puede ser una clave de Dividela o un id propio.
 *
 *
 * Cambios en vivo
 *   suscribirse(fn): () => void                            // devuelve la función para desuscribirse
 */
