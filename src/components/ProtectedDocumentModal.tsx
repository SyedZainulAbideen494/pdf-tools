import React from 'react';
import { useTranslation } from 'react-i18next';
import { X, ShieldAlert } from 'lucide-react';

interface ProtectedDocumentModalProps {
    onClose: () => void;
    onUnlock?: () => void;
}

export const ProtectedDocumentModal: React.FC<ProtectedDocumentModalProps> = ({ onClose, onUnlock }) => {
    const { t } = useTranslation();

    React.useEffect(() => {
        const handleEsc = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleEsc);
        return () => window.removeEventListener('keydown', handleEsc);
    }, [onClose]);

    return (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-300">
            <div
                className="w-full max-w-md bg-white dark:bg-slate-800 rounded-[2rem] shadow-2xl border border-slate-100 dark:border-slate-700 overflow-hidden transform animate-in zoom-in-95 duration-300"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="p-8 text-center">
                    <div className="flex justify-center mb-6">
                        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-900/20 text-rose-600 shadow-sm">
                            <ShieldAlert size={48} />
                        </div>
                    </div>

                    <h2 className="text-2xl font-black text-slate-800 dark:text-white mb-3">
                        {t('Protected Document')}
                    </h2>

                    <p className="text-slate-500 dark:text-slate-400 font-medium mb-8 leading-relaxed">
                        {t('Protected/Encrypted document. Please unprotect this document first.')}
                    </p>

                    <div className="flex gap-3">
                        <button
                            onClick={onClose}
                            className="flex-1 px-6 py-4 rounded-2xl bg-slate-100 text-slate-600 font-black text-sm hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-300 dark:hover:bg-slate-600 transition-all flex items-center justify-center gap-2"
                        >
                            <X size={18} />
                            {t('Close')}
                        </button>

                        {onUnlock && (
                            <button
                                onClick={onUnlock}
                                className="flex-1 px-6 py-4 rounded-2xl bg-indigo-600 text-white font-black text-sm hover:bg-indigo-700 shadow-lg shadow-indigo-200 dark:shadow-none transition-all flex items-center justify-center gap-2"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="18" height="11" x="3" y="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></svg>
                                {t('Unlock')}
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
