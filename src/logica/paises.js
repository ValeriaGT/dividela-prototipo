// Códigos de país para el celular. India primero (mercado inicial del brief); el resto se ordena por nombre.
// min/max = dígitos del número nacional de celular, sin el código de país.
// [SUPUESTO] Longitudes de referencia para el prototipo. En producción validar con libphonenumber-js.
export const PAISES = [
  { iso: 'IN', codigo: '91', nombre: 'India', min: 10, max: 10 },
  { iso: 'AE', codigo: '971', nombre: 'United Arab Emirates', min: 9, max: 9 },
  { iso: 'AR', codigo: '54', nombre: 'Argentina', min: 10, max: 11 },
  { iso: 'AU', codigo: '61', nombre: 'Australia', min: 9, max: 9 },
  { iso: 'BD', codigo: '880', nombre: 'Bangladesh', min: 10, max: 10 },
  { iso: 'BO', codigo: '591', nombre: 'Bolivia', min: 8, max: 8 },
  { iso: 'BR', codigo: '55', nombre: 'Brazil', min: 10, max: 11 },
  { iso: 'CA', codigo: '1', nombre: 'Canada', min: 10, max: 10 },
  { iso: 'CL', codigo: '56', nombre: 'Chile', min: 9, max: 9 },
  { iso: 'CO', codigo: '57', nombre: 'Colombia', min: 10, max: 10 },
  { iso: 'CR', codigo: '506', nombre: 'Costa Rica', min: 8, max: 8 },
  { iso: 'DE', codigo: '49', nombre: 'Germany', min: 10, max: 11 },
  { iso: 'DO', codigo: '1', nombre: 'Dominican Republic', min: 10, max: 10 },
  { iso: 'EC', codigo: '593', nombre: 'Ecuador', min: 9, max: 9 },
  { iso: 'ES', codigo: '34', nombre: 'Spain', min: 9, max: 9 },
  { iso: 'FR', codigo: '33', nombre: 'France', min: 9, max: 9 },
  { iso: 'GB', codigo: '44', nombre: 'United Kingdom', min: 10, max: 10 },
  { iso: 'GT', codigo: '502', nombre: 'Guatemala', min: 8, max: 8 },
  { iso: 'IT', codigo: '39', nombre: 'Italy', min: 9, max: 10 },
  { iso: 'LK', codigo: '94', nombre: 'Sri Lanka', min: 9, max: 9 },
  { iso: 'MX', codigo: '52', nombre: 'Mexico', min: 10, max: 10 },
  { iso: 'NP', codigo: '977', nombre: 'Nepal', min: 10, max: 10 },
  { iso: 'PA', codigo: '507', nombre: 'Panama', min: 8, max: 8 },
  { iso: 'PE', codigo: '51', nombre: 'Peru', min: 9, max: 9 },
  { iso: 'PK', codigo: '92', nombre: 'Pakistan', min: 10, max: 10 },
  { iso: 'PY', codigo: '595', nombre: 'Paraguay', min: 9, max: 9 },
  { iso: 'SG', codigo: '65', nombre: 'Singapore', min: 8, max: 8 },
  { iso: 'TH', codigo: '66', nombre: 'Thailand', min: 9, max: 9 },
  { iso: 'US', codigo: '1', nombre: 'United States', min: 10, max: 10 },
  { iso: 'UY', codigo: '598', nombre: 'Uruguay', min: 8, max: 8 },
  { iso: 'VE', codigo: '58', nombre: 'Venezuela', min: 10, max: 10 },
];
export const PAIS_INICIAL = 'IN';
export const paisPorIso = (iso) => PAISES.find((p) => p.iso === iso) ?? PAISES[0];

const LOCALE = { es: 'es', en: 'en', hi: 'hi' };
/** Nombre del país en el idioma de la app; si el teléfono no tiene Intl.DisplayNames, queda en inglés. */
export function nombrePais(p, idioma = 'es') {
  try { return new Intl.DisplayNames([LOCALE[idioma] ?? 'en'], { type: 'region' }).of(p.iso) ?? p.nombre; } catch { return p.nombre; }
}
/** Bandera con los indicadores regionales de Unicode (se ve en Android, iOS y web). */
export const bandera = (iso) => String.fromCodePoint(...[...iso].map((c) => 0x1f1a5 + c.charCodeAt(0)));

export const soloDigitos = (v) => v.replace(/\D/g, '');
export const celularValido = (p, numero) => { const n = soloDigitos(numero).length; return n >= p.min && n <= p.max; };
/** Se guarda en formato internacional: «+57 3001234567». */
export const celularCompleto = (p, numero) => `+${p.codigo} ${soloDigitos(numero)}`;
