import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { BarraSuperior, Boton, Pantalla, Seccion, Texto } from '../componentes';
import { useSesion } from '../estado/sesion';
import { volver } from '../logica/navegacion';
import { color } from '../tema';

const SECCIONES = ['datos', 'uso', 'externos', 'conservacion'];

export default function Privacidad() {
  const { t } = useTranslation();
  const { usuario } = useSesion();
  return (
    <Pantalla barra={<BarraSuperior titulo={t('privacidad.titulo')} onVolver={() => volver(usuario ? '/cuenta' : '/bienvenida')} />}>
      <Texto variante="h2" accessibilityRole="header">{t('privacidad.encabezado')}</Texto>
      <Texto color={color.textoSecundario}>{t('privacidad.alcance')}</Texto>
      {SECCIONES.map((clave) => (
        <Seccion key={clave} titulo={t('privacidad.' + clave + '.titulo')}>
          <Texto>{t('privacidad.' + clave + '.texto')}</Texto>
        </Seccion>
      ))}
      <Boton texto={t('privacidad.gestionarDatos')} estilo="contorno" icono="shield-checkmark-outline" anchoCompleto onPress={() => router.push('/eliminacion-de-cuenta')} />
      <Boton texto={t('ayudaPrototipo.titulo')} estilo="fantasma" icono="help-circle-outline" anchoCompleto onPress={() => router.push('/ayuda')} />
    </Pantalla>
  );
}
