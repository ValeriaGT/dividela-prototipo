// Flujo P · Categorías propias del grupo. Sus ids son únicos en toda la app (cat_xxx), así que se pueden
// resolver sin tener el grupo a mano: la capa de datos las registra cada vez que lee un grupo.
const propias = new Map();

export function registrarCategoriasPropias(lista = []) {
  lista.forEach((c) => propias.set(c.id, c));
}
/** { id, nombre, icono } o undefined si no es una categoría propia (o ya se borró). */
export const categoriaPropia = (id) => propias.get(id);
export const esCategoriaPropia = (id) => typeof id === 'string' && id.startsWith('cat_');
