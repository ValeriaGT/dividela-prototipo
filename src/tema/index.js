// Tema de Dividela: convierte tokens.json (exportado del Figma) en un objeto listo para StyleSheet.
// Uso: import { color, espacio, radio, estiloTexto } from '../tema';
import { Platform } from 'react-native';
import tokens from './tokens.json';

const p = tokens.primitivos;

/**
 * Colores semánticos. Nombres en camelCase: color.textoPrincipal, color.balanceDebes, etc.
 * Es un objeto vivo: aplicarEsquema('oscuro') cambia sus valores en el mismo objeto, así que todo lo que
 * lee `color.x` al pintarse toma el tema nuevo en el siguiente render (ver estado/tema.js).
 */
export const color = {};
const camel = (s) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '')
    .split(/[\/\s]+/).map((w, i) => (i === 0 ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1).toLowerCase())).join('');
const PALETAS = { claro: tokens.color, oscuro: tokens.colorOscuro };
let esquemaActual = 'claro';
const oyentes = new Set();

/** Cambia el esquema de color ('claro' | 'oscuro'). Avisa a quien armó estilos fuera de un render (componentes/base.js). */
export function aplicarEsquema(esquema) {
  esquemaActual = esquema === 'oscuro' ? 'oscuro' : 'claro';
  for (const [nombre, primitivo] of Object.entries(PALETAS[esquemaActual])) color[camel(nombre)] = p[primitivo];
  const degradados = esquemaActual === 'oscuro' ? tokens.degradadosOscuro : tokens.degradados;
  degradado.naranja = degradados['Marca/Degradado naranja'];
  degradado.azul = degradados['Marca/Degradado azul'];
  oyentes.forEach((fn) => fn(esquemaActual));
}
export const esquema = () => esquemaActual;
export const esOscuro = () => esquemaActual === 'oscuro';
/** Para estilos armados una sola vez (fuera de un componente): se vuelven a armar al cambiar el tema. */
export function alCambiarEsquema(fn) { oyentes.add(fn); return () => oyentes.delete(fn); }
// color.fondoBase, color.textoPrincipal, color.accionPrimaria, color.balanceDebes, color.premiumTexto…

// También vivo: en oscuro el degradado azul arranca en Azul/700, porque Azul/950 se pierde contra el fondo.
export const degradado = {};
aplicarEsquema('claro');
export const espacio = tokens.espacio;
export const radio = { s: tokens.radio.S, m: tokens.radio.M, l: tokens.radio.L, completo: tokens.radio.Completo };
export const areaTactil = tokens.tamaño.areaTactil;

/**
 * Familias por escritura. Barlow y Momo no tienen devanagari: en hindi se usa Noto Sans Devanagari
 * y se sube el interlineado ~20 % para que no se corten las vocales (brief, sección 8).
 * Los montos siempre van en Barlow: Momo no tiene un ₹ propio.
 */
const familias = {
  latino: {
    titulos: { '400': 'MomoTrustDisplay_400Regular' },
    cuerpo: { '400': 'Barlow_400Regular', '500': 'Barlow_500Medium', '600': 'Barlow_600SemiBold', '700': 'Barlow_700Bold' },
  },
  devanagari: {
    titulos: { '400': 'NotoSansDevanagari_600SemiBold' },
    cuerpo: { '400': 'NotoSansDevanagari_400Regular', '500': 'NotoSansDevanagari_500Medium', '600': 'NotoSansDevanagari_600SemiBold', '700': 'NotoSansDevanagari_700Bold' },
  },
};
const montos = { '600': 'Barlow_600SemiBold', '700': 'Barlow_700Bold' };

export const medidaTexto = (px) => Platform.OS === 'web' ? `${px / 16}rem` : px;

export function estiloTexto(variante, idioma = 'es') {
  const t = tokens.texto[variante] ?? tokens.texto.base;
  const escritura = idioma === 'hi' ? 'devanagari' : 'latino';
  const fontFamily = t.familia === 'montos' ? montos[t.peso] : familias[escritura][t.familia][t.peso];
  const factor = escritura === 'devanagari' && t.familia !== 'montos' ? 1.2 : 1;
  return {
    fontFamily,
    fontSize: medidaTexto(t.tamaño),
    lineHeight: medidaTexto(Math.round(t.interlineado * factor)),
    letterSpacing: t.espaciado ?? 0,
  };
}
