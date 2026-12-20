// Componentes del flujo D (saldar con confirmación de las dos partes) y del flujo E (recordatorios).
import { useState } from 'react';
import { View, Pressable, Image, Modal, Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useTranslation } from 'react-i18next';
import { color, espacio, radio } from '../tema';
import { formatearFecha } from '../logica/formato';
import { useMonto } from '../estado/moneda';
import { Texto, Icono, Boton, InsigniaEstado, Ayuda, s } from './base';

// ---------- Subir comprobante: obligatorio para transferencias; cámara o galería; se puede recortar.
export function SubirComprobante({ uri, onCambio, error }) {
  const { t } = useTranslation();
  const elegir = async (origen) => {
    const opciones = { mediaTypes: ['images'], allowsEditing: true, quality: 0.6 };
    if (origen === 'camara' && Platform.OS !== 'web') {
      const permiso = await ImagePicker.requestCameraPermissionsAsync();
      if (!permiso.granted) return;
    }
    const r = origen === 'camara' && Platform.OS !== 'web'
      ? await ImagePicker.launchCameraAsync(opciones)
      : await ImagePicker.launchImageLibraryAsync(opciones);
    if (!r.canceled && r.assets?.[0]?.uri) onCambio(r.assets[0].uri);
  };
  return (
    <View style={{ gap: espacio[8] }}>
      <Texto variante="etiqueta">{t('saldar.comprobante')}</Texto>
      {uri ? (
        <View style={[s.tarjeta, { flexDirection: 'row', alignItems: 'center', borderColor: color.bordeControl }]}>
          <Image source={{ uri }} style={{ width: 48, height: 64, borderRadius: radio.s, backgroundColor: color.fondoSutil }} accessibilityIgnoresInvertColors />
          <View style={{ flex: 1, gap: 2 }}>
            <Texto variante="baseEnfasis">{t('pago.verComprobante')}</Texto>
            <Texto variante="leyenda" color={color.textoSecundario}>{t('saldar.soloGrupo')}</Texto>
          </View>
          <Pressable onPress={() => onCambio(null)} accessibilityRole="button" accessibilityLabel={t('comun.cancelar')} style={s.tactil}>
            <Icono nombre="close" tam={20} color={color.textoSecundario} />
          </Pressable>
        </View>
      ) : (
        <View style={{ alignItems: 'center', gap: espacio[8], padding: espacio[16], borderRadius: radio.l,
          borderWidth: error ? 2 : 1.5, borderStyle: error ? 'solid' : 'dashed', borderColor: error ? color.estadoError : color.bordeControl,
          backgroundColor: error ? color.estadoErrorFondo : color.fondoSuperficie }}>
          <Icono nombre="cloud-upload-outline" tam={32} color={error ? color.estadoError : color.accionPrimaria} />
          <Texto variante="baseEnfasis" style={{ textAlign: 'center' }}>{t('saldar.subir')}</Texto>
          <Texto variante="pequeno" color={color.textoSecundario} style={{ textAlign: 'center' }}>{t('saldar.tapar')}</Texto>
          <Texto variante="leyenda" color={color.textoSecundario} style={{ textAlign: 'center' }}>{t('saldar.soloGrupo')}</Texto>
          <View style={{ flexDirection: 'row', gap: espacio[8], alignSelf: 'stretch' }}>
            <Boton texto={t('saldar.camara')} icono="camera-outline" estilo="secundario" onPress={() => elegir('camara')} style={{ flex: 1 }} />
            <Boton texto={t('saldar.galeria')} icono="image-outline" estilo="secundario" onPress={() => elegir('galeria')} style={{ flex: 1 }} />
          </View>
        </View>
      )}
      {error && <Ayuda texto={t('saldar.faltaComprobante')} error />}
    </View>
  );
}

// ---------- Visor del comprobante: enlace de texto centrado, debajo de los botones de la tarjeta (sin ícono).
function VerComprobante({ pago, contexto }) {
  const { t } = useTranslation();
  const [abierto, setAbierto] = useState(false);
  if (!pago.comprobanteUri && !pago.comprobanteDemo) return null;
  return (
    <>
      <Pressable onPress={() => setAbierto(true)} accessibilityRole="button"
        accessibilityLabel={t('pago.accionConContexto', { accion: t('pago.verComprobante'), ...contexto })}
        style={({ focused, pressed }) => [{ alignSelf: 'center', alignItems: 'center', justifyContent: 'center', minHeight: 48, paddingHorizontal: espacio[16],
          borderRadius: radio.m, backgroundColor: pressed ? color.fondoSutil : 'transparent' }, focused && s.foco]}>
        <Texto variante="etiqueta" color={color.textoEnlace}>{t('pago.verComprobante')}</Texto>
      </Pressable>
      <Modal visible={abierto} transparent animationType="fade" onRequestClose={() => setAbierto(false)} accessibilityLabel={t('pago.verComprobante')}>
        <View accessibilityViewIsModal
          style={{ flex: 1, backgroundColor: 'rgba(12,27,57,0.85)', alignItems: 'center', justifyContent: 'center', padding: espacio[24], gap: espacio[16] }}>
          {pago.comprobanteUri ? (
            <Image source={{ uri: pago.comprobanteUri }} resizeMode="contain" accessibilityLabel={t('saldar.comprobante')}
              style={{ width: '100%', flex: 1, maxHeight: '75%' }} />
          ) : (
            <View style={[s.tarjeta, { width: '100%', maxWidth: 320, alignItems: 'center' }]}>
              <Icono nombre="receipt-outline" tam={48} color={color.textoSecundario} />
              <Texto variante="pequeno" color={color.textoSecundario} style={{ textAlign: 'center' }}>{t('pago.comprobanteDemo', { monto: contexto.monto })}</Texto>
            </View>
          )}
          <Boton texto={t('comun.cerrar')} estilo="secundario" onPress={() => setAbierto(false)} style={{ alignSelf: 'center' }} />
        </View>
      </Modal>
    </>
  );
}

// ---------- Tarjeta de pago: los 5 casos del Figma, según el estado y quién la mira.
export function TarjetaPago({ pago, usuarioId, nombre, acciones = {}, ocupado, onAbrirGrupo }) {
  const { t, i18n } = useTranslation();
  const soyPagador = pago.de === usuarioId;
  const soyReceptor = pago.para === usuarioId;
  const { fm } = useMonto(pago.moneda ?? undefined);
  const monto = fm(pago.monto);
  const n = (uid) => nombre(uid);
  const contexto = { monto, nombre: n(soyPagador ? pago.para : pago.de) };
  const recordado = pago.recordatorios?.length > 0;

  // Frase según quién mira: «Le pagaste a X» / «X te pagó» / «X le pagó a Y».
  const tituloHecho = soyPagador ? t('pago.lePagasteA', { nombre: n(pago.para) })
    : soyReceptor ? t('pago.tePago', { nombre: n(pago.de) })
    : t('pago.lePago', { de: n(pago.de), para: n(pago.para) });

  let insignia = pago.estado, titulo, texto, colMonto = color.textoPrincipal, botones = null;
  if (pago.estado === 'por_confirmar' && soyPagador) {
    if (recordado) insignia = 'recordatorio';
    titulo = t('pago.lePagasteA', { nombre: n(pago.para) });
    texto = t('pago.esperando', { nombre: n(pago.para) });
    if (acciones.recordar) botones = <Boton texto={t('pago.recordar')} estilo="contorno" icono="notifications-outline" onPress={acciones.recordar} cargando={ocupado} anchoCompleto />;
  } else if (pago.estado === 'por_confirmar' && soyReceptor) {
    titulo = t('pago.dicePago', { nombre: n(pago.de) });
    texto = t(pago.comprobanteRetirado ? 'pago.comprobanteRetirado' : pago.metodo === 'transferencia' ? 'pago.porTransferencia' : 'pago.enEfectivo');
    colMonto = color.balanceTeDeben;
    if (acciones.confirmar && acciones.rechazar) botones = (
      <>
        <Boton texto={t('pago.siConfirmar')} accessibilityLabel={t('pago.accionConContexto', { accion: t('pago.siConfirmar'), ...contexto })} onPress={acciones.confirmar} cargando={ocupado} anchoCompleto />
        <Boton texto={t('pago.noLlego')} accessibilityLabel={t('pago.accionConContexto', { accion: t('pago.noLlego'), ...contexto })} estilo="peligro" onPress={acciones.rechazar} deshabilitado={ocupado} anchoCompleto />
      </>
    );
  } else if (pago.estado === 'confirmado') {
    titulo = tituloHecho;
    texto = t('pago.confirmadoTexto', { fecha: formatearFecha(pago.resueltoEn ?? pago.creadoEn, i18n.language) });
  } else if (pago.estado === 'rechazado') {
    titulo = tituloHecho;
    texto = t('pago.rechazadoTexto', { nombre: n(pago.para) });
    if (soyPagador && acciones.marcarDeNuevo) botones = <Boton texto={t('pago.marcarDeNuevo')} estilo="secundario" onPress={acciones.marcarDeNuevo} anchoCompleto />;
  } else {
    titulo = t('pago.lePago', { de: n(pago.de), para: n(pago.para) });
    texto = t('pago.esperando', { nombre: n(pago.para) });
  }

  return (
    <View style={s.tarjeta}>
      <InsigniaEstado estado={insignia} />
      <Texto color={color.textoSecundario}>{titulo}</Texto>
      <Texto variante="montoMediano" color={colMonto}>{monto}</Texto>
      <Texto variante="pequeno" color={color.textoSecundario}>{texto}</Texto>
      {botones ?? (pago.estado !== 'confirmado' && !!onAbrirGrupo
        ? <Boton texto={t('saldar.volverGrupo')} estilo="contorno" onPress={onAbrirGrupo} anchoCompleto />
        : null)}
      <VerComprobante pago={pago} contexto={contexto} />
    </View>
  );
}

// ---------- Aviso de recordatorio (dentro de la app)
export function AvisoRecordatorio({ titulo, texto, accion }) {
  return (
    <View style={{ flexDirection: 'row', gap: espacio[12], padding: espacio[16], borderRadius: radio.l, backgroundColor: color.estadoInformacionFondo, borderWidth: 1, borderColor: color.estadoInformacion }}>
      <Icono nombre="notifications-outline" color={color.estadoInformacion} />
      <View style={{ flex: 1, gap: espacio[8] }}>
        <Texto variante="baseEnfasis">{titulo}</Texto>
        <Texto variante="pequeno" color={color.textoSecundario}>{texto}</Texto>
        {accion}
      </View>
    </View>
  );
}
