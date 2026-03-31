import React from 'react';
import { MonitorDown, X, Sparkles, Download } from 'lucide-react';
import { usePWA } from '../hooks/usePWA';
import { useTranslation } from 'react-i18next';

export const PWAInstallBanner: React.FC = () => {
    const { canShowBanner, installApp, dismissInstall } = usePWA();
    const { t } = useTranslation();

    if (!canShowBanner) return null;

    return (
        <div className="w-full max-w-4xl mx-auto mb-8 animate-in slide-in-from-top duration-500">
            <div className="relative overflow-hidden bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-700 rounded-[2.5rem] p-6 sm:p-8 text-white shadow-2xl shadow-indigo-200 dark:shadow-none">
                {/* Decorative background elements */}
                <div className="absolute top-0 right-0 -translate-y-1/2 translate-x-1/2 w-64 h-64 bg-white/10 rounded-full blur-3xl pointer-events-none" />
                <div className="absolute bottom-0 left-0 translate-y-1/2 -translate-x-1/2 w-64 h-64 bg-indigo-400/20 rounded-full blur-3xl pointer-events-none" />

                <div className="relative flex flex-col md:flex-row items-center gap-6 md:gap-10">
                    <div className="flex-shrink-0 w-16 h-16 sm:w-20 sm:h-20 bg-white/20 backdrop-blur-md rounded-3xl flex items-center justify-center shadow-inner">
                        <MonitorDown size={36} className="text-white animate-bounce-slow" />
                    </div>

                    <div className="flex-1 text-center md:text-left">
                        <div className="flex items-center justify-center md:justify-start gap-2 mb-2">
                            <Sparkles size={16} className="text-white/80" />
                            <span className="text-xs font-bold uppercase tracking-widest text-indigo-100">{t('App Experience Available')}</span>
                        </div>
                        <h3 className="text-2xl sm:text-3xl font-extrabold mb-2 tracking-tight">
                            {t('Install CraniumIT - PDF Tools App')}
                        </h3>
                        <p className="text-indigo-100 text-sm sm:text-base max-w-xl font-medium">
                            {t('Get a faster, standalone experience with offline access. Works just like a native app on your device.')}
                        </p>
                    </div>

                    <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
                        <button
                            onClick={installApp}
                            className="w-full sm:w-auto px-8 py-3.5 bg-white text-indigo-600 font-bold rounded-2xl hover:bg-slate-50 hover:scale-105 active:scale-95 transition-all shadow-xl flex items-center justify-center gap-2 group"
                        >
                            <Download size={20} className="group-hover:translate-y-0.5 transition-transform" />
                            {t('Install Now')}
                        </button>
                        <button
                            onClick={dismissInstall}
                            className="w-full sm:w-auto px-6 py-3.5 bg-indigo-500/30 hover:bg-indigo-500/50 text-white font-semibold rounded-2xl transition-all flex items-center justify-center gap-2"
                        >
                            <X size={18} />
                            {t('Not Now')}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
