import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { FileUploader } from '../FileUploader';
import { UploadedFile, MergeStatus, ToolType } from '../../types';
import { addPageNumbers, PageNumberPosition, PageNumberFormat } from '../../services/pdfService';
import { Download, Loader2, AlertCircle, Hash, RefreshCw, Layout, CheckCircle2, Settings2, Palette, File as FileIcon, Type } from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import { ProtectedDocumentModal } from '../ProtectedDocumentModal';
import { EncryptionWarningModal } from '../EncryptionWarningModal';
import { PDFDocument } from 'pdf-lib';
import { ShareButtons } from '../ShareButtons';

// Set worker
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

export const PageNumberMobileTool = ({ initialFile = null, onSelectTool }: { initialFile?: UploadedFile | null, onSelectTool?: (tool: ToolType) => void }) => {
    const { t } = useTranslation();
    const [file, setFile] = useState<UploadedFile | null>(initialFile);
    const [status, setStatus] = useState<MergeStatus>(MergeStatus.IDLE);
    const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [loadingFile, setLoadingFile] = useState(false);

    // Options
    const [startFrom, setStartFrom] = useState<number>(1);
    const [position, setPosition] = useState<PageNumberPosition>('bc');
    const [format, setFormat] = useState<PageNumberFormat>('p-n-of-total');
    const [color, setColor] = useState<string>('#0f172a');

    const [showProtectedModal, setShowProtectedModal] = useState(false);
    const [showEncryptedModal, setShowEncryptedModal] = useState(false);
    const [encryptedFileName, setEncryptedFileName] = useState('');
    const [encryptedFileType, setEncryptedFileType] = useState('');

    useEffect(() => {
        if (file) {
            checkEncryption();
        }
    }, [file]);

    const checkEncryption = async () => {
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

    const handleProcess = async () => {
        if (!file) return;
        setStatus(MergeStatus.PROCESSING);
        setError(null);

        try {
            const pdfBytes = await addPageNumbers(file.file, startFrom, position, format, 'Helvetica', false, false, false, color);
            const blob = new Blob([pdfBytes as any], { type: 'application/pdf' });
            const url = URL.createObjectURL(blob);
            setDownloadUrl(url);
            setStatus(MergeStatus.SUCCESS);
        } catch (err) {
            console.error(err);
            setError(t("Failed to add page numbers. The file might be protected."));
            setStatus(MergeStatus.ERROR);
        }
    };

    const reset = () => {
        if (downloadUrl) URL.revokeObjectURL(downloadUrl);
        setFile(null);
        setStatus(MergeStatus.IDLE);
        setDownloadUrl(null);
        setError(null);
    };

    if (!file) {
        return (
            <div className="flex-1 flex flex-col p-4 pt-10 overflow-y-auto bg-slate-50 dark:bg-slate-900 transition-colors custom-scrollbar">
                <div className="w-full space-y-6">
                    <div className="flex flex-col items-center text-center space-y-3">
                        <div className="w-16 h-16 bg-teal-600 dark:bg-teal-500 rounded-2xl flex items-center justify-center shadow-lg shadow-teal-200 dark:shadow-none mb-2">
                            <Hash size={32} className="text-white" />
                        </div>
                        <h1 className="text-2xl font-black text-slate-900 dark:text-white">{t("Page Numbers (Mobile)")}</h1>
                        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-xs">{t("Add page numbering to your PDF documents quickly on your mobile device.")}</p>
                    </div>

                    <div className="flex justify-center -mt-2">
                        <ShareButtons title={`${t("Add PDF Page Numbers Mobile Title")} | CraniumIT - PDF Tools`} />
                    </div>

                    <div className="bg-white dark:bg-slate-800 rounded-[2rem] shadow-xl border border-slate-100 dark:border-slate-700 p-6">
                        <FileUploader
                            onFilesSelected={(files) => setFile(files[0])}
                            title={t("Tap to upload")}
                            subtitle={t("Select PDF file")}
                            allowMultiple={false}
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 text-center">
                            <div className="w-8 h-8 bg-purple-50 dark:bg-purple-900/40 text-purple-600 dark:text-purple-400 rounded-lg flex items-center justify-center mx-auto mb-2"><Type size={18} /></div>
                            <h4 className="text-xs font-bold text-slate-700 dark:text-slate-200">{t("Custom Fonts")}</h4>
                        </div>
                        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 text-center">
                            <div className="w-8 h-8 bg-amber-50 dark:bg-amber-900/40 text-amber-600 dark:text-amber-400 rounded-lg flex items-center justify-center mx-auto mb-2"><Settings2 size={18} /></div>
                            <h4 className="text-xs font-bold text-slate-700 dark:text-slate-200">{t("Positioning")}</h4>
                        </div>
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
        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50 dark:bg-slate-900 custom-scrollbar pb-24">
            <div className="flex flex-col gap-4">
                {/* Compact Header */}
                <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-teal-600 text-white rounded-xl flex items-center justify-center shadow-lg shadow-teal-200 dark:shadow-none">
                            <Hash size={20} />
                        </div>
                        <div className="min-w-0">
                            <h1 className="text-lg font-black text-slate-800 dark:text-slate-100 truncate">{file.name}</h1>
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
                                onClick={() => onSelectTool(ToolType.NUMBER_PAGES)}
                                className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-800"
                                title={t("Switch to desktop version")}
                            >
                                <Layout size={20} />
                            </button>
                        )}
                    </div>
                </div>

                {loadingFile ? (
                    <div className="py-20 flex flex-col items-center justify-center space-y-4 bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700">
                        <Loader2 size={40} className="animate-spin text-teal-500" />
                        <p className="text-slate-500 font-bold">{t("Analyzing PDF...")}</p>
                    </div>
                ) : (
                    <>
                        {/* Configuration Card */}
                        <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 space-y-6">
                            {/* Start From Input */}
                            <div className="space-y-2">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                                    <Hash size={12} /> {t("Start From Page")}
                                </label>
                                <input
                                    type="number"
                                    value={startFrom}
                                    onChange={(e) => setStartFrom(parseInt(e.target.value) || 1)}
                                    className="w-full p-4 rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-900 focus:ring-4 focus:ring-teal-100 dark:focus:ring-teal-900/30 outline-none font-black text-2xl"
                                    min="1"
                                />
                            </div>

                            <div className="h-px bg-slate-100 dark:bg-slate-700" />

                            {/* Format Selection */}
                            <div className="space-y-3">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                                    <FileIcon size={12} /> {t("Page Number Format")}
                                </label>
                                <div className="grid grid-cols-1 gap-2">
                                    {[
                                        { id: 'n', label: '1, 2, 3...', desc: t('Simple') },
                                        { id: 'p-n-of-total', label: 'Page 1 of N', desc: t('Full Format') }
                                    ].map(f => (
                                        <button
                                            key={f.id}
                                            onClick={() => setFormat(f.id as PageNumberFormat)}
                                            className={`flex items-center justify-between p-4 rounded-xl border-2 transition-all ${format === f.id ? 'bg-teal-50 dark:bg-teal-900/20 text-teal-700 dark:text-teal-400 border-teal-500' : 'bg-white dark:bg-slate-900 text-slate-500 border-slate-100 dark:border-slate-700'}`}
                                        >
                                            <div className="text-left">
                                                <div className="text-xs font-black">{f.label}</div>
                                                <div className="text-[10px] font-bold text-slate-400">{f.desc}</div>
                                            </div>
                                            <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${format === f.id ? 'border-teal-500' : 'border-slate-200'}`}>
                                                {format === f.id && <div className="w-2 h-2 rounded-full bg-teal-500" />}
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="h-px bg-slate-100 dark:bg-slate-700" />

                            {/* Position Selection */}
                            <div className="space-y-3">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                                    <Settings2 size={12} /> {t("Position")}
                                </label>
                                <div className="bg-slate-50 dark:bg-slate-900 rounded-2xl p-4 flex flex-col items-center gap-4">
                                    <div className="relative w-28 h-36 bg-white dark:bg-slate-800 rounded-lg shadow-inner border border-slate-100 dark:border-slate-800 flex flex-col justify-between p-2">
                                        <div className="flex justify-between">
                                            {['tl', 'tc', 'tr'].map(p => (
                                                <button
                                                    key={p}
                                                    onClick={() => setPosition(p as PageNumberPosition)}
                                                    className={`w-6 h-6 rounded flex items-center justify-center ${position === p ? 'bg-teal-500' : 'bg-slate-100 dark:bg-slate-700'}`}
                                                >
                                                    <div className={`w-1 h-1 rounded-full ${position === p ? 'bg-white' : 'bg-slate-300'}`} />
                                                </button>
                                            ))}
                                        </div>
                                        <div className="flex justify-between">
                                            {['bl', 'bc', 'br'].map(p => (
                                                <button
                                                    key={p}
                                                    onClick={() => setPosition(p as PageNumberPosition)}
                                                    className={`w-6 h-6 rounded flex items-center justify-center ${position === p ? 'bg-teal-500' : 'bg-slate-100 dark:bg-slate-700'}`}
                                                >
                                                    <div className={`w-1 h-1 rounded-full ${position === p ? 'bg-white' : 'bg-slate-300'}`} />
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                    <span className="text-[10px] font-black text-teal-600 uppercase tracking-[0.2em]">{position.toUpperCase()}</span>
                                </div>
                            </div>

                            <div className="h-px bg-slate-100 dark:bg-slate-700" />

                            {/* Color Palette */}
                            <div className="space-y-3">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                                    <Palette size={12} /> {t("Text Color")}
                                </label>
                                <div className="flex flex-wrap gap-2 justify-center">
                                    {['#0f172a', '#334155', '#475569', '#64748b', '#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6', '#6366f1', '#a855f7', '#ec4899'].map(c => (
                                        <button
                                            key={c}
                                            onClick={() => setColor(c)}
                                            className={`w-7 h-7 rounded-full border-2 ${color === c ? 'border-teal-500 scale-110 shadow-md shadow-teal-100' : 'border-transparent'}`}
                                            style={{ backgroundColor: c }}
                                        />
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Fixed Action Button */}
                        <div className="fixed bottom-0 left-0 right-0 p-4 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-t border-slate-200 dark:border-slate-800 z-50">
                            {status === MergeStatus.SUCCESS ? (
                                <div className="flex gap-3">
                                    <a
                                        href={downloadUrl!}
                                        download={`numbered_${file.name}`}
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
                                    disabled={status === MergeStatus.PROCESSING}
                                    className="w-full py-4 rounded-2xl bg-teal-600 text-white font-black text-lg shadow-xl shadow-teal-200 dark:shadow-none active:scale-95 flex items-center justify-center gap-3 disabled:opacity-50"
                                >
                                    {status === MergeStatus.PROCESSING ? (
                                        <><Loader2 size={24} className="animate-spin" /> {t("Numbering...")}</>
                                    ) : (
                                        <>{t("Add Page Numbers")}</>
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
