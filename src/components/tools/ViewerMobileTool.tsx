import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { FileUploader } from '../FileUploader';
import { UploadedFile, MergeStatus, ToolType } from '../../types';
import {
    ZoomIn, ZoomOut, Printer, Download, Loader2, RotateCw,
    Type, PenTool, Check, X, ShieldCheck, Layout, Save,
    ChevronLeft, ChevronRight, Eye, RefreshCw, Trash2, Plus, Minus
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import { PDFDocument, rgb, StandardFonts } from '@cantoo/pdf-lib';
import { applyFullModificationsToPdf } from '../../services/pdfService';

// Set worker
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

interface TextAnnotation {
    id: string;
    pageIndex: number;
    x: number;
    y: number;
    text: string;
    fontSize: number;
    color: string;
}

interface PendingSignature {
    id: string;
    pageIndex: number;
    pdfX: number;
    pdfY: number;
    pdfWidth: number;
    pdfHeight: number;
    dataUrl: string;
}

// Simple Signature Pad Component for Mobile
const SignaturePad = ({ onSave, onClose, t }: { onSave: (data: string) => void, onClose: () => void, t: any }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [isDrawing, setIsDrawing] = useState(false);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
    }, []);

    const startDrawing = (e: React.TouchEvent | React.MouseEvent) => {
        setIsDrawing(true);
        draw(e);
    };

    const stopDrawing = () => {
        setIsDrawing(false);
        const canvas = canvasRef.current;
        if (canvas) {
            canvas.getContext('2d')?.beginPath();
        }
    };

    const draw = (e: React.TouchEvent | React.MouseEvent) => {
        if (!isDrawing) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const rect = canvas.getBoundingClientRect();
        let clientX, clientY;

        if ('touches' in e) {
            clientX = e.touches[0].clientX;
            clientY = e.touches[0].clientY;
        } else {
            clientX = e.clientX;
            clientY = e.clientY;
        }

        const x = clientX - rect.left;
        const y = clientY - rect.top;

        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x, y);
    };

    const handleSave = () => {
        const canvas = canvasRef.current;
        if (canvas) {
            onSave(canvas.toDataURL());
        }
    };

    const clear = () => {
        const canvas = canvasRef.current;
        if (canvas) {
            const ctx = canvas.getContext('2d');
            ctx?.clearRect(0, 0, canvas.width, canvas.height);
        }
    };

    return (
        <div className="fixed inset-0 z-[100] bg-slate-900/90 backdrop-blur-sm flex flex-col items-center justify-center p-6">
            <div className="bg-white dark:bg-slate-800 w-full max-w-sm rounded-[2.5rem] overflow-hidden shadow-2xl animate-in zoom-in duration-300">
                <div className="p-6 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center">
                    <h3 className="font-black text-slate-800 dark:text-white uppercase tracking-widest text-sm">{t("Draw Signature")}</h3>
                    <button onClick={onClose} className="p-2 bg-slate-100 dark:bg-slate-700 rounded-full text-slate-400">
                        <X size={18} />
                    </button>
                </div>
                <div className="p-4 bg-slate-50 dark:bg-slate-900/50">
                    <canvas
                        ref={canvasRef}
                        width={400}
                        height={200}
                        className="w-full h-48 bg-white dark:bg-slate-900 border-2 border-indigo-100 dark:border-indigo-900/30 rounded-2xl touch-none shadow-inner"
                        onMouseDown={startDrawing}
                        onMouseUp={stopDrawing}
                        onMouseMove={draw}
                        onTouchStart={startDrawing}
                        onTouchEnd={stopDrawing}
                        onTouchMove={draw}
                    />
                </div>
                <div className="p-6 grid grid-cols-2 gap-3 bg-white dark:bg-slate-800">
                    <button onClick={clear} className="py-3 px-4 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-xl font-bold uppercase tracking-widest text-[10px] transition-all active:scale-95">
                        {t("Clear")}
                    </button>
                    <button onClick={handleSave} className="py-3 px-4 bg-indigo-600 text-white rounded-xl font-bold uppercase tracking-widest text-[10px] shadow-lg shadow-indigo-200 transition-all active:scale-95">
                        {t("Use Signature")}
                    </button>
                </div>
            </div>
        </div>
    );
};

// Sub-component for individual pages in scroll mode
const MobilePdfPage = ({
    page,
    scale,
    pageIndex,
    onPageVisible,
    isSigningMode,
    isTextMode,
    isPinching,
    draggedItem,
    handlePageClick,
    getOverlayPos,
    pendingSignatures,
    textAnnotations,
    setPendingSignatures,
    setTextAnnotations,
    setEditingTextId,
    setTextInput,
    setDraggedItem,
    t
}: any) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const pageRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const render = async () => {
            if (!canvasRef.current) return;
            const viewport = page.getViewport({ scale });
            const canvas = canvasRef.current;
            const context = canvas.getContext('2d');
            if (!context) return;
            canvas.height = viewport.height;
            canvas.width = viewport.width;
            await page.render({ canvasContext: context, viewport }).promise;
        };
        render();
    }, [page, scale]);

    useEffect(() => {
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    onPageVisible(pageIndex);
                }
            },
            { threshold: 0.3 }
        );
        if (pageRef.current) observer.observe(pageRef.current);
        return () => observer.disconnect();
    }, [pageIndex, onPageVisible]);

    const posToOverlay = (pdfX: number, pdfY: number) => {
        const viewport = page.getViewport({ scale });
        const [vx, vy] = viewport.convertToViewportPoint(pdfX, pdfY);
        return { left: vx, top: vy };
    };

    return (
        <div ref={pageRef} className="relative shadow-2xl bg-white dark:bg-slate-900 rounded-sm mb-6 last:mb-0">
            <canvas
                ref={canvasRef}
                onClick={(e) => handlePageClick(e, pageIndex, canvasRef.current)}
                className={`block border-2 ${isSigningMode || isTextMode ? 'border-dashed border-indigo-500 cursor-crosshair' : 'border-transparent'}`}
            />

            {/* Overlays for this specific page */}
            {pendingSignatures.filter((s: any) => s.pageIndex === pageIndex).map((sig: any) => {
                const pos = posToOverlay(sig.pdfX, sig.pdfY);
                return (
                    <div
                        key={sig.id}
                        className={`absolute pointer-events-auto group cursor-move ${draggedItem?.id === sig.id ? 'z-50' : ''}`}
                        style={{
                            left: pos.left,
                            top: pos.top,
                            width: sig.pdfWidth * scale,
                            height: sig.pdfHeight * scale,
                            transform: 'translateY(-100%)'
                        }}
                        onTouchStart={(e) => {
                            if (e.touches.length !== 1) return;
                            setDraggedItem({
                                id: sig.id,
                                type: 'sig',
                                startPdfX: sig.pdfX,
                                startPdfY: sig.pdfY,
                                startTouchX: e.touches[0].clientX,
                                startTouchY: e.touches[0].clientY,
                                pageIndex: pageIndex
                            });
                        }}
                    >
                        <div className={`relative w-full h-full p-2 border-2 rounded-2xl group transition-all ${draggedItem?.id === sig.id ? 'border-indigo-500 bg-indigo-50/20 scale-105' : 'border-transparent hover:border-indigo-300 hover:bg-indigo-50/10'}`}>
                            <img src={sig.dataUrl} className="w-full h-full object-contain" />
                            <button
                                onClick={() => setPendingSignatures((prev: any) => prev.filter((s: any) => s.id !== sig.id))}
                                className="absolute -top-3 -right-3 p-2 bg-rose-500 text-white rounded-full shadow-lg opacity-0 group-hover:opacity-100 scale-0 group-hover:scale-100 transition-all pointer-events-auto z-10"
                            >
                                <X size={12} />
                            </button>
                        </div>
                    </div>
                );
            })}

            {textAnnotations.filter((t: any) => t.pageIndex === pageIndex).map((text: any) => {
                const pos = posToOverlay(text.x, text.y);
                return (
                    <div
                        key={text.id}
                        className={`absolute pointer-events-auto cursor-move p-2 rounded-xl group select-none whitespace-nowrap bg-white/70 backdrop-blur-md shadow-lg border-2 transition-all ${draggedItem?.id === text.id ? 'border-purple-500 scale-105 z-50' : 'border-transparent hover:border-purple-300'}`}
                        style={{
                            left: pos.left,
                            top: pos.top,
                            fontSize: `${text.fontSize * scale}px`,
                            color: text.color,
                            fontWeight: '800',
                            lineHeight: '1'
                        }}
                        onTouchStart={(e) => {
                            if (e.touches.length !== 1) return;
                            setDraggedItem({
                                id: text.id,
                                type: 'text',
                                startPdfX: text.x,
                                startPdfY: text.y,
                                startTouchX: e.touches[0].clientX,
                                startTouchY: e.touches[0].clientY,
                                pageIndex: pageIndex
                            });
                        }}
                        onClick={() => {
                            if (!draggedItem) {
                                setEditingTextId(text.id);
                                setTextInput(text.text);
                            }
                        }}
                    >
                        {text.text}
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                setTextAnnotations((prev: any) => prev.filter((ta: any) => ta.id !== text.id));
                            }}
                            className="absolute -top-3 -right-3 p-2 bg-rose-500 text-white rounded-full shadow-lg opacity-0 group-hover:opacity-100 scale-0 group-hover:scale-100 transition-all pointer-events-auto z-10"
                        >
                            <X size={10} />
                        </button>
                    </div>
                );
            })}
        </div>
    );
};

export const ViewerMobileTool = ({ initialFile = null, onSelectTool }: { initialFile?: UploadedFile | null, onSelectTool?: (tool: ToolType) => void }) => {
    const { t } = useTranslation();
    const [file, setFile] = useState<UploadedFile | null>(initialFile);
    const [pdf, setPdf] = useState<any>(null);
    const [pages, setPages] = useState<any[]>([]);
    const [currentPage, setCurrentPage] = useState(0);
    const [scale, setScale] = useState(0.8);
    const [status, setStatus] = useState<MergeStatus>(MergeStatus.IDLE);
    const [loading, setLoading] = useState(false);

    const [signatureData, setSignatureData] = useState<string | null>(null);
    const [showSignaturePad, setShowSignaturePad] = useState(false);
    const [isSigningMode, setIsSigningMode] = useState(false);
    const [pendingSignatures, setPendingSignatures] = useState<PendingSignature[]>([]);

    const [isTextMode, setIsTextMode] = useState(false);
    const [textAnnotations, setTextAnnotations] = useState<TextAnnotation[]>([]);
    const [editingTextId, setEditingTextId] = useState<string | null>(null);
    const [textInput, setTextInput] = useState('');

    const canvasRef = useRef<HTMLCanvasElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const [draggedItem, setDraggedItem] = useState<{ id: string, type: 'sig' | 'text', startPdfX: number, startPdfY: number, startTouchX: number, startTouchY: number } | null>(null);

    const [showPresets, setShowPresets] = useState(false);
    const [isScrollMode, setIsScrollMode] = useState(false);
    const [showJumpInput, setShowJumpInput] = useState(false);
    const [jumpPageValue, setJumpPageValue] = useState('');

    // Load PDF
    useEffect(() => {
        if (file) {
            loadPdf();
        }
    }, [file]);

    const loadPdf = async () => {
        if (!file) return;
        setLoading(true);
        try {
            const buffer = await file.file.arrayBuffer();
            const loadingTask = pdfjsLib.getDocument({ data: buffer });
            const pdfDoc = await loadingTask.promise;
            setPdf(pdfDoc);

            const loadedPages = [];
            for (let i = 1; i <= pdfDoc.numPages; i++) {
                loadedPages.push(await pdfDoc.getPage(i));
            }
            setPages(loadedPages);
            setCurrentPage(0);
        } catch (err) {
            console.error("Failed to load PDF", err);
        } finally {
            setLoading(false);
        }
    };

    // Render current page
    useEffect(() => {
        renderPage();
    }, [pdf, pages, currentPage, scale]);

    const renderPage = async () => {
        if (!pdf || !pages[currentPage] || !canvasRef.current) return;

        const page = pages[currentPage];
        const viewport = page.getViewport({ scale });
        const canvas = canvasRef.current;
        const context = canvas.getContext('2d');

        if (!context) return;

        canvas.height = viewport.height;
        canvas.width = viewport.width;

        await page.render({
            canvasContext: context,
            viewport: viewport
        }).promise;
    };

    const getOverlayPos = (pdfX: number, pdfY: number) => {
        if (!pages[currentPage]) return { left: 0, top: 0 };
        const viewport = pages[currentPage].getViewport({ scale });
        const [vx, vy] = viewport.convertToViewportPoint(pdfX, pdfY);
        return { left: vx, top: vy };
    };

    const handlePageClick = (e: React.MouseEvent, pageIndex: number, canvas: HTMLCanvasElement | null) => {
        if (!canvas || !pages[pageIndex] || (!isSigningMode && !isTextMode) || isPinching || draggedItem) return;

        const rect = canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        const viewport = pages[pageIndex].getViewport({ scale });
        const [pdfX, pdfY] = viewport.convertToPdfPoint(x, y);

        if (isSigningMode && signatureData) {
            const newSig: PendingSignature = {
                id: Math.random().toString(36).substr(2, 9),
                pageIndex: pageIndex,
                pdfX: pdfX - 50, // Roughly center the signature (100px width / 2)
                pdfY: pdfY - 12.5, // Center vertically (25px height / 2)
                pdfWidth: 100,
                pdfHeight: 25,
                dataUrl: signatureData
            };
            setPendingSignatures([...pendingSignatures, newSig]);
            setIsSigningMode(false);
        } else if (isTextMode) {
            const newText: TextAnnotation = {
                id: Math.random().toString(36).substr(2, 9),
                pageIndex: pageIndex,
                x: pdfX,
                y: pdfY,
                text: t("New Text"),
                fontSize: 14,
                color: '#000000'
            };
            setTextAnnotations([...textAnnotations, newText]);
            setEditingTextId(newText.id);
            setTextInput(newText.text);
            setIsTextMode(false);
        }
    };

    const saveChanges = async () => {
        if (!file) return;
        setStatus(MergeStatus.PROCESSING);
        try {
            const buffer = await file.file.arrayBuffer();
            const modifiedBytes = await applyFullModificationsToPdf(
                buffer,
                textAnnotations,
                pendingSignatures.map(s => ({
                    pngImageBase64: s.dataUrl,
                    pageIndex: s.pageIndex,
                    x: s.pdfX,
                    y: s.pdfY,
                    width: s.pdfWidth,
                    height: s.pdfHeight
                }))
            );

            const blob = new Blob([new Uint8Array(modifiedBytes)], { type: 'application/pdf' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `signed_${file.name}`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            setStatus(MergeStatus.SUCCESS);
            setTimeout(() => setStatus(MergeStatus.IDLE), 3000);
        } catch (err) {
            console.error(err);
            setStatus(MergeStatus.ERROR);
        }
    };

    const handlePrint = async () => {
        if (!file) return;
        setLoading(true);
        try {
            const buffer = await file.file.arrayBuffer();
            const modifiedBytes = await applyFullModificationsToPdf(
                buffer,
                textAnnotations,
                pendingSignatures.map(s => ({
                    pngImageBase64: s.dataUrl,
                    pageIndex: s.pageIndex,
                    x: s.pdfX,
                    y: s.pdfY,
                    width: s.pdfWidth,
                    height: s.pdfHeight
                }))
            );

            const blob = new Blob([new Uint8Array(modifiedBytes)], { type: 'application/pdf' });
            const url = URL.createObjectURL(blob);
            const printWindow = window.open(url, '_blank');
            if (printWindow) {
                printWindow.onload = () => {
                    printWindow.print();
                };
            } else {
                window.location.href = url;
            }
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
            // Ensure the PDF re-renders after printing dialog closes
            setTimeout(() => {
                renderPage();
            }, 500);
        }
    };

    const reset = () => {
        setFile(null);
        setPdf(null);
        setPages([]);
        setPendingSignatures([]);
        setTextAnnotations([]);
        setStatus(MergeStatus.IDLE);
        setScale(0.8);
    };

    // Pinch to Zoom & Pan States
    const [isPinching, setIsPinching] = useState(false);
    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        let initialDist = 0;
        let initialScale = scale;
        let isGesturing = false;

        const handleTouchStart = (e: TouchEvent) => {
            if (e.touches.length === 2) {
                e.preventDefault();
                const t1 = e.touches[0];
                const t2 = e.touches[1];
                initialDist = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
                initialScale = scale;
                isGesturing = true;
                setIsPinching(true);
            }
        };

        const handleTouchMove = (e: TouchEvent) => {
            if (draggedItem && e.touches.length === 1) {
                e.preventDefault();
                const touch = e.touches[0];
                const dx = touch.clientX - draggedItem.startTouchX;
                const dy = touch.clientY - draggedItem.startTouchY;

                // viewport.convertToPdfPoint converts pixels relative to canvas top-left to PDF points
                // dx/dy are screen pixels. At scale 'scale', 1 PDF point = scale screen pixels (approx)
                // Actually it depends on the resolution. viewport.scale is the factor.
                const dragIdx = (draggedItem as any).pageIndex ?? currentPage;
                const page = pages[dragIdx];
                if (!page) return;
                const viewport = page.getViewport({ scale });

                // Convert screen delta to PDF points delta
                // viewport.width / pages[currentPage].view[2] should be approx 'scale'
                const pdfDx = dx / scale;
                const pdfDy = -dy / scale; // PDF Y is bottom-up

                if (draggedItem.type === 'sig') {
                    setPendingSignatures(prev => prev.map(s => s.id === draggedItem.id ? {
                        ...s,
                        pdfX: draggedItem.startPdfX + pdfDx,
                        pdfY: draggedItem.startPdfY + pdfDy
                    } : s));
                } else {
                    setTextAnnotations(prev => prev.map(t => t.id === draggedItem.id ? {
                        ...t,
                        x: draggedItem.startPdfX + pdfDx,
                        y: draggedItem.startPdfY + pdfDy
                    } : t));
                }
            } else if (isGesturing && e.touches.length === 2) {
                e.preventDefault();
                const t1 = e.touches[0];
                const t2 = e.touches[1];
                const currentDist = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);

                if (initialDist > 0) {
                    const factor = currentDist / initialDist;
                    const newScale = Math.min(3, Math.max(0.3, initialScale * factor));
                    setScale(newScale);
                }
            }
        };

        const handleTouchEnd = () => {
            isGesturing = false;
            setIsPinching(false);
            setDraggedItem(null);
        };

        container.addEventListener('touchstart', handleTouchStart, { passive: false });
        container.addEventListener('touchmove', handleTouchMove, { passive: false });
        container.addEventListener('touchend', handleTouchEnd);
        container.addEventListener('touchcancel', handleTouchEnd);

        return () => {
            container.removeEventListener('touchstart', handleTouchStart);
            container.removeEventListener('touchmove', handleTouchMove);
            container.removeEventListener('touchend', handleTouchEnd);
            container.removeEventListener('touchcancel', handleTouchEnd);
        };
    }, [scale]);

    if (!file) {
        return (
            <div className="flex-1 flex flex-col p-4 pt-10 overflow-y-auto bg-slate-50 dark:bg-slate-900 custom-scrollbar">
                <div className="w-full space-y-6">
                    <div className="flex flex-col items-center text-center space-y-3">
                        <div className="w-16 h-16 bg-blue-600 dark:bg-blue-500 rounded-2xl flex items-center justify-center shadow-lg shadow-blue-200 dark:shadow-none mb-2">
                            <Eye size={32} className="text-white" />
                        </div>
                        <h1 className="text-2xl font-black text-slate-900 dark:text-white">{t("Viewer & Signer (Mobile)")}</h1>
                        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-xs">{t("View, sign and annotate your PDFs with ease on mobile.")}</p>
                    </div>

                    <div className="bg-white dark:bg-slate-800 rounded-[2rem] shadow-xl border border-slate-100 dark:border-slate-700 p-6">
                        <FileUploader
                            onFilesSelected={(files) => setFile(files[0])}
                            title={t("Tap to upload")}
                            subtitle={t("Select PDF to view or sign")}
                            allowMultiple={false}
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 text-center">
                            <div className="w-8 h-8 bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 rounded-lg flex items-center justify-center mx-auto mb-2"><PenTool size={18} /></div>
                            <h4 className="text-xs font-bold text-slate-700 dark:text-slate-200">{t("Sign")}</h4>
                        </div>
                        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 text-center">
                            <div className="w-8 h-8 bg-emerald-50 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 rounded-lg flex items-center justify-center mx-auto mb-2"><Printer size={18} /></div>
                            <h4 className="text-xs font-bold text-slate-700 dark:text-slate-200">{t("Print")}</h4>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="flex-1 flex flex-col bg-slate-100 dark:bg-slate-950 overflow-hidden relative">
            {/* Toolbar */}
            <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-b border-slate-200 dark:border-slate-800 p-3 flex items-center justify-between shadow-sm z-20">
                <div className="flex items-center gap-3 min-w-0">
                    <button onClick={reset} className="p-2.5 bg-slate-50 dark:bg-slate-800 text-slate-500 rounded-2xl active:scale-90 transition-all flex-shrink-0">
                        <ChevronLeft size={20} />
                    </button>
                    <div className="min-w-0 flex flex-col">
                        <div className="flex items-center gap-2">
                            <h2 className="text-[11px] font-black text-slate-800 dark:text-white truncate uppercase tracking-tight">{file.name}</h2>
                            <button
                                onClick={reset}
                                className="p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-lg transition-colors"
                                title={t("Close File")}
                            >
                                <X size={14} />
                            </button>
                        </div>
                        <div className="flex items-center gap-2">
                            {showJumpInput ? (
                                <form
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        const p = parseInt(jumpPageValue);
                                        if (!isNaN(p) && p >= 1 && p <= (pdf?.numPages || 0)) {
                                            setCurrentPage(p - 1);
                                            setShowJumpInput(false);
                                        }
                                    }}
                                    className="flex items-center"
                                >
                                    <input
                                        autoFocus
                                        type="number"
                                        value={jumpPageValue}
                                        onChange={(e) => setJumpPageValue(e.target.value)}
                                        onBlur={() => setShowJumpInput(false)}
                                        className="w-10 h-6 bg-white dark:bg-slate-800 border border-indigo-500 rounded text-[10px] text-center font-bold focus:outline-none"
                                    />
                                </form>
                            ) : (
                                <button
                                    onClick={() => {
                                        setJumpPageValue((currentPage + 1).toString());
                                        setShowJumpInput(true);
                                    }}
                                    className="text-[9px] bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full text-slate-500 font-bold tabular-nums hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                                >
                                    {currentPage + 1} / {pdf?.numPages || 0}
                                </button>
                            )}
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-1.5">
                    <div className="flex bg-slate-50 dark:bg-slate-800 p-1 rounded-2xl items-center border border-slate-100 dark:border-slate-700">
                        <button
                            onClick={() => setScale(prev => Math.max(0.4, prev - 0.1))}
                            className="p-1.5 text-slate-400 hover:text-indigo-600 active:scale-90 transition-all"
                        >
                            <ZoomOut size={16} />
                        </button>
                        <span className="text-[9px] font-black w-8 text-center text-indigo-500 tabular-nums">{Math.round(scale * 100)}%</span>
                        <button
                            onClick={() => setScale(prev => Math.min(2.5, prev + 0.1))}
                            className="p-1.5 text-slate-400 hover:text-indigo-600 active:scale-90 transition-all"
                        >
                            <ZoomIn size={16} />
                        </button>
                    </div>

                    <button onClick={handlePrint} className="p-2.5 bg-slate-50 dark:bg-slate-800 text-slate-500 rounded-2xl active:scale-90 transition-all">
                        <Printer size={18} />
                    </button>

                    {onSelectTool && (
                        <button
                            onClick={() => onSelectTool(ToolType.VIEW)}
                            className="p-2.5 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 rounded-2xl active:scale-90 transition-all"
                        >
                            <Layout size={18} />
                        </button>
                    )}
                </div>
            </div>

            {/* Viewer Area */}
            <div
                ref={containerRef}
                className="flex-1 overflow-auto bg-slate-200 dark:bg-slate-950 p-6 flex flex-col items-center custom-scrollbar scroll-smooth"
                style={{ WebkitOverflowScrolling: 'touch' }}
            >
                {loading ? (
                    <div className="flex flex-col items-center justify-center h-full space-y-4">
                        <Loader2 size={40} className="animate-spin text-blue-500" />
                        <p className="text-slate-500 font-bold text-xs uppercase tracking-widest">{t("Loading PDF...")}</p>
                    </div>
                ) : (
                    <div className="flex flex-col items-center w-full">
                        {isScrollMode ? (
                            pages.map((page, index) => (
                                <MobilePdfPage
                                    key={index}
                                    page={page}
                                    scale={scale}
                                    pageIndex={index}
                                    onPageVisible={setCurrentPage}
                                    isSigningMode={isSigningMode}
                                    isTextMode={isTextMode}
                                    isPinching={isPinching}
                                    draggedItem={draggedItem}
                                    handlePageClick={handlePageClick}
                                    pendingSignatures={pendingSignatures}
                                    textAnnotations={textAnnotations}
                                    setPendingSignatures={setPendingSignatures}
                                    setTextAnnotations={setTextAnnotations}
                                    setEditingTextId={setEditingTextId}
                                    setTextInput={setTextInput}
                                    setDraggedItem={setDraggedItem}
                                    t={t}
                                />
                            ))
                        ) : (
                            <div className="relative shadow-2xl bg-white dark:bg-slate-900 rounded-sm">
                                <canvas
                                    ref={canvasRef}
                                    onClick={(e) => handlePageClick(e, currentPage, canvasRef.current)}
                                    className={`block border-2 ${isSigningMode || isTextMode ? 'border-dashed border-indigo-500 cursor-crosshair' : 'border-transparent'}`}
                                />

                                {/* Overlays for current page */}
                                {pendingSignatures.filter(s => s.pageIndex === currentPage).map(sig => {
                                    const pos = getOverlayPos(sig.pdfX, sig.pdfY);
                                    return (
                                        <div
                                            key={sig.id}
                                            className={`absolute pointer-events-auto group cursor-move ${draggedItem?.id === sig.id ? 'z-50' : ''}`}
                                            style={{
                                                left: pos.left,
                                                top: pos.top,
                                                width: sig.pdfWidth * scale,
                                                height: sig.pdfHeight * scale,
                                                transform: 'translateY(-100%)'
                                            }}
                                            onTouchStart={(e) => {
                                                if (e.touches.length !== 1) return;
                                                setDraggedItem({
                                                    id: sig.id,
                                                    type: 'sig',
                                                    startPdfX: sig.pdfX,
                                                    startPdfY: sig.pdfY,
                                                    startTouchX: e.touches[0].clientX,
                                                    startTouchY: e.touches[0].clientY,
                                                    pageIndex: currentPage
                                                });
                                            }}
                                        >
                                            <div className={`relative w-full h-full p-2 border-2 rounded-2xl group transition-all ${draggedItem?.id === sig.id ? 'border-indigo-500 bg-indigo-50/20 scale-105' : 'border-transparent hover:border-indigo-300 hover:bg-indigo-50/10'}`}>
                                                <img src={sig.dataUrl} className="w-full h-full object-contain" />
                                                <button
                                                    onClick={() => setPendingSignatures(prev => prev.filter(s => s.id !== sig.id))}
                                                    className="absolute -top-3 -right-3 p-2 bg-rose-500 text-white rounded-full shadow-lg opacity-0 group-hover:opacity-100 scale-0 group-hover:scale-100 transition-all pointer-events-auto z-10"
                                                >
                                                    <X size={12} />
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}

                                {textAnnotations.filter(t => t.pageIndex === currentPage).map(text => {
                                    const pos = getOverlayPos(text.x, text.y);
                                    return (
                                        <div
                                            key={text.id}
                                            className={`absolute pointer-events-auto cursor-move p-2 rounded-xl group select-none whitespace-nowrap bg-white/70 backdrop-blur-md shadow-lg border-2 transition-all ${draggedItem?.id === text.id ? 'border-purple-500 scale-105 z-50' : 'border-transparent hover:border-purple-300'}`}
                                            style={{
                                                left: pos.left,
                                                top: pos.top,
                                                fontSize: `${text.fontSize * scale}px`,
                                                color: text.color,
                                                fontWeight: '800',
                                                lineHeight: '1'
                                            }}
                                            onTouchStart={(e) => {
                                                if (e.touches.length !== 1) return;
                                                setDraggedItem({
                                                    id: text.id,
                                                    type: 'text',
                                                    startPdfX: text.x,
                                                    startPdfY: text.y,
                                                    startTouchX: e.touches[0].clientX,
                                                    startTouchY: e.touches[0].clientY,
                                                    pageIndex: currentPage
                                                });
                                            }}
                                            onClick={() => {
                                                if (!draggedItem) {
                                                    setEditingTextId(text.id);
                                                    setTextInput(text.text);
                                                }
                                            }}
                                        >
                                            {text.text}
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setTextAnnotations(prev => prev.filter(ta => ta.id !== text.id));
                                                }}
                                                className="absolute -top-3 -right-3 p-2 bg-rose-500 text-white rounded-full shadow-lg opacity-0 group-hover:opacity-100 scale-0 group-hover:scale-100 transition-all pointer-events-auto z-10"
                                            >
                                                <X size={10} />
                                            </button>
                                        </div>
                                    );
                                })}

                                {isSigningMode && !signatureData && (
                                    <div className="absolute inset-0 flex items-center justify-center p-6 text-center">
                                        <div className="bg-white/90 backdrop-blur p-6 rounded-3xl shadow-xl border border-indigo-100">
                                            <PenTool size={32} className="text-indigo-600 mx-auto mb-3" />
                                            <p className="text-sm font-black text-slate-800">{t("Create your signature first")}</p>
                                            <button onClick={() => setShowSignaturePad(true)} className="mt-4 px-6 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold uppercase tracking-widest">{t("Draw Now")}</button>
                                        </div>
                                    </div>
                                )}

                                {(isSigningMode && signatureData) && (
                                    <div className="absolute top-4 left-1/2 -translate-x-1/2 px-4 py-2 bg-indigo-600 text-white rounded-full text-[10px] font-black uppercase tracking-widest shadow-xl animate-bounce">
                                        {t("Tap anywhere to place signature")}
                                    </div>
                                )}

                                {isTextMode && (
                                    <div className="absolute top-4 left-1/2 -translate-x-1/2 px-4 py-2 bg-purple-600 text-white rounded-full text-[10px] font-black uppercase tracking-widest shadow-xl animate-bounce">
                                        {t("Tap anywhere to place text")}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                )}

                {/* Floating Vertical Zoom Controls */}
                {!loading && pdf && (
                    <div className="absolute right-4 top-1/2 -translate-y-1/2 flex flex-col gap-2 z-[30]">
                        <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border border-slate-200 dark:border-slate-800 p-1.5 rounded-2xl shadow-2xl flex flex-col gap-1">
                            <button
                                onClick={() => setScale(prev => Math.min(3, prev + 0.2))}
                                className="p-3 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-xl active:scale-90 transition-all"
                            >
                                <Plus size={20} />
                            </button>
                            <div className="h-20 w-11 relative flex items-center justify-center">
                                <input
                                    type="range"
                                    min="0.3"
                                    max="3"
                                    step="0.1"
                                    value={scale}
                                    onChange={(e) => setScale(parseFloat(e.target.value))}
                                    className="w-16 h-1 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-600 -rotate-90"
                                />
                            </div>
                            <button
                                onClick={() => setScale(prev => Math.max(0.3, prev - 0.2))}
                                className="p-3 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-xl active:scale-90 transition-all"
                            >
                                <Minus size={20} />
                            </button>
                        </div>

                        {/* Presets Button */}
                        <div className="relative">
                            <button
                                onClick={() => setShowPresets(!showPresets)}
                                className={`p-3 rounded-2xl shadow-xl active:scale-90 transition-all ${showPresets ? 'bg-indigo-700 text-white' : 'bg-indigo-600 text-white'}`}
                            >
                                <Layout size={20} />
                            </button>
                            {showPresets && (
                                <div className="absolute right-full mr-3 top-0 flex flex-col gap-1 transition-all transform origin-right animate-in fade-in slide-in-from-right-2 duration-200">
                                    {[0.5, 1.0, 1.5, 2.0].map(p => (
                                        <button
                                            key={p}
                                            onClick={() => {
                                                setScale(p);
                                                setShowPresets(false);
                                            }}
                                            className="px-4 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg text-[10px] font-black whitespace-nowrap active:scale-95 transition-all text-slate-600 dark:text-slate-300"
                                        >
                                            {Math.round(p * 100)}%
                                        </button>
                                    ))}
                                    <button
                                        onClick={() => {
                                            if (containerRef.current && pages[currentPage]) {
                                                const containerWidth = containerRef.current.clientWidth - 48; // padding
                                                const pageWidth = pages[currentPage].getViewport({ scale: 1 }).width;
                                                setScale(containerWidth / pageWidth);
                                                setShowPresets(false);
                                            }
                                        }}
                                        className="px-4 py-2 bg-indigo-50 dark:bg-indigo-900 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-800 rounded-xl shadow-lg text-[10px] font-black whitespace-nowrap active:scale-95 transition-all"
                                    >
                                        FIT WIDTH
                                    </button>
                                </div>
                            )}
                        </div>

                        {/* Scroll Mode Toggle */}
                        <button
                            onClick={() => setIsScrollMode(!isScrollMode)}
                            className={`p-3 rounded-2xl shadow-xl active:scale-90 transition-all ${isScrollMode ? 'bg-purple-600 text-white' : 'bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400'}`}
                            title={isScrollMode ? t("Single Page View") : t("Continuous Scroll")}
                        >
                            <RotateCw size={20} className={isScrollMode ? "" : "opacity-50"} />
                        </button>
                    </div>
                )}
            </div>

            {/* Bottom Controls */}
            <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-t border-slate-200 dark:border-slate-800 p-4 pb-10 flex flex-col gap-4 shadow-[0_-10px_40px_rgba(0,0,0,0.05)] z-20">
                <div className="flex items-center justify-between gap-4">
                    <button
                        disabled={currentPage <= 0}
                        onClick={() => setCurrentPage(prev => prev - 1)}
                        className="p-4 bg-slate-50 dark:bg-slate-800 text-slate-500 disabled:opacity-30 rounded-[1.5rem] active:scale-90 transition-all border border-slate-100 dark:border-slate-700"
                    >
                        <ChevronLeft size={24} />
                    </button>

                    <div className="flex-1 flex gap-3">
                        <button
                            onClick={() => {
                                if (!signatureData) setShowSignaturePad(true);
                                else setIsSigningMode(!isSigningMode);
                                setIsTextMode(false);
                            }}
                            className={`flex-1 py-4 rounded-[1.5rem] flex flex-col items-center gap-1.5 transition-all border-2 ${isSigningMode ? 'bg-indigo-600 border-indigo-600 text-white shadow-lg shadow-indigo-200' : 'bg-slate-50 dark:bg-slate-800 border-transparent text-slate-500 dark:text-slate-400'}`}
                        >
                            <PenTool size={20} />
                            <span className="text-[8px] font-black uppercase tracking-[0.2em]">{t("Sign")}</span>
                        </button>
                        <button
                            onClick={() => {
                                setIsTextMode(!isTextMode);
                                setIsSigningMode(false);
                            }}
                            className={`flex-1 py-4 rounded-[1.5rem] flex flex-col items-center gap-1.5 transition-all border-2 ${isTextMode ? 'bg-purple-600 border-purple-600 text-white shadow-lg shadow-purple-200' : 'bg-slate-50 dark:bg-slate-800 border-transparent text-slate-500 dark:text-slate-400'}`}
                        >
                            <Type size={20} />
                            <span className="text-[8px] font-black uppercase tracking-[0.2em]">{t("Text")}</span>
                        </button>
                    </div>

                    <button
                        disabled={currentPage >= (pdf?.numPages - 1)}
                        onClick={() => setCurrentPage(prev => prev + 1)}
                        className="p-4 bg-slate-50 dark:bg-slate-800 text-slate-500 disabled:opacity-30 rounded-[1.5rem] active:scale-90 transition-all border border-slate-100 dark:border-slate-700"
                    >
                        <ChevronRight size={24} />
                    </button>
                </div>

                <div className="flex gap-3">
                    <button
                        onClick={saveChanges}
                        disabled={status === MergeStatus.PROCESSING || (pendingSignatures.length === 0 && textAnnotations.length === 0)}
                        className={`flex-1 py-4 rounded-2xl font-black uppercase tracking-[0.2em] text-[10px] shadow-xl transition-all active:scale-95 flex items-center justify-center gap-3 disabled:opacity-50 ${status === MergeStatus.SUCCESS ? 'bg-emerald-500 text-white' : 'bg-slate-900 dark:bg-indigo-600 text-white shadow-indigo-200/50'}`}
                    >
                        {status === MergeStatus.PROCESSING ? <Loader2 size={16} className="animate-spin" /> : status === MergeStatus.SUCCESS ? <Check size={16} /> : <Save size={16} />}
                        {status === MergeStatus.SUCCESS ? t("Saved!") : t("Save & Download")}
                    </button>
                    {(pendingSignatures.length > 0 || textAnnotations.length > 0) && (
                        <button
                            onClick={() => { setPendingSignatures([]); setTextAnnotations([]); }}
                            className="p-4 bg-rose-50 dark:bg-rose-900/20 text-rose-500 rounded-2xl border border-rose-100 dark:border-rose-900/30 active:scale-90 transition-all"
                            title={t("Clear All Changes")}
                        >
                            <RefreshCw size={20} />
                        </button>
                    )}
                </div>
            </div>

            {/* Modals */}
            {showSignaturePad && (
                <SignaturePad
                    t={t}
                    onSave={(data) => {
                        setSignatureData(data);
                        setShowSignaturePad(false);
                        setIsSigningMode(true);
                    }}
                    onClose={() => setShowSignaturePad(false)}
                />
            )}

            {editingTextId && (
                <div className="fixed inset-0 z-[100] bg-slate-900/80 backdrop-blur-sm flex items-end p-4">
                    <div className="bg-white dark:bg-slate-800 w-full rounded-t-[2rem] p-6 space-y-4 animate-in slide-in-from-bottom duration-300">
                        <div className="flex justify-between items-center">
                            <h3 className="text-xs font-black uppercase tracking-widest text-slate-400">{t("Edit Annotation")}</h3>
                            <button onClick={() => setEditingTextId(null)} className="p-2 bg-slate-100 dark:bg-slate-700 rounded-full text-slate-400">
                                <X size={18} />
                            </button>
                        </div>
                        <textarea
                            autoFocus
                            value={textInput}
                            onChange={(e) => {
                                setTextInput(e.target.value);
                                setTextAnnotations(prev => prev.map(ta => ta.id === editingTextId ? { ...ta, text: e.target.value } : ta));
                            }}
                            className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 font-bold outline-none focus:ring-2 focus:ring-purple-500"
                            rows={3}
                        />
                        <div className="flex gap-2">
                            {['#000000', '#2563eb', '#dc2626', '#16a34a', '#7c3aed'].map(color => (
                                <button
                                    key={color}
                                    onClick={() => setTextAnnotations(prev => prev.map(ta => ta.id === editingTextId ? { ...ta, color } : ta))}
                                    className={`w-10 h-10 rounded-full border-2 transition-all ${textAnnotations.find(ta => ta.id === editingTextId)?.color === color ? 'border-purple-600 scale-110 shadow-lg' : 'border-transparent opacity-60'}`}
                                    style={{ backgroundColor: color }}
                                />
                            ))}
                        </div>
                        <button
                            onClick={() => setEditingTextId(null)}
                            className="w-full py-4 bg-purple-600 text-white rounded-2xl font-black uppercase tracking-widest text-sm shadow-lg shadow-purple-200"
                        >
                            {t("Done")}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};
