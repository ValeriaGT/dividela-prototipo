// Flujo C · Resumen del mes (se llega después del video recompensado y voluntario).
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { volver } from '../../../logica/navegacion';
import { useTranslation } from 'react-i18next';
import { Pantalla, BarraSuperior, Texto, Icono, Seccion, Cargando, EncabezadoMarca, Avatar, iconoCategoria, nombreCategoria, s } from '../../../componentes';
import { api } from '../../../servicios';
import { useMonto } from '../../../estado/moneda';
import { useConsulta } from '../../../estado/sesion';
import { nombreMes } from '../../../logica/formato';
import { nombreMiembro } from '../../../logica/miembros';
import { color, espacio, radio } from '../../../tema';

export default function Resumen() {
  const { id } = useLocalSearchParams();
  const { t, i18n } = useTranslation();
  const { fm } = useMonto();
  const mes = new Date().toISOString().slice(0, 7);
  const { datos } = useConsulta(async () => ({ grupo: await api.obtenerGrupo(id), r: await api.obtenerResumenMes(id, mes) }), [id]);
    return (
    <Pantalla barra={<BarraSuperior titulo={t('resumen.titulo')} onVolver={() => volver(`/grupo/${id}`)} />}>
      {!datos ? <Cargando /> : <>
        <EncabezadoMarca tono="azul" antetitulo={nombreMes(new Date().toISOString(), i18n.language)} titulo={datos.grupo.nombre} monto={fm(datos.r.total)}
          detalle={t('resumen.gastados', { n: datos.grupo.miembros.length, g: datos.r.cantidadGastos })} />
        <Seccion titulo={t('resumen.porCategoria')}>
          <View style={s.tarjeta}>
            {datos.r.porCategoria.map(({ categoria, monto }) => (
              <View key={categoria} style={{ gap: espacio[4] }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: espacio[8] }}>
                  <Icono nombre={iconoCategoria(categoria)} tam={20} color={color.textoSecundario} />
                  <Texto style={{ flex: 1 }}>{nombreCategoria(categoria, t)}</Texto>
                  <Texto variante="baseEnfasis">{fm(monto)}</Texto>
                </View>
                <View style={{ height: 8, borderRadius: radio.completo, backgroundColor: color.fondoSutil }}>
                  <View style={{ height: 8, borderRadius: radio.completo, width: `${Math.max(2, (monto / datos.r.total) * 100)}%`, backgroundColor: color.accionPrimaria }} />
                </View>
              </View>
            ))}
          </View>
        </Seccion>
        <Seccion titulo={t('resumen.quienPago')}>
          <View style={s.tarjeta}>
            {datos.r.porPersona.map(({ usuarioId, pagado }) => {
              const n = nombreMiembro(datos.grupo, usuarioId, t);
              return (
                <View key={usuarioId} style={{ flexDirection: 'row', alignItems: 'center', gap: espacio[12] }}>
                  <Avatar nombre={n} tam="s" /><Texto style={{ flex: 1 }}>{n}</Texto><Texto variante="baseEnfasis">{fm(pagado)}</Texto>
                </View>
              );
            })}
          </View>
        </Seccion>
      </>}
    </Pantalla>
  );
}
