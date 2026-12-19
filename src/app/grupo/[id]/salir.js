// Flujo K · Salir del grupo (carril F en Figma: «Sale del grupo; su historial se conserva para todos»).
// Hallazgo de la auditoría: la app actual tenía «Desvincular pareja»; el rediseño no tenía cómo salir de un grupo.
// Decisión de Valeria (19 dic 2026): se puede salir aunque haya saldos. Las deudas se quedan en el grupo para
// cobrarlas o pagarlas después, y antes de salir se ofrece enviar los gastos y saldos por correo o en PDF.
import { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pantalla, BarraSuperior, Texto, Boton, Cargando, EstadoError, Punto, HojaExportar, lineasPendientes, useAviso, s } from '../../../componentes';
import { api } from '../../../servicios';
import { useConsulta, useSesion } from '../../../estado/sesion';
import { volver } from '../../../logica/navegacion';
import { pendientesDe } from '../../../logica/miembros';
import { color, espacio } from '../../../tema';

async function cargar(id) {
  const [grupo, gastos, pagos, unificaciones] = await Promise.all([api.obtenerGrupo(id), api.listarGastos(id), api.listarPagos(id), api.listarUnificaciones(id)]);
  return { grupo, gastos, pagos, unificaciones };
}

export default function SalirDelGrupo() {
  const { id } = useLocalSearchParams();
  const { t, i18n } = useTranslation();
  const { usuario } = useSesion();
  const aviso = useAviso();
  const [ocupado, setOcupado] = useState(false);
  const [exportar, setExportar] = useState(false);
  const { datos, cargando, lento, error, recargar } = useConsulta(() => cargar(id), [id]);
  const barra = <BarraSuperior titulo={t('salir.titulo')} onVolver={() => volver(`/grupo/${id}`)} />;
  if (cargando || error || !usuario) return <Pantalla barra={barra}>{error ? <EstadoError error={error} onReintentar={recargar} /> : <Cargando lento={lento} />}</Pantalla>;

  const { grupo, pagos } = datos;
  const p = pendientesDe(usuario.id, datos);
  const ultimo = grupo.miembros.length === 1;
  const meTocaConfirmar = pagos.some((x) => x.estado === 'por_confirmar' && x.para === usuario.id);

  const salir = async () => {
    setOcupado(true);
    try {
      await api.salirDelGrupo(id);
      aviso(t('salir.ok', { grupo: grupo.nombre }));
      router.replace('/grupos');
    } catch { aviso(t('comun.errorGenerico'), { tipo: 'error' }); setOcupado(false); }
  };

  return (
    <Pantalla barra={barra}
      pie={<>
        <Boton texto={t('salir.boton')} estilo="peligro" icono="exit-outline" anchoCompleto cargando={ocupado} onPress={salir} />
        <Boton texto={t('comun.cancelar')} estilo="fantasma" anchoCompleto onPress={() => volver(`/grupo/${id}`)} />
      </>}>
      <Texto variante="h2">{t('salir.pregunta', { grupo: grupo.nombre })}</Texto>

      {p.libre ? (
        <Texto variante="pequeno" color={color.estadoExito}>{t('balance.alDia')}</Texto>
      ) : (
        <View style={[s.tarjeta, { gap: espacio[12] }]}>
          <Texto variante="baseEnfasis">{t('salir.saldosTitulo')}</Texto>
          {lineasPendientes(t, i18n.language, p, grupo.moneda).map((l) => <Punto key={l} icono="wallet-outline" tinta={color.balancePorConfirmar} texto={l} />)}
          <Texto variante="pequeno" color={color.textoSecundario}>{t('salir.saldosTexto')}</Texto>
          {meTocaConfirmar && <Texto variante="pequeno" color={color.textoSecundario}>{t('salir.porConfirmarNota')}</Texto>}
        </View>
      )}
      {/* Antes de salir, cualquiera puede llevarse el resumen; si hay saldos, es lo primero que se ofrece. */}
      <Boton texto={t('grupo.exportar')} estilo={p.libre ? 'contorno' : 'primario'} icono="document-text-outline" anchoCompleto onPress={() => setExportar(true)} />

      <View style={[s.tarjeta, { gap: espacio[16] }]}>
        <Punto icono="time-outline" texto={t('salir.punto1')} />
        <Punto icono="notifications-off-outline" texto={t('salir.punto2')} />
        <Punto icono="person-add-outline" texto={t('salir.punto3')} />
        {ultimo && <Punto icono="trash-outline" tinta={color.estadoError} texto={t('salir.ultimo')} />}
      </View>
      <HojaExportar visible={exportar} onCerrar={() => setExportar(false)} grupoIds={[id]} />
    </Pantalla>
  );
}
