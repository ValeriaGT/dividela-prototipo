// Estado global mínimo: usuario en sesión e idioma. Los datos del grupo se piden con useConsulta.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import i18n from '../i18n';
import { PantallaEntrada } from '../marca/animacion';
import { api } from '../servicios';

const Contexto = createContext(null);

export function ProveedorSesion({ children }) {
  const [usuario, setUsuario] = useState(undefined); // undefined = cargando; null = sin sesión
  const [entrada, setEntrada] = useState(true); // animación del logo al abrir en frío
  const terminarEntrada = useCallback(() => setEntrada(false), []);
  useEffect(() => {
    // Primero el idioma, después el usuario: así ninguna pantalla se pinta en el idioma del teléfono y luego cambia.
    api.obtenerSesion().then(async (u) => { if (u?.idioma) await i18n.changeLanguage(u.idioma); setUsuario(u); });
    return api.suscribirse(() => api.obtenerSesion().then(setUsuario));
  }, []);
  const cambiarIdioma = useCallback(async (idioma) => {
    await i18n.changeLanguage(idioma);
    if (usuario) setUsuario(await api.actualizarIdioma(idioma));
  }, [usuario]);
  const entrar = useCallback((u) => { setUsuario(u); if (u?.idioma) i18n.changeLanguage(u.idioma); }, []);
  return (
    <Contexto.Provider value={{ usuario, entrar, cambiarIdioma }}>
      {children}
      {/* Tapa la app mientras se lee la sesión y corre la animación del logo (el navegador de Expo Router tiene que montarse igual). */}
      {entrada && <PantallaEntrada listo={usuario !== undefined} onFin={terminarEntrada} />}
    </Contexto.Provider>
  );
}
export const useSesion = () => useContext(Contexto);

/**
 * Pide datos a la api y los vuelve a pedir cuando cambian (api.suscribirse).
 * Devuelve { datos, cargando, lento, error, recargar }. `lento` se activa a los 4 s (estado de carga lenta).
 */
export function useConsulta(fn, deps = []) {
  const [estado, setEstado] = useState({ datos: undefined, cargando: true, lento: false, error: null });
  const vivo = useRef(true);
  const cargar = useCallback(async (silencioso) => {
    if (!silencioso) setEstado((e) => ({ ...e, cargando: e.datos === undefined, error: null }));
    const lento = setTimeout(() => vivo.current && setEstado((e) => (e.cargando ? { ...e, lento: true } : e)), 4000);
    try {
      const datos = await fn();
      if (vivo.current) setEstado({ datos, cargando: false, lento: false, error: null });
    } catch (error) {
      if (vivo.current) setEstado((e) => ({ ...e, cargando: false, lento: false, error }));
    } finally { clearTimeout(lento); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => {
    vivo.current = true;
    cargar();
    const quitar = api.suscribirse(() => cargar(true));
    return () => { vivo.current = false; quitar(); };
  }, [cargar]);
  return { ...estado, recargar: () => cargar() };
}
