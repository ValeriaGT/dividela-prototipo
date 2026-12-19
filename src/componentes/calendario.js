// Calendario de rango (filtro «Fecha» de la lista de gastos). JS puro, sin librerías nativas.
// Toque 1 = primer día; toque 2 = último día (si es anterior, se invierten). Un tercer toque empieza otro rango.
// Los días con gastos llevan un punto; los días futuros no se pueden elegir.
import { useState } from 'react';
import { View, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { color, espacio, radio } from '../tema';
import { formatearFecha } from '../logica/formato';
import { claveDia, deClave } from '../logica/filtros';
import { Texto, Icono, s } from './base';

// [SUPUESTO] La semana empieza el lunes en español y el domingo en inglés/hindi (calendarios habituales en India).
const INICIO_SEMANA = { es: 1, en: 0, hi: 0 };
const CELDA = 40;
const primeroDelMes = (d) => new Date(d.getFullYear(), d.getMonth(), 1, 12);

function BotonMes({ icono, etiqueta, onPress, deshabilitado }) {
  return (
    <Pressable onPress={onPress} disabled={deshabilitado} accessibilityRole="button" accessibilityLabel={etiqueta}
      accessibilityState={{ disabled: !!deshabilitado }} hitSlop={4}
      style={({ focused, pressed }) => [{ width: 40, height: 40, borderRadius: radio.completo, alignItems: 'center', justifyContent: 'center',
        backgroundColor: pressed ? color.fondoSutil : 'transparent' }, focused && s.foco]}>
      <Icono nombre={icono} tam={20} color={deshabilitado ? color.textoDeshabilitado : color.textoPrincipal} />
    </Pressable>
  );
}

export function CalendarioRango({ desde, hasta, onCambio, marcados = new Set(), mesInicial }) {
  const { t, i18n } = useTranslation();
  const idioma = i18n.language;
  const hoy = claveDia(new Date());
  const [mes, setMes] = useState(() => primeroDelMes(mesInicial ? (mesInicial.length === 10 ? deClave(mesInicial) : new Date(mesInicial)) : new Date()));
  const esMesActual = claveDia(mes).slice(0, 7) === hoy.slice(0, 7);
  const mover = (n) => setMes((m) => new Date(m.getFullYear(), m.getMonth() + n, 1, 12));

  const inicio = INICIO_SEMANA[idioma] ?? 1;
  // Encabezados L M X… a partir de un lunes conocido (5 ene 2026).
  const dias = Array.from({ length: 7 }, (_, i) => new Date(2026, 0, 5 + ((inicio + 6 + i) % 7), 12));
  const huecos = (mes.getDay() - inicio + 7) % 7;
  const totalDias = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate();
  const celdas = [...Array(huecos).fill(null), ...Array.from({ length: totalDias }, (_, i) => new Date(mes.getFullYear(), mes.getMonth(), i + 1, 12))];
  while (celdas.length % 7) celdas.push(null);

  const fin = hasta ?? desde;
  const tocar = (k) => {
    if (!desde || hasta) return onCambio(k, null);
    if (k < desde) return onCambio(k, desde);
    return onCambio(desde, k);
  };

  return (
    <View style={{ borderWidth: 1, borderColor: color.bordeSutil, borderRadius: radio.m, padding: espacio[8], gap: espacio[4] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <BotonMes icono="chevron-back" etiqueta={t('filtros.mesAnterior')} onPress={() => mover(-1)} />
        <Texto variante="baseEnfasis" accessibilityRole="header" accessibilityLiveRegion="polite">
          {(() => { const n = formatearFecha(mes.toISOString(), idioma, { month: 'long', year: 'numeric' }); return n.charAt(0).toUpperCase() + n.slice(1); })()}
        </Texto>
        <BotonMes icono="chevron-forward" etiqueta={t('filtros.mesSiguiente')} onPress={() => mover(1)} deshabilitado={esMesActual} />
      </View>

      <View style={{ flexDirection: 'row' }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {dias.map((d) => (
          <View key={d.getDay()} style={{ flex: 1, alignItems: 'center', paddingVertical: espacio[4] }}>
            <Texto variante="leyenda" color={color.textoSecundario}>{formatearFecha(d.toISOString(), idioma, { weekday: 'narrow' }).toUpperCase()}</Texto>
          </View>
        ))}
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {celdas.map((d, i) => {
          if (!d) return <View key={`v${i}`} style={{ width: `${100 / 7}%`, height: CELDA }} />;
          const k = claveDia(d);
          const futuro = k > hoy;
          const esInicio = k === desde;
          const esFin = k === fin;
          const dentro = desde && k >= desde && k <= fin;
          const extremo = esInicio || esFin;
          const conBanda = dentro && desde !== fin; // banda solo si el rango tiene más de un día
          return (
            <Pressable key={k} onPress={() => tocar(k)} disabled={futuro} accessibilityRole="button"
              accessibilityLabel={`${formatearFecha(d.toISOString(), idioma, { weekday: 'long', day: 'numeric', month: 'long' })}${marcados.has(k) ? `, ${t('filtros.conGastos')}` : ''}`}
              accessibilityState={{ selected: !!dentro, disabled: futuro }}
              style={({ focused }) => [{ width: `${100 / 7}%`, height: CELDA, alignItems: 'center', justifyContent: 'center' }, focused && s.foco]}>
              {conBanda && (
                <View style={{ position: 'absolute', top: 2, bottom: 2, left: esInicio ? '50%' : 0, right: esFin ? '50%' : 0, backgroundColor: color.accionSecundaria,
                  // la banda se redondea donde la semana corta el rango
                  borderTopLeftRadius: i % 7 === 0 ? 18 : 0, borderBottomLeftRadius: i % 7 === 0 ? 18 : 0,
                  borderTopRightRadius: i % 7 === 6 ? 18 : 0, borderBottomRightRadius: i % 7 === 6 ? 18 : 0 }} />
              )}
              <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center',
                backgroundColor: extremo ? color.accionPrimaria : 'transparent',
                borderWidth: k === hoy && !extremo ? 1 : 0, borderColor: color.bordeControl }}>
                <Texto variante={extremo ? 'etiqueta' : 'pequeno'}
                  color={extremo ? color.textoSobreColor : futuro ? color.textoDeshabilitado : dentro ? color.accionSecundariaTexto : color.textoPrincipal}>
                  {d.getDate()}
                </Texto>
                {marcados.has(k) && (
                  <View style={{ position: 'absolute', bottom: 4, width: 4, height: 4, borderRadius: 2,
                    backgroundColor: extremo ? color.textoSobreColor : color.accionPrimaria }} />
                )}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
