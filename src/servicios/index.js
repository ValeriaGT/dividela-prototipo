// Punto único de acceso a datos. Para conectar el backend real, cambia SOLO esta línea:
//   import { apiFirebase as api } from './firebase';
// La nueva implementación debe cumplir src/servicios/contrato.js. Ver INTEGRACION.md.
import { apiSimulada } from './mock';

export const api = apiSimulada;
export { CODIGOS_ERROR, ErrorApi } from './contrato';
