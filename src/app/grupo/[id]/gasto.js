// Flujo B · Agregar un gasto. Monto primero; quién pagó (tú por defecto); partes iguales por defecto.
// La foto del recibo es Premium: se ve con candado y lleva al paywall.
// La moneda se cambia desde el campo de monto (viajes, flujo G); por defecto es la del grupo.
// Flujo J: con ?editar=<gastoId> es el mismo formulario, precargado, para editar un gasto ya guardado.
import { useEffect, useMemo, useState } from 'react';
import { View, TextInput, Pressable, Platform, Linking } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { volver } from '../../../logica/navegacion';
import { useTranslation } from 'react-i18next';
import {
  Pantalla, BarraSuperior, Texto, Boton, CampoTexto, CampoMonto, ChipCategoria, ListaOpciones, FilaMiembro, Casilla, Seccion, Cargando, FuncionPremium, Ayuda, HojaInferior, SelectorMoneda, AvisoPresupuesto, HojaCategoria, useAviso, iconoCategoria, nombreCategoria, categoriasDeGrupo,
} from '../../../componentes';
import { api } from '../../../servicios';
import { useMonto } from '../../../estado/moneda';
import { useConsulta, useSesion } from '../../../estado/sesion';
import { useAvisosTelefono } from '../../../estado/avisos';
import { repartir } from '../../../logica/balances';
import { leerMonto, formatearMonto, montoATexto } from '../../../logica/formato';
import { convertir } from '../../../logica/cambio';
import { avisoAlAgregar } from '../../../logica/presupuesto';
import { color, espacio, radio, estiloTexto } from '../../../tema';

export default function AgregarGasto() {
  const { id, editar } = useLocalSearchParams();
  const { t, i18n } = useTranslation();
  const { usuario } = useSesion();
  const aviso = useAviso();
  const { pedirAvisos } = useAvisosTelefono();
  const [telegram, setTelegram] = useState(false);
  const [nuevaCategoria, setNuevaCategoria] = useState(false);
  const { datos: ajustesCuenta } = useConsulta(() => api.obtenerAjustesCuenta(), [usuario?.id]);
  const telegramConectado = !!ajustesCuenta?.telegram;
  const { datos: grupo } = useConsulta(() => api.obtenerGrupo(id), [id]);
  const { datos: cambioHoy } = useConsulta(() => api.obtenerCambioHoy(), []);
  const { datos: gastosGrupo } = useConsulta(() => api.listarGastos(id), [id]); // para el aviso de presupuesto (flujo H)
  const { datos: original } = useConsulta(() => (editar ? api.obtenerGasto(editar) : Promise.resolve(null)), [editar]);
  const [monedaElegida, setMoneda] = useState(null);
  const [eligiendoMoneda, setEligiendoMoneda] = useState(false);
  const moneda = monedaElegida ?? grupo?.moneda;
  const { fm, simbolo } = useMonto(moneda);

  const [montoTxt, setMontoTxt] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [categoria, setCategoria] = useState(null);
  // Por defecto pagó quien registra; la sesión puede llegar después del primer render (enlace abierto en frío).
  const [pagadorElegido, setPagadoPor] = useState(null);
  const pagadoPor = pagadorElegido ?? usuario?.id;
  const [metodo, setMetodo] = useState('iguales');
  const [excluidos, setExcluidos] = useState([]);
  const [valores, setValores] = useState({});
  const [recurrente, setRecurrente] = useState(false);
  const [intento, setIntento] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [leyendo, setLeyendo] = useState(false);
  const [desdeFoto, setDesdeFoto] = useState(false);
  const [precargado, setPrecargado] = useState(false);

  // Editar: llena el formulario una sola vez con el gasto guardado.
  useEffect(() => {
    if (!editar || precargado || !original || !grupo) return;
    const partes0 = Object.entries(original.partes).filter(([, v]) => v > 0);
    setMontoTxt(montoATexto(original.monto, i18n.language)); setDescripcion(original.descripcion); setCategoria(original.categoria);
    setPagadoPor(original.pagadoPor); setMetodo(original.metodo); setRecurrente(!!original.recurrente);
    if (original.moneda && original.moneda !== grupo.moneda) setMoneda(original.moneda);
    setExcluidos(grupo.miembros.map((m) => m.id).filter((x) => !(original.partes[x] > 0)));
    if (original.metodo === 'montos') setValores(Object.fromEntries(partes0.map(([k, v]) => [k, montoATexto(v, i18n.language)])));
    if (original.metodo === 'porcentaje') setValores(Object.fromEntries(partes0.map(([k, v]) => [k, montoATexto(Math.round((v * 10000) / original.monto), i18n.language)])));
    setPrecargado(true);
  }, [editar, precargado, original, grupo, i18n.language]);

  const monto = leerMonto(montoTxt);
  const participantes = (grupo?.miembros ?? []).map((m) => m.id).filter((x) => !excluidos.includes(x));
  const valoresNum = useMemo(() => Object.fromEntries(Object.entries(valores).map(([k, v]) => [k, metodo === 'montos' ? leerMonto(v) : Number(String(v).replace(',', '.')) || 0])), [valores, metodo]);
  const { partes, diferencia } = repartir(monto, metodo, participantes, valoresNum);

  const titulo = editar ? t('gasto.editarTitulo') : t('gasto.titulo');
  const salida = editar ? `/grupo/${id}/detalle?gasto=${editar}` : `/grupo/${id}`;
  if (!grupo || (editar && !precargado)) return <Pantalla barra={<BarraSuperior titulo={titulo} onVolver={() => volver(salida)} />}><Cargando /></Pantalla>;

  const orden = categoriasDeGrupo(grupo);
  const miMoneda = usuario.moneda ?? grupo.moneda;
  const nombre = (x) => (x === usuario.id ? t('comun.tu') : grupo.miembros.find((m) => m.id === x)?.nombre);
  const errMonto = intento && monto <= 0 ? t('gasto.montoError') : null;
  const errDesc = intento && !descripcion.trim() ? t('gasto.descripcionError') : null;
  const errSuma = monto > 0 && diferencia !== 0
    ? (diferencia > 0 ? t('gasto.sumaNoCoincide', { monto: fm(diferencia) }) : t('gasto.sumaSobra', { monto: fm(-diferencia) }))
    : null;

  const conFoto = async () => {
    if (!usuario.premium) { router.push('/premium'); return; }
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6 });
    if (r.canceled) return;
    setLeyendo(true);
    try {
      const leido = await api.leerRecibo(r.assets[0].uri);
      setMontoTxt(montoATexto(leido.monto, i18n.language)); setDescripcion(leido.descripcion); setCategoria(leido.categoria); setDesdeFoto(true);
    } catch { aviso(t('comun.errorGenerico'), { tipo: 'error' }); } finally { setLeyendo(false); }
  };

  const guardar = async () => {
    setIntento(true);
    if (monto <= 0 || !descripcion.trim() || diferencia !== 0 || participantes.length === 0) return;
    setOcupado(true);
    try {
      const datos = { descripcion: descripcion.trim(), categoria: categoria ?? 'otro', monto, moneda, pagadoPor, metodo, partes, recurrente };
      if (editar) {
        await api.editarGasto(editar, datos);
        aviso(t('gasto.editadoOk'));
        volver(salida);
        return;
      }
      const g = await api.agregarGasto(id, datos);
      aviso(t('gasto.agregado', { grupo: grupo.nombre }), { accion: t('comun.deshacer'), alAccion: () => api.eliminarGasto(g.id) });
      volver(`/grupo/${id}`);
      // Flujo I: después del gasto (cuando el aviso ya tiene sentido), no al crear la cuenta. Espera un poco para no tapar «Deshacer».
      setTimeout(() => pedirAvisos('gasto'), 1500);
    } catch { aviso(t('comun.errorGenerico'), { tipo: 'error' }); } finally { setOcupado(false); }
  };

  return (
    <Pantalla barra={<BarraSuperior titulo={titulo} onVolver={() => volver(salida)} />}
      pie={<Boton texto={editar ? t('gasto.guardarCambios') : t('gasto.guardar')} onPress={guardar} cargando={ocupado} anchoCompleto />}>
      <CampoMonto etiqueta={t('gasto.monto')} valor={montoTxt} onCambio={setMontoTxt} error={errMonto} moneda={moneda} onMoneda={() => setEligiendoMoneda(true)}
        ayuda={[pagadoPor === usuario?.id ? t('gasto.montoAyudaTu', { n: participantes.length }) : t('gasto.montoAyuda', { nombre: nombre(pagadoPor), n: participantes.length }),
          // Otra moneda que la tuya: referencia con el cambio de hoy. El gasto guarda el cambio del día en el backend.
          moneda !== miMoneda && monto > 0 && cambioHoy ? t('viaje.enTuMoneda', { monto: formatearMonto(convertir(monto, moneda, miMoneda, cambioHoy), i18n.language, miMoneda) }) : null,
        ].filter(Boolean).join('\n')} />
      <HojaInferior visible={eligiendoMoneda} onCerrar={() => setEligiendoMoneda(false)} titulo={t('viaje.monedaTitulo')} rol="radiogroup">
        <Texto variante="pequeno" color={color.textoSecundario} style={{ paddingHorizontal: espacio[16], marginBottom: espacio[8] }}>{t('viaje.monedaAyuda')}</Texto>
        <SelectorMoneda etiqueta={t('viaje.moneda')} valor={moneda} onCambio={(m) => { setMoneda(m); setEligiendoMoneda(false); }} />
      </HojaInferior>

      {!editar && (leyendo ? <Cargando filas={1} /> : (
        <FuncionPremium icono="camera-outline" titulo={t('gasto.conFoto')} descripcion={t('cuenta.fotoDesc')} activo={usuario.premium} onPress={conFoto} />
      ))}
      {desdeFoto && <Ayuda texto={t('gasto.fotoLista')} />}
      {/* Telegram (decisión del 11 dic.): visible para todos en Agregar gasto; se desbloquea con Premium.
          [POR DEFINIR] Cómo elige el bot el grupo: hoy el bot es de la pareja y divide entre 2. Podría abrirse con t.me/DividelaBot?start=<grupo>. */}
      {!editar && (
        <FuncionPremium icono="paper-plane-outline" titulo={t('gasto.porTelegram')} descripcion={t('gasto.porTelegramDesc')} activo={usuario.premium}
          onPress={() => (usuario.premium ? setTelegram(true) : router.push('/premium'))} />
      )}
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

      <CampoTexto etiqueta={t('gasto.descripcion')} placeholder={t('gasto.descripcionEjemplo')} value={descripcion} onChangeText={setDescripcion} error={errDesc} />

      <Seccion titulo={t('gasto.categoria')}>
        <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espacio[8] }}>
          {orden.map((c) => <ChipCategoria key={c} etiqueta={nombreCategoria(c, t)} icono={iconoCategoria(c)} seleccionado={categoria === c} onPress={() => setCategoria(c)} />)}
        </View>
        {/* Flujo P: crear una categoría propia sin salir del formulario; queda elegida al guardarla. */}
        <Boton texto={t('categoriasPropias.nueva')} estilo="fantasma" icono="add" onPress={() => setNuevaCategoria(true)}
          style={{ marginVertical: -espacio[4], paddingHorizontal: espacio[8] }} />
        <HojaCategoria visible={nuevaCategoria} onCerrar={() => setNuevaCategoria(false)} grupoId={id}
          onGuardada={(c) => { setCategoria(c.id); setNuevaCategoria(false); aviso(t('categoriasPropias.creada', { nombre: c.nombre })); }} />
        {/* Flujo H: si el grupo tiene presupuesto y con este gasto se acerca o se pasa del límite, se dice en texto. No bloquea. */}
        <AvisoPresupuesto moneda={grupo.moneda}
          aviso={avisoAlAgregar(grupo.presupuesto, (gastosGrupo ?? []).filter((x) => x.id !== editar), grupo.moneda, { categoria, monto, moneda, cambio: original?.cambio ?? cambioHoy })} />
      </Seccion>

      <Seccion titulo={t('gasto.pagoQuien')}>
        <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espacio[8] }}>
          {grupo.miembros.map((m) => <ChipCategoria key={m.id} etiqueta={nombre(m.id)} icono="person-outline" seleccionado={pagadoPor === m.id} onPress={() => setPagadoPor(m.id)} />)}
        </View>
      </Seccion>

      <Seccion titulo={t('gasto.division')}>
        {/* Lista vertical en vez de control segmentado: los tres nombres no cabían y necesitan una línea de explicación. */}
        <ListaOpciones etiqueta={t('gasto.division')} valor={metodo} onCambio={(m) => { setMetodo(m); setValores({}); }}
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
                  <TextInput value={valores[m.id] ?? ''} onChangeText={(v) => setValores((x) => ({ ...x, [m.id]: v }))} keyboardType="decimal-pad" inputMode="decimal"
                    placeholder="0" accessibilityLabel={`${nombre(m.id)} ${t(`gasto.${metodo}`)}`} placeholderTextColor={color.textoDeshabilitado}
                    style={[estiloTexto('baseEnfasis'), { width: 88, minHeight: 40, textAlign: 'right', paddingHorizontal: espacio[8], borderRadius: radio.s, borderWidth: 1, borderColor: color.bordeControl, color: color.textoPrincipal },
                      Platform.OS === 'web' && { outlineStyle: 'none' }]} />
                  {metodo === 'porcentaje' && <Texto color={color.textoSecundario}>%</Texto>}
                </View>
              );
            return <FilaMiembro key={m.id} nombre={nombre(m.id)} nombreAvatar={m.nombre} incluido={incluido} derecha={derecha}
              onCambio={(inc) => setExcluidos((x) => (inc ? x.filter((y) => y !== m.id) : [...x, m.id]))} />;
          })}
        </View>
        {errSuma && <Ayuda texto={errSuma} error />}
      </Seccion>

      <Pressable onPress={() => setRecurrente(!recurrente)} accessibilityRole="checkbox" accessibilityState={{ checked: recurrente }}
        style={{ flexDirection: 'row', alignItems: 'center', gap: espacio[4] }}>
        <Casilla marcada={recurrente} onCambio={setRecurrente} etiqueta={t('gasto.recurrente')} />
        <View style={{ flex: 1 }}>
          <Texto>{t('gasto.recurrente')}</Texto>
          <Texto variante="leyenda" color={color.textoSecundario}>{t('gasto.recurrenteAyuda')}</Texto>
        </View>
      </Pressable>
    </Pantalla>
  );
}
