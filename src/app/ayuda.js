import { Linking } from 'react-native';
import { useTranslation } from 'react-i18next';
import { BarraSuperior, Boton, Pantalla, Seccion, Texto, useAviso } from '../componentes';
import { useSesion } from '../estado/sesion';
import { volver } from '../logica/navegacion';
import { color } from '../tema';

const TEMAS = ['pagos', 'borrador', 'cambio'];
const INCIDENTES = 'https://github.com/ValeriaGT/dividela-prototipo/issues';

export default function AyudaPrototipo() {
  const { t } = useTranslation();
  const { usuario } = useSesion();
  const aviso = useAviso();
  return (
    <Pantalla barra={<BarraSuperior titulo={t('ayudaPrototipo.titulo')} onVolver={() => volver(usuario ? '/cuenta' : '/privacidad')} />}>
      {TEMAS.map((clave) => (
        <Seccion key={clave} titulo={t('ayudaPrototipo.' + clave + '.titulo')}>
          <Texto>{t('ayudaPrototipo.' + clave + '.texto')}</Texto>
        </Seccion>
      ))}
      <Seccion titulo={t('ayudaPrototipo.contacto')}>
        <Texto variante="pequeno" color={color.textoSecundario}>{t('ayudaPrototipo.avisoPublico')}</Texto>
        <Boton texto={t('ayudaPrototipo.abrir')} icono="open-outline" estilo="contorno" anchoCompleto
          onPress={() => Linking.openURL(INCIDENTES).catch(() => aviso(t('comun.errorGenerico'), { tipo: 'error' }))} />
      </Seccion>
    </Pantalla>
  );
}
