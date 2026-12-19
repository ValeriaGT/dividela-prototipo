// Flujo A · Invitar por enlace o código (WhatsApp o cualquier app).
import { useState } from 'react';
import { View, Share, Linking, Pressable } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { volver } from '../../../logica/navegacion';
import { useTranslation } from 'react-i18next';
import { Pantalla, BarraSuperior, Texto, Boton, Icono, Cargando, s } from '../../../componentes';
import { api } from '../../../servicios';
import { useConsulta } from '../../../estado/sesion';
import { color, espacio } from '../../../tema';

export default function Invitar() {
  const { id, nuevo } = useLocalSearchParams();
  const { t } = useTranslation();
  const [copiado, setCopiado] = useState(null);
  const { datos } = useConsulta(async () => ({ inv: await api.obtenerInvitacion(id), grupo: await api.obtenerGrupo(id) }), [id]);
  const mensaje = datos && t('invitar.mensaje', { grupo: datos.grupo.nombre, enlace: datos.inv.enlace, codigo: datos.inv.codigo });
  const copiar = async (que, valor) => { await Clipboard.setStringAsync(valor); setCopiado(que); setTimeout(() => setCopiado(null), 2000); };
  const ir = () => router.replace(`/grupo/${id}`);
  const Dato = ({ etiqueta, valor, que, grande }) => (
    <View style={[s.tarjeta, { flexDirection: 'row', alignItems: 'center' }]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Texto variante="etiqueta" color={color.textoSecundario}>{etiqueta}</Texto>
        <Texto variante={grande ? 'montoMediano' : 'base'} numberOfLines={1} style={grande && { letterSpacing: 4 }}>{valor}</Texto>
      </View>
      <Pressable onPress={() => copiar(que, valor)} accessibilityRole="button" accessibilityLabel={`${t('invitar.copiar')} ${etiqueta}`}
        style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: espacio[4], paddingHorizontal: espacio[12] }}>
        <Icono nombre={copiado === que ? 'checkmark' : 'copy-outline'} tam={20} color={color.textoEnlace} />
        <Texto variante="etiqueta" color={color.textoEnlace}>{copiado === que ? t('invitar.copiado') : t('invitar.copiar')}</Texto>
      </Pressable>
    </View>
  );
  return (
    <Pantalla barra={<BarraSuperior titulo={t('invitar.titulo')} onVolver={nuevo ? undefined : () => volver(`/grupo/${id}`)} />}
      pie={datos && <>
        <Boton texto={t('invitar.whatsapp')} icono="logo-whatsapp" anchoCompleto onPress={() => Linking.openURL(`https://wa.me/?text=${encodeURIComponent(mensaje)}`)} />
        <Boton texto={t('invitar.compartir')} icono="share-outline" estilo="secundario" anchoCompleto onPress={() => Share.share({ message: mensaje })} />
        {nuevo && <Boton texto={t('invitar.despues')} estilo="fantasma" anchoCompleto onPress={ir} />}
      </>}>
      <Texto color={color.textoSecundario}>{t('invitar.texto')}</Texto>
      {!datos ? <Cargando filas={2} /> : <>
        <Dato etiqueta={t('invitar.codigo')} valor={datos.inv.codigo} que="codigo" grande />
        <Dato etiqueta={t('invitar.enlace')} valor={datos.inv.enlace} que="enlace" />
      </>}
    </Pantalla>
  );
}
