// Flujo L · Cambiar la contraseña con la sesión abierta. Antes solo existía «¿Olvidaste tu contraseña?» al entrar.
// Pide la actual (Firebase exige volver a autenticarse para cambiarla) y la nueva una sola vez, con «Mostrar»:
// así se evita el campo «repetir» sin arriesgar un error de tipeo. Mínimo 6 caracteres, igual que al crear la cuenta.
import { useState } from 'react';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pantalla, BarraSuperior, Texto, Boton, CampoTexto, useAviso } from '../componentes';
import { api, CODIGOS_ERROR } from '../servicios';
import { useSesion } from '../estado/sesion';
import { volver } from '../logica/navegacion';
import { color, espacio } from '../tema';

export default function CambiarContrasena() {
  const { t } = useTranslation();
  const { usuario } = useSesion();
  const aviso = useAviso();
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [ver, setVer] = useState({ actual: false, nueva: false });
  const [intento, setIntento] = useState(false);
  const [errorActual, setErrorActual] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  if (!usuario) return null;

  const errActual = errorActual ?? (intento && !actual ? t('contrasena.actualFalta') : null);
  const errNueva = intento && nueva.length < 6 ? t('cuentaNueva.contrasenaError')
    : intento && nueva && nueva === actual ? t('contrasena.igual') : null;
  const ojo = (campo) => ({
    icono: ver[campo] ? 'eye-off-outline' : 'eye-outline', etiqueta: ver[campo] ? t('login.ocultar') : t('login.mostrar'),
    onPress: () => setVer((v) => ({ ...v, [campo]: !v[campo] })),
  });

  const guardar = async () => {
    setIntento(true); setErrorActual(null);
    if (!actual || nueva.length < 6 || nueva === actual) return;
    setOcupado(true);
    try { await api.cambiarContrasena({ actual, nueva }); aviso(t('contrasena.ok')); router.back(); }
    catch (e) {
      if (e.codigo === CODIGOS_ERROR.CREDENCIALES_INVALIDAS) setErrorActual(t('contrasena.actualError'));
      else aviso(t('comun.errorGenerico'), { tipo: 'error' });
    } finally { setOcupado(false); }
  };
  // Si no recuerda la actual: el mismo correo de «¿Olvidaste tu contraseña?», a su correo de la cuenta.
  const olvide = async () => { await api.recuperarContrasena(usuario.correo); aviso(t('contrasena.enviado', { correo: usuario.correo }), { tipo: 'info' }); };

  return (
    <Pantalla
      barra={<BarraSuperior titulo={t('contrasena.titulo')} onVolver={() => volver('/cuenta')} />}
      pie={<Boton texto={t('contrasena.guardar')} onPress={guardar} cargando={ocupado} anchoCompleto />}
    >
      <Texto color={color.textoSecundario}>{t('contrasena.texto')}</Texto>
      <CampoTexto etiqueta={t('contrasena.actual')} value={actual} onChangeText={(v) => { setActual(v); setErrorActual(null); }} error={errActual}
        secureTextEntry={!ver.actual} autoCapitalize="none" autoComplete="current-password" textContentType="password" accion={ojo('actual')} />
      <Boton texto={t('login.olvide')} estilo="fantasma" onPress={olvide} style={{ alignSelf: 'flex-start', marginVertical: -espacio[8], paddingHorizontal: 0 }} />
      <CampoTexto etiqueta={t('contrasena.nueva')} value={nueva} onChangeText={setNueva} error={errNueva} ayuda={t('cuentaNueva.contrasenaAyuda')}
        secureTextEntry={!ver.nueva} autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" accion={ojo('nueva')}
        onSubmitEditing={guardar} />
    </Pantalla>
  );
}
