// Flujo I · Bandeja de notificaciones (últimos 30 días). Se abre desde la campana de «Grupos» o tocando un aviso del teléfono.
// Tocar un aviso lo marca como leído y abre su pantalla (el gasto, el pago por confirmar, el presupuesto…).
// Sin anuncios: el brief los prohíbe en recordatorios y notificaciones.
import { View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pantalla, BarraSuperior, BotonIcono, Texto, Boton, EstadoVacio, EstadoError, Cargando, FilaAviso, TarjetaEstadoAvisos, useAviso } from '../componentes';
import { api } from '../servicios';
import { useConsulta } from '../estado/sesion';
import { useAvisosTelefono } from '../estado/avisos';
import { volver } from '../logica/navegacion';
import { tramoFecha } from '../logica/notificaciones';
import { color, espacio, radio } from '../tema';

const TRAMOS = ['hoy', 'ayer', 'semana', 'antes'];

export default function Notificaciones() {
  const { t } = useTranslation();
  const aviso = useAviso();
  const { activarAvisos, abrirAjustesTelefono } = useAvisosTelefono();
  const { datos, cargando, lento, error, recargar } = useConsulta(async () => {
    const [lista, prefs] = await Promise.all([api.listarNotificaciones(), api.obtenerPreferenciasAvisos()]);
    return { lista, prefs };
  }, []);
  const lista = datos?.lista ?? [];
  const sinLeer = lista.filter((a) => !a.leido).length;
  const abrir = async (a) => {
    if (!a.leido) { try { await api.marcarNotificacionLeida(a.id); } catch { /* igual abre */ } }
    router.push(a.ruta);
  };
  const barra = (
    <BarraSuperior titulo={t('notif.titulo')} onVolver={() => volver('/grupos')}
      derecha={<BotonIcono icono="settings-outline" etiqueta={t('notif.ajustes')} onPress={() => router.push('/notificaciones-ajustes')} />} />
  );

  return (
    <Pantalla barra={barra}>
      {cargando && <Cargando lento={lento} />}
      {error && <EstadoError error={error} onReintentar={recargar} />}
      {datos && (
        <>
          {/* Si el teléfono no recibe avisos, se dice aquí, con la acción que corresponde. Si ya están activados, no ocupa espacio. */}
          <TarjetaEstadoAvisos compacta permiso={datos.prefs.permiso} onActivar={activarAvisos} onAjustesTelefono={abrirAjustesTelefono} />

          {lista.length === 0 ? (
            <EstadoVacio icono="notifications-outline" titulo={t('notif.vacioTitulo')} texto={t('notif.vacioTexto')} />
          ) : (
            <>
              {sinLeer > 0 && (
                <Boton texto={t('notif.marcarTodas')} estilo="fantasma" icono="checkmark-done-outline" style={{ alignSelf: 'flex-end' }}
                  onPress={async () => { try { await api.marcarTodasLeidas(); } catch { aviso(t('comun.errorGenerico'), { tipo: 'error' }); } }} />
              )}
              {TRAMOS.map((tr) => {
                const delTramo = lista.filter((a) => tramoFecha(a.fecha) === tr);
                if (!delTramo.length) return null;
                return (
                  <View key={tr} style={{ gap: espacio[8] }}>
                    <Texto variante="etiqueta" color={color.textoSecundario} accessibilityRole="header">{t(`notif.tramo.${tr}`)}</Texto>
                    <View style={{ borderRadius: radio.l, overflow: 'hidden', borderWidth: 1, borderColor: color.bordeSutil, gap: 1, backgroundColor: color.bordeSutil }}>
                      {delTramo.map((a) => <FilaAviso key={a.id} aviso={a} onPress={() => abrir(a)} />)}
                    </View>
                  </View>
                );
              })}
            </>
          )}
        </>
      )}
    </Pantalla>
  );
}
