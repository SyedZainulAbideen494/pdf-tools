import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { FileUploader } from '../FileUploader';
import { UploadedFile, ToolType, MergeStatus } from '../../types';
import { Eye, Download, AlertCircle, Loader2, Shield, Search, Info, CheckCircle2, History, Layout, RefreshCw, AlertTriangle, ChevronRight } from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import { ShareButtons } from '../ShareButtons';

// Configure PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url
).toString();

export const SteganographyMobileTool = ({ initialFile = null, onSelectTool }: { initialFile?: UploadedFile | null, onSelectTool?: (tool: ToolType) => void }) => {
    const { t } = useTranslation();
    const [file, setFile] = useState<UploadedFile | null>(initialFile);
    const [status, setStatus] = useState<MergeStatus>(MergeStatus.IDLE);
    const [risk, setRisk] = useState<'low' | 'medium' | 'high'>('low');
    const [findings, setFindings] = useState<any[]>([]);

    useEffect(() => {
        if (file) {
            handleAnalyze();
        }
    }, [file]);

    const handleAnalyze = async () => {
        if (!file) return;
        setStatus(MergeStatus.PROCESSING);
        setFindings([]);
        setRisk('low');

        try {
            const arrayBuffer = await file.file.arrayBuffer();
            const pdfJsData = new Uint8Array(arrayBuffer);
            const pdfDoc = await pdfjsLib.getDocument({ data: pdfJsData }).promise;

            const results: any[] = [];

            // 1. Check EOF Injection
            const text = new TextDecoder().decode(pdfJsData);
            const lastEOF = text.lastIndexOf('%%EOF');
            if (lastEOF !== -1) {
                const trailing = text.substring(lastEOF + 5).trim();
                if (trailing.length > 5) {
                    results.push({
                        type: 'EOF Injection',
                        severity: 'high',
                        desc: t("Hidden data found after file end (EOF).")
                    });
                }
            }

            // 2. Check Metadata
            const metadata = await pdfDoc.getMetadata();
            if (metadata.info) {
                const info = metadata.info as any;
                if (info.Producer?.includes('Stegano') || info.Keywords?.includes('base64')) {
                    results.push({
                        type: 'Metadata Anomaly',
                        severity: 'medium',
                        desc: t("Suspicious patterns detected in document metadata.")
                    });
                }
            }

            // 3. Simple Hidden Text Check (First 3 pages)
            const maxPages = Math.min(3, pdfDoc.numPages);
            let foundSmallText = false;
            for (let i = 1; i <= maxPages; i++) {
                const page = await pdfDoc.getPage(i);
                const content = await page.getTextContent();
                content.items.forEach((item: any) => {
                    const size = Math.abs(item.transform?.[3] || 0);
                    if (size > 0 && size < 1) foundSmallText = true;
                });
            }
            if (foundSmallText) {
                results.push({
                    type: 'Hidden Text',
                    severity: 'medium',
                    desc: t("Extremely small text (invisible) detected in content.")
                });
            }

            setFindings(results);
            if (results.some(r => r.severity === 'high')) setRisk('high');
            else if (results.length > 0) setRisk('medium');
            else setRisk('low');

            setStatus(MergeStatus.SUCCESS);
        } catch (err) {
            console.error(err);
            setStatus(MergeStatus.ERROR);
        }
    };

    const reset = () => {
        setFile(null);
        setFindings([]);
        setRisk('low');
        setStatus(MergeStatus.IDLE);
    };

    if (!file) {
        return (
            <div className="flex-1 flex flex-col p-4 pt-10 overflow-y-auto bg-slate-50 dark:bg-slate-900 custom-scrollbar">
                <div className="w-full space-y-6">
                    <div className="flex flex-col items-center text-center space-y-3">
                        <div className="w-16 h-16 bg-slate-900 dark:bg-slate-800 rounded-2xl flex items-center justify-center shadow-lg mb-2">
                            <Eye size={32} className="text-white" />
                        </div>
                        <h1 className="text-2xl font-black text-slate-900 dark:text-white">{t("Detect Steganography (Mobile)")}</h1>
                        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-xs">{t("Scan PDFs for hidden messages, EOF injections, and secret data.")}</p>
                    </div>

                    <div className="flex justify-center -mt-2">
                        <ShareButtons title={`${t("Detect Steganography Mobile Title")} | CraniumIT - PDF Tools`} />
                    </div>

                    <div className="bg-white dark:bg-slate-800 rounded-[2rem] shadow-xl border border-slate-100 dark:border-slate-700 p-6">
                        <FileUploader
                            onFilesSelected={(files) => setFile(files[0])}
                            title={t("Tap to upload")}
                            subtitle={t("Reveal hidden secrets")}
                            allowMultiple={false}
                        />
                    </div>

                    <div className="bg-indigo-600 rounded-3xl p-6 text-white shadow-xl flex items-center gap-4">
                        <div className="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center shrink-0">
                            <Shield size={24} />
                        </div>
                        <div>
                            <h4 className="text-sm font-black uppercase tracking-widest">{t("Forensic Scan")}</h4>
                            <p className="text-[10px] text-indigo-100 font-bold leading-relaxed">{t("We use advanced structural analysis to find anomalies that normal viewers miss.")}</p>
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
                        <div className="w-10 h-10 bg-slate-900 text-white rounded-xl flex items-center justify-center shadow-lg shrink-0">
                            <Eye size={20} />
                        </div>
                        <div className="min-w-0">
                            <h1 className="text-sm font-black text-slate-800 dark:text-slate-100 truncate">{file.name}</h1>
                            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">{t("Forensic Analysis")}</p>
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
                                onClick={() => onSelectTool(ToolType.STEGANOGRAPHY)}
                                className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-800"
                                title={t("Switch to desktop version")}
                            >
                                <Layout size={20} />
                            </button>
                        )}
                    </div>
                </div>

                {status === MergeStatus.PROCESSING ? (
                    <div className="py-20 flex flex-col items-center justify-center space-y-4 bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700">
                        <Loader2 size={40} className="animate-spin text-indigo-500" />
                        <p className="text-slate-500 font-bold text-xs uppercase tracking-widest">{t("Scanning Structure...")}</p>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {/* Risk Level Card */}
                        <div className={`p-6 rounded-3xl border-2 flex items-center justify-between ${risk === 'high' ? 'bg-rose-50 border-rose-200 text-rose-600' : risk === 'medium' ? 'bg-amber-50 border-amber-200 text-amber-600' : 'bg-emerald-50 border-emerald-200 text-emerald-600'} `}>
                            <div className="space-y-1">
                                <p className="text-[10px] font-black uppercase tracking-widest opacity-70">{t("Risk Assessment")}</p>
                                <h2 className="text-2xl font-black uppercase italic tracking-tighter">
                                    {risk === 'high' ? t("High Risk") : risk === 'medium' ? t("Medium Risk") : t("Clean")}
                                </h2>
                            </div>
                            {risk === 'high' ? <AlertCircle size={48} /> : risk === 'medium' ? <AlertTriangle size={48} /> : <CheckCircle2 size={48} />}
                        </div>

                        {findings.length > 0 ? (
                            <div className="space-y-3">
                                <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-1">{t("Anomaly Details")}</h3>
                                {findings.map((f, idx) => (
                                    <div key={idx} className="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm flex gap-4">
                                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${f.severity === 'high' ? 'bg-rose-100 text-rose-600' : 'bg-amber-100 text-amber-600'} `}>
                                            <Search size={20} />
                                        </div>
                                        <div className="space-y-1">
                                            <h4 className="text-sm font-black text-slate-800 dark:text-white">{f.type}</h4>
                                            <p className="text-xs text-slate-500 font-bold leading-relaxed">{f.desc}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="bg-white dark:bg-slate-800 p-8 rounded-3xl border border-slate-200 dark:border-slate-700 text-center space-y-4">
                                <div className="w-16 h-16 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-500 rounded-full flex items-center justify-center mx-auto">
                                    <CheckCircle2 size={32} />
                                </div>
                                <h3 className="text-sm font-black text-slate-800 dark:text-white">{t("No Anomalies Detected")}</h3>
                                <p className="text-xs text-slate-500">{t("Our structural scan did not find any obvious hidden data or structural injections in this PDF.")}</p>
                            </div>
                        )}

                        <div className="p-4 bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3">
                            <div className="flex items-center gap-2 text-slate-400">
                                <Info size={14} />
                                <span className="text-[10px] font-black uppercase tracking-widest">{t("Analysis Limitations")}</span>
                            </div>
                            <p className="text-[10px] font-bold text-slate-500 leading-relaxed">
                                {t("Mobile analysis performs structural scans for known steganography techniques. For deep heuristic analysis and hidden data creation, use the desktop version.")}
                            </p>
                            <button
                                onClick={() => onSelectTool?.(ToolType.STEGANOGRAPHY)}
                                className="w-full py-3 bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-xl text-[10px] font-black uppercase tracking-widest border border-slate-200 dark:border-slate-600 active:scale-95"
                            >
                                {t("Switch to Desktop Mode")}
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};
