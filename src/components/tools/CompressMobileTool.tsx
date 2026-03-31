import React, { useState, useEffect } from 'react';
import { FileUploader } from '../FileUploader';
import { UploadedFile, MergeStatus, CompressionLevel, CompressionConfig, ToolType } from '../../types';
import { compressPdf, formatFileSize } from '../../services/pdfService';
import { Download, Loader2, AlertCircle, Minimize2, RefreshCw, Layout, FileText, CheckCircle2, Search, SearchX, Gauge } from 'lucide-react';
import { ShareButtons } from '../ShareButtons';
import { useTranslation } from 'react-i18next';
import * as pdfjsLib from 'pdfjs-dist';
import { ProtectedDocumentModal } from '../ProtectedDocumentModal';
import { EncryptionWarningModal } from '../EncryptionWarningModal';
import { PDFDocument } from 'pdf-lib';

// Set worker
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

export const CompressMobileTool = ({ initialFile = null, onSelectTool }: { initialFile?: UploadedFile | null, onSelectTool?: (tool: ToolType) => void }) => {
    const { t } = useTranslation();
    const [file, setFile] = useState<UploadedFile | null>(initialFile);
    const [status, setStatus] = useState<MergeStatus>(MergeStatus.IDLE);
    const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
    const [compression, setCompression] = useState<CompressionLevel>(CompressionLevel.MEDIUM);
    const [error, setError] = useState<string | null>(null);
    const [actualCompressedSize, setActualCompressedSize] = useState<number | null>(null);
    const [loadingFile, setLoadingFile] = useState(false);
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

    const handleCompress = async () => {
        if (!file) return;
        setStatus(MergeStatus.PROCESSING);
        setError(null);

        const config: CompressionConfig = {
            level: compression,
        };

        try {
            const compressedBytes = await compressPdf(file.file, config);
            const blob = new Blob([compressedBytes as any], { type: 'application/pdf' });
            const url = URL.createObjectURL(blob);
            setDownloadUrl(url);
            setActualCompressedSize(blob.size);
            setStatus(MergeStatus.SUCCESS);
        } catch (err) {
            console.error(err);
            setError(t("Compression failed. The file might be protected or corrupted."));
            setStatus(MergeStatus.ERROR);
        }
    };

    const reset = () => {
        if (downloadUrl) URL.revokeObjectURL(downloadUrl);
        setFile(null);
        setStatus(MergeStatus.IDLE);
        setDownloadUrl(null);
        setError(null);
        setActualCompressedSize(null);
        setCompression(CompressionLevel.MEDIUM);
    };

    if (!file) {
        return (
            <div className="flex-1 flex flex-col p-4 pt-10 overflow-y-auto bg-slate-50 dark:bg-slate-900 transition-colors custom-scrollbar font-sans">
                <div className="w-full space-y-6">
                    <div className="flex flex-col items-center text-center space-y-3">
                        <div className="w-16 h-16 bg-indigo-600 dark:bg-indigo-500 rounded-2xl flex items-center justify-center shadow-lg shadow-indigo-200 dark:shadow-none mb-2">
                            <Minimize2 size={32} className="text-white" />
                        </div>
                        <h1 className="text-2xl font-black text-slate-900 dark:text-white">{t("Compress PDF (Mobile)")}</h1>
                        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-xs">{t("Reduce PDF file size on the go with our mobile-optimized compressor.")}</p>
                    </div>

                    <div className="flex justify-center -mt-2">
                        <ShareButtons title={t("Compress PDF Online - CraniumIT - PDF Tools Mobile")} />
                    </div>

                    <div className="bg-white dark:bg-slate-800 rounded-[2rem] shadow-xl border border-slate-100 dark:border-slate-700 p-6">
                        <FileUploader
                            onFilesSelected={(files) => setFile(files[0])}
                            title={t("Tap to upload")}
                            subtitle={t("Select PDF to compress")}
                            allowMultiple={false}
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 text-center">
                            <div className="w-8 h-8 bg-emerald-50 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 rounded-lg flex items-center justify-center mx-auto mb-2"><Gauge size={18} /></div>
                            <h4 className="text-xs font-bold text-slate-700 dark:text-slate-200">{t("Fast")}</h4>
                        </div>
                        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 text-center">
                            <div className="w-8 h-8 bg-blue-50 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 rounded-lg flex items-center justify-center mx-auto mb-2"><CheckCircle2 size={18} /></div>
                            <h4 className="text-xs font-bold text-slate-700 dark:text-slate-200">{t("Secure")}</h4>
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
        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50 dark:bg-slate-900 custom-scrollbar font-sans">
            <div className="flex flex-col gap-4">
                {/* Header Section */}
                <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-indigo-600 text-white rounded-xl flex items-center justify-center shadow-lg shadow-indigo-200 dark:shadow-none">
                            <Minimize2 size={20} />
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
                                onClick={() => onSelectTool(ToolType.COMPRESS)}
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
                        <Loader2 size={40} className="animate-spin text-indigo-500" />
                        <p className="text-slate-500 font-bold">{t("Analyzing PDF...")}</p>
                    </div>
                ) : (
                    <>
                        {/* Searchability Tip */}
                        <div className={`p-4 rounded-2xl flex items-center gap-3 shadow-sm border-2 ${compression === CompressionLevel.LOSSLESS ? 'bg-emerald-500 text-white border-emerald-400' : 'bg-amber-500 text-white border-amber-400'}`}>
                            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                                {compression === CompressionLevel.LOSSLESS ? <Search size={20} /> : <SearchX size={20} />}
                            </div>
                            <div>
                                <h4 className="text-[10px] font-black uppercase tracking-widest">{compression === CompressionLevel.LOSSLESS ? t("Searchable: YES") : t("Searchable: NO")}</h4>
                                <p className="text-[10px] font-bold opacity-90 leading-tight">
                                    {compression === CompressionLevel.LOSSLESS ? t("Text search is preserved.") : t("Text will not be searchable.")}
                                </p>
                            </div>
                        </div>

                        {/* Compression Level Selection */}
                        <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 space-y-4">
                            <h3 className="text-sm font-black text-slate-800 dark:text-slate-100 uppercase tracking-widest flex items-center gap-2">
                                <Gauge size={16} className="text-indigo-500" />
                                {t("Compression Level")}
                            </h3>

                            <div className="flex flex-col gap-2">
                                {[
                                    { level: CompressionLevel.LOSSLESS, label: t('Lossless'), desc: t('Perfect visual quality'), color: 'emerald' },
                                    { level: CompressionLevel.MEDIUM, label: t('Recommended'), desc: t('Balanced size & quality'), color: 'indigo' },
                                    { level: CompressionLevel.HIGH, label: t('Strong'), desc: t('Minimum file size'), color: 'rose' }
                                ].map((opt) => (
                                    <button
                                        key={opt.level}
                                        onClick={() => setCompression(opt.level)}
                                        className={`flex items-center gap-4 p-4 rounded-2xl border-2 transition-all text-left ${compression === opt.level
                                            ? `bg-${opt.color}-500 text-white border-${opt.color}-500 shadow-md`
                                            : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-100 dark:border-slate-700 active:bg-slate-100'}`}
                                    >
                                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${compression === opt.level ? 'bg-white/20' : 'bg-slate-200 dark:bg-slate-800'}`}>
                                            <FileText size={20} className={compression === opt.level ? 'text-white' : 'text-slate-400'} />
                                        </div>
                                        <div className="flex-1">
                                            <h4 className="font-black text-sm uppercase tracking-tight">{opt.label}</h4>
                                            <p className={`text-[10px] font-bold opacity-70 ${compression === opt.level ? 'text-white' : ''}`}>{opt.desc}</p>
                                        </div>
                                        {compression === opt.level && <CheckCircle2 size={24} />}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Savings Info if successful */}
                        {status === MergeStatus.SUCCESS && actualCompressedSize && (
                            <div className="bg-indigo-600 text-white rounded-3xl p-6 shadow-lg space-y-4 animate-in zoom-in-95 duration-300">
                                <div className="flex justify-between items-end border-b border-indigo-500 pb-4">
                                    <div>
                                        <h4 className="text-[10px] font-black text-indigo-200 uppercase tracking-widest mb-1">{t("Compressed Size")}</h4>
                                        <div className="text-3xl font-black">{formatFileSize(actualCompressedSize)}</div>
                                    </div>
                                    <div className="text-right">
                                        <h4 className="text-[10px] font-black text-indigo-200 uppercase tracking-widest mb-1">{t("Saved")}</h4>
                                        <div className="text-2xl font-black text-emerald-300">
                                            {Math.max(0, Math.round((1 - actualCompressedSize / file.file.size) * 100))}%
                                        </div>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3">
                                    <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center shrink-0">
                                        <CheckCircle2 size={18} />
                                    </div>
                                    <p className="text-xs font-bold leading-tight">{t("Your PDF is now smaller and ready to download.")}</p>
                                </div>
                            </div>
                        )}

                        {/* Action Section */}
                        <div className="space-y-4 pt-2">
                            {status === MergeStatus.SUCCESS ? (
                                <div className="space-y-3">
                                    <a
                                        href={downloadUrl!}
                                        download={`compressed_${file.name}`}
                                        className="flex items-center justify-center gap-2 bg-emerald-600 text-white py-5 rounded-3xl font-black text-xl shadow-xl shadow-emerald-200 dark:shadow-none active:scale-95"
                                    >
                                        <Download size={24} />
                                        {t("Download PDF")}
                                    </a>
                                    <button
                                        onClick={reset}
                                        className="w-full py-4 rounded-2xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold"
                                    >
                                        {t("Start Over")}
                                    </button>
                                </div>
                            ) : (
                                <button
                                    onClick={handleCompress}
                                    disabled={status === MergeStatus.PROCESSING}
                                    className="w-full py-5 rounded-3xl bg-indigo-600 text-white font-black text-xl shadow-xl shadow-indigo-200 dark:shadow-none active:scale-95 flex items-center justify-center gap-3 disabled:opacity-50"
                                >
                                    {status === MergeStatus.PROCESSING ? (
                                        <>
                                            <Loader2 size={24} className="animate-spin" />
                                            {t("Compressing...")}
                                        </>
                                    ) : (
                                        <>
                                            {t("Compress PDF")}
                                        </>
                                    )}
                                </button>
                            )}

                            {error && (
                                <div className="p-4 bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 rounded-2xl border border-rose-100 text-xs font-bold flex items-center gap-2">
                                    <AlertCircle size={16} />
                                    {error}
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
