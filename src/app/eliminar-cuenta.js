// Flujo K · Eliminar la cuenta (Cuenta → Eliminar cuenta).
// Hallazgo de la auditoría: la app actual lo tenía en Ajustes; el rediseño no. Google Play exige poder borrar la cuenta
// desde la app (y además un enlace web para pedirlo sin la app: eso va fuera del prototipo).
// Decisión de Valeria (19 dic 2026): se puede eliminar aunque haya saldos. Los gastos, pagos y saldos se quedan en
// cada grupo como «Cuenta eliminada», para cobrarlos o pagarlos después; antes se ofrece enviarlos por correo o PDF.
// [POR DECIDIR] Si hay un plazo para arrepentirse.
import { useState } from 'react';
import { View, Pressable } from 'react-native';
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
  const { t, i18n } = useTranslation();
  const { usuario, entrar } = useSesion();
  const aviso = useAviso();
  const [entiendo, setEntiendo] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [exportar, setExportar] = useState(false);
  const { datos, cargando, lento, error, recargar } = useConsulta(cargar, [usuario?.id]);
  const barra = <BarraSuperior titulo={t('eliminar.titulo')} onVolver={() => volver('/cuenta')} />;
  if (cargando || error || !usuario) return <Pantalla barra={barra}>{error ? <EstadoError error={error} onReintentar={recargar} /> : <Cargando lento={lento} />}</Pantalla>;

  const { pendientes, grupos } = datos;

  const eliminar = async () => {
    setOcupado(true);
    try {
      await api.eliminarCuenta();
      entrar(null);
      router.replace('/bienvenida');
      aviso(t('eliminar.ok'));
    } catch { aviso(t('comun.errorGenerico'), { tipo: 'error' }); setOcupado(false); }
  };

  return (
    <Pantalla barra={barra}
      pie={<>
        <Boton texto={t('eliminar.confirmar')} estilo="peligro" icono="trash-outline" anchoCompleto deshabilitado={!entiendo} cargando={ocupado} onPress={eliminar} />
        <Boton texto={t('comun.cancelar')} estilo="fantasma" anchoCompleto onPress={() => volver('/cuenta')} />
      </>}>
      <Texto variante="h2">{t('eliminar.pregunta')}</Texto>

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
      <Pressable onPress={() => setEntiendo(!entiendo)} accessibilityRole="checkbox" accessibilityState={{ checked: entiendo }}
        style={{ flexDirection: 'row', alignItems: 'center', gap: espacio[4] }}>
        <Casilla marcada={entiendo} onCambio={setEntiendo} etiqueta={t('eliminar.entiendo')} />
        <Texto style={{ flex: 1 }}>{t('eliminar.entiendo')}</Texto>
      </Pressable>
      <HojaExportar visible={exportar} onCerrar={() => setExportar(false)} grupoIds={grupos.map((g) => g.id)} />
    </Pantalla>
  );
}
