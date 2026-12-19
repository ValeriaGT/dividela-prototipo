// Flujo M · Gestionar la suscripción. La app original tenía una pantalla para ver el plan, cambiarlo y restaurar la compra;
// el rediseño solo dejaba comprar Premium. Cambiar de plan y cancelar se hace en Google Play (la app no cobra ni guarda
// datos de pago). El brief no define precio ni planes: esos datos quedan «Por definir».
import { useState } from 'react';
import { View, Linking } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Pantalla, BarraSuperior, Texto, Boton, Seccion, Cargando, EstadoError, TarjetaPremium, HojaPremium, useAviso, s } from '../componentes';
import { api } from '../servicios';
import { useConsulta, useSesion } from '../estado/sesion';
import { volver } from '../logica/navegacion';
import { color, espacio } from '../tema';

// Página de suscripciones de Google Play. En la app real se agrega ?sku=…&package=… para abrir directo la de Dividela.
const GOOGLE_PLAY_SUSCRIPCIONES = 'https://play.google.com/store/account/subscriptions';

function Dato({ etiqueta, valor }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: espacio[12] }}>
      <Texto color={color.textoSecundario}>{etiqueta}</Texto>
      <Texto variante="baseEnfasis" style={{ flexShrink: 1, textAlign: 'right' }}>{valor}</Texto>
    </View>
  );
}

export default function Suscripcion() {
  const { t } = useTranslation();
  const { usuario, entrar } = useSesion();
  const aviso = useAviso();
  const { datos, cargando, error, recargar } = useConsulta(() => api.obtenerSuscripcion(), [usuario?.id, usuario?.premium]);
  const [verPremium, setVerPremium] = useState(false);
  const [pagando, setPagando] = useState(false);
  const [restaurando, setRestaurando] = useState(false);
  const barra = <BarraSuperior titulo={t('suscripcion.titulo')} onVolver={() => volver('/cuenta')} />;
  if (cargando) return <Pantalla barra={barra}><Cargando /></Pantalla>;

  const pagar = async () => {
    setPagando(true);
    try { entrar(await api.comprarPremium()); setVerPremium(false); aviso(t('premium.ok')); }
    catch { aviso(t('comun.errorGenerico'), { tipo: 'error' }); } finally { setPagando(false); }
  };
  const restaurar = async () => {
    setRestaurando(true);
    try {
      const r = await api.restaurarCompra();
      entrar(r.usuario);
      aviso(t(r.restaurada ? 'suscripcion.restaurada' : 'suscripcion.sinCompras'), { tipo: r.restaurada ? undefined : 'info' });
    } catch { aviso(t('comun.errorGenerico'), { tipo: 'error' }); } finally { setRestaurando(false); }
  };
  const abrirGooglePlay = () => Linking.openURL(GOOGLE_PLAY_SUSCRIPCIONES).catch(() => aviso(t('comun.errorGenerico'), { tipo: 'error' }));

  return (
    <Pantalla barra={barra}>
      {error && <EstadoError error={error} onReintentar={recargar} />}
      {datos && (datos.activa ? (
        <>
          <View style={s.tarjeta}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: espacio[8] }}>
              <Texto variante="h3" style={{ flex: 1 }}>{t('premium.titulo')}</Texto>
              <View style={[s.insignia, { backgroundColor: color.balanceTeDebenFondo }]}>
                <Texto variante="leyenda" color={color.balanceTeDeben}>{t('cuenta.activo')}</Texto>
              </View>
            </View>
            <Dato etiqueta={t('suscripcion.plan')} valor={datos.plan ?? t('premium.precioPorDefinir')} />
            <Dato etiqueta={t('premium.precio')} valor={t('premium.precioPorDefinir')} />
            <Dato etiqueta={t('suscripcion.renovacion')} valor={datos.renuevaEl ?? t('premium.precioPorDefinir')} />
            <Dato etiqueta={t('suscripcion.tienda')} valor="Google Play" />
          </View>
          <Seccion titulo={t('suscripcion.cambiarTitulo')}>
            <Texto color={color.textoSecundario}>{t('suscripcion.cambiarTexto')}</Texto>
            <Boton texto={t('suscripcion.abrirGooglePlay')} estilo="contorno" icono="open-outline" onPress={abrirGooglePlay} anchoCompleto />
          </Seccion>
        </>
      ) : (
        <>
          <View style={s.tarjeta}>
            <Texto variante="h3">{t('suscripcion.gratisTitulo')}</Texto>
            <Texto color={color.textoSecundario}>{t('suscripcion.gratisTexto')}</Texto>
          </View>
          <TarjetaPremium activo={false} onObtener={() => setVerPremium(true)} />
          <HojaPremium visible={verPremium} onCerrar={() => setVerPremium(false)} onPagar={pagar} pagando={pagando} />
        </>
      ))}
      {/* Restaurar: solo si no tiene Premium activo (con Premium activo no hay nada que recuperar). */}
      {datos && !datos.activa && (
        <Seccion titulo={t('suscripcion.restaurarTitulo')}>
          <Texto color={color.textoSecundario}>{t('suscripcion.restaurarTexto')}</Texto>
          <Boton texto={t('suscripcion.restaurar')} estilo="secundario" icono="refresh-outline" onPress={restaurar} cargando={restaurando} anchoCompleto />
        </Seccion>
      )}
    </Pantalla>
  );
}
