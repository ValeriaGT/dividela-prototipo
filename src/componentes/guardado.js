import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Boton, Texto, Icono } from './base';
import { color, espacio, radio } from '../tema';

export function EstadoBorrador({ estado, onGuardar, ocupado }) {
  const { t } = useTranslation();
  if (!estado) return null;
  return (
    <View style={{ gap: espacio[4], flexShrink: 1 }}>
      <Texto variante="pequeno" color={color.textoSecundario} accessibilityLiveRegion="polite">
        {t('guardado.borrador.' + estado)}
      </Texto>
      {estado === 'enPantalla' && onGuardar && (
        <Boton texto={t('guardado.guardarBorrador')} estilo="contorno" onPress={onGuardar} deshabilitado={ocupado} />
      )}
    </View>
  );
}

export function PieGuardado({ texto, mensaje, reintentar, ocupado, onPress }) {
  const { t } = useTranslation();
  return (
    <>
      {mensaje && (
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: espacio[8], backgroundColor: color.estadoErrorFondo,
          borderRadius: radio.m, padding: espacio[12] }}>
          <Icono tam={18} nombre="alert-circle-outline" color={color.estadoError} />
          <Texto variante="pequeno" color={color.estadoError} accessibilityRole="alert" accessibilityLiveRegion="polite" style={{ flex: 1 }}>
            {mensaje}
          </Texto>
        </View>
      )}
      <Boton texto={reintentar ? t('guardado.reintentar') : texto} onPress={onPress} cargando={ocupado} anchoCompleto />
    </>
  );
}
