// Volver atrás sin romper cuando la pantalla se abrió directo (enlace de invitación, notificación, recarga):
// en ese caso no hay historial y se va al destino lógico.
import { router } from 'expo-router';

export function volver(destino) {
  if (router.canGoBack()) router.back();
  else router.replace(destino);
}
