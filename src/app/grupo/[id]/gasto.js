// Flujo B · Agregar un gasto. Monto primero; quién pagó (tú por defecto); partes iguales por defecto.
// La foto del recibo es Premium: se ve con candado y lleva al paywall.
// La moneda se cambia desde el campo de monto (viajes, flujo G); por defecto es la del grupo.
// Flujo J: con ?editar=<gastoId> es el mismo formulario, precargado, para editar un gasto ya guardado.
import { useEffect, useMemo, useRef, useState } from 'react';
import { View, TextInput, Pressable, Linking } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { volver } from '../../../logica/navegacion';
import { useTranslation } from 'react-i18next';
import {
  Pantalla, BarraSuperior, Texto, Boton, CampoTexto, CampoMonto, ChipCategoria, GrupoRadios, ListaOpciones, FilaMiembro, Casilla, Seccion, Cargando, EstadoError, EstadoVacio, FuncionPremium, Ayuda, HojaInferior, SelectorMoneda, AvisoPresupuesto, HojaCategoria, Icono, useAviso, iconoCategoria, nombreCategoria, categoriasDeGrupo, s,
} from '../../../componentes';
import { api, CODIGOS_ERROR } from '../../../servicios';
import { EstadoBorrador, PieGuardado } from '../../../componentes/guardado';
import { useGuardadoBorrador } from '../../../estado/borrador';
import { useMonto } from '../../../estado/moneda';
import { useConsulta, useSesion } from '../../../estado/sesion';
import { useAvisosTelefono } from '../../../estado/avisos';
import { repartir } from '../../../logica/balances';
import { leerMonto, formatearMonto, montoATexto } from '../../../logica/formato';
import { convertir } from '../../../logica/cambio';
import { avisoAlAgregar } from '../../../logica/presupuesto';
import { color, espacio, radio, estiloTexto } from '../../../tema';

const FORMULARIO_NUEVO = {
  montoTxt: '', descripcion: '', categoria: null, monedaElegida: null, pagadorElegido: null,
  metodo: 'iguales', excluidos: [], valores: {}, recurrente: false, desdeFoto: false,
};

function formularioInicial(original, grupo, idioma) {
  if (!original) return FORMULARIO_NUEVO;
  const partes = Object.entries(original.partes).filter(([, monto]) => monto > 0);
  let valores = {};
  if (original.metodo === 'montos') {
    valores = Object.fromEntries(partes.map(([id, monto]) => [id, montoATexto(monto, idioma)]));
  } else if (original.metodo === 'porcentaje' && original.monto > 0) {
    valores = Object.fromEntries(partes.map(([id, monto]) => [id, montoATexto(Math.round(monto * 10000 / original.monto), idioma)]));
  }
  return {
    ...FORMULARIO_NUEVO,
    montoTxt: montoATexto(original.monto, idioma),
    descripcion: original.descripcion,
    categoria: original.categoria,
    monedaElegida: original.moneda && original.moneda !== grupo.moneda ? original.moneda : null,
    pagadorElegido: original.pagadoPor,
    metodo: original.metodo,
    excluidos: grupo.miembros.map((m) => m.id).filter((id) => !(original.partes[id] > 0)),
    valores,
    recurrente: !!original.recurrente,
  };
}

export default function AgregarGasto() {
  const { id, editar } = useLocalSearchParams();
  const { usuario } = useSesion();
  if (!usuario) return null;
  return <FormularioGasto key={JSON.stringify([usuario.id, id, editar])} id={id} editar={editar} usuario={usuario} />;
}

function FormularioGasto({ id, editar, usuario }) {
  const { t, i18n } = useTranslation();
  const aviso = useAviso();
  const { pedirAvisos } = useAvisosTelefono();
  const [telegram, setTelegram] = useState(false);
  const [extras, setExtras] = useState(false);
  const [nuevaCategoria, setNuevaCategoria] = useState(false);
  const { datos: ajustesCuenta } = useConsulta(() => api.obtenerAjustesCuenta(), [usuario?.id]);
  const telegramConectado = !!ajustesCuenta?.telegram;
  const { datos: grupo, error: errorGrupo, recargar: recargarGrupo } = useConsulta(() => api.obtenerGrupo(id), [id]);
  const { datos: cambioHoy } = useConsulta(() => api.obtenerCambioHoy(), []);
  const { datos: gastosGrupo } = useConsulta(() => api.listarGastos(id), [id]); // para el aviso de presupuesto (flujo H)
  const { datos: original, error: errorOriginal, recargar: recargarOriginal } = useConsulta(
    () => (editar ? api.obtenerGasto(editar) : Promise.resolve(null)), [editar],
  );
  const [eligiendoMoneda, setEligiendoMoneda] = useState(false);
  const [formulario, setFormulario] = useState(null);
  const base = useRef(null);
  const actual = useRef(null);
  const refMonto = useRef(null);
  const refDescripcion = useRef(null);
  const guardando = useRef(false);
  const montado = useRef(false);
  const [confirmarDescarte, setConfirmarDescarte] = useState(false);
  const [intento, setIntento] = useState(false);
  const [errorEnvio, setErrorEnvio] = useState(null);
  const [errorBorrador, setErrorBorrador] = useState(null);
  const [releerBorrador, setReleerBorrador] = useState(0);
  const [descartando, setDescartando] = useState(false);
  const { estado, guardarBorrador, restaurarEstado } = useGuardadoBorrador(
    (borrador) => api.guardarBorradorGasto(usuario.id, id, editar, borrador),
  );
  const [ocupado, setOcupado] = useState(false);
  const [leyendo, setLeyendo] = useState(false);

  useEffect(() => {
    montado.current = true;
    return () => { montado.current = false; };
  }, []);

  useEffect(() => {
    if (actual.current || !grupo || (editar && !original)) return;
    let vigente = true;
    api.obtenerBorradorGasto(usuario.id, id, editar).then((borrador) => {
      if (!vigente) return;
      base.current = formularioInicial(original, grupo, i18n.language);
      actual.current = borrador ? { ...base.current, ...borrador.datos } : base.current;
      setFormulario(actual.current);
      restaurarEstado(borrador);
    }, (error) => { if (vigente) setErrorBorrador(error); });
    return () => { vigente = false; };
  }, [usuario.id, id, editar, grupo, original, i18n.language, releerBorrador, restaurarEstado]);

  const cambiar = (cambios) => {
    if (guardando.current || descartando || !montado.current) return;
    const anterior = actual.current;
    const campos = typeof cambios === 'function' ? cambios(anterior) : cambios;
    const siguiente = { ...anterior, ...campos };
    actual.current = siguiente;
    setFormulario(siguiente);
    setErrorEnvio(null);
    guardarBorrador(siguiente);
  };
  const descartar = async () => {
    setDescartando(true);
    const descartado = await guardarBorrador(null);
    if (!montado.current) return;
    setDescartando(false);
    setConfirmarDescarte(false);
    if (!descartado) {
      aviso(t('guardado.noSeDescarto'), { tipo: 'error' });
      return;
    }
    actual.current = base.current;
    setFormulario(base.current);
    setIntento(false);
    setErrorEnvio(null);
  };

  const { montoTxt, descripcion, categoria, monedaElegida, pagadorElegido, metodo, excluidos, valores, recurrente, desdeFoto } = formulario ?? FORMULARIO_NUEVO;
  const moneda = monedaElegida ?? grupo?.moneda;
  const { fm, simbolo } = useMonto(moneda);
  const pagadoPor = pagadorElegido ?? usuario.id;

  const monto = leerMonto(montoTxt);
  const participantes = (grupo?.miembros ?? []).map((m) => m.id).filter((x) => !excluidos.includes(x));
  const valoresNum = useMemo(() => Object.fromEntries(Object.entries(valores).map(([k, v]) => [k, metodo === 'montos' ? leerMonto(v) : leerMonto(v) / 100])), [valores, metodo]);
  const { partes, diferencia, diferenciaPct } = repartir(monto, metodo, participantes, valoresNum);

  const titulo = editar ? t('gasto.editarTitulo') : t('gasto.titulo');
  const salida = editar ? `/grupo/${id}/detalle?gasto=${editar}` : `/grupo/${id}`;
  const barra = <BarraSuperior titulo={titulo} onVolver={() => { if (!guardando.current && !descartando) volver(salida); }} />;
  if (!formulario || errorGrupo || errorOriginal) {
    return (
      <Pantalla barra={barra}>
        {errorGrupo || errorOriginal
          ? <EstadoError error={errorGrupo || errorOriginal} onReintentar={errorGrupo ? recargarGrupo : recargarOriginal} />
          : errorBorrador
            ? <EstadoError error={errorBorrador} onReintentar={() => { setErrorBorrador(null); setReleerBorrador((v) => v + 1); }} />
            : <Cargando />}
      </Pantalla>
    );
  }

  if (!editar && grupo.miembros.length < 2) {
    return (
      <Pantalla barra={barra}>
        <EstadoVacio ilustracion="grupoSinGastos" titulo={t('grupo.soloTitulo')} texto={t('grupo.soloTexto')}
          accion={<Boton texto={t('grupo.invitarPrimero')} onPress={() => router.push(`/grupo/${id}/invitar`)} />} />
      </Pantalla>
    );
  }

  const orden = categoriasDeGrupo(grupo);
  const miMoneda = usuario.moneda ?? grupo.moneda;
  const nombre = (x) => (x === usuario.id ? t('comun.tu') : grupo.miembros.find((m) => m.id === x)?.nombre);
  const montoValido = Number.isSafeInteger(monto) && monto > 0 && !/^\s*[-−]/.test(montoTxt);
  const errMonto = intento && !montoValido ? t('gasto.montoError') : null;
  const errDesc = intento && !descripcion.trim() ? t('gasto.descripcionError') : null;
  const fmtPct = (v) => new Intl.NumberFormat(i18n.language, { style: 'percent', maximumFractionDigits: 2 }).format(v / 100);
  const errSuma = diferenciaPct
    ? t(diferenciaPct > 0 ? 'gasto.porcentajeFalta' : 'gasto.porcentajeSobra', {
      asignado: fmtPct(100 - diferenciaPct), diferencia: fmtPct(Math.abs(diferenciaPct)), monto: fm(Math.abs(diferencia)),
    })
    : monto > 0 && diferencia !== 0
      ? t(diferencia > 0 ? 'gasto.sumaNoCoincide' : 'gasto.sumaSobra', { monto: fm(Math.abs(diferencia)) })
      : null;

  const conFoto = async () => {
    if (!usuario.premium) { router.push('/premium'); return; }
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6 });
    if (r.canceled) return;
    setLeyendo(true);
    try {
      const leido = await api.leerRecibo(r.assets[0].uri);
      cambiar({ montoTxt: montoATexto(leido.monto, i18n.language), descripcion: leido.descripcion, categoria: leido.categoria, desdeFoto: true });
    } catch { aviso(t('comun.errorGenerico'), { tipo: 'error' }); } finally { setLeyendo(false); }
  };

  const guardar = async () => {
    setIntento(true);
    setErrorEnvio(null);
    if (guardando.current || descartando) return;
    if (!montoValido || !descripcion.trim()) {
      const campo = !montoValido ? refMonto : refDescripcion;
      requestAnimationFrame(() => campo.current?.focus());
      return;
    }
    if (diferencia !== 0 || diferenciaPct || participantes.length === 0) return;
    guardando.current = true;
    setOcupado(true);
    try {
      const datos = { descripcion: descripcion.trim(), categoria: categoria ?? 'otro', monto, moneda, pagadoPor, metodo, partes, recurrente };
      if (editar) {
        await api.editarGasto(editar, datos);
        if (!montado.current) return;
        aviso(t('gasto.editadoOk'));
        volver(salida);
        return;
      }
      const g = await api.agregarGasto(id, datos);
      if (!montado.current) return;
      aviso(t('gasto.agregado', { grupo: grupo.nombre }), { accion: t('comun.deshacer'), alAccion: () => api.eliminarGasto(g.id) });
      volver(`/grupo/${id}`);
      // Flujo I: después del gasto (cuando el aviso ya tiene sentido), no al crear la cuenta. Espera un poco para no tapar «Deshacer».
      setTimeout(() => pedirAvisos('gasto'), 1500);
    } catch (e) {
      if (!montado.current) return;
      if (e.codigo === CODIGOS_ERROR.GRUPO_SIN_COMPANIA) recargarGrupo();
      else setErrorEnvio(e.codigo === CODIGOS_ERROR.SIN_CONEXION ? 'guardado.sinConexion'
        : e.codigo === CODIGOS_ERROR.GASTO_BLOQUEADO ? 'guardado.gastoBloqueado' : 'guardado.noSeGuardo');
    } finally {
      guardando.current = false;
      if (montado.current) setOcupado(false);
    }
  };

  return (
    <Pantalla barra={barra}
      pie={<PieGuardado texto={t(editar ? 'gasto.guardarCambios' : 'gasto.guardar')} onPress={guardar} ocupado={ocupado}
        mensaje={errorEnvio ? t(errorEnvio) : intento && (errMonto || errDesc || errSuma || !participantes.length) ? t('guardado.revisarCampos') : null}
        reintentar={!!errorEnvio && errorEnvio !== 'guardado.gastoBloqueado'} />}>
      {formulario !== base.current && (
        <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: espacio[4], width: '100%' }}>
          <EstadoBorrador estado={estado} ocupado={ocupado || descartando} onGuardar={() => guardarBorrador(actual.current)} />
          <Boton texto={t('gasto.descartarBorrador')} estilo="fantasma" deshabilitado={ocupado || leyendo} style={{ flexShrink: 1 }} onPress={() => setConfirmarDescarte(true)} />
        </View>
      )}
      <HojaInferior visible={confirmarDescarte} onCerrar={() => setConfirmarDescarte(false)} titulo={t('gasto.descartarBorradorTitulo')} rol="dialog"
        pie={<>
          <Boton texto={t('gasto.descartarBorrador')} estilo="peligro" anchoCompleto cargando={descartando} onPress={descartar} />
          <Boton texto={t('comun.cancelar')} estilo="fantasma" anchoCompleto onPress={() => setConfirmarDescarte(false)} />
        </>}>
        <Texto>{t('gasto.descartarBorradorTexto')}</Texto>
      </HojaInferior>
      <CampoMonto inputRef={refMonto} etiqueta={t('gasto.monto')} valor={montoTxt} onCambio={(montoTxt) => cambiar({ montoTxt })} error={errMonto} moneda={moneda} onMoneda={() => setEligiendoMoneda(true)}
        ayuda={[pagadoPor === usuario?.id ? t('gasto.montoAyudaTu', { n: participantes.length }) : t('gasto.montoAyuda', { nombre: nombre(pagadoPor), n: participantes.length }),
          // Otra moneda que la tuya: referencia con el cambio de hoy. El gasto guarda el cambio del día en el backend.
          moneda !== miMoneda && monto > 0 && cambioHoy ? t('viaje.enTuMoneda', { monto: formatearMonto(convertir(monto, moneda, miMoneda, cambioHoy), i18n.language, miMoneda) }) : null,
        ].filter(Boolean).join('\n')} />
      <HojaInferior visible={eligiendoMoneda} onCerrar={() => setEligiendoMoneda(false)} titulo={t('viaje.monedaTitulo')} rol="radiogroup">
        <Texto variante="pequeno" color={color.textoSecundario} style={{ paddingHorizontal: espacio[16], marginBottom: espacio[8] }}>{t('viaje.monedaAyuda')}</Texto>
        <SelectorMoneda seleccionarConFlechas={false} etiqueta={t('viaje.moneda')} valor={moneda} onCambio={(m) => { cambiar({ monedaElegida: m }); setEligiendoMoneda(false); }} />
      </HojaInferior>

      <HojaInferior visible={telegram} onCerrar={() => setTelegram(false)} titulo={t('gasto.telegramTitulo')} rol="dialog"
        pie={<>
          {/* Flujo O: si la cuenta todavía no está conectada con el bot, primero se conecta (código de un solo uso). */}
          {telegramConectado
            ? <Boton texto={t('gasto.telegramAbrir')} icono="paper-plane-outline" anchoCompleto
              onPress={() => { setTelegram(false); Linking.openURL('https://t.me/DividelaBot'); }} />
            : <Boton texto={t('telegram.conectar')} icono="link-outline" anchoCompleto
              onPress={() => { setTelegram(false); router.push('/telegram'); }} />}
          <Boton texto={t('comun.cerrar')} estilo="fantasma" anchoCompleto onPress={() => setTelegram(false)} />
        </>}>
        <View style={{ gap: espacio[12] }}>
          {['telegramPaso1', 'telegramPaso2', 'telegramPaso3'].map((k, i) => (
            <View key={k} style={{ flexDirection: 'row', gap: espacio[12], alignItems: 'flex-start' }}>
              <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: color.fondoMarca, alignItems: 'center', justifyContent: 'center' }}>
                <Texto variante="etiqueta" color={color.textoEnlace}>{i + 1}</Texto>
              </View>
              <Texto style={{ flex: 1 }}>{t(`gasto.${k === 'telegramPaso1' && telegramConectado ? 'telegramPaso1Listo' : k}`)}</Texto>
            </View>
          ))}
        </View>
      </HojaInferior>

      <CampoTexto inputRef={refDescripcion} etiqueta={t('gasto.descripcion')} placeholder={t('gasto.descripcionEjemplo')} value={descripcion} onChangeText={(descripcion) => cambiar({ descripcion })} error={errDesc} />

      <Seccion titulo={t('gasto.categoria')}>
        <GrupoRadios etiqueta={t('gasto.categoria')} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espacio[8] }}>
          {orden.map((c, i) => <ChipCategoria key={c} primero={!orden.includes(categoria) && i === 0} etiqueta={nombreCategoria(c, t)} icono={iconoCategoria(c)} seleccionado={categoria === c} onPress={() => cambiar({ categoria: c })} />)}
        </GrupoRadios>
        {/* Flujo P: crear una categoría propia sin salir del formulario; queda elegida al guardarla. */}
        <Boton texto={t('categoriasPropias.nueva')} estilo="fantasma" icono="add" onPress={() => setNuevaCategoria(true)}
          style={{ marginVertical: -espacio[4], paddingHorizontal: espacio[8] }} />
        <HojaCategoria visible={nuevaCategoria} onCerrar={() => setNuevaCategoria(false)} grupoId={id}
          onGuardada={(c) => { cambiar({ categoria: c.id }); setNuevaCategoria(false); aviso(t('categoriasPropias.creada', { nombre: c.nombre })); }} />
        {/* Flujo H: si el grupo tiene presupuesto y con este gasto se acerca o se pasa del límite, se dice en texto. No bloquea. */}
        <AvisoPresupuesto moneda={grupo.moneda}
          aviso={avisoAlAgregar(grupo.presupuesto, (gastosGrupo ?? []).filter((x) => x.id !== editar), grupo.moneda, { categoria, monto, moneda, cambio: original?.cambio ?? cambioHoy })} />
      </Seccion>

      <Seccion titulo={t('gasto.pagoQuien')}>
        <GrupoRadios etiqueta={t('gasto.pagoQuien')} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espacio[8] }}>
          {grupo.miembros.map((m) => <ChipCategoria key={m.id} primero={false} etiqueta={nombre(m.id)} icono="person-outline" seleccionado={pagadoPor === m.id} onPress={() => cambiar({ pagadorElegido: m.id })} />)}
        </GrupoRadios>
      </Seccion>

      <Seccion titulo={t('gasto.division')}>
        {/* Lista vertical en vez de control segmentado: los tres nombres no cabían y necesitan una línea de explicación. */}
        <ListaOpciones etiqueta={t('gasto.division')} valor={metodo} onCambio={(m) => cambiar({ metodo: m, valores: {} })}
          opciones={[['iguales', 'people-outline'], ['montos', 'cash-outline'], ['porcentaje', 'pie-chart-outline']]
            .map(([v, icono]) => ({ valor: v, icono, etiqueta: t(`gasto.${v}`), descripcion: t(`gasto.${v}Ayuda`) }))} />
      </Seccion>

      <Seccion titulo={t('gasto.participan')}>
        <View style={{ borderRadius: radio.l, overflow: 'hidden', borderWidth: 1, borderColor: color.bordeSutil, gap: 1, backgroundColor: color.bordeSutil }}>
          {grupo.miembros.map((m) => {
            const incluido = !excluidos.includes(m.id);
            const derecha = metodo === 'iguales'
              ? <Texto variante="baseEnfasis">{fm(partes[m.id] ?? 0)}</Texto>
              : (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: espacio[4] }}>
                  {metodo === 'montos' && <Texto color={color.textoSecundario}>{simbolo}</Texto>}
                  <TextInput value={valores[m.id] ?? ''} onChangeText={(v) => cambiar((x) => ({ valores: { ...x.valores, [m.id]: v } }))} keyboardType="decimal-pad" inputMode="decimal"
                    placeholder="0" accessibilityLabel={`${nombre(m.id)} ${t(`gasto.${metodo}`)}`} placeholderTextColor={color.textoMarcador}
                    style={[estiloTexto('baseEnfasis'), { width: 88, minHeight: 48, textAlign: 'right', paddingHorizontal: espacio[8], borderRadius: radio.s, borderWidth: 1, borderColor: color.bordeControl, color: color.textoPrincipal }]} />
                  {metodo === 'porcentaje' && <Texto color={color.textoSecundario}>%</Texto>}
                </View>
              );
            return <FilaMiembro key={m.id} nombre={nombre(m.id)} nombreAvatar={m.nombre} incluido={incluido} derecha={derecha}
              onCambio={(inc) => cambiar(({ excluidos }) => ({ excluidos: inc ? excluidos.filter((y) => y !== m.id) : [...excluidos, m.id] }))} />;
          })}
        </View>
        {intento && participantes.length === 0
          ? <Ayuda texto={t('gasto.eligeParticipantes')} error />
          : errSuma && <Ayuda texto={errSuma} error />}
      </Seccion>

      <Casilla marcada={recurrente} onCambio={(recurrente) => cambiar({ recurrente })} etiqueta={t('gasto.recurrente')} mostrarEtiqueta />
      <Texto variante="leyenda" color={color.textoSecundario}>{t('gasto.recurrenteAyuda')}</Texto>
      {!editar && (
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: extras }} onPress={() => setExtras(!extras)}
          accessibilityLabel={t('gasto.otrasFormas')}
          style={({ focused, pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: espacio[12], minHeight: 72, padding: espacio[16], borderRadius: radio.l,
            borderWidth: 1, borderColor: color.bordeControl, backgroundColor: pressed ? color.fondoSutil : color.fondoSuperficie }, focused && s.foco]}>
          <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: color.fondoMarca }}>
            <Icono nombre="add-circle-outline" tam={22} color={color.accionPrimaria} />
          </View>
          <View style={{ flex: 1, gap: espacio[4] }}>
            <Texto variante="baseEnfasis">{t('gasto.otrasFormas')}</Texto>
            <Texto variante="pequeno" color={color.textoSecundario}>{t('gasto.otrasFormasAyuda')}</Texto>
          </View>
          <Icono nombre={extras ? 'chevron-up' : 'chevron-down'} tam={20} color={color.textoSecundario} />
        </Pressable>
      )}
      {extras && <>
        {!editar && (leyendo ? <Cargando filas={1} /> : (
          <FuncionPremium icono="camera-outline" titulo={t('gasto.conFoto')} descripcion={t('premium.largo.foto.texto')} activo={usuario.premium} onPress={conFoto} />
        ))}
        {desdeFoto && <Ayuda texto={t('gasto.fotoLista')} />}
        {/* Telegram (decisión del 11 dic.): visible para todos en Agregar gasto; se desbloquea con Premium.
            [POR DEFINIR] Cómo elige el bot el grupo: hoy el bot es de la pareja y divide entre 2. Podría abrirse con t.me/DividelaBot?start=<grupo>. */}
        {!editar && (
          <FuncionPremium icono="paper-plane-outline" titulo={t('gasto.porTelegram')} descripcion={t('premium.largo.telegram.texto')} activo={usuario.premium}
            onPress={() => (usuario.premium ? setTelegram(true) : router.push('/premium'))} />
        )}
      </>}
    </Pantalla>
  );
}
