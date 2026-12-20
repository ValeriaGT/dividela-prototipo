// Flujo A · Entrada. Idioma según el teléfono; se cambia desde el botón discreto de la esquina superior derecha.
// Diagramación según referencia de Valeria (2026-12-11): ilustración arriba, título y texto cortos centrados,
// botones apilados y «¿Ya tienes cuenta? Inicia sesión» como enlace al final. El logo va arriba a la izquierda.
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pantalla, Texto, Boton, SelectorIdioma } from '../componentes';
import { Logo } from '../marca';
import { Ilustracion } from '../ilustraciones';
import { EnlacePrivacidad } from '../componentes/privacidad';
import { useSesion } from '../estado/sesion';
import { IDIOMAS } from '../i18n';
import { color, espacio } from '../tema';

export default function Bienvenida() {
  const { t, i18n } = useTranslation();
  const { cambiarIdioma } = useSesion();
  return (
    <Pantalla contenidoStyle={{ flexGrow: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Logo ancho={120} />
        <SelectorIdioma titulo={t('bienvenida.idioma')} valor={i18n.language} onCambio={cambiarIdioma}
          opciones={IDIOMAS.map((l) => ({ valor: l, etiqueta: t(`idiomas.${l}`) }))} />
      </View>

      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: espacio[8], paddingVertical: espacio[16] }}>
        <Ilustracion nombre="amigosCompartiendo" ancho={280} />
        <Texto variante="h1" accessibilityRole="header" style={{ textAlign: 'center' }}>{t('bienvenida.titulo')}</Texto>
        <Texto color={color.textoSecundario} style={{ textAlign: 'center', maxWidth: 300 }}>{t('bienvenida.texto')}</Texto>
      </View>

      <View style={{ gap: espacio[12] }}>
        <Boton texto={t('bienvenida.crearCuenta')} onPress={() => router.push('/crear-cuenta')} anchoCompleto />
        <Boton texto={t('bienvenida.tengoCodigo')} estilo="secundario" onPress={() => router.push('/unirse')} anchoCompleto />
        <Pressable onPress={() => router.push('/iniciar-sesion')} accessibilityRole="link"
          accessibilityLabel={`${t('bienvenida.yaTengo')} ${t('bienvenida.iniciar')}`}
          style={{ minHeight: 48, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: espacio[4] }}>
          <Texto variante="pequeno" color={color.textoSecundario}>{t('bienvenida.yaTengo')}</Texto>
          <Texto variante="etiqueta" color={color.textoEnlace}>{t('bienvenida.iniciar')}</Texto>
        </Pressable>
      </View>
      <EnlacePrivacidad />
    </Pantalla>
  );
}
