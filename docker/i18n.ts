import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import resourcesToBackend from 'i18next-resources-to-backend';

// Dynamically import translation files
// Vite will bundle these and make them available offline
const loadResources = (language: string, namespace: string) => {
    // Use dynamic import with template literals
    // Vite will analyze this and bundle the files
    return import(`./locales/${language}/${namespace}.json`)
        .then((module) => module.default)
        .catch((error) => {
            console.warn(`Failed to load ${language}/${namespace}:`, error);
            // Fallback to English
            if (language !== 'en') {
                return import(`./locales/en/${namespace}.json`).then((module) => module.default);
            }
            return {};
        });
};

i18n
    .use(resourcesToBackend(loadResources))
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
