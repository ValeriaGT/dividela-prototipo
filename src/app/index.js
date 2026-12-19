import { Redirect } from 'expo-router';
import { View, ActivityIndicator } from 'react-native';
import { useSesion } from '../estado/sesion';
import { color } from '../tema';

export default function Inicio() {
  const { usuario } = useSesion();
  if (usuario === undefined) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: color.fondoBase }}><ActivityIndicator color={color.accionPrimaria} /></View>;
  return <Redirect href={usuario ? '/grupos' : '/bienvenida'} />;
}
