import { useRef, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pantalla, BarraSuperior, Texto, Boton, Casilla, Cargando, EstadoError, Punto, HojaExportar, lineasPendientes, useAviso, s } from '../componentes';
import { api } from '../servicios';
import { useConsulta, useSesion } from '../estado/sesion';
import { volver } from '../logica/navegacion';
import { color, espacio } from '../tema';

async function cargar() {
  const [pendientes, grupos] = await Promise.all([api.listarPendientesCuenta(), api.listarGrupos()]);
  return { pendientes, grupos };
}

export default function EliminarCuenta() {
  const { usuario, entrar } = useSesion();
  const { t } = useTranslation();
  if (usuario) return <ConfirmarEliminacion key={usuario.id} usuario={usuario} entrar={entrar} />;
  return (
    <Pantalla barra={<BarraSuperior titulo={t('eliminar.titulo')} onVolver={() => volver('/eliminacion-de-cuenta')} />}>
      {usuario === undefined ? <Cargando /> : (
        <Boton texto={t('borradoWeb.como')} anchoCompleto estilo="contorno" onPress={() => router.replace('/eliminacion-de-cuenta')} />
      )}
    </Pantalla>
  );
}

function ConfirmarEliminacion({ usuario, entrar }) {
  const { t, i18n } = useTranslation();
  const aviso = useAviso();
  const [entiendo, setEntiendo] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const eliminando = useRef(false);
  const [exportar, setExportar] = useState(false);
  const { datos, cargando, lento, error, recargar } = useConsulta(cargar, [usuario?.id]);
  const barra = <BarraSuperior titulo={t('eliminar.titulo')} onVolver={() => volver('/cuenta')} />;
  if (cargando || error) return <Pantalla barra={barra}>{error ? <EstadoError error={error} onReintentar={recargar} /> : <Cargando lento={lento} />}</Pantalla>;

  const { pendientes, grupos } = datos;

  const eliminar = async () => {
    if (!entiendo || eliminando.current) return;
    eliminando.current = true;
    setOcupado(true);
    try {
      await api.eliminarCuenta(usuario.id);
      entrar(null);
      router.replace('/bienvenida');
      aviso(t('eliminar.ok'));
    } catch { aviso(t('comun.errorGenerico'), { tipo: 'error' }); eliminando.current = false; setOcupado(false); }
  };

  return (
    <Pantalla barra={barra}
      pie={<>
        <Boton texto={t('eliminar.confirmar')} estilo="peligro" icono="trash-outline" anchoCompleto deshabilitado={!entiendo} cargando={ocupado} onPress={eliminar} />
        <Boton texto={t('comun.cancelar')} estilo="fantasma" anchoCompleto deshabilitado={ocupado} onPress={() => volver('/cuenta')} />
      </>}>
      <Texto variante="h2" accessibilityRole="header">{t('eliminar.pregunta')}</Texto>
      <Texto color={color.textoSecundario}>{t('eliminar.alcance', { nombre: usuario.nombre })}</Texto>

      {pendientes.length > 0 && (
        <View style={[s.tarjeta, { gap: espacio[12] }]}>
          <Texto variante="baseEnfasis">{t('eliminar.saldosTitulo')}</Texto>
          {pendientes.map((p) => (
            <View key={p.grupoId} style={{ gap: espacio[4] }}>
              <Texto variante="etiqueta">{p.nombre}</Texto>
              {lineasPendientes(t, i18n.language, p, p.moneda).map((l) => <Punto key={l} icono="wallet-outline" tinta={color.balancePorConfirmar} texto={l} />)}
            </View>
          ))}
          <Texto variante="pequeno" color={color.textoSecundario}>{t('eliminar.saldosTexto')}</Texto>
          {pendientes.some((p) => p.porConfirmar > 0) && <Texto variante="pequeno" color={color.textoSecundario}>{t('eliminar.pendientesNota')}</Texto>}
        </View>
      )}
      {grupos.length > 0 && (
        <Boton texto={t('grupo.exportar')} estilo={pendientes.length ? 'primario' : 'contorno'} icono="document-text-outline" anchoCompleto onPress={() => setExportar(true)} />
      )}

      <View style={[s.tarjeta, { gap: espacio[16] }]}>
        <Punto icono="person-remove-outline" texto={t('eliminar.punto1')} />
        {grupos.length > 0 && <Punto icono="people-outline" texto={t('eliminar.punto2', { count: grupos.length })} />}
        {grupos.some((g) => g.miembros.length === 1) && <Punto icono="trash-outline" tinta={color.estadoError} texto={t('eliminar.soloTu')} />}
        {usuario.premium && <Punto icono="card-outline" tinta={color.balanceDebes} texto={t('eliminar.premium')} />}
        <Punto icono="alert-circle-outline" tinta={color.estadoError} texto={t('eliminar.irreversible')} />
      </View>
      <Casilla marcada={entiendo} deshabilitada={ocupado} onCambio={setEntiendo} etiqueta={t('eliminar.entiendo')} mostrarEtiqueta />
      <HojaExportar visible={exportar} onCerrar={() => setExportar(false)} grupoIds={grupos.map((g) => g.id)} />
    </Pantalla>
  );
}
