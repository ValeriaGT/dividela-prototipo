// Flujo G · Unificar saldos de un viaje con varias monedas.
// Resumen primero (cuánto queda cada deuda y con qué cambio de cada día), luego confirmación.
// Cada gasto se convierte con el cambio del día en que se agregó; cada deuda queda en la moneda de quien cobra y ya no cambia.
import { useState } from 'react';
import { View, Pressable, Modal } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pantalla, BarraSuperior, Texto, Boton, Icono, Avatar, Seccion, Ayuda, Cargando, EstadoError, useAviso, s } from '../../../componentes';
import { api, CODIGOS_ERROR } from '../../../servicios';
import { useConsulta, useSesion } from '../../../estado/sesion';
import { volver } from '../../../logica/navegacion';
import { formatearMonto, formatearFecha, simboloMoneda, etiquetaMoneda } from '../../../logica/formato';
import { calcularUnificacion, detalleDeuda, gastosPorUnificar } from '../../../logica/cambio';
import { nombreMiembro, todosLosMiembros } from '../../../logica/miembros';
import { color, espacio } from '../../../tema';

async function cargar(id) {
  const [grupo, gastos, unificaciones] = await Promise.all([api.obtenerGrupo(id), api.listarGastos(id), api.listarUnificaciones(id)]);
  return { grupo, gastos, unificaciones };
}

/** 4 cifras significativas: sirve igual para «1 ฿ = 0,02561 €» que para «1 US$ = 83,42 ₹». */
const fmtTasa = (n, idioma) => new Intl.NumberFormat(`${{ es: 'es-CO', en: 'en-IN', hi: 'hi-IN' }[idioma] ?? 'en-IN'}-u-nu-latn`, { maximumSignificantDigits: 4 }).format(n);

function TarjetaDeuda({ deuda, gastos, monedaGrupo, nombre, uid }) {
  const { t, i18n } = useTranslation();
  const [abierta, setAbierta] = useState(false);
  const fm = (m, mon) => formatearMonto(m, i18n.language, mon);
  const mia = deuda.de === uid || deuda.para === uid;
  const titulo = deuda.de === uid ? t('grupo.leDebesA', { nombre: nombre(deuda.para) })
    : deuda.para === uid ? t('grupo.teDebe', { nombre: nombre(deuda.de) })
    : t('viaje.leDebe', { de: nombre(deuda.de), para: nombre(deuda.para) });
  const col = deuda.de === uid ? color.balanceDebes : deuda.para === uid ? color.balanceTeDeben : color.textoPrincipal;
  const detalle = abierta ? detalleDeuda(deuda, gastos, monedaGrupo) : [];
  return (
    <View style={[s.tarjeta, mia && { borderColor: color.accionPrimaria, borderWidth: 2 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: espacio[12] }}>
        <Avatar nombre={nombre(deuda.de === uid ? deuda.para : deuda.de)} />
        <View style={{ flex: 1 }}>
          <Texto variante="pequeno" color={color.textoSecundario}>{titulo}</Texto>
          <Texto variante="montoMediano" color={col}>{fm(deuda.monto, deuda.moneda)}</Texto>
          <Texto variante="leyenda" color={color.textoSecundario}>{t('viaje.cobraEn', { nombre: nombre(deuda.para), moneda: etiquetaMoneda(deuda.moneda, i18n.language) })}</Texto>
        </View>
      </View>
      <Pressable onPress={() => setAbierta(!abierta)} accessibilityRole="button" accessibilityState={{ expanded: abierta }}
        style={({ focused }) => [{ flexDirection: 'row', alignItems: 'center', gap: espacio[4], minHeight: 44 }, focused && s.foco]}>
        <Texto variante="etiqueta" color={color.textoEnlace}>{t(abierta ? 'viaje.ocultarDetalle' : 'viaje.verDetalle')}</Texto>
        <Icono nombre={abierta ? 'chevron-up' : 'chevron-down'} tam={16} color={color.accionPrimaria} />
      </Pressable>
      {abierta && (
        <View style={{ gap: espacio[12] }}>
          {detalle.map(({ gasto, original, moneda, convertido, tasa }) => (
            <View key={gasto.id} style={{ flexDirection: 'row', gap: espacio[8] }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Texto variante="baseEnfasis" numberOfLines={1}>{gasto.descripcion}</Texto>
                <Texto variante="leyenda" color={color.textoSecundario}>
                  {formatearFecha(gasto.fecha, i18n.language)} · {fm(Math.abs(original), moneda)}
                  {moneda !== deuda.moneda && tasa ? ` · ${t('viaje.tasa', { de: simboloMoneda(moneda, i18n.language), valor: fmtTasa(tasa, i18n.language), a: simboloMoneda(deuda.moneda, i18n.language) })}` : ''}
                </Texto>
                {moneda !== deuda.moneda && !!tasa && !!gasto.cambio?.fecha && (
                  <Texto variante="leyenda" color={color.textoSecundario}>
                    {t('viaje.tasaFecha', { fecha: formatearFecha(gasto.cambio.fecha, i18n.language, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) })}
                  </Texto>
                )}
              </View>
              {/* + suma a la deuda (pagó quien cobra); − la baja (pagó quien debe). Con signo, no solo con color. */}
              <Texto variante="baseEnfasis" color={convertido > 0 ? color.textoPrincipal : color.textoSecundario}>
                {convertido > 0 ? '+' : '−'}{fm(Math.abs(convertido), deuda.moneda)}
              </Texto>
            </View>
          ))}
          <Texto variante="leyenda" color={color.textoSecundario}>{t(deuda.de === uid ? 'viaje.detalleNotaTu' : deuda.para === uid ? 'viaje.detalleNotaATi' : 'viaje.detalleNota', { de: nombre(deuda.de), para: nombre(deuda.para) })}</Texto>
        </View>
      )}
    </View>
  );
}

export default function Unificar() {
  const { id } = useLocalSearchParams();
  const { t } = useTranslation();
  const { usuario } = useSesion();
  const aviso = useAviso();
  const [confirmando, setConfirmando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const { datos, cargando, error, recargar } = useConsulta(() => cargar(id), [id]);
  const barra = <BarraSuperior titulo={t('viaje.unificarTitulo')} onVolver={() => volver(`/grupo/${id}`)} />;
  if (cargando || error) return <Pantalla barra={barra}>{cargando ? <Cargando /> : <EstadoError error={error} onReintentar={recargar} />}</Pantalla>;

  const { grupo, gastos, unificaciones } = datos;
  const uid = usuario.id;
  const nombre = (x) => (x === uid ? t('comun.tu') : nombreMiembro(grupo, x, t));
  const pendientes = gastosPorUnificar(gastos, unificaciones);
  // Mismo cálculo que hace el backend al confirmar (src/logica/cambio.js): lo que se ve es lo que queda.
  const deudas = calcularUnificacion(todosLosMiembros(grupo), pendientes, grupo.moneda) // incluye a quien salió (flujo K)
    .sort((a, b) => Number(b.de === uid || b.para === uid) - Number(a.de === uid || a.para === uid));

  const unificar = async () => {
    setOcupado(true);
    try {
      await api.unificarSaldos(id);
      setConfirmando(false);
      aviso(t('viaje.ok'));
      volver(`/grupo/${id}`);
    } catch (e) {
      aviso(e.codigo === CODIGOS_ERROR.NADA_POR_UNIFICAR ? t('viaje.nadaPorUnificar') : t('comun.errorGenerico'), { tipo: 'error' });
    } finally { setOcupado(false); }
  };

  return (
    <View style={{ flex: 1 }}>
      <Pantalla barra={barra}
        pie={pendientes.length > 0 && <Boton texto={t('viaje.unificar')} icono="git-merge-outline" onPress={() => setConfirmando(true)} anchoCompleto />}>
        <Texto color={color.textoSecundario}>{t('viaje.unificarTexto')}</Texto>
        {pendientes.length === 0 ? (
          <Ayuda texto={t('viaje.nadaPorUnificar')} />
        ) : (
          <Seccion titulo={t('viaje.asiQueda', { count: pendientes.length })}>
            {deudas.length === 0 && <Texto>{t('viaje.nadie')}</Texto>}
            {deudas.map((d) => <TarjetaDeuda key={`${d.de}-${d.para}`} deuda={d} gastos={pendientes} monedaGrupo={grupo.moneda} nombre={nombre} uid={uid} />)}
          </Seccion>
        )}
        <Ayuda texto={t('viaje.simulado')} />
      </Pantalla>

      <Modal visible={confirmando} transparent animationType="fade" onRequestClose={() => setConfirmando(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(12,27,57,0.5)', justifyContent: 'center', padding: espacio[24] }}>
          <View style={[s.tarjeta, { maxWidth: 420, alignSelf: 'center', width: '100%', padding: espacio[24] }]}>
            <Texto variante="h3">{t('viaje.confirmarTitulo')}</Texto>
            <Texto variante="pequeno" color={color.textoSecundario}>{t('viaje.confirmarTexto')}</Texto>
            <Boton texto={t('viaje.confirmar')} anchoCompleto cargando={ocupado} onPress={unificar} />
            <Boton texto={t('comun.cancelar')} estilo="fantasma" anchoCompleto onPress={() => setConfirmando(false)} />
          </View>
        </View>
      </Modal>
    </View>
  );
}
