import React, { useState, useMemo, useEffect } from 'react';
import { FileUploader } from '../FileUploader';
import { FileList } from '../FileList';
import { UploadedFile, MergeStatus, CompressionLevel, ToolType } from '../../types';
import { mergePdfs, formatFileSize } from '../../services/pdfService';
import { Download, Loader2, AlertCircle, RefreshCw, Settings, Files, CheckCircle2, Sparkles, Layout } from 'lucide-react';
import { ShareButtons } from '../ShareButtons';
import { ToolInitialHeader } from '../ToolInitialHeader';
import { useTranslation } from 'react-i18next';

import { ProtectedDocumentModal } from '../ProtectedDocumentModal';
import { EncryptionWarningModal } from '../EncryptionWarningModal';
import { PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

// Initialize worker
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

export const MergeMobileTool = ({ initialFile = null, onSelectTool }: { initialFile?: UploadedFile | null, onSelectTool?: (tool: ToolType) => void }) => {
    const { t } = useTranslation();
    const [files, setFiles] = useState<UploadedFile[]>(initialFile ? [initialFile] : []);
    const [status, setStatus] = useState<MergeStatus>(MergeStatus.IDLE);
    const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [压缩, setCompression] = useState<CompressionLevel>(CompressionLevel.NONE);
    const [finalSize, setFinalSize] = useState<string | null>(null);
    const [showProtectedModal, setShowProtectedModal] = useState(false);
    const [showEncryptedModal, setShowEncryptedModal] = useState(false);
    const [encryptedFileName, setEncryptedFileName] = useState('');
    const [encryptedFileType, setEncryptedFileType] = useState('');

    // Handle initialFile changes
    useEffect(() => {
        if (initialFile) {
            setFiles(prev => {
                if (prev.some(f => f.id === initialFile.id || (f.file.name === initialFile.file.name && f.file.size === initialFile.file.size))) {
                    return prev;
                }
                return [...prev, initialFile];
            });
        }
    }, [initialFile]);

    const totalInputSize = useMemo(() => files.reduce((acc, f) => acc + f.file.size, 0), [files]);

    const handleFilesSelected = async (newFiles: UploadedFile[]) => {
        const safeFiles: UploadedFile[] = [];
        let hasEncrypted = false;

        for (const uploadedFile of newFiles) {
            try {
                const buffer = await uploadedFile.file.arrayBuffer();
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
                    setEncryptedFileName(uploadedFile.name);
                    setEncryptedFileType(encryptionMethod);
                    setShowEncryptedModal(true);
                    hasEncrypted = true;
                } else {
                    safeFiles.push(uploadedFile);
                }
            } catch (error: any) {
                if (error.name === 'PasswordException' || error.message?.includes('password')) {
                    setEncryptedFileName(uploadedFile.name);
                    setEncryptedFileType('Password Protected');
                    setShowEncryptedModal(true);
                    hasEncrypted = true;
                }
            }
        }

        if (safeFiles.length > 0) {
            setFiles((prev) => [...prev, ...safeFiles]);
            if (status === MergeStatus.SUCCESS) {
                resetMergeState();
            }
        }
    };

    const resetMergeState = () => {
        setStatus(MergeStatus.IDLE);
        if (downloadUrl) {
            URL.revokeObjectURL(downloadUrl);
            setDownloadUrl(null);
        }
        setErrorMessage(null);
        setFinalSize(null);
    };

    const handleRemoveFile = (id: string) => {
        setFiles((prev) => prev.filter((f) => f.id !== id));
        if (status === MergeStatus.SUCCESS) resetMergeState();
    };

    const handleMoveUp = (index: number) => {
        if (index === 0) return;
        setFiles((prev) => {
            const newFiles = [...prev];
            [newFiles[index - 1], newFiles[index]] = [newFiles[index], newFiles[index - 1]];
            return newFiles;
        });
        if (status === MergeStatus.SUCCESS) resetMergeState();
    };

    const handleMoveDown = (index: number) => {
        if (index === files.length - 1) return;
        setFiles((prev) => {
            const newFiles = [...prev];
            [newFiles[index + 1], newFiles[index]] = [newFiles[index], newFiles[index + 1]];
            return newFiles;
        });
        if (status === MergeStatus.SUCCESS) resetMergeState();
    };

    const handleMerge = async () => {
        if (files.length < 2) return;
        setStatus(MergeStatus.PROCESSING);
        setErrorMessage(null);
        setFinalSize(null);

        try {
            const rawFiles = files.map((f) => f.file);
            const mergedPdfBytes = await mergePdfs(rawFiles, 压缩);
            const blob = new Blob([mergedPdfBytes as any], { type: 'application/pdf' });
            const url = URL.createObjectURL(blob);
            setDownloadUrl(url);
            setFinalSize(formatFileSize(mergedPdfBytes.byteLength));
            setStatus(MergeStatus.SUCCESS);
        } catch (error) {
            console.error("Merge error:", error);
            setErrorMessage(t("An error occurred while merging."));
            setStatus(MergeStatus.ERROR);
        }
    };

    const handleReset = () => {
        if (downloadUrl) URL.revokeObjectURL(downloadUrl);
        setFiles([]);
        setStatus(MergeStatus.IDLE);
        setDownloadUrl(null);
        setErrorMessage(null);
        setFinalSize(null);
        setCompression(CompressionLevel.NONE);
    };

    if (files.length === 0) {
        return (
            <div className="flex-1 flex flex-col p-4 pt-10 overflow-y-auto bg-slate-50 dark:bg-slate-900 transition-colors custom-scrollbar">
                <div className="w-full space-y-6">
                    <div className="flex flex-col items-center text-center space-y-2">
                        <div className="w-16 h-16 bg-indigo-600 dark:bg-indigo-500 rounded-2xl flex items-center justify-center shadow-lg shadow-indigo-200 dark:shadow-none mb-2">
                            <Files size={32} className="text-white" />
                        </div>
                        <h1 className="text-2xl font-black text-slate-900 dark:text-white">{t("Merge PDF (Mobile)")}</h1>
                        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-xs">{t("Combine multiple PDFs quickly and securely on your mobile device.")}</p>
                    </div>

                    <div className="flex justify-center -mt-2">
                        <ShareButtons title={t("Merge PDFs securely with CraniumIT - PDF Tools Mobile")} />
                    </div>

                    <div className="bg-white dark:bg-slate-800 rounded-[2rem] shadow-xl border border-slate-100 dark:border-slate-700 p-6">
                        <FileUploader
                            onFilesSelected={handleFilesSelected}
                            title={t("Tap to upload")}
                            subtitle={t("Select PDFs to combine")}
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 text-center">
                            <div className="w-8 h-8 bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 rounded-lg flex items-center justify-center mx-auto mb-2"><CheckCircle2 size={18} /></div>
                            <h4 className="text-xs font-bold text-slate-700 dark:text-slate-200">{t("Secure")}</h4>
                        </div>
                        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 text-center">
                            <div className="w-8 h-8 bg-emerald-50 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 rounded-lg flex items-center justify-center mx-auto mb-2"><Sparkles size={18} /></div>
                            <h4 className="text-xs font-bold text-slate-700 dark:text-slate-200">{t("Fast")}</h4>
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
        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50 dark:bg-slate-900 custom-scrollbar">
            <div className="flex flex-col gap-4">
                <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-indigo-600 text-white rounded-xl flex items-center justify-center shadow-lg shadow-indigo-200 dark:shadow-none">
                            <Files size={20} />
                        </div>
                        <div>
                            <h1 className="text-lg font-black text-slate-800 dark:text-slate-100">{t("Merge")}</h1>
                            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">{files.length} {t("Files Selected")}</p>
                        </div>
                    </div>
                    <div className="flex gap-2">
                        <button
                            onClick={() => document.getElementById('add-more-input-merge-mobile')?.click()}
                            className="p-2.5 rounded-xl bg-indigo-600 text-white shadow-lg shadow-indigo-200 dark:shadow-none active:scale-95"
                        >
                            <Files size={20} />
                        </button>
                        <input
                            type="file"
                            id="add-more-input-merge-mobile"
                            className="hidden"
                            multiple
                            accept="application/pdf"
                            onChange={(e) => {
                                if (e.target.files) {
                                    const newFiles: UploadedFile[] = Array.from(e.target.files).map((file: File) => ({
                                        id: Math.random().toString(36).substring(7),
                                        file,
                                        name: file.name,
                                        size: formatFileSize(file.size)
                                    }));
                                    handleFilesSelected(newFiles);
                                    e.target.value = '';
                                }
                            }}
                        />
                        <button
                            onClick={handleReset}
                            className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300"
                        >
                            <RefreshCw size={20} />
                        </button>
                        {onSelectTool && (
                            <button
                                onClick={() => onSelectTool(ToolType.MERGE)}
                                className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-800"
                                title={t("Switch to desktop version")}
                            >
                                <Layout size={20} />
                            </button>
                        )}
                    </div>
                </div>

                <FileList
                    files={files}
                    onRemove={handleRemoveFile}
                    onMoveUp={handleMoveUp}
                    onMoveDown={handleMoveDown}
                />

                {files.length === 1 && (
                    <div className="p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-100 dark:border-amber-800 text-amber-700 dark:text-amber-400 rounded-2xl text-xs font-bold flex items-center gap-3">
                        <AlertCircle size={16} />
                        {t("Add at least one more file to merge.")}
                    </div>
                )}

                <div className="space-y-4 pt-4">
                    {status !== MergeStatus.SUCCESS && (
                        <div className="grid grid-cols-2 gap-2">
                            {[
                                { level: CompressionLevel.NONE, label: t('No Compression') },
                                { level: CompressionLevel.MEDIUM, label: t('Medium') },
                            ].map((opt) => (
                                <button
                                    key={opt.level}
                                    onClick={() => setCompression(opt.level)}
                                    className={`py-3 px-2 rounded-xl border-2 font-bold text-xs transition-all ${压缩 === opt.level
                                        ? 'bg-indigo-600 text-white border-indigo-600'
                                        : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-100 dark:border-slate-700'
                                        }`}
                                >
                                    {opt.label}
                                </button>
                            ))}
                        </div>
                    )}

                    {status === MergeStatus.SUCCESS ? (
                        <div className="space-y-3 animate-in fade-in slide-in-from-bottom-2">
                            <div className="p-4 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 rounded-2xl text-center font-bold text-sm">
                                {t("Success • {{size}}", { size: finalSize })}
                            </div>
                            <a
                                href={downloadUrl!}
                                download="merged_document.pdf"
                                className="flex items-center justify-center gap-2 bg-emerald-600 text-white py-4 rounded-2xl font-black shadow-lg shadow-emerald-200 dark:shadow-none active:scale-95"
                            >
                                <Download size={20} />
                                {t("Download PDF")}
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
                            onClick={handleMerge}
                            disabled={files.length < 2 || status === MergeStatus.PROCESSING}
                            className="w-full py-5 rounded-2xl bg-indigo-600 text-white font-black text-lg shadow-xl shadow-indigo-200 dark:shadow-none disabled:bg-indigo-200 dark:disabled:bg-slate-800 disabled:text-indigo-400 active:scale-95 flex items-center justify-center gap-3"
                        >
                            {status === MergeStatus.PROCESSING ? (
                                <>
                                    <Loader2 size={24} className="animate-spin" />
                                    {t("Merging...")}
                                </>
                            ) : (
                                <>
                                    {t("Merge {{count}} Files", { count: files.length })}
                                    <Download size={20} />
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
