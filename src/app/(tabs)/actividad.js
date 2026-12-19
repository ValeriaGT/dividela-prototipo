// Historial de actividad de todos los grupos. Único lugar con banner de anuncio (decisión del 10 dic.):
// altura reservada, etiqueta «Anuncio», lejos de «Agregar gasto», «Saldar» y la navegación.
import { View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pantalla, BarraSuperior, Texto, FilaGasto, TarjetaPago, EstadoVacio, EstadoError, Cargando, BannerAnuncio } from '../../componentes';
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
  return porGrupo.flat().sort((a, b) => b.fecha.localeCompare(a.fecha));
}

export default function Actividad() {
  const { t } = useTranslation();
  const { usuario } = useSesion();
  const { datos, cargando, lento, error, recargar } = useConsulta(cargar, [usuario?.id]);
  const nombreEn = (g) => (x) => (x === usuario.id ? t('comun.tu') : nombreMiembro(g, x, t));
  return (
    <Pantalla barra={<BarraSuperior titulo={t('actividad.titulo')} principal />}>
      {cargando && <Cargando lento={lento} />}
      {error && <EstadoError error={error} onReintentar={recargar} />}
      {datos?.length === 0 && <EstadoVacio icono="time-outline" titulo={t('actividad.titulo')} texto={t('actividad.vacio')} />}
      {datos?.map((item, i) => (
        <View key={item.x.id} style={{ gap: espacio[8] }}>
          {i > 0 && i % CADA === 0 && <BannerAnuncio />}
          <Texto variante="leyenda" color={color.textoSecundario}>{item.g.nombre}</Texto>
          {/* Cada fila puede ser de un grupo con otra moneda. */}
          <ProveedorMoneda moneda={item.g.moneda}>
            {item.tipo === 'gasto'
              ? <View style={{ borderRadius: radio.l, overflow: 'hidden', borderWidth: 1, borderColor: color.bordeSutil }}><FilaGasto gasto={item.x} miembros={todosLosMiembros(item.g)} usuarioId={usuario.id}
                onPress={() => router.push({ pathname: `/grupo/${item.g.id}/detalle`, params: { gasto: item.x.id } })} /></View>
              : <TarjetaPago pago={item.x} usuarioId={usuario.id} nombre={nombreEn(item.g)} />}
          </ProveedorMoneda>
        </View>
      ))}
    </Pantalla>
  );
}
