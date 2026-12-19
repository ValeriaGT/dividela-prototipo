// Flujo A · Unirse con código (además del enlace).
import { useState } from 'react';
import { router } from 'expo-router';
import { volver } from '../../logica/navegacion';
import { useTranslation } from 'react-i18next';
import { Pantalla, BarraSuperior, Texto, Boton, CodigoGrupo } from '../../componentes';
import { api, CODIGOS_ERROR } from '../../servicios';
import { color } from '../../tema';

export default function Unirse() {
  const { t } = useTranslation();
  const [codigo, setCodigo] = useState('');
  const [error, setError] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const ver = async () => {
    setOcupado(true); setError(null);
    try { await api.vistaPreviaCodigo(codigo); router.push(`/unirse/${codigo}`); }
    catch (e) { setError(e.codigo === CODIGOS_ERROR.CODIGO_INVALIDO ? t('codigo.invalido') : t('comun.errorGenerico')); }
    finally { setOcupado(false); }
  };
  return (
    <Pantalla barra={<BarraSuperior titulo={t('codigo.titulo')} onVolver={() => volver('/bienvenida')} />}
      pie={<Boton texto={t('codigo.ver')} onPress={ver} deshabilitado={codigo.length < 6} cargando={ocupado} anchoCompleto />}>
      <Texto color={color.textoSecundario}>{t('codigo.texto')}</Texto>
      <CodigoGrupo valor={codigo} onCambio={(v) => { setCodigo(v); setError(null); }} error={error} etiqueta={t('codigo.etiqueta')} ayuda={t('codigo.ayuda')} />
      <Texto variante="leyenda" color={color.textoSecundario}>Prueba: K7P4QX</Texto>
    </Pantalla>
  );
}
