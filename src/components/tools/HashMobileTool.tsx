import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { FileUploader } from '../FileUploader';
import { UploadedFile, ToolType, MergeStatus } from '../../types';
import { generatePdfHash, HashResult } from '../../services/pdfService';
import { Shield, Download, Copy, Check, Loader2, RefreshCw, Layout, Hash as HashIcon, Info, ChevronRight } from 'lucide-react';
import { ShareButtons } from '../ShareButtons';

export const HashMobileTool = ({ initialFile = null, onSelectTool }: { initialFile?: UploadedFile | null, onSelectTool?: (tool: ToolType) => void }) => {
    const { t } = useTranslation();
    const [file, setFile] = useState<UploadedFile | null>(initialFile);
    const [status, setStatus] = useState<MergeStatus>(MergeStatus.IDLE);
    const [result, setResult] = useState<HashResult | null>(null);
    const [copied, setCopied] = useState<string | null>(null);
    const [selectedAlgo, setSelectedAlgo] = useState('SHA-256');

    const algorithms = ['SHA-256', 'SHA-512', 'SHA-1'];

    useEffect(() => {
        if (file) {
            handleGenerate();
        }
    }, [file, selectedAlgo]);

    const handleGenerate = async () => {
        if (!file) return;
        setStatus(MergeStatus.PROCESSING);
        setResult(null);
        try {
            const hashResult = await generatePdfHash(file.file, [selectedAlgo]);
            setResult(hashResult);
            setStatus(MergeStatus.SUCCESS);
        } catch (err) {
            setStatus(MergeStatus.ERROR);
        }
    };

    const copyToClipboard = async (text: string) => {
        try {
            await navigator.clipboard.writeText(text);
            setCopied(text);
            setTimeout(() => setCopied(null), 2000);
        } catch (err) { }
    };

    const reset = () => {
        setFile(null);
        setResult(null);
        setStatus(MergeStatus.IDLE);
    };

    if (!file) {
        return (
            <div className="flex-1 flex flex-col p-4 pt-10 overflow-y-auto bg-slate-50 dark:bg-slate-900 custom-scrollbar">
                <div className="w-full space-y-6">
                    <div className="flex flex-col items-center text-center space-y-3">
                        <div className="w-16 h-16 bg-emerald-600 dark:bg-emerald-500 rounded-2xl flex items-center justify-center shadow-lg shadow-emerald-200 dark:shadow-none mb-2">
                            <Shield size={32} className="text-white" />
                        </div>
                        <h1 className="text-2xl font-black text-slate-900 dark:text-white">{t("Generate Hash (Mobile)")}</h1>
                        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-xs">{t("Verify document integrity with cryptographic hashes on the go.")}</p>
                    </div>

                    <div className="flex justify-center -mt-2">
                        <ShareButtons title={`${t("Generate PDF Hash Mobile Title")} | CraniumIT - PDF Tools`} />
                    </div>

                    <div className="bg-white dark:bg-slate-800 rounded-[2rem] shadow-xl border border-slate-100 dark:border-slate-700 p-6">
                        <FileUploader
                            onFilesSelected={(files) => setFile(files[0])}
                            title={t("Tap to upload")}
                            subtitle={t("Generate digital fingerprint")}
                            allowMultiple={false}
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 text-center text-indigo-600">
                            <HashIcon size={24} className="mx-auto mb-2" />
                            <h4 className="text-[10px] font-black uppercase tracking-widest">{t("SHA-256")}</h4>
                        </div>
                        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 text-center text-emerald-600">
                            <Check size={24} className="mx-auto mb-2" />
                            <h4 className="text-[10px] font-black uppercase tracking-widest">{t("Integrity")}</h4>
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
                        <div className="w-10 h-10 bg-emerald-600 text-white rounded-xl flex items-center justify-center shadow-lg shadow-emerald-200 dark:shadow-none shrink-0">
                            <Shield size={20} />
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
                                onClick={() => onSelectTool(ToolType.HASH)}
                                className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-800"
                                title={t("Switch to desktop version")}
                            >
                                <Layout size={20} />
                            </button>
                        )}
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-200 dark:border-slate-700 space-y-6">
                    <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
                        {algorithms.map(algo => (
                            <button
                                key={algo}
                                onClick={() => setSelectedAlgo(algo)}
                                className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap border-2 ${selectedAlgo === algo ? 'bg-indigo-600 text-white border-indigo-600 shadow-lg shadow-indigo-100' : 'bg-slate-50 dark:bg-slate-900 text-slate-400 border-slate-100 dark:border-slate-800'} `}
                            >
                                {algo}
                            </button>
                        ))}
                    </div>

                    {status === MergeStatus.PROCESSING ? (
                        <div className="py-20 flex flex-col items-center justify-center space-y-4">
                            <Loader2 size={40} className="animate-spin text-emerald-500" />
                            <p className="text-slate-500 font-bold text-xs uppercase tracking-widest">{t("Calculating Hash...")}</p>
                        </div>
                    ) : result && (
                        <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2">
                            <div className="bg-slate-50 dark:bg-slate-900/50 p-4 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-3">
                                <div className="flex justify-between items-center">
                                    <span className="text-[10px] font-black text-indigo-600 uppercase tracking-widest">{selectedAlgo} Fingerprint</span>
                                    <button
                                        onClick={() => copyToClipboard(result.hashes[selectedAlgo])}
                                        className={`flex items-center gap-1.5 text-[10px] font-black uppercase transition-all ${copied === result.hashes[selectedAlgo] ? 'text-emerald-500' : 'text-slate-400'} `}
                                    >
                                        {copied === result.hashes[selectedAlgo] ? <><Check size={14} /> {t("Copied")}</> : <><Copy size={14} /> {t("Copy")}</>}
                                    </button>
                                </div>
                                <code className="block text-xs font-mono break-all text-slate-700 dark:text-slate-300 leading-relaxed bg-white dark:bg-slate-950 p-4 rounded-xl border border-slate-100 dark:border-slate-800 shadow-inner">
                                    {result.hashes[selectedAlgo]}
                                </code>
                            </div>

                            <button
                                onClick={() => {
                                    const data = JSON.stringify(result, null, 2);
                                    const blob = new Blob([data], { type: 'application/json' });
                                    const url = URL.createObjectURL(blob);
                                    const a = document.createElement('a');
                                    a.href = url;
                                    a.download = `${file.name}_hash.json`;
                                    a.click();
                                    URL.revokeObjectURL(url);
                                }}
                                className="w-full flex items-center justify-center gap-2 bg-indigo-600 text-white py-4 rounded-2xl font-black shadow-lg shadow-indigo-100 dark:shadow-none active:scale-95"
                            >
                                <Download size={20} />
                                {t("Download JSON Report")}
                            </button>
                        </div>
                    )}
                </div>

                <div className="p-4 bg-emerald-50 dark:bg-emerald-900/20 rounded-2xl border border-emerald-100 dark:border-emerald-800 flex items-start gap-3">
                    <Info size={16} className="text-emerald-600 shrink-0 mt-0.5" />
                    <p className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 leading-relaxed">
                        {t("A cryptographic hash is a unique digital fingerprint. If even one character in the PDF changes, the hash will be completely different.")}
                    </p>
                </div>
            </div>
        </div>
    );
};
