// Flujo O · Conectar la cuenta con el bot de Telegram. Igual que la app original (pedido de Valeria):
// solo Premium; la app genera un código de un solo uso que vale 10 minutos; «Abrir Telegram» abre t.me/DividelaBot?start=CÓDIGO
// y el bot ya sabe quién escribe. Para desconectarla se le envía /unlink al bot.
// En la app real, la pantalla escucha cuándo el bot consumió el código (subscribeToLinkStatus); aquí se simula con un botón de demo.
import { useEffect, useState } from 'react';
import { View, Linking } from 'react-native';
import { router } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { useTranslation } from 'react-i18next';
import { Pantalla, BarraSuperior, Texto, Boton, Seccion, Cargando, Icono, TarjetaPremium, useAviso, s } from '../componentes';
import { api, CODIGOS_ERROR } from '../servicios';
import { useConsulta, useSesion } from '../estado/sesion';
import { volver } from '../logica/navegacion';
import { color, espacio, radio } from '../tema';

const BOT = 'DividelaBot';
const EJEMPLOS = ['ejemplo1', 'ejemplo2', 'ejemplo3', 'ejemploFoto'];

/** Minutos y segundos que le quedan al código. */
function useRestante(expiraEn) {
  const [ahora, setAhora] = useState(Date.now());
  useEffect(() => {
    if (!expiraEn) return undefined;
    const id = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(id);
  }, [expiraEn]);
  if (!expiraEn) return null;
  const ms = Math.max(0, Date.parse(expiraEn) - ahora);
  return { vencido: ms === 0, texto: `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}` };
}

export default function Telegram() {
  const { t } = useTranslation();
  const { usuario, entrar } = useSesion();
  const aviso = useAviso();
  const { datos: ajustes, cargando } = useConsulta(() => api.obtenerAjustesCuenta(), [usuario?.id]);
  const [codigo, setCodigo] = useState(null); // { codigo, expiraEn }
  const [ocupado, setOcupado] = useState(null);
  const restante = useRestante(codigo?.expiraEn);
  const barra = <BarraSuperior titulo={t('telegram.titulo')} onVolver={() => volver('/cuenta')} />;
  if (!usuario) return null;
  if (cargando) return <Pantalla barra={barra}><Cargando /></Pantalla>;

  const generar = async () => {
    setOcupado('generar');
    try { setCodigo(await api.generarCodigoTelegram()); }
    catch { aviso(t('comun.errorGenerico'), { tipo: 'error' }); } finally { setOcupado(null); }
  };
  const copiar = async () => { await Clipboard.setStringAsync(codigo.codigo); aviso(t('telegram.copiado')); };
  const abrirBot = (c) => Linking.openURL(c ? `https://t.me/${BOT}?start=${c}` : `https://t.me/${BOT}`)
    .catch(() => aviso(t('telegram.sinTelegram'), { tipo: 'error' }));
  // Demo: hace lo que haría el bot al recibir «/start CÓDIGO».
  const simularBot = async () => {
    setOcupado('demo');
    try { entrar(await api.demo.simularBotTelegram(codigo.codigo)); setCodigo(null); aviso(t('telegram.conectadoOk')); }
    catch (e) { aviso(t(e.codigo === CODIGOS_ERROR.CODIGO_VENCIDO ? 'telegram.vencido' : 'comun.errorGenerico'), { tipo: 'error' }); }
    finally { setOcupado(null); }
  };

  // Sin Premium: la función se ve, pero se desbloquea con Premium (como en la original y en Agregar gasto).
  if (!usuario.premium) {
    return (
      <Pantalla barra={barra}>
        <Texto variante="h2">{t('telegram.conectarTitulo')}</Texto>
        <Texto color={color.textoSecundario}>{t('telegram.texto')}</Texto>
        <TarjetaPremium activo={false} onObtener={() => router.push('/premium')} />
      </Pantalla>
    );
  }

  if (ajustes?.telegram) {
    return (
      <Pantalla barra={barra} pie={<Boton texto={t('gasto.telegramAbrir')} icono="paper-plane-outline" onPress={() => abrirBot()} anchoCompleto />}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: espacio[12] }}>
          <Icono nombre="checkmark-circle" tam={32} color={color.estadoExito} />
          <Texto variante="h2" style={{ flex: 1 }}>{t('telegram.conectadoTitulo')}</Texto>
        </View>
        <Texto color={color.textoSecundario}>{t('telegram.conectadoTexto')}</Texto>
        <Seccion titulo={t('telegram.ejemplosTitulo')}>
          <View style={[s.tarjeta, { gap: espacio[8] }]}>
            {EJEMPLOS.map((k) => <Texto key={k}>{`· ${t(`telegram.${k}`)}`}</Texto>)}
          </View>
        </Seccion>
        <Texto variante="pequeno" color={color.textoSecundario}>{t('telegram.desconectar')}</Texto>
        <CajaDemo>
          <Boton texto={t('telegram.demoDesconectar')} estilo="fantasma" icono="unlink-outline"
            onPress={async () => { entrar(await api.demo.simularDesvincularTelegram()); }} />
        </CajaDemo>
      </Pantalla>
    );
  }

  return (
    <Pantalla barra={barra}>
      <Texto variante="h2">{t('telegram.conectarTitulo')}</Texto>
      <Texto color={color.textoSecundario}>{t('telegram.texto')}</Texto>
      {!codigo || restante?.vencido ? (
        <>
          {restante?.vencido && <Texto color={color.estadoError}>{t('telegram.vencido')}</Texto>}
          <Boton texto={t(restante?.vencido ? 'telegram.otroCodigo' : 'telegram.generar')} icono="key-outline" onPress={generar}
            cargando={ocupado === 'generar'} anchoCompleto />
        </>
      ) : (
        <>
          <View style={[s.tarjeta, { alignItems: 'center', gap: espacio[8] }]}>
            <Texto variante="etiqueta" color={color.textoSecundario}>{t('telegram.tuCodigo')}</Texto>
            {/* Separado por letras para el lector de pantalla: se dicta carácter por carácter. */}
            <Texto variante="h1" accessibilityLabel={codigo.codigo.split('').join(' ')}
              style={{ letterSpacing: 4, paddingVertical: espacio[8], paddingHorizontal: espacio[16], borderRadius: radio.m, backgroundColor: color.fondoSutil }}>
              {codigo.codigo}
            </Texto>
            <Texto variante="pequeno" color={color.textoSecundario} accessibilityLiveRegion="polite">{t('telegram.vence', { tiempo: restante?.texto })}</Texto>
            {/* Uno debajo del otro: lado a lado, «Abrir Telegram» se parte en dos líneas en un Android de 360 dp. */}
            <View style={{ gap: espacio[8], alignSelf: 'stretch' }}>
              <Boton texto={t('telegram.abrir')} icono="paper-plane-outline" onPress={() => abrirBot(codigo.codigo)} anchoCompleto />
              <Boton texto={t('telegram.copiar')} estilo="secundario" icono="copy-outline" onPress={copiar} anchoCompleto />
            </View>
          </View>
          <Texto variante="pequeno" color={color.textoSecundario}>{t('telegram.pista', { codigo: codigo.codigo })}</Texto>
          <CajaDemo>
            <Boton texto={t('telegram.demoBot')} estilo="secundario" icono="chatbubble-ellipses-outline" onPress={simularBot} cargando={ocupado === 'demo'} />
          </CajaDemo>
        </>
      )}
    </Pantalla>
  );
}

/** Herramientas del prototipo: no van en la app real. */
function CajaDemo({ children }) {
  const { t } = useTranslation();
  return (
    <View style={{ gap: espacio[8], padding: espacio[16], borderRadius: 16, borderWidth: 1.5, borderStyle: 'dashed', borderColor: color.bordeControl }}>
      <Texto variante="etiqueta" color={color.textoSecundario}>{t('cuenta.demo')}</Texto>
      {children}
    </View>
  );
}
