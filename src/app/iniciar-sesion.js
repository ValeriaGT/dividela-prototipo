// Flujo A · Log in para quien ya tiene cuenta: correo y contraseña, Google, o Apple (solo iPhone).
// Igual que la app actual (Firebase Auth). Si viene de un enlace o código de invitación, entra a ese grupo.
// Estilo según referencia de Valeria (2026-12-11): título centrado, campos con ícono, botón principal
// arriba y opciones sociales debajo del «o». Sin «Continuar como invitado»: Dividela no tiene ese modo.
import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pantalla, BarraSuperior, Texto, Boton, CampoTexto, Ayuda, useAviso } from '../componentes';
import { api, CODIGOS_ERROR } from '../servicios';
import { EnlacePrivacidad } from '../componentes/privacidad';
import { useSesion } from '../estado/sesion';
import { volver } from '../logica/navegacion';
import { color, espacio } from '../tema';

export default function IniciarSesion() {
  const { codigo, destino } = useLocalSearchParams();
  const paraEliminar = destino === 'eliminar-cuenta' && !codigo;
  const { t } = useTranslation();
  const { entrar } = useSesion();
  const aviso = useAviso();
  const [correo, setCorreo] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [ver, setVer] = useState(false);
  const [error, setError] = useState(null);
  const [ocupado, setOcupado] = useState(null);

  const despues = async (u) => {
    entrar(u);
    if (codigo) { const g = await api.unirseConCodigo(codigo); router.replace(`/grupo/${g.id}`); }
    else router.replace(paraEliminar ? '/eliminar-cuenta' : destino === 'premium' ? '/premium' : '/grupos');
  };
  const conCorreo = async () => {
    if (!correo.trim() || !contrasena) { setError(t('login.faltan')); return; }
    setError(null); setOcupado('correo');
    try { await despues(await api.iniciarSesion({ correo, contrasena })); }
    catch (e) { setError(e.codigo === CODIGOS_ERROR.CREDENCIALES_INVALIDAS ? t('login.incorrectos') : t('comun.errorGenerico')); }
    finally { setOcupado(null); }
  };
  const social = (cual, fn) => async () => {
    setOcupado(cual);
    try { await despues(await fn()); } catch { aviso(t('comun.errorGenerico'), { tipo: 'error' }); } finally { setOcupado(null); }
  };
  // Respuesta neutra: no dice si el correo tiene cuenta (evita que alguien averigüe quién usa la app).
  const olvide = async () => {
    if (!correo.trim()) { setError(t('login.olvideFalta')); return; }
    setError(null); await api.recuperarContrasena(correo); aviso(t('privacidad.recuperacionDemo'), { tipo: 'info' });
  };

  const aCrear = () => router.replace({ pathname: '/crear-cuenta', params: codigo ? { codigo } : {} });

  return (
    <Pantalla barra={<BarraSuperior onVolver={() => volver('/bienvenida')} />}>
      <Texto variante="h1" accessibilityRole="header" style={{ textAlign: 'center', paddingVertical: espacio[16] }}>{t('login.titulo')}</Texto>
      {paraEliminar && <Texto color={color.textoSecundario}>{t('borradoWeb.identificar')}</Texto>}
      <View style={{ gap: espacio[12] }}>
        <CampoTexto etiqueta={t('login.correo')} etiquetaOculta icono="mail-outline" value={correo} onChangeText={(v) => { setCorreo(v); setError(null); }}
          keyboardType="email-address" inputMode="email" autoCapitalize="none" autoComplete="email" textContentType="username" />
        <CampoTexto etiqueta={t('login.contrasena')} etiquetaOculta icono="lock-closed-outline" value={contrasena} onChangeText={(v) => { setContrasena(v); setError(null); }}
          secureTextEntry={!ver} autoCapitalize="none" autoComplete="current-password" textContentType="password" onSubmitEditing={conCorreo}
          accion={{ icono: ver ? 'eye-off-outline' : 'eye-outline', etiqueta: ver ? t('login.ocultar') : t('login.mostrar'), onPress: () => setVer(!ver) }} />
        {!!error && <Ayuda texto={error} error />}
        <Boton texto={t('login.olvide')} estilo="fantasma" onPress={olvide} style={{ alignSelf: 'center', marginVertical: -espacio[8] }} />
        <Boton texto={t('login.entrar')} onPress={conCorreo} cargando={ocupado === 'correo'} anchoCompleto />
      </View>
      {!paraEliminar && <>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: espacio[12] }}>
          <View style={{ flex: 1, height: 1, backgroundColor: color.bordeSutil }} />
          <Texto variante="pequeno" color={color.textoSecundario}>{t('cuentaNueva.o')}</Texto>
          <View style={{ flex: 1, height: 1, backgroundColor: color.bordeSutil }} />
        </View>
        <View style={{ gap: espacio[12] }}>
          <Boton texto={t('cuentaNueva.google')} icono="logo-google" estilo="secundario" onPress={social('g', api.entrarConGoogle)} cargando={ocupado === 'g'} anchoCompleto />
          {Platform.OS === 'ios' && (
            <Boton texto={t('cuentaNueva.apple')} icono="logo-apple" estilo="secundario" onPress={social('a', api.entrarConApple)} cargando={ocupado === 'a'} anchoCompleto />
          )}
        </View>
        <Pressable onPress={aCrear} accessibilityRole="link" accessibilityLabel={`${t('login.noTengo')} ${t('login.crear')}`}
          style={{ minHeight: 48, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: espacio[4] }}>
          <Texto variante="pequeno" color={color.textoSecundario}>{t('login.noTengo')}</Texto>
          <Texto variante="etiqueta" color={color.textoEnlace}>{t('login.crear')}</Texto>
        </Pressable>
      </>}
      <Texto variante="leyenda" color={color.textoSecundario} style={{ textAlign: 'center' }}>{t('login.prueba')}</Texto>
      <EnlacePrivacidad />
    </Pantalla>
  );
}
