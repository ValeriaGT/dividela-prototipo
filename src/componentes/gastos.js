// Componentes de gastos y balances (Figma › Componentes).
import { useId, useState } from 'react';
import { View, Pressable, TextInput, Platform } from 'react-native';
import { useTranslation } from 'react-i18next';
import { areaTactil, color, espacio, radio, estiloTexto, medidaTexto } from '../tema';
import { formatearFecha, formatearMonto, MONEDAS, simboloMoneda } from '../logica/formato';
import { CalendarioRango } from './calendario';
import { categoriasConGastos, diasConGastos, filtrarGastos, FILTROS_INICIALES, contarFiltros, deClave,
  filtrarActividad, FILTROS_ACTIVIDAD, TIPOS_ACTIVIDAD, contarFiltrosActividad } from '../logica/filtros';
import { useMonto } from '../estado/moneda';
import { efectoGastoPara } from '../logica/balances';
import { nombreDeLista } from '../logica/miembros';
import { categoriaPropia } from '../logica/categorias';
import { Texto, Icono, Ayuda, Boton, Casilla, Avatar, ControlSegmentado, GrupoRadios, Radio, s } from './base';
import { HojaInferior } from './sistema';

/** Categorías: 6 de la app actual + 8 de pisos compartidos (brief 4.2) + 2 de viajes (brief 6.2). */
export const CATEGORIAS = {
  mercado: 'cart-outline', comida: 'restaurant-outline', transporte: 'car-outline', hogar: 'home-outline',
  entretenimiento: 'film-outline', otro: 'ellipsis-horizontal-circle-outline',
  arriendo: 'key-outline', luz: 'bulb-outline', wifi: 'wifi-outline', agua: 'water-outline', gas: 'flame-outline',
  personal: 'sparkles-outline', mantenimiento: 'construct-outline', deposito: 'wallet-outline',
  viaje: 'airplane-outline', alojamiento: 'bed-outline',
};
/** Orden sugerido por tipo de grupo: el tipo cambia los valores por defecto, no la estructura. */
export const CATEGORIAS_POR_TIPO = {
  piso: ['arriendo', 'luz', 'wifi', 'agua', 'gas', 'mercado', 'personal', 'mantenimiento', 'deposito', 'comida', 'transporte', 'otro'],
  hogar: ['mercado', 'hogar', 'luz', 'agua', 'gas', 'wifi', 'personal', 'mantenimiento', 'transporte', 'comida', 'otro'],
  amigos: ['comida', 'viaje', 'alojamiento', 'transporte', 'entretenimiento', 'mercado', 'otro'],
  pareja: ['mercado', 'comida', 'hogar', 'arriendo', 'transporte', 'entretenimiento', 'viaje', 'otro'],
};

/** Las de Dividela según el tipo de grupo, y después las propias del grupo (flujo P), antes de «Otro». */
export function categoriasDeGrupo(grupo) {
  const base = CATEGORIAS_POR_TIPO[grupo?.tipo] ?? Object.keys(CATEGORIAS);
  const propias = (grupo?.categoriasPropias ?? []).map((c) => c.id);
  return [...base.filter((c) => c !== 'otro'), ...propias, 'otro'];
}
/** Ícono de cualquier categoría; si una propia se borró, el de «Otro». */
export const iconoCategoria = (c) => CATEGORIAS[c] ?? categoriaPropia(c)?.icono ?? CATEGORIAS.otro;
/** Nombre de cualquier categoría: las de Dividela se traducen; las propias se muestran como las escribió el grupo. */
export const nombreCategoria = (c, t) => (CATEGORIAS[c] ? t(`categorias.${c}`) : categoriaPropia(c)?.nombre ?? t('categorias.otro'));

// ---------- Campo de monto
export function CampoMonto({ valor, onCambio, ayuda, error, etiqueta, moneda, onMoneda, inputRef }) {
  const idAyuda = useId();
  const { t } = useTranslation();
  const { simbolo, moneda: actual } = useMonto(moneda);
  const [foco, setFoco] = useState(false);
  return (
    <View style={{ gap: espacio[4] }}>
      <Texto variante="etiqueta">{etiqueta}</Texto>
      <View style={[s.caja, { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: espacio[4], backgroundColor: color.fondoSuperficie },
        foco && { borderColor: color.bordeFoco, borderWidth: 2 }, error && { borderColor: color.estadoError, borderWidth: 2 }]}>
        {onMoneda ? (
          // Viajes (flujo G): la moneda se cambia desde el mismo campo, sin agregar pasos al gasto de siempre.
          <Pressable onPress={onMoneda} accessibilityRole="button" accessibilityLabel={`${t('viaje.moneda')}: ${t(`monedas.${actual}`)}`}
            style={({ focused }) => [{ flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: areaTactil, paddingHorizontal: espacio[8], borderRadius: radio.completo,
              backgroundColor: color.fondoSutil }, focused && s.foco]}>
            <Texto variante="h3" color={color.textoPrincipal}>{simbolo}</Texto>
            {/* El código solo si el símbolo no lo dice ya (US$ sí lo dice; $ o ฿ no). */}
            {!/[A-Za-z]/.test(simbolo) && <Texto variante="leyenda" color={color.textoSecundario}>{actual}</Texto>}
            <Icono nombre="chevron-down" tam={16} color={color.textoSecundario} />
          </Pressable>
        ) : <Texto variante="montoGrande" color={color.textoSecundario}>{simbolo}</Texto>}
        <TextInput ref={inputRef} value={valor} onChangeText={onCambio} keyboardType="decimal-pad" inputMode="decimal" placeholder="0"
          accessibilityLabel={etiqueta} accessibilityHint={error || ayuda} aria-invalid={!!error}
          aria-describedby={error || ayuda ? idAyuda : undefined} placeholderTextColor={color.textoMarcador}
          onFocus={() => setFoco(true)} onBlur={() => setFoco(false)}
          style={[estiloTexto('montoGrande'), { flexGrow: 1, flexShrink: 1, flexBasis: onMoneda ? medidaTexto(100) : 0, color: color.textoPrincipal, minWidth: 0 }, Platform.OS === 'web' && { outlineStyle: 'none' }]} />
      </View>
      <Ayuda texto={error || ayuda} error={!!error} id={idAyuda} />
    </View>
  );
}

// ---------- Tarjeta de balance: Te deben / Debes / Al día (flecha + texto, no solo color).
// Tarjeta centrada: antetítulo «TU BALANCE», monto grande, píldora con el estado y acción de contorno debajo.
export function MontosPorConfirmar({ porMoneda = {} }) {
  const { t, i18n } = useTranslation();
  const pendientes = Object.entries(porMoneda);
  if (!pendientes.length) return null;
  return (
    <View style={{ gap: espacio[4], borderRadius: radio.m, backgroundColor: color.balancePorConfirmarFondo, padding: espacio[12] }}>
      {pendientes.map(([moneda, monto]) => (
        <View key={moneda} style={s.fila4}>
          <Icono nombre="time-outline" tam={16} color={color.balancePorConfirmar} />
          <Texto variante="pequeno" color={color.balancePorConfirmar} style={{ flexShrink: 1 }}>
            {t('balance.porConfirmar', { monto: formatearMonto(monto, i18n.language, moneda) })}
          </Texto>
        </View>
      ))}
    </View>
  );
}

function MontoBalance({ neto, moneda, hayPendientes, style }) {
  const { t } = useTranslation();
  const { fm } = useMonto(moneda);
  const [icono, tinta, fondo] = neto > 0 ? ['arrow-down', color.balanceTeDeben, color.balanceTeDebenFondo]
    : neto < 0 ? ['arrow-up', color.balanceDebes, color.balanceDebesFondo]
    : ['checkmark', color.textoPrincipal, color.bordeSutil];
  const etiqueta = t(neto > 0 ? 'balance.porCobrar' : neto < 0 ? 'balance.porPagar'
    : hayPendientes ? 'balance.sinSaldoDisponible' : 'balance.alDiaPildora');
  const monto = fm(Math.abs(neto));
  return (
    <View style={[{ alignItems: 'center', minWidth: 0, gap: espacio[12] }, style]}>
      {!!moneda && <Texto variante="etiqueta" color={color.textoSecundario}>{moneda}</Texto>}
      <Texto variante="montoGrande" color={tinta} accessibilityLabel={`${etiqueta} ${monto}`}
        style={[{ textAlign: 'center', maxWidth: '100%' }, moneda && { fontSize: medidaTexto(32), lineHeight: medidaTexto(38) }]}>
        {monto}
      </Texto>
      <View style={[s.insignia, { alignSelf: 'center', gap: espacio[8], paddingVertical: 6, paddingHorizontal: espacio[16], backgroundColor: fondo }]}>
        <Icono nombre={icono} tam={18} color={neto ? tinta : color.textoSecundario} />
        <Texto variante="baseEnfasis" color={tinta} style={{ flexShrink: 1 }}>{etiqueta}</Texto>
      </View>
    </View>
  );
}

export function TarjetaBalance({ neto = 0, montos = [], porConfirmar = {}, titulo, subtitulo, children }) {
  const { t, i18n } = useTranslation();
  const antetitulo = i18n.language === 'hi' ? {} : { letterSpacing: 1.2, textTransform: 'uppercase' };
  return (
    <View style={{ backgroundColor: color.fondoSutil, borderRadius: radio.l, paddingVertical: espacio[24], paddingHorizontal: espacio[16], gap: espacio[12], alignItems: 'center' }}>
      <Texto variante="etiqueta" accessibilityRole="header" aria-level={2} color={color.textoSecundario}
        style={[antetitulo, { textAlign: 'center' }]}>{titulo ?? t('balance.titulo')}</Texto>
      {!!subtitulo && <Texto variante="pequeno" color={color.textoSecundario} style={{ textAlign: 'center' }}>{subtitulo}</Texto>}
      {montos.length > 0 ? (
        <View style={{ alignSelf: 'stretch', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: espacio[16] }}>
          {montos.map(({ moneda, neto }) => (
            <MontoBalance key={`${moneda}-${Math.sign(neto)}`} neto={neto} moneda={moneda}
              style={{ flexBasis: medidaTexto(144), flexGrow: 1, flexShrink: 1, maxWidth: '100%' }} />
          ))}
        </View>
      ) : <MontoBalance neto={neto} hayPendientes={Object.keys(porConfirmar).length > 0} />}
      <MontosPorConfirmar porMoneda={porConfirmar} />
      {children}
    </View>
  );
}

// ---------- Balance de los gastos que todavía se pueden unificar.
export function TarjetaBalanceMonedas({ titulo, porMoneda, aprox, monedaPersona, texto, notaCambio, accion }) {
  const { t, i18n } = useTranslation();
  const montos = Object.entries(porMoneda).map(([moneda, neto]) => ({ moneda, neto }));
  return (
    <TarjetaBalance titulo={titulo} montos={montos} subtitulo={!titulo ? t('viaje.porUnificar') : undefined}>
      <View style={{ alignSelf: 'stretch', gap: espacio[8] }}>
        {montos.length > 0 && !!aprox && (
          <Texto variante="pequeno" color={color.textoSecundario} style={{ textAlign: 'center' }}>
            {t(aprox < 0 ? 'viaje.aproxDebes' : 'viaje.aproxTeDeben', { monto: formatearMonto(Math.abs(aprox), i18n.language, monedaPersona) })}
          </Texto>
        )}
        {montos.length > 0 && !!notaCambio && <Texto variante="leyenda" color={color.textoSecundario} style={{ textAlign: 'center' }}>{notaCambio}</Texto>}
        {!!texto && <Texto variante="pequeno" color={color.textoSecundario} style={{ textAlign: 'center' }}>{texto}</Texto>}
        {accion}
      </View>
    </TarjetaBalance>
  );
}

// ---------- Fila de gasto
export function FilaGasto({ gasto, miembros, usuarioId, onPress }) {
  const { t, i18n } = useTranslation();
  const { fm } = useMonto(gasto.moneda);
  const efecto = efectoGastoPara(gasto, usuarioId);
  const pagador = nombreDeLista(miembros, gasto.pagadoPor, t); // incluye a quien salió del grupo (flujo K)
  const [etq, col] = efecto === null ? [t('fila.noParticipas'), color.textoSecundario]
    : efecto > 0 ? [t('balance.teDeben'), color.balanceTeDeben] : efecto < 0 ? [t('balance.debes'), color.balanceDebes] : [t('balance.alDia'), color.textoSecundario];
  const quien = gasto.pagadoPor === usuarioId ? t('fila.pagaste') : t('fila.pago', { nombre: pagador });
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined}
      style={{ flexDirection: 'row', alignItems: 'center', gap: espacio[12], minHeight: 72, paddingVertical: espacio[12], paddingHorizontal: espacio[16], backgroundColor: color.fondoSuperficie }}>
      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: color.fondoSutil, alignItems: 'center', justifyContent: 'center' }}>
        <Icono nombre={iconoCategoria(gasto.categoria)} tam={20} color={color.textoSecundario} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Texto variante="baseEnfasis" numberOfLines={1}>{gasto.descripcion}</Texto>
        <Texto variante="pequeno" color={color.textoSecundario} numberOfLines={1}>
          {quien} · {fm(gasto.monto)} · {formatearFecha(gasto.fecha, i18n.language)}{gasto.recurrente ? ` · ${t('fila.recurrente')}` : ''}
        </Texto>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 2 }}>
        <Texto variante="leyenda" color={col}>{etq}</Texto>
        <Texto variante="baseEnfasis" color={col}>{efecto ? fm(Math.abs(efecto)) : '—'}</Texto>
      </View>
    </Pressable>
  );
}

// ---------- Selector de miembros (fila con casilla)
export function FilaMiembro({ nombre, nombreAvatar, incluido, onCambio, derecha }) {
  const { t } = useTranslation();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: espacio[8], minHeight: 56,
      paddingVertical: espacio[4], paddingLeft: espacio[4], paddingRight: espacio[16], backgroundColor: color.fondoSuperficie }}>
      <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 150 }}>
        <Casilla marcada={incluido} onCambio={onCambio} etiqueta={nombre} mostrarEtiqueta
          inicio={<View aria-hidden importantForAccessibility="no-hide-descendants">
            <Avatar nombre={nombreAvatar ?? nombre} />
          </View>} />
      </View>
      <View style={{ marginLeft: 'auto', flexShrink: 1 }}>
        {incluido ? derecha : <Texto variante="baseEnfasis" color={color.textoSecundario}>{t('gasto.noParticipa')}</Texto>}
      </View>
    </View>
  );
}

// ---------- Selector de tipo de grupo
export const ICONO_TIPO = { piso: 'bed-outline', hogar: 'home-outline', amigos: 'people-outline', pareja: 'heart-outline' };
export function TarjetaTipoGrupo({ tipo, seleccionado, onPress }) {
  const { t } = useTranslation();
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ selected: seleccionado }}
      style={({ focused }) => [{ flexBasis: '47%', flexGrow: 1, padding: espacio[16], gap: espacio[8], borderRadius: radio.l,
        backgroundColor: seleccionado ? color.accionSecundaria : color.fondoSuperficie, borderWidth: seleccionado ? 2 : 1,
        borderColor: seleccionado ? color.accionPrimaria : color.bordeControl }, focused && s.foco]}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Icono nombre={ICONO_TIPO[tipo]} tam={28} color={seleccionado ? color.accionSecundariaTexto : color.textoPrincipal} />
        {seleccionado && <Icono nombre="checkmark-circle" tam={20} color={color.accionPrimaria} />}
      </View>
      <Texto variante="baseEnfasis" color={seleccionado ? color.accionSecundariaTexto : color.textoPrincipal}>{t(`tipos.${tipo}.nombre`)}</Texto>
      <Texto variante="pequeno" color={color.textoSecundario}>{t(`tipos.${tipo}.desc`)}</Texto>
    </Pressable>
  );
}

// ---------- Fila de saldo entre dos personas (dentro del grupo)
export function FilaSaldo({ nombre, monto, moneda, nota, debes, onAccion, textoAccion, onSecundaria, textoSecundaria }) {
  const { t } = useTranslation();
  const { fm } = useMonto(moneda);
  return (
    <View style={[s.tarjeta, { gap: espacio[8] }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: espacio[12] }}>
        <Avatar nombre={nombre} />
        <View style={{ flex: 1 }}>
          <Texto variante="pequeno" color={color.textoSecundario}>{debes ? t('grupo.leDebesA', { nombre }) : t('grupo.teDebe', { nombre })}</Texto>
          <Texto variante="montoMediano" color={debes ? color.balanceDebes : color.balanceTeDeben}>{fm(monto)}</Texto>
          {!!nota && <Texto variante="leyenda" color={color.textoSecundario}>{nota}</Texto>}
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: espacio[8], flexWrap: 'wrap' }}>
        <Boton texto={textoAccion} estilo={debes ? 'primario' : 'secundario'} onPress={onAccion} style={{ flexGrow: 1 }} />
        {onSecundaria && <Boton texto={textoSecundaria} estilo="fantasma" onPress={onSecundaria} style={{ flexGrow: 1 }} />}
      </View>
    </View>
  );
}

// ---------- Selector de moneda: lista de opciones (7 no caben en un control segmentado).
// Cada fila muestra símbolo, nombre en el idioma de la persona y código ISO, para distinguir los «$».
export function SelectorMoneda({ valor, onCambio, etiqueta, seleccionarConFlechas }) {
  const { t, i18n } = useTranslation();
  return (
    <GrupoRadios etiqueta={etiqueta} seleccionarConFlechas={seleccionarConFlechas} style={{ borderRadius: radio.l, borderWidth: 1, borderColor: color.bordeSutil, backgroundColor: color.fondoSuperficie, overflow: 'hidden' }}>
      {MONEDAS.map((m, i) => {
        const sel = m === valor;
        return (
          <Radio key={m} onPress={() => onCambio(m)} seleccionado={sel} primero={valor == null && i === 0}
            accessibilityLabel={`${t(`monedas.${m}`)}, ${m}`}
            style={({ focused }) => [{ flexDirection: 'row', alignItems: 'center', gap: espacio[12], minHeight: 56, paddingHorizontal: espacio[16],
              borderTopWidth: i ? 1 : 0, borderTopColor: color.bordeSutil, backgroundColor: sel ? color.accionSecundaria : 'transparent' }, focused && [s.foco, { outlineOffset: -3 }]]}>
            <View style={{ minWidth: 40, minHeight: 32, borderRadius: radio.s, backgroundColor: color.fondoSutil, alignItems: 'center', justifyContent: 'center', paddingHorizontal: espacio[4] }}>
              <Texto variante="baseEnfasis">{simboloMoneda(m, i18n.language)}</Texto>
            </View>
            <Texto style={{ flex: 1 }} color={sel ? color.accionSecundariaTexto : color.textoPrincipal}>{t(`monedas.${m}`)}</Texto>
            <Texto variante="pequeno" color={color.textoSecundario}>{m}</Texto>
            {sel && <Icono nombre="checkmark" tam={20} color={color.accionSecundariaTexto} />}
          </Radio>
        );
      })}
    </GrupoRadios>
  );
}

// ---------- Filtros de gastos: un botón «Filtrar» abre una hoja con orden, rango de fechas (calendario) y tipo.
// Lo aplicado se ve como chips quitables encima de la lista.
export { contarFiltros, contarFiltrosActividad };

/** «8 dic – 14 dic» o «8 dic» si es un solo día. */
export function textoRango(desde, hasta, idioma) {
  const f = (k) => formatearFecha(deClave(k).toISOString(), idioma);
  return !hasta || hasta === desde ? f(desde) : `${f(desde)} – ${f(hasta)}`;
}

export function BotonFiltrar({ conteo, onPress }) {
  const { t } = useTranslation();
  const activo = conteo > 0;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" hitSlop={4}
      accessibilityLabel={activo ? t('filtros.filtrarActivos', { count: conteo }) : t('filtros.filtrar')}
      style={({ focused, pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: espacio[4], minHeight: 40, paddingHorizontal: espacio[12],
        borderRadius: radio.completo, borderWidth: activo ? 1.5 : 1, borderColor: activo ? color.accionPrimaria : color.bordeControl,
        backgroundColor: activo ? color.accionSecundaria : pressed ? color.fondoSutil : color.fondoSuperficie }, focused && s.foco]}>
      <Icono nombre="options-outline" tam={18} color={activo ? color.accionSecundariaTexto : color.textoPrincipal} />
      <Texto variante="etiqueta" color={activo ? color.accionSecundariaTexto : color.textoPrincipal}>{t('filtros.filtrar')}</Texto>
      {activo && (
        <View style={{ minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 4, backgroundColor: color.accionPrimaria, alignItems: 'center', justifyContent: 'center' }}>
          <Texto variante="leyenda" color={color.textoSobreColor}>{conteo}</Texto>
        </View>
      )}
    </Pressable>
  );
}

/** Chip compacto de la hoja de filtros: 32 de alto (+ hitSlop = 40), ícono de 16 a la altura de la letra. */
function ChipCompacto({ etiqueta, icono, seleccionado, onPress, rol = 'radio' }) {
  const col = seleccionado ? color.accionSecundariaTexto : color.textoPrincipal;
  return (
    <Pressable onPress={onPress} accessibilityRole={rol} accessibilityState={rol === 'checkbox' ? { checked: !!seleccionado } : { selected: !!seleccionado }} accessibilityLabel={etiqueta} hitSlop={4}
      style={({ focused }) => [{ flexDirection: 'row', alignItems: 'center', gap: espacio[4], minHeight: 32, paddingHorizontal: espacio[12], borderRadius: radio.completo,
        borderWidth: seleccionado ? 1.5 : 1, borderColor: seleccionado ? color.accionPrimaria : color.bordeControl,
        backgroundColor: seleccionado ? color.accionSecundaria : color.fondoSuperficie }, focused && s.foco]}>
      <Icono nombre={seleccionado ? 'checkmark' : icono} tam={16} color={seleccionado ? col : color.textoSecundario} />
      <Texto variante="etiqueta" color={col}>{etiqueta}</Texto>
    </Pressable>
  );
}

/** Se monta al abrir: arranca con los filtros actuales y solo se aplican al tocar «Ver N gastos». */
export function HojaFiltros({ gastos, filtros, onAplicar, onCerrar, ordenCategorias }) {
  const { t, i18n } = useTranslation();
  const [borrador, setBorrador] = useState(filtros);
  const cambiar = (c) => setBorrador((b) => ({ ...b, ...c }));
  const alternarTipo = (c) => setBorrador((b) => ({ ...b, categorias: b.categorias.includes(c) ? b.categorias.filter((x) => x !== c) : [...b.categorias, c] }));
  const categorias = categoriasConGastos(gastos, ordenCategorias);
  const n = filtrarGastos(gastos, borrador).length;
  const ultimo = gastos.reduce((a, g) => (g.fecha > a ? g.fecha : a), '');
  return (
    <HojaInferior visible onCerrar={onCerrar} titulo={t('filtros.titulo')}
      pie={<>
        <Boton texto={t('filtros.ver', { count: n })} onPress={() => onAplicar(borrador)} deshabilitado={n === 0} anchoCompleto />
        <Boton texto={t('filtros.limpiar')} estilo="fantasma" onPress={() => setBorrador(FILTROS_INICIALES)} anchoCompleto />
      </>}>
      <View style={{ gap: espacio[24], paddingHorizontal: espacio[16], paddingTop: espacio[4] }}>
        <View style={{ gap: espacio[8] }}>
          <Texto variante="etiqueta">{t('filtros.ordenarPor')}</Texto>
          <ControlSegmentado etiqueta={t('filtros.ordenarPor')} valor={borrador.orden} onCambio={(o) => cambiar({ orden: o })}
            opciones={[{ valor: 'recientes', etiqueta: t('filtros.recientesCorto') }, { valor: 'antiguos', etiqueta: t('filtros.antiguosCorto') }]} />
        </View>

        <View style={{ gap: espacio[8] }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: espacio[8] }}>
            <Texto variante="etiqueta">{t('filtros.fecha')}</Texto>
            <ChipCompacto etiqueta={t('filtros.todasFechas')} icono="calendar-outline" seleccionado={!borrador.desde} onPress={() => cambiar({ desde: null, hasta: null })} />
          </View>
          <CalendarioRango desde={borrador.desde} hasta={borrador.hasta} onCambio={(desde, hasta) => cambiar({ desde, hasta })}
            marcados={diasConGastos(gastos)} mesInicial={borrador.desde ?? (ultimo || undefined)} />
          <Texto variante="pequeno" color={color.textoSecundario} accessibilityLiveRegion="polite">
            {!borrador.desde ? t('filtros.rangoAyuda')
              : !borrador.hasta ? t('filtros.rangoUnDia', { dia: textoRango(borrador.desde, null, i18n.language) })
                : textoRango(borrador.desde, borrador.hasta, i18n.language)}
          </Texto>
        </View>

        <View style={{ gap: espacio[8] }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: espacio[8] }}>
            <Texto variante="etiqueta">{t('filtros.tipo')}</Texto>
            <Texto variante="leyenda" color={color.textoSecundario}>{t('filtros.variosTipos')}</Texto>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espacio[8] }}>
            <ChipCompacto etiqueta={t('filtros.todosTipos')} icono="apps-outline" seleccionado={borrador.categorias.length === 0} onPress={() => cambiar({ categorias: [] })} rol="checkbox" />
            {categorias.map((c) => <ChipCompacto key={c} etiqueta={nombreCategoria(c, t)} icono={iconoCategoria(c)} seleccionado={borrador.categorias.includes(c)} onPress={() => alternarTipo(c)} rol="checkbox" />)}
          </View>
        </View>
      </View>
    </HojaInferior>
  );
}

/** Chips de lo que está aplicado, cada uno con ✕ para quitarlo sin abrir la hoja. */
export function FiltrosActivos({ filtros, onCambio }) {
  const { t, i18n } = useTranslation();
  const chips = [
    filtros.orden !== 'recientes' && { k: 'orden', etiqueta: t('filtros.antiguosCorto'), icono: 'arrow-up-outline', quitar: { orden: 'recientes' } },
    filtros.desde && { k: 'fecha', etiqueta: textoRango(filtros.desde, filtros.hasta, i18n.language), icono: 'calendar-outline', quitar: { desde: null, hasta: null } },
  ].filter(Boolean).concat(filtros.categorias.map((c) => ({ k: `cat-${c}`, etiqueta: nombreCategoria(c, t), icono: iconoCategoria(c),
    quitar: { categorias: filtros.categorias.filter((x) => x !== c) } })));
  return <ChipsQuitables chips={chips} onQuitar={(c) => onCambio({ ...filtros, ...c.quitar })} />;
}

function ChipsQuitables({ chips, onQuitar }) {
  const { t } = useTranslation();
  if (chips.length === 0) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espacio[8] }}>
      {chips.map((c) => (
        <Pressable key={c.k} onPress={() => onQuitar(c)} accessibilityRole="button" accessibilityLabel={t('filtros.quitarUno', { filtro: c.etiqueta })} hitSlop={4}
          style={({ focused }) => [{ flexDirection: 'row', alignItems: 'center', gap: espacio[4], minHeight: 32, paddingLeft: espacio[12], paddingRight: espacio[8],
            borderRadius: radio.completo, backgroundColor: color.accionSecundaria }, focused && s.foco]}>
          <Icono nombre={c.icono} tam={16} color={color.accionSecundariaTexto} />
          <Texto variante="etiqueta" color={color.accionSecundariaTexto}>{c.etiqueta}</Texto>
          <Icono nombre="close" tam={16} color={color.accionSecundariaTexto} />
        </Pressable>
      ))}
    </View>
  );
}

// ---------- Filtros de Actividad (todos los grupos): orden, fecha, grupo y tipo de movimiento.
const ICONO_MOVIMIENTO = { gasto: 'receipt-outline', pago: 'swap-horizontal-outline' };

/** Igual que HojaFiltros, con grupo y tipo de movimiento. Se aplica al tocar «Ver N movimientos». */
export function HojaFiltrosActividad({ items, grupos, filtros, onAplicar, onCerrar }) {
  const { t, i18n } = useTranslation();
  const [borrador, setBorrador] = useState(filtros);
  const cambiar = (c) => setBorrador((b) => ({ ...b, ...c }));
  const alternar = (campo, v) => setBorrador((b) => ({ ...b, [campo]: b[campo].includes(v) ? b[campo].filter((x) => x !== v) : [...b[campo], v] }));
  const n = filtrarActividad(items, borrador).length;
  const ultimo = items.reduce((a, it) => (it.fecha > a ? it.fecha : a), '');
  const titulo = (texto, ayuda) => (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: espacio[8] }}>
      <Texto variante="etiqueta">{texto}</Texto>
      {!!ayuda && <Texto variante="leyenda" color={color.textoSecundario}>{ayuda}</Texto>}
    </View>
  );
  return (
    <HojaInferior visible onCerrar={onCerrar} titulo={t('actividad.filtrosTitulo')}
      pie={<>
        <Boton texto={t('actividad.ver', { count: n })} onPress={() => onAplicar(borrador)} deshabilitado={n === 0} anchoCompleto />
        <Boton texto={t('filtros.limpiar')} estilo="fantasma" onPress={() => setBorrador(FILTROS_ACTIVIDAD)} anchoCompleto />
      </>}>
      <View style={{ gap: espacio[24], paddingHorizontal: espacio[16], paddingTop: espacio[4] }}>
        <View style={{ gap: espacio[8] }}>
          <Texto variante="etiqueta">{t('filtros.ordenarPor')}</Texto>
          <ControlSegmentado etiqueta={t('filtros.ordenarPor')} valor={borrador.orden} onCambio={(o) => cambiar({ orden: o })}
            opciones={[{ valor: 'recientes', etiqueta: t('filtros.recientesCorto') }, { valor: 'antiguos', etiqueta: t('filtros.antiguosCorto') }]} />
        </View>

        <View style={{ gap: espacio[8] }}>
          {titulo(t('actividad.grupo'), grupos.length > 1 ? t('filtros.variosTipos') : null)}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espacio[8] }}>
            <ChipCompacto etiqueta={t('actividad.todosGrupos')} icono="albums-outline" seleccionado={borrador.grupos.length === 0} onPress={() => cambiar({ grupos: [] })} rol="checkbox" />
            {grupos.map((g) => <ChipCompacto key={g.id} etiqueta={g.nombre} icono={ICONO_TIPO[g.tipo] ?? 'people-outline'} seleccionado={borrador.grupos.includes(g.id)} onPress={() => alternar('grupos', g.id)} rol="checkbox" />)}
          </View>
        </View>

        <View style={{ gap: espacio[8] }}>
          {titulo(t('filtros.tipo'))}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espacio[8] }}>
            <ChipCompacto etiqueta={t('actividad.todosTipos')} icono="apps-outline" seleccionado={borrador.tipos.length === 0} onPress={() => cambiar({ tipos: [] })} rol="checkbox" />
            {TIPOS_ACTIVIDAD.map((tp) => <ChipCompacto key={tp} etiqueta={t(`actividad.tipos.${tp}`)} icono={ICONO_MOVIMIENTO[tp]} seleccionado={borrador.tipos.includes(tp)} onPress={() => alternar('tipos', tp)} rol="checkbox" />)}
          </View>
        </View>

        <View style={{ gap: espacio[8] }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: espacio[8] }}>
            <Texto variante="etiqueta">{t('filtros.fecha')}</Texto>
            <ChipCompacto etiqueta={t('filtros.todasFechas')} icono="calendar-outline" seleccionado={!borrador.desde} onPress={() => cambiar({ desde: null, hasta: null })} />
          </View>
          <CalendarioRango desde={borrador.desde} hasta={borrador.hasta} onCambio={(desde, hasta) => cambiar({ desde, hasta })}
            marcados={diasConGastos(items)} mesInicial={borrador.desde ?? (ultimo || undefined)} />
          <Texto variante="pequeno" color={color.textoSecundario} accessibilityLiveRegion="polite">
            {!borrador.desde ? t('filtros.rangoAyuda')
              : !borrador.hasta ? t('filtros.rangoUnDia', { dia: textoRango(borrador.desde, null, i18n.language) })
                : textoRango(borrador.desde, borrador.hasta, i18n.language)}
          </Texto>
        </View>
      </View>
    </HojaInferior>
  );
}

export function FiltrosActivosActividad({ filtros, grupos, onCambio }) {
  const { t, i18n } = useTranslation();
  const chips = [
    filtros.orden !== 'recientes' && { k: 'orden', etiqueta: t('filtros.antiguosCorto'), icono: 'arrow-up-outline', quitar: { orden: 'recientes' } },
    filtros.desde && { k: 'fecha', etiqueta: textoRango(filtros.desde, filtros.hasta, i18n.language), icono: 'calendar-outline', quitar: { desde: null, hasta: null } },
    ...filtros.grupos.map((id) => {
      const g = grupos.find((x) => x.id === id);
      return { k: `g-${id}`, etiqueta: g?.nombre ?? '—', icono: ICONO_TIPO[g?.tipo] ?? 'people-outline', quitar: { grupos: filtros.grupos.filter((x) => x !== id) } };
    }),
    ...filtros.tipos.map((tp) => ({ k: `t-${tp}`, etiqueta: t(`actividad.tipos.${tp}`), icono: ICONO_MOVIMIENTO[tp], quitar: { tipos: filtros.tipos.filter((x) => x !== tp) } })),
  ].filter(Boolean);
  return <ChipsQuitables chips={chips} onQuitar={(c) => onCambio({ ...filtros, ...c.quitar })} />;
}
