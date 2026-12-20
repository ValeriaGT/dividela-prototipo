// Flujo A · Ve el grupo y quién lo invitó ANTES de crear cuenta. También es el destino del enlace /unirse/CODIGO.
import { useRef, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pantalla, BarraSuperior, Texto, Boton, Icono, EstadoVacio, EstadoError, Cargando, ICONO_TIPO, s, useAviso } from '../componentes';
import { api, CODIGOS_ERROR } from '../servicios';
import { useConsulta, useSesion } from '../estado/sesion';
import { volver } from '../logica/navegacion';
import { normalizarCodigo } from '../logica/invitacion';
import { color, espacio } from '../tema';

export function VistaInvitacion({ codigo: introducido }) {
  const codigo = normalizarCodigo(introducido);
  const { t } = useTranslation();
  const { usuario } = useSesion();
  const aviso = useAviso();
  const [ocupado, setOcupado] = useState(false);
  const uniendose = useRef(false);
  const { datos, cargando, error, recargar } = useConsulta(() => api.vistaPreviaCodigo(codigo), [codigo]);

  const unirme = async () => {
    if (uniendose.current || !usuario) return;
    uniendose.current = true;
    setOcupado(true);
    try {
      const g = await api.unirseConCodigo(codigo);
      router.replace({ pathname: `/grupo/${g.id}`, params: { desdeInvitacion: '1' } });
    } catch (e) {
      if (e.codigo === CODIGOS_ERROR.CODIGO_INVALIDO) recargar();
      else aviso(t('comun.errorGenerico'), { tipo: 'error' });
    } finally {
      uniendose.current = false;
      setOcupado(false);
    }
  };

  return (
    <Pantalla barra={<BarraSuperior titulo={t('invitacion.titulo')} onVolver={() => volver(usuario ? '/grupos' : '/bienvenida')} />}
      pie={datos && !error && usuario !== undefined && <>
        {usuario ? (
          datos.yaEresMiembro
            ? <Boton texto={t('invitacion.abrirGrupo')} onPress={() => router.replace({ pathname: `/grupo/${datos.grupo.id}`, params: { desdeInvitacion: '1' } })} anchoCompleto />
            : <Boton texto={t('invitacion.unirme')} onPress={unirme} cargando={ocupado} anchoCompleto />
        ) : (
          <>
            <Boton texto={t('invitacion.crearCuenta')} onPress={() => router.push({ pathname: '/crear-cuenta', params: { codigo } })} anchoCompleto />
            <Boton texto={t('invitacion.acceder')} estilo="secundario" onPress={() => router.push({ pathname: '/iniciar-sesion', params: { codigo } })} anchoCompleto />
          </>
        )}
        <Boton texto={t('invitacion.otroCodigo')} estilo="fantasma" onPress={() => router.replace('/unirse')} anchoCompleto />
      </>}>
      {cargando && <Cargando filas={1} />}
      {error && (error.codigo === CODIGOS_ERROR.CODIGO_INVALIDO
        ? <EstadoVacio ilustracion="invitacionVencida" titulo={t('codigo.vencidaTitulo')} texto={t('codigo.invalido') + ' ' + t('invitacion.demoLocal')}
            accion={<Boton texto={t('invitacion.otroCodigo')} estilo="secundario" onPress={() => router.replace('/unirse')} />} />
        : <EstadoError error={error} onReintentar={recargar} />)}
      {datos && !error && (
        <View style={[s.tarjeta, { alignItems: 'center', paddingVertical: espacio[32] }]}>
          <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: color.fondoMarca, alignItems: 'center', justifyContent: 'center' }}>
            <Icono nombre={ICONO_TIPO[datos.grupo.tipo]} tam={32} color={color.accionSecundariaTexto} />
          </View>
          <Texto variante="h2" style={{ textAlign: 'center' }}>{datos.grupo.nombre}</Texto>
          <Texto color={color.textoSecundario}>{t(`tipos.${datos.grupo.tipo}.nombre`)} · {t('invitacion.miembros', { count: datos.grupo.cantidadMiembros })}</Texto>
          {datos.yaEresMiembro
            ? <Texto variante="baseEnfasis">{t('invitacion.yaEstas')}</Texto>
            : !!datos.invitadoPor && <Texto variante="baseEnfasis">{t('invitacion.invitadoPor', { nombre: datos.invitadoPor })}</Texto>}
          <Texto variante="pequeno" color={color.textoSecundario} style={{ textAlign: 'center' }}>{t('invitacion.demoLocal')}</Texto>
        </View>
      )}
    </Pantalla>
  );
}
