// Flujo E · Recordar un pago con tono neutral: notificación de la app, WhatsApp o SMS. Sin datos bancarios ni enlaces de pago.
import { useState } from 'react';
import { View, Pressable, Linking, Platform } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { volver } from '../../../logica/navegacion';
import { useTranslation } from 'react-i18next';
import { Pantalla, BarraSuperior, Texto, Boton, Icono, Ayuda, AvisoRecordatorio, useAviso, s } from '../../../componentes';
import { api, CODIGOS_ERROR } from '../../../servicios';
import { formatearMonto, formatearFecha } from '../../../logica/formato';
import { todosLosMiembros, nombreMiembro } from '../../../logica/miembros';
import { useMonto, ProveedorMoneda } from '../../../estado/moneda';
import { useConsulta } from '../../../estado/sesion';
import { color, espacio } from '../../../tema';

const CANALES = [['app', 'notifications-outline'], ['whatsapp', 'logo-whatsapp'], ['sms', 'chatbox-outline']];

// En grupos con varias monedas (flujo G) la deuda llega con la moneda de quien cobra.
export default function RecordarConMoneda() {
  const { moneda } = useLocalSearchParams();
  return <ProveedorMoneda moneda={moneda || undefined}><Recordar /></ProveedorMoneda>;
}

function Recordar() {
  const { id, para, monto } = useLocalSearchParams();
  const { t, i18n } = useTranslation();
  const { fm, moneda } = useMonto();
  const aviso = useAviso();
  const { datos: grupo } = useConsulta(() => api.obtenerGrupo(id), [id]);
  // Uno por persona al mes: si ya se envió, se dice antes de que la persona elija canal (no después de tocar «Enviar»).
  const { datos: yaEnviado } = useConsulta(() => api.ultimoRecordatorioCobro({ grupoId: id, para }), [id, para]);
  const [canalElegido, setCanal] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState(null);
  // Flujo K: también se le puede cobrar a quien ya salió del grupo; como ya no recibe avisos de la app, solo por WhatsApp o SMS.
  const persona = grupo ? todosLosMiembros(grupo).find((m) => m.id === para) : null;
  const canales = persona?.salio ? CANALES.filter(([c]) => c !== 'app') : CANALES;
  const canal = canalElegido ?? canales[0][0];
  const nombreP = persona ? (persona.eliminado ? '' : persona.nombre) : '';
  const idiomaP = persona?.idioma ?? i18n.language;
  const montoTxt = fm(Number(monto));
  // El mensaje va en el idioma de quien lo recibe.
  // Quien ya no está en el grupo no puede marcarlo en la app: el mensaje no se lo pide.
  const claveMensaje = !persona?.salio ? 'recordar.mensaje' : nombreP ? 'recordar.mensajeFuera' : 'recordar.mensajeFueraSinNombre';
  const mensaje = persona ? t(claveMensaje, { lng: idiomaP, nombre: nombreP, grupo: grupo.nombre, monto: formatearMonto(Number(monto), idiomaP, moneda) }) : '';

  const enviar = async () => {
    setOcupado(true); setError(null);
    try {
      await api.enviarRecordatorioCobro({ grupoId: id, para, monto: Number(monto), canal });
      if (canal === 'whatsapp') await Linking.openURL(`https://wa.me/?text=${encodeURIComponent(mensaje)}`);
      if (canal === 'sms') await Linking.openURL(`sms:${Platform.OS === 'ios' ? '&' : '?'}body=${encodeURIComponent(mensaje)}`);
      aviso(t('recordar.ok'));
      volver(`/grupo/${id}`);
    } catch (e) {
      setError(e.codigo === CODIGOS_ERROR.RECORDATORIO_YA_ENVIADO ? t('recordar.yaEnviado') : t('comun.errorGenerico'));
    } finally { setOcupado(false); }
  };

  return (
    <Pantalla barra={<BarraSuperior titulo={t('recordar.titulo')} onVolver={() => volver(`/grupo/${id}`)} />}
      pie={<>{error && <Ayuda texto={error} error />}
        {yaEnviado && <Ayuda texto={t('recordar.yaEnviadoEl', { fecha: formatearFecha(yaEnviado.enviadoEn, i18n.language) })} />}
        <Boton texto={t('recordar.enviar')} onPress={enviar} cargando={ocupado} deshabilitado={!persona || !!yaEnviado} anchoCompleto /></>}>
      <Texto color={color.textoSecundario}>{t('recordar.texto', { nombre: grupo ? nombreMiembro(grupo, para, t) : '', monto: montoTxt })}</Texto>
      <View accessibilityRole="radiogroup" style={{ gap: espacio[8] }}>
        {canales.map(([c, ic]) => {
          const sel = canal === c;
          return (
            <Pressable key={c} onPress={() => setCanal(c)} accessibilityRole="radio" accessibilityState={{ selected: sel }}
              style={[s.tarjeta, { flexDirection: 'row', alignItems: 'center', borderWidth: sel ? 2 : 1, borderColor: sel ? color.accionPrimaria : color.bordeSutil, backgroundColor: sel ? color.accionSecundaria : color.fondoSuperficie }]}>
              <Icono nombre={ic} color={sel ? color.accionSecundariaTexto : color.textoPrincipal} />
              <View style={{ flex: 1 }}>
                <Texto variante="baseEnfasis">{t(`recordar.${c}`)}</Texto>
                <Texto variante="pequeno" color={color.textoSecundario}>{t(`recordar.${c}Desc`)}</Texto>
              </View>
              {sel && <Icono nombre="checkmark-circle" color={color.accionPrimaria} />}
            </Pressable>
          );
        })}
      </View>
      {persona && <AvisoRecordatorio titulo={nombreMiembro(grupo, para, t)} texto={mensaje} />}
      <Texto variante="leyenda" color={color.textoSecundario}>{t('recordar.unoPorMes')}</Texto>
    </Pantalla>
  );
}
