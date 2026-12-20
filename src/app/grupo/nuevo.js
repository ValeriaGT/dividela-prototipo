// Flujo A · Crear un grupo y elegir el tipo (piso, hogar, amigos, pareja).
import { useRef, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pantalla, BarraSuperior, Texto, Boton, CampoTexto, TarjetaTipoGrupo, SelectorMoneda, Seccion, useAviso } from '../../componentes';
import { useSesion } from '../../estado/sesion';
import { api } from '../../servicios';
import { color, espacio } from '../../tema';

export default function NuevoGrupo() {
  const { t } = useTranslation();
  const [tipo, setTipo] = useState('piso');
  const { usuario } = useSesion();
  // Si la persona no elige, vale su moneda por defecto (que puede llegar después del primer render).
  const [elegida, setMoneda] = useState(null);
  const moneda = elegida ?? usuario?.moneda ?? 'INR';
  const [nombre, setNombre] = useState('');
  const [intento, setIntento] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const guardando = useRef(false);
  const aviso = useAviso();
  const crear = async () => {
    setIntento(true);
    if (guardando.current || !nombre.trim()) return;
    guardando.current = true;
    setOcupado(true);
    try {
      const g = await api.crearGrupo({ nombre, tipo, moneda });
      router.replace(`/grupo/${g.id}/invitar?nuevo=1`);
    } catch {
      aviso(t('comun.errorGenerico'), { tipo: 'error' });
    } finally {
      guardando.current = false;
      setOcupado(false);
    }
  };
  return (
    <Pantalla barra={<BarraSuperior titulo={t('crearGrupo.titulo')} onVolver={() => (router.canGoBack() ? router.back() : router.replace('/grupos'))} />}
      pie={<Boton texto={t('crearGrupo.crear')} onPress={crear} cargando={ocupado} anchoCompleto />}>
      <Seccion titulo={t('crearGrupo.tipo')}>
        <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espacio[12] }}>
          {['piso', 'hogar', 'amigos', 'pareja'].map((x) => <TarjetaTipoGrupo key={x} tipo={x} seleccionado={tipo === x} onPress={() => setTipo(x)} />)}
        </View>
        <Texto variante="leyenda" color={color.textoSecundario}>{t('crearGrupo.supuesto')}</Texto>
      </Seccion>
      <CampoTexto etiqueta={t('crearGrupo.nombre')} placeholder={t('crearGrupo.nombreEjemplo')} value={nombre} onChangeText={setNombre}
        error={intento && !nombre.trim() ? t('crearGrupo.nombreError') : null} />
      <Seccion titulo={t('crearGrupo.moneda')}>
        <Texto variante="pequeno" color={color.textoSecundario}>{t('crearGrupo.monedaAyuda')}</Texto>
        <SelectorMoneda etiqueta={t('crearGrupo.moneda')} valor={moneda} onCambio={setMoneda} />
      </Seccion>
    </Pantalla>
  );
}
