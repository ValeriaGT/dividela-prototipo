// Flujo D · «Ya pagué». Se paga por fuera de la app; aquí solo se marca. Comprobante obligatorio para transferencias.
import { useEffect, useRef, useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { volver } from '../../../logica/navegacion';
import { useTranslation } from 'react-i18next';
import { Pantalla, BarraSuperior, Texto, Boton, CampoMonto, ControlSegmentado, SubirComprobante, Seccion, Avatar, Cargando, EstadoError, EstadoVacio, useAviso, s } from '../../../componentes';
import { PieGuardado } from '../../../componentes/guardado';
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
  const { id, para, moneda: monedaParam, monto: montoInicial } = useLocalSearchParams();
  const { t, i18n } = useTranslation();
  const { fm, moneda } = useMonto();
  const aviso = useAviso();
  const { pedirAvisos } = useAvisosTelefono();
  const { datos, cargando, error, recargar } = useConsulta(async () => {
    const [grupo, saldo] = await Promise.all([api.obtenerGrupo(id), api.obtenerSaldoParaPago(id, para, monedaParam)]);
    return { grupo, saldo };
  }, [id, para, monedaParam]);
  const grupo = datos?.grupo;
  const deuda = datos?.saldo.monto ?? 0;
  // null = todavía no lo tocó: se muestra lo que debe, con el decimal del idioma ya cargado.
  const [montoEscrito, setMontoTxt] = useState(null);
  const sugerido = Number(montoInicial);
  const montoTxt = montoEscrito ?? montoATexto(sugerido > 0 ? Math.min(sugerido, deuda) : deuda, i18n.language);
  const [metodo, setMetodo] = useState('transferencia');
  const [comprobante, setComprobante] = useState(null);
  const [intento, setIntento] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [errorEnvio, setErrorEnvio] = useState(null);
  const enviando = useRef(false);
  const montado = useRef(false);
  useEffect(() => {
    montado.current = true;
    return () => { montado.current = false; };
  }, []);
  const editar = (setter) => (valor) => {
    if (enviando.current) return;
    setter(valor);
    setErrorEnvio(null);
  };
  const nombre = grupo ? nombreMiembro(grupo, para, t) : ''; // puede ser alguien que ya salió (flujo K)
  const monto = /^\s*[-−]/.test(montoTxt) ? 0 : leerMonto(montoTxt);
  // No se puede marcar más de lo que se debe: si la otra persona lo confirma, los saldos quedarían al revés.
  const pasaDeuda = monto > deuda;
  const receptorEnGrupo = grupo?.miembros.some((m) => m.id === para);
  const faltaComprobante = intento && metodo === 'transferencia' && !comprobante;

  const marcar = async () => {
    setIntento(true);
    setErrorEnvio(null);
    if (enviando.current || monto <= 0 || pasaDeuda || (metodo === 'transferencia' && !comprobante)) return;
    enviando.current = true;
    setOcupado(true);
    try {
      const pago = await api.registrarPago({ grupoId: id, para, monto, metodo, comprobanteUri: metodo === 'transferencia' ? comprobante : undefined, moneda: monedaParam ? moneda : undefined });
      if (!montado.current) return;
      const pendiente = pago.estado === 'por_confirmar';
      aviso(t(pendiente ? 'saldar.enviado' : 'saldar.registrado', { nombre }));
      volver(`/grupo/${id}`);
      if (pendiente) setTimeout(() => pedirAvisos('pago', { nombre }), 1200);
    } catch (e) {
      if (!montado.current) return;
      if (e.codigo === CODIGOS_ERROR.PAGO_EXCEDE_SALDO) {
        setErrorEnvio('saldar.saldoCambio');
        recargar();
      } else setErrorEnvio(e.codigo === CODIGOS_ERROR.FALTA_COMPROBANTE ? 'saldar.faltaComprobante'
        : e.codigo === CODIGOS_ERROR.SIN_CONEXION ? 'guardado.sinConexion' : 'guardado.noSeGuardo');
    } finally {
      enviando.current = false;
      if (montado.current) setOcupado(false);
    }
  };

  const regresar = () => { if (!enviando.current) volver(`/grupo/${id}`); };
  const barra = <BarraSuperior titulo={t('saldar.titulo')} onVolver={regresar} />;
  if (cargando || error) {
    return <Pantalla barra={barra}>{error ? <EstadoError error={error} onReintentar={recargar} /> : <Cargando />}</Pantalla>;
  }
  if (!deuda) {
    return (
      <Pantalla barra={barra}>
        <EstadoVacio icono="checkmark-circle-outline" titulo={t('saldar.sinSaldo')} texto={t('saldar.sinSaldoTexto')}
          accion={<Boton texto={t('saldar.volverGrupo')} onPress={regresar} />} />
      </Pantalla>
    );
  }

  return (
    <Pantalla barra={barra}
      pie={<PieGuardado texto={t(receptorEnGrupo === false ? 'saldar.confirmarSinReceptor' : 'saldar.confirmar')} onPress={marcar} ocupado={ocupado}
        mensaje={errorEnvio ? t(errorEnvio) : intento && (monto <= 0 || pasaDeuda || faltaComprobante) ? t('guardado.revisarCampos') : null}
        reintentar={errorEnvio === 'guardado.sinConexion' || errorEnvio === 'guardado.noSeGuardo'} />}>
      <View style={[s.tarjeta, { flexDirection: 'row', alignItems: 'center' }]}>
        <Avatar nombre={nombre} />
        <View style={{ flex: 1 }}>
          <Texto variante="pequeno" color={color.textoSecundario}>{t('saldar.leDebes', { nombre })}</Texto>
          <Texto variante="montoMediano" color={color.balanceDebes}>{fm(deuda)}</Texto>
        </View>
      </View>
      <Texto variante="pequeno" color={color.textoSecundario}>{t('saldar.texto')}</Texto>
      <CampoMonto etiqueta={t('saldar.monto')} valor={montoTxt} onCambio={editar(setMontoTxt)} error={intento && monto <= 0 ? t('gasto.montoError') : pasaDeuda ? t('saldar.montoMayor', { monto: fm(deuda) }) : null} />
      <Seccion titulo={t('saldar.metodo')} style={{ gap: espacio[8] }}>
        <ControlSegmentado etiqueta={t('saldar.metodo')} valor={metodo} onCambio={editar(setMetodo)}
          opciones={[{ valor: 'transferencia', etiqueta: t('saldar.transferencia') }, { valor: 'efectivo', etiqueta: t('saldar.efectivo') }]} />
      </Seccion>
      {metodo === 'transferencia' && <SubirComprobante uri={comprobante} onCambio={editar(setComprobante)} error={faltaComprobante} />}
    </Pantalla>
  );
}
