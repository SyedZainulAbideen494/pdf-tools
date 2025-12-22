import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import Backend from 'i18next-http-backend';

i18n
    .use(Backend)
    .use(LanguageDetector)
    .use(initReactI18next)
    .init({
        fallbackLng: 'en',
        debug: true,
        supportedLngs: ['en', 'ar', 'de', 'es', 'fr', 'hi', 'ja', 'pt', 'ru', 'zh', 'sa'],
        nonExplicitSupportedLngs: true, // Allows en-US to fall back to en
        interpolation: {
            escapeValue: false
        },
        backend: {
            // Use Vite's base URL to ensure correct path regardless of deployment subdirectory
            // import.meta.env.BASE_URL includes the trailing slash
            loadPath: import.meta.env.BASE_URL + 'locales/{{lng}}/translation.json',
        },
        detection: {
            order: ['querystring', 'localStorage', 'navigator'],
            caches: ['localStorage']
        },
    });

export default i18n;
