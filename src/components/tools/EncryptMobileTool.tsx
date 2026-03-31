import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { FileUploader } from '../FileUploader';
import { UploadedFile, MergeStatus, ToolType } from '../../types';
import { encryptPdf, unprotectPdf, getPdfMetadata } from '../../services/pdfService';
import { Download, Loader2, AlertCircle, RefreshCw, Layout, Lock, Unlock, Key, Eye, EyeOff, ShieldCheck, ShieldAlert, Check, Settings2, Trash2 } from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import { ShareButtons } from '../ShareButtons';

export const EncryptMobileTool = ({ initialFile = null, onSelectTool }: { initialFile?: UploadedFile | null, onSelectTool?: (tool: ToolType) => void }) => {
    const { t } = useTranslation();
    const [file, setFile] = useState<UploadedFile | null>(initialFile);
    const [status, setStatus] = useState<MergeStatus>(MergeStatus.IDLE);
    const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [mode, setMode] = useState<'protect' | 'unlock'>('protect');

    // Form State
    const [password, setPassword] = useState('');
    const [passwordType, setPasswordType] = useState<'owner' | 'user'>('owner');
    const [showPass, setShowPass] = useState(false);
    const [isFileEncrypted, setIsFileEncrypted] = useState(false);
    const [loadingMetadata, setLoadingMetadata] = useState(false);

    // Simple Permissions (Mobile optimized)
    const [allowPrinting, setAllowPrinting] = useState(true);
    const [allowCopying, setAllowCopying] = useState(true);

    useEffect(() => {
        if (file) {
            checkFileStatus();
        }
    }, [file]);

    const checkFileStatus = async () => {
        if (!file) return;
        setLoadingMetadata(true);
        try {
            const metadata = await getPdfMetadata(file.file);
            setIsFileEncrypted(!!metadata.isEncrypted);
            if (metadata.isEncrypted) {
                setMode('unlock');
            } else {
                setMode('protect');
            }
        } catch (e) {
            console.warn('Failed to read status', e);
            setIsFileEncrypted(false);
        } finally {
            setLoadingMetadata(false);
        }
    };

    const handleProcess = async () => {
        if (!file) return;
        if (mode === 'protect' && !password) return;

        setStatus(MergeStatus.PROCESSING);
        setError(null);

        try {
            if (mode === 'protect') {
                const pdfBytes = await encryptPdf(file.file, {
                    userPassword: password,
                    ownerPassword: password, // Simple mode for mobile
                    permissions: {
                        printing: allowPrinting,
                        copying: allowCopying,
                        modifying: false,
                        annotating: false,
                        fillingForms: true,
                        contentAccessibility: true,
                        documentAssembly: false
                    }
                });
                const blob = new Blob([pdfBytes as any], { type: 'application/pdf' });
                setDownloadUrl(URL.createObjectURL(blob));
            } else {
                const pdfBytes = await unprotectPdf(file.file, password, passwordType);
                const blob = new Blob([pdfBytes as any], { type: 'application/pdf' });
                setDownloadUrl(URL.createObjectURL(blob));
            }
            setStatus(MergeStatus.SUCCESS);
        } catch (err: any) {
            console.error(err);
            setError(err.message || t("Failed to process security. Check your password."));
            setStatus(MergeStatus.ERROR);
        }
    };

    const reset = () => {
        if (downloadUrl) URL.revokeObjectURL(downloadUrl);
        setFile(null);
        setStatus(MergeStatus.IDLE);
        setDownloadUrl(null);
        setError(null);
        setPassword('');
    };

    if (!file) {
        return (
            <div className="flex-1 flex flex-col p-4 pt-10 overflow-y-auto bg-slate-50 dark:bg-slate-900 transition-colors custom-scrollbar">
                <div className="w-full space-y-6">
                    <div className="flex flex-col items-center text-center space-y-3">
                        <div className="w-16 h-16 bg-rose-600 dark:bg-rose-500 rounded-2xl flex items-center justify-center shadow-lg shadow-rose-200 dark:shadow-none mb-2">
                            <Lock size={32} className="text-white" />
                        </div>
                        <h1 className="text-2xl font-black text-slate-900 dark:text-white">{t("Protect & Unlock (Mobile)")}</h1>
                        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-xs">{t("Secure your PDFs with passwords or remove protection on the go.")}</p>
                    </div>

                    <div className="flex justify-center -mt-2">
                        <ShareButtons title={`${t("Protect PDF Mobile Title")} | CraniumIT - PDF Tools`} />
                    </div>

                    <div className="bg-white dark:bg-slate-800 rounded-[2rem] shadow-xl border border-slate-100 dark:border-slate-700 p-6">
                        <FileUploader
                            onFilesSelected={(files) => setFile(files[0])}
                            title={t("Tap to upload")}
                            subtitle={t("Select PDF to secure/unlock")}
                            allowMultiple={false}
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 text-center">
                            <div className="w-8 h-8 bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 rounded-lg flex items-center justify-center mx-auto mb-2"><ShieldCheck size={18} /></div>
                            <h4 className="text-xs font-bold text-slate-700 dark:text-slate-200">{t("AES-256")}</h4>
                        </div>
                        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 text-center">
                            <div className="w-8 h-8 bg-emerald-50 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 rounded-lg flex items-center justify-center mx-auto mb-2"><Unlock size={18} /></div>
                            <h4 className="text-xs font-bold text-slate-700 dark:text-slate-200">{t("Remove")}</h4>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50 dark:bg-slate-900 custom-scrollbar pb-24">
            <div className="flex flex-col gap-4">
                {/* Compact Header */}
                <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-lg shrink-0 ${mode === 'protect' ? 'bg-rose-600 shadow-rose-200' : 'bg-emerald-600 shadow-emerald-200'} `}>
                            {mode === 'protect' ? <Lock size={20} className="text-white" /> : <Unlock size={20} className="text-white" />}
                        </div>
                        <div className="min-w-0">
                            <h1 className="text-sm font-black text-slate-800 dark:text-slate-100 truncate">{file.name}</h1>
                            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">{file.size}</p>
                        </div>
                    </div>
                    <div className="flex gap-2 shrink-0">
                        <button
                            onClick={reset}
                            className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300"
                        >
                            <RefreshCw size={20} />
                        </button>
                        {onSelectTool && (
                            <button
                                onClick={() => onSelectTool(ToolType.ENCRYPT)}
                                className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-800"
                                title={t("Switch to desktop version")}
                            >
                                <Layout size={20} />
                            </button>
                        )}
                    </div>
                </div>

                {loadingMetadata ? (
                    <div className="py-20 flex flex-col items-center justify-center space-y-4 bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700">
                        <Loader2 size={40} className="animate-spin text-rose-500" />
                        <p className="text-slate-500 font-bold text-xs uppercase tracking-widest">{t("Checking Security...")}</p>
                    </div>
                ) : (
                    <>
                        <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-200 dark:border-slate-700 space-y-6">
                            <div className="flex items-center gap-3 pb-4 border-b border-slate-50 dark:border-slate-700/50">
                                <div className={`p-2 rounded-lg ${mode === 'protect' ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-600'} `}>
                                    {mode === 'protect' ? <ShieldAlert size={18} /> : <Key size={18} />}
                                </div>
                                <div>
                                    <h3 className="text-xs font-black uppercase tracking-widest text-slate-900 dark:text-white">
                                        {mode === 'protect' ? t("Add Protection") : t("Unlock PDF")}
                                    </h3>
                                    <p className="text-[10px] font-bold text-slate-400">
                                        {mode === 'protect' ? t("Secure with AES-256") : t("Enter password to unlock")}
                                    </p>
                                </div>
                            </div>

                            <div className="space-y-4">
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                                        <Key size={12} /> {t("Password")}
                                    </label>
                                    <div className="relative">
                                        <input
                                            type={showPass ? "text" : "password"}
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                            className="w-full p-4 rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-900 focus:ring-4 focus:ring-rose-100 dark:focus:ring-rose-900/20 outline-none font-black text-lg"
                                            placeholder={mode === 'protect' ? "••••••••" : t("Enter password (leave blank for restricted-only files)")}
                                        />
                                        <button
                                            onClick={() => setShowPass(!showPass)}
                                            className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400"
                                        >
                                            {showPass ? <EyeOff size={20} /> : <Eye size={20} />}
                                        </button>
                                    </div>
                                </div>

                                {mode === 'unlock' && (
                                    <div className="space-y-3 pt-2">
                                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                                            <ShieldCheck size={12} /> {t("Password Type")}
                                        </label>
                                        <div className="bg-slate-100 dark:bg-slate-800 p-1.5 rounded-2xl flex gap-1 border border-slate-200 dark:border-slate-700 shadow-sm">
                                            <button
                                                onClick={() => setPasswordType('owner')}
                                                className={`flex-1 px-3 py-2.5 rounded-xl font-black text-[10px] transition-all flex items-center justify-center gap-2 ${passwordType === 'owner' ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-md scale-[1.02]' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
                                            >
                                                <ShieldCheck size={14} />
                                                {t("Owner")}
                                            </button>
                                            <button
                                                onClick={() => setPasswordType('user')}
                                                className={`flex-1 px-3 py-2.5 rounded-xl font-black text-[10px] transition-all flex items-center justify-center gap-2 ${passwordType === 'user' ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-md scale-[1.02]' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
                                            >
                                                <Key size={14} />
                                                {t("User")}
                                            </button>
                                        </div>
                                        <p className="text-[9px] text-slate-400 font-bold leading-tight px-1">
                                            {passwordType === 'owner'
                                                ? t("Owner password preserves original quality but requires full access.")
                                                : t("User password removes all restrictions using high-quality reconstruction.")}
                                        </p>
                                    </div>
                                )}

                                {mode === 'protect' && (
                                    <div className="grid grid-cols-2 gap-3 pt-2">
                                        <button
                                            onClick={() => setAllowPrinting(!allowPrinting)}
                                            className={`p-4 rounded-2xl border-2 transition-all flex flex-col items-center gap-2 ${allowPrinting ? 'bg-indigo-50 border-indigo-200 text-indigo-600' : 'bg-slate-50 border-slate-100 text-slate-400'} `}
                                        >
                                            <Settings2 size={18} />
                                            <span className="text-[10px] font-black uppercase tracking-widest">{t("Printing")}</span>
                                            <span className="text-[8px] font-bold uppercase">{allowPrinting ? t("Allowed") : t("Blocked")}</span>
                                        </button>
                                        <button
                                            onClick={() => setAllowCopying(!allowCopying)}
                                            className={`p-4 rounded-2xl border-2 transition-all flex flex-col items-center gap-2 ${allowCopying ? 'bg-indigo-50 border-indigo-200 text-indigo-600' : 'bg-slate-50 border-slate-100 text-slate-400'} `}
                                        >
                                            <Settings2 size={18} />
                                            <span className="text-[10px] font-black uppercase tracking-widest">{t("Copying")}</span>
                                            <span className="text-[8px] font-bold uppercase">{allowCopying ? t("Allowed") : t("Blocked")}</span>
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Fixed Action Button */}
                        <div className="fixed bottom-0 left-0 right-0 p-4 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-t border-slate-200 dark:border-slate-800 z-50">
                            {status === MergeStatus.SUCCESS ? (
                                <div className="flex gap-3">
                                    <a
                                        href={downloadUrl!}
                                        download={`${mode === 'protect' ? 'secured' : 'unlocked'}_${file.name}`}
                                        className="flex-1 flex items-center justify-center gap-2 bg-emerald-600 text-white py-4 rounded-2xl font-black shadow-lg shadow-emerald-200 dark:shadow-none active:scale-95"
                                    >
                                        <Download size={20} />
                                        {t("Download")}
                                    </a>
                                    <button
                                        onClick={reset}
                                        className="px-6 py-4 rounded-2xl bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-bold"
                                    >
                                        {t("Reset")}
                                    </button>
                                </div>
                            ) : (
                                <button
                                    onClick={handleProcess}
                                    disabled={status === MergeStatus.PROCESSING || (mode === 'protect' && !password)}
                                    className={`w-full py-4 rounded-2xl text-white font-black text-lg shadow-xl active:scale-95 flex items-center justify-center gap-3 disabled:opacity-50 ${mode === 'protect' ? 'bg-rose-600 shadow-rose-200 dark:shadow-none' : 'bg-emerald-600 shadow-emerald-200 dark:shadow-none'} `}
                                >
                                    {status === MergeStatus.PROCESSING ? (
                                        <><Loader2 size={24} className="animate-spin" /> {t("Processing...")}</>
                                    ) : (
                                        <>{mode === 'protect' ? t("Protect PDF") : t("Unlock PDF")}</>
                                    )}
                                </button>
                            )}
                        </div>

                        {error && (
                            <div className="p-4 bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 rounded-2xl border border-rose-100 text-xs font-bold flex items-center gap-2">
                                <AlertCircle size={16} />
                                {error}
                            </div>
                        )}
                    </>
                )}
            </div>
        </div>
    );
};
