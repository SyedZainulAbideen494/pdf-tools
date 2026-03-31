import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { FileUploader } from '../FileUploader';
import { UploadedFile, MergeStatus, ToolType } from '../../types';
import { getPdfMetadata, setPdfMetadata, PdfMetadata } from '../../services/pdfService';
import { Download, Loader2, AlertCircle, Info, Save, RefreshCw, Layout, User, Tag, FileText, Globe, Calendar, Lock, ShieldCheck, FileJson, ChevronRight } from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import { EncryptionWarningModal } from '../EncryptionWarningModal';
import { PDFDocument } from 'pdf-lib';
import { ShareButtons } from '../ShareButtons';

// Set worker
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

export const MetadataMobileTool = ({ initialFile = null, onSelectTool }: { initialFile?: UploadedFile | null, onSelectTool?: (tool: ToolType) => void }) => {
    const { t } = useTranslation();
    const [file, setFile] = useState<UploadedFile | null>(initialFile);
    const [status, setStatus] = useState<MergeStatus>(MergeStatus.IDLE);
    const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [loadingMetadata, setLoadingMetadata] = useState(false);

    // Form State
    const [title, setTitle] = useState('');
    const [author, setAuthor] = useState('');
    const [subject, setSubject] = useState('');
    const [keywords, setKeywords] = useState('');
    const [originalMeta, setOriginalMeta] = useState<PdfMetadata | null>(null);

    const [showEncryptedModal, setShowEncryptedModal] = useState(false);
    const [encryptedFileName, setEncryptedFileName] = useState('');
    const [encryptedFileType, setEncryptedFileType] = useState('');

    const [viewMode, setViewMode] = useState<'view' | 'edit'>('view');

    useEffect(() => {
        if (file) {
            checkEncryptionAndLoad();
        }
    }, [file]);

    const checkEncryptionAndLoad = async () => {
        if (!file) return;
        setLoadingMetadata(true);
        setStatus(MergeStatus.IDLE);
        setDownloadUrl(null);
        setError(null);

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
                const meta = await getPdfMetadata(file.file);
                setOriginalMeta(meta);
                setTitle(meta.title || '');
                setAuthor(meta.author || '');
                setSubject(meta.subject || '');
                setKeywords(meta.keywords ? meta.keywords.join(', ') : '');
            }
        } catch (error: any) {
            if (error.name === 'PasswordException' || error.message?.includes('password')) {
                setEncryptedFileName(file.name);
                setEncryptedFileType('Password Protected');
                setShowEncryptedModal(true);
                setFile(null);
            } else {
                setError(t("Could not read PDF metadata."));
            }
        } finally {
            setLoadingMetadata(false);
        }
    };

    const handleSave = async () => {
        if (!file) return;
        setStatus(MergeStatus.PROCESSING);
        setError(null);

        try {
            const keywordList = keywords.split(',').map(k => k.trim()).filter(k => k.length > 0);
            const metadata: PdfMetadata = {
                title,
                author,
                subject,
                keywords: keywordList
            };

            const pdfBytes = await setPdfMetadata(file.file, metadata);
            const blob = new Blob([pdfBytes as any], { type: 'application/pdf' });
            const url = URL.createObjectURL(blob);
            setDownloadUrl(url);
            setStatus(MergeStatus.SUCCESS);
        } catch (err) {
            console.error(err);
            setError(t("Failed to save metadata."));
            setStatus(MergeStatus.ERROR);
        }
    };

    const reset = () => {
        if (downloadUrl) URL.revokeObjectURL(downloadUrl);
        setFile(null);
        setStatus(MergeStatus.IDLE);
        setDownloadUrl(null);
        setError(null);
        setOriginalMeta(null);
    };

    if (!file) {
        return (
            <div className="flex-1 flex flex-col p-4 pt-10 overflow-y-auto bg-slate-50 dark:bg-slate-900 custom-scrollbar">
                <div className="w-full space-y-6">
                    <div className="flex flex-col items-center text-center space-y-3">
                        <div className="w-16 h-16 bg-lime-600 dark:bg-lime-500 rounded-2xl flex items-center justify-center shadow-lg shadow-lime-200 dark:shadow-none mb-2">
                            <Info size={32} className="text-white" />
                        </div>
                        <h1 className="text-2xl font-black text-slate-900 dark:text-white">{t("Metadata Mobile")}</h1>
                        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-xs">{t("View and edit PDF properties securely on your mobile device.")}</p>
                    </div>

                    <div className="flex justify-center -mt-2">
                        <ShareButtons title={`${t("Edit PDF Metadata Mobile Title")} | CraniumIT - PDF Tools`} />
                    </div>

                    <div className="bg-white dark:bg-slate-800 rounded-[2rem] shadow-xl border border-slate-100 dark:border-slate-700 p-6">
                        <FileUploader
                            onFilesSelected={(files) => setFile(files[0])}
                            title={t("Tap to upload")}
                            subtitle={t("Select PDF for info")}
                            allowMultiple={false}
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 text-center">
                            <div className="w-8 h-8 bg-blue-50 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 rounded-lg flex items-center justify-center mx-auto mb-2"><Globe size={18} /></div>
                            <h4 className="text-xs font-bold text-slate-700 dark:text-slate-200">{t("SEO Labels")}</h4>
                        </div>
                        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 text-center">
                            <div className="w-8 h-8 bg-emerald-50 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 rounded-lg flex items-center justify-center mx-auto mb-2"><ShieldCheck size={18} /></div>
                            <h4 className="text-xs font-bold text-slate-700 dark:text-slate-200">{t("Privacy")}</h4>
                        </div>
                    </div>
                </div>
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
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 bg-lime-600 text-white rounded-xl flex items-center justify-center shadow-lg shadow-lime-200 dark:shadow-none shrink-0">
                            <Info size={20} />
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
                                onClick={() => onSelectTool(ToolType.METADATA)}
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
                        <Loader2 size={40} className="animate-spin text-lime-500" />
                        <p className="text-slate-500 font-bold tracking-widest text-xs uppercase">{t("Reading DNA...")}</p>
                    </div>
                ) : (
                    <>
                        {/* Tabs */}
                        <div className="flex bg-white dark:bg-slate-800 p-1 rounded-2xl border border-slate-200 dark:border-slate-700">
                            <button
                                onClick={() => setViewMode('view')}
                                className={`flex-1 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${viewMode === 'view' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200 dark:shadow-none' : 'text-slate-500'}`}
                            >
                                {t("Overview")}
                            </button>
                            <button
                                onClick={() => setViewMode('edit')}
                                className={`flex-1 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${viewMode === 'edit' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200 dark:shadow-none' : 'text-slate-500'}`}
                            >
                                {t("Editor")}
                            </button>
                        </div>

                        {viewMode === 'view' ? (
                            <div className="space-y-4">
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700">
                                        <p className="text-[10px] font-black text-slate-400 uppercase mb-1">{t("Pages")}</p>
                                        <p className="text-xl font-black text-slate-800 dark:text-white">{originalMeta?.pageCount || '-'}</p>
                                    </div>
                                    <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700">
                                        <p className="text-[10px] font-black text-slate-400 uppercase mb-1">{t("Version")}</p>
                                        <p className="text-xl font-black text-slate-800 dark:text-white">{originalMeta?.version || '-'}</p>
                                    </div>
                                </div>

                                <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-100 dark:border-slate-700 space-y-4">
                                    {[
                                        { label: t("Creator"), value: originalMeta?.creator, icon: Layout },
                                        { label: t("Producer"), value: originalMeta?.producer, icon: Save },
                                        { label: t("Created"), value: originalMeta?.creationDate?.toLocaleString(), icon: Calendar },
                                        { label: t("Modified"), value: originalMeta?.modificationDate?.toLocaleString(), icon: RefreshCw }
                                    ].map((item, idx) => (
                                        <div key={idx} className="flex justify-between items-center py-2 border-b border-slate-50 dark:border-slate-700/50 last:border-0">
                                            <div className="flex items-center gap-2">
                                                <item.icon size={14} className="text-slate-400" />
                                                <span className="text-[10px] font-black text-slate-400 uppercase">{item.label}</span>
                                            </div>
                                            <span className="text-xs font-bold text-slate-700 dark:text-slate-300 truncate max-w-[150px]">{item.value || '-'}</span>
                                        </div>
                                    ))}
                                </div>

                                <div className="bg-indigo-50 dark:bg-indigo-900/20 rounded-3xl p-6 border border-indigo-100 dark:border-indigo-800 flex items-center justify-between">
                                    <div className="flex items-center gap-4">
                                        <div className="p-3 bg-white dark:bg-slate-800 rounded-2xl text-indigo-600">
                                            <FileJson size={20} />
                                        </div>
                                        <div>
                                            <h4 className="text-xs font-black text-slate-800 dark:text-slate-100 uppercase tracking-widest">{t("Detailed Report")}</h4>
                                            <p className="text-[10px] font-bold text-indigo-600/70">{t("Export full PDF DNA")}</p>
                                        </div>
                                    </div>
                                    <ChevronRight size={20} className="text-indigo-400" />
                                </div>
                            </div>
                        ) : (
                            <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-100 dark:border-slate-700 space-y-6">
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                                        <FileText size={12} /> {t("Title")}
                                    </label>
                                    <input
                                        type="text"
                                        value={title}
                                        onChange={(e) => setTitle(e.target.value)}
                                        className="w-full p-4 rounded-xl border border-slate-100 dark:border-slate-700 dark:bg-slate-900 focus:ring-4 focus:ring-indigo-100 dark:focus:ring-indigo-900/20 outline-none font-bold text-sm"
                                        placeholder={t("Enter document title")}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                                        <User size={12} /> {t("Author")}
                                    </label>
                                    <input
                                        type="text"
                                        value={author}
                                        onChange={(e) => setAuthor(e.target.value)}
                                        className="w-full p-4 rounded-xl border border-slate-100 dark:border-slate-700 dark:bg-slate-900 focus:ring-4 focus:ring-indigo-100 dark:focus:ring-indigo-900/20 outline-none font-bold text-sm"
                                        placeholder={t("Enter author name")}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                                        <Tag size={12} /> {t("Keywords")}
                                    </label>
                                    <textarea
                                        value={keywords}
                                        onChange={(e) => setKeywords(e.target.value)}
                                        className="w-full p-4 rounded-xl border border-slate-100 dark:border-slate-700 dark:bg-slate-900 focus:ring-4 focus:ring-indigo-100 dark:focus:ring-indigo-900/20 outline-none font-bold text-sm min-h-[100px]"
                                        placeholder={t("Comma separated tags...")}
                                    />
                                </div>
                            </div>
                        )}

                        {/* Fixed Action Button for Edit Mode */}
                        {viewMode === 'edit' && (
                            <div className="fixed bottom-0 left-0 right-0 p-4 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-t border-slate-200 dark:border-slate-800 z-50">
                                {status === MergeStatus.SUCCESS ? (
                                    <div className="flex gap-3">
                                        <a
                                            href={downloadUrl!}
                                            download={`meta_${file.name}`}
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
                                        onClick={handleSave}
                                        disabled={status === MergeStatus.PROCESSING}
                                        className="w-full py-4 rounded-2xl bg-indigo-600 text-white font-black text-lg shadow-xl shadow-indigo-200 dark:shadow-none active:scale-95 flex items-center justify-center gap-3 disabled:opacity-50"
                                    >
                                        {status === MergeStatus.PROCESSING ? (
                                            <><Loader2 size={24} className="animate-spin" /> {t("Saving...")}</>
                                        ) : (
                                            <>{t("Update Metadata")}</>
                                        )}
                                    </button>
                                )}
                            </div>
                        )}

                        {/* Overview mode Download (if edited previously) */}
                        {viewMode === 'view' && status === MergeStatus.SUCCESS && downloadUrl && (
                            <div className="fixed bottom-0 left-0 right-0 p-4 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-t border-slate-200 dark:border-slate-800 z-50">
                                <a
                                    href={downloadUrl!}
                                    download={`meta_${file.name}`}
                                    className="w-full flex items-center justify-center gap-2 bg-emerald-600 text-white py-4 rounded-2xl font-black shadow-lg shadow-emerald-200 dark:shadow-none active:scale-95"
                                >
                                    <Download size={20} />
                                    {t("Download Updated PDF")}
                                </a>
                            </div>
                        )}

                        {error && (
                            <div className="p-4 bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 rounded-2xl border border-rose-100 text-xs font-bold flex items-center gap-2">
                                <AlertCircle size={16} />
                                {error}
                            </div>
                        )}
                    </>
                )}
            </div>
            <EncryptionWarningModal
                isOpen={showEncryptedModal}
                onClose={() => setShowEncryptedModal(false)}
                fileName={encryptedFileName}
                encryptionType={encryptedFileType}
            />
        </div>
    );
};
