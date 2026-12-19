// Flujo I · Ajustes de notificaciones. Son de cada persona (en la app actual eran de la pareja: si una apagaba algo, se apagaba para las dos).
// Arriba, el estado del permiso del teléfono; abajo, qué avisos quiere recibir.
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Pantalla, BarraSuperior, Texto, Seccion, Cargando, EstadoError, TarjetaEstadoAvisos, FilaCategoriaAviso, Icono, useAviso } from '../componentes';
import { api } from '../servicios';
import { useConsulta, useSesion } from '../estado/sesion';
import { useAvisosTelefono } from '../estado/avisos';
import { volver } from '../logica/navegacion';
import { CATEGORIAS_AVISO } from '../logica/notificaciones';
import { color, espacio, radio } from '../tema';

export default function AjustesNotificaciones() {
  const { t } = useTranslation();
  const { usuario } = useSesion();
  const aviso = useAviso();
  const { activarAvisos, abrirAjustesTelefono } = useAvisosTelefono();
  const { datos, cargando, error, recargar } = useConsulta(() => api.obtenerPreferenciasAvisos(), [usuario?.id]);
  const [cambios, setCambios] = useState({});
  if (cargando) return <Pantalla barra={<BarraSuperior titulo={t('notif.titulo')} onVolver={() => volver('/cuenta')} />}><Cargando /></Pantalla>;

  const categorias = { ...datos?.categorias, ...cambios };
  const sinPermiso = datos?.permiso !== 'concedido';
  const cambiar = async (c, v) => {
    setCambios((x) => ({ ...x, [c]: v })); // se ve al instante; si falla, vuelve atrás
    try { await api.guardarPreferenciasAvisos({ [c]: v }); }
    catch { setCambios((x) => ({ ...x, [c]: !v })); aviso(t('comun.errorGenerico'), { tipo: 'error' }); }
  };

  return (
    <Pantalla barra={<BarraSuperior titulo={t('notif.titulo')} onVolver={() => volver('/cuenta')} />}>
      {error && <EstadoError error={error} onReintentar={recargar} />}
      {datos && (
        <>
          <TarjetaEstadoAvisos permiso={datos.permiso} onActivar={activarAvisos} onAjustesTelefono={abrirAjustesTelefono} />

          <Seccion titulo={t('notif.categoriasTitulo')}>
            <View style={{ borderRadius: radio.l, overflow: 'hidden', borderWidth: 1, borderColor: color.bordeSutil, gap: 1, backgroundColor: color.bordeSutil }}>
              {CATEGORIAS_AVISO.map((c) => (
                <FilaCategoriaAviso key={c} categoria={c} valor={categorias[c] !== false} onCambio={(v) => cambiar(c, v)} deshabilitada={sinPermiso} />
              ))}
            </View>
            {categorias.pagos === false && !sinPermiso && (
              <View style={{ flexDirection: 'row', gap: espacio[8], alignItems: 'flex-start' }}>
                <Icono nombre="alert-circle-outline" tam={18} color={color.balancePorConfirmar} />
                <Texto variante="pequeno" color={color.textoSecundario} style={{ flex: 1 }}>{t('notif.pagosApagados')}</Texto>
              </View>
            )}
            <Texto variante="pequeno" color={color.textoSecundario}>{t('notif.bandejaNota')}</Texto>
          </Seccion>

        </>
      )}
    </Pantalla>
  );
}
