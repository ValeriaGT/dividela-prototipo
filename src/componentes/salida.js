// Piezas compartidas por «Salir del grupo» y «Eliminar cuenta» (flujo K).
import { View } from 'react-native';
import { color, espacio } from '../tema';
import { formatearMonto } from '../logica/formato';
import { Texto, Icono } from './base';

/** Líneas de lo que falta saldar: «Debes ₹ 500», «Te deben € 20», «1 pago por confirmar». */
export function lineasPendientes(t, idioma, p, moneda) {
  const monto = (v, m) => formatearMonto(Math.abs(v), idioma, m);
  const l = [];
  if (p.neto < 0) l.push(t('salir.debes', { monto: monto(p.neto, moneda) }));
  if (p.neto > 0) l.push(t('salir.teDeben', { monto: monto(p.neto, moneda) }));
  for (const [m, v] of Object.entries(p.porMoneda ?? {})) l.push(t(v < 0 ? 'salir.debes' : 'salir.teDeben', { monto: monto(v, m) }));
  if (p.porConfirmar > 0) l.push(t('salir.porConfirmar', { count: p.porConfirmar }));
  return l;
}

/** Ícono + texto, para listar qué pasa al salir o al borrar la cuenta. */
export function Punto({ icono, texto, tinta = color.textoSecundario }) {
  return (
    <View style={{ flexDirection: 'row', gap: espacio[12], alignItems: 'flex-start' }}>
      <Icono nombre={icono} tam={20} color={tinta} />
      <Texto style={{ flex: 1 }}>{texto}</Texto>
    </View>
  );
}
