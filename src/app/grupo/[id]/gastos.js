// Todos los gastos del grupo, con filtros (fecha, tipo) y orden. Se llega desde «Ver todos los gastos» en el grupo.
// Los filtros solo cambian esta lista: los saldos del grupo no se tocan.
import { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  Pantalla, BarraSuperior, Texto, Boton, FilaGasto, Cargando, EstadoError, EstadoVacio, BotonFiltrar, HojaFiltros, FiltrosActivos, contarFiltros, s, categoriasDeGrupo,
} from '../../../componentes';
import { api } from '../../../servicios';
import { useConsulta, useSesion } from '../../../estado/sesion';
import { volver } from '../../../logica/navegacion';
import { FILTROS_INICIALES, filtrarGastos } from '../../../logica/filtros';
import { todosLosMiembros } from '../../../logica/miembros';
import { color, espacio } from '../../../tema';

async function cargar(id) {
  const [grupo, gastos] = await Promise.all([api.obtenerGrupo(id), api.listarGastos(id)]);
  return { grupo, gastos };
}

export default function Gastos() {
  const { id } = useLocalSearchParams();
  const { t } = useTranslation();
  const { usuario } = useSesion();
  const [filtros, setFiltros] = useState(FILTROS_INICIALES);
  const [verFiltros, setVerFiltros] = useState(false);
  const { datos, cargando, lento, error, recargar } = useConsulta(() => cargar(id), [id]);
  const barra = <BarraSuperior titulo={datos ? t('gastos.titulo', { grupo: datos.grupo.nombre }) : t('grupo.gastos')} onVolver={() => volver(`/grupo/${id}`)} />;
  if (cargando || error) {
    return <Pantalla barra={barra}>{cargando ? <Cargando lento={lento} /> : <EstadoError error={error} onReintentar={recargar} />}</Pantalla>;
  }

  const { grupo, gastos } = datos;
  const solo = grupo.miembros.length < 2;
  const pie = <Boton texto={t(solo ? 'grupo.invitarPrimero' : gastos.length ? 'nav.agregarGasto' : 'grupo.vacioBoton')}
    icono={solo ? 'person-add-outline' : 'add'} anchoCompleto onPress={() => router.push(solo ? `/grupo/${id}/invitar` : `/grupo/${id}/gasto`)} />;
  if (!gastos.length) {
    return (
      <Pantalla barra={barra} pie={pie}>
        <EstadoVacio ilustracion="grupoSinGastos" titulo={t(solo ? 'grupo.soloTitulo' : 'grupo.vacioTitulo')}
          texto={t(solo ? 'grupo.soloTexto' : 'grupo.vacioTexto')} />
      </Pantalla>
    );
  }
  const visibles = filtrarGastos(gastos, filtros);
  const limpiar = () => setFiltros(FILTROS_INICIALES);

  return (
    <Pantalla barra={barra} pie={pie}>
      <View style={{ gap: espacio[12] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: espacio[8] }}>
          <Texto variante="pequeno" color={color.textoSecundario} accessibilityLiveRegion="polite">
            {contarFiltros(filtros) > 0 ? t('gastos.conteoFiltrado', { count: visibles.length, total: gastos.length }) : t('gastos.conteo', { count: gastos.length })}
          </Texto>
          <BotonFiltrar conteo={contarFiltros(filtros)} onPress={() => setVerFiltros(true)} />
        </View>
        <FiltrosActivos filtros={filtros} onCambio={setFiltros} />
      </View>

      {visibles.length === 0 ? (
        <View style={[s.tarjeta, { alignItems: 'center' }]}>
          <Texto color={color.textoSecundario} style={{ textAlign: 'center' }}>{t('filtros.sinResultados')}</Texto>
          <Boton texto={t('filtros.quitar')} estilo="fantasma" onPress={limpiar} />
        </View>
      ) : (
        <View style={{ borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: color.bordeSutil, gap: 1, backgroundColor: color.bordeSutil }}>
          {visibles.map((g) => <FilaGasto key={g.id} gasto={g} miembros={todosLosMiembros(grupo)} usuarioId={usuario.id}
            onPress={() => router.push({ pathname: `/grupo/${id}/detalle`, params: { gasto: g.id } })} />)}
        </View>
      )}

      {verFiltros && (
        <HojaFiltros gastos={gastos} filtros={filtros} ordenCategorias={categoriasDeGrupo(grupo)}
          onCerrar={() => setVerFiltros(false)} onAplicar={(f) => { setFiltros(f); setVerFiltros(false); }} />
      )}
    </Pantalla>
  );
}
