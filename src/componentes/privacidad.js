import { Link } from 'expo-router';
import { Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Texto, s } from './base';
import { color, espacio } from '../tema';

export function EnlacePrivacidad() {
  const { t } = useTranslation();
  return (
    <Link href="/privacidad" asChild>
      <Pressable accessibilityRole="link" style={({ focused }) => [
        { minHeight: 48, alignSelf: 'center', justifyContent: 'center', paddingHorizontal: espacio[8] },
        focused && s.foco,
      ]}>
        <Texto variante="pequeno" color={color.textoEnlace}>{t('privacidad.titulo')}</Texto>
      </Pressable>
    </Link>
  );
}
