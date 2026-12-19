// Flujo H · Detalle del presupuesto del mes. Se llega desde la tarjeta «Presupuesto del mes» del grupo.
// Arriba el total; abajo las categorías con límite (las que se pasaron primero) y lo gastado en las que no tienen límite.
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  Pantalla, BarraSuperior, BotonIcono, Texto, Boton, Seccion, Cargando, EstadoError, EstadoVacio,
  BarraPresupuesto, PildoraEstado, FilaCategoriaPresupuesto, textoRestante, s,
} from '../../../componentes';
import { api } from '../../../servicios';
import { useConsulta } from '../../../estado/sesion';
import { volver } from '../../../logica/navegacion';
import { progresoPresupuesto } from '../../../logica/presupuesto';
import { formatearMonto, nombreMes } from '../../../logica/formato';
import { color, espacio, radio } from '../../../tema';

async function cargar(id) {
  const [grupo, gastos] = await Promise.all([api.obtenerGrupo(id), api.listarGastos(id)]);
  return { grupo, gastos };
}

export default function Presupuesto() {
  const { id } = useLocalSearchParams();
  const { t, i18n } = useTranslation();
  const idioma = i18n.language;
  const { datos, cargando, lento, error, recargar } = useConsulta(() => cargar(id), [id]);
  const editar = () => router.push(`/grupo/${id}/presupuesto-editar`);
  const barra = (
    <BarraSuperior titulo={t('presupuesto.titulo')} onVolver={() => volver(`/grupo/${id}`)}
      derecha={datos?.grupo.presupuesto ? <BotonIcono icono="create-outline" etiqueta={t('presupuesto.editar')} onPress={editar} /> : null} />
  );
  if (cargando || error) {
    return <Pantalla barra={barra}>{cargando ? <Cargando lento={lento} /> : <EstadoError error={error} onReintentar={recargar} />}</Pantalla>;
  }
  const { grupo, gastos } = datos;
  if (!grupo.presupuesto) {
    return (
      <Pantalla barra={barra}>
        <EstadoVacio titulo={t('presupuesto.definirTitulo')} texto={t('presupuesto.definirTexto')}
          accion={<Boton texto={t('presupuesto.definir')} onPress={editar} />} />
      </Pantalla>
    );
  }
  const moneda = grupo.moneda;
  const p = progresoPresupuesto(grupo.presupuesto, gastos, moneda);
  const fmt = (m) => formatearMonto(m, idioma, moneda);
  // El mes va dentro de una frase («Gastado en diciembre de 2026»): sin mayúscula inicial en español.
  const mes = nombreMes(`${p.mes}-15T12:00:00`, idioma);

  return (
    <Pantalla barra={barra} pie={<Boton texto={t('presupuesto.editar')} estilo="contorno" icono="create-outline" anchoCompleto onPress={editar} />}>
      {/* Total del mes: centrado como la tarjeta de balance, para que se lea de un vistazo. */}
      <View style={{ backgroundColor: color.fondoSutil, borderRadius: radio.l, paddingVertical: espacio[24], paddingHorizontal: espacio[16], gap: espacio[12], alignItems: 'center' }}>
        {/* Estado arriba a la derecha (pedido de Valeria); el mes a la izquierda en la misma fila. */}
        <View style={{ alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: espacio[8] }}>
          <Texto variante="etiqueta" color={color.textoSecundario} style={{ flex: 1 }}>{t('presupuesto.delMes', { mes })}</Texto>
          <PildoraEstado estado={p.estado} />
        </View>
        <Texto variante="montoGrande" style={{ textAlign: 'center' }}>{fmt(p.gastado)}</Texto>
        <Texto variante="pequeno" color={color.textoSecundario}>{t('presupuesto.de', { limite: fmt(p.total) })}</Texto>
        <View style={{ alignSelf: 'stretch' }}>
          <BarraPresupuesto gastado={p.gastado} limite={p.total} estado={p.estado} alto={10}
            etiqueta={t('presupuesto.barra', { gastado: fmt(p.gastado), limite: fmt(p.total) })} />
        </View>
        <Texto variante="baseEnfasis" color={p.restante < 0 ? color.estadoError : color.textoPrincipal}>{textoRestante(t, p.restante, idioma, moneda)}</Texto>
      </View>

      {p.conLimite.length > 0 && (
        <Seccion titulo={t('presupuesto.conLimite')}>
          <View style={{ borderRadius: radio.l, overflow: 'hidden', borderWidth: 1, borderColor: color.bordeSutil, gap: 1, backgroundColor: color.bordeSutil }}>
            {p.conLimite.map((f) => <FilaCategoriaPresupuesto key={f.categoria} fila={f} moneda={moneda} />)}
          </View>
        </Seccion>
      )}

      {p.sinLimite.length > 0 && (
        <Seccion titulo={t('presupuesto.sinLimite')}>
          <View style={{ borderRadius: radio.l, overflow: 'hidden', borderWidth: 1, borderColor: color.bordeSutil, gap: 1, backgroundColor: color.bordeSutil }}>
            {p.sinLimite.map((f) => <FilaCategoriaPresupuesto key={f.categoria} fila={{ ...f, limite: null }} moneda={moneda} />)}
          </View>
        </Seccion>
      )}

      {p.cantidadGastos === 0 && <View style={s.tarjeta}><Texto color={color.textoSecundario}>{t('presupuesto.sinGastos')}</Texto></View>}

      <View style={{ flexDirection: 'row', gap: espacio[8] }}>
        <Texto variante="pequeno" color={color.textoSecundario} style={{ flex: 1 }}>{t('presupuesto.nota')}</Texto>
      </View>
    </Pantalla>
  );
}
