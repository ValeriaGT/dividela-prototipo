// Campo de celular con selector de código de país (Flujo A · Crear cuenta).
// El botón de la izquierda abre una hoja con buscador por nombre o código (+57, Colombia…).
import { useState } from 'react';
import { View, Pressable, TextInput, Platform } from 'react-native';
import { useTranslation } from 'react-i18next';
import { color, espacio, radio, estiloTexto } from '../tema';
import { PAISES, nombrePais, bandera, soloDigitos } from '../logica/paises';
import { Texto, Icono, Ayuda, CampoTexto, GrupoRadios, Radio, s } from './base';
import { HojaInferior } from './sistema';

const normalizar = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function HojaPaises({ visible, valor, onElegir, onCerrar }) {
  const { t, i18n } = useTranslation();
  const [busca, setBusca] = useState('');
  const q = normalizar(busca.trim().replace(/^\+/, ''));
  const [primero, ...resto] = PAISES;
  const orden = [primero, ...resto.sort((a, b) => nombrePais(a, i18n.language).localeCompare(nombrePais(b, i18n.language), i18n.language))];
  const lista = orden.filter((p) => !q || normalizar(nombrePais(p, i18n.language)).includes(q) || normalizar(p.nombre).includes(q) || p.codigo.startsWith(q));
  const haySeleccion = lista.some((p) => p.iso === valor);
  return (
    <HojaInferior visible={visible} onCerrar={onCerrar} titulo={t('cuentaNueva.paisTitulo')}>
      <CampoTexto etiqueta={t('cuentaNueva.paisBuscar')} etiquetaOculta icono="search" value={busca} onChangeText={setBusca} autoCorrect={false} />
      <View style={{ height: espacio[8] }} />
      {lista.length === 0 && <Texto color={color.textoSecundario} style={{ padding: espacio[16] }}>{t('cuentaNueva.paisSinResultados')}</Texto>}
      <GrupoRadios etiqueta={t('cuentaNueva.paisTitulo')} seleccionarConFlechas={false}>
        {lista.map((p, i) => {
          const sel = p.iso === valor;
          const nombre = nombrePais(p, i18n.language);
          return (
            <Radio key={p.iso} onPress={() => { onElegir(p.iso); setBusca(''); }} seleccionado={sel} primero={i === 0 && !haySeleccion}
              accessibilityLabel={`${nombre}, +${p.codigo}`}
              style={({ focused, pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: espacio[12], minHeight: 52, paddingHorizontal: espacio[12],
                borderRadius: radio.m, backgroundColor: sel ? color.accionSecundaria : pressed ? color.fondoSutil : 'transparent' }, focused && s.foco]}>
              <Texto style={{ fontSize: 22, lineHeight: 28 }}>{bandera(p.iso)}</Texto>
              <Texto style={{ flex: 1 }} color={sel ? color.accionSecundariaTexto : color.textoPrincipal}>{nombre}</Texto>
              <Texto variante="etiqueta" color={sel ? color.accionSecundariaTexto : color.textoSecundario}>+{p.codigo}</Texto>
              {sel && <Icono nombre="checkmark" tam={20} color={color.accionSecundariaTexto} />}
            </Radio>
          );
        })}
      </GrupoRadios>
    </HojaInferior>
  );
}

export function CampoCelular({ etiqueta, ayuda, error, pais, onPais, value, onChangeText }) {
  const { t, i18n } = useTranslation();
  const [abierta, setAbierta] = useState(false);
  const [foco, setFoco] = useState(false);
  const borde = [foco && { borderColor: color.bordeFoco, borderWidth: 2 }, error && { borderColor: color.estadoError, borderWidth: 2 }];
  return (
    <View style={{ gap: espacio[4] }}>
      <Texto variante="etiqueta">{etiqueta}</Texto>
      <View style={{ flexDirection: 'row', gap: espacio[8] }}>
        <Pressable onPress={() => setAbierta(true)} accessibilityRole="button" hitSlop={4}
          accessibilityLabel={t('cuentaNueva.paisCambiar', { pais: nombrePais(pais, i18n.language), codigo: pais.codigo })}
          style={({ focused, pressed }) => [s.caja, { flexDirection: 'row', alignItems: 'center', gap: espacio[4], paddingHorizontal: espacio[12],
            backgroundColor: pressed ? color.fondoSutil : color.fondoSuperficie }, focused && s.foco]}>
          <Texto style={{ fontSize: 20, lineHeight: 24 }}>{bandera(pais.iso)}</Texto>
          <Texto variante="baseEnfasis">+{pais.codigo}</Texto>
          <Icono nombre="chevron-down" tam={16} color={color.textoSecundario} />
        </Pressable>
        <TextInput value={value} onChangeText={(v) => onChangeText(soloDigitos(v).slice(0, pais.max))} accessibilityLabel={`${etiqueta}, +${pais.codigo}`}
          keyboardType="phone-pad" inputMode="tel" autoComplete="tel-national" textContentType="telephoneNumber" maxLength={pais.max}
          placeholder={'0'.repeat(pais.min)} placeholderTextColor={color.textoSecundario}
          onFocus={() => setFoco(true)} onBlur={() => setFoco(false)}
          style={[estiloTexto('base'), s.caja, { flex: 1, color: color.textoPrincipal, backgroundColor: color.fondoSuperficie }, Platform.OS === 'web' && { outlineStyle: 'none' }, ...borde]} />
      </View>
      <Ayuda texto={error || ayuda} error={!!error} />
      <HojaPaises visible={abierta} valor={pais.iso} onCerrar={() => setAbierta(false)}
        onElegir={(iso) => { onPais(iso); setAbierta(false); }} />
    </View>
  );
}
