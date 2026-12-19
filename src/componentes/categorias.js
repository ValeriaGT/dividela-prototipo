// Flujo P · Hoja para crear o editar una categoría propia del grupo: nombre + ícono.
// Se usa en Categorías del grupo y desde Agregar gasto («Nueva categoría»), para no salir del formulario.
import { useEffect, useState } from 'react';
import { View, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Texto, Icono, Boton, CampoTexto, s } from './base';
import { HojaInferior } from './sistema';
import { api, CODIGOS_ERROR } from '../servicios';
import { color, espacio, radio, areaTactil } from '../tema';

/** Íconos para categorías propias (Ionicons). La clave es el nombre que lee el lector de pantalla. */
export const ICONOS_CATEGORIA = {
  etiqueta: 'pricetag-outline', regalo: 'gift-outline', mascota: 'paw-outline', gimnasio: 'barbell-outline',
  salud: 'medkit-outline', estudio: 'school-outline', ropa: 'shirt-outline', juegos: 'game-controller-outline',
  bebidas: 'beer-outline', cafe: 'cafe-outline', musica: 'musical-notes-outline', deporte: 'football-outline',
  bus: 'bus-outline', bienestar: 'fitness-outline', corazon: 'heart-outline', planta: 'leaf-outline',
};
// [SUPUESTO] 24 caracteres: cabe en un chip de Agregar gasto en un Android de 360 dp. La app original no fijaba un límite.
export const MAX_NOMBRE_CATEGORIA = 24;

/** `categoria`: la que se edita; sin ella, crea una nueva. `onGuardada(c)` recibe la categoría guardada. */
export function HojaCategoria({ visible, onCerrar, grupoId, categoria, onGuardada }) {
  const { t } = useTranslation();
  const [nombre, setNombre] = useState('');
  const [icono, setIcono] = useState(ICONOS_CATEGORIA.etiqueta);
  const [error, setError] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    if (!visible) return;
    setNombre(categoria?.nombre ?? ''); setIcono(categoria?.icono ?? ICONOS_CATEGORIA.etiqueta); setError(null);
  }, [visible, categoria]);

  const guardar = async () => {
    if (!nombre.trim()) { setError(t('categoriasPropias.nombreFalta')); return; }
    setOcupado(true); setError(null);
    try {
      const datos = { nombre: nombre.trim(), icono };
      const c = categoria ? await api.editarCategoria(grupoId, categoria.id, datos) : await api.crearCategoria(grupoId, datos);
      onGuardada?.(c);
    } catch (e) {
      setError(t(e.codigo === CODIGOS_ERROR.CATEGORIA_REPETIDA ? 'categoriasPropias.repetida' : 'comun.errorGenerico'));
    } finally { setOcupado(false); }
  };

  return (
    <HojaInferior visible={visible} onCerrar={onCerrar} titulo={t(categoria ? 'categoriasPropias.editarTitulo' : 'categoriasPropias.crearTitulo')}
      pie={<>
        <Boton texto={t(categoria ? 'categoriasPropias.guardar' : 'categoriasPropias.crear')} onPress={guardar} cargando={ocupado} anchoCompleto />
        <Boton texto={t('comun.cancelar')} estilo="fantasma" onPress={onCerrar} anchoCompleto />
      </>}>
      <View style={{ gap: espacio[16], paddingHorizontal: espacio[16] }}>
        <CampoTexto etiqueta={t('categoriasPropias.nombre')} value={nombre} onChangeText={(v) => { setNombre(v); setError(null); }}
          maxLength={MAX_NOMBRE_CATEGORIA} error={error} ayuda={t('categoriasPropias.nombreAyuda', { max: MAX_NOMBRE_CATEGORIA })}
          placeholder={t('categoriasPropias.nombreEjemplo')} autoCapitalize="sentences" />
        <View style={{ gap: espacio[8] }}>
          <Texto variante="etiqueta">{t('categoriasPropias.icono')}</Texto>
          <View accessibilityRole="radiogroup" accessibilityLabel={t('categoriasPropias.icono')} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espacio[8] }}>
            {Object.entries(ICONOS_CATEGORIA).map(([clave, ic]) => {
              const sel = ic === icono;
              return (
                <Pressable key={clave} onPress={() => setIcono(ic)} accessibilityRole="radio" accessibilityState={{ checked: sel }}
                  accessibilityLabel={t(`categoriasPropias.iconos.${clave}`)}
                  style={({ focused }) => [{ width: areaTactil, height: areaTactil, borderRadius: radio.m, alignItems: 'center', justifyContent: 'center',
                    borderWidth: sel ? 2 : 1, borderColor: sel ? color.accionPrimaria : color.bordeSutil,
                    backgroundColor: sel ? color.accionSecundaria : color.fondoSuperficie }, focused && s.foco]}>
                  <Icono nombre={ic} tam={22} color={sel ? color.accionSecundariaTexto : color.textoSecundario} />
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </HojaInferior>
  );
}
