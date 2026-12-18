import type { Namespace } from './index';

// Shared words: the language setting and lines used across many screens.
const common: Namespace = {
  en: { language: 'Language', chooseLanguage: 'Choose language', deviceDefault: 'Matches your phone until you pick one' },
  es: { language: 'Idioma', chooseLanguage: 'Elegir idioma', deviceDefault: 'Usa el idioma de tu teléfono hasta que elijas uno' },
  pt: { language: 'Idioma', chooseLanguage: 'Escolher idioma', deviceDefault: 'Segue o idioma do seu celular até você escolher um' },
  fr: { language: 'Langue', chooseLanguage: 'Choisir la langue', deviceDefault: 'Suit la langue de ton téléphone jusqu’à ton choix' },
  de: { language: 'Sprache', chooseLanguage: 'Sprache wählen', deviceDefault: 'Folgt der Sprache deines Handys, bis du eine wählst' },
  hi: { language: 'भाषा', chooseLanguage: 'भाषा चुनें', deviceDefault: 'जब तक आप भाषा नहीं चुनते, फ़ोन की भाषा इस्तेमाल होगी' },
  ko: { language: '언어', chooseLanguage: '언어 선택', deviceDefault: '직접 고르기 전까지 휴대폰 언어를 따라요' },
  ja: { language: '言語', chooseLanguage: '言語を選択', deviceDefault: '選ぶまではスマホの言語に合わせます' },
};

export default common;
