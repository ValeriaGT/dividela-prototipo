// Navegación inferior: 3 destinos (supuesto por validar). Activo = ícono relleno + indicador + negrita.
import { Redirect, Tabs } from 'expo-router';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Icono, Texto } from '../../componentes';
import { useSesion } from '../../estado/sesion';
import { color } from '../../tema';

const ICONOS = { grupos: 'people', actividad: 'time', cuenta: 'person-circle' };

export default function Pestanas() {
  const { t } = useTranslation();
  const { usuario } = useSesion();
  if (usuario === null) return <Redirect href="/bienvenida" />;
  return (
    <Tabs screenOptions={({ route }) => ({
      headerShown: false,
      tabBarStyle: { minHeight: 72, paddingTop: 8, backgroundColor: color.fondoSuperficie, borderTopColor: color.bordeSutil },
      tabBarIcon: ({ focused }) => (
        <View style={{ width: 64, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: focused ? color.accionSecundaria : 'transparent' }}>
          <Icono nombre={focused ? ICONOS[route.name] : `${ICONOS[route.name]}-outline`} color={focused ? color.accionSecundariaTexto : color.textoSecundario} />
        </View>
      ),
      tabBarLabel: ({ focused }) => (
        <Texto variante={focused ? 'boton' : 'etiqueta'} color={focused ? color.textoPrincipal : color.textoSecundario} style={{ fontSize: 13, lineHeight: 18 }}>
          {t(`nav.${route.name}`)}
        </Texto>
      ),
    })}>
      <Tabs.Screen name="grupos" />
      <Tabs.Screen name="actividad" />
      <Tabs.Screen name="cuenta" />
    </Tabs>
  );
}
