// Flujo D · Ver el balance del grupo, saldar y confirmar. También lleva al resumen del mes (flujo C) y a recordar (flujo E).
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Platform, View, Modal } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  Pantalla, BarraSuperior, BotonIcono, Texto, Boton, Seccion, TarjetaBalance, TarjetaBalanceMonedas, MontosPorConfirmar, FilaGasto, FilaSaldo, TarjetaPago,
  EstadoVacio, EstadoError, Cargando, VideoRecompensado, Ayuda, TarjetaPresupuesto, HojaInferior, HojaExportar, CampoMonto, useAviso, s,
} from '../../../componentes';
import { api, CODIGOS_ERROR } from '../../../servicios';
import { useMonto } from '../../../estado/moneda';
import { useConsulta, useSesion } from '../../../estado/sesion';
import { montosDeDeudasPorMoneda, saldoDeDeudas, pagosPorConfirmarPorMoneda } from '../../../logica/balances';
import { nombreMes, formatearFecha, formatearMonto, etiquetaMoneda, leerMonto, montoATexto } from '../../../logica/formato';
import { deudasDelGrupo, gastosPorUnificar, balancePorMoneda, totalAproximado } from '../../../logica/cambio';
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
  const { id, desdeInvitacion } = useLocalSearchParams();
  const { t, i18n } = useTranslation();
  const { fm } = useMonto();
  const { usuario } = useSesion();
  const aviso = useAviso();
  const [ocupado, setOcupado] = useState(null);
  const procesandoPago = useRef(false);
  const [respuestaPago, setRespuestaPago] = useState(null);
  const respuestaRef = useRef(null);
  useEffect(() => {
    if (!respuestaPago) return;
    const frame = requestAnimationFrame(() => {
      if (Platform.OS === 'web') respuestaRef.current?.focus();
      else if (respuestaRef.current) AccessibilityInfo.sendAccessibilityEvent(respuestaRef.current, 'focus');
    });
    return () => cancelAnimationFrame(frame);
  }, [respuestaPago]);
  const [mePago, setMePago] = useState(null); // { de, moneda } para el diálogo «Me pagaron»
  const [mePagoTxt, setMePagoTxt] = useState(''); // se puede marcar un pago parcial, nunca más de lo que te debe
  const [errorMePago, setErrorMePago] = useState(null);
  const [opciones, setOpciones] = useState(false); // flujo K: «Más opciones» → Enviar gastos y saldos / Salir del grupo
  const [exportar, setExportar] = useState(false);
  const { datos, cargando, lento, error, recargar } = useConsulta(() => cargarGrupo(id), [id]);
  const enFoco = useIsFocused();
  const contenido = useRef(null);
  const unificacionesVistas = useRef(new Map());
  const cantidadUnificaciones = datos?.unificaciones.length;
  useEffect(() => {
    if (!enFoco || cantidadUnificaciones === undefined) return;
    const anterior = unificacionesVistas.current.get(id);
    unificacionesVistas.current.set(id, cantidadUnificaciones);
    if (anterior !== undefined && cantidadUnificaciones > anterior) {
      contenido.current?.scrollTo({ y: 0, animated: false });
    }
  }, [enFoco, cantidadUnificaciones, id]);

  const volver = () => {
    if (desdeInvitacion === '1') router.dismissTo('/grupos');
    else if (router.canGoBack()) router.back();
    else router.replace('/grupos');
  };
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
  const { multi, deudas, disponibles } = deudasDelGrupo(grupo, gastos, pagos, unificaciones);
  const porUnificar = multi ? gastosPorUnificar(gastos, unificaciones) : [];
  const miMoneda = usuario.moneda ?? grupo.moneda;
  const miPorMoneda = balancePorMoneda(porUnificar, uid, grupo.moneda);
  const porConfirmarMio = pagosPorConfirmarPorMoneda(pagos, uid, grupo.moneda);
  const misDeudas = disponibles.filter((d) => d.de === uid || d.para === uid);
  const pagosMios = pagos.filter((p) => (p.de === uid || p.para === uid) && (p.estado === 'por_confirmar' || (p.estado === 'rechazado' && p.de === uid)));
  const historialPagos = pagos.filter((p) => p.estado === 'confirmado').slice(0, 5);

  const accion = async (clave, fn, ok, pago) => {
    if (procesandoPago.current) return;
    procesandoPago.current = true;
    setOcupado(clave);
    try {
      await fn();
      if (pago) {
        setRespuestaPago({ texto: t('pago.accionConContexto', { accion: ok,
          monto: formatearMonto(pago.monto, i18n.language, pago.moneda ?? grupo.moneda), nombre: nombre(pago.de) }) });
      } else if (ok) aviso(ok);
    } catch (e) {
      if (e.codigo === CODIGOS_ERROR.PAGO_EXCEDE_SALDO) {
        if (clave === 'mp') setErrorMePago('saldar.saldoCambio');
        else aviso(t('saldar.saldoCambio'), { tipo: 'error' });
        recargar();
      } else if (e.codigo === CODIGOS_ERROR.PAGO_YA_RESUELTO) {
        recargar();
        aviso(t('pago.yaResuelto'), { tipo: 'info' });
      } else if (clave === 'mp') setErrorMePago('guardado.noSeGuardo');
      else aviso(t('comun.errorGenerico'), { tipo: 'error' });
    } finally {
      procesandoPago.current = false;
      setOcupado(null);
    }
  };

  const faltaInvitar = grupo.miembros.length < 2;
  const invitar = () => router.push(`/grupo/${id}/invitar`);
  const agregar = () => router.push(`/grupo/${id}/gasto`);

  return (
    <View style={{ flex: 1 }}>
      <Pantalla barra={barra} scrollRef={contenido} pie={faltaInvitar
        ? <Boton texto={t('grupo.invitarPrimero')} icono="person-add-outline" anchoCompleto onPress={invitar} />
        : <Boton texto={t(gastos.length ? 'nav.agregarGasto' : 'grupo.vacioBoton')} icono="add" anchoCompleto onPress={agregar} />
      }>
        {!multi && gastos.length > 0 && (
          <TarjetaBalance neto={saldoDeDeudas(misDeudas, uid)} porConfirmar={porConfirmarMio} />
        )}
        {multi && unificaciones.length > 0 && (
          <TarjetaBalance montos={montosDeDeudasPorMoneda(misDeudas, uid, grupo.moneda)} porConfirmar={porConfirmarMio}
            subtitulo={porUnificar.length > 0 ? t('viaje.unificados') : undefined} />
        )}
        {multi && porUnificar.length > 0 && (
          <TarjetaBalanceMonedas titulo={unificaciones.length ? t('viaje.porUnificarNuevos', { count: porUnificar.length }) : undefined}
            porMoneda={miPorMoneda} monedaPersona={miMoneda} aprox={totalAproximado(miPorMoneda, miMoneda, cambioHoy)}
            texto={t('viaje.porUnificarTexto', { moneda: etiquetaMoneda(miMoneda, i18n.language) })}
            notaCambio={cambioHoy?.fecha ? t('viaje.refFecha', { fecha: formatearFecha(cambioHoy.fecha, i18n.language, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) }) : undefined}
            accion={<Boton texto={t('viaje.unificar')} icono="git-merge-outline" anchoCompleto onPress={() => router.push(`/grupo/${id}/unificar`)} />} />
        )}

        {(pagosMios.length > 0 || respuestaPago) && (
          <Seccion titulo={t('grupo.pagos')}>
            {respuestaPago && (
              <View ref={respuestaRef} accessible accessibilityLabel={respuestaPago.texto} tabIndex={-1}
                style={[s.tarjeta, { borderColor: color.bordeControl }]}>
                <Texto variante="baseEnfasis">{respuestaPago.texto}</Texto>
              </View>
            )}
            {multi && !unificaciones.length && <MontosPorConfirmar porMoneda={porConfirmarMio} />}
            {pagosMios.map((p) => (
              <TarjetaPago key={p.id} pago={p} usuarioId={uid} nombre={nombre} ocupado={ocupado === p.id}
                acciones={{
                  confirmar: () => accion(p.id, () => api.confirmarPago(p.id), t('pago.confirmadoOk'), p),
                  rechazar: () => accion(p.id, () => api.rechazarPago(p.id), t('pago.rechazadoOk'), p),
                  recordar: () => accion(p.id, () => api.recordarConfirmacion(p.id), t('pago.recordatorioOk', { nombre: nombre(p.para) })),
                  marcarDeNuevo: () => router.push({ pathname: `/grupo/${id}/saldar`, params: { para: p.para, monto: String(p.monto), ...(p.moneda ? { moneda: p.moneda } : {}) } }),
                }} />
            ))}
          </Seccion>
        )}

        {/* «Saldos» solo aparece si hay algo que mostrar debajo (pedido de Valeria): si todo está «por confirmar», ya se ve en Pagos. */}
        {(() => {
          const tengoPendientes = Object.keys(porConfirmarMio).length > 0;
          const vacio = !tengoPendientes && deudas.length === 0 && gastos.length > 0 && !(multi && porUnificar.length > 0);
          const alDia = !tengoPendientes && deudas.length > 0 && misDeudas.length === 0;
          const filas = misDeudas.map((d) => {
            const debes = d.de === uid;
            const otro = debes ? d.para : d.de;
            const restante = d.monto;
            const params = { para: otro, monto: String(restante), ...(multi ? { moneda: d.moneda } : {}) };
            return (
              <FilaSaldo key={`${d.de}-${d.para}-${d.moneda ?? ''}`} nombre={nombre(otro)} monto={restante} moneda={d.moneda} debes={debes}
                nota={multi ? t('viaje.unificadoNota', { moneda: etiquetaMoneda(d.moneda, i18n.language) }) : undefined}
                textoAccion={debes ? t('grupo.saldar') : t('grupo.recordar')}
                onAccion={() => router.push({ pathname: `/grupo/${id}/${debes ? 'saldar' : 'recordar'}`, params })}
                textoSecundaria={debes ? undefined : t('grupo.mePago')}
                onSecundaria={debes ? undefined : () => { setErrorMePago(null); setMePagoTxt(montoATexto(restante, i18n.language)); setMePago({ de: otro, moneda: d.moneda }); }} />
            );
          });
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

        {/* Flujo H: presupuesto opcional, después de los pagos y los saldos. Sin presupuesto, solo una invitación discreta; no cambia los saldos. */}
        {gastos.length > 0 && (
          <TarjetaPresupuesto moneda={grupo.moneda} progreso={grupo.presupuesto ? progresoPresupuesto(grupo.presupuesto, gastos, grupo.moneda) : null}
            onPress={() => router.push(`/grupo/${id}/presupuesto`)} onDefinir={() => router.push(`/grupo/${id}/presupuesto-editar`)} />
        )}

        {!gastos.length ? (
          <EstadoVacio ilustracion="grupoSinGastos" titulo={t(faltaInvitar ? 'grupo.soloTitulo' : 'grupo.vacioTitulo')}
            texto={t(faltaInvitar ? 'grupo.soloTexto' : 'grupo.vacioTexto')} />
        ) : (
          <Seccion titulo={t('grupo.gastos')}>
            <View style={{ borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: color.bordeSutil, gap: 1, backgroundColor: color.bordeSutil }}>
              {gastos.slice(0, GASTOS_VISIBLES).map((g) => <FilaGasto key={g.id} gasto={g} miembros={todosLosMiembros(grupo)} usuarioId={uid}
                onPress={() => router.push({ pathname: `/grupo/${id}/detalle`, params: { gasto: g.id } })} />)}
            </View>
            <Boton texto={t('gastos.verTodos', { count: gastos.length })} estilo="contorno" icono="list-outline" anchoCompleto
              onPress={() => router.push(`/grupo/${id}/gastos`)} />
          </Seccion>
        )}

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

      <Modal visible={!!mePago} transparent animationType="fade" onRequestClose={() => { if (!procesandoPago.current) setMePago(null); }}>
        <View style={{ flex: 1, backgroundColor: 'rgba(12,27,57,0.5)', justifyContent: 'center', padding: espacio[24] }}>
          {mePago && (() => {
            const fmt = (v) => (mePago.moneda ? formatearMonto(v, i18n.language, mePago.moneda) : fm(v));
            const maximo = misDeudas.find((d) => d.de === mePago.de && d.para === uid && d.moneda === mePago.moneda)?.monto ?? 0;
            const valor = /^\s*[-−]/.test(mePagoTxt) ? 0 : leerMonto(mePagoTxt);
            const error = valor <= 0 ? t('gasto.montoError') : valor > maximo ? t('pago.mePagaronMayor', { nombre: nombre(mePago.de), monto: fmt(maximo) }) : null;
            return (
              <View style={[s.tarjeta, { maxWidth: 420, alignSelf: 'center', width: '100%', padding: espacio[24] }]}>
                <Texto variante="h3">{t('pago.mePagaronTitulo', { nombre: nombre(mePago.de) })}</Texto>
                <Texto variante="pequeno" color={color.textoSecundario}>{t('pago.mePagaronDebe', { nombre: nombre(mePago.de), monto: fmt(maximo) })}</Texto>
                <CampoMonto etiqueta={t('pago.mePagaronMonto')} valor={mePagoTxt} onCambio={(texto) => { if (!procesandoPago.current) { setMePagoTxt(texto); setErrorMePago(null); } }} moneda={mePago.moneda} error={error} />
                <Texto variante="pequeno" color={color.textoSecundario}>{t('pago.mePagaronTexto')}</Texto>
                {errorMePago && <Ayuda texto={t(errorMePago)} error />}
                <Boton texto={t(errorMePago === 'guardado.noSeGuardo' ? 'guardado.reintentar' : 'pago.siConfirmar')} anchoCompleto deshabilitado={!!error} cargando={ocupado === 'mp'} onPress={() => !error && accion('mp', async () => {
                  await api.marcarMePagaron({ grupoId: id, de: mePago.de, monto: valor, moneda: mePago.moneda }); setMePago(null);
                }, t('pago.mePagaronOk'))} />
                <Boton texto={t('comun.cancelar')} estilo="fantasma" anchoCompleto deshabilitado={ocupado === 'mp'} onPress={() => setMePago(null)} />
              </View>
            );
          })()}
        </View>
      </Modal>
    </View>
  );
}
