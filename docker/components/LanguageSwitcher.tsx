import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Globe, Check, Loader2 } from 'lucide-react';

export const LanguageSwitcher: React.FC<{ align?: 'left' | 'right' }> = ({ align = 'right' }) => {
    const { t, i18n } = useTranslation();
    const [isOpen, setIsOpen] = useState(false);
    const [isChanging, setIsChanging] = useState(false);

    const languages = [
        { code: 'en', name: 'English', flag: '🇺🇸' },
        { code: 'es', name: 'Español', flag: '🇪🇸' },
        { code: 'fr', name: 'Français', flag: '🇫🇷' },
        { code: 'de', name: 'Deutsch', flag: '🇩🇪' },
        { code: 'zh', name: '中文', flag: '🇨🇳' },
        { code: 'hi', name: 'हिन्दी', flag: '🇮🇳' },
        { code: 'sa', name: 'संस्कृतम्', flag: '🇮🇳' },
        { code: 'ar', name: 'العربية', flag: '🇸🇦' },
        { code: 'pt', name: 'Português', flag: '🇧🇷' },
        { code: 'ja', name: '日本語', flag: '🇯🇵' },
        { code: 'ru', name: 'Русский', flag: '🇷🇺' },
    ];

    const currentLanguage = languages.find(l => l.code === i18n.language) || languages[0];

    const changeLanguage = async (code: string) => {
        if (isChanging) return;

        setIsChanging(true);
        setIsOpen(false);

        try {
            // With bundled translations, this should be nearly instant
            await i18n.changeLanguage(code);
        } catch (error) {
            console.error('Failed to change language:', error);
        } finally {
            // Small delay for smooth UX
            setTimeout(() => setIsChanging(false), 300);
        }
    };

    return (
        <div className="relative">
            <button
                onClick={() => setIsOpen(!isOpen)}
                disabled={isChanging}
                className="p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-all duration-200 flex items-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed"
                aria-label={t('Select Language')}
                title={t('Select Language')}
            >
                {isChanging ? (
                    <Loader2 size={20} className="animate-spin" />
                ) : (
                    <Globe size={20} />
                )}
                <span className="text-xs font-bold uppercase hidden sm:inline">{currentLanguage.code}</span>
            </button>

            {isOpen && (
                <>
                    <div
                        className="fixed inset-0 z-[90]"
                        onClick={() => setIsOpen(false)}
                    />
                    <div className={`absolute ${align === 'right' ? 'right-0' : 'left-0'} top-full mt-2 w-48 bg-white dark:bg-slate-800 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 py-2 z-[100] animate-fade-in`}>
                        <div className="px-3 py-1 mb-1 text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest border-b border-slate-50 dark:border-slate-700">
                            {t('Select Language')}
                        </div>
                        <div className="max-h-64 overflow-y-auto pr-1">
                            {languages.map((lang) => (
                                <button
                                    key={lang.code}
                                    onClick={() => changeLanguage(lang.code)}
                                    className={`w-full flex items-center gap-3 px-4 py-2 text-sm transition-colors ${i18n.language === lang.code
                                        ? 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 font-semibold'
                                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                                        }`}
                                >
                                    <span className="text-lg">{lang.flag}</span>
                                    <span>{lang.name}</span>
                                    {i18n.language === lang.code && (
                                        <Check size={14} className="ml-auto text-indigo-500" />
                                    )}
                                </button>
                            ))}
                        </div>
                    </div>
                </>
            )}
        </div>
    );
};
