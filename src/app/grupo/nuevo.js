// Flujo A · Crear un grupo y elegir su moneda.
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pantalla, BarraSuperior, Texto, CampoTexto, TarjetaTipoGrupo, SelectorMoneda, Seccion, Cargando, EstadoError } from '../../componentes';
import { EstadoBorrador, PieGuardado } from '../../componentes/guardado';
import { useGuardadoBorrador } from '../../estado/borrador';
import { useSesion } from '../../estado/sesion';
import { api, CODIGOS_ERROR } from '../../servicios';
import { volver } from '../../logica/navegacion';
import { color, espacio } from '../../tema';

const NUEVO_GRUPO = { nombre: '', tipo: 'piso', monedaElegida: null };

export default function NuevoGrupo() {
  const { usuario } = useSesion();
  return usuario ? <FormularioGrupo key={usuario.id} usuario={usuario} /> : null;
}

function FormularioGrupo({ usuario }) {
  const { t } = useTranslation();
  const [formulario, setFormulario] = useState(null);
  const [errorLectura, setErrorLectura] = useState(null);
  const [lectura, setLectura] = useState(0);
  const [errorEnvio, setErrorEnvio] = useState(null);
  const [intento, setIntento] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const actual = useRef(null);
  const guardando = useRef(false);
  const montado = useRef(false);
  const { estado, guardarBorrador, restaurarEstado } = useGuardadoBorrador((borrador) => api.guardarBorradorGrupo(usuario.id, borrador));

  useEffect(() => {
    montado.current = true;
    return () => { montado.current = false; };
  }, []);
  useEffect(() => {
    let vigente = true;
    api.obtenerBorradorGrupo(usuario.id).then((borrador) => {
      if (!vigente) return;
      actual.current = borrador?.datos ?? NUEVO_GRUPO;
      setFormulario(actual.current);
      restaurarEstado(borrador);
    }, (error) => { if (vigente) setErrorLectura(error); });
    return () => { vigente = false; };
  }, [usuario.id, lectura, restaurarEstado]);

  const barra = <BarraSuperior titulo={t('crearGrupo.titulo')} onVolver={() => { if (!guardando.current) volver('/grupos'); }} />;
  if (errorLectura || !formulario) return (
    <Pantalla barra={barra}>
      {errorLectura ? <EstadoError error={errorLectura} onReintentar={() => { setErrorLectura(null); setLectura((v) => v + 1); }} /> : <Cargando />}
    </Pantalla>
  );

  const { nombre, tipo, monedaElegida } = formulario;
  const moneda = monedaElegida ?? usuario.moneda ?? 'INR';
  const cambiar = (campos) => {
    if (guardando.current) return;
    const siguiente = { ...actual.current, ...campos };
    actual.current = siguiente;
    setFormulario(siguiente);
    setErrorEnvio(null);
    guardarBorrador(siguiente);
  };
  const crear = async () => {
    setIntento(true);
    setErrorEnvio(null);
    if (guardando.current || !nombre.trim()) return;
    guardando.current = true;
    setOcupado(true);
    try {
      const g = await api.crearGrupo({ nombre, tipo, moneda });
      if (montado.current) router.replace('/grupo/' + g.id + '/invitar?nuevo=1');
    } catch (e) {
      if (montado.current) setErrorEnvio(e.codigo === CODIGOS_ERROR.SIN_CONEXION ? 'guardado.sinConexion' : 'guardado.noSeGuardo');
    } finally {
      guardando.current = false;
      if (montado.current) setOcupado(false);
    }
  };

  return (
    <Pantalla barra={barra}
      pie={<PieGuardado texto={t('crearGrupo.crear')} mensaje={errorEnvio ? t(errorEnvio) : intento && !nombre.trim() ? t('crearGrupo.nombreError') : null}
        reintentar={!!errorEnvio} ocupado={ocupado} onPress={crear} />}>
      <EstadoBorrador estado={estado} ocupado={ocupado} onGuardar={() => guardarBorrador(actual.current)} />
      <CampoTexto etiqueta={t('crearGrupo.nombre')} placeholder={t('crearGrupo.nombreEjemplo')} value={nombre}
        onChangeText={(valor) => cambiar({ nombre: valor })} error={intento && !nombre.trim() ? t('crearGrupo.nombreError') : null} />
      <Seccion titulo={t('crearGrupo.tipo')}>
        <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espacio[12] }}>
          {['piso', 'hogar', 'amigos', 'pareja'].map((x) => (
            <TarjetaTipoGrupo key={x} tipo={x} seleccionado={tipo === x} onPress={() => cambiar({ tipo: x })} />
          ))}
        </View>
        <Texto variante="leyenda" color={color.textoSecundario}>{t('crearGrupo.supuesto')}</Texto>
      </Seccion>
      <Seccion titulo={t('crearGrupo.moneda')}>
        <Texto variante="pequeno" color={color.textoSecundario}>{t('crearGrupo.monedaAyuda')}</Texto>
        <SelectorMoneda etiqueta={t('crearGrupo.moneda')} valor={moneda} onCambio={(valor) => cambiar({ monedaElegida: valor })} />
      </Seccion>
    </Pantalla>
  );
}
