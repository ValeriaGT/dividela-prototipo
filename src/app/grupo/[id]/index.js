// Flujo D · Ver el balance del grupo, saldar y confirmar. También lleva al resumen del mes (flujo C) y a recordar (flujo E).
import { useState } from 'react';
import { View, Modal } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  Pantalla, BarraSuperior, BotonIcono, Texto, Boton, Seccion, TarjetaBalance, TarjetaBalanceMonedas, FilaGasto, FilaSaldo, TarjetaPago,
  EstadoVacio, EstadoError, Cargando, VideoRecompensado, TarjetaPresupuesto, HojaInferior, HojaExportar, CampoMonto, useAviso, s,
} from '../../../componentes';
import { api } from '../../../servicios';
import { useMonto } from '../../../estado/moneda';
import { useConsulta, useSesion } from '../../../estado/sesion';
import { saldosNetos, deudasSimplificadas } from '../../../logica/balances';
import { nombreMes, formatearMonto, etiquetaMoneda, leerMonto, montoATexto } from '../../../logica/formato';
import { esMultimoneda, gastosPorUnificar, balancePorMoneda, totalAproximado, deudasUnificadasRestantes } from '../../../logica/cambio';
import { progresoPresupuesto } from '../../../logica/presupuesto';
import { nombreMiembro, todosLosMiembros } from '../../../logica/miembros';
import { color, espacio } from '../../../tema';

const GASTOS_VISIBLES = 5; // [SUPUESTO] cuántos gastos recientes se ven en el grupo antes de «Ver todos»

async function cargarGrupo(id) {
  const [grupo, gastos, pagos, unificaciones, cambioHoy] = await Promise.all([
    api.obtenerGrupo(id), api.listarGastos(id), api.listarPagos(id), api.listarUnificaciones(id), api.obtenerCambioHoy(),
  ]);
  return { grupo, gastos, pagos, unificaciones, cambioHoy };
}

export default function Grupo() {
  const { id } = useLocalSearchParams();
  const { t, i18n } = useTranslation();
  const { fm } = useMonto();
  const { usuario } = useSesion();
  const aviso = useAviso();
  const [ocupado, setOcupado] = useState(null);
  const [mePago, setMePago] = useState(null); // { de, monto } para el diálogo «Me pagaron»
  const [mePagoTxt, setMePagoTxt] = useState(''); // se puede marcar un pago parcial, nunca más de lo que te debe
  const [opciones, setOpciones] = useState(false); // flujo K: «Más opciones» → Enviar gastos y saldos / Salir del grupo
  const [exportar, setExportar] = useState(false);
  const { datos, cargando, lento, error, recargar } = useConsulta(() => cargarGrupo(id), [id]);

  const volver = () => (router.canGoBack() ? router.back() : router.replace('/grupos'));
  const barra = (
    <BarraSuperior titulo={datos?.grupo.nombre ?? ''} onVolver={volver}
      derecha={(
        <View style={{ flexDirection: 'row' }}>
          <BotonIcono icono="person-add-outline" etiqueta={t('grupo.invitar')} onPress={() => router.push(`/grupo/${id}/invitar`)} />
          {/* Salir del grupo va dentro de «Más opciones»: es una acción rara y no debe quedar a un toque por error. */}
          <BotonIcono icono="ellipsis-vertical" etiqueta={t('grupo.opciones')} onPress={() => setOpciones(true)} />
        </View>
      )} />
  );
  if (cargando || error) {
    return (
      <Pantalla barra={barra}>
        {cargando ? <Cargando lento={lento} /> : <EstadoError error={error} onReintentar={recargar} />}
      </Pantalla>
    );
  }

  const { grupo, gastos, pagos, unificaciones, cambioHoy } = datos;
  const uid = usuario.id;
  const nombre = (x) => (x === uid ? t('comun.tu') : nombreMiembro(grupo, x, t));
  // Flujo G: si el grupo tiene gastos en varias monedas, los saldos se unifican al final (cada quien cobra en su moneda).
  const multi = esMultimoneda(grupo, gastos, unificaciones);
  const porUnificar = multi ? gastosPorUnificar(gastos, unificaciones) : [];
  const miMoneda = usuario.moneda ?? grupo.moneda;
  const miPorMoneda = balancePorMoneda(porUnificar, uid, grupo.moneda);
  const neto = saldosNetos(grupo.miembros, gastos, pagos);
  const deudas = multi ? deudasUnificadasRestantes(unificaciones, pagos) : deudasSimplificadas(neto);
  const pendientes = pagos.filter((p) => p.estado === 'por_confirmar');
  const pendienteEntre = (de, para) => pendientes.filter((p) => p.de === de && p.para === para).reduce((a, p) => a + p.monto, 0);
  const porConfirmarMio = pendientes.filter((p) => p.de === uid || p.para === uid).reduce((a, p) => a + p.monto, 0);
  const misDeudas = deudas.filter((d) => d.de === uid || d.para === uid);
  const pagosMios = pagos.filter((p) => (p.de === uid || p.para === uid) && (p.estado === 'por_confirmar' || (p.estado === 'rechazado' && p.de === uid)));
  const historialPagos = pagos.filter((p) => p.estado === 'confirmado').slice(0, 5);

  const accion = async (clave, fn, ok) => {
    setOcupado(clave);
    try { await fn(); if (ok) aviso(ok); } catch { aviso(t('comun.errorGenerico'), { tipo: 'error' }); } finally { setOcupado(null); }
  };

  return (
    <View style={{ flex: 1 }}>
      {/* «Agregar gasto» fijo abajo: barra blanca con el botón azul de lado a lado (no flota sobre la lista). */}
      <Pantalla barra={barra} pie={<Boton texto={t('nav.agregarGasto')} icono="add" anchoCompleto onPress={() => router.push(`/grupo/${id}/gasto`)} />}>
        {!multi && (
          <TarjetaBalance neto={neto[uid] ?? 0} porConfirmar={porConfirmarMio}
            accion={gastos.length > 0 && <Boton texto={t('balance.verHistorial')} estilo="contorno" icono="list-outline" anchoCompleto onPress={() => router.push(`/grupo/${id}/gastos`)} />} />
        )}
        {multi && porUnificar.length > 0 && (
          <TarjetaBalanceMonedas titulo={unificaciones.length ? t('viaje.porUnificarNuevos', { count: porUnificar.length }) : t('viaje.porUnificar')}
            porMoneda={miPorMoneda} monedaPersona={miMoneda} aprox={totalAproximado(miPorMoneda, miMoneda, cambioHoy)}
            texto={t('viaje.porUnificarTexto', { moneda: etiquetaMoneda(miMoneda, i18n.language) })}
            accion={<Boton texto={t('viaje.unificar')} icono="git-merge-outline" anchoCompleto onPress={() => router.push(`/grupo/${id}/unificar`)} />} />
        )}

        {/* Flujo H: presupuesto opcional, justo después de «Tu balance». Sin presupuesto, solo una invitación discreta; no cambia los saldos. */}
        {gastos.length > 0 && (
          <TarjetaPresupuesto moneda={grupo.moneda} progreso={grupo.presupuesto ? progresoPresupuesto(grupo.presupuesto, gastos, grupo.moneda) : null}
            onPress={() => router.push(`/grupo/${id}/presupuesto`)} onDefinir={() => router.push(`/grupo/${id}/presupuesto-editar`)} />
        )}

        {pagosMios.length > 0 && (
          <Seccion titulo={t('grupo.pagos')}>
            {pagosMios.map((p) => (
              <TarjetaPago key={p.id} pago={p} usuarioId={uid} nombre={nombre} ocupado={ocupado === p.id}
                acciones={{
                  confirmar: () => accion(p.id, () => api.confirmarPago(p.id), t('pago.confirmadoOk')),
                  rechazar: () => accion(p.id, () => api.rechazarPago(p.id), t('pago.rechazadoOk')),
                  recordar: () => accion(p.id, () => api.recordarConfirmacion(p.id), t('pago.recordatorioOk', { nombre: nombre(p.para) })),
                  marcarDeNuevo: () => router.push({ pathname: `/grupo/${id}/saldar`, params: { para: p.para, monto: String(p.monto), ...(p.moneda ? { moneda: p.moneda } : {}) } }),
                }} />
            ))}
          </Seccion>
        )}

        {/* «Saldos» solo aparece si hay algo que mostrar debajo (pedido de Valeria): si todo está «por confirmar», ya se ve en Pagos. */}
        {(() => {
          const vacio = deudas.length === 0 && gastos.length > 0 && !(multi && porUnificar.length > 0);
          const alDia = deudas.length > 0 && misDeudas.length === 0;
          const filas = misDeudas.map((d) => {
            const debes = d.de === uid;
            const otro = debes ? d.para : d.de;
            const restante = multi ? Math.max(0, d.monto - d.porConfirmar)
              : Math.max(0, d.monto - (debes ? pendienteEntre(uid, otro) : pendienteEntre(otro, uid)));
            if (restante === 0) return null; // ya está todo «por confirmar»: se ve en Pagos
            const params = { para: otro, monto: String(restante), ...(multi ? { moneda: d.moneda } : {}) };
            return (
              <FilaSaldo key={`${d.de}-${d.para}-${d.moneda ?? ''}`} nombre={nombre(otro)} monto={restante} moneda={d.moneda} debes={debes}
                nota={multi ? t('viaje.unificadoNota', { moneda: etiquetaMoneda(d.moneda, i18n.language) }) : undefined}
                textoAccion={debes ? t('grupo.saldar') : t('grupo.recordar')}
                onAccion={() => router.push({ pathname: `/grupo/${id}/${debes ? 'saldar' : 'recordar'}`, params })}
                textoSecundaria={debes ? undefined : t('grupo.mePago')}
                onSecundaria={debes ? undefined : () => { setMePagoTxt(montoATexto(restante, i18n.language)); setMePago({ de: otro, monto: restante, moneda: d.moneda }); }} />
            );
          }).filter(Boolean);
          if (!vacio && !alDia && filas.length === 0) return null;
          return (
            <Seccion titulo={multi ? t('viaje.unificados') : t('grupo.saldos')}>
              {vacio && (
                <View style={s.tarjeta}><EstadoVacio ilustracion="todoSaldado" titulo={t('resumen.todoSaldado')} texto={t('resumen.todoSaldadoTexto', { grupo: grupo.nombre })} /></View>
              )}
              {alDia && <Texto variante="pequeno" color={color.textoSecundario}>{t('balance.alDia')}</Texto>}
              {filas}
            </Seccion>
          );
        })()}

        {/* Solo los últimos gastos; si hay más, «Ver historial» (el mismo botón de la tarjeta de balance) abre la lista completa con filtros. */}
        <Seccion titulo={t('grupo.gastos')}>
          {gastos.length === 0 && grupo.miembros.length < 2 ? (
            // Solo estás tú: primero hay que invitar a alguien; dividir un gasto entre 1 no tiene sentido.
            <EstadoVacio ilustracion="grupoSinGastos" titulo={t('grupo.soloTitulo')} texto={t('grupo.soloTexto')}
              accion={<Boton texto={t('grupo.invitar')} icono="person-add-outline" onPress={() => router.push(`/grupo/${id}/invitar`)} />} />
          ) : gastos.length === 0 ? (
            <EstadoVacio ilustracion="grupoSinGastos" titulo={t('grupo.vacioTitulo')} texto={t('grupo.vacioTexto')}
              accion={<Boton texto={t('grupo.vacioBoton')} onPress={() => router.push(`/grupo/${id}/gasto`)} />} />
          ) : (
            <>
              <View style={{ borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: color.bordeSutil, gap: 1, backgroundColor: color.bordeSutil }}>
                {gastos.slice(0, GASTOS_VISIBLES).map((g) => <FilaGasto key={g.id} gasto={g} miembros={todosLosMiembros(grupo)} usuarioId={uid}
                  onPress={() => router.push({ pathname: `/grupo/${id}/detalle`, params: { gasto: g.id } })} />)}
              </View>
              {gastos.length > GASTOS_VISIBLES && (
                <Boton texto={t('balance.verHistorial')} estilo="contorno" icono="list-outline" anchoCompleto
                  onPress={() => router.push(`/grupo/${id}/gastos`)} />
              )}
            </>
          )}
        </Seccion>

        {historialPagos.length > 0 && (
          <Seccion titulo={t('pago.confirmado')}>
            {historialPagos.map((p) => <TarjetaPago key={p.id} pago={p} usuarioId={uid} nombre={nombre} />)}
          </Seccion>
        )}

        {/* Resumen del mes al final: después de saldos, gastos y pagos; el resumen es opcional. */}
        {gastos.length > 0 && <VideoRecompensado titulo={t('grupo.resumen')} subtitulo={nombreMes(new Date().toISOString(), i18n.language)}
          premium={!!usuario?.premium}
          onCompletado={() => router.push(`/grupo/${id}/resumen`)}
          onPremium={() => router.push({ pathname: '/premium', params: { siguiente: `/grupo/${id}/resumen` } })} />}
      </Pantalla>


      <HojaInferior visible={opciones} onCerrar={() => setOpciones(false)} titulo={t('grupo.opciones')} rol="menu">
        {/* Flujo P: categorías propias del grupo. */}
        <Boton texto={t('categoriasPropias.titulo')} estilo="contorno" icono="pricetags-outline" anchoCompleto
          onPress={() => { setOpciones(false); router.push(`/grupo/${id}/categorias`); }} />
        <Boton texto={t('grupo.exportar')} estilo="contorno" icono="document-text-outline" anchoCompleto
          onPress={() => { setOpciones(false); setExportar(true); }} />
        <Boton texto={t('grupo.salir')} estilo="peligro" icono="exit-outline" anchoCompleto
          onPress={() => { setOpciones(false); router.push(`/grupo/${id}/salir`); }} />
      </HojaInferior>

      <HojaExportar visible={exportar} onCerrar={() => setExportar(false)} grupoIds={[id]} />

      <Modal visible={!!mePago} transparent animationType="fade" onRequestClose={() => setMePago(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(12,27,57,0.5)', justifyContent: 'center', padding: espacio[24] }}>
          {mePago && (() => {
            const fmt = (v) => (mePago.moneda ? formatearMonto(v, i18n.language, mePago.moneda) : fm(v));
            const valor = leerMonto(mePagoTxt);
            const error = valor <= 0 ? t('gasto.montoError') : valor > mePago.monto ? t('pago.mePagaronMayor', { nombre: nombre(mePago.de), monto: fmt(mePago.monto) }) : null;
            return (
              <View style={[s.tarjeta, { maxWidth: 420, alignSelf: 'center', width: '100%', padding: espacio[24] }]}>
                <Texto variante="h3">{t('pago.mePagaronTitulo', { nombre: nombre(mePago.de) })}</Texto>
                <Texto variante="pequeno" color={color.textoSecundario}>{t('pago.mePagaronDebe', { nombre: nombre(mePago.de), monto: fmt(mePago.monto) })}</Texto>
                <CampoMonto etiqueta={t('pago.mePagaronMonto')} valor={mePagoTxt} onCambio={setMePagoTxt} moneda={mePago.moneda} error={error} />
                <Texto variante="pequeno" color={color.textoSecundario}>{t('pago.mePagaronTexto')}</Texto>
                <Boton texto={t('pago.siConfirmar')} anchoCompleto deshabilitado={!!error} cargando={ocupado === 'mp'} onPress={() => !error && accion('mp', async () => {
                  await api.marcarMePagaron({ grupoId: id, de: mePago.de, monto: valor, moneda: mePago.moneda }); setMePago(null);
                }, t('pago.mePagaronOk'))} />
                <Boton texto={t('comun.cancelar')} estilo="fantasma" anchoCompleto onPress={() => setMePago(null)} />
              </View>
            );
          })()}
        </View>
      </Modal>
    </View>
  );
}
