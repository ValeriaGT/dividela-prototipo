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

// ---------- Actividad (todos los grupos): mismos filtros de fecha y orden, más grupo y tipo de movimiento.
// [SUPUESTO] «Tipo» en Actividad es el tipo de movimiento (gasto o pago); las categorías se filtran dentro de cada grupo.
export const TIPOS_ACTIVIDAD = ['gasto', 'pago'];
export const FILTROS_ACTIVIDAD = { desde: null, hasta: null, grupos: [], tipos: [], orden: 'recientes' };

/** items: { tipo: 'gasto'|'pago', fecha, g: grupo }. Grupos y tipos se suman entre sí; fecha, grupo y tipo se cruzan. */
export function filtrarActividad(items, { desde, hasta, grupos = [], tipos = [], orden }) {
  const fin = hasta ?? desde;
  const lista = items.filter((it) => {
    const dia = claveDia(it.fecha);
    return (!desde || (dia >= desde && dia <= fin)) && (grupos.length === 0 || grupos.includes(it.g.id)) && (tipos.length === 0 || tipos.includes(it.tipo));
  });
  return lista.sort((a, b) => (orden === 'antiguos' ? a.fecha.localeCompare(b.fecha) : b.fecha.localeCompare(a.fecha)));
}

export const contarFiltrosActividad = (f) => (f.desde ? 1 : 0) + f.grupos.length + f.tipos.length + (f.orden !== 'recientes' ? 1 : 0);
