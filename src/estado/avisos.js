// Flujo I · Estado global de los avisos del teléfono.
// - pedirAvisos(motivo, datos): muestra la hoja de Dividela y luego el diálogo del teléfono, solo si corresponde (puedePreguntar).
// - activarAvisos(): directo al diálogo del teléfono (cuando la persona tocó «Activar avisos»).
// - Aviso del teléfono simulado: al cambiar de persona con «Ver como» (es como tomar el teléfono de esa persona)
//   baja el aviso más reciente que llegó mientras no estaba. En la app real lo muestra Android.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Linking, Platform } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { api } from '../servicios';
import { puedePreguntar } from '../logica/notificaciones';
import { HojaPedirAvisos, DialogoSistemaAvisos, AvisoTelefono, useAviso } from '../componentes';
import { useSesion } from './sesion';

const Contexto = createContext(null);
const DURACION_AVISO_MS = 7000;

export function ProveedorAvisosTelefono({ children }) {
  const { t } = useTranslation();
  const { usuario } = useSesion();
  const toast = useAviso();
  const [hoja, setHoja] = useState(null); // { motivo, nombre }
  const [dialogo, setDialogo] = useState(false);
  const [push, setPush] = useState(null);
  const timer = useRef();
  const inicio = useRef(new Date().toISOString());
  const ultimaVez = useRef({}); // por persona: hasta cuándo ya vio sus avisos (en esta sesión del prototipo)
  const anterior = useRef(null);

  const pedirAvisos = useCallback(async (motivo = 'general', datos = {}) => {
    try {
      const prefs = await api.obtenerPreferenciasAvisos();
      if (puedePreguntar(prefs)) setHoja({ motivo, nombre: datos.nombre });
    } catch { /* si falla, no se pregunta: no es bloqueante */ }
  }, []);
  const activarAvisos = useCallback(() => setDialogo(true), []);
  const abrirAjustesTelefono = useCallback(async () => {
    if (Platform.OS === 'web') {
      // Prototipo web: no hay ajustes del teléfono. Se simula que la persona los activó allá.
      await api.registrarPermisoAvisos('concedido'); toast(t('notif.activados'));
      return;
    }
    // App real: abrir los ajustes de la app y, al volver (AppState 'active'), leer otra vez getPermissionsAsync().
    Linking.openSettings();
  }, [toast, t]);

  const responder = async (resultado) => {
    setDialogo(false); setHoja(null);
    try {
      await api.registrarPermisoAvisos(resultado);
      if (resultado === 'concedido') toast(t('notif.activados'));
      if (resultado === 'denegado') toast(t('notif.rechazados'), { tipo: 'info' });
    } catch { toast(t('comun.errorGenerico'), { tipo: 'error' }); }
  };

  // Aviso del teléfono al «tomar el teléfono» de otra persona.
  useEffect(() => {
    const uid = usuario?.id;
    const previo = anterior.current;
    if (previo && previo !== uid) ultimaVez.current[previo] = new Date().toISOString();
    anterior.current = uid;
    if (!uid || !previo || previo === uid) return;
    let vivo = true;
    (async () => {
      try {
        const [lista, prefs] = await Promise.all([api.listarNotificaciones(), api.obtenerPreferenciasAvisos()]);
        if (!vivo || prefs.permiso !== 'concedido') return;
        const desde = ultimaVez.current[uid] ?? inicio.current;
        const nuevo = lista.find((a) => !a.leido && a.alTelefono && a.fecha > desde);
        if (!nuevo) return;
        clearTimeout(timer.current);
        setPush(nuevo);
        timer.current = setTimeout(() => setPush(null), DURACION_AVISO_MS);
      } catch { /* sin aviso */ }
    })();
    return () => { vivo = false; };
  }, [usuario?.id]);

  const abrirPush = async () => {
    const a = push; setPush(null); clearTimeout(timer.current);
    if (!a) return;
    try { await api.marcarNotificacionLeida(a.id); } catch { /* igual abre */ }
    router.push(a.ruta);
  };

  return (
    <Contexto.Provider value={{ pedirAvisos, activarAvisos, abrirAjustesTelefono }}>
      {children}
      <HojaPedirAvisos visible={!!hoja} motivo={hoja?.motivo} nombre={hoja?.nombre}
        onSi={() => { setHoja(null); setDialogo(true); }} onNo={() => responder('pospuesto')} />
      <DialogoSistemaAvisos visible={dialogo} onPermitir={() => responder('concedido')} onNoPermitir={() => responder('denegado')} />
      <AvisoTelefono aviso={push} onAbrir={abrirPush} onCerrar={() => { setPush(null); clearTimeout(timer.current); }} />
    </Contexto.Provider>
  );
}
export const useAvisosTelefono = () => useContext(Contexto);

/** Cantidad de avisos sin leer (para la campana). */
export function useSinLeer() {
  const { usuario } = useSesion();
  const uid = usuario?.id;
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!uid) return undefined;
    let vivo = true;
    const leer = () => api.listarNotificaciones().then((l) => vivo && setN(l.filter((a) => !a.leido).length)).catch(() => {});
    leer();
    const quitar = api.suscribirse(leer);
    return () => { vivo = false; quitar(); };
  }, [uid]);
  return n;
}
