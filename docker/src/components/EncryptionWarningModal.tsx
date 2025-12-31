import React from 'react';
import { ShieldAlert, Lock, Unlock, FileText, ArrowRight } from 'lucide-react';

interface EncryptionWarningModalProps {
    isOpen: boolean;
    onClose: () => void;
    fileName: string;
    encryptionType?: string;
    onUnlockClick?: () => void;
}

export const EncryptionWarningModal: React.FC<EncryptionWarningModalProps> = ({
    isOpen,
    onClose,
    fileName,
    encryptionType,
    onUnlockClick
}) => {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-300">
            <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden scale-100 animate-in zoom-in-95 duration-300">
                <div className="relative h-32 bg-gradient-to-br from-indigo-600 to-violet-600 flex items-center justify-center overflow-hidden">
                    <div className="absolute inset-0 opacity-20">
                        <div className="absolute top-0 left-0 w-40 h-40 bg-white rounded-full blur-3xl -translate-x-10 -translate-y-10"></div>
                        <div className="absolute bottom-0 right-0 w-40 h-40 bg-rose-500 rounded-full blur-3xl translate-x-10 translate-y-10"></div>
                    </div>

                    <div className="relative z-10 flex flex-col items-center">
                        <div className="w-16 h-16 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center shadow-lg border border-white/30 mb-2">
                            <Lock className="text-white w-8 h-8" />
                        </div>
                        <h3 className="text-lg font-black text-white tracking-tight">Access Denied</h3>
                    </div>
                </div>

                <div className="p-8 space-y-6">
                    <div className="text-center space-y-2">
                        <p className="text-slate-600 dark:text-slate-300 font-medium text-sm leading-relaxed">
                            This document is encrypted and cannot be processed directly. Please decrypt the file first.
                        </p>
                    </div>

                    <div className="bg-slate-50 dark:bg-slate-800/50 rounded-2xl p-4 border border-slate-100 dark:border-slate-700">
                        <div className="flex items-center gap-3 mb-3 pb-3 border-b border-slate-100 dark:border-slate-700/50">
                            <div className="p-2 bg-indigo-50 dark:bg-indigo-900/30 rounded-lg shrink-0">
                                <FileText className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                            </div>
                            <div className="overflow-hidden min-w-0">
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">Filename</p>
                                <p className="text-sm font-bold text-slate-700 dark:text-slate-200 truncate" title={fileName}>
                                    {fileName}
                                </p>
                            </div>
                        </div>

                        {encryptionType && (
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-rose-50 dark:bg-rose-900/30 rounded-lg shrink-0">
                                    <ShieldAlert className="w-5 h-5 text-rose-600 dark:text-rose-400" />
                                </div>
                                <div className="overflow-hidden min-w-0">
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">Encryption Method</p>
                                    <p className="text-sm font-bold text-slate-700 dark:text-slate-200 truncate">
                                        {encryptionType}
                                    </p>
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="p-4 bg-indigo-50 dark:bg-indigo-900/20 rounded-2xl border border-indigo-100 dark:border-indigo-800/30 flex items-start gap-3">
                        <div className="p-1 bg-indigo-100 dark:bg-indigo-800 rounded-full mt-0.5">
                            <ArrowRight className="w-3 h-3 text-indigo-600 dark:text-indigo-400" />
                        </div>
                        <div className="text-xs text-indigo-800 dark:text-indigo-300 font-medium leading-relaxed">
                            Go to the <strong>Protect & Unlock</strong> tool to remove restrictions, then return here to annotate.
                        </div>
                    </div>

                    <div className="flex flex-col gap-3">
                        <button
                            onClick={() => {
                                onClose();
                                if (onUnlockClick) onUnlockClick();
                            }}
                            className="w-full py-3.5 rounded-xl font-bold bg-slate-900 dark:bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-500 text-white shadow-xl shadow-slate-200 dark:shadow-indigo-900/20 transition-all active:scale-95 flex items-center justify-center gap-2"
                        >
                            <Unlock className="w-4 h-4" />
                            Got it, I'll unlock it first
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
