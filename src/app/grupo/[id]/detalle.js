// Flujo J · Ver, editar y borrar un gasto. Se abre tocando un gasto (grupo, historial, actividad) o un aviso.
// Hallazgo de la auditoría: la app actual dejaba editar y borrar; el rediseño lo había perdido.
// Principio 5 del brief («Confianza visible»): se ve quién lo agregó y quién lo cambió.
// Solo quien lo creó puede editarlo o borrarlo (decisión de Valeria, 19 dic 2026); cada cambio queda en el historial y avisa a todo el grupo.
import { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pantalla, BarraSuperior, Texto, Boton, Seccion, Icono, Ayuda, HojaInferior, Cargando, EstadoError, iconoCategoria, nombreCategoria, useAviso, s } from '../../../componentes';
import { api } from '../../../servicios';
import { useMonto } from '../../../estado/moneda';
import { useConsulta, useSesion } from '../../../estado/sesion';
import { volver } from '../../../logica/navegacion';
import { formatearFecha } from '../../../logica/formato';
import { nombreMiembro, motivoBloqueoGasto, puedeEditarGasto } from '../../../logica/miembros';
import { color, espacio } from '../../../tema';

async function cargar(id, gastoId) {
  const [grupo, gasto, unificaciones] = await Promise.all([api.obtenerGrupo(id), api.obtenerGasto(gastoId), api.listarUnificaciones(id)]);
  return { grupo, gasto, unificaciones };
}

/** «el monto y la categoría» en el idioma de la persona. */
function lista(items, idioma) {
  try { return new Intl.ListFormat(idioma, { type: 'conjunction' }).format(items); } catch { return items.join(', '); }
}

export default function DetalleGasto() {
  const { id, gasto: gastoId } = useLocalSearchParams();
  const { t, i18n } = useTranslation();
  const { usuario } = useSesion();
  const aviso = useAviso();
  const [confirmando, setConfirmando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const { datos, cargando, lento, error, recargar } = useConsulta(() => cargar(id, gastoId), [id, gastoId]);
  const { fm } = useMonto(datos?.gasto.moneda);
  const barra = <BarraSuperior titulo={t('detalle.titulo')} onVolver={() => volver(`/grupo/${id}`)} />;
  if (cargando || error) return <Pantalla barra={barra}>{cargando ? <Cargando lento={lento} /> : <EstadoError error={error} onReintentar={recargar} />}</Pantalla>;

  const { grupo, gasto, unificaciones } = datos;
  const idioma = i18n.language;
  const nombre = (x) => (x === usuario.id ? t('comun.tu') : nombreMiembro(grupo, x, t));
  const fecha = (iso) => formatearFecha(iso, idioma, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const bloqueo = motivoBloqueoGasto(gasto, grupo, unificaciones);
  const editable = !bloqueo && puedeEditarGasto(gasto, usuario.id);
  // «Tú lo agregó» no concuerda: con la persona en sesión se usa la forma de «tú».
  const quien = (clave, por, extra) => (por === usuario.id ? t(`detalle.${clave}Tu`, extra) : t(`detalle.${clave}`, { nombre: nombre(por), ...extra }));
  const partes = Object.entries(gasto.partes).filter(([, v]) => v > 0);

  const borrar = async () => {
    setOcupado(true);
    try {
      await api.borrarGasto(gasto.id);
      setConfirmando(false);
      aviso(t('detalle.borradoOk'), { accion: t('comun.deshacer'), alAccion: () => api.restaurarGasto(gasto.id) });
      volver(`/grupo/${id}`);
    } catch { aviso(t('comun.errorGenerico'), { tipo: 'error' }); } finally { setOcupado(false); }
  };

  return (
    <Pantalla barra={barra}
      pie={editable && (
        <>
          <Boton texto={t('detalle.editar')} icono="create-outline" anchoCompleto
            onPress={() => router.push({ pathname: `/grupo/${id}/gasto`, params: { editar: gasto.id } })} />
          <Boton texto={t('detalle.borrar')} estilo="peligro" icono="trash-outline" anchoCompleto onPress={() => setConfirmando(true)} />
        </>
      )}>
      {gasto.borrado && <Ayuda error texto={quien('borradoPor', gasto.borrado.por, { fecha: formatearFecha(gasto.borrado.fecha, idioma, { day: 'numeric', month: 'long' }) })} />}

      <View style={[s.tarjeta, { gap: espacio[8], opacity: gasto.borrado ? 0.6 : 1 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: espacio[12] }}>
          <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: color.fondoSutil, alignItems: 'center', justifyContent: 'center' }}>
            <Icono nombre={iconoCategoria(gasto.categoria)} color={color.textoSecundario} />
          </View>
          <View style={{ flex: 1 }}>
            <Texto variante="h3">{gasto.descripcion}</Texto>
            <Texto variante="pequeno" color={color.textoSecundario}>{nombreCategoria(gasto.categoria, t)} · {formatearFecha(gasto.fecha, idioma, { day: 'numeric', month: 'long' })}</Texto>
          </View>
        </View>
        <Texto variante="montoGrande" style={gasto.borrado && { textDecorationLine: 'line-through' }}>{fm(gasto.monto)}</Texto>
        <Texto color={color.textoSecundario}>{t('detalle.pago')}: <Texto variante="baseEnfasis">{nombre(gasto.pagadoPor)}</Texto></Texto>
        {gasto.recurrente && <Texto variante="pequeno" color={color.textoSecundario}>{t('detalle.recurrente')}</Texto>}
      </View>

      <Seccion titulo={t('detalle.division')}>
        <Texto variante="pequeno" color={color.textoSecundario}>{t(`gasto.${gasto.metodo}`)}</Texto>
        <View style={{ borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: color.bordeSutil, gap: 1, backgroundColor: color.bordeSutil }}>
          {partes.map(([uid, parte]) => (
            <View key={uid} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingHorizontal: espacio[16], backgroundColor: color.fondoSuperficie }}>
              <Texto style={{ flex: 1 }} variante={uid === usuario.id ? 'baseEnfasis' : 'base'}>{nombre(uid)}</Texto>
              <Texto variante="baseEnfasis">{fm(parte)}</Texto>
            </View>
          ))}
        </View>
      </Seccion>

      <Seccion titulo={t('detalle.historial')}>
        <View style={{ gap: espacio[12] }}>
          {[
            ...(gasto.historial ?? []).map((h) => ({ fecha: h.fecha, icono: 'create-outline', texto: quien('editado', h.por),
              detalle: t('detalle.cambio', { campos: lista(h.campos.map((c) => t(`detalle.campos.${c}`)), idioma) }) })),
            { fecha: gasto.fecha, icono: 'add-circle-outline', texto: quien('agregado', gasto.creadoPor) },
            ...(gasto.borrado ? [{ fecha: gasto.borrado.fecha, icono: 'trash-outline', texto: quien('borrado', gasto.borrado.por) }] : []),
          ].sort((a, b) => b.fecha.localeCompare(a.fecha)).map((e) => (
            <View key={`${e.icono}-${e.fecha}`} style={{ flexDirection: 'row', gap: espacio[12] }}>
              <Icono nombre={e.icono} tam={20} color={color.textoSecundario} />
              <View style={{ flex: 1, gap: 2 }}>
                <Texto variante="baseEnfasis">{e.texto}</Texto>
                {!!e.detalle && <Texto variante="pequeno">{e.detalle}</Texto>}
                <Texto variante="leyenda" color={color.textoSecundario}>{fecha(e.fecha)}</Texto>
              </View>
            </View>
          ))}
        </View>
        {!gasto.borrado && (
          <Texto variante="leyenda" color={color.textoSecundario}>
            {bloqueo ? t(`detalle.bloqueado${bloqueo === 'unificado' ? 'Unificado' : 'Salio'}`)
              : editable ? t('detalle.ayuda') : t('detalle.soloCreador', { nombre: nombreMiembro(grupo, gasto.creadoPor, t) })}
          </Texto>
        )}
      </Seccion>

      <HojaInferior visible={confirmando} onCerrar={() => setConfirmando(false)} titulo={t('detalle.borrarTitulo', { descripcion: gasto.descripcion })} rol="alertdialog"
        pie={<>
          <Boton texto={t('detalle.borrar')} estilo="peligro" icono="trash-outline" anchoCompleto cargando={ocupado} onPress={borrar} />
          <Boton texto={t('comun.cancelar')} estilo="fantasma" anchoCompleto onPress={() => setConfirmando(false)} />
        </>}>
        <Texto>{t('detalle.borrarTexto')}</Texto>
      </HojaInferior>
    </Pantalla>
  );
}
