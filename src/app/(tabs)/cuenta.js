// Cuenta: perfil (editar nombre), Dividela Premium, ajustes (avisos, contraseña, suscripción, Telegram), apariencia,
// idioma, moneda y herramientas del prototipo. Flujos L (ajustes), M (suscripción) y O (Telegram).
import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import Constants from 'expo-constants';
import { useTranslation } from 'react-i18next';
import {
  Pantalla, BarraSuperior, Texto, Boton, ControlSegmentado, TarjetaPremium, HojaPremium, Seccion, Avatar, ChipCategoria, SelectorMoneda,
  ListaMenu, FilaMenu, Ayuda, BotonIcono, useAviso, s,
} from '../../componentes';
import { api } from '../../servicios';
import { useConsulta, useSesion } from '../../estado/sesion';
import { IDIOMAS } from '../../i18n';
import { PREFERENCIAS_TEMA } from '../../estado/tema';
import { color, espacio } from '../../tema';

export default function Cuenta() {
  const { t, i18n } = useTranslation();
  const { usuario, entrar, cambiarIdioma } = useSesion();
  const aviso = useAviso();
  const { datos: personas } = useConsulta(() => api.demo.listarPersonas(), []);
  const { datos: ajustes } = useConsulta(() => api.obtenerAjustesCuenta(), [usuario?.id]);
  const [ocupado, setOcupado] = useState(false);
  const [verPremium, setVerPremium] = useState(false);
  const [pagando, setPagando] = useState(false);
  if (!usuario) return null;
  // En la app real: RevenueCat purchasePackage → hoja de pago de Google Play. Aquí se simula activando Premium.
  const pagar = async () => {
    setPagando(true);
    try { entrar(await api.comprarPremium()); setVerPremium(false); aviso(t('premium.ok')); }
    catch { aviso(t('comun.errorGenerico'), { tipo: 'error' }); } finally { setPagando(false); }
  };
  return (
    <Pantalla barra={<BarraSuperior titulo={t('cuenta.titulo')} principal />}>
      <View style={[s.tarjeta, { flexDirection: 'row', alignItems: 'center' }]}>
        <Avatar nombre={usuario.nombre} tam="l" />
        <View style={{ flex: 1 }}>
          <Texto variante="h3">{usuario.nombre}</Texto>
          {!!usuario.correo && <Texto variante="pequeno" color={color.textoSecundario}>{usuario.correo}</Texto>}
          {!!usuario.celular && <Texto variante="pequeno" color={color.textoSecundario}>{usuario.celular}</Texto>}
        </View>
        {/* Flujo L: editar el nombre (la app original lo permitía en Ajustes). */}
        <BotonIcono icono="create-outline" etiqueta={t('perfil.titulo')} colorIcono={color.textoEnlace} onPress={() => router.push('/perfil')} />
      </View>
      <TarjetaPremium activo={!!usuario.premium} onObtener={() => setVerPremium(true)} onGestionar={() => router.push('/suscripcion')} />
      <HojaPremium visible={verPremium} onCerrar={() => setVerPremium(false)} onPagar={pagar} pagando={pagando} />

      <Seccion titulo={t('cuenta.ajustes')}>
        <ListaMenu>
          {/* Flujo I: ajustes de notificaciones de esta persona. */}
          <FilaMenu icono="notifications-outline" titulo={t('cuenta.notificaciones')} onPress={() => router.push('/notificaciones-ajustes')} />
          {/* Flujo L: solo si entra con correo y contraseña; con Google o Apple la contraseña la maneja esa cuenta. */}
          {ajustes?.conContrasena && <FilaMenu icono="key-outline" titulo={t('contrasena.titulo')} onPress={() => router.push('/cambiar-contrasena')} />}
          {/* Flujo M */}
          <FilaMenu icono="card-outline" titulo={t('suscripcion.titulo')} valor={t(usuario.premium ? 'suscripcion.premium' : 'suscripcion.gratis')} onPress={() => router.push('/suscripcion')} />
          {/* Flujo O */}
          <FilaMenu icono="paper-plane-outline" titulo={t('telegram.fila')}
            valor={t(ajustes?.telegram ? 'telegram.conectado' : usuario.premium ? 'telegram.sinConectar' : 'telegram.soloPremium')} onPress={() => router.push('/telegram')} />
        </ListaMenu>
      </Seccion>

      {/* Flujo L · Apariencia. Por defecto sigue al teléfono (brief, sección 7); se puede fijar en claro u oscuro. */}
      <Seccion titulo={t('apariencia.titulo')}>
        <ControlSegmentado etiqueta={t('apariencia.titulo')} valor={usuario.tema ?? 'sistema'}
          onCambio={async (v) => entrar(await api.actualizarTema(v))}
          opciones={PREFERENCIAS_TEMA.map((v) => ({ valor: v, etiqueta: t(`apariencia.${v}`) }))} />
        <Ayuda texto={t('apariencia.ayuda')} />
      </Seccion>
      <Seccion titulo={t('cuenta.idioma')}>
        <ControlSegmentado etiqueta={t('cuenta.idioma')} valor={i18n.language} onCambio={cambiarIdioma}
          opciones={IDIOMAS.map((l) => ({ valor: l, etiqueta: t(`idiomas.${l}`) }))} />
      </Seccion>
      <Seccion titulo={t('cuenta.moneda')}>
        <Texto variante="pequeno" color={color.textoSecundario}>{t('cuenta.monedaAyuda')}</Texto>
        <SelectorMoneda etiqueta={t('cuenta.moneda')} valor={usuario.moneda ?? 'INR'} onCambio={async (m) => entrar(await api.actualizarMoneda(m))} />
      </Seccion>
      <Boton texto={t('cuenta.salir')} estilo="contorno" anchoCompleto icono="log-out-outline" onPress={async () => { await api.cerrarSesion(); entrar(null); router.replace('/bienvenida'); }} />
      {/* Flujo K: Google Play exige poder borrar la cuenta desde la app. Va al final, separado de «Cerrar sesión». */}
      <Boton texto={t('eliminar.boton')} estilo="peligro" anchoCompleto icono="trash-outline" onPress={() => router.push('/eliminar-cuenta')} />
      {/* Versión de la app (de app.json). En la build nativa, expo-application da además el número de compilación. */}
      <Texto variante="leyenda" color={color.textoSecundario} style={{ textAlign: 'center' }}>{t('cuenta.version', { version: Constants.expoConfig?.version ?? '—' })}</Texto>

      <View style={{ gap: espacio[12], padding: espacio[16], borderRadius: 16, borderWidth: 1.5, borderStyle: 'dashed', borderColor: color.bordeControl }}>
        <Texto variante="etiqueta" color={color.textoSecundario}>{t('cuenta.demo')}</Texto>
        <Texto variante="baseEnfasis">{t('cuenta.verComo')}</Texto>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espacio[8] }}>
          {personas?.map((p) => (
            <ChipCategoria key={p.id} etiqueta={p.nombre} icono="person-outline" seleccionado={p.id === usuario.id}
              onPress={async () => entrar(await api.demo.verComo(p.id))} />
          ))}
        </View>
        <Boton texto={t('cuenta.demoPremium')} estilo="secundario" onPress={async () => entrar(await api.demo.alternarPremium())} />
        <Boton texto={t('cuenta.demoPermiso')} estilo="secundario" icono="notifications-outline" onPress={async () => { await api.demo.reiniciarPermisoAvisos(); aviso(t('comun.listo')); }} />
        <Boton texto={t('cuenta.demoBloquear')} estilo="fantasma" icono="notifications-off-outline" onPress={async () => { await api.demo.bloquearAvisos(); aviso(t('comun.listo')); }} />
        <Boton texto={t('cuenta.reiniciar')} estilo="fantasma" cargando={ocupado}
          onPress={async () => { setOcupado(true); await api.demo.reiniciar(); entrar(await api.obtenerSesion()); setOcupado(false); router.replace('/grupos'); }} />
      </View>
    </Pantalla>
  );
}
