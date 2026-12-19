// Tema claro / oscuro (brief, sección 7: sigue al teléfono). La persona puede fijarlo en Cuenta → Apariencia.
// `color` (src/tema) es un objeto vivo: aquí se le aplica el esquema y se avisa a la app para que se vuelva a pintar,
// igual que al cambiar el idioma (react-i18next escucha el evento «temaCambiado», ver src/i18n).
import { createContext, useContext, useLayoutEffect, useState } from 'react';
import { useColorScheme } from 'react-native';
import i18n from '../i18n';
import { aplicarEsquema, esquema } from '../tema';

export const PREFERENCIAS_TEMA = ['sistema', 'claro', 'oscuro'];
const Contexto = createContext({ preferencia: 'sistema', esquema: 'claro' });

/** `preferencia`: 'sistema' | 'claro' | 'oscuro' (de la cuenta; sin sesión, 'sistema'). */
export function ProveedorTema({ preferencia = 'sistema', children }) {
  const delTelefono = useColorScheme() === 'dark' ? 'oscuro' : 'claro';
  const elegido = preferencia === 'sistema' ? delTelefono : preferencia;
  // Se aplica antes de pintar el primer cuadro, para que no se vea un destello del tema anterior.
  if (esquema() !== elegido) aplicarEsquema(elegido);
  const [, setVersion] = useState(0);
  useLayoutEffect(() => { i18n.emit('temaCambiado'); setVersion((v) => v + 1); }, [elegido]);
  return <Contexto.Provider value={{ preferencia, esquema: elegido }}>{children}</Contexto.Provider>;
}
export const useTema = () => useContext(Contexto);
