// Navegación inferior: 3 destinos (supuesto por validar). Activo = ícono relleno + indicador + negrita.
import { Redirect, Tabs } from 'expo-router';
import { Platform, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Icono, Texto } from '../../componentes';
import { useSesion } from '../../estado/sesion';
import { color, espacio, medidaTexto } from '../../tema';

const ICONOS = { grupos: 'people', actividad: 'time', cuenta: 'person-circle' };

export default function Pestanas() {
  const { t } = useTranslation();
  const { usuario } = useSesion();
  const { width, fontScale } = useWindowDimensions();
  const { bottom } = useSafeAreaInsets();
  if (usuario === null) return <Redirect href="/bienvenida" />;
  // Celular: indicador solo detrás del ícono y el nombre debajo (Material 3).
  // Pantalla ancha (tablet o computador): ícono y nombre en fila, y el indicador abarca los dos.
  const ancho = width >= 600;
  const escala = Math.min(fontScale, 2);
  const altura = Platform.OS === 'web'
    ? `calc(${(ancho ? 36 : 44) + bottom}px + max(32px, 2.25rem))`
    : (ancho ? 36 : 44) + Math.max(32, 36 * escala) + bottom;
  return (
    <Tabs screenOptions={({ route }) => ({
      headerShown: false,
      tabBarLabelPosition: 'below-icon',
      tabBarShowLabel: !ancho,
      tabBarAccessibilityLabel: t(`nav.${route.name}`),
      tabBarStyle: { height: altura, paddingVertical: 6, paddingBottom: bottom + 4, backgroundColor: color.fondoSuperficie, borderTopColor: color.bordeSutil },
      tabBarIconStyle: ancho ? { width: '100%', height: '100%' } : { width: 64, height: 32, flexGrow: 0 },
      tabBarIcon: ({ focused }) => {
        const icono = <Icono nombre={focused ? ICONOS[route.name] : `${ICONOS[route.name]}-outline`} color={focused ? color.accionSecundariaTexto : color.textoSecundario} />;
        const fondo = focused ? color.accionSecundaria : 'transparent';
        if (!ancho) {
          return <View style={{ width: 64, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: fondo }}>{icono}</View>;
        }
        return (
          <View aria-hidden style={{ flexDirection: 'row', alignItems: 'center', gap: espacio[8], minHeight: 40, maxWidth: '100%', paddingVertical: espacio[8], paddingHorizontal: espacio[16], borderRadius: 20, backgroundColor: fondo }}>
            {icono}
            <Texto variante={focused ? 'boton' : 'etiqueta'} color={focused ? color.textoPrincipal : color.textoSecundario} style={{ fontSize: medidaTexto(15), lineHeight: medidaTexto(20), flexShrink: 1, textAlign: 'center' }}>
              {t(`nav.${route.name}`)}
            </Texto>
          </View>
        );
      },
      tabBarLabel: ({ focused }) => (
        <Texto variante={focused ? 'boton' : 'etiqueta'} color={focused ? color.textoPrincipal : color.textoSecundario} style={{ fontSize: medidaTexto(13), lineHeight: medidaTexto(18), alignSelf: 'stretch', textAlign: 'center' }}>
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
