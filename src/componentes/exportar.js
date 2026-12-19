// Flujo K · Hoja «Enviar gastos y saldos»: PDF o correo, de uno o varios grupos.
// Se abre desde «Más opciones» del grupo, al salir del grupo y al eliminar la cuenta.
import { useEffect, useRef, useState } from 'react';
import { Platform, Linking } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { useTranslation } from 'react-i18next';
import { api } from '../servicios';
import { resumenGrupo, documentoGastos } from '../logica/exportar';
import { color } from '../tema';
import { Texto, Boton } from './base';
import { HojaInferior, useAviso } from './sistema';

async function cargarGrupos(ids) {
  return Promise.all(ids.map(async (id) => {
    const [grupo, gastos, pagos, unificaciones] = await Promise.all([api.obtenerGrupo(id), api.listarGastos(id), api.listarPagos(id), api.listarUnificaciones(id)]);
    return { grupo, gastos, pagos, unificaciones };
  }));
}

export function HojaExportar({ visible, onCerrar, grupoIds }) {
  const { t, i18n } = useTranslation();
  const aviso = useAviso();
  const avisoRef = useRef(aviso);
  avisoRef.current = aviso;
  const [doc, setDoc] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const clave = (grupoIds ?? []).join(',');

  // Se arma al abrir la hoja, para que el toque en «Descargar PDF» abra la ventana en el mismo gesto (en web, si no, el navegador la bloquea).
  useEffect(() => {
    if (!visible || !clave) return undefined;
    let vivo = true;
    setDoc(null);
    cargarGrupos(clave.split(','))
      .then((datos) => { if (vivo) setDoc(documentoGastos(datos.map((d) => resumenGrupo(d, t, i18n.language)), t, i18n.language)); })
      .catch(() => { if (vivo) avisoRef.current(t('comun.errorGenerico'), { tipo: 'error' }); });
    return () => { vivo = false; };
  }, [visible, clave, t, i18n.language]);

  const pdf = async () => {
    if (!doc) return;
    if (Platform.OS === 'web') {
      // En web, expo-print imprime la página actual: se abre el documento aparte y se imprime («Guardar como PDF»).
      const w = window.open('', '_blank');
      if (!w) { aviso(t('comun.errorGenerico'), { tipo: 'error' }); return; }
      w.document.write(doc.html); w.document.close(); w.focus(); setTimeout(() => w.print(), 300);
      return;
    }
    setOcupado(true);
    try {
      const { uri } = await Print.printToFileAsync({ html: doc.html });
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: doc.asunto });
    } catch { aviso(t('comun.errorGenerico'), { tipo: 'error' }); } finally { setOcupado(false); }
  };

  // Prototipo: abre el correo con el resumen en el texto. En la app real, el PDF puede ir adjunto (expo-mail-composer o el backend).
  const correo = () => doc && Linking.openURL(`mailto:?subject=${encodeURIComponent(doc.asunto)}&body=${encodeURIComponent(doc.texto)}`);

  return (
    <HojaInferior visible={visible} onCerrar={onCerrar} titulo={t('exportar.titulo')} rol="dialog"
      pie={<>
        <Boton texto={t('exportar.pdf')} icono="document-text-outline" anchoCompleto cargando={!doc || ocupado} onPress={pdf} />
        <Boton texto={t('exportar.correo')} estilo="contorno" icono="mail-outline" anchoCompleto deshabilitado={!doc} onPress={correo} />
        <Boton texto={t('comun.cerrar')} estilo="fantasma" anchoCompleto onPress={onCerrar} />
      </>}>
      <Texto color={color.textoSecundario}>{t('exportar.texto')}</Texto>
    </HojaInferior>
  );
}
