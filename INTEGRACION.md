# Integración con el backend

El front no sabe de dónde vienen los datos: todas las pantallas llaman a un único objeto `api`. Para conectarlo al backend hay que escribir una implementación de ese objeto y cambiar **una línea**.

## 1. Dónde se cambia

`src/servicios/index.js`

```js
export const api = apiSimulada;   // ← reemplazar por la implementación real
```

La implementación real debe exponer las mismas funciones, con los mismos parámetros y las mismas formas de respuesta, que la simulada (`src/servicios/mock/index.js`). La lista completa y los tipos están en `src/servicios/contrato.js`.

## 2. Reglas del contrato

- **Montos**: enteros en la unidad menor de la moneda (paise, centavos). ₹1,200.50 → `120050`. Nunca decimales.
- **Moneda**: es del **grupo** (`grupo.moneda`, ISO 4217), no de la persona. Todos los montos del grupo van en ella. `usuario.moneda` es solo la que se propone al crear un grupo.
- **Idioma**: `usuario.idioma` (`es` | `en` | `hi`). Los mensajes que se envían a otra persona (recordatorios, notificaciones) van en el idioma de **quien recibe**.
- **Fechas**: ISO 8601 en texto.
- **Errores**: lanzar `ErrorApi(codigo)` con un código de `CODIGOS_ERROR`. La interfaz decide el texto y la ilustración según el código (por ejemplo, `SIN_CONEXION` muestra «Sin conexión» y `CODIGO_INVALIDO` muestra «Invitación vencida»).
- **Cambios en vivo**: `suscribirse(fn)` debe llamar a `fn` cuando cambie algo del usuario (un gasto nuevo, un pago confirmado). Con Firestore, por ejemplo, un `onSnapshot`. Las pantallas se recargan solas.

## 3. Lo que el prototipo simula y el backend debe hacer de verdad

| Tema | Qué hace el prototipo | Qué hace falta |
|---|---|---|
| Cuentas e inicio de sesión | `crearCuenta` guarda nombre, correo, celular y contraseña en memoria (texto plano, solo demo). `iniciarSesion` compara correo y contraseña; `recuperarContrasena` no envía nada. Google y Apple entran directo como Ana. | Firebase Auth: correo y contraseña (`createUserWithEmailAndPassword`, `signInWithEmailAndPassword`, `sendPasswordResetEmail`), Google y Apple (en iOS, revisar la guía 4.8 de App Store sobre inicio de sesión con terceros). Guardar `celular` en el perfil, no como método de acceso. Responder `CREDENCIALES_INVALIDAS` sin decir cuál de los dos falló, y no revelar si un correo existe al recuperar contraseña. |
| Saldos | Se calculan en el front (`src/logica/balances.js`) con los gastos y los pagos **confirmados**. | Se puede mantener así o calcular en el servidor; si se calcula allá, usar la misma regla: los pagos «por confirmar» no cuentan. |
| Confirmación de pagos | `registrarPago` → `por_confirmar`; `confirmarPago` / `rechazarPago`; `marcarMePagaron` → `confirmado`. | Solo quien recibe puede confirmar o rechazar. Validar en reglas de seguridad. |
| Comprobantes | Se guarda la URI local. | Subir a Storage. Solo lo ven los miembros del grupo y quien lo subió puede borrarlo. **Hoy no existen reglas de Storage.** No se piden ni se guardan datos bancarios. |
| Gastos recurrentes | Solo se marca `recurrente: true`. | Generar el gasto cada mes (tarea programada). |
| Recordatorios | `enviarRecordatorioCobro` solo registra el envío. WhatsApp y SMS se abren desde el teléfono con el texto listo. | Canal `app`: notificación push. |
| Foto del recibo (Premium) | `leerRecibo` devuelve datos de ejemplo. | OCR. El texto y la foto van a un servicio de IA externo; la pantalla Premium ya lo avisa. |
| Premium | «Activar Premium de prueba» cambia el estado local mediante `demo.fijarPremium`. Se desactiva desde Suscripción. | Traer la oferta real de Google Play mediante RevenueCat: precio localizado, período y renovación visibles antes de comprar. Conectar compra y restauración, y enlazar directamente la suscripción de Dividela con su SKU y paquete. En iOS se usa App Store. |
| Privacidad y eliminación de cuenta | Páginas públicas del prototipo en `/privacidad/` y `/eliminacion-de-cuenta/`. El borrado afecta la cuenta de prueba guardada en ese navegador o dispositivo. | Publicar una política de producción con el responsable y canal de contacto confirmados. Implementar y verificar el borrado real en Auth, bases de datos, archivos y proveedores externos, y conectar la URL pública de solicitud al backend antes de declararla en Play Console. Documentar el motivo y plazo de cualquier retención de datos. |
| Resumen del mes | Premium lo abre directo; el resto elige entre el video recompensado (5 s simulados) o hacerse Premium. `obtenerResumenMes` no valida nada. | Entregar el resumen solo si la persona es Premium o terminó el video (verificación del anuncio en el servidor). Integrar la red de anuncios recompensados. |
| Enlaces de invitación | El enlace publicado usa `/unirse/?codigo=CODIGO` y conserva el código después de iniciar sesión o crear cuenta. | Dominio real y deep links (`scheme: dividela` en `app.json`). |
| Sin conexión | No se simula guardar sin internet. | Cola local o persistencia de Firestore. |
| Varias monedas (flujo G, para todos) | Cada gasto guarda `moneda` y `cambio` (tasas del día). Las tasas son **simuladas** (`src/servicios/mock/tasas.js`). `unificarSaldos` usa `calcularUnificacion` de `src/logica/cambio.js`: deudas por par de personas, en la moneda de quien cobra (`usuario.moneda`), con el cambio del día de cada gasto. Los pagos de esas deudas llevan `moneda`. | Elegir la fuente de tasas y guardar el cambio **en el servidor** al crear el gasto (no confiar en el teléfono). Sin conexión: usar la última tasa guardada y marcar el gasto para revisarlo. Unificar en el servidor con la misma regla, guardar el resultado (no se recalcula) y enviar push a todo el grupo con el saldo de cada uno. |

Las funciones de `api.demo` (`listarPersonas`, `verComo`, `alternarPremium`, `reiniciar`) son solo del prototipo. La versión real no las necesita; hay que quitar el recuadro «Solo en el prototipo» de `src/app/(tabs)/cuenta.js`.

## 4. Supuestos por validar con el cliente

- Lista de monedas: INR, USD, EUR, GBP, AED, COP, MXN, THB (`src/logica/formato.js`; THB se agregó para la demo del viaje). Todas tienen 2 decimales; si se agrega una sin decimales (p. ej. JPY), hay que revisar `leerMonto`.
- Si la moneda de un grupo se puede cambiar después de crearlo. Hoy solo se elige al crearlo.
- Un recordatorio de cobro por persona en cada cierre (`RECORDATORIO_YA_ENVIADO`).
- El banner de Actividad aparece cada 6 elementos.
- Dígitos occidentales también en hindi.
- El celular se pide al crear la cuenta pero no se verifica (sin OTP). Si hay que verificarlo, falta definir cuándo.
- Contraseña mínima de 6 caracteres (el mínimo de Firebase Auth); la regla final la define el cliente.
- Las traducciones al hindi necesitan revisión de una persona nativa.
- Premium: el precio, período y condiciones de renovación de la suscripción real se definen con el plan configurado en Play Console. La prueba del prototipo no cobra ni se renueva.
- Flujo G (varias monedas):
  - Cualquier miembro puede unificar.
  - No se salda antes de unificar: en esos grupos, «Saldar» aparece solo después de «Unificar saldos».
  - Las deudas no se simplifican entre 3 o más personas, así cada una se explica con los gastos de ese par.
  - Los gastos agregados después de unificar quedan para una nueva unificación.
  - Si dos unificaciones dejan deudas en sentido contrario entre dos personas, hoy se muestran por separado (no se compensan).
