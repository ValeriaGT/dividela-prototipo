import { useCallback, useEffect, useRef, useState } from 'react';

export function useGuardadoBorrador(persistir) {
  const turno = useRef(0);
  const montado = useRef(false);
  const [estado, setEstado] = useState(null);
  useEffect(() => {
    montado.current = true;
    return () => { montado.current = false; };
  }, []);

  const guardarBorrador = async (borrador) => {
    const nro = ++turno.current;
    setEstado('pendiente');
    let resultado;
    try {
      await persistir(borrador);
      resultado = borrador ? 'guardado' : null;
    } catch {
      resultado = 'enPantalla';
    }
    if (montado.current && nro === turno.current) setEstado(resultado);
    return resultado !== 'enPantalla';
  };

  const restaurarEstado = useCallback((borrador) => {
    if (borrador) setEstado(borrador.persistido ? 'guardado' : 'enPantalla');
  }, []);
  return { estado, guardarBorrador, restaurarEstado };
}
