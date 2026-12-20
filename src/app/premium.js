import { useRef, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pantalla, BarraSuperior, Texto, Boton, BotonDegradado, Icono, Seccion, useAviso, s } from '../componentes';
import { EnlacePrivacidad } from '../componentes/privacidad';
import { api } from '../servicios';
import { useSesion } from '../estado/sesion';
import { volver } from '../logica/navegacion';
import { color, espacio } from '../tema';

const BENEFICIOS = [
  ['bar-chart-outline', 'resumen'],
  ['paper-plane-outline', 'telegram'],
  ['camera-outline', 'foto'],
];

export default function Premium() {
  const { t } = useTranslation();
  const { usuario, entrar } = useSesion();
  const { siguiente } = useLocalSearchParams();
  const destino = typeof siguiente === 'string' && /^\/grupo\/[\w-]+\/resumen$/.test(siguiente) ? siguiente : null;
  const cerrar = () => volver('/grupos');
  const aviso = useAviso();
  const activando = useRef(false);
  const [ocupado, setOcupado] = useState(false);

  const activar = async () => {
    if (activando.current || !usuario) return;
    activando.current = true;
    setOcupado(true);
    try {
      entrar(await api.demo.fijarPremium(usuario.id, true));
      aviso(t('premium.ok'));
      if (destino) router.replace(destino);
      else cerrar();
    } catch {
      aviso(t('comun.errorGenerico'), { tipo: 'error' });
    } finally {
      activando.current = false;
      setOcupado(false);
    }
  };

  return (
    <Pantalla barra={<BarraSuperior titulo={t('premium.titulo')} onVolver={cerrar} />}
      pie={
        <>
          {usuario?.premium ? (
            <Boton texto={t(destino ? 'comun.continuar' : 'suscripcion.gestionar')} anchoCompleto
              onPress={() => router.replace(destino ?? '/suscripcion')} />
          ) : usuario ? (
            <BotonDegradado texto={t('paywall.probar')} icono="star" cargando={ocupado} onPress={activar} />
          ) : (
            <Boton texto={t('bienvenida.iniciar')} anchoCompleto onPress={() => router.push({ pathname: '/iniciar-sesion', params: { destino: 'premium' } })} />
          )}
          <Boton texto={t('paywall.ahoraNo')} estilo="fantasma" anchoCompleto deshabilitado={ocupado} onPress={cerrar} />
        </>
      }>
      <View style={[s.tarjeta, { backgroundColor: color.fondoSutil, borderColor: color.bordeControl, gap: espacio[8] }]}>
        <Texto variante="etiqueta" color={color.premiumTexto}>{t('premium.demoEtiqueta')}</Texto>
        <Texto variante="h2" accessibilityRole="header">{t('premium.sinCobro')}</Texto>
        <Texto>{t('premium.demoCondiciones')}</Texto>
      </View>
      <Seccion titulo={t('premium.queIncluye')}>
        {BENEFICIOS.map(([icono, clave]) => (
          <View key={clave} style={[s.tarjeta, { flexDirection: 'row', alignItems: 'flex-start', gap: espacio[12] }]}>
            <Icono nombre={icono} color={color.textoEnlace} />
            <View style={{ flex: 1, gap: espacio[4] }}>
              <Texto variante="baseEnfasis">{t('premium.largo.' + clave + '.titulo')}</Texto>
              <Texto variante="pequeno" color={color.textoSecundario}>{t('premium.largo.' + clave + '.texto')}</Texto>
            </View>
          </View>
        ))}
      </Seccion>
      <Texto color={color.textoSecundario}>{t('premium.gratis')}</Texto>
      <EnlacePrivacidad />
    </Pantalla>
  );
}
