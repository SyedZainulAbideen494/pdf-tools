import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Lock, Unlock, Eye, EyeOff, X, AlertCircle } from 'lucide-react';

interface PasswordPromptModalProps {
    onConfirm: (password: string) => void;
    onCancel: () => void;
    reason?: 'need_password' | 'wrong_password';
}

export const PasswordPromptModal: React.FC<PasswordPromptModalProps> = ({
    onConfirm,
    onCancel,
    reason = 'need_password'
}) => {
    const { t } = useTranslation();
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (password) {
            onConfirm(password);
        }
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-300">
            <div
                className="w-full max-w-md bg-white dark:bg-slate-800 rounded-[2rem] shadow-2xl border border-slate-100 dark:border-slate-700 overflow-hidden transform animate-in zoom-in-95 duration-300"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="p-8">
                    <div className="flex items-center justify-between mb-6">
                        <div className="flex items-center gap-3">
                            <div className={`p-2.5 rounded-xl ${reason === 'wrong_password' ? 'bg-rose-50 dark:bg-rose-900/20 text-rose-600' : 'bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600'}`}>
                                <Lock size={20} />
                            </div>
                            <h2 className="text-xl font-black text-slate-800 dark:text-white">
                                {reason === 'wrong_password' ? t('Wrong Password') : t('Password Protected')}
                            </h2>
                        </div>
                        <button
                            onClick={onCancel}
                            className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-full text-slate-400 transition-colors"
                        >
                            <X size={20} />
                        </button>
                    </div>

                    <p className="text-slate-500 dark:text-slate-400 text-sm font-medium mb-8">
                        {reason === 'wrong_password'
                            ? t('The password you entered is incorrect. Please try again.')
                            : t('This document is password protected. Please enter the password to open it.')}
                    </p>

                    <form onSubmit={handleSubmit} className="space-y-6">
                        <div className="relative">
                            <input
                                autoFocus
                                type={showPassword ? "text" : "password"}
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder={t('Enter Password')}
                                className={`w-full p-4 pr-12 rounded-2xl border-2 dark:bg-slate-900 outline-none font-bold transition-all ${reason === 'wrong_password'
                                        ? 'border-rose-100 dark:border-rose-900 focus:border-rose-500'
                                        : 'border-slate-100 dark:border-slate-700 focus:border-indigo-500'
                                    }`}
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                            >
                                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                            </button>
                        </div>

                        {reason === 'wrong_password' && (
                            <div className="flex items-center gap-2 text-rose-500 text-xs font-black uppercase tracking-wider animate-in slide-in-from-top-2">
                                <AlertCircle size={14} />
                                {t('Invalid Password')}
                            </div>
                        )}

                        <div className="flex gap-3 pt-2">
                            <button
                                type="button"
                                onClick={onCancel}
                                className="flex-1 px-6 py-3.5 rounded-2xl bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-black text-sm hover:bg-slate-200 dark:hover:bg-slate-600 transition-all"
                            >
                                {t('Cancel')}
                            </button>
                            <button
                                type="submit"
                                disabled={!password}
                                className="flex-1 px-6 py-3.5 rounded-2xl bg-indigo-600 text-white font-black text-sm hover:bg-indigo-700 shadow-lg shadow-indigo-200 dark:shadow-none transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 group"
                            >
                                <Unlock size={18} className="group-hover:rotate-12 transition-transform" />
                                {t('Unlock PDF')}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};
