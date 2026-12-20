// Lista de grupos con el balance de cada uno.
import { View, Pressable } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pantalla, BarraSuperior, Texto, Boton, Icono, EstadoVacio, EstadoError, Cargando, CampanaAvisos, ICONO_TIPO, s } from '../../componentes';
import { useSinLeer } from '../../estado/avisos';
import { api } from '../../servicios';
import { useConsulta, useSesion } from '../../estado/sesion';
import { saldosNetos, deudasSimplificadas, deudasDisponibles, saldoDeDeudas, pagosPorConfirmarPorMoneda } from '../../logica/balances';
import { esMultimoneda, saldoPorMoneda, totalAproximado } from '../../logica/cambio';
import { formatearMonto } from '../../logica/formato';
import { color, espacio } from '../../tema';

async function gruposConBalance(uid, monedaPersona) {
  const [grupos, cambioHoy] = await Promise.all([api.listarGrupos(), api.obtenerCambioHoy()]);
  return Promise.all(grupos.map(async (g) => {
    const [gastos, pagos, unificaciones] = await Promise.all([api.listarGastos(g.id), api.listarPagos(g.id), api.listarUnificaciones(g.id)]);
    const porConfirmar = pagosPorConfirmarPorMoneda(pagos, uid, g.moneda);
    if (!esMultimoneda(g, gastos, unificaciones)) {
      const deudas = deudasSimplificadas(saldosNetos(g.miembros, gastos, pagos));
      const disponibles = deudasDisponibles(deudas, pagos, g.moneda);
      return { ...g, neto: saldoDeDeudas(disponibles, uid), porConfirmar };
    }
    const porMoneda = saldoPorMoneda(uid, { grupo: g, gastos, pagos, unificaciones }, { soloDisponible: true });
    return { ...g, neto: totalAproximado(porMoneda, monedaPersona, cambioHoy), porConfirmar, monedaVista: monedaPersona, aprox: true };
  }));
}

export default function Grupos() {
  const { t, i18n } = useTranslation();
  const { usuario } = useSesion();
  const { datos, cargando, lento, error, recargar } = useConsulta(() => gruposConBalance(usuario?.id, usuario?.moneda ?? 'INR'), [usuario?.id, usuario?.moneda]);
  const sinLeer = useSinLeer();
  const barra = <BarraSuperior titulo={t('grupos.titulo')} principal
    derecha={<CampanaAvisos cantidad={sinLeer} onPress={() => router.push('/notificaciones')} />} />;
  const crear = () => router.push('/grupo/nuevo');
  const unirme = () => router.push('/unirse');
  if (cargando || error) return <Pantalla barra={barra}>{error ? <EstadoError error={error} onReintentar={recargar} /> : <Cargando lento={lento} />}</Pantalla>;
  if (datos.length === 0) {
    return (
      <Pantalla barra={barra}>
        <EstadoVacio ilustracion="sinGrupos" titulo={t('grupos.vacioTitulo')} texto={t('grupos.vacioTexto')}
          accion={<View style={{ gap: espacio[8] }}>
            <Boton texto={t('grupos.crearPrimero')} icono="add" onPress={crear} anchoCompleto />
            <Boton texto={t('grupos.unirme')} estilo="contorno" onPress={unirme} anchoCompleto />
          </View>} />
      </Pantalla>
    );
  }
  return (
    <Pantalla barra={barra}>
      {datos?.map((g) => {
        const pendientes = Object.entries(g.porConfirmar);
        const [etq, col] = g.neto > 0 ? [t('balance.porCobrar'), color.balanceTeDeben]
          : g.neto < 0 ? [t('balance.porPagar'), color.balanceDebes]
          : [t(pendientes.length ? 'balance.sinSaldoDisponible' : 'balance.alDia'), color.balanceSaldado];
        return (
          <Pressable key={g.id} onPress={() => router.push(`/grupo/${g.id}`)} accessibilityRole="button" style={[s.tarjeta, { flexDirection: 'row', alignItems: 'center' }]}>
            <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: color.fondoMarca, alignItems: 'center', justifyContent: 'center' }}>
              <Icono nombre={ICONO_TIPO[g.tipo]} color={color.accionSecundariaTexto} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Texto variante="baseEnfasis" numberOfLines={1}>{g.nombre}</Texto>
              <Texto variante="pequeno" color={color.textoSecundario}>{t(`tipos.${g.tipo}.nombre`)} · {t('invitacion.miembros', { count: g.miembros.length })}</Texto>
            </View>
            <View style={{ alignItems: 'flex-end', maxWidth: '50%' }}>
              <Texto variante="leyenda" color={col} style={{ textAlign: 'right' }}>{etq}</Texto>
              {g.neto !== 0 && <Texto variante="baseEnfasis" color={col} style={{ textAlign: 'right' }}>{g.aprox ? '≈ ' : ''}{formatearMonto(Math.abs(g.neto), i18n.language, g.monedaVista ?? g.moneda)}</Texto>}
              {pendientes.map(([moneda, monto]) => (
                <Texto key={moneda} variante="leyenda" color={color.balancePorConfirmar} style={{ textAlign: 'right' }}>
                  {t('balance.porConfirmar', { monto: formatearMonto(monto, i18n.language, moneda) })}
                </Texto>
              ))}
            </View>
          </Pressable>
        );
      })}
      <View style={{ flexDirection: 'row', gap: espacio[8], flexWrap: 'wrap' }}>
        <Boton texto={t('grupos.crear')} icono="add" estilo="secundario" onPress={crear} style={{ flexGrow: 1 }} />
        <Boton texto={t('grupos.unirme')} icono="keypad-outline" estilo="fantasma" onPress={unirme} style={{ flexGrow: 1 }} />
      </View>
    </Pantalla>
  );
}
