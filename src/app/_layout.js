import '../i18n';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts, Barlow_400Regular, Barlow_500Medium, Barlow_600SemiBold, Barlow_700Bold } from '@expo-google-fonts/barlow';
import { MomoTrustDisplay_400Regular } from '@expo-google-fonts/momo-trust-display';
import { NotoSansDevanagari_400Regular, NotoSansDevanagari_500Medium, NotoSansDevanagari_600SemiBold, NotoSansDevanagari_700Bold } from '@expo-google-fonts/noto-sans-devanagari';
import { ProveedorSesion, useSesion } from '../estado/sesion';
import { ProveedorTema, useTema } from '../estado/tema';
import { ProveedorAvisosTelefono } from '../estado/avisos';
import { DEstatica } from '../marca/animacion';
import { ProveedorAvisos } from '../componentes';
import { color } from '../tema';

export default function Raiz() {
  const [listas] = useFonts({
    Barlow_400Regular, Barlow_500Medium, Barlow_600SemiBold, Barlow_700Bold, MomoTrustDisplay_400Regular,
    NotoSansDevanagari_400Regular, NotoSansDevanagari_500Medium, NotoSansDevanagari_600SemiBold, NotoSansDevanagari_700Bold,
  });
  if (!listas) {
    return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: color.fondoBase }}><DEstatica /></View>;
  }
  return (
    <SafeAreaProvider>
      <ProveedorSesion>
        <ConTema>
          <ProveedorAvisos>
            {/* Flujo I: hoja que pide los avisos, diálogo del teléfono y aviso del teléfono (simulados). */}
            <ProveedorAvisosTelefono>
              <Navegacion />
            </ProveedorAvisosTelefono>
          </ProveedorAvisos>
        </ConTema>
      </ProveedorSesion>
    </SafeAreaProvider>
  );
}

/** El tema depende de la preferencia guardada en la cuenta (Cuenta → Apariencia); sin sesión, sigue al teléfono. */
function ConTema({ children }) {
  const { usuario } = useSesion();
  return <ProveedorTema preferencia={usuario?.tema ?? 'sistema'}>{children}</ProveedorTema>;
}

/** Se vuelve a pintar al cambiar el tema: el fondo de las pantallas y la barra de estado lo siguen. */
function Navegacion() {
  const { esquema } = useTema();
  return (
    <>
      <StatusBar style={esquema === 'oscuro' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.fondoBase } }}>
        <Stack.Screen name="premium" options={{ presentation: 'modal' }} />
      </Stack>
    </>
  );
}
