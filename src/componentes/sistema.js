// Navegación, avisos, estados, anuncios, marca y Premium (Figma › Componentes).
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { View, Pressable, TextInput, Modal, Platform, ScrollView, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ilustracion, ilustracionDeError } from '../ilustraciones';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { color, espacio, radio, degradado, areaTactil, estiloTexto } from '../tema';
import { Texto, Icono, Boton, Ayuda, s } from './base';

// ---------- Barra superior: Principal / Con regreso. Botones de ícono de 48 dp.
export function BarraSuperior({ titulo, onVolver, derecha, principal }) {
  const { t } = useTranslation();
  return (
    <View style={{ minHeight: 64, flexDirection: 'row', alignItems: 'center', paddingLeft: onVolver ? espacio[4] : espacio[16], paddingRight: espacio[4], gap: espacio[4], backgroundColor: color.fondoBase }}>
      {onVolver && (
        <Pressable onPress={onVolver} accessibilityRole="button" accessibilityLabel={t('comun.volver')} style={s.tactil}>
          <Icono nombre="arrow-back" />
        </Pressable>
      )}
      <Texto variante={principal ? 'h2' : 'h3'} numberOfLines={1} style={{ flex: 1 }} accessibilityRole="header">{titulo}</Texto>
      {derecha}
    </View>
  );
}
export function BotonIcono({ icono, onPress, etiqueta, colorIcono }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={etiqueta} style={s.tactil}>
      <Icono nombre={icono} color={colorIcono} />
    </Pressable>
  );
}

// ---------- Botón flotante «Agregar gasto»: con texto, no solo ícono.
export function BotonFlotante({ texto, onPress }) {
  const insets = useSafeAreaInsets();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={texto}
      style={({ pressed }) => ({ position: 'absolute', right: espacio[16], bottom: espacio[16] + (Platform.OS === 'web' ? 0 : insets.bottom * 0),
        minHeight: 56, paddingHorizontal: espacio[24], borderRadius: radio.l, flexDirection: 'row', alignItems: 'center', gap: espacio[8],
        backgroundColor: pressed ? color.accionPrimariaPresionada : color.accionPrimaria,
        shadowColor: '#10213D', shadowOpacity: 0.18, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 6 })}>
      <Icono nombre="add" color={color.textoSobreColor} />
      <Texto variante="boton" color={color.textoSobreColor}>{texto}</Texto>
    </Pressable>
  );
}

// ---------- Aviso emergente (con «Deshacer» opcional). Se usa con useAviso().
const ContextoAviso = createContext(() => {});
export const useAviso = () => useContext(ContextoAviso);
export function ProveedorAvisos({ children }) {
  const [aviso, setAviso] = useState(null);
  const timer = useRef();
  const { t } = useTranslation();
  const mostrar = useCallback((texto, { tipo = 'exito', accion, alAccion } = {}) => {
    clearTimeout(timer.current);
    setAviso({ texto, tipo, accion, alAccion });
    timer.current = setTimeout(() => setAviso(null), accion ? 6000 : 3500);
  }, []);
  const ic = { exito: 'checkmark-circle', error: 'alert-circle-outline', info: 'information-circle-outline' };
  return (
    <ContextoAviso.Provider value={mostrar}>
      {children}
      {aviso && (
        <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: 96, alignItems: 'center', paddingHorizontal: espacio[16] }}>
          <View accessibilityLiveRegion="polite" accessibilityRole="alert"
            style={{ width: '100%', maxWidth: 480, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: espacio[12], paddingVertical: espacio[8], paddingLeft: espacio[16], paddingRight: espacio[8],
              borderRadius: radio.m, backgroundColor: color.fondoInverso, shadowColor: '#10213D', shadowOpacity: 0.18, shadowRadius: 12, elevation: 6 }}>
            <Icono nombre={ic[aviso.tipo]} tam={20} color={color.textoInverso} />
            <Texto variante="pequeno" color={color.textoInverso} style={{ flex: 1 }}>{aviso.texto}</Texto>
            {aviso.accion && (
              <Pressable onPress={() => { aviso.alAccion?.(); setAviso(null); }} accessibilityRole="button" style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: espacio[12] }}>
                <Texto variante="boton" color={color.textoInverso} style={{ textDecorationLine: 'underline' }}>{aviso.accion ?? t('comun.deshacer')}</Texto>
              </Pressable>
            )}
          </View>
        </View>
      )}
    </ContextoAviso.Provider>
  );
}

// ---------- Estado vacío, sin conexión y carga
// `ilustracion`: nombre de una ilustración de src/ilustraciones (las únicas con el degradado naranja).
// Sin ilustración se muestra el ícono en un círculo neutro.
export function EstadoVacio({ icono = 'receipt-outline', ilustracion, titulo, texto, accion }) {
  return (
    <View style={{ alignItems: 'center', gap: espacio[12], paddingVertical: espacio[32], paddingHorizontal: espacio[24] }}>
      {ilustracion ? <Ilustracion nombre={ilustracion} /> : (
        <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: color.fondoSutil, alignItems: 'center', justifyContent: 'center' }}>
          <Icono nombre={icono} tam={32} color={color.textoSecundario} />
        </View>
      )}
      <Texto variante="h3" style={{ textAlign: 'center' }}>{titulo}</Texto>
      {!!texto && <Texto variante="pequeno" color={color.textoSecundario} style={{ textAlign: 'center' }}>{texto}</Texto>}
      {!!accion && <View style={{ alignSelf: 'center' }}>{accion}</View>}
    </View>
  );
}
/** Error de la api: la ilustración y el texto salen del mismo código, así nunca se contradicen. */
export function EstadoError({ error, onReintentar }) {
  const { t } = useTranslation();
  const sinConexion = error?.codigo === 'SIN_CONEXION';
  return (
    <EstadoVacio ilustracion={ilustracionDeError(error)}
      titulo={sinConexion ? t('grupo.sinConexionTitulo') : t('comun.errorTitulo')}
      texto={sinConexion ? t('grupo.sinConexionTexto') : t('comun.errorGenerico')}
      accion={onReintentar && <Boton texto={t('comun.reintentar')} estilo="secundario" onPress={onReintentar} />} />
  );
}
export function Cargando({ filas = 3, lento }) {
  const { t } = useTranslation();
  return (
    <View style={{ gap: espacio[16], paddingVertical: espacio[8] }} accessibilityLabel={t('comun.cargando')} accessibilityRole="progressbar">
      {Array.from({ length: filas }).map((_, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: espacio[12], alignItems: 'center' }}>
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: color.bordeSutil }} />
          <View style={{ flex: 1, gap: espacio[8] }}>
            <View style={{ width: '60%', height: 12, borderRadius: 6, backgroundColor: color.bordeSutil }} />
            <View style={{ width: '35%', height: 12, borderRadius: 6, backgroundColor: color.bordeSutil }} />
          </View>
        </View>
      ))}
      {lento && <Texto variante="pequeno" color={color.textoSecundario}>{t('comun.lentoCarga')}</Texto>}
    </View>
  );
}

// ---------- Espacios de anuncio. Altura reservada: la pantalla no salta al cargar (brief, sección 9).
export function BannerAnuncio() {
  const { t } = useTranslation();
  const [cargado, setCargado] = useState(false);
  useEffect(() => { const x = setTimeout(() => setCargado(true), 900); return () => clearTimeout(x); }, []);
  return (
    <View style={{ height: 82, backgroundColor: color.anuncioFondo, paddingVertical: espacio[8], paddingHorizontal: espacio[16], gap: espacio[4], borderRadius: radio.s }}>
      <Texto variante="leyenda" color={color.anuncioEtiqueta}>{t('comun.anuncio')}</Texto>
      <View style={{ height: 50, borderRadius: radio.s, alignItems: 'center', justifyContent: 'center',
        backgroundColor: cargado ? color.fondoSuperficie : color.bordeSutil, borderWidth: cargado ? 1 : 0, borderColor: color.bordeSutil }}>
        {cargado && <Texto variante="leyenda" color={color.textoSecundario}>Banner 320×50 (AdMob)</Texto>}
      </View>
    </View>
  );
}

/** Video recompensado y voluntario. Simulado: 5 s. Si se cierra antes, no se desbloquea. */
// ---------- Resumen del mes (flujo C, decisión del 11 dic 2026): se desbloquea con un video recompensado y
// voluntario O con Premium, que lo muestra sin anuncios. El balance y el historial nunca se bloquean.
export function VideoRecompensado({ titulo, subtitulo, premium, onCompletado, onPremium }) {
  const { t } = useTranslation();
  const [abierto, setAbierto] = useState(false);
  const [quedan, setQuedan] = useState(5);
  const [aviso, setAviso] = useState(false);
  useEffect(() => {
    if (!abierto) return undefined;
    if (quedan <= 0) { setAbierto(false); onCompletado(); return undefined; }
    const x = setTimeout(() => setQuedan((q) => q - 1), 1000);
    return () => clearTimeout(x);
  }, [abierto, quedan, onCompletado]);
  const mesTxt = subtitulo ? subtitulo.charAt(0).toUpperCase() + subtitulo.slice(1) : null;
  // Con Premium (pedido de Valeria): la tarjeta entera abre el resumen, con una flecha. Sin textos de «incluido en Premium».
  if (premium) {
    return (
      <Pressable onPress={onCompletado} accessibilityRole="button" accessibilityLabel={mesTxt ? `${titulo}, ${mesTxt}` : titulo}
        style={({ pressed, focused }) => [s.tarjeta, { flexDirection: 'row', alignItems: 'center', gap: espacio[12], backgroundColor: pressed ? color.fondoSutil : color.fondoSuperficie }, focused && s.foco]}>
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: color.fondoMarca, alignItems: 'center', justifyContent: 'center' }}>
          <Icono nombre="bar-chart-outline" tam={20} color={color.accionPrimaria} />
        </View>
        <View style={{ flex: 1 }}>
          <Texto variante="baseEnfasis">{titulo}</Texto>
          {!!mesTxt && <Texto variante="pequeno" color={color.textoSecundario}>{mesTxt}</Texto>}
        </View>
        <Icono nombre="chevron-forward" tam={20} color={color.textoSecundario} />
      </Pressable>
    );
  }
  return (
    // Encabezado (ícono + título) en una fila; el contenido va debajo, alineado al borde izquierdo del ícono.
    <View style={[s.tarjeta, { gap: espacio[8] }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: espacio[12] }}>
        {/* Ícono de resumen (no de video): la tarjeta habla del resumen; el video es solo una de las dos formas de abrirlo. */}
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: color.fondoMarca, alignItems: 'center', justifyContent: 'center' }}>
          <Icono nombre="bar-chart-outline" tam={20} color={color.accionPrimaria} />
        </View>
        <View style={{ flex: 1 }}>
          <Texto variante="baseEnfasis">{titulo}</Texto>
          {!!mesTxt && <Texto variante="pequeno" color={color.textoSecundario}>{mesTxt}</Texto>}
        </View>
      </View>
      <View style={{ gap: espacio[8] }}>
          <>
            <Texto variante="pequeno" color={color.textoSecundario}>{t('resumen.opciones')}</Texto>
            {aviso && <Ayuda texto={t('resumen.sinTerminar')} />}
            {/* Dos opciones del mismo ancho: gratis con video (con su aviso de anuncio pegado) «o» Premium sin anuncios. */}
            <View style={{ gap: espacio[4], marginTop: espacio[4] }}>
              <Boton texto={t('resumen.verVideo')} estilo="secundario" icono="play-outline" anchoCompleto onPress={() => { setAviso(false); setQuedan(5); setAbierto(true); }} />
              <Texto variante="leyenda" color={color.anuncioEtiqueta} style={{ textAlign: 'center' }}>{t('resumen.incluyeAnuncio')}</Texto>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: espacio[8] }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <View style={{ flex: 1, height: 1, backgroundColor: color.bordeSutil }} />
              <Texto variante="leyenda" color={color.textoSecundario}>{t('resumen.o')}</Texto>
              <View style={{ flex: 1, height: 1, backgroundColor: color.bordeSutil }} />
            </View>
            <BotonDegradado texto={t('resumen.conPremium')} icono="star" onPress={onPremium} />
          </>
      </View>
      <Modal visible={abierto} animationType="fade" onRequestClose={() => { setAbierto(false); setAviso(true); }}>
        <View style={{ flex: 1, backgroundColor: color.fondoInverso, alignItems: 'center', justifyContent: 'center', gap: espacio[16], padding: espacio[24] }}>
          <Texto variante="leyenda" color={color.textoInverso}>{t('comun.anuncio')}</Texto>
          <Icono nombre="play-circle-outline" tam={64} color={color.textoInverso} />
          <Texto variante="h3" color={color.textoInverso}>{t('resumen.video')}</Texto>
          <Texto color={color.textoInverso}>{t('resumen.quedan', { s: quedan })}</Texto>
          <Boton texto={t('resumen.cerrar')} estilo="secundario" onPress={() => { setAbierto(false); setAviso(true); }} />
        </View>
      </Modal>
    </View>
  );
}

// ---------- Encabezado de marca. Regla (Valeria, 2026-12-11): los degradados del logo solo van en
// acentos pequeños (strokes) y en las ilustraciones de estados de error/vacío. Nunca como fondo de bloque.
// Por eso aquí es un borde de 2 px; el contenido va sobre Fondo/Superficie con Texto/Principal.
// `tono`: 'naranja' o 'azul' (Resumen del mes usa el azul, pedido de Valeria 2026-12-18).
export function EncabezadoMarca({ antetitulo, titulo, monto, detalle, icono, colorIcono = color.accionPrimaria, tono = 'naranja' }) {
  return (
    <LinearGradient colors={degradado[tono] ?? degradado.naranja} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: radio.l, padding: 2 }}>
      <View style={{ backgroundColor: color.fondoSuperficie, borderRadius: radio.l - 2, padding: espacio[24] - 2, gap: espacio[8] }}>
        {icono && <Icono nombre={icono} tam={40} color={colorIcono} />}
        {!!antetitulo && <Texto variante="etiqueta" color={color.textoSecundario}>{antetitulo}</Texto>}
        <Texto variante={monto ? 'h2' : 'h1'}>{titulo}</Texto>
        {!!monto && <Texto variante="montoGrande">{monto}</Texto>}
        {!!detalle && <Texto variante={monto ? 'pequeno' : 'base'} color={color.textoSecundario}>{detalle}</Texto>}
      </View>
    </LinearGradient>
  );
}

// ---------- Función Premium bloqueada
// El chip Premium (o «Activo») va arriba, alineado con el borde izquierdo del ícono; debajo, ícono + título + descripción.
export function FuncionPremium({ icono, titulo, descripcion, activo, onPress }) {
  const { t } = useTranslation();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={[s.tarjeta, { gap: espacio[8], paddingVertical: espacio[12] }]}>
      {activo ? (
        <View style={[s.insignia, { backgroundColor: color.balanceTeDebenFondo, paddingVertical: 2 }]}>
          <Icono nombre="checkmark-circle" tam={12} color={color.balanceTeDeben} />
          <Texto variante="leyenda" color={color.balanceTeDeben}>{t('cuenta.activo')}</Texto>
        </View>
      ) : <ChipPremium />}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: espacio[12] }}>
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: color.fondoMarca, alignItems: 'center', justifyContent: 'center' }}>
          <Icono nombre={icono} tam={20} color={color.accionPrimaria} />
        </View>
        <View style={{ flex: 1, gap: espacio[4] }}>
          <Texto variante="baseEnfasis">{titulo}</Texto>
          <Texto variante="pequeno" color={color.textoSecundario}>{descripcion}</Texto>
        </View>
        <Icono nombre="chevron-forward" tam={20} color={color.textoSecundario} />
      </View>
    </Pressable>
  );
}

// ---------- Código de grupo: 6 casillas sobre un solo campo (se puede pegar el código completo).
export function CodigoGrupo({ valor, onCambio, error, etiqueta, ayuda }) {
  const ref = useRef(null);
  const [foco, setFoco] = useState(false);
  const limpio = (v) => v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  return (
    <View style={{ gap: espacio[8] }}>
      <Texto variante="etiqueta">{etiqueta}</Texto>
      <Pressable onPress={() => ref.current?.focus()} style={{ flexDirection: 'row', gap: espacio[8] }} accessible={false}>
        {Array.from({ length: 6 }).map((_, i) => {
          const activo = foco && (i === valor.length || (i === 5 && valor.length === 6));
          return (
            <View key={i} style={{ width: 44, height: 56, borderRadius: radio.m, backgroundColor: color.fondoSuperficie, alignItems: 'center', justifyContent: 'center',
              borderWidth: error || activo ? 2 : 1, borderColor: error ? color.estadoError : activo ? color.bordeFoco : color.bordeControl }}>
              <Texto variante="montoMediano">{valor[i] ?? ''}</Texto>
            </View>
          );
        })}
      </Pressable>
      <TextInput ref={ref} value={valor} onChangeText={(v) => onCambio(limpio(v))} autoCapitalize="characters" autoCorrect={false} autoFocus
        maxLength={12} accessibilityLabel={etiqueta} onFocus={() => setFoco(true)} onBlur={() => setFoco(false)}
        style={[estiloTexto('base'), { position: 'absolute', opacity: 0, height: 1, width: 1 }]} />
      <Ayuda texto={error || ayuda} error={!!error} />
    </View>
  );
}

export { areaTactil };

// ---------- Hoja inferior: se abre desde abajo, se cierra tocando afuera. Con scroll si el contenido es largo.
export function HojaInferior({ visible, onCerrar, titulo, rol, children, pie }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCerrar}>
      <Pressable onPress={onCerrar} accessibilityLabel={titulo} style={{ flex: 1, backgroundColor: 'rgba(12,27,57,0.5)', justifyContent: 'flex-end', alignItems: 'center' }}>
        {/* Pressable vacío: un toque dentro de la hoja no la cierra. */}
        <Pressable onPress={() => {}} accessibilityRole={rol} accessibilityLabel={titulo}
          style={{ width: '100%', maxWidth: 480, maxHeight: '85%', backgroundColor: color.fondoSuperficie, borderTopLeftRadius: radio.l, borderTopRightRadius: radio.l,
            paddingTop: espacio[16], paddingBottom: insets.bottom }}>
          <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: color.bordeSutil, marginBottom: espacio[8] }} />
          <Texto variante="h3" style={{ marginBottom: espacio[8], paddingHorizontal: espacio[32] }}>{titulo}</Texto>
          <ScrollView contentContainerStyle={{ paddingHorizontal: espacio[16], paddingBottom: espacio[16], gap: espacio[4] }}>{children}</ScrollView>
          {/* Pie fijo (botones): siempre a la vista aunque el contenido tenga scroll. */}
          {pie && <View style={{ paddingHorizontal: espacio[16], paddingTop: espacio[12], paddingBottom: espacio[16], gap: espacio[8], borderTopWidth: 1, borderTopColor: color.bordeSutil }}>{pie}</View>}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// ---------- Selector de idioma discreto: botón en la esquina superior derecha que abre una hoja con los idiomas.
// Cada idioma se muestra en su propia escritura, así quien no lee el idioma actual igual encuentra el suyo.
export function SelectorIdioma({ valor, opciones, onCambio, titulo }) {
  const [abierto, setAbierto] = useState(false);
  const actual = opciones.find((o) => o.valor === valor);
  const elegir = (v) => { setAbierto(false); if (v !== valor) onCambio(v); };
  return (
    <>
      <Pressable onPress={() => setAbierto(true)} accessibilityRole="button" accessibilityLabel={`${titulo}: ${actual?.etiqueta ?? ''}`}
        hitSlop={8}
        style={({ focused, pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: espacio[4], minHeight: 40, paddingHorizontal: espacio[12], borderRadius: radio.completo,
          borderWidth: 1, borderColor: color.bordeSutil, backgroundColor: pressed ? color.fondoSutil : color.fondoSuperficie }, focused && s.foco]}>
        <Icono nombre="globe-outline" tam={16} color={color.textoSecundario} />
        <Texto variante="etiqueta" color={color.textoSecundario}>{actual?.etiqueta}</Texto>
        <Icono nombre="chevron-down" tam={14} color={color.textoSecundario} />
      </Pressable>
      <HojaInferior visible={abierto} onCerrar={() => setAbierto(false)} titulo={titulo} rol="radiogroup">
            {opciones.map((o) => {
              const sel = o.valor === valor;
              return (
                <Pressable key={o.valor} onPress={() => elegir(o.valor)} accessibilityRole="radio" accessibilityState={{ selected: sel }}
                  style={({ focused, pressed }) => [{ flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingHorizontal: espacio[16], borderRadius: radio.m,
                    backgroundColor: sel ? color.fondoMarca : pressed ? color.fondoSutil : 'transparent' }, focused && s.foco]}>
                  <Texto variante={sel ? 'boton' : 'base'} color={sel ? color.accionSecundariaTexto : color.textoPrincipal} style={{ flex: 1 }}>{o.etiqueta}</Texto>
                  {sel && <Icono nombre="checkmark" tam={20} color={color.accionSecundariaTexto} />}
                </Pressable>
              );
            })}
      </HojaInferior>
    </>
  );
}

// ---------- Botón con el degradado azul de marca (solo para la acción Premium).
// El cian (#09D4DF) queda en el borde derecho, lejos del texto: con locations el centro cae entre azul oscuro y #2877FF,
// donde el texto blanco sí tiene buen contraste.
export function BotonDegradado({ texto, icono, onPress, cargando }) {
  return (
    <Pressable onPress={onPress} disabled={cargando} accessibilityRole="button" accessibilityLabel={texto} accessibilityState={{ busy: !!cargando }}
      style={({ pressed, focused }) => [{ alignSelf: 'stretch', borderRadius: radio.completo, overflow: 'hidden', opacity: pressed ? 0.88 : 1 }, focused && s.foco]}>
      <LinearGradient colors={degradado.azul} locations={[0, 0.75, 1]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }}
        style={[s.boton, { alignSelf: 'stretch' }]}>
        {cargando ? <ActivityIndicator color={color.textoSobreColor} /> : icono ? <Icono nombre={icono} tam={20} color={color.textoSobreColor} /> : null}
        <Texto variante="boton" color={color.textoSobreColor} style={{ textAlign: "center" }}>{texto}</Texto>
      </LinearGradient>
    </Pressable>
  );
}

// ---------- Chip Premium: relleno con el degradado azul de Premium (el mismo de «Obtener Premium»), texto blanco.
// Texto Texto/Principal: el blanco no llega a 4.5:1 sobre el naranja; el azul oscuro sí, en todo el degradado.
export function ChipPremium({ icono = 'star', texto }) {
  const { t } = useTranslation();
  return (
    // Paradas [0, 0.75, 1] como BotonDegradado: el cian solo en el borde derecho, para que el texto blanco mantenga contraste.
    <LinearGradient colors={degradado.azul} locations={[0, 0.75, 1]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: espacio[4], alignSelf: 'flex-start', paddingVertical: 2, paddingLeft: espacio[8], paddingRight: espacio[12], borderRadius: radio.completo }}>
      <Icono nombre={icono} tam={14} color={color.textoSobreColor} />
      <Texto variante="etiqueta" color={color.textoSobreColor}>{texto ?? t('comun.premium')}</Texto>
    </LinearGradient>
  );
}

// ---------- Premium en Cuenta: tarjeta con borde azul, título, beneficios en texto (sin íconos) y «Obtener Premium» (degradado azul + estrella).
// El botón abre HojaPremium con el detalle de beneficios y del cobro; «Ir a pagar» abre el pago de Google Play.
const BENEFICIOS_PREMIUM = ['resumen', 'telegram', 'foto'];

export function TarjetaPremium({ activo, onObtener, onGestionar }) {
  const { t } = useTranslation();
  return (
    // Fondo: Acción/Primaria al 8 % (alfa 14 en hex) sobre la superficie, para que el texto siga con buen contraste.
    <View style={[s.tarjeta, { gap: espacio[12], borderColor: color.accionPrimaria, borderWidth: 1.5, backgroundColor: `${color.accionPrimaria}14` }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: espacio[8] }}>
        <Texto variante="h3" style={{ flex: 1 }}>{t('premium.titulo')}</Texto>
        {activo && (
          <View style={[s.insignia, { backgroundColor: color.balanceTeDebenFondo }]}>
            <Texto variante="leyenda" color={color.balanceTeDeben}>{t('cuenta.activo')}</Texto>
          </View>
        )}
      </View>
      <View style={{ gap: espacio[4] }}>
        {BENEFICIOS_PREMIUM.map((k) => <Texto key={k} color={color.textoSecundario}>{`· ${t(`premium.corto.${k}`)}`}</Texto>)}
      </View>
      {activo ? (
        <>
          <Texto variante="pequeno" color={color.textoSecundario}>{t('premium.activoTexto')}</Texto>
          {/* Flujo M: ver el plan, cambiarlo o cancelarlo en Google Play y restaurar la compra. */}
          {onGestionar && <Boton texto={t('suscripcion.gestionar')} estilo="contorno" icono="card-outline" onPress={onGestionar} anchoCompleto />}
        </>
      ) : <BotonDegradado texto={t('premium.obtener')} icono="star" onPress={onObtener} />}
    </View>
  );
}

export function HojaPremium({ visible, onCerrar, onPagar, pagando }) {
  const { t } = useTranslation();
  const [paso, setPaso] = useState('detalle'); // 'detalle' → 'pago' (solo en el prototipo: simula la hoja de Google Play)
  const cerrar = () => { setPaso('detalle'); onCerrar(); };
  const pie = paso === 'detalle' ? (
    <>
      <Boton texto={t('premium.irAPagar')} onPress={() => setPaso('pago')} anchoCompleto />
      <Boton texto={t('paywall.ahoraNo')} estilo="fantasma" onPress={cerrar} anchoCompleto />
    </>
  ) : (
    <>
      <Boton texto={t('premium.simularCompra')} cargando={pagando} onPress={async () => { await onPagar(); setPaso('detalle'); }} anchoCompleto />
      <Boton texto={t('comun.cancelar')} estilo="fantasma" onPress={() => setPaso('detalle')} anchoCompleto />
    </>
  );
  return (
    <HojaInferior visible={visible} onCerrar={cerrar} titulo={t('premium.titulo')} pie={pie}>
      {paso === 'detalle' ? (
        <View style={{ gap: espacio[16], paddingHorizontal: espacio[16] }}>
          <Texto color={color.textoSecundario}>{t('premium.intro')}</Texto>
          <View style={{ gap: espacio[12] }}>
            <Texto variante="etiqueta">{t('premium.queIncluye')}</Texto>
            {BENEFICIOS_PREMIUM.map((k) => (
              <View key={k} style={{ gap: 2 }}>
                <Texto variante="baseEnfasis">{t(`premium.largo.${k}.titulo`)}</Texto>
                <Texto variante="pequeno" color={color.textoSecundario}>{t(`premium.largo.${k}.texto`)}</Texto>
              </View>
            ))}
            <Texto variante="pequeno" color={color.textoSecundario}>{t('premium.gratis')}</Texto>
          </View>
          <View style={[s.tarjeta, { backgroundColor: color.fondoSutil, borderWidth: 0, gap: espacio[8] }]}>
            <Texto variante="etiqueta">{t('premium.cobro')}</Texto>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: espacio[8] }}>
              <Texto color={color.textoSecundario}>{t('premium.precio')}</Texto>
              {/* [SUPUESTO] El brief no define precio ni planes. En la app real lo entrega Google Play (RevenueCat) en la moneda de la persona. */}
              <Texto variante="baseEnfasis">{t('premium.precioPorDefinir')}</Texto>
            </View>
            {['cobro1', 'cobro2', 'cobro3'].map((k) => <Texto key={k} variante="pequeno" color={color.textoSecundario}>{`· ${t(`premium.${k}`)}`}</Texto>)}
          </View>
          <Texto variante="leyenda" color={color.textoSecundario}>{t('paywall.privacidad')}</Texto>
        </View>
      ) : (
        <View style={{ gap: espacio[12], paddingHorizontal: espacio[16] }}>
          <View style={{ gap: espacio[12], padding: espacio[16], borderRadius: radio.l, borderWidth: 1.5, borderStyle: 'dashed', borderColor: color.bordeControl }}>
            <Texto variante="etiqueta" color={color.textoSecundario}>{t('cuenta.demo')}</Texto>
            <Texto variante="baseEnfasis">{t('premium.simulacionTitulo')}</Texto>
            <Texto variante="pequeno" color={color.textoSecundario}>{t('premium.simulacionTexto')}</Texto>
          </View>
        </View>
      )}
    </HojaInferior>
  );
}
