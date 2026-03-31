import React, { useState, useEffect, useMemo } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import { FileUploader } from '../FileUploader';
import { FileList } from '../FileList';
import { UploadedFile, MergeStatus, ToolType } from '../../types';
import { splitPdf, splitPdfToMultiple, formatFileSize } from '../../services/pdfService';
import JSZip from 'jszip';
import { useTranslation } from 'react-i18next';
import { ShareButtons } from '../ShareButtons';
import { ToolInitialHeader } from '../ToolInitialHeader';
import { ProtectedDocumentModal } from '../ProtectedDocumentModal';
import { EncryptionWarningModal } from '../EncryptionWarningModal';
import { PDFDocument } from 'pdf-lib';
import {
    Download,
    Loader2,
    AlertCircle,
    Scissors,
    Split,
    Plus,
    ArrowRight,
    CheckCircle2,
    Sparkles,
    RefreshCw,
    Layout,
    Trash2,
    Info
} from 'lucide-react';

// Set worker
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

interface PageRange {
    from: number;
    to: number;
}

export const SplitMobileTool = ({ initialFile = null, onSelectTool }: { initialFile?: UploadedFile | null, onSelectTool?: (tool: ToolType) => void }) => {
    const { t } = useTranslation();
    const [file, setFile] = useState<UploadedFile | null>(initialFile);
    const [totalPages, setTotalPages] = useState(0);
    const [customRanges, setCustomRanges] = useState<PageRange[]>([{ from: 1, to: 1 }]);
    const [status, setStatus] = useState<MergeStatus>(MergeStatus.IDLE);
    const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [zipResult, setZipResult] = useState(false);
    const [showProtectedModal, setShowProtectedModal] = useState(false);
    const [showEncryptedModal, setShowEncryptedModal] = useState(false);
    const [encryptedFileName, setEncryptedFileName] = useState('');
    const [encryptedFileType, setEncryptedFileType] = useState('');
    const [loadingFile, setLoadingFile] = useState(false);

    useEffect(() => {
        if (file) {
            checkEncryptionAndLoad();
        }
    }, [file]);

    const checkEncryptionAndLoad = async () => {
        if (!file) return;
        setLoadingFile(true);
        try {
            const buffer = await file.file.arrayBuffer();

            let isEncrypted = false;
            let encryptionMethod = 'Unknown';

            try {
                const pdfLibDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
                if (pdfLibDoc.isEncrypted || !!pdfLibDoc.context.trailerInfo.Encrypt) {
                    isEncrypted = true;
                    encryptionMethod = 'Restricted Permissions';
                }
            } catch (libErr) {
                console.warn("Structural check failed:", libErr);
            }

            const bufferForPdfJs = buffer.slice(0);
            const loadingTask = pdfjsLib.getDocument({ data: bufferForPdfJs });
            const pdf = await loadingTask.promise;

            if (!isEncrypted) {
                try {
                    const meta = await pdf.getMetadata().catch(() => ({ info: {} }));
                    const info = meta.info as any;
                    if (info?.IsEncrypted === 'True' || info?.IsEncrypted === 'true' || info?.IsEncrypted === true ||
                        (pdf as any).isEncrypted || (pdf as any)._pdfInfo?.isEncrypted || !!(pdf as any)._pdfInfo?.encryptFilterName) {
                        isEncrypted = true;
                        encryptionMethod = (pdf as any)._pdfInfo?.encryptFilterName || 'Standard Encryption';
                    }
                } catch (e) {
                    console.warn("PDF.js metadata check warning:", e);
                }
            }

            if (isEncrypted) {
                setEncryptedFileName(file.name);
                setEncryptedFileType(encryptionMethod);
                setShowEncryptedModal(true);
                setFile(null);
            } else {
                setTotalPages(pdf.numPages);
                if (pdf.numPages > 1) {
                    setCustomRanges([{ from: 1, to: pdf.numPages }]);
                }
            }
        } catch (error: any) {
            if (error.name === 'PasswordException' || error.message?.includes('password')) {
                setEncryptedFileName(file.name);
                setEncryptedFileType('Password Protected');
                setShowEncryptedModal(true);
                setFile(null);
            }
        } finally {
            setLoadingFile(false);
        }
    };

    const handleSplit = async () => {
        if (!file) return;
        setStatus(MergeStatus.PROCESSING);
        setErrorMessage(null);

        try {
            const rangeStr = customRanges.map(r => `${r.from}-${r.to}`).join(', ');

            if (customRanges.length === 1) {
                // Single range - single PDF
                const splitBytes = await splitPdf(file.file, rangeStr);
                const blob = new Blob([splitBytes as any], { type: 'application/pdf' });
                setDownloadUrl(URL.createObjectURL(blob));
                setZipResult(false);
            } else {
                // Multiple ranges - ZIP
                const results = await splitPdfToMultiple(file.file, rangeStr);
                if (results.length === 1) {
                    const blob = new Blob([results[0].data as any], { type: 'application/pdf' });
                    setDownloadUrl(URL.createObjectURL(blob));
                    setZipResult(false);
                } else {
                    const zip = new JSZip();
                    results.forEach(res => {
                        zip.file(res.name, res.data);
                    });
                    const zipBlob = await zip.generateAsync({ type: 'blob' });
                    setDownloadUrl(URL.createObjectURL(zipBlob));
                    setZipResult(true);
                }
            }
            setStatus(MergeStatus.SUCCESS);
        } catch (error) {
            console.error("Split error:", error);
            setErrorMessage(t("An error occurred while splitting."));
            setStatus(MergeStatus.ERROR);
        }
    };

    const handleReset = () => {
        if (downloadUrl) URL.revokeObjectURL(downloadUrl);
        setFile(null);
        setTotalPages(0);
        setCustomRanges([{ from: 1, to: 1 }]);
        setStatus(MergeStatus.IDLE);
        setDownloadUrl(null);
        setErrorMessage(null);
    };

    const addRange = () => {
        const lastRange = customRanges[customRanges.length - 1];
        const nextStart = Math.min(lastRange.to + 1, totalPages);
        setCustomRanges([...customRanges, { from: nextStart, to: totalPages }]);
    };

    const removeRange = (index: number) => {
        if (customRanges.length <= 1) return;
        setCustomRanges(customRanges.filter((_, i) => i !== index));
    };

    const updateRange = (index: number, field: keyof PageRange, value: number) => {
        const num = Math.max(1, Math.min(totalPages, value));
        const newRanges = [...customRanges];
        newRanges[index] = { ...newRanges[index], [field]: num };
        setCustomRanges(newRanges);
    };

    if (!file) {
        return (
            <div className="flex-1 flex flex-col p-4 pt-10 overflow-y-auto bg-slate-50 dark:bg-slate-900 transition-colors custom-scrollbar">
                <div className="w-full space-y-6">
                    <div className="flex flex-col items-center text-center space-y-2">
                        <div className="w-16 h-16 bg-pink-600 dark:bg-pink-500 rounded-2xl flex items-center justify-center shadow-lg shadow-pink-200 dark:shadow-none mb-2">
                            <Split size={32} className="text-white" />
                        </div>
                        <h1 className="text-2xl font-black text-slate-900 dark:text-white">{t("Split PDF (Mobile)")}</h1>
                        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-xs">{t("Extract pages or split your PDF into parts on your mobile device.")}</p>
                    </div>

                    <div className="bg-white dark:bg-slate-800 rounded-[2rem] shadow-xl border border-slate-100 dark:border-slate-700 p-6">
                        <FileUploader
                            onFilesSelected={(files) => setFile(files[0])}
                            title={t("Tap to upload")}
                            subtitle={t("Select PDF to split")}
                            allowMultiple={false}
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 text-center">
                            <div className="w-8 h-8 bg-pink-50 dark:bg-pink-900/40 text-pink-600 dark:text-pink-400 rounded-lg flex items-center justify-center mx-auto mb-2"><Scissors size={18} /></div>
                            <h4 className="text-xs font-bold text-slate-700 dark:text-slate-200">{t("Extract")}</h4>
                        </div>
                        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 text-center">
                            <div className="w-8 h-8 bg-emerald-50 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 rounded-lg flex items-center justify-center mx-auto mb-2"><Sparkles size={18} /></div>
                            <h4 className="text-xs font-bold text-slate-700 dark:text-slate-200">{t("Simple")}</h4>
                        </div>
                    </div>

                    <div className="flex justify-center">
                        <ShareButtons title={t("Split PDF Pages Online - CraniumIT - PDF Tools Mobile")} />
                    </div>
                </div>
                {showProtectedModal && <ProtectedDocumentModal onClose={() => setShowProtectedModal(false)} />}
                <EncryptionWarningModal
                    isOpen={showEncryptedModal}
                    onClose={() => setShowEncryptedModal(false)}
                    fileName={encryptedFileName}
                    encryptionType={encryptedFileType}
                />
            </div>
        );
    }

    return (
        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50 dark:bg-slate-900 custom-scrollbar">
            <div className="flex flex-col gap-4">
                {/* Header Section */}
                <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-pink-600 text-white rounded-xl flex items-center justify-center shadow-lg shadow-pink-200 dark:shadow-none">
                            <Split size={20} />
                        </div>
                        <div className="min-w-0">
                            <h1 className="text-lg font-black text-slate-800 dark:text-slate-100 truncate">{file.name}</h1>
                            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">{totalPages} {t("Pages")}</p>
                        </div>
                    </div>
                    <div className="flex gap-2 shrink-0">
                        <button
                            onClick={handleReset}
                            className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300"
                        >
                            <RefreshCw size={20} />
                        </button>
                        {onSelectTool && (
                            <button
                                onClick={() => onSelectTool(ToolType.SPLIT)}
                                className="p-2.5 rounded-xl bg-pink-50 dark:bg-pink-900/30 text-pink-600 dark:text-pink-400 border border-pink-100 dark:border-pink-800"
                                title={t("Switch to desktop version")}
                            >
                                <Layout size={20} />
                            </button>
                        )}
                    </div>
                </div>

                {loadingFile ? (
                    <div className="py-20 flex flex-col items-center justify-center space-y-4 bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700">
                        <Loader2 size={40} className="animate-spin text-pink-500" />
                        <p className="text-slate-500 font-bold">{t("Analyzing PDF...")}</p>
                    </div>
                ) : (
                    <>
                        {/* Range Selection Card */}
                        <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 space-y-6">
                            <div className="flex items-center justify-between">
                                <h3 className="text-sm font-black text-slate-800 dark:text-slate-100 uppercase tracking-wider flex items-center gap-2">
                                    <Scissors size={16} className="text-pink-500" />
                                    {t("Split Ranges")}
                                </h3>
                                <button
                                    onClick={addRange}
                                    className="text-xs font-black text-pink-600 bg-pink-50 dark:bg-pink-900/30 px-3 py-1.5 rounded-lg flex items-center gap-1.5 active:scale-95 transition-all"
                                >
                                    <Plus size={14} />
                                    {t("Add Range")}
                                </button>
                            </div>

                            <div className="space-y-4">
                                {customRanges.map((range, idx) => (
                                    <div key={idx} className="relative bg-slate-50 dark:bg-slate-900/50 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 animate-in fade-in slide-in-from-right-4 duration-300" style={{ animationDelay: `${idx * 100}ms` }}>
                                        <div className="flex items-center gap-4">
                                            <div className="flex-1 space-y-1">
                                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t("From Page")}</label>
                                                <input
                                                    type="number"
                                                    value={range.from}
                                                    onChange={(e) => updateRange(idx, 'from', parseInt(e.target.value))}
                                                    className="w-full bg-white dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 rounded-xl px-4 py-2 font-black text-lg outline-none focus:border-pink-500 transition-colors"
                                                />
                                            </div>
                                            <div className="flex items-center justify-center pt-5 text-slate-300">
                                                <ArrowRight size={24} />
                                            </div>
                                            <div className="flex-1 space-y-1">
                                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t("To Page")}</label>
                                                <input
                                                    type="number"
                                                    value={range.to}
                                                    onChange={(e) => updateRange(idx, 'to', parseInt(e.target.value))}
                                                    className="w-full bg-white dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 rounded-xl px-4 py-2 font-black text-lg outline-none focus:border-pink-500 transition-colors"
                                                />
                                            </div>
                                        </div>
                                        {customRanges.length > 1 && (
                                            <button
                                                onClick={() => removeRange(idx)}
                                                className="absolute -top-2 -right-2 w-7 h-7 bg-white dark:bg-slate-800 text-rose-500 rounded-full shadow-md border border-slate-100 dark:border-slate-700 flex items-center justify-center active:scale-95"
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        )}
                                    </div>
                                ))}
                            </div>

                            <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-2xl border border-blue-100 dark:border-blue-900/30 flex items-start gap-3">
                                <Info size={16} className="text-blue-500 shrink-0 mt-0.5" />
                                <p className="text-[10px] text-blue-700 dark:text-blue-300 font-bold leading-relaxed">
                                    {customRanges.length > 1
                                        ? t("Multiple ranges will be extracted and bundled into a ZIP file.")
                                        : t("The specified range will be extracted into a new PDF file.")}
                                </p>
                            </div>
                        </div>

                        {/* Status and Action Section */}
                        <div className="space-y-4 pt-2">
                            {status === MergeStatus.SUCCESS ? (
                                <div className="space-y-3 animate-in fade-in slide-in-from-bottom-2">
                                    <div className="p-4 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 rounded-2xl text-center font-bold text-sm">
                                        {zipResult ? t("Split Complete • ZIP Archive Ready") : t("Split Complete • PDF Ready")}
                                    </div>
                                    <a
                                        href={downloadUrl!}
                                        download={zipResult ? "split_pdfs.zip" : "split_document.pdf"}
                                        className="flex items-center justify-center gap-2 bg-emerald-600 text-white py-4 rounded-2xl font-black shadow-lg shadow-emerald-200 dark:shadow-none active:scale-95"
                                    >
                                        <Download size={20} />
                                        {zipResult ? t("Download ZIP") : t("Download PDF")}
                                    </a>
                                    <button
                                        onClick={handleReset}
                                        className="w-full py-4 rounded-2xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold"
                                    >
                                        {t("Start Over")}
                                    </button>
                                </div>
                            ) : (
                                <button
                                    onClick={handleSplit}
                                    disabled={status === MergeStatus.PROCESSING}
                                    className="w-full py-5 rounded-3xl bg-pink-600 text-white font-black text-xl shadow-xl shadow-pink-200 dark:shadow-none disabled:bg-pink-200 dark:disabled:bg-slate-800 disabled:text-pink-400 active:scale-95 flex items-center justify-center gap-3"
                                >
                                    {status === MergeStatus.PROCESSING ? (
                                        <>
                                            <Loader2 size={24} className="animate-spin" />
                                            {t("Splitting...")}
                                        </>
                                    ) : (
                                        <>
                                            {t("Split PDF")}
                                        </>
                                    )}
                                </button>
                            )}

                            {errorMessage && (
                                <div className="p-4 bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 rounded-2xl border border-rose-100 text-xs font-bold flex items-center gap-2">
                                    <AlertCircle size={16} />
                                    {errorMessage}
                                </div>
                            )}
                        </div>
                    </>
                )}
            </div>
            {showProtectedModal && <ProtectedDocumentModal onClose={() => setShowProtectedModal(false)} />}
            <EncryptionWarningModal
                isOpen={showEncryptedModal}
                onClose={() => setShowEncryptedModal(false)}
                fileName={encryptedFileName}
                encryptionType={encryptedFileType}
            />
        </div>
    );
};
