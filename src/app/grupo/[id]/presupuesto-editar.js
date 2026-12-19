// Flujo H · Definir o editar el presupuesto del mes del grupo.
// Solo pide el total; los límites por categoría son opcionales y se ponen solo a las que se quiera.
// No se pide al crear el grupo ni en la configuración inicial (hallazgo de la auditoría).
import { useState } from 'react';
import { View, TextInput, Pressable, Platform, Modal } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  Pantalla, BarraSuperior, Texto, Boton, CampoMonto, Casilla, Seccion, Cargando, Icono, BarraPresupuesto, ControlSegmentado, useAviso, s, iconoCategoria, nombreCategoria, categoriasDeGrupo,
} from '../../../componentes';
import { api } from '../../../servicios';
import { useConsulta } from '../../../estado/sesion';
import { volver } from '../../../logica/navegacion';
import { leerMonto, formatearMonto, simboloMoneda, montoATexto } from '../../../logica/formato';
import { color, espacio, radio, estiloTexto } from '../../../tema';


/**
 * Suma de los límites por categoría, arriba de la lista de categorías y en vivo (pedido de Valeria): cuánto suman, contra el total,
 * con barra y lo que queda sin asignar. Si se pasa del total, todo va en rojo y no deja guardar.
 */
function ResumenSuma({ suma, total, moneda, idioma, t }) {
  const f = (m) => formatearMonto(m, idioma, moneda);
  const pasa = total > 0 && suma > total;
  const justa = total > 0 && suma === total;
  const tinta = pasa ? color.estadoError : color.textoPrincipal;
  const linea = total <= 0 ? t('presupuesto.sumaSinTotal')
    : pasa ? t('presupuesto.sumaPasa', { monto: f(suma - total) })
      : justa ? t('presupuesto.sumaJusta') : t('presupuesto.sumaLibre', { monto: f(total - suma) });
  return (
    <View accessible accessibilityLiveRegion="polite"
      accessibilityLabel={`${t('presupuesto.sumaAyudaLector', { suma: f(suma), total: f(total) })}. ${linea}`}
      style={[s.tarjeta, { gap: espacio[4], paddingVertical: espacio[12], backgroundColor: pasa ? color.estadoErrorFondo : color.fondoMarca, borderColor: pasa ? color.estadoError : color.fondoMarca }]}>
      <Texto variante="etiqueta" color={pasa ? color.estadoError : color.textoSecundario}>{t('presupuesto.sumaTitulo')}</Texto>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: espacio[4] }}>
        <Texto variante="h3" color={tinta}>{f(suma)}</Texto>
        {total > 0 && <Texto variante="pequeno" color={color.textoSecundario}>{t('presupuesto.sumaDeTotal', { total: f(total) })}</Texto>}
      </View>
      {total > 0 && <BarraPresupuesto gastado={suma} limite={total} estado={pasa ? 'pasado' : 'bien'} />}
      <View style={{ flexDirection: 'row', gap: espacio[4], alignItems: 'flex-start' }}>
        {pasa && <Icono nombre="warning" tam={16} color={color.estadoError} />}
        <Texto variante="pequeno" color={pasa ? color.estadoError : color.textoSecundario} style={{ flex: 1 }}>{linea}</Texto>
      </View>
    </View>
  );
}

export default function EditarPresupuesto() {
  const { id } = useLocalSearchParams();
  const { t, i18n } = useTranslation();
  const idioma = i18n.language;
  const aTexto = (m) => montoATexto(m, idioma); // decimal del idioma: «1500,5» en español
  const aviso = useAviso();
  const { datos: grupo } = useConsulta(() => api.obtenerGrupo(id), [id]);
  const [form, setForm] = useState(null); // se llena cuando llega el grupo
  const [intento, setIntento] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [confirmarQuitar, setConfirmarQuitar] = useState(false);
  const salir = () => volver(`/grupo/${id}`);
  const barra = <BarraSuperior titulo={grupo?.presupuesto ? t('presupuesto.editar') : t('presupuesto.definir')} onVolver={salir} />;
  if (!grupo) return <Pantalla barra={barra}><Cargando /></Pantalla>;

  const p = grupo.presupuesto;
  const f = form ?? {
    // Dos maneras de armarlo (pedido de Valeria): 'total' = se pone el total y se reparte; 'suma' = el total sale de sumar las categorías.
    modo: p?.modo ?? 'total',
    total: aTexto(p?.total),
    porCat: Object.keys(p?.porCategoria ?? {}).length > 0,
    valores: Object.fromEntries(Object.entries(p?.porCategoria ?? {}).map(([k, v]) => [k, aTexto(v)])),
    ultimo: null, // la última casilla que se tocó: es la que se pone en rojo si la suma se pasa del total
  };
  const cambiar = (c) => setForm({ ...f, ...c });
  const moneda = grupo.moneda;
  const fmt = (m) => formatearMonto(m, idioma, moneda);
  const porSuma = f.modo === 'suma';
  const conCategorias = porSuma || f.porCat;
  const limites = conCategorias ? Object.fromEntries(Object.entries(f.valores).map(([k, v]) => [k, leerMonto(v)]).filter(([, v]) => v > 0)) : {};
  const sumaCat = Object.values(limites).reduce((a, b) => a + b, 0);
  const total = porSuma ? sumaCat : leerMonto(f.total);
  const errTotal = intento && total <= 0 ? t(porSuma ? 'presupuesto.sumaVaciaError' : 'presupuesto.totalError') : null;
  const sePasa = !porSuma && f.porCat && total > 0 && sumaCat > total;
  const rojo = sePasa ? (f.ultimo ?? 'total') : null; // casilla en rojo: la que se estaba escribiendo
  const categorias = categoriasDeGrupo(grupo);

  const cambiarModo = (modo) => {
    if (modo === f.modo) return;
    // Al pasar de «sumar» a «total», el total arranca con lo que ya sumaban las categorías.
    cambiar(modo === 'total'
      ? { modo, porCat: sumaCat > 0 || f.porCat, total: f.total || aTexto(sumaCat), ultimo: null }
      : { modo, ultimo: null });
  };

  const guardar = async () => {
    setIntento(true);
    if (total <= 0 || sePasa) return;
    setOcupado(true);
    try {
      await api.guardarPresupuesto(id, { total, porCategoria: limites, modo: f.modo });
      aviso(t('presupuesto.guardado'));
      router.replace(`/grupo/${id}/presupuesto`);
    } catch { aviso(t('comun.errorGenerico'), { tipo: 'error' }); } finally { setOcupado(false); }
  };
  const quitar = async () => {
    setOcupado(true);
    try { await api.quitarPresupuesto(id); setConfirmarQuitar(false); aviso(t('presupuesto.quitado')); router.replace(`/grupo/${id}`); }
    catch { aviso(t('comun.errorGenerico'), { tipo: 'error' }); } finally { setOcupado(false); }
  };

  const lista = (
    <View style={{ borderRadius: radio.l, overflow: 'hidden', borderWidth: 1, borderColor: color.bordeSutil, gap: 1, backgroundColor: color.bordeSutil }}>
      {categorias.map((c) => {
        const enRojo = rojo === c;
        return (
          <View key={c} style={{ flexDirection: 'row', alignItems: 'center', gap: espacio[12], minHeight: 56, paddingHorizontal: espacio[16], backgroundColor: enRojo ? color.estadoErrorFondo : color.fondoSuperficie }}>
            <Icono nombre={iconoCategoria(c)} tam={20} color={enRojo ? color.estadoError : color.textoSecundario} />
            <Texto style={{ flex: 1 }} color={enRojo ? color.estadoError : color.textoPrincipal}>{nombreCategoria(c, t)}</Texto>
            <Texto color={color.textoSecundario}>{simboloMoneda(moneda, idioma)}</Texto>
            <TextInput value={f.valores[c] ?? ''} onChangeText={(v) => cambiar({ valores: { ...f.valores, [c]: v }, ultimo: c })}
              keyboardType="decimal-pad" inputMode="decimal" placeholder={t('presupuesto.sinLimiteCorto')} placeholderTextColor={color.textoSecundario}
              accessibilityLabel={t('presupuesto.limiteDe', { categoria: nombreCategoria(c, t) })}
              accessibilityHint={enRojo ? t('presupuesto.sumaPasa', { monto: fmt(sumaCat - total) }) : undefined}
              style={[estiloTexto('baseEnfasis'), { width: 104, minHeight: 40, textAlign: 'right', paddingHorizontal: espacio[8], borderRadius: radio.s,
                borderWidth: enRojo ? 2 : 1, borderColor: enRojo ? color.estadoError : color.bordeControl, color: enRojo ? color.estadoError : color.textoPrincipal,
                backgroundColor: color.fondoSuperficie }, Platform.OS === 'web' && { outlineStyle: 'none' }]} />
          </View>
        );
      })}
    </View>
  );

  return (
    <View style={{ flex: 1 }}>
      <Pantalla barra={barra}
        pie={<>
          <Boton texto={t('presupuesto.guardar')} onPress={guardar} cargando={ocupado && !confirmarQuitar} anchoCompleto />
          {p && <Boton texto={t('presupuesto.quitar')} estilo="fantasma" onPress={() => setConfirmarQuitar(true)} anchoCompleto />}
        </>}>
        {/* Tab de dos opciones (pedido de Valeria). Debajo, qué hace la opción elegida. */}
        <View style={{ gap: espacio[8] }}>
          <ControlSegmentado conCheck={false} etiqueta={t('presupuesto.modoTitulo')} valor={f.modo} onCambio={cambiarModo} opciones={[
            { valor: 'total', etiqueta: t('presupuesto.modoTotal') },
            { valor: 'suma', etiqueta: t('presupuesto.modoSuma') },
          ]} />
          <Texto variante="pequeno" color={color.textoSecundario}>{t(porSuma ? 'presupuesto.modoSumaAyuda' : 'presupuesto.modoTotalAyuda')}</Texto>
        </View>

        {porSuma ? (
          <>
            {/* El total no se escribe: se va sumando con cada límite. */}
            <View accessible accessibilityLiveRegion="polite" accessibilityLabel={`${t('presupuesto.totalEtiqueta')}: ${fmt(sumaCat)}. ${t('presupuesto.totalCalculado')}`}
              style={[s.tarjeta, { gap: espacio[4], backgroundColor: errTotal ? color.estadoErrorFondo : color.fondoMarca, borderColor: errTotal ? color.estadoError : color.fondoMarca }]}>
              <Texto variante="etiqueta" color={color.textoSecundario}>{t('presupuesto.totalEtiqueta')}</Texto>
              <Texto variante="montoGrande">{fmt(sumaCat)}</Texto>
              <Texto variante="pequeno" color={errTotal ? color.estadoError : color.textoSecundario}>{errTotal ?? t('presupuesto.totalCalculado')}</Texto>
            </View>
            <Seccion titulo={t('presupuesto.limitesTitulo')}>
              <Texto variante="pequeno" color={color.textoSecundario}>{t('presupuesto.modoSumaLista')}</Texto>
              {lista}
            </Seccion>
          </>
        ) : (
          <>
            <CampoMonto etiqueta={t('presupuesto.totalEtiqueta')} valor={f.total} onCambio={(v) => cambiar({ total: v, ultimo: 'total' })} moneda={moneda}
              ayuda={t('presupuesto.totalAyuda')} error={errTotal ?? (rojo === 'total' ? t('presupuesto.sumaPasa', { monto: fmt(sumaCat - total) }) : null)} />

            <Pressable onPress={() => cambiar({ porCat: !f.porCat })} accessibilityRole="checkbox" accessibilityState={{ checked: f.porCat }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: espacio[4] }}>
              <Casilla marcada={f.porCat} onCambio={(v) => cambiar({ porCat: v })} etiqueta={t('presupuesto.porCategoria')} />
              <View style={{ flex: 1 }}>
                <Texto>{t('presupuesto.porCategoria')}</Texto>
                <Texto variante="leyenda" color={color.textoSecundario}>{t('presupuesto.porCategoriaAyuda')}</Texto>
              </View>
            </Pressable>

            {f.porCat && (
              <Seccion titulo={t('presupuesto.limitesTitulo')}>
                {/* La suma va arriba de la lista (no en el pie de botones): lo que queda se va acomodando con cada límite. */}
                <ResumenSuma suma={sumaCat} total={total} moneda={moneda} idioma={idioma} t={t} />
                {lista}
              </Seccion>
            )}
          </>
        )}

        <View style={[s.tarjeta, { flexDirection: 'row', gap: espacio[8], backgroundColor: color.fondoSutil, borderWidth: 0 }]}>
          <Icono nombre="information-circle-outline" tam={20} color={color.textoSecundario} />
          <Texto variante="pequeno" color={color.textoSecundario} style={{ flex: 1 }}>{t('presupuesto.reglas')}</Texto>
        </View>
      </Pantalla>

      <Modal visible={confirmarQuitar} transparent animationType="fade" onRequestClose={() => setConfirmarQuitar(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(12,27,57,0.5)', justifyContent: 'center', padding: espacio[24] }}>
          <View style={[s.tarjeta, { maxWidth: 420, alignSelf: 'center', width: '100%', padding: espacio[24] }]}>
            <Texto variante="h3">{t('presupuesto.quitarTitulo')}</Texto>
            <Texto variante="pequeno" color={color.textoSecundario}>{t('presupuesto.quitarTexto')}</Texto>
            <Boton texto={t('presupuesto.quitarSi')} estilo="peligro" onPress={quitar} cargando={ocupado} anchoCompleto />
            <Boton texto={t('comun.cancelar')} estilo="fantasma" onPress={() => setConfirmarQuitar(false)} anchoCompleto />
          </View>
        </View>
      </Modal>
    </View>
  );
}
