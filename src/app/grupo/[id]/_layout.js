// Todas las pantallas de un grupo comparten su moneda (grupo.moneda), así que se lee una vez aquí.
import { Stack, useLocalSearchParams } from 'expo-router';
import { api } from '../../../servicios';
import { useConsulta } from '../../../estado/sesion';
import { ProveedorMoneda } from '../../../estado/moneda';
import { color } from '../../../tema';

export default function LayoutGrupo() {
  const { id } = useLocalSearchParams();
  const { datos } = useConsulta(() => api.obtenerGrupo(id), [id]);
  return (
    <ProveedorMoneda moneda={datos?.moneda}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.fondoBase } }} />
    </ProveedorMoneda>
  );
}
