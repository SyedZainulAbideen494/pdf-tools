import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Shield, AlertTriangle, FileText, CheckCircle2, X } from 'lucide-react';

interface EULADialogProps {
    onAccept: () => void;
}

export const EULADialog: React.FC<EULADialogProps> = ({ onAccept }) => {
    const { t } = useTranslation();
    const [scrolledToBottom, setScrolledToBottom] = useState(false);
    const [hasRead, setHasRead] = useState(false);

    const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
        const target = e.target as HTMLDivElement;
        const isAtBottom = target.scrollHeight - target.scrollTop <= target.clientHeight + 10;
        if (isAtBottom && !scrolledToBottom) {
            setScrolledToBottom(true);
        }
    };

    const handleAccept = () => {
        localStorage.setItem('pdf-gator-eula-accepted', 'true');
        localStorage.setItem('pdf-gator-eula-accepted-date', new Date().toISOString());
        onAccept();
    };

    return (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 backdrop-blur-sm animate-fade-in">
            <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl max-w-3xl w-full mx-4 max-h-[90vh] flex flex-col overflow-hidden border border-slate-200 dark:border-slate-700">
                {/* Header */}
                <div className="bg-gradient-to-r from-indigo-600 to-purple-600 dark:from-indigo-700 dark:to-purple-700 px-6 py-5 flex items-center gap-3">
                    <div className="p-2 bg-white/20 rounded-lg">
                        <Shield className="w-6 h-6 text-white" />
                    </div>
                    <div className="flex-1">
                        <h2 className="text-2xl font-bold text-white">{t('eula.title')}</h2>
                        <p className="text-indigo-100 text-sm mt-0.5">{t('eula.subtitle')}</p>
                    </div>
                </div>

                {/* Content */}
                <div
                    className="flex-1 overflow-y-auto px-6 py-6 space-y-6 text-slate-700 dark:text-slate-300"
                    onScroll={handleScroll}
                >
                    {/* Important Notice */}
                    <div className="bg-amber-50 dark:bg-amber-900/20 border-l-4 border-amber-500 p-4 rounded-r-lg">
                        <div className="flex items-start gap-3">
                            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                            <div>
                                <h3 className="font-semibold text-amber-900 dark:text-amber-200 mb-1">
                                    {t('eula.important_notice')}
                                </h3>
                                <p className="text-sm text-amber-800 dark:text-amber-300">
                                    {t('eula.please_read')}
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Disclaimer Section */}
                    <section>
                        <div className="flex items-center gap-2 mb-3">
                            <FileText className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                                {t('eula.disclaimer_title')}
                            </h3>
                        </div>
                        <div className="space-y-3 text-sm leading-relaxed">
                            <p>{t('eula.disclaimer_intro')}</p>

                            <div className="bg-slate-50 dark:bg-slate-900/50 p-4 rounded-lg border border-slate-200 dark:border-slate-700">
                                <p className="font-semibold text-slate-900 dark:text-slate-100 mb-2">
                                    {t('eula.no_liability')}
                                </p>
                                <ul className="space-y-2 ml-4 list-disc">
                                    <li>{t('eula.no_liability_1')}</li>
                                    <li>{t('eula.no_liability_2')}</li>
                                    <li>{t('eula.no_liability_3')}</li>
                                    <li>{t('eula.no_liability_4')}</li>
                                    <li>{t('eula.no_liability_5')}</li>
                                </ul>
                            </div>
                        </div>
                    </section>

                    {/* User Responsibility */}
                    <section>
                        <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-3">
                            {t('eula.user_responsibility_title')}
                        </h3>
                        <div className="space-y-3 text-sm leading-relaxed">
                            <p>{t('eula.user_responsibility_intro')}</p>
                            <ul className="space-y-2 ml-4 list-disc">
                                <li>{t('eula.user_responsibility_1')}</li>
                                <li>{t('eula.user_responsibility_2')}</li>
                                <li>{t('eula.user_responsibility_3')}</li>
                                <li>{t('eula.user_responsibility_4')}</li>
                            </ul>
                        </div>
                    </section>

                    {/* As-Is Basis */}
                    <section>
                        <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-3">
                            {t('eula.as_is_title')}
                        </h3>
                        <div className="bg-slate-50 dark:bg-slate-900/50 p-4 rounded-lg border border-slate-200 dark:border-slate-700">
                            <p className="text-sm leading-relaxed">{t('eula.as_is_content')}</p>
                        </div>
                    </section>

                    {/* Limitation of Liability */}
                    <section>
                        <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-3">
                            {t('eula.limitation_title')}
                        </h3>
                        <div className="space-y-3 text-sm leading-relaxed">
                            <p className="font-semibold text-red-600 dark:text-red-400">
                                {t('eula.limitation_emphasis')}
                            </p>
                            <p>{t('eula.limitation_content')}</p>
                        </div>
                    </section>

                    {/* Privacy & Data */}
                    <section>
                        <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-3">
                            {t('eula.privacy_title')}
                        </h3>
                        <div className="bg-green-50 dark:bg-green-900/20 p-4 rounded-lg border border-green-200 dark:border-green-800">
                            <p className="text-sm leading-relaxed text-green-900 dark:text-green-200">
                                {t('eula.privacy_content')}
                            </p>
                        </div>
                    </section>

                    {/* Acceptance */}
                    <section>
                        <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-3">
                            {t('eula.acceptance_title')}
                        </h3>
                        <p className="text-sm leading-relaxed">{t('eula.acceptance_content')}</p>
                    </section>

                    {/* Scroll indicator */}
                    {!scrolledToBottom && (
                        <div className="sticky bottom-0 left-0 right-0 bg-gradient-to-t from-white dark:from-slate-800 via-white dark:via-slate-800 to-transparent pt-8 pb-2 text-center">
                            <p className="text-xs text-slate-500 dark:text-slate-400 animate-pulse">
                                {t('eula.scroll_to_continue')}
                            </p>
                        </div>
                    )}
                </div>

                {/* Footer Actions */}
                <div className="border-t border-slate-200 dark:border-slate-700 px-6 py-4 bg-slate-50 dark:bg-slate-900/50">
                    <div className="flex items-start gap-3 mb-4">
                        <input
                            type="checkbox"
                            id="confirm-read"
                            checked={hasRead}
                            onChange={(e) => setHasRead(e.target.checked)}
                            className="mt-1 w-4 h-4 text-indigo-600 border-slate-300 rounded focus:ring-indigo-500"
                        />
                        <label htmlFor="confirm-read" className="text-sm text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                            {t('eula.confirm_read')}
                        </label>
                    </div>

                    <div className="flex gap-3">
                        <button
                            onClick={handleAccept}
                            disabled={!hasRead || !scrolledToBottom}
                            className={`flex-1 flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-semibold transition-all ${hasRead && scrolledToBottom
                                    ? 'bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white shadow-lg hover:shadow-xl'
                                    : 'bg-slate-200 dark:bg-slate-700 text-slate-400 dark:text-slate-500 cursor-not-allowed'
                                }`}
                        >
                            <CheckCircle2 className="w-5 h-5" />
                            {t('eula.accept_continue')}
                        </button>
                    </div>

                    <p className="text-xs text-center text-slate-500 dark:text-slate-400 mt-3">
                        {t('eula.footer_note')}
                    </p>
                </div>
            </div>
        </div>
    );
};
