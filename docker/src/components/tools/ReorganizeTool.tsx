import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
    DndContext,
    closestCenter,
    KeyboardSensor,
    PointerSensor,
    useSensor,
    useSensors,
} from '@dnd-kit/core';
import {
    arrayMove,
    SortableContext,
    sortableKeyboardCoordinates,
    rectSortingStrategy,
    useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import * as pdfjsLib from 'pdfjs-dist';
import { createWorker } from 'tesseract.js';
import { FileUploader } from '../FileUploader';
import { UploadedFile, MergeStatus } from '../../types';
import { reorderPdfPages, setPdfMetadata } from '../../services/pdfService';
import {
    Loader2,
    Download,
    Trash2,
    GripVertical,
    RotateCw,
    CheckCircle2,
    Circle,
    MousePointer2,
    Maximize2,
    ZoomIn,
    ZoomOut,
    X,
    Layout,
    Grip,
    RefreshCw,
    Hash,
    ArrowUpDown,
    SortAsc,
    Languages,
    AlertCircle,
    FileType,
    Search,
    Zap,
    ChevronRight,
    Eye,
    Maximize,
    Minimize,
    Wand2,
    LayoutList,
    Settings,
    Sparkles
} from 'lucide-react';
import { GoogleAd } from '../GoogleAd';
import { ToolInitialHeader } from '../ToolInitialHeader';
import { ProtectedDocumentModal } from '../ProtectedDocumentModal';
import { EncryptionWarningModal } from '../EncryptionWarningModal';
import { PDFDocument } from 'pdf-lib';


// Set worker - use local worker for PWA support
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

interface PageItem {
    id: string; // original index as string
    originalIndex: number;
    canvasUrl: string;
}

interface SortablePageProps {
    page: PageItem;
    isSelected: boolean;
    onRemove: (id: string) => void;
    onToggleSelect: (id: string) => void;
    onPreview: (page: PageItem) => void;
}

const SortablePage: React.FC<SortablePageProps> = ({ page, isSelected, onRemove, onToggleSelect, onPreview }) => {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({ id: page.id });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        zIndex: isDragging ? 50 : 'auto',
        opacity: isDragging ? 0.5 : 1,
    };

    return (
        <div
            ref={setNodeRef}
            style={style}
            className={`relative group bg-white dark:bg-slate-800 rounded-xl border transition-all duration-200 shadow-sm overflow-hidden hover:shadow-md 
                ${isSelected ? 'border-indigo-500 ring-2 ring-indigo-500/20' : 'border-slate-200 dark:border-slate-700'}
                ${isDragging ? 'ring-4 ring-indigo-500 shadow-2xl scale-105 z-50' : ''}`}
        >
            {/* Selection Overlay/Toggle */}
            <button
                onClick={(e) => {
                    e.stopPropagation();
                    onToggleSelect(page.id);
                }}
                className={`absolute top-2 right-12 z-10 p-1.5 rounded-md shadow-sm border transition-all 
                    ${isSelected
                        ? 'bg-indigo-600 text-white border-indigo-600 opacity-100'
                        : 'bg-white/90 dark:bg-slate-800/90 text-slate-400 border-slate-200 dark:border-slate-700 opacity-0 group-hover:opacity-100'}`}
            >
                {isSelected ? <CheckCircle2 size={16} /> : <Circle size={16} />}
            </button>

            {/* Drag Handle - High Visibility Indigo */}
            <div className="absolute top-2 left-2 z-10 opacity-0 group-hover:opacity-100 transition-opacity">
                <div
                    {...attributes}
                    {...listeners}
                    className="p-1.5 bg-indigo-600 dark:bg-indigo-500 rounded-md shadow-lg border border-indigo-700 dark:border-indigo-400 cursor-grab active:cursor-grabbing text-white hover:bg-indigo-700 dark:hover:bg-indigo-600 transition-colors"
                    title="Drag to reorder"
                >
                    <GripVertical size={16} />
                </div>
            </div>

            {/* Remove Button */}
            <div className="absolute top-2 right-2 z-10 opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                    onClick={() => onRemove(page.id)}
                    className="p-1.5 bg-white/90 dark:bg-slate-800/90 rounded-md shadow-sm border border-slate-200 dark:border-slate-700 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/40 transition-colors"
                    title="Remove page"
                >
                    <Trash2 size={16} />
                </button>
            </div>

            {/* Preview Button */}
            <div className="absolute bottom-2 right-2 z-10 opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                    onClick={(e) => {
                        e.stopPropagation();
                        onPreview(page);
                    }}
                    className="p-1.5 bg-indigo-600 text-white rounded-md shadow-lg border border-indigo-700 hover:bg-indigo-700 transition-colors"
                    title="Preview page"
                >
                    <Maximize2 size={16} />
                </button>
            </div>

            {/* Page Content */}
            <div
                className="p-3 cursor-pointer"
                onClick={() => onToggleSelect(page.id)}
            >
                <div className="aspect-[3/4] bg-slate-50 dark:bg-slate-900 rounded-lg overflow-hidden flex items-center justify-center border border-slate-100 dark:border-slate-800 relative">
                    <img src={page.canvasUrl} alt={`Page ${page.originalIndex + 1}`} className="max-w-full max-h-full object-contain shadow-sm" />
                    {isSelected && (
                        <div className="absolute inset-0 bg-indigo-600/10 flex items-center justify-center">
                            <div className="bg-indigo-600 text-white rounded-full p-2 shadow-lg scale-110">
                                <CheckCircle2 size={24} />
                            </div>
                        </div>
                    )}
                </div>
                <div className={`mt-2 text-center text-xs font-bold transition-colors ${isSelected ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-500 dark:text-slate-400'}`}>
                    Page {page.originalIndex + 1}
                </div>
            </div>

            {/* Bottom Drag bar */}
            <div {...attributes} {...listeners} className="absolute inset-x-0 bottom-0 h-6 cursor-grab flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-gradient-to-t from-indigo-100/30 dark:from-indigo-900/30 to-transparent">
                <div className="w-10 h-1 bg-indigo-300 dark:bg-indigo-600 rounded-full"></div>
            </div>
        </div>
    );
};

interface PreviewModalProps {
    file: File;
    pageIndex: number;
    onClose: () => void;
}

const PreviewModal: React.FC<PreviewModalProps> = ({ file, pageIndex, onClose }) => {
    const [scale, setScale] = useState(1.0);
    const [rendering, setRendering] = useState(false);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [pdfPage, setPdfPage] = useState<any>(null);

    useEffect(() => {
        const loadPage = async () => {
            try {
                const arrayBuffer = await file.arrayBuffer();
                const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
                const pdf = await loadingTask.promise;
                const page = await pdf.getPage(pageIndex + 1);
                setPdfPage(page);
            } catch (error) {
                console.error("Error loading page for preview:", error);
            }
        };
        loadPage();
    }, [file, pageIndex]);

    useEffect(() => {
        const renderPage = async () => {
            if (!pdfPage || !canvasRef.current) return;
            setRendering(true);
            try {
                const viewport = pdfPage.getViewport({ scale });
                const canvas = canvasRef.current;
                const context = canvas.getContext('2d');
                if (context) {
                    canvas.height = viewport.height;
                    canvas.width = viewport.width;
                    await pdfPage.render({
                        canvasContext: context,
                        viewport: viewport
                    }).promise;
                }
            } catch (error) {
                console.error("Error rendering preview:", error);
            } finally {
                setRendering(false);
            }
        };
        renderPage();
    }, [pdfPage, scale]);

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-md p-4 animate-in fade-in duration-300">
            <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden border border-slate-200 dark:border-slate-800 transition-all scale-in duration-300">
                <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-800/50">
                    <div>
                        <h3 className="font-bold text-lg text-slate-800 dark:text-white">Page Preview</h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">Page {pageIndex + 1}</p>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 mr-4">
                            <button
                                onClick={() => setScale(s => Math.max(0.2, s - 0.2))}
                                className="p-2 hover:bg-white dark:hover:bg-slate-700 rounded-lg transition-colors text-slate-600 dark:text-slate-300"
                                title="Zoom Out"
                            >
                                <ZoomOut size={18} />
                            </button>
                            <span className="px-3 flex items-center text-xs font-bold text-slate-600 dark:text-slate-300 min-w-[60px] justify-center">
                                {Math.round(scale * 100)}%
                            </span>
                            <button
                                onClick={() => setScale(s => Math.min(3.0, s + 0.2))}
                                className="p-2 hover:bg-white dark:hover:bg-slate-700 rounded-lg transition-colors text-slate-600 dark:text-slate-300"
                                title="Zoom In"
                            >
                                <ZoomIn size={18} />
                            </button>
                        </div>
                        <button onClick={onClose} className="p-2 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400 transition-colors">
                            <X size={20} />
                        </button>
                    </div>
                </div>

                <div className="flex-1 overflow-auto p-8 bg-slate-100 dark:bg-slate-950 flex justify-center items-start">
                    <div className="relative bg-white shadow-2xl rounded-sm overflow-hidden min-w-[200px] min-h-[200px] flex items-center justify-center">
                        <canvas ref={canvasRef} className="block" />
                        {rendering && (
                            <div className="absolute inset-0 flex items-center justify-center bg-white/50 dark:bg-black/50 backdrop-blur-[1px]">
                                <Loader2 className="animate-spin text-indigo-500" size={32} />
                            </div>
                        )}
                        {!pdfPage && !rendering && (
                            <Loader2 className="animate-spin text-indigo-500" size={48} />
                        )}
                    </div>
                </div>

                <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex justify-end bg-slate-50/50 dark:bg-slate-800/50">
                    <button
                        onClick={onClose}
                        className="px-6 py-2 rounded-xl bg-indigo-600 text-white font-bold transition-all shadow-lg hover:bg-indigo-700"
                    >
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
};

export const ReorganizeTool = ({ initialFile = null }: { initialFile?: UploadedFile | null }) => {
    const { t } = useTranslation();
    const [file, setFile] = useState<UploadedFile | null>(null);

    // Load initialFile when provided
    useEffect(() => {
        if (initialFile) {
            handleFileSelected([initialFile]);
        }
    }, [initialFile]);
    const [pages, setPages] = useState<PageItem[]>([]);
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [loading, setLoading] = useState(false);
    const [processing, setProcessing] = useState(false);
    const [previewPage, setPreviewPage] = useState<PageItem | null>(null);
    const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
    const [status, setStatus] = useState<MergeStatus>(MergeStatus.IDLE);
    const [showProtectedModal, setShowProtectedModal] = useState(false);
    const [showEncryptedModal, setShowEncryptedModal] = useState(false);
    const [encryptedFileName, setEncryptedFileName] = useState('');
    const [encryptedFileType, setEncryptedFileType] = useState('');

    // SmartExtract™ State
    const [ocrProcessing, setOcrProcessing] = useState(false);
    const [ocrProgress, setOcrProgress] = useState({ current: 0, total: 0 });
    const [rearrangeProgress, setRearrangeProgress] = useState({ current: 0, total: 0 });
    const [rearrangeDialogOpen, setRearrangeDialogOpen] = useState(false);
    const [pageNumberPosition, setPageNumberPosition] = useState<'header' | 'footer'>('footer');
    const [ocrEstimatedTime, setOcrEstimatedTime] = useState('');
    const ocrCancelRef = useRef(false);
    const ocrStartTimeRef = useRef<number | null>(null);
    const [rearrangeDialogPosition, setRearrangeDialogPosition] = useState({ x: 0, y: 0 });
    const [isRearrangeDragging, setIsRearrangeDragging] = useState(false);
    const [rearrangeDragStart, setRearrangeDragStart] = useState({ x: 0, y: 0 });
    const rearrangeDialogRef = useRef<HTMLDivElement>(null);
    // Advanced Rearrange Configuration
    const [numberFormat, setNumberFormat] = useState<'arabic' | 'roman' | 'letter' | 'progressive' | 'page-label' | 'roman-lower'>('arabic');
    const [fontStyleHint, setFontStyleHint] = useState<string>('any');
    const [colorFilter, setColorFilter] = useState<string>('any');
    const [startFromPage, setStartFromPage] = useState(1);
    const [horizontalAlignment, setHorizontalAlignment] = useState<'left' | 'center' | 'right'>('center');
    const [ocrDPI, setOcrDPI] = useState<number>(2.0);
    const [ocrPreprocessing, setOcrPreprocessing] = useState<'normal' | 'aggressive'>('normal');
    const [useCharacterWhitelist, setUseCharacterWhitelist] = useState(true);

    // Rearrange Dialog Drag Handlers
    const handleRearrangeMouseDown = (e: React.MouseEvent) => {
        if ((e.target as HTMLElement).closest('.rearrange-dialog-header')) {
            setIsRearrangeDragging(true);
            setRearrangeDragStart({
                x: e.clientX - rearrangeDialogPosition.x,
                y: e.clientY - rearrangeDialogPosition.y
            });
        }
    };

    const handleRearrangeMouseMove = (e: MouseEvent) => {
        if (isRearrangeDragging) {
            setRearrangeDialogPosition({
                x: e.clientX - rearrangeDragStart.x,
                y: e.clientY - rearrangeDragStart.y
            });
        }
    };

    const handleRearrangeMouseUp = () => {
        setIsRearrangeDragging(false);
    };

    useEffect(() => {
        if (isRearrangeDragging) {
            window.addEventListener('mousemove', handleRearrangeMouseMove);
            window.addEventListener('mouseup', handleRearrangeMouseUp);
            return () => {
                window.removeEventListener('mousemove', handleRearrangeMouseMove);
                window.removeEventListener('mouseup', handleRearrangeMouseUp);
            };
        }
    }, [isRearrangeDragging, rearrangeDragStart]);

    /**
     * SmartExtract™ Hybrid Engine - Preprocessing
     * Optimizes the canvas for OCR by adjusting contrast and sharpening.
     */
    const applySmartHybridPreprocessing = (canvas: HTMLCanvasElement, pass: 'normal' | 'aggressive' | 'ultra') => {
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;
        const sw = canvas.width;
        const sh = canvas.height;
        if (sw <= 0 || sh <= 0) return;

        const imageData = ctx.getImageData(0, 0, sw, sh);
        const data = imageData.data;

        // 1. Grayscale & Dynamic Range
        let min = 255, max = 0;
        const grays = new Uint8ClampedArray(sw * sh);
        for (let i = 0; i < data.length; i += 4) {
            const g = Math.round(data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114);
            grays[i / 4] = g;
            if (g < min) min = g;
            if (g > max) max = g;
        }

        const range = max - min;

        // 2. Adaptive Thresholding with Bias
        let thresholdBias = 0.7; // Default
        if (pass === 'aggressive') thresholdBias = 0.85;
        if (pass === 'ultra') thresholdBias = 0.92;

        const threshold = min + (range * thresholdBias);

        for (let i = 0; i < data.length; i += 4) {
            const g = grays[i / 4];
            const newVal = g < threshold ? 0 : 255;
            data[i] = data[i + 1] = data[i + 2] = newVal;
            data[i + 3] = 255;
        }

        ctx.putImageData(imageData, 0, 0);

        // 3. Final Sharpen pass if ultra
        if (pass === 'ultra') {
            sharpenCanvas(canvas);
        }
    };

    /**
     * Applies a sharpening filter to a canvas to make text more distinct for OCR.
     */
    const sharpenCanvas = (canvas: HTMLCanvasElement) => {
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;
        const sw = canvas.width;
        const sh = canvas.height;
        const imageData = ctx.getImageData(0, 0, sw, sh);
        const src = imageData.data;
        const output = ctx.createImageData(sw, sh);
        const dst = output.data;

        // Sharpening kernel
        const weights = [
            0, -1, 0,
            -1, 5, -1,
            0, -1, 0
        ];

        for (let y = 0; y < sh; y++) {
            for (let x = 0; x < sw; x++) {
                const idx = (y * sw + x) * 4;
                let r = 0, g = 0, b = 0;

                for (let ky = -1; ky <= 1; ky++) {
                    for (let kx = -1; kx <= 1; kx++) {
                        const py = Math.min(sh - 1, Math.max(0, y + ky));
                        const px = Math.min(sw - 1, Math.max(0, x + kx));
                        const pidx = (py * sw + px) * 4;
                        const wt = weights[(ky + 1) * 3 + (kx + 1)];
                        r += src[pidx] * wt;
                        g += src[pidx + 1] * wt;
                        b += src[pidx + 2] * wt;
                    }
                }

                dst[idx] = Math.min(255, Math.max(0, r));
                dst[idx + 1] = Math.min(255, Math.max(0, g));
                dst[idx + 2] = Math.min(255, Math.max(0, b));
                dst[idx + 3] = 255;
            }
        }
        ctx.putImageData(output, 0, 0);
    };

    const handleRearrangeByPageNumbers = async () => {
        if (!file || pages.length === 0) return;

        setOcrProcessing(true);
        ocrCancelRef.current = false;
        ocrStartTimeRef.current = Date.now();
        setRearrangeProgress({ current: 0, total: pages.length });

        try {
            const worker = await createWorker('eng', 1, {
                logger: () => { }
            });

            // SmartExtract™ Hybrid Engine Tuning - Whitelist based on format
            let whitelist = '0123456789PagePgp.of/ ';
            if (numberFormat === 'roman' || numberFormat === 'roman-lower') {
                whitelist += 'IVXLCDMivxlcdm';
            } else if (numberFormat === 'letter') {
                whitelist += 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
            }

            await worker.setParameters({
                tessedit_pageseg_mode: '7' as any, // Single text line in zone
                ...(useCharacterWhitelist ? { tessedit_char_whitelist: whitelist } : {}),
            });

            const results: { id: string; pageNum: number | string | null; sortVal: number }[] = [];

            const arrayBuffer = await file.file.arrayBuffer();
            const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;

            for (let i = 0; i < pages.length; i++) {
                if (ocrCancelRef.current) break;

                const page = pages[i];
                setRearrangeProgress({ current: i + 1, total: pages.length });
                setOcrProgress({ current: i + 1, total: pages.length });

                // Update estimated time
                if (i > 0 && ocrStartTimeRef.current) {
                    const elapsed = Date.now() - ocrStartTimeRef.current;
                    const avgTimePerPage = elapsed / i;
                    const remaining = (pages.length - i) * avgTimePerPage;
                    const minutes = Math.floor(remaining / 60000);
                    const seconds = Math.floor((remaining % 60000) / 1000);
                    setOcrEstimatedTime(minutes > 0 ? `~${minutes}m ${seconds}s` : `~${seconds}s`);
                }

                try {
                    const pdfPage = await pdf.getPage(page.originalIndex + 1);
                    // Scale based on user-selected DPI (normalized to base 2.0x)
                    const viewport = pdfPage.getViewport({ scale: ocrDPI * 2.0 });

                    const fullCanvas = document.createElement('canvas');
                    fullCanvas.width = viewport.width;
                    fullCanvas.height = viewport.height;
                    const fullCtx = fullCanvas.getContext('2d', { willReadFrequently: true });

                    if (fullCtx) {
                        fullCtx.fillStyle = 'white';
                        fullCtx.fillRect(0, 0, viewport.width, viewport.height);
                        await pdfPage.render({ canvasContext: fullCtx, viewport }).promise;

                        const marginH = Math.floor(viewport.height * 0.16);
                        if (marginH <= 0) throw new Error("Viewport too small");

                        let sy = (pageNumberPosition === 'header') ? 0 : (viewport.height - marginH);

                        // ZONE-BASED SCANNING: Target specific user-selected zone
                        const zoneWidth = Math.floor(viewport.width * 0.4);
                        let sx = Math.floor((viewport.width - zoneWidth) / 2); // Center default
                        if (horizontalAlignment === 'left') sx = 0;
                        if (horizontalAlignment === 'right') sx = viewport.width - zoneWidth;

                        let detectedVal: number | string | null = null;
                        let sortVal: number = 0;
                        let highestConfidence = 0;

                        const zoneCanvas = document.createElement('canvas');
                        zoneCanvas.width = zoneWidth;
                        zoneCanvas.height = marginH;
                        const zoneCtx = zoneCanvas.getContext('2d', { willReadFrequently: true });
                        if (!zoneCtx) throw new Error("Could not create zone context");

                        zoneCtx.drawImage(fullCanvas, sx, sy, zoneWidth, marginH, 0, 0, zoneWidth, marginH);

                        // Image Enhancement Passes
                        const passes: ('normal' | 'aggressive' | 'ultra')[] = ocrPreprocessing === 'aggressive' ? ['aggressive', 'ultra'] : ['normal', 'aggressive'];
                        const rotations = [0, 5, -5]; // Minor deskewing

                        for (const passMode of passes) {
                            if (detectedVal !== null && highestConfidence > 85) break;

                            const processedCanvas = document.createElement('canvas');
                            processedCanvas.width = zoneWidth;
                            processedCanvas.height = marginH;
                            const pCtx = processedCanvas.getContext('2d', { willReadFrequently: true });
                            if (!pCtx) continue;
                            pCtx.drawImage(zoneCanvas, 0, 0);

                            applySmartHybridPreprocessing(processedCanvas, passMode);

                            for (const rotation of rotations) {
                                const rotCanvas = document.createElement('canvas');
                                rotCanvas.width = processedCanvas.width;
                                rotCanvas.height = processedCanvas.height;
                                const rotCtx = rotCanvas.getContext('2d', { willReadFrequently: true });
                                if (!rotCtx) continue;

                                rotCtx.fillStyle = 'white';
                                rotCtx.fillRect(0, 0, rotCanvas.width, rotCanvas.height);
                                rotCtx.translate(rotCanvas.width / 2, rotCanvas.height / 2);
                                rotCtx.rotate((rotation * Math.PI) / 180);
                                rotCtx.drawImage(processedCanvas, -processedCanvas.width / 2, -processedCanvas.height / 2);

                                const { data: { text, confidence } } = await worker.recognize(rotCanvas);
                                const cleanText = text.toLowerCase().trim();

                                // EXTRACTION LOGIC
                                let currentVal: number | string | null = null;
                                let currentSortVal = 0;
                                let currentBonus = 0;

                                if (numberFormat === 'progressive' || cleanText.includes('of') || cleanText.includes('/')) {
                                    const m = cleanText.match(/(?:page|pg|p\.)?\s*(\d+)\s*(?:\/|of)\s*(\d+)/i);
                                    if (m) {
                                        currentVal = parseInt(m[1], 10);
                                        currentSortVal = currentVal;
                                        currentBonus = 40;
                                    }
                                } else if (numberFormat === 'page-label' || cleanText.includes('page')) {
                                    const m = cleanText.match(/page\s*(\d+)/i);
                                    if (m) {
                                        currentVal = parseInt(m[1], 10);
                                        currentSortVal = currentVal;
                                        currentBonus = 30;
                                    }
                                } else if (numberFormat === 'roman' || numberFormat === 'roman-lower') {
                                    const m = cleanText.match(/\b([ivxlcdm]+)\b/i);
                                    if (m) {
                                        currentVal = m[1].toUpperCase();
                                        // Basic roman to int converter for sorting
                                        const roman: any = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
                                        let val = 0;
                                        for (let j = 0; j < currentVal.length; j++) {
                                            const curr = roman[currentVal[j]];
                                            const next = roman[currentVal[j + 1]];
                                            if (next && curr < next) val -= curr;
                                            else val += curr;
                                        }
                                        currentSortVal = val;
                                        currentBonus = 20;
                                    }
                                } else if (numberFormat === 'letter') {
                                    const m = cleanText.match(/\b([a-z])\b/i);
                                    if (m) {
                                        currentVal = m[1].toUpperCase();
                                        currentSortVal = currentVal.charCodeAt(0);
                                        currentBonus = 15;
                                    }
                                }

                                // Fallback to plain numbers if nothing specific found
                                if (currentVal === null) {
                                    const m = cleanText.match(/\d+/);
                                    if (m) {
                                        const n = parseInt(m[0], 10);
                                        if (n > 0 && n < 10000) {
                                            currentVal = n;
                                            currentSortVal = n;
                                            currentBonus = 0;
                                        }
                                    }
                                }

                                if (currentVal !== null) {
                                    const score = confidence + currentBonus;
                                    if (score > highestConfidence) {
                                        highestConfidence = score;
                                        detectedVal = currentVal;
                                        sortVal = currentSortVal;
                                    }
                                }

                                if (detectedVal !== null && highestConfidence > 95) break;
                            }
                            if (detectedVal !== null && highestConfidence > 95) break;
                        }
                        results.push({ id: page.id, pageNum: detectedVal, sortVal });
                    }
                } catch (err) {
                    console.error(`SmartExtract error on page ${page.originalIndex + 1}:`, err);
                    results.push({ id: page.id, pageNum: null, sortVal: 999999 });
                }
            }

            await worker.terminate();
            if (ocrCancelRef.current) return;

            const validResults = results.filter(r => r.pageNum !== null);
            if (validResults.length === 0) {
                alert(t('rotate_tool.no_numbers_found'));
                return;
            }

            // Sort by the calculated sort value
            validResults.sort((a, b) => {
                if (a.sortVal === b.sortVal) return 0;
                return a.sortVal - b.sortVal;
            });

            const sortedIds = validResults.map(r => r.id);
            const skippedIds = results.filter(r => r.pageNum === null).map(r => r.id);
            const finalIdsOrder = [...sortedIds, ...skippedIds];

            setPages(prevPages => {
                return finalIdsOrder.map(id => prevPages.find(p => p.id === id)!);
            });

            alert(t('rotate_tool.rearrange_success', { count: validResults.length, skipped: results.length - validResults.length }));
            setRearrangeDialogOpen(false);

        } catch (error) {
            console.error('SmartExtract System Error:', error);
            alert(t('rotate_tool.auto_correct_failed'));
        } finally {
            setOcrProcessing(false);
            setOcrProgress({ current: 0, total: 0 });
            setRearrangeProgress({ current: 0, total: 0 });
            ocrStartTimeRef.current = null;
            setOcrEstimatedTime('');
        }
    };

    const handleStopOCR = () => {
        ocrCancelRef.current = true;
    };

    const sensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: {
                distance: 5,
            },
        }),
        useSensor(KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
        })
    );

    const handleFileSelected = async (files: UploadedFile[]) => {
        if (files.length > 0) {
            loadFile(files[0]);
        }
    };

    const loadFile = async (uploadedFile: UploadedFile) => {
        console.log("Loading file into ReorganizeTool:", uploadedFile.name);
        setLoading(true);
        setPages([]);
        setSelectedIds([]);
        setPreviewPage(null);
        setDownloadUrl(null);
        setStatus(MergeStatus.IDLE);

        try {
            const buffer = await uploadedFile.file.arrayBuffer();

            // 1. Structural encryption check (pdf-lib) - DO THIS FIRST
            let isEncrypted = false;
            let encryptionMethod = 'Unknown';

            try {
                const pdfLibDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
                if (pdfLibDoc.isEncrypted || !!pdfLibDoc.context.trailerInfo.Encrypt) {
                    isEncrypted = true;
                    encryptionMethod = 'Restricted Permissions';
                }
            } catch (libErr) {
                console.warn("Structural check failed/skipped:", libErr);
            }

            // 2. Browser-level check (PDF.js)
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

            console.log("Encryption check result:", { isEncrypted, encryptionMethod });

            if (isEncrypted) {
                console.log("Blocking encrypted file:", uploadedFile.name, { encryptionMethod });
                setEncryptedFileName(uploadedFile.name);
                setEncryptedFileType(encryptionMethod);
                setShowEncryptedModal(true);

                setFile(null);
                setLoading(false);
                return;
            }

            setFile(uploadedFile);

            const pageItems: PageItem[] = [];

            for (let i = 1; i <= pdf.numPages; i++) {
                const page = await pdf.getPage(i);
                const viewport = page.getViewport({ scale: 0.3 }); // Small thumbnail
                const canvas = document.createElement('canvas');
                const context = canvas.getContext('2d');

                if (context) {
                    canvas.height = viewport.height;
                    canvas.width = viewport.width;

                    await page.render({
                        canvasContext: context,
                        viewport: viewport
                    }).promise;

                    pageItems.push({
                        id: Math.random().toString(36).substr(2, 9),
                        originalIndex: i - 1,
                        canvasUrl: canvas.toDataURL('image/jpeg', 0.8)
                    });
                }
            }

            setPages(pageItems);
        } catch (error: any) {
            console.error("Error loading PDF:", error);
            if (error.name === 'PasswordException' || error.message?.includes('password')) {
                setEncryptedFileName(uploadedFile.name);
                setEncryptedFileType('Password Protected');
                setShowEncryptedModal(true);
            } else {
                alert("Failed to load PDF.");
            }
            setFile(null);
        } finally {
            setLoading(false);
        }
    };

    const handleDragEnd = (event: any) => {
        const { active, over } = event;
        if (!over) return;

        if (active.id !== over.id) {
            setPages((items) => {
                const oldIndex = items.findIndex((item) => item.id === active.id);
                const newIndex = items.findIndex((item) => item.id === over.id);

                // If dragging a selected item, move ALL selected items to the new position
                if (selectedIds.includes(active.id)) {
                    const finalItems = [...items];
                    const movingItems = finalItems.filter(p => selectedIds.includes(p.id));
                    const remainingItems = finalItems.filter(p => !selectedIds.includes(p.id));

                    // target index in the simplified list
                    const targetIdx = remainingItems.findIndex(p => p.id === over.id);

                    // Insert them
                    remainingItems.splice(targetIdx, 0, ...movingItems);
                    return remainingItems;
                }

                return arrayMove(items, oldIndex, newIndex);
            });
        }
    };

    const handleRemove = (id: string) => {
        setPages(pages.filter(p => p.id !== id));
        setSelectedIds(selectedIds.filter(sid => sid !== id));
    };

    const handleToggleSelect = (id: string) => {
        setSelectedIds(prev =>
            prev.includes(id) ? prev.filter(sid => sid !== id) : [...prev, id]
        );
    };

    const handleSelectAll = () => {
        setSelectedIds(pages.map(p => p.id));
    };

    const handleClearSelection = () => {
        setSelectedIds([]);
    };

    const handleRemoveSelected = () => {
        if (selectedIds.length === 0) return;
        if (window.confirm(`Remove ${selectedIds.length} selected pages?`)) {
            setPages(pages.filter(p => !selectedIds.includes(p.id)));
            setSelectedIds([]);
        }
    };

    const handleSave = async () => {
        if (!file || pages.length === 0) return;

        setProcessing(true);
        setStatus(MergeStatus.PROCESSING);
        try {
            const newOrder = pages.map(p => p.originalIndex);
            const resultBytes = await reorderPdfPages(file.file, newOrder);

            if (resultBytes) {
                const tempFile = new File([resultBytes as any], 'temp.pdf', { type: 'application/pdf' });
                const bytesWithProducer = await setPdfMetadata(tempFile, { producer: 'PDFZAF', creator: 'PDFZAF' });
                const blob = new Blob([bytesWithProducer], { type: 'application/pdf' });
                const url = URL.createObjectURL(blob);
                setDownloadUrl(url);
                setStatus(MergeStatus.SUCCESS);
            } else {
                throw new Error("Failed to generate PDF");
            }
        } catch (e) {
            console.error(e);
            setStatus(MergeStatus.ERROR);
            alert("Failed to reorganize PDF.");
        } finally {
            setProcessing(false);
        }
    };

    const handlePreviewBrowser = async () => {
        if (!file || pages.length === 0) return;

        setProcessing(true);
        try {
            const newOrder = pages.map(p => p.originalIndex);
            const resultBytes = await reorderPdfPages(file.file, newOrder);
            if (resultBytes) {
                const tempFile = new File([resultBytes as any], 'temp.pdf', { type: 'application/pdf' });
                const bytesWithProducer = await setPdfMetadata(tempFile, { producer: 'PDFZAF', creator: 'PDFZAF' });
                const blob = new Blob([bytesWithProducer], { type: 'application/pdf' });
                const url = URL.createObjectURL(blob);
                window.open(url, '_blank');
            }
        } catch (e) {
            console.error(e);
            alert("Failed to preview PDF.");
        } finally {
            setProcessing(false);
        }
    };

    const handleReset = () => {
        if (file) {
            loadFile(file);
        }
    };

    const handleReverse = () => {
        setPages(prevPages => [...prevPages].reverse());
    };

    if (!file) {
        return (
            <div className="flex-1 flex flex-col items-center justify-start p-6 sm:p-12 pt-20 overflow-y-auto bg-slate-50/30 dark:bg-transparent transition-colors">
                <div className="w-full max-w-4xl space-y-12">
                    <ToolInitialHeader
                        title={t('Reorganize PDF')}
                        subtitle={t('reorganize_tool.subtitle')}
                        icon={Layout}
                    />

                    <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] shadow-2xl shadow-indigo-100 dark:shadow-none border border-slate-100 dark:border-slate-700 p-8 sm:p-12 transition-all">
                        <FileUploader
                            onFilesSelected={handleFileSelected}
                            title={t('reorganize_tool.upload_title')}
                            subtitle={t('reorganize_tool.upload_subtitle')}
                            allowMultiple={false}
                        />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                        <div className="flex flex-col items-center text-center p-4">
                            <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center mb-4"><Layout size={24} /></div>
                            <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t('reorganize_tool.grid_view')}</h4>
                            <p className="text-xs text-slate-400">{t('reorganize_tool.grid_view_desc')}</p>
                        </div>
                        <div className="flex flex-col items-center text-center p-4">
                            <div className="w-12 h-12 bg-sky-50 text-sky-600 rounded-2xl flex items-center justify-center mb-4"><Grip size={24} /></div>
                            <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t('reorganize_tool.drag_drop')}</h4>
                            <p className="text-xs text-slate-400">{t('reorganize_tool.drag_drop_desc')}</p>
                        </div>
                        <div className="flex flex-col items-center text-center p-4">
                            <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mb-4"><Trash2 size={24} /></div>
                            <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t('reorganize_tool.fast_delete')}</h4>
                            <p className="text-xs text-slate-400">{t('reorganize_tool.fast_delete_desc')}</p>
                        </div>
                    </div>

                    {/* TECHNOLOGY BEHIND THE MAGIC SECTION */}
                    <div className="mt-12 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
                        <div className="relative p-8 rounded-[2.5rem] bg-gradient-to-br from-indigo-50/50 to-sky-50/50 dark:from-indigo-900/10 dark:to-sky-900/10 border border-indigo-100 dark:border-indigo-800 overflow-hidden shadow-sm">
                            <div className="absolute -right-8 -bottom-8 opacity-[0.03] dark:opacity-[0.05] pointer-events-none">
                                <Layout size={200} />
                            </div>

                            <div className="relative z-10 space-y-8">
                                <div className="flex items-center gap-4">
                                    <div className="w-14 h-14 bg-white dark:bg-slate-800 rounded-2xl flex items-center justify-center shadow-sm border border-slate-100 dark:border-slate-800">
                                        <Layout size={28} className="text-indigo-600 dark:text-indigo-400" />
                                    </div>
                                    <div>
                                        <h2 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">{t('reorganize_info.title')}</h2>
                                        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest leading-none mt-1">{t('reorganize_info.subtitle')}</p>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                                    <div className="space-y-5">
                                        <div className="flex items-center gap-2">
                                            <div className="w-10 h-10 bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 rounded-xl flex items-center justify-center shrink-0 shadow-sm">
                                                <RefreshCw size={20} />
                                            </div>
                                            <h3 className="font-black text-xl text-slate-800 dark:text-white">{t('reorganize_info.what_title')}</h3>
                                        </div>
                                        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed font-bold">
                                            {t('reorganize_info.what_desc')}
                                        </p>
                                        <ul className="space-y-3">
                                            {[1, 2, 3, 4].map((i) => (
                                                <li key={i} className="flex items-start gap-3 group">
                                                    <div className="mt-1.5 w-2 h-2 rounded-full bg-indigo-500 group-hover:scale-125 transition-transform shrink-0 shadow-sm shadow-indigo-500/20" />
                                                    <span className="text-sm text-slate-600 dark:text-slate-400 font-bold group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                                                        {t(`reorganize_info.what_item${i}`)}
                                                    </span>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>

                                    <div className="space-y-5">
                                        <div className="flex items-center gap-2">
                                            <div className="w-10 h-10 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-xl flex items-center justify-center shrink-0 shadow-sm">
                                                <CheckCircle2 size={20} />
                                            </div>
                                            <h3 className="font-black text-xl text-slate-800 dark:text-white">{t('reorganize_info.why_title')}</h3>
                                        </div>
                                        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed font-bold">
                                            {t('reorganize_info.why_desc')}
                                        </p>
                                        <ul className="space-y-3">
                                            {[1, 2, 3, 4].map((i) => (
                                                <li key={i} className="flex items-start gap-3 group">
                                                    <div className="mt-1.5 w-2 h-2 rounded-full bg-emerald-500 group-hover:scale-125 transition-transform shrink-0 shadow-sm shadow-emerald-500/20" />
                                                    <span className="text-sm text-slate-600 dark:text-slate-400 font-bold group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                                                        {t(`reorganize_info.why_item${i}`)}
                                                    </span>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                </div>

                                {/* Tech Deep Dive Section */}
                                <div className="pt-8 border-t border-slate-100 dark:border-slate-800">
                                    <div className="flex items-center gap-3 mb-6">
                                        <div className="w-10 h-10 bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 rounded-xl flex items-center justify-center shrink-0 shadow-sm">
                                            <Sparkles size={20} />
                                        </div>
                                        <div>
                                            <h3 className="font-black text-xl text-slate-800 dark:text-white">{t('reorganize_info.tech_title')}</h3>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">{t('reorganize_info.tech_subtitle')}</p>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        {[1, 2, 3, 4].map((i) => (
                                            <div key={i} className="p-4 rounded-2xl bg-white/50 dark:bg-slate-800/50 border border-indigo-50 dark:border-indigo-900/20 hover:border-indigo-200 transition-colors">
                                                <h4 className="font-black text-sm text-indigo-600 dark:text-indigo-400 mb-1">{t(`reorganize_info.tech_item${i}`)}</h4>
                                                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{t(`reorganize_info.tech_item${i}_desc`)}</p>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {import.meta.env.VITE_GOOGLE_ADSENSE_SLOT_FOOTER && (
                        <div className="pt-8 border-t border-slate-100 dark:border-slate-800">
                            <GoogleAd slot={import.meta.env.VITE_GOOGLE_ADSENSE_SLOT_FOOTER} format="horizontal" />
                        </div>
                    )}
                </div>
                {showProtectedModal && <ProtectedDocumentModal onClose={() => setShowProtectedModal(false)} />}
                <EncryptionWarningModal
                    isOpen={showEncryptedModal}
                    onClose={() => setShowEncryptedModal(false)}
                    fileName={encryptedFileName}
                    encryptionType={encryptedFileType}
                    onUnlockClick={() => {
                        setShowEncryptedModal(false);
                        setFile(null);
                    }}
                />
            </div>
        );
    }

    return (
        <div className="flex-1 flex flex-col h-full overflow-hidden">
            {/* Header Controls */}
            <div className="sticky top-0 z-30 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-slate-200 dark:border-slate-700 p-4 md:px-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                    <h1 className="text-xl font-bold text-slate-800 dark:text-slate-100">Reorganize PDF</h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-widest">
                        Working with: <span className="text-indigo-600">{file.name}</span> • {pages.length} Pages
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {selectedIds.length > 0 && (
                        <button
                            onClick={handleRemoveSelected}
                            className="px-4 py-2 rounded-xl bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 hover:bg-rose-100 transition-colors flex items-center gap-2 border border-rose-100 dark:border-rose-800"
                        >
                            <Trash2 size={18} />
                            <span className="hidden sm:inline">{t('reorganize_tool.remove_selected')}</span> ({selectedIds.length})
                        </button>
                    )}

                    {/* Rearrange Tool Button */}
                    <button
                        onClick={() => setRearrangeDialogOpen(true)}
                        disabled={processing}
                        className="px-4 py-2 rounded-xl bg-violet-50 dark:bg-violet-900/20 text-violet-600 dark:text-violet-400 hover:bg-violet-100 transition-colors flex items-center gap-2 border border-violet-100 dark:border-violet-800"
                    >
                        <Hash size={18} />
                        <span className="hidden sm:inline">{t('rotate_tool.rearrange_by_numbers')}</span>
                    </button>

                    {/* Reverse PDF Button */}
                    <button
                        onClick={handleReverse}
                        disabled={processing}
                        className="px-4 py-2 rounded-xl bg-orange-50 dark:bg-orange-900/20 text-orange-600 dark:text-orange-400 hover:bg-orange-100 transition-colors flex items-center gap-2 border border-orange-100 dark:border-orange-800"
                    >
                        <ArrowUpDown size={18} />
                        <span className="hidden sm:inline">{t('reorganize_tool.reverse_order')}</span>
                    </button>

                    {/* Preview in Browser Button */}
                    {file && (
                        <button
                            onClick={handlePreviewBrowser}
                            disabled={processing}
                            className="px-4 py-2 rounded-xl bg-sky-50 dark:bg-sky-900/20 text-sky-600 dark:text-sky-400 hover:bg-sky-100 transition-colors flex items-center gap-2 border border-sky-100 dark:border-sky-800"
                            title="Open current PDF state in browser"
                        >
                            <Eye size={18} />
                            <span className="hidden sm:inline">Preview PDF</span>
                        </button>
                    )}

                    <button
                        onClick={handleReset}
                        disabled={processing}
                        className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors flex items-center gap-2 border border-slate-200 dark:border-slate-700"
                    >
                        <RotateCw size={18} className={loading ? 'animate-spin' : ''} />
                        <span className="hidden sm:inline">{t('reorganize_tool.reset_order')}</span>
                    </button>

                    {status === MergeStatus.SUCCESS ? (
                        <a
                            href={downloadUrl!}
                            download={`reorganized_${file.name}`}
                            className="px-6 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold shadow-lg shadow-emerald-600/20 transition-all flex items-center gap-2 active:scale-95"
                        >
                            <Download size={18} />
                            {t('Download PDF')}
                        </a>
                    ) : (
                        <button
                            onClick={handleSave}
                            disabled={processing || pages.length === 0}
                            className="px-6 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold shadow-lg shadow-indigo-600/20 transition-all flex items-center gap-2 disabled:bg-indigo-400 active:scale-95"
                        >
                            {processing ? <Loader2 className="animate-spin" size={18} /> : <Download size={18} />}
                            {t('reorganize_tool.download_pdf')}
                        </button>
                    )}
                    <button
                        onClick={() => setFile(null)}
                        className="px-4 py-2 rounded-xl bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/30 transition-colors flex items-center gap-2 border border-rose-100 dark:border-rose-800 font-bold"
                        title="Close File"
                    >
                        <X size={18} />
                        <span className="hidden sm:inline">Close</span>
                    </button>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 md:p-8 bg-slate-50/50 dark:bg-transparent">
                {/* Bulk Selection Controls */}
                {!loading && pages.length > 0 && (
                    <div className="flex items-center justify-between bg-white dark:bg-slate-800 p-2 pl-4 pr-2 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm mb-8">
                        <div className="flex items-center gap-4 text-xs font-bold uppercase tracking-widest text-slate-400">
                            {t('reorganize_tool.selection')}
                            <div className="flex bg-slate-100 dark:bg-slate-900 rounded-lg p-1">
                                <button onClick={handleSelectAll} className="px-4 py-1.5 hover:bg-white dark:hover:bg-slate-800 rounded-md text-indigo-600 transition-all">{t('reorganize_tool.all')}</button>
                                <button onClick={handleClearSelection} className="px-4 py-1.5 hover:bg-white dark:hover:bg-slate-800 rounded-md text-slate-600 dark:text-slate-400 transition-all">{t('reorganize_tool.none')}</button>
                            </div>
                        </div>
                        <div className="hidden md:flex items-center gap-2 text-[10px] font-black uppercase text-indigo-500/60 bg-indigo-50 dark:bg-indigo-900/20 px-4 py-2 rounded-xl">
                            <MousePointer2 size={14} />
                            <span>{t('reorganize_tool.pro_tip')}</span>
                        </div>
                    </div>
                )}

                {loading ? (
                    <div className="flex flex-col items-center justify-center py-24 bg-white dark:bg-slate-800 rounded-[2.5rem] border border-dashed border-slate-200 dark:border-slate-700">
                        <Loader2 className="animate-spin text-indigo-500 mb-4" size={56} />
                        <p className="text-slate-500 dark:text-slate-400 font-bold text-xl">Generating Previews...</p>
                        <p className="text-slate-400 text-sm mt-2">Processing your document locally</p>
                    </div>
                ) : (
                    <div className="min-h-[500px]">
                        <DndContext
                            sensors={sensors}
                            collisionDetection={closestCenter}
                            onDragEnd={handleDragEnd}
                        >
                            <SortableContext
                                items={pages.map(p => p.id)}
                                strategy={rectSortingStrategy}
                            >
                                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 2xl:grid-cols-10 gap-6 pb-20">
                                    {pages.map((page) => (
                                        <SortablePage
                                            key={page.id}
                                            page={page}
                                            isSelected={selectedIds.includes(page.id)}
                                            onRemove={handleRemove}
                                            onToggleSelect={handleToggleSelect}
                                            onPreview={(p) => setPreviewPage(p)}
                                        />
                                    ))}
                                </div>
                            </SortableContext>
                        </DndContext>

                        {previewPage && file && (
                            <PreviewModal
                                file={file.file}
                                pageIndex={previewPage.originalIndex}
                                onClose={() => setPreviewPage(null)}
                            />
                        )}

                        {pages.length === 0 && (
                            <div className="flex flex-col items-center justify-center py-32 text-slate-400 animate-in fade-in zoom-in-95">
                                <div className="mb-6 p-10 bg-slate-100 dark:bg-slate-800/50 rounded-full">
                                    <Trash2 size={80} className="opacity-10" />
                                </div>
                                <h3 className="text-2xl font-black text-slate-800 dark:text-white mb-2">{t('reorganize_tool.document_empty')}</h3>
                                <p className="text-slate-500 mb-6">{t('reorganize_tool.document_empty_desc')}</p>
                                <button
                                    onClick={handleReset}
                                    className="px-8 py-3 bg-indigo-600 text-white rounded-2xl font-black shadow-xl shadow-indigo-600/20 hover:bg-indigo-700 transition-all active:scale-95"
                                >
                                    {t('reorganize_tool.restore_all')}
                                </button>
                            </div>
                        )}
                    </div>
                )}

            </div>

            {/* SmartExtract™ Rearrange Dialog */}
            {rearrangeDialogOpen && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/20 p-4 animate-in fade-in duration-300">
                    <div
                        ref={rearrangeDialogRef}
                        onMouseDown={handleRearrangeMouseDown}
                        className={`bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-2xl w-full max-w-2xl flex flex-col overflow-hidden border border-slate-200 dark:border-slate-800 ${isRearrangeDragging ? '' : 'transition-all scale-in duration-300'}`}
                        style={{
                            transform: `translate(${rearrangeDialogPosition.x}px, ${rearrangeDialogPosition.y}px)`,
                            cursor: isRearrangeDragging ? 'grabbing' : 'default',
                            willChange: isRearrangeDragging ? 'transform' : 'auto'
                        }}
                    >
                        <div className="rearrange-dialog-header p-8 border-b border-indigo-200 dark:border-indigo-900 flex justify-between items-center bg-gradient-to-r from-indigo-500 to-indigo-600 dark:from-indigo-700 dark:to-indigo-800 cursor-move select-none">
                            <div className="flex items-center gap-4">
                                <div className="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center shadow-lg">
                                    <Hash size={24} className="text-white" />
                                </div>
                                <div>
                                    <h3 className="font-black text-xl text-white leading-tight flex items-center gap-2">
                                        <GripVertical size={18} className="opacity-60" />
                                        {t('rotate_tool.rearrange_by_numbers')}
                                    </h3>
                                    <p className="text-sm text-indigo-100 dark:text-indigo-200 font-bold tracking-tight uppercase">{t('rotate_tool.smarthybrid_engine')}</p>
                                </div>
                            </div>
                            {!ocrProcessing && (
                                <button onClick={() => setRearrangeDialogOpen(false)} className="p-2 rounded-full hover:bg-white/20 dark:hover:bg-white/10 text-white transition-colors">
                                    <X size={20} />
                                </button>
                            )}
                        </div>

                        <div className="p-8 overflow-y-auto max-h-[60vh]">
                            {!ocrProcessing ? (
                                <div className="space-y-8">
                                    <div className="bg-indigo-50/50 dark:bg-indigo-900/10 p-6 rounded-3xl border border-indigo-100 dark:border-indigo-900/30">
                                        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                                            {t('rotate_tool.rearrange_by_numbers_desc')}
                                        </p>
                                    </div>

                                    <div className="space-y-4">
                                        <label className="text-xs font-black uppercase tracking-widest text-slate-400 ml-1">{t('rotate_tool.select_number_location')}</label>
                                        <div className="grid grid-cols-2 gap-4">
                                            <button
                                                onClick={() => setPageNumberPosition('header')}
                                                className={`p-6 rounded-[2rem] border-2 transition-all flex flex-col items-center gap-3 group ${pageNumberPosition === 'header'
                                                    ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20'
                                                    : 'border-slate-100 dark:border-slate-800 hover:border-indigo-200'
                                                    }`}
                                            >
                                                <div className={`p-3 rounded-2xl transition-all ${pageNumberPosition === 'header' ? 'bg-indigo-500 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-400 group-hover:text-indigo-500'}`}>
                                                    <LayoutList size={24} />
                                                </div>
                                                <span className={`font-bold text-sm ${pageNumberPosition === 'header' ? 'text-indigo-700 dark:text-indigo-300' : 'text-slate-500'}`}>{t('rotate_tool.scan_header')}</span>
                                            </button>
                                            <button
                                                onClick={() => setPageNumberPosition('footer')}
                                                className={`p-6 rounded-[2rem] border-2 transition-all flex flex-col items-center gap-3 group ${pageNumberPosition === 'footer'
                                                    ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20'
                                                    : 'border-slate-100 dark:border-slate-800 hover:border-indigo-200'
                                                    }`}
                                            >
                                                <div className={`p-3 rounded-2xl transition-all ${pageNumberPosition === 'footer' ? 'bg-indigo-500 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-400 group-hover:text-indigo-500'}`}>
                                                    <LayoutList size={24} className="rotate-180" />
                                                </div>
                                                <span className={`font-bold text-sm ${pageNumberPosition === 'footer' ? 'text-indigo-700 dark:text-indigo-300' : 'text-slate-500'}`}>{t('rotate_tool.scan_footer')}</span>
                                            </button>
                                        </div>
                                    </div>

                                    {/* Horizontal Alignment */}
                                    <div className="space-y-4">
                                        <label className="text-xs font-black uppercase tracking-widest text-slate-400 ml-1">Horizontal Position</label>
                                        <div className="grid grid-cols-3 gap-3">
                                            <button
                                                onClick={() => setHorizontalAlignment('left')}
                                                className={`p-4 rounded-xl border-2 transition-all flex flex-col items-center gap-2 ${horizontalAlignment === 'left'
                                                    ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20'
                                                    : 'border-slate-200 dark:border-slate-700 hover:border-indigo-200'
                                                    }`}
                                            >
                                                <div className={`text-xs font-bold ${horizontalAlignment === 'left' ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-600 dark:text-slate-400'}`}>◄ Left</div>
                                            </button>
                                            <button
                                                onClick={() => setHorizontalAlignment('center')}
                                                className={`p-4 rounded-xl border-2 transition-all flex flex-col items-center gap-2 ${horizontalAlignment === 'center'
                                                    ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20'
                                                    : 'border-slate-200 dark:border-slate-700 hover:border-indigo-200'
                                                    }`}
                                            >
                                                <div className={`text-xs font-bold ${horizontalAlignment === 'center' ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-600 dark:text-slate-400'}`}>● Center</div>
                                            </button>
                                            <button
                                                onClick={() => setHorizontalAlignment('right')}
                                                className={`p-4 rounded-xl border-2 transition-all flex flex-col items-center gap-2 ${horizontalAlignment === 'right'
                                                    ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20'
                                                    : 'border-slate-200 dark:border-slate-700 hover:border-indigo-200'
                                                    }`}
                                            >
                                                <div className={`text-xs font-bold ${horizontalAlignment === 'right' ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-600 dark:text-slate-400'}`}>Right ►</div>
                                            </button>
                                        </div>
                                    </div>

                                    {/* OCR Settings for Better Detection */}
                                    <div className="space-y-6 p-6 bg-amber-50/50 dark:bg-amber-900/10 rounded-3xl border border-amber-200 dark:border-amber-900/30">
                                        <h4 className="text-xs font-black uppercase tracking-widest text-amber-600 dark:text-amber-400 flex items-center gap-2">
                                            <Zap size={14} className="fill-current" />
                                            OCR Detection Settings
                                        </h4>

                                        {/* DPI Quality */}
                                        <div className="space-y-3">
                                            <div className="flex justify-between items-center">
                                                <label className="text-xs font-bold text-slate-600 dark:text-slate-300">Scan Quality (DPI)</label>
                                                <span className="text-xs font-black text-indigo-600 dark:text-indigo-400">{ocrDPI}x</span>
                                            </div>
                                            <input
                                                type="range"
                                                min="1"
                                                max="3"
                                                step="0.5"
                                                value={ocrDPI}
                                                onChange={(e) => setOcrDPI(parseFloat(e.target.value))}
                                                className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                                            />
                                            <div className="flex justify-between text-[10px] text-slate-500">
                                                <span>Fast</span>
                                                <span>Balanced</span>
                                                <span>Ultra</span>
                                            </div>
                                        </div>

                                        {/* Preprocessing Level */}
                                        <div className="space-y-3">
                                            <label className="text-xs font-bold text-slate-600 dark:text-slate-300">Image Enhancement</label>
                                            <div className="grid grid-cols-2 gap-3">
                                                <button
                                                    onClick={() => setOcrPreprocessing('normal')}
                                                    className={`p-3 rounded-lg border-2 transition-all ${ocrPreprocessing === 'normal'
                                                        ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20'
                                                        : 'border-slate-200 dark:border-slate-700 hover:border-indigo-200'
                                                        }`}
                                                >
                                                    <div className={`text-xs font-bold ${ocrPreprocessing === 'normal' ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-600 dark:text-slate-400'}`}>Normal</div>
                                                </button>
                                                <button
                                                    onClick={() => setOcrPreprocessing('aggressive')}
                                                    className={`p-3 rounded-lg border-2 transition-all ${ocrPreprocessing === 'aggressive'
                                                        ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20'
                                                        : 'border-slate-200 dark:border-slate-700 hover:border-indigo-200'
                                                        }`}
                                                >
                                                    <div className={`text-xs font-bold ${ocrPreprocessing === 'aggressive' ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-600 dark:text-slate-400'}`}>Aggressive</div>
                                                </button>
                                            </div>
                                        </div>

                                        {/* Character Whitelist */}
                                        <div className="flex items-center justify-between p-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
                                            <div>
                                                <div className="text-xs font-bold text-slate-700 dark:text-slate-300">Character Whitelist</div>
                                                <div className="text-[10px] text-slate-500">Only detect numbers & letters</div>
                                            </div>
                                            <button
                                                onClick={() => setUseCharacterWhitelist(!useCharacterWhitelist)}
                                                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${useCharacterWhitelist ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-600'}`}
                                            >
                                                <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${useCharacterWhitelist ? 'translate-x-6' : 'translate-x-1'}`} />
                                            </button>
                                        </div>
                                    </div>

                                    {/* Advanced Configuration */}
                                    <div className="space-y-6 p-6 bg-slate-50 dark:bg-slate-800/30 rounded-3xl border border-slate-200 dark:border-slate-700">
                                        <h4 className="text-xs font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
                                            <Settings size={14} className="text-indigo-500" />
                                            Advanced Configuration
                                        </h4>

                                        {/* Number Format */}
                                        <div className="space-y-3">
                                            <label className="text-xs font-bold text-slate-600 dark:text-slate-300">Number Format</label>
                                            <div className="grid grid-cols-3 gap-3">
                                                <button
                                                    onClick={() => setNumberFormat('arabic')}
                                                    className={`p-4 rounded-xl border-2 transition-all ${numberFormat === 'arabic'
                                                        ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20'
                                                        : 'border-slate-200 dark:border-slate-700 hover:border-indigo-200'
                                                        }`}
                                                >
                                                    <div className={`text-lg font-black mb-1 ${numberFormat === 'arabic' ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-600 dark:text-slate-400'}`}>1, 2, 3</div>
                                                    <div className="text-[10px] font-bold text-slate-500">Numbers</div>
                                                </button>
                                                <button
                                                    onClick={() => setNumberFormat('progressive')}
                                                    className={`p-4 rounded-xl border-2 transition-all ${numberFormat === 'progressive'
                                                        ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20'
                                                        : 'border-slate-200 dark:border-slate-700 hover:border-indigo-200'
                                                        }`}
                                                >
                                                    <div className={`text-lg font-black mb-1 ${numberFormat === 'progressive' ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-600 dark:text-slate-400'}`}>1 of N</div>
                                                    <div className="text-[10px] font-bold text-slate-500">Progressive</div>
                                                </button>
                                                <button
                                                    onClick={() => setNumberFormat('page-label')}
                                                    className={`p-4 rounded-xl border-2 transition-all ${numberFormat === 'page-label'
                                                        ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20'
                                                        : 'border-slate-200 dark:border-slate-700 hover:border-indigo-200'
                                                        }`}
                                                >
                                                    <div className={`text-sm font-black mb-1 ${numberFormat === 'page-label' ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-600 dark:text-slate-400'}`}>Page 1</div>
                                                    <div className="text-[10px] font-bold text-slate-500">Page Label</div>
                                                </button>
                                                <button
                                                    onClick={() => setNumberFormat('roman')}
                                                    className={`p-4 rounded-xl border-2 transition-all ${numberFormat === 'roman'
                                                        ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20'
                                                        : 'border-slate-200 dark:border-slate-700 hover:border-indigo-200'
                                                        }`}
                                                >
                                                    <div className={`text-lg font-black mb-1 ${numberFormat === 'roman' ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-600 dark:text-slate-400'}`}>I, II, III</div>
                                                    <div className="text-[10px] font-bold text-slate-500">Roman Upper</div>
                                                </button>
                                                <button
                                                    onClick={() => setNumberFormat('roman-lower')}
                                                    className={`p-4 rounded-xl border-2 transition-all ${numberFormat === 'roman-lower'
                                                        ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20'
                                                        : 'border-slate-200 dark:border-slate-700 hover:border-indigo-200'
                                                        }`}
                                                >
                                                    <div className={`text-lg font-black mb-1 ${numberFormat === 'roman-lower' ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-600 dark:text-slate-400'}`}>i, ii, iii</div>
                                                    <div className="text-[10px] font-bold text-slate-500">Roman Lower</div>
                                                </button>
                                                <button
                                                    onClick={() => setNumberFormat('letter')}
                                                    className={`p-4 rounded-xl border-2 transition-all ${numberFormat === 'letter'
                                                        ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20'
                                                        : 'border-slate-200 dark:border-slate-700 hover:border-indigo-200'
                                                        }`}
                                                >
                                                    <div className={`text-lg font-black mb-1 ${numberFormat === 'letter' ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-600 dark:text-slate-400'}`}>A, B, C</div>
                                                    <div className="text-[10px] font-bold text-slate-500">Letters</div>
                                                </button>
                                            </div>
                                        </div>

                                        {/* Font Style Hint */}
                                        <div className="space-y-3">
                                            <label className="text-xs font-bold text-slate-600 dark:text-slate-300">Font Style Hint</label>
                                            <div className="grid grid-cols-4 gap-2">
                                                {['any', 'serif', 'sans', 'mono'].map((font) => (
                                                    <button
                                                        key={font}
                                                        onClick={() => setFontStyleHint(font)}
                                                        className={`p-3 rounded-lg border-2 transition-all ${fontStyleHint === font
                                                            ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20'
                                                            : 'border-slate-200 dark:border-slate-700 hover:border-indigo-200'
                                                            }`}
                                                    >
                                                        <div className={`text-xs font-bold capitalize ${fontStyleHint === font ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-600 dark:text-slate-400'}`}>
                                                            {font === 'any' ? 'Any' : font === 'serif' ? 'Serif' : font === 'sans' ? 'Sans' : 'Mono'}
                                                        </div>
                                                    </button>
                                                ))}
                                            </div>
                                        </div>

                                        {/* Color Filter */}
                                        <div className="space-y-3">
                                            <label className="text-xs font-bold text-slate-600 dark:text-slate-300">Number Color</label>
                                            <div className="flex flex-wrap gap-2">
                                                {[
                                                    { value: 'any', label: 'Any', color: 'bg-gradient-to-r from-slate-400 to-slate-500' },
                                                    { value: 'black', label: 'Black', color: 'bg-slate-900 dark:bg-slate-100' },
                                                    { value: 'red', label: 'Red', color: 'bg-red-500' },
                                                    { value: 'blue', label: 'Blue', color: 'bg-blue-500' },
                                                    { value: 'green', label: 'Green', color: 'bg-green-500' },
                                                    { value: 'purple', label: 'Purple', color: 'bg-purple-500' },
                                                    { value: 'orange', label: 'Orange', color: 'bg-orange-500' },
                                                ].map((colorOption) => (
                                                    <button
                                                        key={colorOption.value}
                                                        onClick={() => setColorFilter(colorOption.value)}
                                                        className={`flex items-center gap-2 px-3 py-2 rounded-lg border-2 transition-all ${colorFilter === colorOption.value
                                                            ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20'
                                                            : 'border-slate-200 dark:border-slate-700 hover:border-indigo-200'
                                                            }`}
                                                    >
                                                        <div className={`w-4 h-4 rounded-full ${colorOption.color} border border-slate-300 dark:border-slate-600`}></div>
                                                        <span className={`text-xs font-bold ${colorFilter === colorOption.value ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-600 dark:text-slate-400'}`}>
                                                            {colorOption.label}
                                                        </span>
                                                    </button>
                                                ))}
                                            </div>
                                        </div>

                                        {/* Start From Page */}
                                        <div className="space-y-3">
                                            <label className="text-xs font-bold text-slate-600 dark:text-slate-300">Start From Page</label>
                                            <input
                                                type="number"
                                                min="1"
                                                value={startFromPage}
                                                onChange={(e) => setStartFromPage(Math.max(1, parseInt(e.target.value) || 1))}
                                                className="w-full px-4 py-3 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold focus:border-indigo-500 focus:outline-none transition-colors"
                                                placeholder="1"
                                            />
                                            <p className="text-[10px] text-slate-500 dark:text-slate-400">Useful for multi-part documents</p>
                                        </div>
                                    </div>

                                    {/* Advanced Tips Toggle */}
                                    <div className="bg-slate-50 dark:bg-slate-800/50 p-6 rounded-3xl border border-slate-100 dark:border-slate-700">
                                        <h4 className="text-xs font-black uppercase tracking-widest text-slate-400 mb-4 flex items-center gap-2">
                                            <Wand2 size={14} className="text-indigo-500" />
                                            {t('rotate_tool.advanced_tips')}
                                        </h4>
                                        <div className="space-y-4">
                                            <div className="flex items-start gap-4">
                                                <div className="w-8 h-8 rounded-lg bg-sky-100 dark:bg-sky-900/30 flex items-center justify-center flex-shrink-0">
                                                    <Search size={16} className="text-sky-600" />
                                                </div>
                                                <div>
                                                    <div className="font-bold text-slate-800 dark:text-slate-200 text-xs mb-1">{t('rotate_tool.smart_scan')}</div>
                                                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed font-medium">{t('rotate_tool.smart_scan_desc')}</p>
                                                </div>
                                            </div>
                                            <div className="flex items-start gap-4">
                                                <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center flex-shrink-0">
                                                    <SortAsc size={16} className="text-emerald-600" />
                                                </div>
                                                <div>
                                                    <div className="font-bold text-slate-800 dark:text-slate-200 text-xs mb-1">{t('rotate_tool.numerical_sorting')}</div>
                                                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed font-medium">{t('rotate_tool.numerical_sorting_desc')}</p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="py-12 flex flex-col items-center text-center">
                                    <div className="relative mb-10">
                                        <div className="w-24 h-24 bg-indigo-100 dark:bg-indigo-900/30 rounded-3xl flex items-center justify-center border-4 border-indigo-500 animate-pulse shadow-2xl shadow-indigo-500/20">
                                            <Hash size={48} className="text-indigo-600 dark:text-indigo-400" />
                                        </div>
                                        <div className="absolute -bottom-2 -right-2 bg-white dark:bg-slate-800 p-2 rounded-xl border border-slate-200 dark:border-slate-600 shadow-xl">
                                            <Loader2 className="animate-spin text-indigo-500" size={24} />
                                        </div>
                                    </div>
                                    <h4 className="text-2xl font-black text-slate-800 dark:text-white mb-2">{t('rotate_tool.detecting_numbers', { current: rearrangeProgress.current, total: rearrangeProgress.total })}</h4>
                                    <p className="text-sm font-bold text-indigo-600 animate-pulse uppercase tracking-[0.2em]">{t('rotate_tool.smarthybrid_engine')}</p>

                                    {/* Fancy Progress Bar */}
                                    <div className="w-full max-w-md mt-10 space-y-3">
                                        <div className="flex justify-between items-end">
                                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">System Processing</span>
                                            <span className="text-sm font-black text-indigo-600">{Math.round((rearrangeProgress.current / rearrangeProgress.total) * 100)}%</span>
                                        </div>
                                        <div className="h-4 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden p-1 border border-slate-200 dark:border-slate-700 shadow-inner">
                                            <div
                                                className="h-full bg-gradient-to-r from-indigo-500 via-purple-600 to-indigo-500 bg-[length:200%_100%] animate-scan rounded-full transition-all duration-300 shadow-lg shadow-indigo-500/30"
                                                style={{ width: `${(rearrangeProgress.current / rearrangeProgress.total) * 100}%` }}
                                            />
                                        </div>
                                        <div className="flex justify-between items-center px-1">
                                            <div className="flex items-center gap-2">
                                                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></div>
                                                <span className="text-[10px] font-bold text-slate-500 uppercase">Live Detection Active</span>
                                            </div>
                                            {ocrEstimatedTime && (
                                                <span className="text-[10px] font-black text-violet-500 uppercase">Time Remaining: {ocrEstimatedTime}</span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="p-8 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row gap-4 bg-slate-50/50 dark:bg-slate-800/50 px-8 py-6">
                            {!ocrProcessing ? (
                                <>
                                    <button
                                        onClick={() => setRearrangeDialogOpen(false)}
                                        className="flex-1 px-8 py-4 rounded-2xl bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-black uppercase text-xs tracking-widest border-2 border-slate-200 dark:border-slate-700 hover:bg-slate-50 transition-all"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        onClick={handleRearrangeByPageNumbers}
                                        className="flex-[2] px-8 py-4 rounded-2xl bg-gradient-to-br from-indigo-600 to-indigo-700 text-white font-black uppercase text-xs tracking-widest shadow-xl shadow-indigo-600/20 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-3"
                                    >
                                        <Zap size={16} className="fill-current" />
                                        {t('rotate_tool.detect_and_rearrange')}
                                    </button>
                                </>
                            ) : (
                                <button
                                    onClick={handleStopOCR}
                                    className="w-full px-8 py-4 rounded-2xl bg-rose-50 text-rose-600 font-black uppercase text-xs tracking-widest border-2 border-rose-200 hover:bg-rose-100 transition-all flex items-center justify-center gap-3"
                                >
                                    <Loader2 size={16} className="animate-spin" />
                                    {t('rotate_tool.stop_processing')}
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}
            {showProtectedModal && <ProtectedDocumentModal onClose={() => setShowProtectedModal(false)} />}
            <EncryptionWarningModal
                isOpen={showEncryptedModal}
                onClose={() => setShowEncryptedModal(false)}
                fileName={encryptedFileName}
                encryptionType={encryptedFileType}
                onUnlockClick={() => {
                    setShowEncryptedModal(false);
                    setFile(null);
                }}
            />
        </div>
    );
};
