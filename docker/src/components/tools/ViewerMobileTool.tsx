import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { FileUploader } from '../FileUploader';
import { UploadedFile, MergeStatus, ToolType } from '../../types';
import {
    ZoomIn, ZoomOut, Printer, Download, Loader2, RotateCw,
    Type, PenTool, Check, X, ShieldCheck, Layout, Save,
    ChevronLeft, ChevronRight, Eye, RefreshCw, Trash2, Plus, Minus,
    Maximize, Minimize, MousePointer2, Settings, Share2, MoreHorizontal,
    ExternalLink
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import { PDFDocument, rgb, StandardFonts } from '@cantoo/pdf-lib';
import { applyFullModificationsToPdf, setPdfMetadata, getDefaultPdfProducer } from '../../services/pdfService';
import { ShareButtons } from '../ShareButtons';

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
        <div className="fixed inset-0 z-[100] bg-slate-900/90 backdrop-blur-sm flex flex-col items-center justify-start p-6 pt-16">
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
    rotation,
    t
}: any) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const pageRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const render = async () => {
            if (!canvasRef.current) return;
            const viewport = page.getViewport({ scale, rotation: (rotation || 0) });
            const canvas = canvasRef.current;
            const context = canvas.getContext('2d');
            if (!context) return;
            canvas.height = viewport.height;
            canvas.width = viewport.width;
            await page.render({ canvasContext: context, viewport }).promise;
        };
        render();
    }, [page, scale, rotation]);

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
        const viewport = page.getViewport({ scale, rotation: (rotation || 0) });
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
                        <div className={`relative w-full h-full p-2 border-2 rounded-2xl group transition-all ${draggedItem?.id === sig.id ? 'border-indigo-500 bg-indigo-50/20 scale-105' : 'border-transparent'}`}>
                            <img src={sig.dataUrl} className="w-full h-full object-contain" />
                            <button
                                onClick={() => setPendingSignatures((prev: any) => prev.filter((s: any) => s.id !== sig.id))}
                                className="absolute -top-3 -right-3 p-2 bg-rose-500 text-white rounded-full shadow-lg z-10"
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
                        className={`absolute pointer-events-auto cursor-move p-2 rounded-xl group select-none whitespace-nowrap bg-white/70 backdrop-blur-md shadow-lg border-2 transition-all ${draggedItem?.id === text.id ? 'border-purple-500 scale-105 z-50' : 'border-transparent'}`}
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
                            setEditingTextId(text.id);
                            setTextInput(text.text);
                        }}
                    >
                        {text.text}
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                setTextAnnotations((prev: any) => prev.filter((ta: any) => ta.id !== text.id));
                            }}
                            className="absolute -top-3 -right-3 p-2 bg-rose-500 text-white rounded-full shadow-lg z-10"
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
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [showToolMenu, setShowToolMenu] = useState(false);
    const [rotation, setRotation] = useState(0);

    // Refs for touch handling to avoid stale closures
    const scaleRef = useRef(scale);
    const rotationRef = useRef(rotation);
    const draggedItemRef = useRef<{ id: string, type: 'sig' | 'text', startPdfX: number, startPdfY: number, startTouchX: number, startTouchY: number, pageIndex: number } | null>(null);
    const isPinchingRef = useRef(false);
    const renderTaskRef = useRef<any>(null);
    const zoomWrapperRef = useRef<HTMLDivElement>(null);

    useEffect(() => { scaleRef.current = scale; }, [scale]);
    useEffect(() => { rotationRef.current = rotation; }, [rotation]);
    useEffect(() => { draggedItemRef.current = draggedItem ? { ...draggedItem, pageIndex: (draggedItem as any).pageIndex ?? currentPage } : null; }, [draggedItem, currentPage]);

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
    }, [pdf, pages, currentPage, scale, rotation, isScrollMode]);

    const renderPage = async () => {
        if (!pdf || !pages[currentPage] || !canvasRef.current || isScrollMode) return;

        // Cancel previous render task
        if (renderTaskRef.current) {
            renderTaskRef.current.cancel();
        }

        const page = pages[currentPage];
        const viewport = page.getViewport({ scale, rotation });
        const canvas = canvasRef.current;
        const context = canvas.getContext('2d');

        if (!context) return;

        canvas.height = viewport.height;
        canvas.width = viewport.width;

        const renderContext = {
            canvasContext: context,
            viewport: viewport
        };

        renderTaskRef.current = page.render(renderContext);
        try {
            await renderTaskRef.current.promise;
            renderTaskRef.current = null;
        } catch (err: any) {
            if (err.name !== 'RenderingCancelledException') {
                console.error("Render error", err);
            }
        }
    };

    const getOverlayPos = (pdfX: number, pdfY: number) => {
        if (!pages[currentPage]) return { left: 0, top: 0 };
        const viewport = pages[currentPage].getViewport({ scale, rotation });
        const [vx, vy] = viewport.convertToViewportPoint(pdfX, pdfY);
        return { left: vx, top: vy };
    };

    const handlePageClick = (e: React.MouseEvent, pageIndex: number, canvas: HTMLCanvasElement | null) => {
        if (!canvas || !pages[pageIndex] || (!isSigningMode && !isTextMode) || isPinching || draggedItem) return;

        const rect = canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        const viewport = pages[pageIndex].getViewport({ scale, rotation });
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

            // Set producer metadata to PDFZaf - PDF Tools for saves from Viewer & Signer
            const tempFile = new File([new Uint8Array(modifiedBytes)], 'temp.pdf', { type: 'application/pdf' });
            const bytesWithProducer = await setPdfMetadata(tempFile, { producer: getDefaultPdfProducer(), creator: getDefaultPdfProducer() });

            const blob = new Blob([new Uint8Array(bytesWithProducer)], { type: 'application/pdf' });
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

    const handlePreview = async () => {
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
            window.open(url, '_blank');
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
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
                initialScale = scaleRef.current;
                isGesturing = true;
                setIsPinching(true);
                isPinchingRef.current = true;
            }
        };

        const handleTouchMove = (e: TouchEvent) => {
            const currentDraggedItem = draggedItemRef.current;
            const currentScale = scaleRef.current;

            if (currentDraggedItem && e.touches.length === 1) {
                e.preventDefault();
                const touch = e.touches[0];
                const dx = touch.clientX - currentDraggedItem.startTouchX;
                const dy = touch.clientY - currentDraggedItem.startTouchY;

                const dragIdx = currentDraggedItem.pageIndex;
                const page = pages[dragIdx];
                if (!page) return;

                // Screen pixels to PDF points conversion
                const pdfDx = dx / currentScale;
                const pdfDy = -dy / currentScale; // PDF Y is usually bottom-up in pdf-lib/pdf.js logic inversion

                if (currentDraggedItem.type === 'sig') {
                    setPendingSignatures(prev => prev.map(s => s.id === currentDraggedItem.id ? {
                        ...s,
                        pdfX: currentDraggedItem.startPdfX + pdfDx,
                        pdfY: currentDraggedItem.startPdfY + pdfDy
                    } : s));
                } else {
                    setTextAnnotations(prev => prev.map(t => t.id === currentDraggedItem.id ? {
                        ...t,
                        x: currentDraggedItem.startPdfX + pdfDx,
                        y: currentDraggedItem.startPdfY + pdfDy
                    } : t));
                }
            } else if (isGesturing && e.touches.length === 2) {
                e.preventDefault();
                const t1 = e.touches[0];
                const t2 = e.touches[1];
                const currentDist = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);

                if (initialDist > 0) {
                    const factor = currentDist / initialDist;
                    const visualScale = factor;
                    // Apply CSS transform for smooth visual zoom without re-rendering everything
                    if (zoomWrapperRef.current) {
                        zoomWrapperRef.current.style.transform = `scale(${visualScale})`;
                        zoomWrapperRef.current.style.transformOrigin = 'center center';
                    }
                }
            }
        };

        const handleTouchEnd = (e: TouchEvent) => {
            if (isGesturing) {
                // If we were pinching, commit the new scale
                // Since we might not have touch points anymore, we calculate from the wrapper's final state or factor
                if (zoomWrapperRef.current) {
                    const transform = zoomWrapperRef.current.style.transform;
                    const match = transform.match(/scale\(([^)]+)\)/);
                    if (match) {
                        const factor = parseFloat(match[1]);
                        const finalScale = Math.min(3, Math.max(0.3, initialScale * factor));
                        setScale(finalScale);
                        // Reset wrapper transform
                        zoomWrapperRef.current.style.transform = 'none';
                    }
                }
            }
            isGesturing = false;
            setIsPinching(false);
            isPinchingRef.current = false;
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
    }, [pdf, pages, currentPage, scale, rotation]); // Only update listeners when core document state changes

    const toggleFullscreen = () => {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen().catch(err => {
                console.error(`Error attempting to enable full-screen mode: ${err.message} (${err.name})`);
            });
        } else {
            document.exitFullscreen();
        }
    };

    useEffect(() => {
        const handleFullscreenChange = () => {
            setIsFullscreen(!!document.fullscreenElement);
        };
        document.addEventListener('fullscreenchange', handleFullscreenChange);
        return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
    }, []);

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

                    <div className="flex justify-center -mt-2">
                        <ShareButtons title={`${t("Viewer & Signer Mobile Title")} | PDFZaf - PDF Tools`} />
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
        <div className={`flex-1 flex flex-col bg-slate-100 dark:bg-slate-950 overflow-hidden relative ${isFullscreen ? 'fixed inset-0 z-[1000]' : ''}`}>
            {/* Minimal Top Bar - Fixed at top */}
            {!isFullscreen && (
                <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border-b border-slate-200 dark:border-slate-800 p-3 flex items-center justify-between shadow-sm z-30">
                    <div className="flex items-center gap-2 min-w-0">
                        <button onClick={reset} className="p-2 bg-slate-100 dark:bg-slate-800 text-slate-500 rounded-xl active:scale-90 transition-all flex-shrink-0">
                            <ChevronLeft size={18} />
                        </button>
                        <div className="min-w-0 flex flex-col">
                            <h2 className="text-[10px] font-black text-slate-800 dark:text-white truncate uppercase tracking-tight">{file.name}</h2>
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
                                            className="w-10 h-5 bg-white dark:bg-slate-800 border border-indigo-500 rounded text-[9px] text-center font-bold focus:outline-none"
                                        />
                                    </form>
                                ) : (
                                    <button
                                        onClick={() => {
                                            setJumpPageValue((currentPage + 1).toString());
                                            setShowJumpInput(true);
                                        }}
                                        className="text-[9px] text-slate-400 font-bold tabular-nums"
                                    >
                                        Page {currentPage + 1} of {pdf?.numPages || 0}
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        {onSelectTool && (
                            <button
                                onClick={() => onSelectTool(ToolType.VIEW)}
                                className="p-2 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-800 rounded-xl active:scale-90 transition-all"
                                title={t("Switch to desktop version")}
                            >
                                <Layout size={18} />
                            </button>
                        )}
                        <button
                            onClick={handlePreview}
                            className="p-2 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-800 rounded-xl active:scale-90 transition-all"
                            title={t("Preview in browser")}
                        >
                            <ExternalLink size={18} />
                        </button>
                        <button
                            onClick={toggleFullscreen}
                            className="p-2 bg-slate-100 dark:bg-slate-800 text-slate-500 rounded-xl active:scale-90 transition-all"
                        >
                            <Maximize size={18} />
                        </button>
                        <button onClick={saveChanges} disabled={status === MergeStatus.PROCESSING} className="p-2 bg-indigo-600 text-white rounded-xl active:scale-90 transition-all shadow-md shadow-indigo-200">
                            {status === MergeStatus.PROCESSING ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
                        </button>
                    </div>
                </div>
            )}

            {/* Viewer Area */}
            <div
                ref={containerRef}
                className={`flex-1 overflow-auto bg-slate-200 dark:bg-slate-950 flex flex-col items-center custom-scrollbar scroll-smooth relative ${isFullscreen ? 'p-2' : 'p-4'}`}
                style={{ WebkitOverflowScrolling: 'touch' }}
            >
                {/* Floating Navigation Controls (Page Up/Down) - Moved to left side */}
                {!loading && pdf && !isScrollMode && (
                    <div className="fixed bottom-6 left-6 flex items-center gap-2 z-30 pointer-events-none">
                        <div className="flex bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden pointer-events-auto">
                            <button
                                disabled={currentPage <= 0}
                                onClick={() => setCurrentPage(prev => prev - 1)}
                                className="p-3.5 text-slate-600 dark:text-slate-300 active:bg-slate-100 dark:active:bg-slate-800 transition-all disabled:opacity-20"
                            >
                                <ChevronLeft size={20} />
                            </button>
                            <div className="px-3 flex items-center justify-center border-x border-slate-100 dark:border-slate-800 min-w-[70px]">
                                <span className="text-[11px] font-black tabular-nums text-slate-800 dark:text-white whitespace-nowrap">
                                    {currentPage + 1} / {pdf?.numPages || 0}
                                </span>
                            </div>
                            <button
                                disabled={currentPage >= (pdf?.numPages - 1)}
                                onClick={() => setCurrentPage(prev => prev + 1)}
                                className="p-3.5 text-slate-600 dark:text-slate-300 active:bg-slate-100 dark:active:bg-slate-800 transition-all disabled:opacity-20"
                            >
                                <ChevronRight size={20} />
                            </button>
                        </div>
                    </div>
                )}
                <div ref={zoomWrapperRef} className="flex flex-col items-center w-full will-change-transform transition-none">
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
                                        rotation={rotation}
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
                                                <div className={`relative w-full h-full p-2 border-2 rounded-2xl group transition-all ${draggedItem?.id === sig.id ? 'border-indigo-500 bg-indigo-50/20 scale-105' : 'border-transparent'}`}>
                                                    <img src={sig.dataUrl} className="w-full h-full object-contain" />
                                                    <button
                                                        onClick={() => setPendingSignatures(prev => prev.filter(s => s.id !== sig.id))}
                                                        className="absolute -top-3 -right-3 p-2 bg-rose-500 text-white rounded-full shadow-lg z-10"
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
                                                className={`absolute pointer-events-auto cursor-move p-2 rounded-xl group select-none whitespace-nowrap bg-white/70 backdrop-blur-md shadow-lg border-2 transition-all ${draggedItem?.id === text.id ? 'border-purple-500 scale-105 z-50' : 'border-transparent'}`}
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
                                                    setEditingTextId(text.id);
                                                    setTextInput(text.text);
                                                }}
                                            >
                                                {text.text}
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setTextAnnotations(prev => prev.filter(ta => ta.id !== text.id));
                                                    }}
                                                    className="absolute -top-3 -right-3 p-2 bg-rose-500 text-white rounded-full shadow-lg z-10"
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
                </div>

                {/* SSL Forge-like Mobile Bottom Bar */}
                {!loading && pdf && !showToolMenu && (
                    <div
                        className="fixed bottom-0 left-0 right-0 z-[70] lg:hidden border-t border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md pb-[env(safe-area-inset-bottom,0px)] shadow-[0_-4px_20px_rgba(0,0,0,0.08)]"
                        role="navigation"
                        aria-label="Viewer quick actions"
                    >
                        <div className="flex items-stretch justify-around px-2 pt-1.5">
                            <button
                                type="button"
                                onClick={() => {
                                    if (!signatureData) setShowSignaturePad(true);
                                    else setIsSigningMode(!isSigningMode);
                                    setIsTextMode(false);
                                }}
                                className={`flex flex-col items-center justify-center gap-0.5 min-w-0 flex-1 py-2 px-1 rounded-xl transition-colors ${isSigningMode ? 'text-indigo-600 bg-indigo-50 dark:bg-indigo-900/30' : 'text-slate-600 dark:text-slate-300 active:bg-slate-100 dark:active:bg-slate-800'}`}
                            >
                                <PenTool className="w-6 h-6 shrink-0" strokeWidth={isSigningMode ? 2.25 : 2} />
                                <span className="text-[10px] font-medium truncate max-w-full">{t("Sign")}</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setIsTextMode(!isTextMode);
                                    setIsSigningMode(false);
                                }}
                                className={`flex flex-col items-center justify-center gap-0.5 min-w-0 flex-1 py-2 px-1 rounded-xl transition-colors ${isTextMode ? 'text-indigo-600 bg-indigo-50 dark:bg-indigo-900/30' : 'text-slate-600 dark:text-slate-300 active:bg-slate-100 dark:active:bg-slate-800'}`}
                            >
                                <Type className="w-6 h-6 shrink-0" strokeWidth={isTextMode ? 2.25 : 2} />
                                <span className="text-[10px] font-medium truncate max-w-full">{t("Text")}</span>
                            </button>
                            <button
                                type="button"
                                onClick={handlePrint}
                                className="flex flex-col items-center justify-center gap-0.5 min-w-0 flex-1 py-2 px-1 rounded-xl transition-colors text-slate-600 dark:text-slate-300 active:bg-slate-100 dark:active:bg-slate-800"
                            >
                                <Printer className="w-6 h-6 shrink-0" strokeWidth={2} />
                                <span className="text-[10px] font-medium truncate max-w-full">{t("Print")}</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setShowToolMenu(true)}
                                className="flex flex-col items-center justify-center gap-0.5 min-w-0 flex-1 py-2 px-1 rounded-xl transition-colors text-slate-600 dark:text-slate-300 active:bg-slate-100 dark:active:bg-slate-800"
                                aria-expanded={showToolMenu}
                            >
                                <MoreHorizontal className="w-6 h-6 shrink-0" strokeWidth={2} />
                                <span className="text-[10px] font-medium truncate max-w-full">{t("More")}</span>
                            </button>
                        </div>
                    </div>
                )}

                {/* Vertical Zoom & Scroll Controls (Mini version) */}
                {!loading && pdf && (
                    <div className="fixed right-4 top-1/2 -translate-y-1/2 flex flex-col gap-2 z-[30]">
                        <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border border-white/50 dark:border-slate-800 p-1 rounded-2xl shadow-2xl flex flex-col items-center gap-1.5 py-2.5">
                            {!isFullscreen && (
                                <button
                                    onClick={() => setScale(prev => Math.min(3, prev + 0.2))}
                                    className="p-2 text-slate-600 dark:text-slate-300 active:scale-90 transition-all"
                                >
                                    <Plus size={18} />
                                </button>
                            )}

                            <div className="flex flex-col items-center justify-center min-w-[32px] py-1 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                                <span className="text-[10px] font-black text-indigo-600 dark:text-indigo-400 leading-none">{currentPage + 1}</span>
                                <div className="w-3 h-[1px] bg-slate-200 dark:bg-slate-700 my-1" />
                                <span className="text-[9px] font-bold text-slate-400 leading-none">{pdf?.numPages || 0}</span>
                            </div>

                            {!isFullscreen && (
                                <button
                                    onClick={() => setScale(prev => Math.max(0.3, prev - 0.2))}
                                    className="p-2 text-slate-600 dark:text-slate-300 active:scale-90 transition-all"
                                >
                                    <Minus size={18} />
                                </button>
                            )}
                        </div>
                    </div>
                )}
            </div>

            {/* Mobile All Tools Sheet */}
            {showToolMenu && (
                <div className="fixed inset-0 z-[100] lg:hidden">
                    <button
                        type="button"
                        className="absolute inset-0 bg-black/40 border-0 cursor-default"
                        aria-label="Close menu"
                        onClick={() => setShowToolMenu(false)}
                    />
                    <div className="absolute inset-x-0 bottom-0 rounded-t-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl max-h-[min(75vh,560px)] flex flex-col transition-transform duration-200 ease-out">
                        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 dark:border-slate-800 px-4 py-3">
                            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t("All tools")}</p>
                            <button
                                type="button"
                                className="text-sm font-medium text-indigo-600 py-1 px-2 rounded-lg hover:bg-indigo-50 dark:hover:bg-indigo-900/30"
                                onClick={() => setShowToolMenu(false)}
                            >
                                {t("Done")}
                            </button>
                        </div>

                        <div className="overflow-y-auto overscroll-contain p-4 space-y-6" style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}>
                            {/* Denser Zoom Row */}
                            <section>
                                <div className="flex items-center justify-between mb-3 px-1">
                                    <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                                        <Maximize size={12} />
                                        {t("Zoom")}
                                    </h3>
                                    <span className="text-[10px] font-bold text-indigo-500 tabular-nums">{Math.round(scale * 100)}%</span>
                                </div>
                                <div className="flex gap-1.5 p-1 bg-slate-50 dark:bg-slate-800/50 rounded-2xl">
                                    {[0.5, 1.0, 1.5, 2.0].map(p => (
                                        <button
                                            key={p}
                                            onClick={() => { setScale(p); setShowToolMenu(false); }}
                                            className={`flex-1 py-2.5 rounded-xl text-[10px] font-black transition-all ${scale === p ? 'bg-white dark:bg-slate-700 text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                                        >
                                            {Math.round(p * 100)}%
                                        </button>
                                    ))}
                                    <button
                                        onClick={() => {
                                            if (containerRef.current && pages[currentPage]) {
                                                const containerWidth = containerRef.current.clientWidth - 32;
                                                const pageWidth = pages[currentPage].getViewport({ scale: 1, rotation }).width;
                                                setScale(containerWidth / pageWidth);
                                            }
                                            setShowToolMenu(false);
                                        }}
                                        className="px-3 py-2.5 bg-indigo-600 text-white rounded-xl text-[10px] font-black whitespace-nowrap"
                                    >
                                        {t("FIT")}
                                    </button>
                                </div>
                            </section>

                            {/* Denser 4-column Action Grid */}
                            <div className="grid grid-cols-4 gap-3">
                                {[
                                    { icon: MousePointer2, label: t("Scroll"), active: isScrollMode, color: 'indigo', onClick: () => setIsScrollMode(!isScrollMode) },
                                    { icon: isFullscreen ? Minimize : Maximize, label: isFullscreen ? t("Exit UI") : t("Zen"), active: isFullscreen, color: 'blue', onClick: toggleFullscreen },
                                    { icon: RotateCw, label: t("Rotate"), active: false, color: 'amber', onClick: () => setRotation(prev => (prev + 90) % 360) },
                                    { icon: Printer, label: t("Print"), active: false, color: 'emerald', onClick: handlePrint },
                                    {
                                        icon: PenTool, label: t("Sign"), active: isSigningMode, color: 'indigo', onClick: () => {
                                            if (!signatureData) setShowSignaturePad(true);
                                            else setIsSigningMode(!isSigningMode);
                                            setIsTextMode(false);
                                        }
                                    },
                                    {
                                        icon: Type, label: t("Text"), active: isTextMode, color: 'purple', onClick: () => {
                                            setIsTextMode(!isTextMode);
                                            setIsSigningMode(false);
                                        }
                                    },
                                    {
                                        icon: Share2, label: t("Share"), active: false, color: 'blue', onClick: () => {
                                            if (navigator.share && file) {
                                                navigator.share({ title: file.name, text: t("Check out this PDF"), url: window.location.href }).catch(console.error);
                                            }
                                        }
                                    },
                                    { icon: RefreshCw, label: t("Reset"), active: false, color: 'rose', onClick: () => { setPendingSignatures([]); setTextAnnotations([]); } }
                                ].map((tool, i) => (
                                    <button
                                        key={i}
                                        onClick={() => { tool.onClick(); setShowToolMenu(false); }}
                                        className="flex flex-col items-center gap-2 group"
                                    >
                                        <div className={`w-full aspect-square rounded-2xl flex items-center justify-center transition-all active:scale-95 ${tool.active
                                                ? `bg-${tool.color}-600 text-white shadow-lg`
                                                : `bg-${tool.color}-50 dark:bg-${tool.color}-900/20 text-${tool.color}-600 dark:text-${tool.color}-400`
                                            }`}>
                                            <tool.icon size={20} />
                                        </div>
                                        <span className={`text-[9px] font-bold uppercase tracking-tighter ${tool.active ? 'text-indigo-600' : 'text-slate-400'}`}>{tool.label}</span>
                                    </button>
                                ))}
                            </div>

                            {/* Prominent Save Button */}
                            <button
                                onClick={() => { saveChanges(); setShowToolMenu(false); }}
                                className="w-full flex items-center justify-between p-4 rounded-2xl bg-emerald-500 text-white shadow-xl shadow-emerald-200/50 active:scale-95 transition-all mt-2"
                            >
                                <div className="flex items-center gap-3">
                                    <div className="p-2 bg-white/20 rounded-xl">
                                        <Save size={20} />
                                    </div>
                                    <div className="flex flex-col items-start leading-tight">
                                        <span className="text-xs font-black uppercase tracking-widest">{t("Apply Changes")}</span>
                                        <span className="text-[8px] font-bold opacity-75">{t("Export document")}</span>
                                    </div>
                                </div>
                                <ChevronRight size={18} className="opacity-50" />
                            </button>

                            {/* Minimal Footer Actions */}
                            <div className="flex gap-2.5">
                                <button
                                    onClick={() => { reset(); setShowToolMenu(false); }}
                                    className="flex-1 py-3 bg-slate-100 dark:bg-slate-800 text-slate-500 text-[10px] font-bold uppercase tracking-widest rounded-xl flex items-center justify-center gap-2 active:bg-slate-200"
                                >
                                    <Trash2 size={14} />
                                    {t("Close file")}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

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
                <div className="fixed inset-0 z-[100] bg-slate-900/80 backdrop-blur-sm flex items-start p-4 pt-16">
                    <div className="bg-white dark:bg-slate-800 w-full rounded-2xl p-6 space-y-4 animate-in slide-in-from-top duration-300">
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
