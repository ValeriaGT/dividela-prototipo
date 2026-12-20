import i18n from 'i18next';
import { Platform } from 'react-native';
import { initReactI18next } from 'react-i18next';
import { getLocales } from 'expo-localization';
import es from './es.json';
import en from './en.json';
import hi from './hi.json';

export const IDIOMAS = ['es', 'en', 'hi'];
const delTelefono = getLocales?.()[0]?.languageCode;

// eslint-disable-next-line import/no-named-as-default-member -- uso documentado de i18next
i18n.use(initReactI18next).init({
  resources: { es: { translation: es }, en: { translation: en }, hi: { translation: hi } },
  lng: IDIOMAS.includes(delTelefono) ? delTelefono : 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  returnNull: false,
  // Al cambiar el tema (estado/tema.js) la app se vuelve a pintar igual que al cambiar el idioma.
  react: { bindI18n: 'languageChanged temaCambiado' },
});

if (Platform.OS === 'web' && typeof document !== 'undefined') {
  const aplicarIdioma = (idioma) => { document.documentElement.lang = idioma; };
  if (i18n.language) aplicarIdioma(i18n.language);
  i18n.on('languageChanged', aplicarIdioma);
}

export default i18n;
