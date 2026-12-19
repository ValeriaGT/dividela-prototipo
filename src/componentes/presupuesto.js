// Flujo H · Presupuesto del mes. El estado siempre va con texto e ícono (no solo color): «Vas bien», «Cerca del límite», «Pasado del límite».
import { View, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { color, espacio, radio } from '../tema';
import { formatearMonto, nombreMes } from '../logica/formato';
import { Texto, Icono, s } from './base';
import { iconoCategoria, nombreCategoria } from './gastos';

// Verde < 50 %, amarillo desde el 50 %, rojo al llegar al límite o pasarse (pedido de Valeria).
// Siempre con texto e ícono además del color.
const ESTADOS = () => ({
  bien: { icono: 'checkmark-circle', tinta: color.estadoExito, fondo: color.balanceTeDebenFondo, barra: color.presupuestoBien },
  cerca: { icono: 'alert-circle', tinta: color.presupuestoCercaTexto, fondo: color.presupuestoCercaFondo, barra: color.presupuestoCerca },
  limite: { icono: 'warning', tinta: color.estadoError, fondo: color.estadoErrorFondo, barra: color.estadoError },
  pasado: { icono: 'warning', tinta: color.estadoError, fondo: color.estadoErrorFondo, barra: color.estadoError },
});
export const estiloEstado = (estado) => ESTADOS()[estado] ?? ESTADOS().bien;
const mayuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);

/** Barra de progreso accesible (rol progressbar con valor en %). Si se pasa del límite, la barra queda llena. */
export function BarraPresupuesto({ gastado, limite, estado, etiqueta, alto = 8 }) {
  const pct = limite ? Math.min(100, (gastado / limite) * 100) : 0;
  return (
    <View accessibilityRole="progressbar" accessibilityLabel={etiqueta}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(limite ? (gastado / limite) * 100 : 0) }}
      style={{ height: alto, borderRadius: alto / 2, backgroundColor: color.bordeSutil, overflow: 'hidden' }}>
      <View style={{ width: `${pct}%`, height: '100%', borderRadius: alto / 2, backgroundColor: estiloEstado(estado).barra }} />
    </View>
  );
}

export function PildoraEstado({ estado, texto }) {
  const { t } = useTranslation();
  const e = estiloEstado(estado);
  return (
    <View style={[s.insignia, { backgroundColor: e.fondo, paddingVertical: 2 }]}>
      <Icono nombre={e.icono} tam={14} color={e.tinta} />
      <Texto variante="etiqueta" color={e.tinta}>{texto ?? t(`presupuesto.estado.${estado}`)}</Texto>
    </View>
  );
}

/** Línea de lo que queda: «Quedan ₹ 4.000» o «Se pasaron por ₹ 1.200». */
export function textoRestante(t, restante, idioma, moneda) {
  return restante >= 0
    ? t('presupuesto.quedan', { monto: formatearMonto(restante, idioma, moneda) })
    : t('presupuesto.sePasaron', { monto: formatearMonto(-restante, idioma, moneda) });
}

/**
 * Tarjeta del presupuesto en el grupo. Sin presupuesto: invitación discreta a definirlo (es opcional).
 * Con presupuesto: gastado de límite, barra, lo que queda y el estado. Toda la tarjeta abre el detalle.
 */
export function TarjetaPresupuesto({ progreso, moneda, onPress, onDefinir }) {
  const { t, i18n } = useTranslation();
  const idioma = i18n.language;
  if (!progreso) {
    return (
      <Pressable onPress={onDefinir} accessibilityRole="button" accessibilityLabel={`${t('presupuesto.definirTitulo')}. ${t('presupuesto.definirTexto')}`}
        style={({ focused, pressed }) => [s.tarjeta, { flexDirection: 'row', alignItems: 'center', gap: espacio[12], backgroundColor: pressed ? color.fondoSutil : color.fondoSuperficie }, focused && s.foco]}>
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: color.fondoMarca, alignItems: 'center', justifyContent: 'center' }}>
          <Icono nombre="wallet-outline" tam={20} color={color.accionPrimaria} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Texto variante="baseEnfasis">{t('presupuesto.definirTitulo')}</Texto>
          <Texto variante="pequeno" color={color.textoSecundario}>{t('presupuesto.definirTexto')}</Texto>
        </View>
        <Icono nombre="chevron-forward" tam={20} color={color.textoSecundario} />
      </Pressable>
    );
  }
  const mes = mayuscula(nombreMes(`${progreso.mes}-15T12:00:00`, idioma));
  const etiqueta = t('presupuesto.barra', { gastado: formatearMonto(progreso.gastado, idioma, moneda), limite: formatearMonto(progreso.total, idioma, moneda) });
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityHint={t('presupuesto.verDetalle')}
      style={({ focused, pressed }) => [s.tarjeta, { gap: espacio[8], backgroundColor: pressed ? color.fondoSutil : color.fondoSuperficie }, focused && s.foco]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: espacio[8] }}>
        <View style={{ flex: 1 }}>
          <Texto variante="baseEnfasis">{t('presupuesto.titulo')}</Texto>
          <Texto variante="leyenda" color={color.textoSecundario}>{mes}</Texto>
        </View>
        <Icono nombre="chevron-forward" tam={20} color={color.textoSecundario} />
      </View>
      <Texto variante="h3">
        {formatearMonto(progreso.gastado, idioma, moneda)}
        <Texto variante="pequeno" color={color.textoSecundario}>{` ${t('presupuesto.de', { limite: formatearMonto(progreso.total, idioma, moneda) })}`}</Texto>
      </Texto>
      <BarraPresupuesto gastado={progreso.gastado} limite={progreso.total} estado={progreso.estado} etiqueta={etiqueta} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: espacio[8], flexWrap: 'wrap' }}>
        <Texto variante="pequeno" color={progreso.restante < 0 ? color.estadoError : color.textoSecundario}>{textoRestante(t, progreso.restante, idioma, moneda)}</Texto>
        <PildoraEstado estado={progreso.estado} />
      </View>
    </Pressable>
  );
}

/** Fila de una categoría en el detalle: ícono, nombre, gastado de límite, barra y estado (si no va bien). */
export function FilaCategoriaPresupuesto({ fila, moneda }) {
  const { t, i18n } = useTranslation();
  const idioma = i18n.language;
  const nombre = nombreCategoria(fila.categoria, t);
  const conLimite = fila.limite != null;
  return (
    <View style={{ gap: espacio[8], paddingVertical: espacio[12], paddingHorizontal: espacio[16], backgroundColor: color.fondoSuperficie }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: espacio[12] }}>
        <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: color.fondoSutil, alignItems: 'center', justifyContent: 'center' }}>
          <Icono nombre={iconoCategoria(fila.categoria)} tam={18} color={color.textoSecundario} />
        </View>
        <Texto variante="baseEnfasis" style={{ flex: 1 }}>{nombre}</Texto>
        <Texto variante="etiqueta" color={color.textoSecundario} style={{ textAlign: 'right' }}>
          {conLimite
            ? t('presupuesto.deCorto', { gastado: formatearMonto(fila.gastado, idioma, moneda), limite: formatearMonto(fila.limite, idioma, moneda) })
            : formatearMonto(fila.gastado, idioma, moneda)}
        </Texto>
      </View>
      {conLimite && (
        <>
          <BarraPresupuesto gastado={fila.gastado} limite={fila.limite} estado={fila.estado}
            etiqueta={`${nombre}: ${t('presupuesto.barra', { gastado: formatearMonto(fila.gastado, idioma, moneda), limite: formatearMonto(fila.limite, idioma, moneda) })}`} />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: espacio[8] }}>
            <Texto variante="leyenda" color={fila.estado === 'pasado' ? color.estadoError : color.textoSecundario}>
              {`${t('presupuesto.usado', { pct: fila.pct })} · ${textoRestante(t, fila.limite - fila.gastado, idioma, moneda)}`}
            </Texto>
            {fila.estado !== 'bien' && <PildoraEstado estado={fila.estado} />}
          </View>
        </>
      )}
    </View>
  );
}

/** Aviso al agregar un gasto (en texto, no un «⚠» suelto como en la app actual). */
export function AvisoPresupuesto({ aviso, moneda }) {
  const { t, i18n } = useTranslation();
  if (!aviso) return null;
  const e = estiloEstado(aviso.estado);
  const idioma = i18n.language;
  const datos = { categoria: aviso.categoria ? nombreCategoria(aviso.categoria, t) : '', pct: aviso.pct,
    despues: formatearMonto(aviso.despues, idioma, moneda), limite: formatearMonto(aviso.limite, idioma, moneda) };
  const clave = `presupuesto.aviso.${aviso.alcance}_${aviso.estado}`;
  return (
    <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', gap: espacio[8], padding: espacio[12], borderRadius: radio.m, backgroundColor: e.fondo }}>
      <Icono nombre={e.icono} tam={20} color={e.tinta} />
      <Texto variante="pequeno" color={color.textoPrincipal} style={{ flex: 1 }}>{t(clave, datos)}</Texto>
    </View>
  );
}
