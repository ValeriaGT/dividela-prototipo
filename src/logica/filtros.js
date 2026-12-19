// Filtros de la lista de gastos de un grupo: rango de fechas, tipos (varias categorías a la vez) y orden por fecha.
// Los tipos se suman (Luz o Wifi o Gas); el rango de fechas y los tipos se cruzan.
// Las fechas del rango son días locales 'AAAA-MM-DD' (incluye el primero y el último).

const dos = (n) => String(n).padStart(2, '0');

/** 'AAAA-MM-DD' en la hora local del teléfono (no en UTC), para que un gasto de la noche no salte de día. */
export const claveDia = (fecha) => {
  const d = fecha instanceof Date ? fecha : new Date(fecha);
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
};
/** De 'AAAA-MM-DD' a Date a mediodía local (evita saltos por cambio de hora). */
export const deClave = (clave) => {
  const [a, m, d] = clave.split('-').map(Number);
  return new Date(a, m - 1, d, 12);
};

export const FILTROS_INICIALES = { desde: null, hasta: null, categorias: [], orden: 'recientes' };

/** Días que tienen gastos (para marcarlos en el calendario). */
export const diasConGastos = (gastos) => new Set(gastos.map((g) => claveDia(g.fecha)));

/** Categorías que aparecen en los gastos, en el orden sugerido para el tipo de grupo. */
export const categoriasConGastos = (gastos, orden = []) => {
  const usadas = new Set(gastos.map((g) => g.categoria ?? 'otro'));
  return [...orden.filter((c) => usadas.has(c)), ...[...usadas].filter((c) => !orden.includes(c))];
};

export function filtrarGastos(gastos, { desde, hasta, categorias = [], orden }) {
  const fin = hasta ?? desde; // si solo hay un día elegido, es ese día
  const lista = gastos.filter((g) => {
    const dia = claveDia(g.fecha);
    return (!desde || (dia >= desde && dia <= fin)) && (categorias.length === 0 || categorias.includes(g.categoria ?? 'otro'));
  });
  return lista.sort((a, b) => (orden === 'antiguos' ? a.fecha.localeCompare(b.fecha) : b.fecha.localeCompare(a.fecha)));
}

export const contarFiltros = (f) => (f.desde ? 1 : 0) + f.categorias.length + (f.orden !== 'recientes' ? 1 : 0);
