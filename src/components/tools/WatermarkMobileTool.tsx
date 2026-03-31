import React, { useState, useEffect } from 'react';
import { FileUploader } from '../FileUploader';
import { UploadedFile, MergeStatus, ToolType } from '../../types';
import { watermarkPdf, WatermarkPosition, WatermarkStyle, WatermarkOptions, generateWatermarkPreview } from '../../services/pdfService';
import { Download, Loader2, AlertCircle, Trash2, Stamp, CheckCircle2, Type, RefreshCw, Layout, Eye, ChevronRight, ChevronLeft, Settings2, Palette, Image as ImageIcon, Upload } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import * as pdfjsLib from 'pdfjs-dist';
import { ProtectedDocumentModal } from '../ProtectedDocumentModal';
import { EncryptionWarningModal } from '../EncryptionWarningModal';
import { PDFDocument } from 'pdf-lib';
import { ShareButtons } from '../ShareButtons';

// Set worker
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

export const WatermarkMobileTool = ({ initialFile = null, onSelectTool }: { initialFile?: UploadedFile | null, onSelectTool?: (tool: ToolType) => void }) => {
    const { t } = useTranslation();
    const [file, setFile] = useState<UploadedFile | null>(initialFile);
    const [status, setStatus] = useState<MergeStatus>(MergeStatus.IDLE);
    const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [loadingFile, setLoadingFile] = useState(false);
    const [totalPages, setTotalPages] = useState<number>(0);
    const [currentPreviewPage, setCurrentPreviewPage] = useState<number>(1);
    const [pagePreviewUrl, setPagePreviewUrl] = useState<string | null>(null);
    const [isPreviewLoading, setIsPreviewLoading] = useState<boolean>(false);

    // Configuration
    const [text, setText] = useState('CONFIDENTIAL');
    const [position, setPosition] = useState<WatermarkPosition>('center');
    const [color, setColor] = useState('#94a3b8');
    const [opacity, setOpacity] = useState(0.4);
    const [style, setStyle] = useState<WatermarkStyle>('text');
    const [watermarkImage, setWatermarkImage] = useState<File | null>(null);
    const [watermarkImageUrl, setWatermarkImageUrl] = useState<string | null>(null);
    const [xOffset, setXOffset] = useState<number>(0);
    const [yOffset, setYOffset] = useState<number>(0);
    const [includePages, setIncludePages] = useState<string>('');
    const [excludePages, setExcludePages] = useState<string>('');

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
            setTotalPages(pdf.numPages);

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

    // Real-time preview effect for mobile
    useEffect(() => {
        let isMounted = true;
        const generatePreview = async () => {
            if (!file || (style !== 'image' && !text) || (style === 'image' && !watermarkImage)) {
                setPagePreviewUrl(null);
                return;
            }

            setIsPreviewLoading(true);
            try {
                let imageBytes: Uint8Array | undefined;
                if (style === 'image' && watermarkImage) {
                    imageBytes = new Uint8Array(await watermarkImage.arrayBuffer());
                }

                const options: WatermarkOptions = {
                    text: text.toUpperCase(),
                    position,
                    colorHex: color,
                    opacity,
                    style,
                    rotation: position === 'center' ? 45 : 0,
                    imageBytes,
                    xOffset,
                    yOffset
                };

                const previewUrl = await generateWatermarkPreview(file.file, options, currentPreviewPage);
                if (isMounted) {
                    setPagePreviewUrl(previewUrl);
                }
            } catch (err) {
                console.error("Preview generation failed:", err);
            } finally {
                if (isMounted) {
                    setIsPreviewLoading(false);
                }
            }
        };

        const timeoutId = setTimeout(generatePreview, 500);
        return () => {
            isMounted = false;
            clearTimeout(timeoutId);
        };
    }, [file, text, position, color, opacity, style, watermarkImage, xOffset, yOffset, currentPreviewPage]);

    const handleProcess = async () => {
        if (!file) return;
        if (style !== 'image' && !text) return;
        if (style === 'image' && !watermarkImage) {
            setError(t("Please upload an image for the watermark."));
            return;
        }

        setStatus(MergeStatus.PROCESSING);
        setError(null);

        try {
            let imageBytes: Uint8Array | undefined;
            if (style === 'image' && watermarkImage) {
                imageBytes = new Uint8Array(await watermarkImage.arrayBuffer());
            }

            const options: WatermarkOptions = {
                text: text.toUpperCase(),
                position,
                colorHex: color,
                opacity,
                style,
                rotation: position === 'center' ? 45 : 0,
                flatten: true, // Default on mobile for security
                imageBytes,
                xOffset,
                yOffset,
                includePages,
                excludePages
            };

            const pdfBytes = await watermarkPdf(file.file, options);
            const blob = new Blob([pdfBytes as any], { type: 'application/pdf' });
            const url = URL.createObjectURL(blob);
            setDownloadUrl(url);
            setStatus(MergeStatus.SUCCESS);
        } catch (err) {
            console.error(err);
            setError(t("Failed to add watermark. The file might be protected."));
            setStatus(MergeStatus.ERROR);
        }
    };

    const reset = () => {
        if (downloadUrl) URL.revokeObjectURL(downloadUrl);
        setFile(null);
        setStatus(MergeStatus.IDLE);
        setDownloadUrl(null);
        setError(null);
        setWatermarkImage(null);
        if (watermarkImageUrl) {
            URL.revokeObjectURL(watermarkImageUrl);
            setWatermarkImageUrl(null);
        }
        setIncludePages('');
        setExcludePages('');
        setTotalPages(0);
        setPagePreviewUrl(null);
        setCurrentPreviewPage(1);
    };

    if (!file) {
        return (
            <div className="flex-1 flex flex-col p-4 pt-10 overflow-y-auto bg-slate-50 dark:bg-slate-900 transition-colors custom-scrollbar">
                <div className="w-full space-y-6">
                    <div className="flex flex-col items-center text-center space-y-3">
                        <div className="w-16 h-16 bg-indigo-600 dark:bg-indigo-500 rounded-2xl flex items-center justify-center shadow-lg shadow-indigo-200 dark:shadow-none mb-2">
                            <Stamp size={32} className="text-white" />
                        </div>
                        <h1 className="text-2xl font-black text-slate-900 dark:text-white">{t("Watermark PDF (Mobile)")}</h1>
                        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-xs">{t("Add professional stamps or text overlays to your PDFs securely.")}</p>
                    </div>

                    <div className="flex justify-center -mt-2">
                        <ShareButtons title={`${t("Add PDF Watermark Mobile Title")} | CraniumIT - PDF Tools`} />
                    </div>

                    <div className="bg-white dark:bg-slate-800 rounded-[2rem] shadow-xl border border-slate-100 dark:border-slate-700 p-6">
                        <FileUploader
                            onFilesSelected={(files) => setFile(files[0])}
                            title={t("Tap to upload")}
                            subtitle={t("Select PDF to watermark")}
                            allowMultiple={false}
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 text-center">
                            <div className="w-8 h-8 bg-blue-50 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 rounded-lg flex items-center justify-center mx-auto mb-2"><Eye size={18} /></div>
                            <h4 className="text-xs font-bold text-slate-700 dark:text-slate-200">{t("Private")}</h4>
                        </div>
                        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 text-center">
                            <div className="w-8 h-8 bg-emerald-50 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 rounded-lg flex items-center justify-center mx-auto mb-2"><CheckCircle2 size={18} /></div>
                            <h4 className="text-xs font-bold text-slate-700 dark:text-slate-200">{t("Permanent")}</h4>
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
                        <div className="w-10 h-10 bg-indigo-600 text-white rounded-xl flex items-center justify-center shadow-lg shadow-indigo-200 dark:shadow-none">
                            <Stamp size={20} />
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
                                onClick={() => onSelectTool(ToolType.WATERMARK)}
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
                        {/* Configuration Card */}
                        <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 space-y-6">
                            {/* Visual Preview */}
                            <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                                        <Eye size={12} /> {t("Live Preview")}
                                    </label>
                                    <div className="flex items-center gap-2">
                                        <span className="text-[10px] font-bold text-slate-400">{currentPreviewPage} / {totalPages || 1}</span>
                                        <div className="flex gap-1">
                                            <button
                                                onClick={() => setCurrentPreviewPage(prev => Math.max(1, prev - 1))}
                                                disabled={currentPreviewPage <= 1 || isPreviewLoading}
                                                className="p-1 rounded bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 text-slate-400 disabled:opacity-30"
                                            >
                                                <ChevronLeft size={14} />
                                            </button>
                                            <button
                                                onClick={() => setCurrentPreviewPage(prev => Math.min(totalPages || 1, prev + 1))}
                                                disabled={currentPreviewPage >= (totalPages || 1) || isPreviewLoading}
                                                className="p-1 rounded bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 text-slate-400 disabled:opacity-30"
                                            >
                                                <ChevronRight size={14} />
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                <div className="relative aspect-[4/3] bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-800 overflow-hidden flex items-center justify-center p-2">
                                    {pagePreviewUrl ? (
                                        <div className="relative w-full h-full flex items-center justify-center animate-in fade-in duration-300">
                                            <img src={pagePreviewUrl} alt="Preview" className="max-w-full max-h-full object-contain shadow-lg" />
                                            {isPreviewLoading && (
                                                <div className="absolute inset-0 bg-white/40 dark:bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center">
                                                    <Loader2 className="animate-spin text-indigo-500" size={24} />
                                                </div>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="text-[10px] font-bold text-slate-300 text-center px-4">
                                            {t("Select configuration to see preview")}
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="h-px bg-slate-100 dark:bg-slate-700" />

                            {/* Text Input */}
                            <div className="space-y-2">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                                    <Type size={12} /> {t("Watermark Text")}
                                </label>
                                <input
                                    type="text"
                                    value={text}
                                    onChange={(e) => setText(e.target.value)}
                                    className="w-full p-4 rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-900 focus:ring-4 focus:ring-indigo-100 dark:focus:ring-indigo-900/30 outline-none font-black uppercase tracking-wider text-xl"
                                    placeholder="ENTER TEXT..."
                                />
                            </div>

                            <div className="flex flex-wrap gap-2">
                                {['CONFIDENTIAL', 'DRAFT', 'COPY', 'ORIGINAL', 'APPROVED'].map(p => (
                                    <button
                                        key={p}
                                        onClick={() => {
                                            setText(p);
                                            setStyle('text');
                                        }}
                                        className={`text-[10px] font-black px-3 py-1.5 rounded-lg border transition-all ${text === p && style !== 'image' ? 'bg-slate-800 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-800 dark:border-slate-100' : 'bg-slate-50 dark:bg-slate-900 text-slate-500 border-slate-200 dark:border-slate-700'}`}
                                    >
                                        {p}
                                    </button>
                                ))}
                                <button
                                    onClick={() => setStyle('image')}
                                    className={`text-[10px] font-black px-3 py-1.5 rounded-lg border transition-all flex items-center gap-1.5 ${style === 'image' ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-slate-50 dark:bg-slate-900 text-indigo-500 border-indigo-100 dark:border-indigo-900'}`}
                                >
                                    <ImageIcon size={10} /> {t("IMAGE")}
                                </button>
                            </div>

                            {style === 'image' && (
                                <div className="space-y-3 animate-in fade-in slide-in-from-top-2 duration-300">
                                    <div
                                        className={`relative border-2 border-dashed rounded-2xl p-6 flex flex-col items-center justify-center transition-all ${watermarkImage
                                            ? 'border-indigo-400 bg-indigo-50/50 dark:bg-indigo-900/10'
                                            : 'border-slate-200 dark:border-slate-700'
                                            }`}
                                    >
                                        {watermarkImageUrl ? (
                                            <div className="relative group">
                                                <img
                                                    src={watermarkImageUrl}
                                                    alt="Watermark"
                                                    className="max-h-24 rounded-lg"
                                                />
                                                <button
                                                    onClick={() => {
                                                        setWatermarkImage(null);
                                                        setWatermarkImageUrl(null);
                                                    }}
                                                    className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-red-500 text-white flex items-center justify-center shadow-lg"
                                                >
                                                    <Trash2 size={12} />
                                                </button>
                                            </div>
                                        ) : (
                                            <div className="text-center space-y-2">
                                                <Upload size={24} className="mx-auto text-slate-400" />
                                                <p className="text-xs font-bold text-slate-600 dark:text-slate-300">{t("Upload Watermark Image")}</p>
                                                <input
                                                    type="file"
                                                    accept="image/*"
                                                    onChange={(e) => {
                                                        const file = e.target.files?.[0];
                                                        if (file) {
                                                            setWatermarkImage(file);
                                                            const url = URL.createObjectURL(file);
                                                            setWatermarkImageUrl(url);
                                                        }
                                                    }}
                                                    className="absolute inset-0 opacity-0 cursor-pointer"
                                                />
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}

                            <div className="h-px bg-slate-100 dark:bg-slate-700" />

                            {/* Position Selection */}
                            <div className="space-y-3">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                                    <Settings2 size={12} /> {t("Position")}
                                </label>
                                <div className="grid grid-cols-3 gap-2 max-w-[210px] mx-auto">
                                    {['tl', 'top', 'tr', 'center', 'bl', 'bottom', 'br'].map(p => (
                                        <button
                                            key={p}
                                            onClick={() => setPosition(p as WatermarkPosition)}
                                            className={`h-10 rounded-lg border flex items-center justify-center transition-all ${p === 'center' ? 'col-span-3' : ''} ${position === p ? 'bg-indigo-600 text-white border-indigo-600 shadow-md' : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-300'}`}
                                        >
                                            {p === 'center' ? <span className="text-[10px] font-black">CENTER</span> : <div className="w-2 h-2 rounded-full bg-current" />}
                                        </button>
                                    ))}
                                </div>

                                {/* Fine adjustments for mobile */}
                                <div className="grid grid-cols-2 gap-4 mt-4">
                                    <div className="space-y-1.5">
                                        <div className="flex justify-between text-[8px] font-black text-slate-400 uppercase tracking-tighter">
                                            <span>X: {xOffset}%</span>
                                        </div>
                                        <input
                                            type="range"
                                            min="-50" max="50" step="1"
                                            value={xOffset}
                                            onChange={(e) => setXOffset(parseInt(e.target.value))}
                                            className="w-full h-1 accent-indigo-600 bg-slate-100 dark:bg-slate-700 rounded-full appearance-none"
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <div className="flex justify-between text-[8px] font-black text-slate-400 uppercase tracking-tighter">
                                            <span>Y: {yOffset}%</span>
                                        </div>
                                        <input
                                            type="range"
                                            min="-50" max="50" step="1"
                                            value={yOffset}
                                            onChange={(e) => setYOffset(parseInt(e.target.value))}
                                            className="w-full h-1 accent-indigo-600 bg-slate-100 dark:bg-slate-700 rounded-full appearance-none"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="h-px bg-slate-100 dark:bg-slate-700" />

                            {/* Color & Style */}
                            <div className="grid grid-cols-2 gap-6">
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                                        <Palette size={12} /> {t("Color")}
                                    </label>
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-xl border border-slate-200 relative overflow-hidden">
                                            <input
                                                type="color"
                                                value={color}
                                                onChange={(e) => setColor(e.target.value)}
                                                className="absolute inset-0 w-[150%] h-[150%] -translate-x-1/4 -translate-y-1/4 p-0 m-0 border-none cursor-pointer"
                                            />
                                        </div>
                                        <span className="text-[10px] font-mono text-slate-400">{color.toUpperCase()}</span>
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                                        <Eye size={12} /> {t("Opacity")}
                                    </label>
                                    <input
                                        type="range"
                                        min="0.1" max="1" step="0.1"
                                        value={opacity}
                                        onChange={(e) => setOpacity(parseFloat(e.target.value))}
                                        className="w-full accent-indigo-600 h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full appearance-none cursor-pointer"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Page Selection (Mobile) */}
                        <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 space-y-4">
                            <div className="flex items-center justify-between">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                                    <Layout size={12} /> {t("Page Selection")}
                                </label>
                                {totalPages > 0 && (
                                    <span className="text-[10px] font-bold text-slate-400 bg-slate-50 dark:bg-slate-900 px-2 py-0.5 rounded-lg border border-slate-100 dark:border-slate-800">
                                        {totalPages} {totalPages === 1 ? t("Page") : t("Pages")}
                                    </span>
                                )}
                            </div>

                            <div className="space-y-3">
                                <div className="space-y-1">
                                    <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-tight ml-1">Include (e.g. 1, 3-5)</span>
                                    <input
                                        type="text"
                                        value={includePages}
                                        onChange={(e) => setIncludePages(e.target.value)}
                                        className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-900 outline-none font-bold text-sm"
                                        placeholder="All pages"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 uppercase tracking-tight ml-1">Exclude (e.g. 2, 4)</span>
                                    <input
                                        type="text"
                                        value={excludePages}
                                        onChange={(e) => setExcludePages(e.target.value)}
                                        className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-900 outline-none font-bold text-sm"
                                        placeholder="None"
                                    />
                                </div>
                            </div>
                        </div>

                        {error && (
                            <div className="p-4 bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 rounded-2xl border border-rose-100 text-xs font-bold flex items-center gap-2">
                                <AlertCircle size={16} />
                                {error}
                            </div>
                        )}

                        {/* Fixed Action Button */}
                        <div className="fixed bottom-0 left-0 right-0 p-4 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-t border-slate-200 dark:border-slate-800 z-50">
                            {status === MergeStatus.SUCCESS ? (
                                <div className="flex gap-3">
                                    <a
                                        href={downloadUrl!}
                                        download={`watermarked_${file.name}`}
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
                                    className="w-full py-4 rounded-2xl bg-indigo-600 text-white font-black text-lg shadow-xl shadow-indigo-200 dark:shadow-none active:scale-95 flex items-center justify-center gap-3 disabled:opacity-50"
                                >
                                    {status === MergeStatus.PROCESSING ? (
                                        <><Loader2 size={24} className="animate-spin" /> {t("Processing...")}</>
                                    ) : (
                                        <>{t("Apply Watermark")}</>
                                    )}
                                </button>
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
