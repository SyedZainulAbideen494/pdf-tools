import React, { useState, useRef, useEffect, useCallback } from 'react';
import { FileUploader } from '../FileUploader';
import { UploadedFile, MergeStatus } from '../../types';
import { annotatePdf, Annotation, rotatePdf } from '../../services/pdfService';
import * as pdfjsLib from 'pdfjs-dist';
import {
    Download,
    Loader2,
    AlertCircle,
    PenTool,
    Square,
    Circle,
    Triangle,
    Minus,
    Undo,
    Trash2,
    Save,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Palette,
    Type,
    Image as ImageIcon,
    ZoomIn,
    ZoomOut,
    Hand,
    RotateCw,
    Printer,
    MousePointer2,
    X,
    Settings2,
    ChevronDown,
    Eraser,
    Ruler,
    Maximize,
    Maximize2,
    StretchHorizontal,
    Move
} from 'lucide-react';

type Tool = 'select' | 'pen' | 'rect' | 'circle' | 'triangle' | 'line' | 'text' | 'image' | 'pan' | 'erase' | 'ruler';

interface Point {
    x: number;
    y: number;
}

export const AnnotateTool = () => {
    const [file, setFile] = useState<UploadedFile | null>(null);
    const [status, setStatus] = useState<MergeStatus>(MergeStatus.IDLE);
    const [error, setError] = useState<string | null>(null);
    const [downloadUrl, setDownloadUrl] = useState<string | null>(null);

    const [activeTool, setActiveTool] = useState<Tool>('pen');
    const [color, setColor] = useState('#4f46e5');
    const [thickness, setThickness] = useState(2);
    const [opacity, setOpacity] = useState(1);
    const [fontSize, setFontSize] = useState(16);
    const [fontFamily, setFontFamily] = useState('Helvetica');

    const [pageNum, setPageNum] = useState(1);
    const [numPages, setNumPages] = useState(0);
    const [scale, setScale] = useState(1.5);
    const [rotation, setRotation] = useState(0);

    const [annotations, setAnnotations] = useState<Annotation[]>([]);
    const [currentAnnotation, setCurrentAnnotation] = useState<Annotation | null>(null);
    const [textInput, setTextInput] = useState<{ x: number, y: number } | null>(null);
    const [textValue, setTextValue] = useState('');
    const [showSettings, setShowSettings] = useState(false);

    const [pan, setPan] = useState({ x: 0, y: 0 });
    const [isPanning, setIsPanning] = useState(false);
    const [panStart, setPanStart] = useState({ x: 0, y: 0 });

    const [selectedAnnotationIndex, setSelectedAnnotationIndex] = useState<number | null>(null);
    const [isDragging, setIsDragging] = useState(false);
    const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
    const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
    const [resizeHandle, setResizeHandle] = useState<string | null>(null);

    const containerRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const overlayRef = useRef<HTMLCanvasElement>(null);
    const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);
    const viewportRef = useRef<pdfjsLib.PageViewport | null>(null);
    const imageInputRef = useRef<HTMLInputElement>(null);

    const colors = ['#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#000000', '#ffffff'];
    const fonts = ['Helvetica', 'TimesRoman', 'Courier'];

    const handleFileSelected = (files: UploadedFile[]) => {
        if (files.length > 0) {
            setFile(files[0]);
            setPageNum(1);
            setAnnotations([]);
            setDownloadUrl(null);
            setStatus(MergeStatus.IDLE);
            setError(null);
            setRotation(0);
            setPan({ x: 0, y: 0 });
            setScale(1.5);
        }
    };

    const renderPage = useCallback(async (num: number) => {
        if (!pdfDocRef.current || !canvasRef.current || !overlayRef.current) return;

        const page = await pdfDocRef.current.getPage(num);
        const viewport = page.getViewport({ scale, rotation });
        viewportRef.current = viewport;

        const canvas = canvasRef.current;
        const context = canvas.getContext('2d');
        if (!context) return;

        canvas.height = viewport.height;
        canvas.width = viewport.width;

        const renderContext = {
            canvasContext: context,
            viewport: viewport,
        };
        await page.render(renderContext).promise;

        const overlay = overlayRef.current;
        overlay.height = viewport.height;
        overlay.width = viewport.width;
        drawExistingAnnotations(overlay.getContext('2d')!, viewport);
    }, [scale, pageNum, rotation, annotations]);

    useEffect(() => {
        const loadPdf = async () => {
            if (!file) return;
            try {
                const arrayBuffer = await file.file.arrayBuffer();
                const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
                const pdf = await loadingTask.promise;
                pdfDocRef.current = pdf;
                setNumPages(pdf.numPages);

                // Auto-fit to screen on load
                const page = await pdf.getPage(1);
                const viewport = page.getViewport({ scale: 1 });
                const container = document.getElementById('viewport');
                if (container) {
                    const availableWidth = container.clientWidth - 48;
                    const availableHeight = container.clientHeight - 48;
                    const scaleX = availableWidth / viewport.width;
                    const scaleY = availableHeight / viewport.height;
                    const newScale = Math.min(scaleX, scaleY, 1.5);
                    setScale(newScale);
                }

                renderPage(pageNum);
            } catch (err) {
                console.error(err);
                setError('Failed to load PDF');
            }
        };
        loadPdf();
    }, [file, pageNum, renderPage]);

    // Keyboard Navigation
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            // Don't navigate if user is typing in an input or textarea
            if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') {
                return;
            }

            if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
                if (pageNum < numPages) {
                    setPageNum(prev => prev + 1);
                }
            } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
                if (pageNum > 1) {
                    setPageNum(prev => prev - 1);
                }
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [pageNum, numPages]);

    const hexToRgb = (hex: string) => {
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        return result ? {
            r: parseInt(result[1], 16),
            g: parseInt(result[2], 16),
            b: parseInt(result[3], 16)
        } : { r: 79, g: 70, b: 229 };
    };

    const drawExistingAnnotations = (ctx: CanvasRenderingContext2D, viewport: pdfjsLib.PageViewport) => {
        ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);

        const drawAnn = (ann: Annotation, index: number, isCurrent: boolean = false) => {
            if (!isCurrent && ann.pageIndex !== pageNum - 1) return;

            const isSelected = !isCurrent && index === selectedAnnotationIndex;

            ctx.strokeStyle = `rgba(${ann.color.r}, ${ann.color.g}, ${ann.color.b}, ${ann.opacity})`;
            ctx.fillStyle = `rgba(${ann.color.r}, ${ann.color.g}, ${ann.color.b}, ${ann.opacity})`;
            ctx.lineWidth = ann.thickness * scale;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';

            const toCanvasX = (x: number) => x * scale;
            const toCanvasY = (y: number) => ctx.canvas.height - (y * scale);

            switch (ann.type) {
                case 'pen':
                case 'line':
                    if (ann.points && ann.points.length > 0) {
                        ctx.beginPath();
                        ctx.moveTo(toCanvasX(ann.points[0].x), toCanvasY(ann.points[0].y));
                        ann.points.slice(1).forEach(p => ctx.lineTo(toCanvasX(p.x), toCanvasY(p.y)));
                        ctx.stroke();
                    }
                    break;
                case 'rect':
                    if (ann.rect) {
                        ctx.strokeRect(toCanvasX(ann.rect.x), toCanvasY(ann.rect.y + ann.rect.height), ann.rect.width * scale, ann.rect.height * scale);
                    }
                    break;
                case 'circle':
                    if (ann.rect) {
                        ctx.beginPath();
                        const radius = Math.min(ann.rect.width, ann.rect.height) / 2 * scale;
                        ctx.arc(toCanvasX(ann.rect.x + ann.rect.width / 2), toCanvasY(ann.rect.y + ann.rect.height / 2), radius, 0, Math.PI * 2);
                        ctx.stroke();
                    }
                    break;
                case 'triangle':
                    if (ann.rect) {
                        const { x, y, width, height } = ann.rect;
                        ctx.beginPath();
                        ctx.moveTo(toCanvasX(x + width / 2), toCanvasY(y + height));
                        ctx.lineTo(toCanvasX(x), toCanvasY(y));
                        ctx.lineTo(toCanvasX(x + width), toCanvasY(y));
                        ctx.closePath();
                        ctx.stroke();
                    }
                    break;
                case 'text':
                    if (ann.text && ann.rect) {
                        ctx.font = `${(ann.fontSize || 16) * scale}px ${ann.fontFamily || 'Helvetica'}`;
                        ctx.fillText(ann.text, toCanvasX(ann.rect.x), toCanvasY(ann.rect.y));
                    }
                    break;
                case 'image':
                    if (ann.imageData && ann.rect) {
                        const img = new Image();
                        img.onload = () => {
                            ctx.drawImage(img, toCanvasX(ann.rect!.x), toCanvasY(ann.rect!.y + ann.rect!.height), ann.rect!.width * scale, ann.rect!.height * scale);
                        };
                        img.src = ann.imageData;
                    }
                    break;
            }

            // Draw selection box and handles
            if (isSelected && ann.rect) {
                const { x, y, width, height } = ann.rect;
                ctx.strokeStyle = '#4f46e5';
                ctx.lineWidth = 1;
                ctx.setLineDash([5, 5]);
                ctx.strokeRect(toCanvasX(x), toCanvasY(y + height), width * scale, height * scale);
                ctx.setLineDash([]);

                // Draw handles
                ctx.fillStyle = '#ffffff';
                ctx.strokeStyle = '#4f46e5';
                ctx.lineWidth = 2;
                const handleSize = 8;

                const drawHandle = (hx: number, hy: number) => {
                    ctx.fillRect(hx - handleSize / 2, hy - handleSize / 2, handleSize, handleSize);
                    ctx.strokeRect(hx - handleSize / 2, hy - handleSize / 2, handleSize, handleSize);
                };

                // Corners
                drawHandle(toCanvasX(x), toCanvasY(y)); // Bottom-left
                drawHandle(toCanvasX(x), toCanvasY(y + height)); // Top-left
                drawHandle(toCanvasX(x + width), toCanvasY(y)); // Bottom-right
                drawHandle(toCanvasX(x + width), toCanvasY(y + height)); // Top-right
                // Midpoints
                drawHandle(toCanvasX(x + width / 2), toCanvasY(y));
                drawHandle(toCanvasX(x + width / 2), toCanvasY(y + height));
                drawHandle(toCanvasX(x), toCanvasY(y + height / 2));
                drawHandle(toCanvasX(x + width), toCanvasY(y + height / 2));
            }

            // Draw Ruler measurement
            if (ann.type === 'ruler' && ann.points && ann.points.length >= 2) {
                const p1 = ann.points[0];
                const p2 = ann.points[1];
                const dist = Math.sqrt(Math.pow(p2.x - p1.x, 2) + Math.pow(p2.y - p1.y, 2));
                const cm = (dist / 72) * 2.54;
                ctx.fillStyle = '#4f46e5';
                ctx.font = 'bold 12px sans-serif';
                ctx.fillText(`${cm.toFixed(2)} cm`, toCanvasX((p1.x + p2.x) / 2), toCanvasY((p1.y + p2.y) / 2) - 10);

                // Draw tick marks
                ctx.beginPath();
                ctx.strokeStyle = '#4f46e5';
                ctx.lineWidth = 1;
                const angle = Math.atan2(toCanvasY(p2.y) - toCanvasY(p1.y), toCanvasX(p2.x) - toCanvasX(p1.x));
                const tickLen = 5;
                ctx.moveTo(toCanvasX(p1.x) - Math.sin(angle) * tickLen, toCanvasY(p1.y) + Math.cos(angle) * tickLen);
                ctx.lineTo(toCanvasX(p1.x) + Math.sin(angle) * tickLen, toCanvasY(p1.y) - Math.cos(angle) * tickLen);
                ctx.moveTo(toCanvasX(p2.x) - Math.sin(angle) * tickLen, toCanvasY(p2.y) + Math.cos(angle) * tickLen);
                ctx.lineTo(toCanvasX(p2.x) + Math.sin(angle) * tickLen, toCanvasY(p2.y) - Math.cos(angle) * tickLen);
                ctx.stroke();
            }
        };

        annotations.forEach((ann, i) => drawAnn(ann, i));
        if (currentAnnotation) drawAnn(currentAnnotation, -1, true);
    };

    const getMousePos = (e: React.MouseEvent | MouseEvent) => {
        const canvas = overlayRef.current;
        if (!canvas) return { x: 0, y: 0 };
        const rect = canvas.getBoundingClientRect();

        // Use document coordinates to account for scroll and zoom correctly
        const x = (e.clientX - rect.left);
        const y = (e.clientY - rect.top);

        const pdfX = x / scale;
        const pdfY = (canvas.height - y) / scale;
        return { x: pdfX, y: pdfY };
    };

    const isPointInAnnotation = (pos: { x: number, y: number }, ann: Annotation) => {
        if (ann.pageIndex !== pageNum - 1) return false;
        if (ann.rect) {
            const { x, y, width, height } = ann.rect;
            const margin = 10 / scale;
            return pos.x >= x - margin && pos.x <= x + width + margin &&
                pos.y >= y - margin && pos.y <= y + height + margin;
        }
        if (ann.points) {
            // Simple check for points proximity
            return ann.points.some(p => Math.abs(p.x - pos.x) < 10 / scale && Math.abs(p.y - pos.y) < 10 / scale);
        }
        return false;
    };

    const getResizeHandle = (pos: { x: number, y: number }, ann: Annotation) => {
        if (!ann.rect) return null;
        const { x, y, width, height } = ann.rect;
        const s = 10 / scale;

        if (Math.abs(pos.x - x) < s && Math.abs(pos.y - y) < s) return 'bl';
        if (Math.abs(pos.x - x) < s && Math.abs(pos.y - (y + height)) < s) return 'tl';
        if (Math.abs(pos.x - (x + width)) < s && Math.abs(pos.y - y) < s) return 'br';
        if (Math.abs(pos.x - (x + width)) < s && Math.abs(pos.y - (y + height)) < s) return 'tr';

        if (Math.abs(pos.x - (x + width / 2)) < s && Math.abs(pos.y - y) < s) return 'bc';
        if (Math.abs(pos.x - (x + width / 2)) < s && Math.abs(pos.y - (y + height)) < s) return 'tc';
        if (Math.abs(pos.x - x) < s && Math.abs(pos.y - (y + height / 2)) < s) return 'ml';
        if (Math.abs(pos.x - (x + width)) < s && Math.abs(pos.y - (y + height / 2)) < s) return 'mr';

        return null;
    };

    const startAnnotation = (e: React.MouseEvent) => {
        if (status === MergeStatus.SUCCESS) return;

        const pos = getMousePos(e);

        if (activeTool === 'pan') {
            setIsPanning(true);
            setPanStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
            return;
        }

        if (activeTool === 'select') {
            const handle = selectedAnnotationIndex !== null ? getResizeHandle(pos, annotations[selectedAnnotationIndex]) : null;
            if (handle) {
                setResizeHandle(handle);
                setIsDragging(true);
                setDragStart(pos);
                return;
            }

            const idx = [...annotations].reverse().findIndex(ann => isPointInAnnotation(pos, ann));
            if (idx !== -1) {
                const actualIdx = annotations.length - 1 - idx;
                setSelectedAnnotationIndex(actualIdx);
                setIsDragging(true);
                setDragStart(pos);
                const ann = annotations[actualIdx];
                if (ann.rect) {
                    setDragOffset({ x: pos.x - ann.rect.x, y: pos.y - ann.rect.y });
                }
            } else {
                setSelectedAnnotationIndex(null);
            }
            return;
        }

        if (activeTool === 'erase') {
            const idx = [...annotations].reverse().findIndex(ann => isPointInAnnotation(pos, ann));
            if (idx !== -1) {
                const actualIdx = annotations.length - 1 - idx;
                setAnnotations(prev => prev.filter((_, i) => i !== actualIdx));
                if (selectedAnnotationIndex === actualIdx) setSelectedAnnotationIndex(null);
            }
            return;
        }

        if (activeTool === 'text') {
            const canvas = overlayRef.current;
            if (canvas) {
                const rect = canvas.getBoundingClientRect();
                setTextInput({ x: e.clientX - rect.left, y: e.clientY - rect.top });
                setTextValue('');
            }
            return;
        }

        if (activeTool === 'image') {
            imageInputRef.current?.click();
            setCurrentAnnotation({
                type: 'image',
                pageIndex: pageNum - 1,
                color: hexToRgb(color),
                opacity: opacity,
                thickness: thickness,
                rect: { x: pos.x, y: pos.y, width: 100, height: 100 },
                points: [pos]
            });
            return;
        }

        const newAnn: Annotation = {
            type: activeTool === 'ruler' ? 'ruler' : activeTool as any,
            pageIndex: pageNum - 1,
            color: hexToRgb(color),
            opacity: opacity,
            thickness: thickness,
            points: [pos],
            rect: { x: pos.x, y: pos.y, width: 0, height: 0 }
        };

        setCurrentAnnotation(newAnn);
    };

    const updateAnnotation = (e: MouseEvent) => {
        if (isPanning) {
            setPan({ x: e.clientX - panStart.x, y: e.clientY - panStart.y });
            return;
        }

        const pos = getMousePos(e);

        if (isDragging && selectedAnnotationIndex !== null) {
            setAnnotations(prev => {
                const next = [...prev];
                const ann = { ...next[selectedAnnotationIndex] };
                if (resizeHandle && ann.rect) {
                    const { x, y, width, height } = ann.rect;
                    switch (resizeHandle) {
                        case 'tr': ann.rect = { ...ann.rect, width: pos.x - x, height: pos.y - y }; break;
                        case 'tl': ann.rect = { x: pos.x, y: pos.y, width: x + width - pos.x, height: y + height - pos.y }; break;
                        case 'br': ann.rect = { ...ann.rect, width: pos.x - x, y: pos.y, height: y + height - pos.y }; break;
                        case 'bl': ann.rect = { x: pos.x, width: x + width - pos.x, y: pos.y, height: y + height - pos.y }; break;
                        case 'tc': ann.rect = { ...ann.rect, y: pos.y, height: y + height - pos.y }; break;
                        case 'bc': ann.rect = { ...ann.rect, height: pos.y - y }; break;
                        case 'ml': ann.rect = { ...ann.rect, x: pos.x, width: x + width - pos.x }; break;
                        case 'mr': ann.rect = { ...ann.rect, width: pos.x - x }; break;
                    }
                } else if (ann.rect) {
                    ann.rect = { ...ann.rect, x: pos.x - dragOffset.x, y: pos.y - dragOffset.y };
                    if (ann.points) {
                        const dx = pos.x - dragStart.x;
                        const dy = pos.y - dragStart.y;
                        ann.points = ann.points.map(p => ({ x: p.x + dx, y: p.y + dy }));
                    }
                } else if (ann.points) {
                    const dx = pos.x - dragStart.x;
                    const dy = pos.y - dragStart.y;
                    ann.points = ann.points.map(p => ({ x: p.x + dx, y: p.y + dy }));
                }
                next[selectedAnnotationIndex] = ann;
                return next;
            });
            setDragStart(pos);
            return;
        }

        if (!currentAnnotation || activeTool === 'text' || activeTool === 'image') return;

        setCurrentAnnotation(prev => {
            if (!prev) return null;
            if (prev.type === 'pen') return { ...prev, points: [...(prev.points || []), pos] };
            if (prev.type === 'line' || prev.type === 'ruler') return { ...prev, points: [prev.points![0], pos] };

            const startX = prev.points![0].x;
            const startY = prev.points![0].y;
            return {
                ...prev,
                rect: {
                    x: Math.min(startX, pos.x),
                    y: Math.min(startY, pos.y),
                    width: Math.abs(pos.x - startX),
                    height: Math.abs(pos.y - startY)
                }
            };
        });
    };

    const finishAnnotation = () => {
        if (isPanning) {
            setIsPanning(false);
            return;
        }
        if (isDragging) {
            setIsDragging(false);
            setResizeHandle(null);
            return;
        }
        if (!currentAnnotation || activeTool === 'text' || activeTool === 'image') return;
        setAnnotations(prev => [...prev, currentAnnotation]);
        setCurrentAnnotation(null);
    };

    const handleTextSubmit = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && textValue.trim() && textInput) {
            const canvas = overlayRef.current;
            if (!canvas) return;

            // Convert canvas-local coordinates to PDF coordinates
            const pdfX = textInput.x / scale;
            const pdfY = (canvas.height - textInput.y) / scale;

            const newAnn: Annotation = {
                type: 'text',
                pageIndex: pageNum - 1,
                color: hexToRgb(color),
                opacity: opacity,
                thickness: thickness,
                text: textValue,
                fontSize: fontSize,
                fontFamily: fontFamily,
                rect: { x: pdfX, y: pdfY, width: 0, height: 0 }
            };
            setAnnotations(prev => [...prev, newAnn]);
            setTextInput(null);
            setTextValue('');
        } else if (e.key === 'Escape') {
            setTextInput(null);
        }
    };

    const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file && currentAnnotation) {
            const reader = new FileReader();
            reader.onload = (event) => {
                const dataUrl = event.target?.result as string;
                setAnnotations(prev => [...prev, { ...currentAnnotation, imageData: dataUrl }]);
                setCurrentAnnotation(null);
            };
            reader.readAsDataURL(file);
        }
    };

    // Redraw overlay whenever annotations change
    useEffect(() => {
        if (!overlayRef.current || !pdfDocRef.current || !viewportRef.current) return;

        const overlay = overlayRef.current;
        const ctx = overlay.getContext('2d');
        if (!ctx) return;

        // Use cached viewport for synchronous redraw
        drawExistingAnnotations(ctx, viewportRef.current);
    }, [annotations, currentAnnotation, pageNum, scale, rotation]);

    useEffect(() => {
        const handleUp = () => finishAnnotation();
        const handleMove = (e: MouseEvent) => updateAnnotation(e);
        window.addEventListener('mousemove', handleMove);
        window.addEventListener('mouseup', handleUp);
        return () => {
            window.removeEventListener('mousemove', handleMove);
            window.removeEventListener('mouseup', handleUp);
        };
    }, [currentAnnotation, isPanning, panStart]);

    const handleSave = async () => {
        if (!file) return;
        setStatus(MergeStatus.PROCESSING);
        try {
            const bytes = await annotatePdf(file.file, annotations);
            const blob = new Blob([bytes as any], { type: 'application/pdf' });
            setDownloadUrl(URL.createObjectURL(blob));
            setStatus(MergeStatus.SUCCESS);
        } catch (err) {
            console.error(err);
            setError('Failed to save annotations');
            setStatus(MergeStatus.ERROR);
        }
    };

    const handlePrint = () => {
        if (downloadUrl) {
            const win = window.open(downloadUrl);
            win?.print();
        } else {
            handleSave().then(() => {
                // Once success, it'll show download link, maybe user clicks print again
            });
        }
    };

    const handleRotate = async () => {
        if (!file) return;
        const bytes = await rotatePdf(file.file, 90);
        const newFile = new File([bytes as any], file.name, { type: 'application/pdf' });
        setFile({ ...file, file: newFile });
        setRotation(0); // PDF is now physically rotated
    };

    if (!file) {
        return (
            <div className="flex-1 flex flex-col items-center justify-start p-6 sm:p-12 pt-20 overflow-y-auto bg-slate-50/30 dark:bg-transparent transition-colors">
                <div className="w-full max-w-4xl space-y-12">
                    <div className="text-center space-y-3">
                        <h2 className="text-4xl font-black text-slate-800 dark:text-slate-100 tracking-tight">Advanced Annotation</h2>
                        <p className="text-slate-500 dark:text-slate-400 text-lg font-medium max-w-2xl mx-auto">
                            Professional PDF markup suite with shapes, text, images, and tools.
                        </p>
                    </div>
                    <div className="bg-white dark:bg-slate-800 rounded-[3rem] shadow-2xl p-8 sm:p-12 border border-slate-100 dark:border-slate-700">
                        <FileUploader
                            onFilesSelected={handleFileSelected}
                            title="Upload PDF to mark up"
                            subtitle="Full-width professional annotation suite"
                            allowMultiple={false}
                        />
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="flex h-full min-h-0 bg-slate-200 dark:bg-slate-950 overflow-hidden">
            {/* Main Content Area */}
            <div className="flex-1 flex flex-col min-w-0">
                {/* Top Header Controls */}
                <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 py-3 flex items-center justify-between shadow-sm shrink-0">
                    <div className="flex items-center gap-4">
                        <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                            <button onClick={() => setScale(s => Math.max(0.2, s - 0.1))} className="p-2 hover:bg-white dark:hover:bg-slate-700 rounded-lg text-slate-600 dark:text-slate-400 transition-colors"><ZoomOut size={18} /></button>
                            <span className="px-3 py-2 text-xs font-black text-slate-600 dark:text-slate-200">{Math.round(scale * 100)}%</span>
                            <button onClick={() => setScale(s => Math.min(5, s + 0.1))} className="p-2 hover:bg-white dark:hover:bg-slate-700 rounded-lg text-slate-600 dark:text-slate-400 transition-colors"><ZoomIn size={18} /></button>
                        </div>

                        <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                            <button
                                onClick={() => {
                                    const container = document.getElementById('viewport');
                                    if (container && viewportRef.current) {
                                        setScale((container.clientWidth - 100) / (viewportRef.current.width / scale));
                                    }
                                }}
                                className="p-2 hover:bg-white dark:hover:bg-slate-700 rounded-lg text-slate-600 dark:text-slate-400"
                                title="Fit to Width"
                            ><StretchHorizontal size={18} /></button>
                            <button
                                onClick={() => {
                                    const container = document.getElementById('viewport');
                                    if (container && viewportRef.current) {
                                        const sX = (container.clientWidth - 100) / (viewportRef.current.width / scale);
                                        const sY = (container.clientHeight - 100) / (viewportRef.current.height / scale);
                                        setScale(Math.min(sX, sY));
                                    }
                                }}
                                className="p-2 hover:bg-white dark:hover:bg-slate-700 rounded-lg text-slate-600 dark:text-slate-400"
                                title="Fit to Page"
                            ><Maximize size={18} /></button>
                        </div>

                        <div className="h-6 w-[1px] bg-slate-200 dark:bg-slate-800"></div>

                        <div className="flex items-center gap-2">
                            <button
                                disabled={pageNum <= 1}
                                onClick={() => setPageNum(p => p - 1)}
                                className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 text-slate-600 dark:text-slate-400"
                            ><ChevronLeft size={20} /></button>
                            <div className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 rounded-lg">
                                <span className="text-xs font-black text-slate-600 dark:text-slate-300">Page</span>
                                <input
                                    type="number"
                                    value={pageNum}
                                    onChange={(e) => {
                                        const val = parseInt(e.target.value);
                                        if (val >= 1 && val <= numPages) setPageNum(val);
                                    }}
                                    className="w-10 bg-transparent text-xs font-black text-center text-indigo-600 focus:outline-none"
                                />
                                <span className="text-xs font-black text-slate-400">/ {numPages}</span>
                            </div>
                            <button
                                disabled={pageNum >= numPages}
                                onClick={() => setPageNum(p => p + 1)}
                                className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 text-slate-600 dark:text-slate-400"
                            ><ChevronRight size={20} /></button>
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        <button onClick={handleRotate} className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 hover:text-indigo-600 transition-all"><RotateCw size={18} /></button>
                        <button onClick={handlePrint} className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 hover:text-indigo-600 transition-all"><Printer size={18} /></button>

                        <div className="h-6 w-[1px] bg-slate-200 dark:bg-slate-800"></div>

                        {status === MergeStatus.SUCCESS ? (
                            <a href={downloadUrl!} download={`marked-${file.name}`} className="flex items-center gap-2 bg-emerald-600 text-white px-5 py-2.5 rounded-xl text-sm font-black shadow-lg shadow-emerald-500/20 hover:scale-105 transition-all">
                                <Download size={18} /> Download
                            </a>
                        ) : (
                            <button onClick={handleSave} disabled={status === MergeStatus.PROCESSING} className="flex items-center gap-2 bg-indigo-600 text-white px-5 py-2.5 rounded-xl text-sm font-black shadow-lg shadow-indigo-500/20 hover:scale-105 transition-all disabled:opacity-50">
                                {status === MergeStatus.PROCESSING ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />} Apply Edits
                            </button>
                        )}
                        <button onClick={() => setFile(null)} className="p-2 text-slate-400 hover:text-rose-500"><X size={20} /></button>
                    </div>
                </div>

                {/* Viewport Area */}
                <div className="flex-1 overflow-auto relative p-12 flex items-start justify-center cursor-default bg-slate-200 dark:bg-slate-950/40" id="viewport">
                    <div
                        className="relative shadow-2xl origin-top-left"
                        style={{
                            width: canvasRef.current?.width,
                            height: canvasRef.current?.height,
                            transform: `translate(${pan.x}px, ${pan.y}px)`
                        }}
                    >
                        <canvas ref={canvasRef} className="rounded-sm bg-white" />
                        <canvas
                            ref={overlayRef}
                            className={`absolute top-0 left-0 rounded-sm touch-none ${activeTool === 'pan' ? 'cursor-grab' : 'cursor-crosshair'}`}
                            onMouseDown={startAnnotation}
                        />

                        {textInput && (
                            <div className="absolute z-50 p-2 bg-white dark:bg-slate-800 shadow-2xl rounded-lg border border-indigo-500" style={{ top: textInput.y, left: textInput.x }}>
                                <input
                                    autoFocus
                                    value={textValue}
                                    onChange={(e) => setTextValue(e.target.value)}
                                    onKeyDown={handleTextSubmit}
                                    className="bg-transparent border-none outline-none text-slate-800 dark:text-white font-medium p-1"
                                    placeholder="Type and press Enter..."
                                    style={{ color: color, fontSize: fontSize, fontFamily: fontFamily }}
                                />
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Right Vertical Toolbar */}
            <div className="w-16 sm:w-20 bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 flex flex-col items-center py-6 shrink-0 z-30 shadow-2xl overflow-y-auto min-h-0 custom-scrollbar">
                <div className="flex flex-col gap-3 w-full px-2">
                    {[
                        { id: 'select', icon: MousePointer2, label: 'Select' },
                        { id: 'pan', icon: Hand, label: 'Pan' },
                        { id: 'pen', icon: PenTool, label: 'Pen' },
                        { id: 'erase', icon: Eraser, label: 'Eraser' },
                        { id: 'ruler', icon: Ruler, label: 'Ruler' },
                        { id: 'text', icon: Type, label: 'Text' },
                        { id: 'image', icon: ImageIcon, label: 'Image' },
                        { id: 'line', icon: Minus, label: 'Line' },
                        { id: 'rect', icon: Square, label: 'Square' },
                        { id: 'circle', icon: Circle, label: 'Circle' },
                        { id: 'triangle', icon: Triangle, label: 'Triangle' },
                    ].map(tool => (
                        <button
                            key={tool.id}
                            onClick={() => {
                                setActiveTool(tool.id as Tool);
                                if (tool.id !== 'select') setSelectedAnnotationIndex(null);
                            }}
                            className={`p-3 rounded-2xl transition-all flex flex-col items-center gap-1 group relative ${activeTool === tool.id
                                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/30'
                                : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 dark:text-slate-400'}`}
                        >
                            <tool.icon size={22} />
                            {/* Tooltip */}
                            <span className="absolute right-full mr-3 px-2 py-1 bg-slate-800 text-white text-[10px] rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none">{tool.label}</span>
                        </button>
                    ))}
                </div>

                <div className="mt-auto flex flex-col gap-4 w-full px-3">
                    <button onClick={() => setAnnotations(prev => prev.slice(0, -1))} className="p-3 rounded-2xl text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"><Undo size={22} /></button>

                    {/* Settings Trigger */}
                    <div className="relative">
                        <button
                            onClick={() => setShowSettings(!showSettings)}
                            className={`p-3 w-full rounded-2xl transition-all ${showSettings ? 'bg-indigo-600 text-white shadow-lg' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'}`}
                        >
                            <Settings2 size={22} />
                        </button>
                        {/* Expandable Settings Panel */}
                        {showSettings && (
                            <div className="absolute right-full bottom-0 mr-4 w-64 bg-white dark:bg-slate-800 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-700 p-6 z-50 animate-in fade-in slide-in-from-right-4">
                                <div className="flex justify-between items-center mb-4">
                                    <h5 className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Tool Settings</h5>
                                    <button onClick={() => setShowSettings(false)} className="text-slate-400 hover:text-slate-600"><X size={14} /></button>
                                </div>

                                <div className="space-y-6">
                                    <div className="space-y-2">
                                        <label className="text-xs font-bold text-slate-600 dark:text-slate-400">Color Palette</label>
                                        <div className="grid grid-cols-4 gap-2">
                                            {colors.map(c => (
                                                <button key={c} onClick={() => setColor(c)} className={`w-8 h-8 rounded-full border-2 ${color === c ? 'border-indigo-600 scale-110 shadow-lg' : 'border-transparent'}`} style={{ backgroundColor: c }}></button>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="space-y-2">
                                        <div className="flex justify-between items-center">
                                            <label className="text-xs font-bold text-slate-600 dark:text-slate-400">Thickness</label>
                                            <span className="text-[10px] font-black text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full">{thickness}px</span>
                                        </div>
                                        <input type="range" min="1" max="20" value={thickness} onChange={(e) => setThickness(parseInt(e.target.value))} className="w-full h-1.5 bg-slate-100 rounded-lg appearance-none accent-indigo-600" />
                                    </div>

                                    {(activeTool === 'text' || activeTool === 'pen') && (
                                        <div className="space-y-3">
                                            <div className="space-y-2">
                                                <label className="text-xs font-bold text-slate-600 dark:text-slate-400">Font Size</label>
                                                <input type="range" min="8" max="72" value={fontSize} onChange={(e) => setFontSize(parseInt(e.target.value))} className="w-full h-1.5 bg-slate-100 rounded-lg appearance-none accent-indigo-600" />
                                            </div>
                                            <div className="space-y-2">
                                                <label className="text-xs font-bold text-slate-600 dark:text-slate-400">Font Family</label>
                                                <div className="grid grid-cols-1 gap-1">
                                                    {fonts.map(f => (
                                                        <button key={f} onClick={() => setFontFamily(f)} className={`text-left px-3 py-2 text-xs rounded-xl transition-all ${fontFamily === f ? 'bg-indigo-600 text-white' : 'hover:bg-slate-100 dark:hover:bg-slate-700'}`}>{f}</button>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>

                    <input type="file" ref={imageInputRef} className="hidden" accept="image/*" onChange={handleImageUpload} />
                </div>
            </div>

            {/* Success/Error Notifications */}
            {status === MergeStatus.SUCCESS && (
                <div className="fixed bottom-8 left-1/2 -translate-x-1/2 bg-white dark:bg-slate-800 border-2 border-emerald-500 px-8 py-4 rounded-[2rem] shadow-2xl flex items-center gap-4 animate-in slide-in-from-bottom-8">
                    <div className="w-10 h-10 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 rounded-2xl flex items-center justify-center"><CheckCircle2 size={24} /></div>
                    <div>
                        <p className="font-black text-slate-800 dark:text-white">Annotations ready!</p>
                        <p className="text-xs text-slate-500 font-medium tracking-tight">Standard PDF/A format applied.</p>
                    </div>
                    <button onClick={() => setStatus(MergeStatus.IDLE)} className="p-2 text-slate-400 hover:text-slate-600 ml-4"><X size={20} /></button>
                </div>
            )}
        </div>
    );
};
