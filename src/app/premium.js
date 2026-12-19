// Paywall. Las funciones Premium se ven con candado en la app para que se puedan desbloquear.
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pantalla, BarraSuperior, Texto, Boton, Icono, s } from '../componentes';
import { api } from '../servicios';
import { useSesion } from '../estado/sesion';
import { color, espacio } from '../tema';

export default function Premium() {
  const { t } = useTranslation();
  const { entrar } = useSesion();
  // `siguiente`: a dónde ir tras comprar (p. ej. el resumen del mes, si se llegó desde ahí).
  const { siguiente } = useLocalSearchParams();
  const cerrar = () => (router.canGoBack() ? router.back() : router.replace('/grupos'));
  return (
    <Pantalla barra={<BarraSuperior titulo={t('paywall.titulo')} onVolver={cerrar} />}
      pie={<>
        <Boton texto={t('paywall.probar')} anchoCompleto onPress={async () => { entrar(await api.demo.alternarPremium()); if (siguiente) router.replace(siguiente); else cerrar(); }} />
        <Boton texto={t('paywall.ahoraNo')} estilo="fantasma" anchoCompleto onPress={cerrar} />
      </>}>
      <Texto>{t('paywall.texto')}</Texto>
      <View style={s.tarjeta}>
        {[['bar-chart-outline', 'b3'], ['paper-plane-outline', 'b1'], ['camera-outline', 'b2']].map(([ic, k]) => (
          <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: espacio[12] }}>
            <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: color.fondoMarca, alignItems: 'center', justifyContent: 'center' }}>
              <Icono nombre={ic} tam={20} color={color.accionPrimaria} />
            </View>
            <Texto style={{ flex: 1 }}>{t(`paywall.${k}`)}</Texto>
          </View>
        ))}
      </View>
      <Texto variante="pequeno" color={color.textoSecundario}>{t('paywall.privacidad')}</Texto>
      <Texto variante="leyenda" color={color.textoSecundario}>{t('paywall.nota')}</Texto>
    </Pantalla>
  );
}
