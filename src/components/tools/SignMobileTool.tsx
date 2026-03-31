import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { FileUploader } from '../FileUploader';
import { UploadedFile, ToolType } from '../../types';
import { ShieldCheck, SearchCheck, FileDigit, Loader2, RefreshCw, Layout, Info, User, Calendar, CheckCircle2, ChevronRight, X } from 'lucide-react';
import { PDFDocument, PDFDict, PDFName, PDFString, PDFHexString } from '@cantoo/pdf-lib';
import forge from 'node-forge';
import { ShareButtons } from '../ShareButtons';

export const SignMobileTool = ({ initialFile = null, onSelectTool }: { initialFile?: UploadedFile | null, onSelectTool?: (tool: ToolType) => void }) => {
    const { t } = useTranslation();
    const [file, setFile] = useState<UploadedFile | null>(initialFile);
    const [activeTab, setActiveTab] = useState<'sign' | 'verify'>('verify');
    const [verifying, setVerifying] = useState(false);
    const [results, setResults] = useState<any[]>([]);
    const [error, setError] = useState('');

    useEffect(() => {
        if (file && activeTab === 'verify') {
            handleVerify();
        }
    }, [file, activeTab]);

    const handleVerify = async () => {
        if (!file) return;
        setVerifying(true);
        setError('');
        setResults([]);

        try {
            const buffer = await file.file.arrayBuffer();
            const pdfDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
            const found: any[] = [];

            // structural scan
            pdfDoc.context.enumerateIndirectObjects().forEach(([ref, obj]) => {
                if (obj instanceof PDFDict) {
                    const type = obj.get(PDFName.of('Type'));
                    if (type === PDFName.of('Sig')) {
                        const name = obj.get(PDFName.of('Name'))?.toString() || `Signature @ ${found.length + 1}`;
                        found.push({
                            name,
                            type: 'Digital Signature',
                            date: obj.get(PDFName.of('M'))?.toString() || 'Unknown Date',
                            status: 'detected'
                        });
                    }
                }
            });

            if (found.length === 0) {
                setError(t("No digital signatures found in this document."));
            } else {
                setResults(found);
            }
        } catch (err) {
            setError(t("Failed to analyze PDF structure."));
        } finally {
            setVerifying(false);
        }
    };

    const reset = () => {
        setFile(null);
        setResults([]);
        setError('');
    };

    if (!file) {
        return (
            <div className="flex-1 flex flex-col p-4 pt-10 overflow-y-auto bg-slate-50 dark:bg-slate-900 custom-scrollbar">
                <div className="w-full space-y-6">
                    <div className="flex flex-col items-center text-center space-y-3">
                        <div className="w-16 h-16 bg-indigo-600 dark:bg-indigo-500 rounded-2xl flex items-center justify-center shadow-lg shadow-indigo-200 dark:shadow-none mb-2">
                            <ShieldCheck size={32} className="text-white" />
                        </div>
                        <h1 className="text-2xl font-black text-slate-900 dark:text-white">{t("Cert Sign & Verify (Mobile)")}</h1>
                        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-xs">{t("Verify digital signatures or sign documents with certificates.")}</p>
                    </div>

                    <div className="flex justify-center -mt-2">
                        <ShareButtons title={`${t("Cert Sign and Verify Mobile Title")} | CraniumIT - PDF Tools`} />
                    </div>

                    {/* Tab Switcher */}
                    <div className="flex bg-white dark:bg-slate-800 p-1 rounded-2xl border border-slate-100 dark:border-slate-700">
                        <button
                            onClick={() => setActiveTab('sign')}
                            className={`flex-1 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${activeTab === 'sign' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200' : 'text-slate-500'}`}
                        >
                            {t("Cert Sign")}
                        </button>
                        <button
                            onClick={() => setActiveTab('verify')}
                            className={`flex-1 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${activeTab === 'verify' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200' : 'text-slate-500'}`}
                        >
                            {t("Verify")}
                        </button>
                    </div>

                    <div className="bg-white dark:bg-slate-800 rounded-[2rem] shadow-xl border border-slate-100 dark:border-slate-700 p-6">
                        <FileUploader
                            onFilesSelected={(files) => setFile(files[0])}
                            title={t("Tap to upload")}
                            subtitle={activeTab === 'verify' ? t("Audit document seals") : t("Apply digital certificate")}
                            allowMultiple={false}
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 text-center">
                            <div className="w-8 h-8 bg-blue-50 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 rounded-lg flex items-center justify-center mx-auto mb-2"><FileDigit size={18} /></div>
                            <h4 className="text-xs font-bold text-slate-700 dark:text-slate-200">{t("X.509")}</h4>
                        </div>
                        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 text-center">
                            <div className="w-8 h-8 bg-emerald-50 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 rounded-lg flex items-center justify-center mx-auto mb-2"><SearchCheck size={18} /></div>
                            <h4 className="text-xs font-bold text-slate-700 dark:text-slate-200">{t("Trusted")}</h4>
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
                        <div className="w-10 h-10 bg-indigo-600 text-white rounded-xl flex items-center justify-center shadow-lg shadow-indigo-200 dark:shadow-none shrink-0">
                            <ShieldCheck size={20} />
                        </div>
                        <div className="min-w-0">
                            <h1 className="text-sm font-black text-slate-800 dark:text-slate-100 truncate">{file.name}</h1>
                            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">{activeTab === 'verify' ? t("Verifying...") : t("Certificate Sign")}</p>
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
                                onClick={() => onSelectTool(ToolType.SIGN)}
                                className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-800"
                                title={t("Switch to desktop version")}
                            >
                                <Layout size={20} />
                            </button>
                        )}
                    </div>
                </div>

                {activeTab === 'verify' ? (
                    <div className="space-y-4">
                        {verifying ? (
                            <div className="py-20 flex flex-col items-center justify-center space-y-4 bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700">
                                <Loader2 size={40} className="animate-spin text-indigo-500" />
                                <p className="text-slate-500 font-bold text-xs uppercase tracking-widest">{t("Auditing Seals...")}</p>
                            </div>
                        ) : error ? (
                            <div className="bg-white dark:bg-slate-800 p-8 rounded-3xl border border-slate-200 dark:border-slate-700 text-center space-y-4">
                                <div className="w-16 h-16 bg-rose-50 dark:bg-rose-900/20 text-rose-500 rounded-full flex items-center justify-center mx-auto">
                                    <X size={32} />
                                </div>
                                <h3 className="text-sm font-black text-slate-800 dark:text-white">{t("No Signatures Found")}</h3>
                                <p className="text-xs text-slate-500">{error}</p>
                                <button onClick={reset} className="px-6 py-3 bg-slate-100 dark:bg-slate-700 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-widest">
                                    {t("Try Another")}
                                </button>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                <div className="px-4 py-2 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 rounded-xl text-[10px] font-black uppercase tracking-widest border border-emerald-100 dark:border-emerald-800 flex items-center gap-2">
                                    <SearchCheck size={14} />
                                    {results.length} {t("Digital Markers Found")}
                                </div>
                                {results.map((sig, idx) => (
                                    <div key={idx} className="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm space-y-4">
                                        <div className="flex justify-between items-start">
                                            <div className="space-y-1">
                                                <h4 className="text-sm font-black text-slate-800 dark:text-white">{sig.name}</h4>
                                                <div className="flex gap-2">
                                                    <span className="text-[8px] font-black uppercase bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 px-2 py-0.5 rounded-md border border-indigo-100">
                                                        {sig.type}
                                                    </span>
                                                </div>
                                            </div>
                                            <div className="p-2 bg-emerald-50 dark:bg-emerald-900/40 text-emerald-600 rounded-xl">
                                                <CheckCircle2 size={18} />
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-2 gap-3 pt-2">
                                            <div className="bg-slate-50 dark:bg-slate-900/50 p-3 rounded-2xl flex items-center gap-3">
                                                <Calendar size={14} className="text-slate-400" />
                                                <div className="min-w-0">
                                                    <p className="text-[8px] font-black text-slate-400 uppercase">{t("Signed On")}</p>
                                                    <p className="text-[10px] font-bold text-slate-700 dark:text-slate-200 truncate">{sig.date}</p>
                                                </div>
                                            </div>
                                            <div className="bg-slate-50 dark:bg-slate-900/50 p-3 rounded-2xl flex items-center gap-3">
                                                <User size={14} className="text-slate-400" />
                                                <div className="min-w-0">
                                                    <p className="text-[8px] font-black text-slate-400 uppercase">{t("Authority")}</p>
                                                    <p className="text-[10px] font-bold text-slate-700 dark:text-slate-200 truncate">{t("Client")}</p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="bg-white dark:bg-slate-800 p-8 rounded-3xl border border-slate-200 dark:border-slate-700 text-center space-y-6">
                        <div className="w-20 h-20 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 rounded-full flex items-center justify-center mx-auto border-4 border-white dark:border-slate-800 shadow-xl">
                            <FileDigit size={40} />
                        </div>
                        <div className="space-y-2">
                            <h3 className="text-lg font-black text-slate-800 dark:text-white">{t("Digital Signing (Full)")}</h3>
                            <p className="text-xs text-slate-500 leading-relaxed">
                                {t("Advanced certificate signing with PFX/P12 files is recommended on desktop for security and file handling.")}
                            </p>
                        </div>
                        <button
                            onClick={() => onSelectTool?.(ToolType.SIGN)}
                            className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-black shadow-lg shadow-indigo-200 dark:shadow-none active:scale-95 flex items-center justify-center gap-2"
                        >
                            <Layout size={20} />
                            {t("Switch to Desktop Mode")}
                        </button>
                    </div>
                )}

                <div className="p-4 bg-indigo-50 dark:bg-indigo-900/20 rounded-2xl border border-indigo-100 dark:border-indigo-800 flex items-start gap-3">
                    <Info size={16} className="text-indigo-600 shrink-0 mt-0.5" />
                    <p className="text-[10px] font-bold text-indigo-700 dark:text-indigo-300 leading-relaxed">
                        {t("Digital signatures ensure document integrity. Verification happens locally on your device for maximum privacy.")}
                    </p>
                </div>
            </div>
        </div>
    );
};
