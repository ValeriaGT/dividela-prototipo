// Navegación inferior: 3 destinos (supuesto por validar). Activo = ícono relleno + indicador + negrita.
import { Redirect, Tabs } from 'expo-router';
import { View, useWindowDimensions } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Icono, Texto } from '../../componentes';
import { useSesion } from '../../estado/sesion';
import { color, espacio } from '../../tema';

const ICONOS = { grupos: 'people', actividad: 'time', cuenta: 'person-circle' };

export default function Pestanas() {
  const { t } = useTranslation();
  const { usuario } = useSesion();
  const { width } = useWindowDimensions();
  if (usuario === null) return <Redirect href="/bienvenida" />;
  // Celular: indicador solo detrás del ícono y el nombre debajo (Material 3).
  // Pantalla ancha (tablet o computador): ícono y nombre en fila, y el indicador abarca los dos.
  const ancho = width >= 600;
  return (
    <Tabs screenOptions={({ route }) => ({
      headerShown: false,
      tabBarLabelPosition: 'below-icon',
      tabBarShowLabel: !ancho,
      tabBarAccessibilityLabel: t(`nav.${route.name}`),
      tabBarStyle: { minHeight: 72, paddingTop: 8, backgroundColor: color.fondoSuperficie, borderTopColor: color.bordeSutil },
      tabBarIconStyle: ancho ? { width: '100%', height: 40 } : undefined,
      tabBarIcon: ({ focused }) => {
        const icono = <Icono nombre={focused ? ICONOS[route.name] : `${ICONOS[route.name]}-outline`} color={focused ? color.accionSecundariaTexto : color.textoSecundario} />;
        const fondo = focused ? color.accionSecundaria : 'transparent';
        if (!ancho) {
          return <View style={{ width: 64, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: fondo }}>{icono}</View>;
        }
        return (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: espacio[8], height: 40, paddingHorizontal: espacio[16], borderRadius: 20, backgroundColor: fondo }}>
            {icono}
            <Texto variante={focused ? 'boton' : 'etiqueta'} color={focused ? color.textoPrincipal : color.textoSecundario} style={{ fontSize: 15, lineHeight: 20 }}>
              {t(`nav.${route.name}`)}
            </Texto>
          </View>
        );
      },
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
