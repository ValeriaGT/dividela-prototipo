// Flujo P · Categorías del grupo. Las de Dividela dependen del tipo de grupo y no se tocan; las propias se crean, editan y borran.
// Como en la app original, una categoría con gastos no se borra (se puede editar). [SUPUESTO] Cualquier miembro puede
// gestionarlas y todo el grupo las ve. Si va en el MVP, o si es Premium, se decide con el cliente (el brief no lo pide).
import { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  Pantalla, BarraSuperior, Texto, Boton, Seccion, Icono, BotonIcono, Cargando, EstadoError, EstadoVacio, HojaInferior, HojaCategoria,
  CATEGORIAS_POR_TIPO, iconoCategoria, nombreCategoria, useAviso, s,
} from '../../../componentes';
import { api, CODIGOS_ERROR } from '../../../servicios';
import { useConsulta } from '../../../estado/sesion';
import { volver } from '../../../logica/navegacion';
import { color, espacio, radio } from '../../../tema';

export default function Categorias() {
  const { id } = useLocalSearchParams();
  const { t } = useTranslation();
  const aviso = useAviso();
  const { datos: grupo, cargando, error, recargar } = useConsulta(() => api.obtenerGrupo(id), [id]);
  const { datos: gastos } = useConsulta(() => api.listarGastos(id), [id]);
  const [hoja, setHoja] = useState(null); // { categoria? } abierta para crear o editar
  const [borrar, setBorrar] = useState(null); // categoría por borrar
  const [ocupado, setOcupado] = useState(false);
  const barra = <BarraSuperior titulo={t('categoriasPropias.titulo')} onVolver={() => volver(`/grupo/${id}`)} />;
  if (cargando) return <Pantalla barra={barra}><Cargando /></Pantalla>;
  if (error) return <Pantalla barra={barra}><EstadoError error={error} onReintentar={recargar} /></Pantalla>;

  const propias = grupo.categoriasPropias ?? [];
  const usos = (c) => (gastos ?? []).filter((g) => g.categoria === c.id).length;
  const deDividela = CATEGORIAS_POR_TIPO[grupo.tipo] ?? [];
  const confirmarBorrar = async () => {
    setOcupado(true);
    try { await api.borrarCategoria(id, borrar.id); aviso(t('categoriasPropias.borrada', { nombre: borrar.nombre })); setBorrar(null); }
    catch (e) { aviso(t(e.codigo === CODIGOS_ERROR.CATEGORIA_EN_USO ? 'categoriasPropias.enUsoCorto' : 'comun.errorGenerico'), { tipo: 'error' }); }
    finally { setOcupado(false); }
  };
  const enUso = borrar ? usos(borrar) : 0;

  return (
    <Pantalla barra={barra} pie={<Boton texto={t('categoriasPropias.crear')} icono="add" onPress={() => setHoja({})} anchoCompleto />}>
      <Texto color={color.textoSecundario}>{t('categoriasPropias.texto')}</Texto>

      <Seccion titulo={t('categoriasPropias.propias')}>
        {propias.length === 0 ? (
          <EstadoVacio icono="pricetags-outline" titulo={t('categoriasPropias.vacioTitulo')} texto={t('categoriasPropias.vacioTexto')} />
        ) : (
          <View style={{ borderRadius: radio.l, overflow: 'hidden', borderWidth: 1, borderColor: color.bordeSutil, gap: 1, backgroundColor: color.bordeSutil }}>
            {propias.map((c) => (
              <View key={c.id} style={{ minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: espacio[12], paddingLeft: espacio[16], paddingRight: espacio[4], backgroundColor: color.fondoSuperficie }}>
                <Icono nombre={c.icono} tam={22} color={color.textoSecundario} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Texto>{c.nombre}</Texto>
                  <Texto variante="pequeno" color={color.textoSecundario}>{t('categoriasPropias.usos', { count: usos(c) })}</Texto>
                </View>
                <BotonIcono icono="create-outline" etiqueta={t('categoriasPropias.editarDe', { nombre: c.nombre })} colorIcono={color.textoSecundario} onPress={() => setHoja({ categoria: c })} />
                <BotonIcono icono="trash-outline" etiqueta={t('categoriasPropias.borrarDe', { nombre: c.nombre })} colorIcono={color.estadoError} onPress={() => setBorrar(c)} />
              </View>
            ))}
          </View>
        )}
      </Seccion>

      <Seccion titulo={t('categoriasPropias.deDividela')}>
        <Texto variante="pequeno" color={color.textoSecundario}>{t('categoriasPropias.deDividelaTexto')}</Texto>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espacio[8] }}>
          {deDividela.map((c) => (
            <View key={c} style={[s.insignia, { backgroundColor: color.fondoSutil, paddingVertical: espacio[8], paddingHorizontal: espacio[12], gap: espacio[8] }]}>
              <Icono nombre={iconoCategoria(c)} tam={18} color={color.textoSecundario} />
              <Texto variante="pequeno">{nombreCategoria(c, t)}</Texto>
            </View>
          ))}
        </View>
      </Seccion>

      <HojaCategoria visible={!!hoja} onCerrar={() => setHoja(null)} grupoId={id} categoria={hoja?.categoria}
        onGuardada={(c) => { aviso(t(hoja?.categoria ? 'categoriasPropias.editada' : 'categoriasPropias.creada', { nombre: c.nombre })); setHoja(null); }} />

      {/* Borrar: si la usan gastos, se explica por qué no se puede (como la app original) y se ofrece editarla. */}
      <HojaInferior visible={!!borrar} onCerrar={() => setBorrar(null)} rol="dialog"
        titulo={t(enUso ? 'categoriasPropias.enUsoTitulo' : 'categoriasPropias.borrarTitulo', { nombre: borrar?.nombre })}
        pie={enUso ? <>
          <Boton texto={t('categoriasPropias.editarEnVez')} onPress={() => { const c = borrar; setBorrar(null); setHoja({ categoria: c }); }} anchoCompleto />
          <Boton texto={t('comun.cerrar')} estilo="fantasma" onPress={() => setBorrar(null)} anchoCompleto />
        </> : <>
          <Boton texto={t('categoriasPropias.borrar')} estilo="peligro" icono="trash-outline" onPress={confirmarBorrar} cargando={ocupado} anchoCompleto />
          <Boton texto={t('comun.cancelar')} estilo="fantasma" onPress={() => setBorrar(null)} anchoCompleto />
        </>}>
        <Texto color={color.textoSecundario} style={{ paddingHorizontal: espacio[16] }}>
          {enUso ? t('categoriasPropias.enUsoTexto', { count: enUso }) : t('categoriasPropias.borrarTexto')}
        </Texto>
      </HojaInferior>
    </Pantalla>
  );
}
