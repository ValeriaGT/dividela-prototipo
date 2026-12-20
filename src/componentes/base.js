// Componentes base del sistema de diseño (Figma › Sistema de diseño › Componentes).
import { useId, useState } from 'react';
import { View, Text, Pressable, TextInput, ActivityIndicator, ScrollView, Platform } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { color, espacio, radio, areaTactil, estiloTexto, alCambiarEsquema } from '../tema';
import { iniciales } from '../logica/formato';

// ---------- Texto: aplica el estilo de texto del sistema y la fuente según el idioma.
export function Texto({ variante = 'base', color: c = color.textoPrincipal, style, ...props }) {
  const { i18n } = useTranslation();
  return <Text maxFontSizeMultiplier={2} style={[estiloTexto(variante, i18n.language), { color: c }, style]} {...props} />;
}

// ---------- Ícono (Ionicons, la familia que ya usa la app)
export function Icono({ nombre, tam = 24, color: c = color.textoPrincipal, style }) {
  return <Ionicons name={nombre} size={tam} color={c} style={style} aria-hidden accessibilityElementsHidden importantForAccessibility="no" />;
}

// ---------- Botón: 5 estilos (contorno: borde azul sin relleno, p. ej. «Cerrar sesión»); mínimo 48 dp; el ancho sigue al texto salvo anchoCompleto.
// Función y no objeto fijo: así toma los colores del tema actual (claro u oscuro).
const ESTILOS_BOTON = () => ({
  primario: { fondo: color.accionPrimaria, fondoPresionado: color.accionPrimariaPresionada, texto: color.textoSobreColor },
  secundario: { fondo: color.accionSecundaria, fondoPresionado: color.bordeSutil, texto: color.accionSecundariaTexto },
  fantasma: { fondo: 'transparent', fondoPresionado: color.fondoSutil, texto: color.textoEnlace },
  peligro: { fondo: 'transparent', fondoPresionado: color.estadoErrorFondo, texto: color.estadoError, borde: color.estadoError },
  // Texto y borde en «Texto/Enlace»: en claro es el mismo azul de la acción primaria; en oscuro, uno más claro que se lee sobre el fondo.
  contorno: { fondo: 'transparent', fondoPresionado: color.fondoSutil, texto: color.textoEnlace, borde: color.textoEnlace },
});
export function Boton({ texto, onPress, estilo = 'primario', icono, cargando, deshabilitado, anchoCompleto, style, accessibilityLabel }) {
  const e = ESTILOS_BOTON()[estilo];
  const inactivo = deshabilitado || cargando;
  return (
    <Pressable
      onPress={onPress}
      disabled={inactivo}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactivo, busy: !!cargando }}
      aria-busy={!!cargando}
      accessibilityLabel={accessibilityLabel ?? texto}
      style={({ pressed, focused }) => [
        s.boton,
        anchoCompleto && { alignSelf: 'stretch' },
        { backgroundColor: deshabilitado ? (estilo === 'fantasma' || estilo === 'peligro' || estilo === 'contorno' ? 'transparent' : color.fondoSutil) : pressed ? e.fondoPresionado : e.fondo },
        e.borde && { borderWidth: 1.5, borderColor: deshabilitado ? color.bordeSutil : e.borde },
        focused && s.foco,
        style,
      ]}
    >
      {cargando ? <ActivityIndicator color={e.texto} /> : icono ? <Icono nombre={icono} tam={20} color={deshabilitado ? color.textoDeshabilitado : e.texto} /> : null}
      <Texto variante="boton" color={deshabilitado ? color.textoDeshabilitado : e.texto} style={{ textAlign: 'center', flexShrink: 1 }}>{texto}</Texto>
    </Pressable>
  );
}

// ---------- Campo de texto: etiqueta visible por defecto; error con ícono y texto.
// Opcional: `icono` a la izquierda y `accion` a la derecha ({ icono, etiqueta, onPress }, p. ej. mostrar contraseña).
// `etiquetaOculta`: solo para formularios muy cortos (inicio de sesión) donde el ícono y el placeholder bastan;
// la etiqueta sigue llegando al lector de pantalla.
export function CampoTexto({ etiqueta, ayuda, error, deshabilitado, style, icono, accion, etiquetaOculta, inputRef, ...input }) {
  const idAyuda = useId();
  const [foco, setFoco] = useState(false);
  const tinta = deshabilitado ? color.textoDeshabilitado : color.textoPrincipal;
  const borde = [foco && { borderColor: color.bordeFoco, borderWidth: 2 }, error && { borderColor: color.estadoError, borderWidth: 2 }];
  const campo = (
    <TextInput
      {...input}
      ref={inputRef}
      editable={!deshabilitado}
      accessibilityLabel={etiqueta}
      accessibilityHint={error || ayuda}
      aria-invalid={!!error}
      aria-describedby={error || ayuda ? idAyuda : undefined}
      placeholder={input.placeholder ?? (etiquetaOculta ? etiqueta : undefined)}
      onFocus={(ev) => { setFoco(true); input.onFocus?.(ev); }}
      onBlur={(ev) => { setFoco(false); input.onBlur?.(ev); }}
      placeholderTextColor={color.textoSecundario}
      style={[estiloTexto('base'), { color: tinta }, Platform.OS === 'web' && { outlineStyle: 'none' },
        icono || accion ? { flex: 1, minHeight: areaTactil - 2, paddingVertical: 0 }
          : [s.caja, { backgroundColor: deshabilitado ? color.fondoSutil : color.fondoSuperficie }, ...borde]]}
    />
  );
  return (
    <View style={[{ gap: espacio[4] }, style]}>
      {!etiquetaOculta && <Texto variante="etiqueta" color={tinta}>{etiqueta}</Texto>}
      {icono || accion ? (
        <View style={[s.caja, { flexDirection: 'row', alignItems: 'center', gap: espacio[8], paddingVertical: 0, paddingRight: accion ? 0 : espacio[16],
          backgroundColor: deshabilitado ? color.fondoSutil : color.fondoSuperficie }, ...borde]}>
          {icono && <Icono nombre={icono} tam={20} color={color.textoSecundario} />}
          {campo}
          {accion && (
            <Pressable onPress={accion.onPress} accessibilityRole="button" accessibilityLabel={accion.etiqueta} hitSlop={4}
              style={({ focused }) => [s.tactil, focused && s.foco]}>
              <Icono nombre={accion.icono} tam={20} color={color.textoSecundario} />
            </Pressable>
          )}
        </View>
      ) : campo}
      <Ayuda texto={error || ayuda} error={!!error} id={idAyuda} />
    </View>
  );
}

export function Ayuda({ texto, error, id }) {
  if (!texto) return null;
  return (
    <View style={s.fila4} accessibilityLiveRegion={error ? 'polite' : 'none'}>
      {error && <Icono nombre="alert-circle-outline" tam={16} color={color.estadoError} />}
      <Texto nativeID={id} variante="leyenda" color={error ? color.estadoError : color.textoSecundario} style={{ flex: 1 }}>{texto}</Texto>
    </View>
  );
}

function activarConEspacio(event) {
  if (event.key !== ' ') return;
  event.preventDefault();
  if (!event.repeat) event.currentTarget.click();
}

// ---------- Casilla: 20 px dentro de un área táctil de 48 dp.
export function Casilla({ marcada, deshabilitada, onCambio, etiqueta, mostrarEtiqueta, inicio }) {
  return (
    <Pressable onPress={() => onCambio?.(!marcada)} disabled={deshabilitada} accessibilityRole="checkbox"
      aria-checked={!!marcada} onKeyDown={Platform.OS === 'web' ? activarConEspacio : undefined}
      accessibilityState={{ disabled: !!deshabilitada }} accessibilityLabel={etiqueta}
      style={({ focused }) => [mostrarEtiqueta ? [s.fila4, { minHeight: areaTactil, gap: espacio[12], paddingHorizontal: espacio[8] }] : s.tactil, focused && s.foco]}>
      <View style={[s.casilla, marcada ? { backgroundColor: color.accionPrimaria, borderColor: color.accionPrimaria }
        : { backgroundColor: deshabilitada ? color.fondoSutil : color.fondoSuperficie, borderColor: deshabilitada ? color.bordeSutil : color.bordeControl }]}>
        {marcada && <Icono nombre="checkmark" tam={16} color={color.textoSobreColor} />}
      </View>
      {inicio}
      {mostrarEtiqueta && <Texto style={{ flex: 1 }}>{etiqueta}</Texto>}
    </Pressable>
  );
}

function moverRadio(event, seleccionarConFlechas) {
  const radioActivo = event.target.closest('[role="radio"]');
  const grupo = event.currentTarget;
  if (!radioActivo || radioActivo.closest('[role="radiogroup"]') !== grupo) return;
  const avance = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
  if (!avance) return;
  event.preventDefault();
  const opciones = Array.from(grupo.querySelectorAll('[role="radio"]'));
  const siguiente = opciones[(opciones.indexOf(radioActivo) + avance + opciones.length) % opciones.length];
  siguiente.focus();
  if (seleccionarConFlechas) siguiente.click();
}

export function GrupoRadios({ etiqueta, seleccionarConFlechas = true, style, children }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={etiqueta}
      onKeyDown={Platform.OS === 'web' ? (event) => moverRadio(event, seleccionarConFlechas) : undefined} style={style}>
      {children}
    </View>
  );
}

export function Radio({ seleccionado, primero, ...props }) {
  const web = Platform.OS === 'web';
  return (
    <Pressable {...props} accessibilityRole="radio" aria-checked={!!seleccionado}
      tabIndex={web && primero !== undefined ? (seleccionado || primero ? 0 : -1) : undefined} onKeyDown={web ? activarConEspacio : undefined} />
  );
}

// ---------- Chip de categoría: seleccionado = borde + color + marca de verificación.
export function ChipCategoria({ etiqueta, icono, seleccionado, primero, onPress }) {
  return (
    <Radio onPress={onPress} seleccionado={seleccionado} primero={primero} accessibilityLabel={etiqueta}
      style={({ focused }) => [s.chip, seleccionado ? { backgroundColor: color.accionSecundaria, borderColor: color.accionPrimaria, borderWidth: 2 }
        : { backgroundColor: color.fondoSuperficie, borderColor: color.bordeControl, borderWidth: 1 }, focused && s.foco]}>
      <Icono nombre={seleccionado ? 'checkmark' : icono} tam={20} color={seleccionado ? color.accionSecundariaTexto : color.textoSecundario} />
      <Texto variante="etiqueta" style={{ flexShrink: 1 }} color={seleccionado ? color.accionSecundariaTexto : color.textoPrincipal}>{etiqueta}</Texto>
    </Radio>
  );
}

// ---------- Avatar de miembro: iniciales, 3 tamaños.
const TAM_AVATAR = { s: [32, 'leyenda'], m: [40, 'etiqueta'], l: [56, 'h3'] };
export function Avatar({ nombre, tam = 'm' }) {
  const [d, v] = TAM_AVATAR[tam];
  return (
    <View style={{ width: d, height: d, borderRadius: d / 2, backgroundColor: color.accionSecundaria, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: color.fondoBase }}>
      <Texto variante={v} color={color.accionSecundariaTexto}>{iniciales(nombre)}</Texto>
    </View>
  );
}

// ---------- Insignia de estado de pago
const INSIGNIAS = () => ({
  por_confirmar: ['time-outline', color.balancePorConfirmar, color.balancePorConfirmarFondo, 'pago.porConfirmar'],
  confirmado: ['checkmark-circle', color.balanceTeDeben, color.balanceTeDebenFondo, 'pago.confirmado'],
  rechazado: ['close', color.estadoError, color.estadoErrorFondo, 'pago.rechazado'],
  recordatorio: ['notifications-outline', color.estadoInformacion, color.estadoInformacionFondo, 'pago.recordatorioEnviado'],
});
export function InsigniaEstado({ estado }) {
  const { t } = useTranslation();
  const [ic, fg, bg, clave] = INSIGNIAS()[estado];
  return (
    <View style={[s.insignia, { backgroundColor: bg }]}>
      <Icono nombre={ic} tam={16} color={fg} />
      <Texto variante="etiqueta" color={fg} style={{ flexShrink: 1 }}>{t(clave)}</Texto>
    </View>
  );
}

// ---------- Lista de opciones (selector de división): una fila por opción con ícono, nombre, explicación y radio.
// Para cuando las opciones no caben cómodas en un control segmentado o necesitan explicarse.
export function ListaOpciones({ opciones, valor, onCambio, etiqueta }) {
  return (
    <GrupoRadios etiqueta={etiqueta}
      style={{ borderRadius: radio.l, borderWidth: 1, borderColor: color.bordeSutil, backgroundColor: color.fondoSuperficie, overflow: 'hidden' }}>
      {opciones.map((o, i) => {
        const sel = o.valor === valor;
        return (
          <Radio key={o.valor} onPress={() => onCambio(o.valor)} seleccionado={sel} primero={valor == null && i === 0}
            accessibilityLabel={o.descripcion ? `${o.etiqueta}. ${o.descripcion}` : o.etiqueta}
            style={({ focused, pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: espacio[12], minHeight: 64, paddingVertical: espacio[12], paddingHorizontal: espacio[16],
              borderTopWidth: i ? 1 : 0, borderTopColor: color.bordeSutil,
              backgroundColor: sel ? color.accionSecundaria : pressed ? color.fondoSutil : 'transparent' }, focused && [s.foco, { outlineOffset: -3 }]]}>
            {!!o.icono && (
              <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: sel ? color.fondoSuperficie : color.fondoSutil }}>
                <Icono nombre={o.icono} tam={20} color={sel ? color.accionPrimaria : color.textoSecundario} />
              </View>
            )}
            <View style={{ flex: 1, gap: 2 }}>
              <Texto variante="baseEnfasis" color={sel ? color.accionSecundariaTexto : color.textoPrincipal}>{o.etiqueta}</Texto>
              {!!o.descripcion && <Texto variante="pequeno" color={color.textoSecundario}>{o.descripcion}</Texto>}
            </View>
            <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: sel ? color.accionPrimaria : color.bordeControl, alignItems: 'center', justifyContent: 'center' }}>
              {sel && <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: color.accionPrimaria }} />}
            </View>
          </Radio>
        );
      })}
    </GrupoRadios>
  );
}

// ---------- Control segmentado (Selector de división, Método de pago)
export function ControlSegmentado({ opciones, valor, onCambio, etiqueta, conCheck = true }) {
  return (
    <GrupoRadios etiqueta={etiqueta} style={s.segmentado}>
      {opciones.map((o, i) => {
        const sel = o.valor === valor;
        return (
          <Radio key={o.valor} onPress={() => onCambio(o.valor)} seleccionado={sel} primero={valor == null && i === 0}
            style={({ focused }) => [s.segmento, sel && { backgroundColor: color.fondoSuperficie, borderColor: color.accionPrimaria, borderWidth: 2 }, focused && s.foco]}>
            {sel && conCheck && <Icono nombre="checkmark" tam={16} color={color.accionSecundariaTexto} />}
            <Texto variante={sel ? 'boton' : 'etiqueta'} color={sel ? color.accionSecundariaTexto : color.textoSecundario} style={{ textAlign: 'center', flexShrink: 1 }}>{o.etiqueta}</Texto>
          </Radio>
        );
      })}
    </GrupoRadios>
  );
}

// ---------- Pantalla: fondo base, área segura, desplazamiento y ancho máximo en web.
export function Pantalla({ children, barra, pie, scroll = true, scrollRef, contenidoStyle }) {
  const Cuerpo = scroll ? ScrollView : View;
  const { bottom } = useSafeAreaInsets(); // el pie fijo no queda debajo de la barra de gestos de Android
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.fondoBase }} edges={['top', 'left', 'right']}>
      {barra}
      <Cuerpo ref={scrollRef} style={{ flex: 1 }} contentContainerStyle={scroll ? [s.contenido, contenidoStyle] : undefined} keyboardShouldPersistTaps="handled">
        {scroll ? children : <View style={[s.contenido, { flex: 1 }, contenidoStyle]}>{children}</View>}
      </Cuerpo>
      {pie && <View style={[s.pie, { paddingBottom: espacio[16] + bottom }]}>{pie}</View>}
    </SafeAreaView>
  );
}

// ---------- Lista de opciones de menú (Cuenta): filas tocables de 56 dp con ícono, título, valor opcional y flecha.
export function ListaMenu({ children }) {
  return (
    <View style={{ borderRadius: radio.l, overflow: 'hidden', borderWidth: 1, borderColor: color.bordeSutil, gap: 1, backgroundColor: color.bordeSutil }}>
      {children}
    </View>
  );
}
export function FilaMenu({ icono, titulo, valor, onPress, accessibilityLabel }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? (valor ? `${titulo}, ${valor}` : titulo)}
      style={({ pressed, focused }) => [{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: espacio[12], paddingHorizontal: espacio[16], paddingVertical: espacio[12],
        backgroundColor: pressed ? color.fondoSutil : color.fondoSuperficie }, focused && s.foco]}>
      {icono && <Icono nombre={icono} tam={22} color={color.textoSecundario} />}
      <Texto style={{ flex: 1 }}>{titulo}</Texto>
      {!!valor && <Texto variante="pequeno" color={color.textoSecundario} style={{ flexShrink: 1, textAlign: 'right' }}>{valor}</Texto>}
      <Icono nombre="chevron-forward" tam={20} color={color.textoSecundario} />
    </Pressable>
  );
}

export function Seccion({ titulo, accion, children, style }) {
  return (
    <View style={[{ gap: espacio[12] }, style]}>
      {(titulo || accion) && (
        <View style={[s.fila4, { justifyContent: 'space-between', flexWrap: 'wrap' }]}>
          {titulo ? <Texto variante="h3" accessibilityRole="header" aria-level={2} style={{ flexShrink: 1 }}>{titulo}</Texto> : <View />}
          {accion}
        </View>
      )}
      {children}
    </View>
  );
}

// Estilos compartidos. Se arman con los colores del tema y se vuelven a armar si cambia (claro / oscuro).
export const s = {};
const armarEstilos = () => Object.assign(s, {
  boton: { minHeight: areaTactil, maxWidth: '100%', paddingVertical: espacio[12], paddingHorizontal: espacio[24], borderRadius: radio.completo, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: espacio[8], alignSelf: 'flex-start' },
  foco: { outlineWidth: 3, outlineColor: color.bordeFoco, outlineStyle: 'solid', outlineOffset: 2 },
  caja: { minHeight: areaTactil, paddingVertical: espacio[12], paddingHorizontal: espacio[16], borderRadius: radio.m, borderWidth: 1, borderColor: color.bordeControl },
  fila4: { flexDirection: 'row', alignItems: 'center', gap: espacio[4] },
  tactil: { width: areaTactil, height: areaTactil, alignItems: 'center', justifyContent: 'center' },
  casilla: { width: 20, height: 20, borderRadius: 4, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  chip: { minHeight: areaTactil, maxWidth: '100%', paddingVertical: espacio[12], paddingHorizontal: espacio[16], borderRadius: radio.completo, flexDirection: 'row', alignItems: 'center', gap: espacio[8] },
  insignia: { maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: espacio[4], paddingVertical: espacio[4], paddingHorizontal: espacio[8], borderRadius: radio.completo, alignSelf: 'flex-start' },
  segmentado: { flexDirection: 'row', padding: espacio[4], gap: espacio[4], borderRadius: radio.completo, backgroundColor: color.fondoSutil, borderWidth: 1, borderColor: color.bordeControl },
  segmento: { flex: 1, minHeight: 40, paddingVertical: espacio[8], paddingHorizontal: espacio[8], borderRadius: radio.completo, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: espacio[4] },
  contenido: { padding: espacio[16], gap: espacio[24], paddingBottom: espacio[24], width: '100%', maxWidth: 640, alignSelf: 'center' },
  pie: { padding: espacio[16], borderTopWidth: 1, borderTopColor: color.bordeSutil, backgroundColor: color.fondoSuperficie, gap: espacio[8], width: '100%', maxWidth: 640, alignSelf: 'center' },
  tarjeta: { backgroundColor: color.fondoSuperficie, borderRadius: radio.l, borderWidth: 1, borderColor: color.bordeSutil, padding: espacio[16], gap: espacio[12] },
});
armarEstilos();
alCambiarEsquema(armarEstilos);
