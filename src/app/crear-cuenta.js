// Flujo A · Crear cuenta: nombre, correo, celular y contraseña (decisión del 11 dic 2026), o Google / Apple (iPhone).
// Se inicia sesión con el correo; el celular (con código de país, India por defecto) es para que el grupo te encuentre. Si viene de un código, entra al grupo.
import { useState } from 'react';
import { Platform, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { volver } from '../logica/navegacion';
import { useTranslation } from 'react-i18next';
import { Pantalla, BarraSuperior, Texto, Boton, CampoTexto, CampoCelular, useAviso } from '../componentes';
import { PAIS_INICIAL, paisPorIso, celularValido, celularCompleto } from '../logica/paises';
import { api, CODIGOS_ERROR } from '../servicios';
import { EnlacePrivacidad } from '../componentes/privacidad';
import { useSesion } from '../estado/sesion';
import { color, espacio } from '../tema';

const correoValido = (c) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.trim());

export default function CrearCuenta() {
  const { codigo } = useLocalSearchParams();
  const { t, i18n } = useTranslation();
  const { entrar } = useSesion();
  const aviso = useAviso();
  const [nombre, setNombre] = useState('');
  const [correo, setCorreo] = useState('');
  const [celular, setCelular] = useState('');
  const [iso, setIso] = useState(PAIS_INICIAL);
  const pais = paisPorIso(iso);
  const [contrasena, setContrasena] = useState('');
  const [intento, setIntento] = useState(false);
  const [enUso, setEnUso] = useState(false);
  const [ocupado, setOcupado] = useState(null);
  const errNombre = intento && !nombre.trim() ? t('cuentaNueva.nombreError') : null;
  const errCorreo = enUso ? t('cuentaNueva.correoEnUso') : intento && !correoValido(correo) ? t('cuentaNueva.correoError') : null;
  const errCel = intento && !celularValido(pais, celular) ? t('cuentaNueva.celularError', { min: pais.min === pais.max ? pais.min : `${pais.min}–${pais.max}` }) : null;
  const errClave = intento && contrasena.length < 6 ? t('cuentaNueva.contrasenaError') : null;
  const conCodigo = codigo ? { codigo } : {};

  const despues = async (u) => {
    entrar(u);
    if (codigo) { const g = await api.unirseConCodigo(codigo); router.replace(`/grupo/${g.id}`); }
    else router.replace('/grupo/nuevo');
  };
  const crear = async () => {
    setIntento(true); setEnUso(false);
    if (!nombre.trim() || !correoValido(correo) || !celularValido(pais, celular) || contrasena.length < 6) return;
    setOcupado('correo');
    try { await despues(await api.crearCuenta({ nombre, correo, celular: celularCompleto(pais, celular), contrasena, idioma: i18n.language })); }
    catch (e) { if (e.codigo === CODIGOS_ERROR.CORREO_EN_USO) setEnUso(true); }
    finally { setOcupado(null); }
  };
  const social = (cual, fn) => async () => {
    setOcupado(cual);
    try { await despues(await fn()); }
    catch { aviso(t('comun.errorGenerico'), { tipo: 'error' }); }
    finally { setOcupado(null); }
  };

  return (
    <Pantalla barra={<BarraSuperior titulo={t('cuentaNueva.titulo')} onVolver={() => volver('/bienvenida')} />}
      pie={<>
        <Boton texto={t('comun.continuar')} onPress={crear} cargando={ocupado === 'correo'} anchoCompleto />
        <Boton texto={t('cuentaNueva.yaTengo')} estilo="fantasma" anchoCompleto onPress={() => router.replace({ pathname: '/iniciar-sesion', params: conCodigo })} />
      </>}>
      <Texto color={color.textoSecundario}>{t('cuentaNueva.texto')}</Texto>
      <Texto variante="pequeno" color={color.textoSecundario}>{t('privacidad.soloDatosPrueba')}</Texto>
      <CampoTexto etiqueta={t('cuentaNueva.nombre')} value={nombre} onChangeText={setNombre} ayuda={t('cuentaNueva.nombreAyuda')} error={errNombre} autoComplete="name" />
      <CampoTexto etiqueta={t('cuentaNueva.correo')} value={correo} onChangeText={(v) => { setCorreo(v); setEnUso(false); }} ayuda={t('cuentaNueva.correoAyuda')} error={errCorreo}
        keyboardType="email-address" inputMode="email" autoCapitalize="none" autoComplete="email" textContentType="username" />
      <CampoCelular etiqueta={t('cuentaNueva.celular')} value={celular} onChangeText={setCelular} pais={pais} onPais={(i) => { setIso(i); setCelular((c) => c.slice(0, paisPorIso(i).max)); }}
        ayuda={t('cuentaNueva.celularAyuda')} error={errCel} />
      <CampoTexto etiqueta={t('cuentaNueva.contrasena')} value={contrasena} onChangeText={setContrasena} ayuda={t('cuentaNueva.contrasenaAyuda')} error={errClave}
        secureTextEntry autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: espacio[12] }}>
        <View style={{ flex: 1, height: 1, backgroundColor: color.bordeSutil }} />
        <Texto variante="pequeno" color={color.textoSecundario}>{t('cuentaNueva.o')}</Texto>
        <View style={{ flex: 1, height: 1, backgroundColor: color.bordeSutil }} />
      </View>
      <Boton texto={t('cuentaNueva.google')} icono="logo-google" estilo="secundario" onPress={social('g', api.entrarConGoogle)} cargando={ocupado === 'g'} anchoCompleto />
      {Platform.OS === 'ios' && (
        <Boton texto={t('cuentaNueva.apple')} icono="logo-apple" estilo="secundario" onPress={social('a', api.entrarConApple)} cargando={ocupado === 'a'} anchoCompleto />
      )}
      <EnlacePrivacidad />
    </Pantalla>
  );
}
