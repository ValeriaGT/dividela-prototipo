// Flujo D · «Ya pagué». Se paga por fuera de la app; aquí solo se marca. Comprobante obligatorio para transferencias.
import { useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { volver } from '../../../logica/navegacion';
import { useTranslation } from 'react-i18next';
import { Pantalla, BarraSuperior, Texto, Boton, CampoMonto, ControlSegmentado, SubirComprobante, Seccion, Avatar, useAviso, s } from '../../../componentes';
import { View } from 'react-native';
import { api, CODIGOS_ERROR } from '../../../servicios';
import { useMonto, ProveedorMoneda } from '../../../estado/moneda';
import { useConsulta } from '../../../estado/sesion';
import { useAvisosTelefono } from '../../../estado/avisos';
import { leerMonto, montoATexto } from '../../../logica/formato';
import { nombreMiembro } from '../../../logica/miembros';
import { color, espacio } from '../../../tema';

// En grupos con varias monedas (flujo G) la deuda llega con la moneda de quien cobra.
export default function SaldarConMoneda() {
  const { moneda } = useLocalSearchParams();
  return <ProveedorMoneda moneda={moneda || undefined}><Saldar /></ProveedorMoneda>;
}

function Saldar() {
  const { id, para, monto: montoInicial } = useLocalSearchParams();
  const { t, i18n } = useTranslation();
  const { fm, moneda } = useMonto();
  const { moneda: monedaParam } = useLocalSearchParams();
  const aviso = useAviso();
  const { pedirAvisos } = useAvisosTelefono();
  const { datos: grupo } = useConsulta(() => api.obtenerGrupo(id), [id]);
  // null = todavía no lo tocó: se muestra lo que debe, con el decimal del idioma ya cargado.
  const [montoEscrito, setMontoTxt] = useState(null);
  const montoTxt = montoEscrito ?? montoATexto(Number(montoInicial ?? 0), i18n.language);
  const [metodo, setMetodo] = useState('transferencia');
  const [comprobante, setComprobante] = useState(null);
  const [intento, setIntento] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const nombre = grupo ? nombreMiembro(grupo, para, t) : ''; // puede ser alguien que ya salió (flujo K)
  const monto = leerMonto(montoTxt);
  const deuda = Number(montoInicial ?? 0);
  // No se puede marcar más de lo que se debe: si la otra persona lo confirma, los saldos quedarían al revés.
  const pasaDeuda = deuda > 0 && monto > deuda;
  const receptorEnGrupo = grupo?.miembros.some((m) => m.id === para);
  const faltaComprobante = intento && metodo === 'transferencia' && !comprobante;

  const marcar = async () => {
    setIntento(true);
    if (monto <= 0 || pasaDeuda || (metodo === 'transferencia' && !comprobante)) return;
    setOcupado(true);
    try {
      const pago = await api.registrarPago({ grupoId: id, para, monto, metodo, comprobanteUri: metodo === 'transferencia' ? comprobante : undefined, moneda: monedaParam ? moneda : undefined });
      const pendiente = pago.estado === 'por_confirmar';
      aviso(t(pendiente ? 'saldar.enviado' : 'saldar.registrado', { nombre }));
      volver(`/grupo/${id}`);
      if (pendiente) setTimeout(() => pedirAvisos('pago', { nombre }), 1200);
    } catch (e) {
      aviso(e.codigo === CODIGOS_ERROR.FALTA_COMPROBANTE ? t('saldar.faltaComprobante') : t('comun.errorGenerico'), { tipo: 'error' });
    } finally { setOcupado(false); }
  };

  return (
    <Pantalla barra={<BarraSuperior titulo={t('saldar.titulo')} onVolver={() => volver(`/grupo/${id}`)} />}
      pie={<Boton texto={t(receptorEnGrupo === false ? 'saldar.confirmarSinReceptor' : 'saldar.confirmar')} onPress={marcar} cargando={ocupado} deshabilitado={!grupo} anchoCompleto />}>
      <View style={[s.tarjeta, { flexDirection: 'row', alignItems: 'center' }]}>
        <Avatar nombre={nombre} />
        <View style={{ flex: 1 }}>
          <Texto variante="pequeno" color={color.textoSecundario}>{t('saldar.leDebes', { nombre })}</Texto>
          <Texto variante="montoMediano" color={color.balanceDebes}>{fm(Number(montoInicial ?? 0))}</Texto>
        </View>
      </View>
      <Texto variante="pequeno" color={color.textoSecundario}>{t('saldar.texto')}</Texto>
      <CampoMonto etiqueta={t('saldar.monto')} valor={montoTxt} onCambio={setMontoTxt} error={intento && monto <= 0 ? t('gasto.montoError') : pasaDeuda ? t('saldar.montoMayor', { monto: fm(deuda) }) : null} />
      <Seccion titulo={t('saldar.metodo')} style={{ gap: espacio[8] }}>
        <ControlSegmentado etiqueta={t('saldar.metodo')} valor={metodo} onCambio={setMetodo}
          opciones={[{ valor: 'transferencia', etiqueta: t('saldar.transferencia') }, { valor: 'efectivo', etiqueta: t('saldar.efectivo') }]} />
      </Seccion>
      {metodo === 'transferencia' && <SubirComprobante uri={comprobante} onCambio={setComprobante} error={faltaComprobante} />}
    </Pantalla>
  );
}
