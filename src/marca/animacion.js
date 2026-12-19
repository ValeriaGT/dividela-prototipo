// Animación de entrada: 3,5 s en total, desvanecido final incluido (decisión de Valeria). Solo al abrir la app en frío.
// Tiempos: aparece 0,45 · pausa 0,25 · se divide 0,65 · palabra 0,95 · se cierra 0,65 · pausa 0,25 · desvanecido 0,3 = 3,5 s.
// 1. Aparece la D de colores. 2. Sus dos mitades se separan por el corte diagonal y aparece «Dividela»
// con las letras normales. 3. La palabra se va y las mitades vuelven a cerrar la D. 4. La pantalla se desvanece.
// Solo anima opacidad y transformaciones (driver nativo), para que vaya fluida en Android de gama baja.
// Si el teléfono tiene «Reducir movimiento» activado, se salta la animación.
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { svgMitad } from './index';
import { color, esOscuro } from '../tema';

// «Dividela» completo en Momo Trust Display, contorneado desde Figma (mismo estilo que el logo).
// El relleno sigue al tema: azul noche en claro, blanco en oscuro (guía de marca).
const palabraSvg = (relleno) => '<svg viewBox="0 0 396 88" fill="none" xmlns="http://www.w3.org/2000/svg"><path fill="' + relleno + '" d="M-0.000187397 86.0762V5.07617H32.5078C40.2118 5.07617 46.8358 6.73217 52.3798 10.0442C57.9958 13.2842 62.3158 17.9282 65.3398 23.9762C68.4358 29.9522 69.9838 37.1162 69.9838 45.4682C69.9838 53.7482 68.4358 60.9482 65.3398 67.0682C62.3158 73.1162 57.9958 77.7962 52.3798 81.1082C46.8358 84.4202 40.2118 86.0762 32.5078 86.0762H-0.000187397ZM18.7918 70.5242H32.5078C38.1238 70.5242 42.5158 68.3642 45.6838 64.0442C48.9238 59.6522 50.5438 53.4602 50.5438 45.4682C50.5438 37.5482 48.9238 31.4282 45.6838 27.1082C42.5158 22.7882 38.1238 20.6282 32.5078 20.6282H18.7918V70.5242ZM84.3048 17.8202C81.4968 17.8202 79.1208 16.9922 77.1768 15.3362C75.3048 13.6802 74.3688 11.5202 74.3688 8.85617C74.3688 6.26417 75.3048 4.14017 77.1768 2.48417C79.1208 0.828167 81.4968 0.000165939 84.3048 0.000165939C87.0408 0.000165939 89.3448 0.828167 91.2168 2.48417C93.1608 4.14017 94.1328 6.26417 94.1328 8.85617C94.1328 11.5202 93.1608 13.6802 91.2168 15.3362C89.3448 16.9922 87.0408 17.8202 84.3048 17.8202ZM75.5568 86.0762V24.5162H93.0528V86.0762H75.5568ZM125.492 87.6962C122.252 87.6962 119.588 86.5442 117.5 84.2402C115.412 81.9362 113.324 77.8322 111.236 71.9282L94.1724 24.5162H112.208L125.492 65.3402L138.452 24.5162H156.056L139.532 71.7122C137.444 77.6882 135.356 81.8642 133.268 84.2402C131.252 86.5442 128.66 87.6962 125.492 87.6962ZM165.895 17.8202C163.087 17.8202 160.711 16.9922 158.767 15.3362C156.895 13.6802 155.959 11.5202 155.959 8.85617C155.959 6.26417 156.895 4.14017 158.767 2.48417C160.711 0.828167 163.087 0.000165939 165.895 0.000165939C168.631 0.000165939 170.935 0.828167 172.807 2.48417C174.751 4.14017 175.723 6.26417 175.723 8.85617C175.723 11.5202 174.751 13.6802 172.807 15.3362C170.935 16.9922 168.631 17.8202 165.895 17.8202ZM157.147 86.0762V24.5162H174.643V86.0762H157.147ZM207.525 87.6962C201.837 87.6962 196.797 86.3282 192.405 83.5922C188.085 80.7842 184.665 76.9322 182.145 72.0362C179.697 67.0682 178.473 61.3802 178.473 54.9722C178.473 48.7082 179.625 43.1642 181.929 38.3402C184.233 33.5162 187.437 29.7362 191.541 27.0002C195.645 24.2642 200.325 22.8962 205.581 22.8962C209.253 22.8962 212.601 23.5442 215.625 24.8402C218.721 26.1362 221.277 28.0802 223.293 30.6722V5.07617H240.789V86.0762H225.993L224.697 77.6522C220.953 84.3482 215.229 87.6962 207.525 87.6962ZM210.117 72.3602C214.149 72.3602 217.353 70.7762 219.729 67.6082C222.105 64.4402 223.293 60.1562 223.293 54.7562C223.293 49.3562 222.105 45.1082 219.729 42.0122C217.353 38.8442 214.149 37.2602 210.117 37.2602C205.869 37.2602 202.485 38.8442 199.965 42.0122C197.517 45.1082 196.293 49.3562 196.293 54.7562C196.293 60.1562 197.517 64.4402 199.965 67.6082C202.485 70.7762 205.869 72.3602 210.117 72.3602ZM275.364 87.6962C269.1 87.6962 263.664 86.4002 259.056 83.8082C254.448 81.1442 250.848 77.4002 248.256 72.5762C245.736 67.6802 244.476 61.9202 244.476 55.2962C244.476 48.6722 245.736 42.9482 248.256 38.1242C250.776 33.3002 254.304 29.5562 258.84 26.8922C263.448 24.2282 268.848 22.8962 275.04 22.8962C281.448 22.8962 286.884 24.3362 291.348 27.2162C295.884 30.0962 299.268 34.2722 301.5 39.7442C303.804 45.2162 304.776 51.8042 304.416 59.5082H262.08C262.656 64.1162 264.168 67.7162 266.616 70.3082C269.064 72.9002 272.232 74.1962 276.12 74.1962C279.288 74.1962 281.88 73.4402 283.896 71.9282C285.912 70.3442 287.172 68.4362 287.676 66.2042H303.984C303.264 70.6682 301.572 74.5202 298.908 77.7602C296.316 80.9282 293.004 83.3762 288.972 85.1042C284.94 86.8322 280.404 87.6962 275.364 87.6962ZM275.148 36.2882C271.62 36.2882 268.704 37.4402 266.4 39.7442C264.096 41.9762 262.656 45.0002 262.08 48.8162H287.136C286.848 44.2802 285.516 41.0762 283.14 39.2042C280.764 37.2602 278.1 36.2882 275.148 36.2882ZM324.655 86.0762C319.615 86.0762 315.547 84.5642 312.451 81.5402C309.427 78.4442 307.915 74.3762 307.915 69.3362V5.07617H325.411V66.3122C325.411 67.6802 325.843 68.7962 326.707 69.6602C327.571 70.5242 328.651 70.9562 329.947 70.9562H333.295V86.0762H324.655ZM362.792 87.6962C357.32 87.6962 352.46 86.2922 348.212 83.4842C344.036 80.6762 340.76 76.7882 338.384 71.8202C336.008 66.8522 334.82 61.1642 334.82 54.7562C334.82 48.4922 335.972 42.9842 338.276 38.2322C340.58 33.4082 343.748 29.6642 347.78 27.0002C351.812 24.2642 356.456 22.8962 361.712 22.8962C365.744 22.8962 369.308 23.6882 372.404 25.2722C375.572 26.7842 378.128 28.9082 380.072 31.6442L381.044 24.5162H395.516V86.0762H381.044L380.072 77.9762C378.2 81.0002 375.752 83.3762 372.728 85.1042C369.704 86.8322 366.392 87.6962 362.792 87.6962ZM365.924 72.3602C369.956 72.3602 373.16 70.7762 375.536 67.6082C377.912 64.4402 379.1 60.1562 379.1 54.7562C379.1 49.3562 377.912 45.1082 375.536 42.0122C373.16 38.8442 369.956 37.2602 365.924 37.2602C361.82 37.2602 358.58 38.8442 356.204 42.0122C353.828 45.1082 352.64 49.3562 352.64 54.7562C352.64 60.1562 353.828 64.4402 356.204 67.6082C358.58 70.7762 361.82 72.3602 365.924 72.3602Z"/></svg>';
const NARANJA = svgMitad('naranja');
const AZUL = svgMitad('azul');

// Tamaños en dp. La D arranca igual que el ícono estático que se ve mientras cargan las fuentes.
export const ALTO_D = 80;
const ANCHO_D = ALTO_D * (95 / 105);
const ANCHO_PALABRA = 232;
const ALTO_PALABRA = ANCHO_PALABRA * (88 / 396);
const SEPARACION = 34; // cuánto se aleja cada mitad, perpendicular al corte diagonal

const nativo = Platform.OS !== 'web';
const t = (valor, hacia, duracion, easing = Easing.inOut(Easing.cubic)) =>
  Animated.timing(valor, { toValue: hacia, duration: duracion, easing, useNativeDriver: nativo });

/** D estática, centrada: la usan la carga de fuentes y el final de la animación, para que no haya saltos. */
export function DEstatica() {
  return (
    <View style={{ width: ANCHO_D, height: ALTO_D }}>
      <SvgXml xml={NARANJA} width="100%" height="100%" style={StyleSheet.absoluteFill} />
      <SvgXml xml={AZUL} width="100%" height="100%" style={StyleSheet.absoluteFill} />
    </View>
  );
}

/**
 * Pantalla de entrada. `listo` = la app ya cargó la sesión. Cuando la animación terminó y `listo` es true,
 * se desvanece y llama a `onFin` (quien la usa la desmonta).
 */
export function PantallaEntrada({ listo, onFin }) {
  const aparecer = useRef(new Animated.Value(0)).current;
  const dividir = useRef(new Animated.Value(0)).current;
  const palabra = useRef(new Animated.Value(0)).current;
  const salida = useRef(new Animated.Value(1)).current;
  const [animacionLista, setAnimacionLista] = useState(false);

  useEffect(() => {
    let vivo = true;
    AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((reducir) => {
      if (!vivo) return;
      if (reducir) { aparecer.setValue(1); setAnimacionLista(true); return; }
      Animated.sequence([
        t(aparecer, 1, 450, Easing.out(Easing.cubic)),
        Animated.delay(250),
        // Se divide: las mitades se separan y se desvanecen mientras entra la palabra.
        Animated.parallel([
          t(dividir, 1, 600, Easing.out(Easing.cubic)),
          Animated.sequence([Animated.delay(150), t(palabra, 1, 500, Easing.out(Easing.cubic))]),
        ]),
        Animated.delay(950),
        // Vuelve y se cierra: se va la palabra y las mitades se juntan otra vez.
        Animated.parallel([
          t(palabra, 0, 400),
          Animated.sequence([Animated.delay(100), t(dividir, 0, 550, Easing.inOut(Easing.cubic))]),
        ]),
        Animated.delay(250),
      ]).start(() => vivo && setAnimacionLista(true));
    });
    return () => { vivo = false; };
  }, [aparecer, dividir, palabra]);

  useEffect(() => {
    if (animacionLista && listo) t(salida, 0, 300).start(() => onFin?.());
  }, [animacionLista, listo, salida, onFin]);

  const mitad = (signo) => ({
    opacity: dividir.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 0.25, 0] }),
    transform: [
      { translateX: dividir.interpolate({ inputRange: [0, 1], outputRange: [0, signo * SEPARACION] }) },
      { translateY: dividir.interpolate({ inputRange: [0, 1], outputRange: [0, signo * SEPARACION] }) },
    ],
  });

  return (
    <Animated.View accessible accessibilityLabel="Dividela" style={[StyleSheet.absoluteFill, s.fondo, { backgroundColor: color.fondoBase, opacity: salida }]}>
      <Animated.View style={[s.capa, { width: ANCHO_PALABRA, height: ALTO_PALABRA }, {
        opacity: palabra, transform: [{ scale: palabra.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }],
      }]}>
        <SvgXml xml={palabraSvg(esOscuro() ? '#FFFFFF' : '#121F3A')} width="100%" height="100%" />
      </Animated.View>
      <Animated.View style={[s.capa, { width: ANCHO_D, height: ALTO_D }, {
        opacity: aparecer, transform: [{ scale: aparecer.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }],
      }]}>
        {/* Naranja arriba-izquierda y azul abajo-derecha: se separan perpendiculares al corte. */}
        <Animated.View style={[StyleSheet.absoluteFill, mitad(-1)]}><SvgXml xml={NARANJA} width="100%" height="100%" /></Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, mitad(1)]}><SvgXml xml={AZUL} width="100%" height="100%" /></Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  fondo: { alignItems: 'center', justifyContent: 'center', zIndex: 10 },
  capa: { position: 'absolute' },
});
