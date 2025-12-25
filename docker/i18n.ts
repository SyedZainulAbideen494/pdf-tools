import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import resourcesToBackend from 'i18next-resources-to-backend';

// Use Vite's glob import feature to bundle all translation files
// This ensures they work offline in PWA mode
const loadResources = resourcesToBackend((language: string, namespace: string) => {
    // Vite requires explicit import paths for proper bundling
    // We use a switch statement to make the imports explicit
    const translations: Record<string, () => Promise<any>> = {
        'en': () => import('/src/locales/en/translation.json'),
        'ar': () => import('/src/locales/ar/translation.json'),
        'de': () => import('/src/locales/de/translation.json'),
        'es': () => import('/src/locales/es/translation.json'),
        'fr': () => import('/src/locales/fr/translation.json'),
        'hi': () => import('/src/locales/hi/translation.json'),
        'ja': () => import('/src/locales/ja/translation.json'),
        'pt': () => import('/src/locales/pt/translation.json'),
        'ru': () => import('/src/locales/ru/translation.json'),
        'zh': () => import('/src/locales/zh/translation.json'),
        'sa': () => import('/src/locales/sa/translation.json'),
    };

    const loader = translations[language];

    if (loader) {
        return loader();
    }

    // Fallback to English if language not found
    console.warn(`Translation not found for ${language}/${namespace}, falling back to English`);
    return translations['en']();
});

i18n
    .use(loadResources)
    .use(LanguageDetector)
    .use(initReactI18next)
    .init({
        fallbackLng: 'en',
        debug: import.meta.env.DEV,
        supportedLngs: ['en', 'ar', 'de', 'es', 'fr', 'hi', 'ja', 'pt', 'ru', 'zh', 'sa'],
        nonExplicitSupportedLngs: true,

        interpolation: {
            escapeValue: false
        },

        detection: {
            order: ['querystring', 'localStorage', 'navigator'],
            caches: ['localStorage']
        },

        load: 'languageOnly',

        // Handle missing translations gracefully
        saveMissing: false,
        missingKeyHandler: (lng, ns, key) => {
            if (import.meta.env.DEV) {
                console.warn(`Missing translation: ${key} for language: ${lng}`);
            }
        },

        // React specific options
        react: {
            useSuspense: false, // Disable suspense to prevent loading issues in PWA
        },
    });

export default i18n;
