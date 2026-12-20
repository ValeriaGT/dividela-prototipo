import { useRef, useState } from 'react';
import { Linking, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pantalla, BarraSuperior, Texto, Boton, Seccion, TarjetaPremium, useAviso, s } from '../componentes';
import { api } from '../servicios';
import { useSesion } from '../estado/sesion';
import { volver } from '../logica/navegacion';
import { color } from '../tema';

const GOOGLE_PLAY_SUSCRIPCIONES = 'https://play.google.com/store/account/subscriptions';

export default function Suscripcion() {
  const { t } = useTranslation();
  const { usuario, entrar } = useSesion();
  const aviso = useAviso();
  const guardando = useRef(false);
  const [ocupado, setOcupado] = useState(false);
  const barra = <BarraSuperior titulo={t('suscripcion.titulo')} onVolver={() => volver('/cuenta')} />;

  const desactivar = async () => {
    if (guardando.current || !usuario?.premium) return;
    guardando.current = true;
    setOcupado(true);
    try {
      entrar(await api.demo.fijarPremium(usuario.id, false));
      aviso(t('suscripcion.demoDesactivada'));
    } catch {
      aviso(t('comun.errorGenerico'), { tipo: 'error' });
    } finally {
      guardando.current = false;
      setOcupado(false);
    }
  };

  return (
    <Pantalla barra={barra}>
      {usuario?.premium ? (
        <View style={s.tarjeta}>
          <Texto variante="h2" accessibilityRole="header">{t('suscripcion.demoActiva')}</Texto>
          <Texto color={color.textoSecundario}>{t('premium.demoCondiciones')}</Texto>
          <Boton texto={t('suscripcion.desactivarDemo')} estilo="contorno" anchoCompleto cargando={ocupado} onPress={desactivar} />
        </View>
      ) : (
        <>
          <View style={s.tarjeta}>
            <Texto variante="h2" accessibilityRole="header">{t('suscripcion.gratisTitulo')}</Texto>
            <Texto color={color.textoSecundario}>{t('suscripcion.gratisTexto')}</Texto>
          </View>
          <TarjetaPremium activo={false} onObtener={() => router.push('/premium')} />
        </>
      )}
      <Seccion titulo={t('suscripcion.gestionRealTitulo')}>
        <Texto color={color.textoSecundario}>{t('suscripcion.gestionRealTexto')}</Texto>
        <Boton texto={t('suscripcion.abrirGooglePlay')} icono="open-outline" estilo="contorno" anchoCompleto
          onPress={() => Linking.openURL(GOOGLE_PLAY_SUSCRIPCIONES).catch(() => aviso(t('comun.errorGenerico'), { tipo: 'error' }))} />
      </Seccion>
    </Pantalla>
  );
}
