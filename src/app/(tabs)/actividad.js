// Historial de actividad de todos los grupos, con filtros por grupo, tipo (gasto o pago), fecha y orden (pedido de Valeria, 19 dic 2026).
// Único lugar con banner de anuncio (decisión del 10 dic.):
// altura reservada, etiqueta «Anuncio», lejos de «Agregar gasto», «Saldar» y la navegación.
import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  Pantalla, BarraSuperior, Texto, Boton, FilaGasto, TarjetaPago, EstadoVacio, EstadoError, Cargando, BannerAnuncio,
  BotonFiltrar, HojaFiltrosActividad, FiltrosActivosActividad, contarFiltrosActividad, s,
} from '../../componentes';
import { FILTROS_ACTIVIDAD, filtrarActividad } from '../../logica/filtros';
import { api } from '../../servicios';
import { useConsulta, useSesion } from '../../estado/sesion';
import { ProveedorMoneda } from '../../estado/moneda';
import { nombreMiembro, todosLosMiembros } from '../../logica/miembros';
import { color, espacio, radio } from '../../tema';

const CADA = 6; // posición del banner en la lista (por definir con datos)

async function cargar() {
  const grupos = await api.listarGrupos();
  const porGrupo = await Promise.all(grupos.map(async (g) => {
    const [gastos, pagos] = await Promise.all([api.listarGastos(g.id), api.listarPagos(g.id)]);
    return [...gastos.map((x) => ({ tipo: 'gasto', fecha: x.fecha, x, g })), ...pagos.map((x) => ({ tipo: 'pago', fecha: x.resueltoEn ?? x.creadoEn, x, g }))];
  }));
  return { grupos, items: porGrupo.flat() };
}

export default function Actividad() {
  const { t } = useTranslation();
  const { usuario } = useSesion();
  const { datos, cargando, lento, error, recargar } = useConsulta(cargar, [usuario?.id]);
  const [filtros, setFiltros] = useState(FILTROS_ACTIVIDAD);
  const [verFiltros, setVerFiltros] = useState(false);
  const nombreEn = (g) => (x) => (x === usuario.id ? t('comun.tu') : nombreMiembro(g, x, t));
  const items = datos?.items ?? [];
  const visibles = filtrarActividad(items, filtros);
  const conteo = contarFiltrosActividad(filtros);
  return (
    <Pantalla barra={<BarraSuperior titulo={t('actividad.titulo')} principal />}>
      {cargando && <Cargando lento={lento} />}
      {error && <EstadoError error={error} onReintentar={recargar} />}
      {datos && items.length === 0 && <EstadoVacio icono="time-outline" titulo={t('actividad.titulo')} texto={t('actividad.vacio')} />}
      {items.length > 0 && (
        <View style={{ gap: espacio[12] }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: espacio[8] }}>
            <Texto variante="pequeno" color={color.textoSecundario} accessibilityLiveRegion="polite">
              {conteo > 0 ? t('actividad.conteoFiltrado', { count: visibles.length, total: items.length }) : t('actividad.conteo', { count: items.length })}
            </Texto>
            <BotonFiltrar conteo={conteo} onPress={() => setVerFiltros(true)} />
          </View>
          <FiltrosActivosActividad filtros={filtros} grupos={datos.grupos} onCambio={setFiltros} />
        </View>
      )}
      {items.length > 0 && visibles.length === 0 && (
        <View style={[s.tarjeta, { alignItems: 'center' }]}>
          <Texto color={color.textoSecundario} style={{ textAlign: 'center' }}>{t('actividad.sinResultados')}</Texto>
          <Boton texto={t('filtros.quitar')} estilo="fantasma" onPress={() => setFiltros(FILTROS_ACTIVIDAD)} />
        </View>
      )}
      {visibles.map((item, i) => (
        <View key={item.x.id} style={{ gap: espacio[8] }}>
          {i > 0 && i % CADA === 0 && <BannerAnuncio />}
          <Texto variante="leyenda" color={color.textoSecundario}>{item.g.nombre}</Texto>
          {/* Cada fila puede ser de un grupo con otra moneda. */}
          <ProveedorMoneda moneda={item.g.moneda}>
            {item.tipo === 'gasto'
              ? <View style={{ borderRadius: radio.l, overflow: 'hidden', borderWidth: 1, borderColor: color.bordeSutil }}><FilaGasto gasto={item.x} miembros={todosLosMiembros(item.g)} usuarioId={usuario.id}
                onPress={() => router.push({ pathname: `/grupo/${item.g.id}/detalle`, params: { gasto: item.x.id } })} /></View>
              : <TarjetaPago pago={item.x} usuarioId={usuario.id} nombre={nombreEn(item.g)} onAbrirGrupo={() => router.push(`/grupo/${item.g.id}`)} />}
          </ProveedorMoneda>
        </View>
      ))}
      {verFiltros && (
        <HojaFiltrosActividad items={items} grupos={datos.grupos} filtros={filtros}
          onCerrar={() => setVerFiltros(false)} onAplicar={(f) => { setFiltros(f); setVerFiltros(false); }} />
      )}
    </Pantalla>
  );
}
