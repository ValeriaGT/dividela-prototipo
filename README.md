# Dividela · prototipo funcional

Front del rediseño de Dividela en Expo (SDK 54) con datos simulados. Todas las pantallas funcionan sin backend; para conectarlo, ver [INTEGRACION.md](INTEGRACION.md).

## Probarlo en línea

**https://valeriagt.github.io/dividela-prototipo/**: se abre en el navegador del celular, sin instalar nada.

Entra con `ana@ejemplo.com` / `demo1234`. Los datos son de prueba y se guardan solo en tu navegador: lo que hagas no lo ve nadie más. También puedes abrir la [política de privacidad del prototipo](https://valeriagt.github.io/dividela-prototipo/privacidad/) y la [página de eliminación de cuenta](https://valeriagt.github.io/dividela-prototipo/eliminacion-de-cuenta/) sin iniciar sesión.

## Cómo correrlo

```bash
npm install
npx expo start --web     # en el navegador (vista móvil; Galaxy S21 = 360 × 800)
npx expo start           # en el teléfono con Expo Go (escanear el QR)
npx expo lint            # lint
npm run deploy           # publica la versión web en GitHub Pages (rama gh-pages)
```

La app vive en la subruta `/dividela-prototipo` (`experiments.baseUrl` en `app.json`, necesario para GitHub Pages). En local se abre en `http://localhost:8081/dividela-prototipo`.

No usa claves ni servicios externos. Los datos viven en memoria y en AsyncStorage (`dividela-prototipo/v3`).

**Para entrar con una cuenta existente**: «Ya tengo cuenta» → `ana@ejemplo.com` / `demo1234` (también `bruno@` y `chetan@ejemplo.com`, misma contraseña).

## Herramientas de demo (Cuenta › «Solo en el prototipo»)

- **Ver la app como…**: cambia entre Ana (es), Bruno (en) y Chetan (hi, Premium) para ver los dos lados de un pago y los tres idiomas.
- **Activar o quitar Premium**: muestra las funciones con y sin candado.
- **Simular fallo del próximo guardado**: hace que falle una vez el siguiente guardado de grupo, gasto o pago. Reintenta desde el formulario para comprobar que no se pierden los campos ni se crea un duplicado.
- **Reiniciar datos de prueba**: vuelve a la semilla (`src/servicios/mock/semilla.js`).

Para abrir una invitación de ejemplo, usa [Piso Koramangala](https://valeriagt.github.io/dividela-prototipo/unirse/?codigo=K7P4QX) o escribe `K7P4QX`. Para probar un grupo nuevo entre dos personas, usa dos perfiles de prueba en el mismo navegador con **Cuenta → Ver la app como…**. El estado del grupo se conserva localmente.

## Qué cubre

| Flujo | Pantallas |
|---|---|
| A · Entrar y unirse | `bienvenida`, `unirse/`, `unirse/[codigo]` (vista previa antes de crear cuenta), `crear-cuenta` (nombre, correo, celular y contraseña), `iniciar-sesion`, `grupo/nuevo`, `grupo/[id]/invitar` |
| B · Registrar gasto | `grupo/[id]/gasto` (iguales, montos, porcentaje; recurrente; foto del recibo como Premium) |
| C · Ver saldos y resumen | `grupo/[id]` (balance, pagos, saldos, últimos 5 gastos), `grupo/[id]/gastos` (todos los gastos con «Filtrar»: orden, fecha y tipo), `grupo/[id]/resumen` (con video recompensado o Premium) |
| D · Saldar | `grupo/[id]/saldar` («Ya pagué» con comprobante obligatorio si fue transferencia), confirmación del otro lado, «Me pagó» |
| E · Recordar | `grupo/[id]/recordar` (app, WhatsApp, SMS; mensaje en el idioma de quien recibe) |
| G · Viaje con varias monedas | `grupo/[id]/gasto` (moneda desde el campo de monto), `grupo/[id]` (saldo por moneda + total aproximado), `grupo/[id]/unificar` (resumen con el cambio de cada día y confirmación). Demo: grupo «Viaje a Tailandia» (฿, US$ y €; Bruno cobra en euros) |
| Cuenta | idioma, moneda (por defecto en grupos nuevos y en la que cobras al unificar), prueba local de Premium sin cobros ni renovación, gestión en Suscripción y eliminación de cuenta de prueba |

## Estructura

```
src/app/            rutas (Expo Router)
src/componentes/    componentes del sistema de diseño (mismos nombres que en Figma)
src/ilustraciones/  ilustraciones de estados vacíos y de error
src/marca/          logo e isotipo (SVG exportado de Figma, página «Logo»); íconos de la app en assets/
                    animacion.js: microanimación de entrada (la D se divide, aparece «Dividela» y se vuelve a cerrar)
src/tema/           tokens exportados de Figma (tokens.json) → color, espacio, radio, estiloTexto
src/logica/         formato de montos y fechas, cálculo de saldos, varias monedas (cambio.js), navegación
src/estado/         sesión, idioma y moneda del grupo
src/servicios/      contrato de la api + implementación simulada  ← lo que reemplaza el backend
src/i18n/           es, en, hi (el hindi necesita revisión de una persona nativa)
```

## Animación de entrada

Al abrir la app en frío, la D de colores se divide, aparece «Dividela» y la D se vuelve a cerrar (3,5 s en total). Después la pantalla se desvanece hacia la app. Solo anima opacidad y posición, con el driver nativo. Si el teléfono tiene «Reducir movimiento» activado, se salta. Para verla otra vez en el navegador, recarga la página.

Para el build nativo: instalar `expo-splash-screen` y configurar `imageWidth: 128` con `assets/splash-icon.png` sobre `#F7F9FC`. Así la D del splash nativo queda del mismo tamaño que la D con la que arranca la animación (80 dp) y no salta.
