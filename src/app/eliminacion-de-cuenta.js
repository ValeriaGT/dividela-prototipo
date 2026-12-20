import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { BarraSuperior, Boton, Cargando, Pantalla, Seccion, Texto, s } from '../componentes';
import { View } from 'react-native';
import { useSesion } from '../estado/sesion';
import { volver } from '../logica/navegacion';
import { color } from '../tema';

export default function EliminacionPublica() {
  const { t } = useTranslation();
  const { usuario } = useSesion();
  const continuar = () => {
    if (usuario) router.push('/eliminar-cuenta');
    else router.push({ pathname: '/iniciar-sesion', params: { destino: 'eliminar-cuenta' } });
  };

  return (
    <Pantalla barra={<BarraSuperior titulo={t('borradoWeb.titulo')} onVolver={() => volver(usuario ? '/cuenta' : '/bienvenida')} />}>
      <Texto variante="h2" accessibilityRole="header">{t('borradoWeb.encabezado')}</Texto>
      <Texto color={color.textoSecundario}>{t('borradoWeb.alcance')}</Texto>
      <Seccion titulo={t('borradoWeb.seElimina')}>
        <Texto>{t('borradoWeb.seEliminaTexto')}</Texto>
      </Seccion>
      <Seccion titulo={t('borradoWeb.seConserva')}>
        <Texto>{t('borradoWeb.seConservaTexto')}</Texto>
      </Seccion>
      <View style={s.tarjeta}>
        <Texto variante="baseEnfasis">{t('borradoWeb.como')}</Texto>
        <Texto>{t('borradoWeb.comoTexto')}</Texto>
        {usuario === undefined ? <Cargando filas={1} /> : (
          <Boton texto={t(usuario ? 'borradoWeb.revisar' : 'borradoWeb.entrar')} onPress={continuar} anchoCompleto />
        )}
      </View>
      <Boton texto={t('privacidad.titulo')} estilo="fantasma" onPress={() => router.push('/privacidad')} anchoCompleto />
    </Pantalla>
  );
}
