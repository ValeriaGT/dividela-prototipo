// Datos de prueba del prototipo. Inventados: no vienen de usuarios reales.
// Escenario: piso compartido en Bangalore (segmento de entrada del brief) + un viaje de amigos
// + un viaje a Tailandia con gastos en varias monedas (flujo G). Las tasas son simuladas (tasas.js).
import { cambioDelDia } from './tasas';

const hace = (dias) => new Date(Date.now() - dias * 86400000).toISOString();

export function crearSemilla() {
  const usuarios = {
    u_ana: { id: 'u_ana', nombre: 'Ana', correo: 'ana@ejemplo.com', celular: '+91 90000 00001', idioma: 'es', moneda: 'INR', premium: false },
    u_bruno: { id: 'u_bruno', nombre: 'Bruno', correo: 'bruno@ejemplo.com', celular: '+91 90000 00002', idioma: 'en', moneda: 'EUR', premium: false }, // cobra en euros (flujo G)
    u_chetan: { id: 'u_chetan', nombre: 'Chetan', correo: 'chetan@ejemplo.com', celular: '+91 90000 00003', idioma: 'hi', moneda: 'INR', premium: true },
  };

  const grupos = {
    g_piso: {
      id: 'g_piso', nombre: 'Piso Koramangala', tipo: 'piso', moneda: 'INR',
      miembrosIds: ['u_ana', 'u_bruno', 'u_chetan'], codigo: 'K7P4QX', creadoPor: 'u_ana', creadoEn: hace(40),
    },
    g_goa: {
      id: 'g_goa', nombre: 'Viaje a Goa', tipo: 'amigos', moneda: 'INR',
      miembrosIds: ['u_ana', 'u_chetan'], codigo: 'GQA2ZE', creadoPor: 'u_chetan', creadoEn: hace(12),
    },
    g_tailandia: {
      id: 'g_tailandia', nombre: 'Viaje a Tailandia', tipo: 'amigos', moneda: 'THB',
      miembrosIds: ['u_ana', 'u_bruno', 'u_chetan'], codigo: 'TH8PKM', creadoPor: 'u_ana', creadoEn: hace(9),
    },
  };

  const igual = (monto, ids) => {
    const base = Math.floor(monto / ids.length); let resto = monto - base * ids.length;
    return Object.fromEntries(ids.map((id) => { const v = base + (resto > 0 ? 1 : 0); resto -= 1; return [id, v]; }));
  };
  const tres = ['u_ana', 'u_bruno', 'u_chetan'];
  const g = (id, grupoId, descripcion, categoria, monto, pagadoPor, ids, dias, recurrente = false) => ({
    id, grupoId, descripcion, categoria, monto, pagadoPor, metodo: 'iguales', partes: igual(monto, ids),
    recurrente, fecha: hace(dias), creadoPor: pagadoPor,
  });

  const gastos = [
    g('x1', 'g_piso', 'Arriendo de diciembre', 'arriendo', 4500000, 'u_ana', tres, 10, true),
    g('x2', 'g_piso', 'Luz (noviembre)', 'luz', 240000, 'u_bruno', tres, 8),
    g('x3', 'g_piso', 'Wifi', 'wifi', 99900, 'u_chetan', tres, 7, true),
    g('x4', 'g_piso', 'Mercado de la semana', 'mercado', 185000, 'u_ana', tres, 4),
    g('x5', 'g_piso', 'Cilindro de gas', 'gas', 110000, 'u_bruno', tres, 3),
    g('x6', 'g_piso', 'Señora de la limpieza', 'personal', 300000, 'u_chetan', tres, 2, true),
    g('x7', 'g_goa', 'Hostal 2 noches', 'alojamiento', 640000, 'u_chetan', ['u_ana', 'u_chetan'], 11),
    g('x8', 'g_goa', 'Cena en la playa', 'comida', 180000, 'u_ana', ['u_ana', 'u_chetan'], 10),
  ];
  // Viaje a Tailandia: cada gasto en la moneda en que se pagó, con el cambio de ese día.
  const viaje = (id, descripcion, categoria, monto, moneda, pagadoPor, dias) => ({
    ...g(id, 'g_tailandia', descripcion, categoria, monto, pagadoPor, tres, dias), moneda, cambio: cambioDelDia(hace(dias)),
  });
  gastos.push(
    viaje('t1', 'Seguro de viaje', 'otro', 9000, 'EUR', 'u_bruno', 8),
    viaje('t2', 'Hostal en Bangkok, 3 noches', 'alojamiento', 540000, 'THB', 'u_bruno', 7),
    viaje('t3', 'Cena en Chinatown', 'comida', 135000, 'THB', 'u_ana', 6),
    viaje('t4', 'Vuelo Bangkok–Phuket', 'viaje', 18000, 'USD', 'u_chetan', 5),
    viaje('t5', 'Tour en barco', 'entretenimiento', 360000, 'THB', 'u_ana', 3),
    viaje('t6', 'Taxi al hotel', 'transporte', 60000, 'THB', 'u_chetan', 2),
  );

  const pagos = [
    {
      id: 'p1', grupoId: 'g_piso', de: 'u_bruno', para: 'u_ana', monto: 500000, metodo: 'transferencia',
      comprobanteUri: null, comprobanteDemo: true, estado: 'por_confirmar', marcadoPor: 'pagador',
      creadoEn: hace(1), recordatorios: [],
    },
  ];

  // Credenciales de prueba (en la app real las maneja Firebase Auth; nunca se guardan contraseñas así).
  const credenciales = {
    'ana@ejemplo.com': { uid: 'u_ana', contrasena: 'demo1234' },
    'bruno@ejemplo.com': { uid: 'u_bruno', contrasena: 'demo1234' },
    'chetan@ejemplo.com': { uid: 'u_chetan', contrasena: 'demo1234' },
  };

  // Flujo I: Bruno y Chetan ya activaron los avisos; Ana todavía no, para probar la hoja que los pide.
  const avisos = { permisos: { u_bruno: { permiso: 'concedido' }, u_chetan: { permiso: 'concedido' } }, preferencias: {}, leidos: {}, leidosAntesDe: hace(2) }; // lo de antes de 2 días, ya leído

  return { usuarios, credenciales, grupos, gastos, pagos, sesion: null, recordatoriosCobro: [], unificaciones: [], avisos };
}
