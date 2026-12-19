// Flujo A · Ve el grupo y quién lo invitó ANTES de crear cuenta. También es el destino del enlace /unirse/CODIGO.
import { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pantalla, BarraSuperior, Texto, Boton, Icono, EstadoVacio, EstadoError, Cargando, ICONO_TIPO, s, useAviso } from '../../componentes';
import { api, CODIGOS_ERROR } from '../../servicios';
import { useConsulta, useSesion } from '../../estado/sesion';
import { color, espacio } from '../../tema';

export default function VistaInvitacion() {
  const { codigo } = useLocalSearchParams();
  const { t } = useTranslation();
  const { usuario } = useSesion();
  const aviso = useAviso();
  const [ocupado, setOcupado] = useState(false);
  const { datos, cargando, error } = useConsulta(() => api.vistaPreviaCodigo(codigo), [codigo]);

  const unirme = async () => {
    if (!usuario) { router.push({ pathname: '/crear-cuenta', params: { codigo } }); return; }
    setOcupado(true);
    try { const g = await api.unirseConCodigo(codigo); router.replace(`/grupo/${g.id}`); }
    catch { aviso(t('comun.errorGenerico'), { tipo: 'error' }); } finally { setOcupado(false); }
  };

  return (
    <Pantalla barra={<BarraSuperior titulo={t('invitacion.titulo')} onVolver={() => (router.canGoBack() ? router.back() : router.replace('/'))} />}
      pie={datos && <>
        {datos.yaEresMiembro
          ? <Boton texto={t('invitacion.abrirGrupo')} onPress={() => router.replace(`/grupo/${datos.grupo.id}`)} anchoCompleto />
          : <Boton texto={t('invitacion.unirme')} onPress={unirme} cargando={ocupado} anchoCompleto />}
        {!usuario && <Boton texto={t('invitacion.yaTengo')} estilo="secundario" onPress={() => router.push({ pathname: '/iniciar-sesion', params: { codigo } })} anchoCompleto />}
        <Boton texto={t('invitacion.otroCodigo')} estilo="fantasma" onPress={() => router.replace('/unirse')} anchoCompleto />
      </>}>
      {cargando && <Cargando filas={1} />}
      {error && (error.codigo === CODIGOS_ERROR.CODIGO_INVALIDO
        ? <EstadoVacio ilustracion="invitacionVencida" titulo={t('codigo.vencidaTitulo')} texto={t('codigo.invalido')}
            accion={<Boton texto={t('invitacion.otroCodigo')} estilo="secundario" onPress={() => router.replace('/unirse')} />} />
        : <EstadoError error={error} />)}
      {datos && (
        <View style={[s.tarjeta, { alignItems: 'center', paddingVertical: espacio[32] }]}>
          <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: color.fondoMarca, alignItems: 'center', justifyContent: 'center' }}>
            <Icono nombre={ICONO_TIPO[datos.grupo.tipo]} tam={32} color={color.accionSecundariaTexto} />
          </View>
          <Texto variante="h2" style={{ textAlign: 'center' }}>{datos.grupo.nombre}</Texto>
          <Texto color={color.textoSecundario}>{t(`tipos.${datos.grupo.tipo}.nombre`)} · {t('invitacion.miembros', { count: datos.grupo.cantidadMiembros })}</Texto>
          <Texto variante="baseEnfasis">{datos.yaEresMiembro ? t('invitacion.yaEstas') : t('invitacion.invitadoPor', { nombre: datos.invitadoPor })}</Texto>
        </View>
      )}
    </Pantalla>
  );
}
