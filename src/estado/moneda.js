// Moneda del grupo que se está viendo. La pone src/app/grupo/[id]/_layout.js (y Actividad, por cada fila).
// Los componentes usan useMonto() en vez de llamar a formatearMonto con la moneda a mano.
import { createContext, useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { formatearMonto, simboloMoneda } from '../logica/formato';

const Contexto = createContext('INR');

export function ProveedorMoneda({ moneda, children }) {
  const deAfuera = useContext(Contexto); // sin moneda propia, se queda la del grupo
  return <Contexto.Provider value={moneda ?? deAfuera}>{children}</Contexto.Provider>;
}

/**
 * { moneda, simbolo, fm } — fm(unidadesMenores) da el monto con el idioma de la persona y la moneda del grupo.
 * `propia` sirve para un gasto o pago en otra moneda (viajes, flujo G): gana sobre la del grupo.
 */
export function useMonto(propia) {
  const delGrupo = useContext(Contexto);
  const moneda = propia ?? delGrupo;
  const { i18n } = useTranslation();
  return { moneda, simbolo: simboloMoneda(moneda, i18n.language), fm: (m) => formatearMonto(m, i18n.language, moneda) };
}
