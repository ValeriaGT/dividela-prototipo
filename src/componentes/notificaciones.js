// Flujo I · Notificaciones: bandeja, campana con contador, hoja que pide activar los avisos,
// diálogo del teléfono (simulado) y aviso del teléfono (simulado, arriba de la pantalla).
import { View, Pressable, Modal, Switch, Platform } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { color, espacio, radio } from '../tema';
import { formatearMonto, formatearFecha } from '../logica/formato';
import { TIPOS_AVISO } from '../logica/notificaciones';
import { Isotipo } from '../marca';
import { Texto, Icono, Boton, s } from './base';
import { HojaInferior } from './sistema';

/** Título y texto de un aviso, en el idioma de quien lo recibe. */
export function textoAviso(t, aviso, idioma) {
  const m = (v) => formatearMonto(v, idioma, aviso.datos.moneda ?? aviso.grupoMoneda);
  const d = aviso.datos;
  const p = { nombre: aviso.actorNombre, grupo: aviso.grupoNombre, descripcion: d.descripcion,
    parte: d.parte != null ? m(d.parte) : '', monto: d.monto != null ? m(d.monto) : '',
    pct: d.pct, gastado: d.gastado != null ? m(d.gastado) : '', total: d.total != null ? m(d.total) : '' };
  // «Bruno dice que te pagó»: cuando ya lo confirmaste o rechazaste, el texto lo dice en vez de pedirlo otra vez.
  const sufijo = aviso.tipo === 'pago_por_confirmar' && d.estado === 'confirmado' ? 'Confirmado'
    : aviso.tipo === 'pago_por_confirmar' && d.estado === 'rechazado' ? 'Rechazado' : '';
  return { titulo: t(`notif.tipo.${aviso.tipo}.titulo`, p), texto: t(`notif.tipo.${aviso.tipo}.texto${sufijo}`, p) };
}

/** «ahora», «hace 5 min», «hace 3 h»; si es de otro día, la fecha. */
export function horaAviso(iso, idioma, t, ahora = new Date()) {
  const min = Math.round((ahora - new Date(iso)) / 60000);
  if (min < 1) return t('notif.ahora');
  try {
    const rtf = new Intl.RelativeTimeFormat(idioma, { numeric: 'auto', style: 'short' });
    if (min < 60) return rtf.format(-min, 'minute');
    if (min < 24 * 60) return rtf.format(-Math.round(min / 60), 'hour');
  } catch { /* sin Intl.RelativeTimeFormat: se muestra la fecha */ }
  return formatearFecha(iso, idioma, { day: 'numeric', month: 'short' });
}

const tintaTipo = (tipo) => (tipo === 'pago_rechazado' || tipo === 'presupuesto_limite' ? [color.estadoError, color.estadoErrorFondo]
  : tipo === 'pago_confirmado' || tipo === 'pago_marcado' ? [color.estadoExito, color.balanceTeDebenFondo]
    : tipo === 'pago_por_confirmar' || tipo === 'recordar_confirmar' || tipo === 'presupuesto_cerca' ? [color.balancePorConfirmar, color.balancePorConfirmarFondo]
      : [color.accionPrimaria, color.fondoMarca]);

/** Fila de la bandeja. Sin leer: fondo de marca, título en negrita y punto azul (no solo color: el lector dice «Sin leer»). */
export function FilaAviso({ aviso, onPress }) {
  const { t, i18n } = useTranslation();
  const { titulo, texto } = textoAviso(t, aviso, i18n.language);
  const [tinta, fondo] = tintaTipo(aviso.tipo);
  const hora = horaAviso(aviso.fecha, i18n.language, t);
  return (
    <Pressable onPress={onPress} accessibilityRole="button"
      accessibilityLabel={`${aviso.leido ? '' : `${t('notif.sinLeer')}. `}${titulo}. ${texto} ${aviso.grupoNombre}, ${hora}`}
      style={({ pressed, focused }) => [{ flexDirection: 'row', gap: espacio[12], paddingVertical: espacio[12], paddingHorizontal: espacio[16],
        backgroundColor: pressed ? color.fondoSutil : aviso.leido ? color.fondoSuperficie : color.fondoMarca }, focused && s.foco]}>
      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: aviso.leido ? color.fondoSutil : fondo, alignItems: 'center', justifyContent: 'center' }}>
        <Icono nombre={TIPOS_AVISO[aviso.tipo].icono} tam={20} color={tinta} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Texto variante={aviso.leido ? 'base' : 'baseEnfasis'}>{titulo}</Texto>
        <Texto variante="pequeno" color={color.textoSecundario}>{texto}</Texto>
        <Texto variante="leyenda" color={color.textoSecundario}>
          {hora}{!aviso.alTelefono ? ` · ${t('notif.noLlega')}` : ''}
        </Texto>
      </View>
      {!aviso.leido && <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color.accionPrimaria, marginTop: espacio[8] }} />}
    </Pressable>
  );
}

/** Campana de la barra superior con el número de avisos sin leer. */
export function CampanaAvisos({ cantidad = 0, onPress }) {
  const { t } = useTranslation();
  const txt = cantidad > 9 ? '9+' : String(cantidad);
  return (
    <Pressable onPress={onPress} accessibilityRole="button"
      accessibilityLabel={cantidad ? t('notif.campanaSinLeer', { count: cantidad }) : t('notif.campana')}
      style={({ focused }) => [s.tactil, focused && s.foco]}>
      <Icono nombre={cantidad ? 'notifications' : 'notifications-outline'} />
      {cantidad > 0 && (
        <View style={{ position: 'absolute', top: 6, right: 4, minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 9,
          backgroundColor: color.estadoError, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: color.fondoBase }}>
          <Texto variante="leyenda" color={color.textoSobreError} style={{ fontSize: 11, lineHeight: 13 }}>{txt}</Texto>
        </View>
      )}
    </Pressable>
  );
}

/** Estado del permiso del teléfono, con la acción que corresponde. */
export function TarjetaEstadoAvisos({ permiso, onActivar, onAjustesTelefono, compacta }) {
  const { t } = useTranslation();
  const [icono, tinta, fondo] = permiso === 'concedido' ? ['notifications', color.estadoExito, color.balanceTeDebenFondo]
    : permiso === 'denegado' ? ['notifications-off-outline', color.estadoError, color.estadoErrorFondo]
      : ['notifications-off-outline', color.accionPrimaria, color.fondoMarca];
  if (compacta && permiso === 'concedido') return null;
  return (
    <View style={[s.tarjeta, { backgroundColor: fondo, borderColor: fondo, gap: espacio[8] }]}>
      <View style={{ flexDirection: 'row', gap: espacio[12], alignItems: 'flex-start' }}>
        <Icono nombre={icono} tam={22} color={tinta} />
        <View style={{ flex: 1, gap: 2 }}>
          <Texto variante="baseEnfasis">{t(`notif.estado.${permiso}.titulo`)}</Texto>
          <Texto variante="pequeno" color={color.textoSecundario}>{t(`notif.estado.${permiso}.texto`)}</Texto>
        </View>
      </View>
      {permiso === 'sin_preguntar' && <Boton texto={t('notif.estado.sin_preguntar.boton')} icono="notifications-outline" onPress={onActivar} anchoCompleto />}
      {permiso === 'denegado' && <Boton texto={t('notif.estado.denegado.boton')} estilo="contorno" icono="settings-outline" onPress={onAjustesTelefono} anchoCompleto />}
    </View>
  );
}

/** Fila con interruptor para una categoría de avisos. */
export function FilaCategoriaAviso({ categoria, valor, onCambio, deshabilitada }) {
  const { t } = useTranslation();
  const titulo = t(`notif.categoria.${categoria}.titulo`);
  return (
    <Pressable onPress={() => !deshabilitada && onCambio(!valor)} accessibilityRole="switch" accessibilityState={{ checked: valor, disabled: deshabilitada }}
      accessibilityLabel={`${titulo}. ${t(`notif.categoria.${categoria}.texto`)}`}
      style={({ focused }) => [{ flexDirection: 'row', alignItems: 'center', gap: espacio[12], minHeight: 64, paddingVertical: espacio[12], paddingHorizontal: espacio[16],
        backgroundColor: color.fondoSuperficie, opacity: deshabilitada ? 0.55 : 1 }, focused && s.foco]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Texto variante="baseEnfasis">{titulo}</Texto>
        <Texto variante="pequeno" color={color.textoSecundario}>{t(`notif.categoria.${categoria}.texto`)}</Texto>
      </View>
      <Switch value={valor} onValueChange={onCambio} disabled={deshabilitada} importantForAccessibility="no" accessibilityElementsHidden
        trackColor={{ false: color.bordeControl, true: color.accionPrimaria }} thumbColor={color.fondoSuperficie}
        {...(Platform.OS === 'web' ? { activeThumbColor: color.fondoSuperficie } : {})} />
    </Pressable>
  );
}

/** Cómo se ve el aviso en el teléfono. Se usa en la vista previa y en el aviso simulado de arriba. */
export function TarjetaTelefono({ titulo, texto, hora, onPress, etiqueta }) {
  const { t } = useTranslation();
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={etiqueta ?? `${titulo}. ${texto}`}
      style={{ backgroundColor: color.fondoSuperficie, borderRadius: radio.l, padding: espacio[12], gap: espacio[4],
        borderWidth: 1, borderColor: color.bordeSutil, shadowColor: '#0C1B39', shadowOpacity: 0.18, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: espacio[8] }}>
        <Isotipo alto={16} />
        <Texto variante="leyenda" color={color.textoSecundario}>Dividela · {hora ?? t('notif.ahora')}</Texto>
      </View>
      <Texto variante="baseEnfasis" numberOfLines={1}>{titulo}</Texto>
      <Texto variante="pequeno" color={color.textoSecundario} numberOfLines={2}>{texto}</Texto>
    </Pressable>
  );
}

/** Aviso del teléfono simulado: baja desde arriba, se toca para abrir la pantalla. */
export function AvisoTelefono({ aviso, onAbrir, onCerrar }) {
  const { t, i18n } = useTranslation();
  const { top } = useSafeAreaInsets();
  if (!aviso) return null;
  const { titulo, texto } = textoAviso(t, aviso, i18n.language);
  return (
    <View pointerEvents="box-none" accessibilityLiveRegion="polite"
      style={{ position: 'absolute', top: top + espacio[8], left: espacio[8], right: espacio[8], alignItems: 'center', zIndex: 50 }}>
      <View style={{ width: '100%', maxWidth: 480, gap: espacio[4] }}>
        <TarjetaTelefono titulo={titulo} texto={texto} onPress={onAbrir} etiqueta={`${t('notif.telefonoSimulado')}. ${titulo}. ${texto}`} />
        <Pressable onPress={onCerrar} accessibilityRole="button" accessibilityLabel={t('comun.cerrar')} hitSlop={8}
          style={{ alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: espacio[4], paddingVertical: espacio[4], paddingHorizontal: espacio[12], borderRadius: radio.completo, backgroundColor: color.fondoInverso }}>
          <Texto variante="leyenda" color={color.textoInverso}>{t('notif.telefonoSimulado')}</Texto>
          <Icono nombre="close" tam={14} color={color.textoInverso} />
        </Pressable>
      </View>
    </View>
  );
}

/**
 * Hoja de Dividela que explica para qué son los avisos ANTES del diálogo del teléfono.
 * Se muestra justo después de algo que hace útil el aviso (agregar un gasto, marcar «Ya pagué»), nunca al crear la cuenta.
 */
export function HojaPedirAvisos({ visible, motivo = 'general', nombre, onSi, onNo }) {
  const { t } = useTranslation();
  return (
    <HojaInferior visible={visible} onCerrar={onNo} titulo={t(`notif.pedir.${motivo}.titulo`, { nombre })} rol="dialog"
      pie={<>
        <Boton texto={t('notif.pedir.si')} icono="notifications-outline" onPress={onSi} anchoCompleto />
        <Boton texto={t('notif.pedir.no')} estilo="fantasma" onPress={onNo} anchoCompleto />
      </>}>
      <View style={{ gap: espacio[12] }}>
        <Texto color={color.textoSecundario}>{t(`notif.pedir.${motivo}.texto`, { nombre })}</Texto>
        <View style={{ gap: espacio[8] }}>
          {[['receipt-outline', 'lista1'], ['checkmark-circle-outline', 'lista2'], ['time-outline', 'lista3']].map(([ic, k]) => (
            <View key={k} style={{ flexDirection: 'row', gap: espacio[12], alignItems: 'center' }}>
              <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: color.fondoMarca, alignItems: 'center', justifyContent: 'center' }}>
                <Icono nombre={ic} tam={18} color={color.accionPrimaria} />
              </View>
              <Texto style={{ flex: 1 }}>{t(`notif.pedir.${k}`)}</Texto>
            </View>
          ))}
        </View>
        <Texto variante="pequeno" color={color.textoSecundario}>{t('notif.pedir.nota')}</Texto>
      </View>
    </HojaInferior>
  );
}

/** Diálogo del sistema (Android 13+ pide el permiso POST_NOTIFICATIONS). Simulado: en la app real lo dibuja el teléfono. */
export function DialogoSistemaAvisos({ visible, onPermitir, onNoPermitir }) {
  const { t } = useTranslation();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onNoPermitir}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', alignItems: 'center', padding: espacio[24] }}>
        <View accessibilityRole="alert" style={{ width: '100%', maxWidth: 340, backgroundColor: '#EEF0F6', borderRadius: 28, padding: espacio[24], gap: espacio[16], alignItems: 'center' }}>
          <Texto variante="leyenda" color={color.textoSecundario}>{t('notif.sistema.etiqueta')}</Texto>
          <Icono nombre="notifications-outline" tam={28} color="#3D4A63" />
          <Texto variante="h3" style={{ textAlign: 'center' }}>{t('notif.sistema.pregunta')}</Texto>
          <View style={{ alignSelf: 'stretch', gap: espacio[8] }}>
            <Pressable onPress={onPermitir} accessibilityRole="button" style={{ minHeight: 48, borderRadius: radio.completo, backgroundColor: '#3D5AA8', alignItems: 'center', justifyContent: 'center' }}>
              <Texto variante="boton" color="#FFFFFF">{t('notif.sistema.permitir')}</Texto>
            </Pressable>
            <Pressable onPress={onNoPermitir} accessibilityRole="button" style={{ minHeight: 48, borderRadius: radio.completo, backgroundColor: '#DDE1EC', alignItems: 'center', justifyContent: 'center' }}>
              <Texto variante="boton" color="#1B2438">{t('notif.sistema.noPermitir')}</Texto>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
