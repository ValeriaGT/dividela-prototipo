// Formato de montos y fechas según el idioma.
// Los montos se guardan SIEMPRE como enteros en la unidad menor (paise para INR, centavos para USD): 1,200.50 → 120050.
// Cada monto va con su moneda: la del gasto (gasto.moneda), la del pago o, por defecto, la del grupo.

const LOCALE = { es: 'es-CO', en: 'en-IN', hi: 'hi-IN' };

/**
 * Monedas que se pueden elegir. [SUPUESTO] La lista es una propuesta: se define con el cliente.
 * Todas tienen 2 decimales, así que el monto se guarda en centésimos (×100) sin importar la moneda.
 */
export const MONEDAS = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'COP', 'MXN', 'THB']; // THB: viaje a Tailandia de la demo (flujo G)

// USD, COP y MXN comparten «$»: para no confundirlas, solo INR, EUR y GBP usan el símbolo corto.
const SIMBOLO_CORTO = new Set(['INR', 'EUR', 'GBP', 'THB']);
const opcionesMoneda = (moneda) => ({ style: 'currency', currency: moneda, currencyDisplay: SIMBOLO_CORTO.has(moneda) ? 'narrowSymbol' : 'symbol' });

/** Símbolo de la moneda en el idioma de la persona (para el campo de monto). */
export function simboloMoneda(moneda = 'INR', idioma = 'es') {
  try {
    return new Intl.NumberFormat(`${LOCALE[idioma] ?? 'en-IN'}-u-nu-latn`, opcionesMoneda(moneda)).formatToParts(0).find((p) => p.type === 'currency')?.value ?? moneda;
  } catch {
    return moneda;
  }
}

/**
 * El idioma decide los separadores (lakhs en en/hi: ₹1,00,000; puntos en es) y la moneda decide el símbolo.
 * Son independientes: alguien en español puede llevar un grupo en rupias.
 */
export function formatearMonto(unidadesMenores, idioma = 'es', moneda = 'INR') {
  const valor = unidadesMenores / 100;
  const decimales = Number.isInteger(valor) ? 0 : 2;
  try {
    // Dígitos occidentales también en hindi: está [POR DECIDIR] en el brief.
    return new Intl.NumberFormat(`${LOCALE[idioma] ?? 'en-IN'}-u-nu-latn`, {
      ...opcionesMoneda(moneda), minimumFractionDigits: decimales, maximumFractionDigits: decimales,
    }).format(valor);
  } catch {
    return `${moneda} ${valor.toFixed(decimales)}`;
  }
}

/** Unidades menores → texto para un campo editable, con el decimal del idioma y sin separador de miles («10117,32» en español). */
export function montoATexto(unidadesMenores, idioma = 'es') {
  if (!unidadesMenores) return '';
  const txt = unidadesMenores % 100 === 0 ? String(unidadesMenores / 100) : (unidadesMenores / 100).toFixed(2);
  return idioma === 'es' ? txt.replace('.', ',') : txt;
}

/** Convierte lo que escribe la persona ("1,200.5" o "1200,5") a unidades menores. */
export function leerMonto(texto) {
  if (!texto) return 0;
  let limpio = String(texto).replace(/[^\d.,]/g, '');
  const ultimo = Math.max(limpio.lastIndexOf('.'), limpio.lastIndexOf(','));
  if (ultimo >= 0 && limpio.length - ultimo - 1 <= 2) {
    limpio = limpio.slice(0, ultimo).replace(/[.,]/g, '') + '.' + limpio.slice(ultimo + 1);
  } else {
    limpio = limpio.replace(/[.,]/g, '');
  }
  const n = Number(limpio);
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}

export function formatearFecha(iso, idioma = 'es', opciones = { day: 'numeric', month: 'short' }) {
  try {
    return new Intl.DateTimeFormat(`${LOCALE[idioma] ?? 'en-IN'}-u-nu-latn`, opciones).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export function nombreMes(iso, idioma = 'es') {
  return formatearFecha(iso, idioma, { month: 'long', year: 'numeric' });
}

export function iniciales(nombre = '') {
  // Ignora palabras que no empiezan con letra, como «(salió)» o «(left)».
  return nombre.trim().split(/\s+/).filter((p) => /^\p{L}/u.test(p))
    .slice(0, 2).map((p) => p[0].toUpperCase()).join('');
}

/** «₹ (INR)»: para nombrar una moneda dentro de una frase sin depender de mayúsculas ni del idioma. */
export const etiquetaMoneda = (moneda, idioma = 'es') => `${simboloMoneda(moneda, idioma)} (${moneda})`;
