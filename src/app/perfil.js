// Flujo L · Editar el nombre. La app original lo permitía en Ajustes; el rediseño no tenía cómo.
// El nombre se ve en todos los grupos de la persona. El correo y el celular no se editan aquí (son con lo que entra).
import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pantalla, BarraSuperior, Texto, Boton, CampoTexto, Avatar, useAviso } from '../componentes';
import { api } from '../servicios';
import { useSesion } from '../estado/sesion';
import { volver } from '../logica/navegacion';
import { color, espacio } from '../tema';

export default function Perfil() {
  const { t } = useTranslation();
  const { usuario, entrar } = useSesion();
  const aviso = useAviso();
  const [nombre, setNombre] = useState(usuario?.nombre ?? '');
  const [intento, setIntento] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  if (!usuario) return null;
  const error = intento && !nombre.trim() ? t('perfil.nombreError') : null;
  const sinCambios = nombre.trim() === usuario.nombre;

  const guardar = async () => {
    setIntento(true);
    if (!nombre.trim()) return;
    setOcupado(true);
    try { entrar(await api.actualizarNombre(nombre)); aviso(t('perfil.guardado')); router.back(); }
    catch { aviso(t('comun.errorGenerico'), { tipo: 'error' }); }
    finally { setOcupado(false); }
  };

  return (
    <Pantalla
      barra={<BarraSuperior titulo={t('perfil.titulo')} onVolver={() => volver('/cuenta')} />}
      pie={<Boton texto={t('perfil.guardar')} onPress={guardar} cargando={ocupado} deshabilitado={sinCambios} anchoCompleto />}
    >
      <View style={{ alignItems: 'center', gap: espacio[8] }}>
        <Avatar nombre={nombre.trim() || usuario.nombre} tam="l" />
      </View>
      <CampoTexto etiqueta={t('perfil.nombre')} value={nombre} onChangeText={setNombre} error={error}
        ayuda={t('perfil.nombreAyuda')} autoComplete="name" autoCapitalize="words" returnKeyType="done" onSubmitEditing={guardar} />
      {!!usuario.correo && (
        <View style={{ gap: espacio[4] }}>
          <Texto variante="etiqueta">{t('perfil.correo')}</Texto>
          <Texto color={color.textoSecundario}>{usuario.correo}</Texto>
        </View>
      )}
    </Pantalla>
  );
}
