import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import {
    DndContext,
    closestCenter,
    KeyboardSensor,
    PointerSensor,
    useSensor,
    useSensors,
    DragStartEvent,
    DragEndEvent,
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
import { FileUploader } from '../FileUploader';
import { UploadedFile } from '../../types';
import { setPdfMetadata, getDefaultPdfProducer } from '../../services/pdfService';
import JSZip from 'jszip';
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
    RefreshCw,
    ArrowUpDown,
    Eye,
    Plus,
    Copy,
    ClipboardPaste,
    FileStack,
    FolderArchive,
    ChevronRight,
    Sparkles,
} from 'lucide-react';
import { GoogleAd } from '../GoogleAd';
import { ToolInitialHeader } from '../ToolInitialHeader';
import { ProtectedDocumentModal } from '../ProtectedDocumentModal';
import { EncryptionWarningModal } from '../EncryptionWarningModal';
import { PDFDocument } from 'pdf-lib';


// Set worker - use local worker for PWA support
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

// Color palette for PDF tabs
const PDF_COLORS = [
    { bg: 'bg-indigo-500', light: 'bg-indigo-50 dark:bg-indigo-900/20', border: 'border-indigo-500', text: 'text-indigo-600 dark:text-indigo-400' },
    { bg: 'bg-emerald-500', light: 'bg-emerald-50 dark:bg-emerald-900/20', border: 'border-emerald-500', text: 'text-emerald-600 dark:text-emerald-400' },
    { bg: 'bg-amber-500', light: 'bg-amber-50 dark:bg-amber-900/20', border: 'border-amber-500', text: 'text-amber-600 dark:text-amber-400' },
    { bg: 'bg-rose-500', light: 'bg-rose-50 dark:bg-rose-900/20', border: 'border-rose-500', text: 'text-rose-600 dark:text-rose-400' },
    { bg: 'bg-purple-500', light: 'bg-purple-50 dark:bg-purple-900/20', border: 'border-purple-500', text: 'text-purple-600 dark:text-purple-400' },
    { bg: 'bg-cyan-500', light: 'bg-cyan-50 dark:bg-cyan-900/20', border: 'border-cyan-500', text: 'text-cyan-600 dark:text-cyan-400' },
    { bg: 'bg-pink-500', light: 'bg-pink-50 dark:bg-pink-900/20', border: 'border-pink-500', text: 'text-pink-600 dark:text-pink-400' },
    { bg: 'bg-teal-500', light: 'bg-teal-50 dark:bg-teal-900/20', border: 'border-teal-500', text: 'text-teal-600 dark:text-teal-400' },
];

interface PageItem {
    id: string;
    originalIndex: number;
    canvasUrl: string;
    pdfId: string; // Which PDF this page currently belongs to
    sourceOriginalIndex: number; // Original index in source PDF (for copied pages)
    sourceFile: File; // Reference to the actual source PDF file
    sourcePdfName: string; // Name of the source PDF for display
}

interface PDFFile {
    id: string;
    name: string;
    file: File;
    pages: PageItem[];
    colorIndex: number;
}

interface ClipboardItem {
    pages: PageItem[];
    sourcePdfId: string;
    sourcePdfName: string;
    isCut: boolean;
}

interface SortablePageProps {
    page: PageItem;
    isSelected: boolean;
    onRemove: (id: string) => void;
    onToggleSelect: (id: string) => void;
    onPreview: (page: PageItem) => void;
    colorClass: string;
    showSourceBadge?: boolean;
    sourcePdfName?: string;
}

const SortablePage: React.FC<SortablePageProps> = ({ 
    page, 
    isSelected, 
    onRemove, 
    onToggleSelect, 
    onPreview, 
    colorClass,
    showSourceBadge,
    sourcePdfName 
}) => {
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
            className={`relative group bg-white dark:bg-slate-800 rounded-xl border-2 transition-all duration-200 shadow-sm overflow-hidden hover:shadow-md 
                ${isSelected ? `${colorClass} ring-2 ring-offset-1` : 'border-slate-200 dark:border-slate-700'}
                ${isDragging ? 'ring-4 shadow-2xl scale-105 z-50' : ''}`}
        >
            {/* Source Badge for copied pages */}
            {showSourceBadge && sourcePdfName && (
                <div className="absolute top-0 left-0 right-0 bg-gradient-to-r from-violet-500 to-purple-500 text-white text-[9px] font-bold px-2 py-0.5 truncate z-20">
                    From: {sourcePdfName}
                </div>
            )}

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
                className={`p-3 cursor-pointer ${showSourceBadge ? 'pt-6' : ''}`}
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

// Insert Position Indicator Component
const InsertPositionIndicator: React.FC<{ position: number; onInsert: () => void }> = ({ position, onInsert }) => {
    return (
        <div 
            className="flex flex-col items-center justify-center gap-2 min-w-[60px] h-full cursor-pointer group"
            onClick={onInsert}
        >
            <div className="w-1 h-full bg-violet-300 dark:bg-violet-600 group-hover:bg-violet-500 dark:group-hover:bg-violet-400 rounded-full transition-colors relative">
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-violet-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity shadow-lg">
                    <Plus size={16} />
                </div>
            </div>
            <span className="text-[10px] font-bold text-violet-500 opacity-0 group-hover:opacity-100 transition-opacity">
                Insert Here
            </span>
        </div>
    );
};

export const ReorganizeTool = ({ initialFile = null }: { initialFile?: UploadedFile | null }) => {
    const { t } = useTranslation();
    const [pdfFiles, setPdfFiles] = useState<PDFFile[]>([]);
    const [activePdfId, setActivePdfId] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [processing, setProcessing] = useState(false);
    const [previewPage, setPreviewPage] = useState<{ page: PageItem; file: File } | null>(null);
    const [showProtectedModal, setShowProtectedModal] = useState(false);
    const [showEncryptedModal, setShowEncryptedModal] = useState(false);
    const [encryptedFileName, setEncryptedFileName] = useState('');
    const [encryptedFileType, setEncryptedFileType] = useState('');
    
    // Multi-selection state per PDF
    const [selectedIds, setSelectedIds] = useState<Record<string, string[]>>({});
    
    // Clipboard state
    const [clipboard, setClipboard] = useState<ClipboardItem | null>(null);
    
    // Insert mode state
    const [insertMode, setInsertMode] = useState(false);
    const [insertPosition, setInsertPosition] = useState<number | null>(null);
    
    // Drag state
    const [activeId, setActiveId] = useState<string | null>(null);

    // File input ref for adding more PDFs
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Load initialFile when provided
    useEffect(() => {
        if (initialFile) {
            handleFilesSelected([initialFile]);
        }
    }, [initialFile]);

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

    const getActivePdf = useCallback(() => {
        return pdfFiles.find(pdf => pdf.id === activePdfId) || null;
    }, [pdfFiles, activePdfId]);

    const handleFilesSelected = async (files: UploadedFile[]) => {
        if (files.length === 0) return;
        
        setLoading(true);
        const newPdfFiles: PDFFile[] = [];

        for (const uploadedFile of files) {
            try {
                const buffer = await uploadedFile.file.arrayBuffer();

                // Encryption check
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

                if (isEncrypted) {
                    setEncryptedFileName(uploadedFile.name);
                    setEncryptedFileType(encryptionMethod);
                    setShowEncryptedModal(true);
                    continue;
                }

                const bufferForPdfJs = buffer.slice(0);
                const loadingTask = pdfjsLib.getDocument({ data: bufferForPdfJs });
                const pdf = await loadingTask.promise;

                const pdfId = Math.random().toString(36).substr(2, 9);
                const pageItems: PageItem[] = [];

                for (let i = 1; i <= pdf.numPages; i++) {
                    const page = await pdf.getPage(i);
                    const viewport = page.getViewport({ scale: 0.3 });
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
                            canvasUrl: canvas.toDataURL('image/jpeg', 0.8),
                            pdfId: pdfId,
                            sourceOriginalIndex: i - 1,
                            sourceFile: uploadedFile.file,
                            sourcePdfName: uploadedFile.name,
                        });
                    }
                }

                const colorIndex = (pdfFiles.length + newPdfFiles.length) % PDF_COLORS.length;
                newPdfFiles.push({
                    id: pdfId,
                    name: uploadedFile.name,
                    file: uploadedFile.file,
                    pages: pageItems,
                    colorIndex,
                });

            } catch (error: any) {
                console.error("Error loading PDF:", error);
                if (error.name === 'PasswordException' || error.message?.includes('password')) {
                    setEncryptedFileName(uploadedFile.name);
                    setEncryptedFileType('Password Protected');
                    setShowEncryptedModal(true);
                } else {
                    alert(`Failed to load PDF: ${uploadedFile.name}`);
                }
            }
        }

        if (newPdfFiles.length > 0) {
            setPdfFiles(prev => [...prev, ...newPdfFiles]);
            if (!activePdfId) {
                setActivePdfId(newPdfFiles[0].id);
            }
            // Initialize selection state for new PDFs
            const newSelections: Record<string, string[]> = {};
            newPdfFiles.forEach(pdf => {
                newSelections[pdf.id] = [];
            });
            setSelectedIds(prev => ({ ...prev, ...newSelections }));
        }

        setLoading(false);
    };

    const handleAddMoreFiles = () => {
        fileInputRef.current?.click();
    };

    const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = e.target.files;
        if (files && files.length > 0) {
            const uploadedFiles: UploadedFile[] = Array.from(files).map(file => ({
                id: Math.random().toString(36).substr(2, 9),
                name: file.name,
                file: file,
            }));
            handleFilesSelected(uploadedFiles);
        }
        e.target.value = '';
    };

    const handleRemovePdf = (pdfId: string) => {
        setPdfFiles(prev => prev.filter(pdf => pdf.id !== pdfId));
        setSelectedIds(prev => {
            const newState = { ...prev };
            delete newState[pdfId];
            return newState;
        });
        if (activePdfId === pdfId) {
            setActivePdfId(pdfFiles.find(pdf => pdf.id !== pdfId)?.id || null);
        }
    };

    const handleDragStart = (event: DragStartEvent) => {
        setActiveId(event.active.id as string);
    };

    const handleDragEnd = (event: DragEndEvent) => {
        const { active, over } = event;
        setActiveId(null);
        
        if (!over || !activePdfId) return;

        if (active.id !== over.id) {
            setPdfFiles(prevFiles => {
                return prevFiles.map(pdf => {
                    if (pdf.id !== activePdfId) return pdf;
                    
                    const items = [...pdf.pages];
                    const oldIndex = items.findIndex((item) => item.id === active.id);
                    const newIndex = items.findIndex((item) => item.id === over.id);

                    // If dragging a selected item, move ALL selected items to the new position
                    const currentSelected = selectedIds[activePdfId] || [];
                    if (currentSelected.includes(active.id as string)) {
                        const movingItems = items.filter(p => currentSelected.includes(p.id));
                        const remainingItems = items.filter(p => !currentSelected.includes(p.id));
                        const targetIdx = remainingItems.findIndex(p => p.id === over.id);
                        remainingItems.splice(targetIdx, 0, ...movingItems);
                        return { ...pdf, pages: remainingItems };
                    }

                    return { ...pdf, pages: arrayMove(items, oldIndex, newIndex) };
                });
            });
        }
    };

    const handleRemovePage = (pageId: string) => {
        if (!activePdfId) return;
        setPdfFiles(prevFiles => {
            return prevFiles.map(pdf => {
                if (pdf.id !== activePdfId) return pdf;
                return { ...pdf, pages: pdf.pages.filter(p => p.id !== pageId) };
            });
        });
        setSelectedIds(prev => ({
            ...prev,
            [activePdfId]: (prev[activePdfId] || []).filter(id => id !== pageId)
        }));
    };

    const handleToggleSelect = (pageId: string) => {
        if (!activePdfId) return;
        setSelectedIds(prev => {
            const current = prev[activePdfId] || [];
            return {
                ...prev,
                [activePdfId]: current.includes(pageId) 
                    ? current.filter(id => id !== pageId)
                    : [...current, pageId]
            };
        });
    };

    const handleSelectAll = () => {
        if (!activePdfId) return;
        const activePdf = getActivePdf();
        if (!activePdf) return;
        setSelectedIds(prev => ({
            ...prev,
            [activePdfId]: activePdf.pages.map(p => p.id)
        }));
    };

    const handleClearSelection = () => {
        if (!activePdfId) return;
        setSelectedIds(prev => ({
            ...prev,
            [activePdfId]: []
        }));
    };

    const handleRemoveSelected = () => {
        if (!activePdfId) return;
        const currentSelected = selectedIds[activePdfId] || [];
        if (currentSelected.length === 0) return;
        
        if (window.confirm(`Remove ${currentSelected.length} selected pages?`)) {
            setPdfFiles(prevFiles => {
                return prevFiles.map(pdf => {
                    if (pdf.id !== activePdfId) return pdf;
                    return { ...pdf, pages: pdf.pages.filter(p => !currentSelected.includes(p.id)) };
                });
            });
            setSelectedIds(prev => ({
                ...prev,
                [activePdfId]: []
            }));
        }
    };

    // Copy selected pages to clipboard
    const handleCopyPages = () => {
        if (!activePdfId) return;
        const activePdf = getActivePdf();
        if (!activePdf) return;
        
        const currentSelected = selectedIds[activePdfId] || [];
        if (currentSelected.length === 0) return;

        const pagesToCopy = activePdf.pages.filter(p => currentSelected.includes(p.id));
        setClipboard({
            pages: pagesToCopy.map(p => ({ ...p })), // Deep copy
            sourcePdfId: activePdfId,
            sourcePdfName: activePdf.name,
            isCut: false,
        });
    };

    // Cut selected pages to clipboard
    const handleCutPages = () => {
        if (!activePdfId) return;
        const activePdf = getActivePdf();
        if (!activePdf) return;
        
        const currentSelected = selectedIds[activePdfId] || [];
        if (currentSelected.length === 0) return;

        const pagesToCut = activePdf.pages.filter(p => currentSelected.includes(p.id));
        setClipboard({
            pages: pagesToCut.map(p => ({ ...p })),
            sourcePdfId: activePdfId,
            sourcePdfName: activePdf.name,
            isCut: true,
        });

        // Remove cut pages from source
        setPdfFiles(prevFiles => {
            return prevFiles.map(pdf => {
                if (pdf.id !== activePdfId) return pdf;
                return { ...pdf, pages: pdf.pages.filter(p => !currentSelected.includes(p.id)) };
            });
        });
        setSelectedIds(prev => ({
            ...prev,
            [activePdfId]: []
        }));
    };

    // Paste pages from clipboard
    const handlePastePages = (position?: number) => {
        if (!clipboard || !activePdfId) return;
        const activePdf = getActivePdf();
        if (!activePdf) return;

        const newPages = clipboard.pages.map(p => ({
            ...p,
            id: Math.random().toString(36).substr(2, 9), // New ID for pasted page
            pdfId: activePdfId,
        }));

        setPdfFiles(prevFiles => {
            return prevFiles.map(pdf => {
                if (pdf.id !== activePdfId) return pdf;
                
                const updatedPages = [...pdf.pages];
                const insertAt = position !== undefined ? position : updatedPages.length;
                updatedPages.splice(insertAt, 0, ...newPages);
                
                return { ...pdf, pages: updatedPages };
            });
        });

        setInsertMode(false);
        setInsertPosition(null);
    };

    // Toggle insert mode for selecting paste position
    const handleToggleInsertMode = () => {
        if (!clipboard) return;
        setInsertMode(!insertMode);
        setInsertPosition(null);
    };

    const handleReverse = () => {
        if (!activePdfId) return;
        setPdfFiles(prevFiles => {
            return prevFiles.map(pdf => {
                if (pdf.id !== activePdfId) return pdf;
                return { ...pdf, pages: [...pdf.pages].reverse() };
            });
        });
    };

    const handleReset = async () => {
        if (!activePdfId) return;
        const activePdf = getActivePdf();
        if (!activePdf) return;

        setLoading(true);
        try {
            const buffer = await activePdf.file.arrayBuffer();
            const loadingTask = pdfjsLib.getDocument({ data: buffer });
            const pdf = await loadingTask.promise;

            const pageItems: PageItem[] = [];
            for (let i = 1; i <= pdf.numPages; i++) {
                const page = await pdf.getPage(i);
                const viewport = page.getViewport({ scale: 0.3 });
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
                        canvasUrl: canvas.toDataURL('image/jpeg', 0.8),
                        pdfId: activePdfId,
                        sourceOriginalIndex: i - 1,
                        sourceFile: activePdf.file,
                        sourcePdfName: activePdf.name,
                    });
                }
            }

            setPdfFiles(prevFiles => {
                return prevFiles.map(pdf => {
                    if (pdf.id !== activePdfId) return pdf;
                    return { ...pdf, pages: pageItems };
                });
            });
            setSelectedIds(prev => ({ ...prev, [activePdfId]: [] }));
        } catch (error) {
            console.error("Error resetting PDF:", error);
        } finally {
            setLoading(false);
        }
    };

    // Save individual PDF
    const handleSaveIndividualPdf = async (pdfToSave: PDFFile) => {
        setProcessing(true);
        try {
            // Create new PDF with pages from potentially multiple sources
            const newPdfDoc = await PDFDocument.create();
            
            // Cache loaded PDFs to avoid reloading the same file multiple times
            const pdfCache = new Map<File, PDFDocument>();
            
            // For each page in order, copy from the correct source
            for (const page of pdfToSave.pages) {
                // Use the stored sourceFile directly
                let sourcePdfDoc = pdfCache.get(page.sourceFile);
                
                if (!sourcePdfDoc) {
                    const sourceBuffer = await page.sourceFile.arrayBuffer();
                    sourcePdfDoc = await PDFDocument.load(sourceBuffer);
                    pdfCache.set(page.sourceFile, sourcePdfDoc);
                }
                
                const [copiedPage] = await newPdfDoc.copyPages(sourcePdfDoc, [page.sourceOriginalIndex]);
                newPdfDoc.addPage(copiedPage);
            }

            const pdfBytes = await newPdfDoc.save();
            const tempFile = new File([pdfBytes], 'temp.pdf', { type: 'application/pdf' });
            const bytesWithProducer = await setPdfMetadata(tempFile, { producer: getDefaultPdfProducer(), creator: getDefaultPdfProducer() });
            const blob = new Blob([bytesWithProducer], { type: 'application/pdf' });
            const url = URL.createObjectURL(blob);
            
            const link = document.createElement('a');
            link.href = url;
            link.download = `reorganized_${pdfToSave.name}`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
        } catch (error) {
            console.error("Error saving PDF:", error);
            alert("Failed to save PDF.");
        } finally {
            setProcessing(false);
        }
    };

    // Save all PDFs as ZIP
    const handleSaveAllAsZip = async () => {
        if (pdfFiles.length === 0) return;
        
        setProcessing(true);
        try {
            const zip = new JSZip();

            for (const pdfToSave of pdfFiles) {
                if (pdfToSave.pages.length === 0) continue;

                const newPdfDoc = await PDFDocument.create();
                
                // Cache loaded PDFs to avoid reloading the same file multiple times
                const pdfCache = new Map<File, PDFDocument>();
                
                for (const page of pdfToSave.pages) {
                    // Use the stored sourceFile directly
                    let sourcePdfDoc = pdfCache.get(page.sourceFile);
                    
                    if (!sourcePdfDoc) {
                        const sourceBuffer = await page.sourceFile.arrayBuffer();
                        sourcePdfDoc = await PDFDocument.load(sourceBuffer);
                        pdfCache.set(page.sourceFile, sourcePdfDoc);
                    }
                    
                    const [copiedPage] = await newPdfDoc.copyPages(sourcePdfDoc, [page.sourceOriginalIndex]);
                    newPdfDoc.addPage(copiedPage);
                }

                const pdfBytes = await newPdfDoc.save();
                const tempFile = new File([pdfBytes], 'temp.pdf', { type: 'application/pdf' });
                const bytesWithProducer = await setPdfMetadata(tempFile, { producer: getDefaultPdfProducer(), creator: getDefaultPdfProducer() });
                
                zip.file(`reorganized_${pdfToSave.name}`, bytesWithProducer);
            }

            const zipBlob = await zip.generateAsync({ type: 'blob' });
            const url = URL.createObjectURL(zipBlob);
            
            const link = document.createElement('a');
            link.href = url;
            link.download = 'reorganized_pdfs.zip';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
        } catch (error) {
            console.error("Error creating ZIP:", error);
            alert("Failed to create ZIP file.");
        } finally {
            setProcessing(false);
        }
    };

    // Preview in browser
    const handlePreviewInBrowser = async () => {
        const activePdf = getActivePdf();
        if (!activePdf || activePdf.pages.length === 0) return;

        setProcessing(true);
        try {
            const newPdfDoc = await PDFDocument.create();
            
            // Cache loaded PDFs to avoid reloading the same file multiple times
            const pdfCache = new Map<File, PDFDocument>();
            
            for (const page of activePdf.pages) {
                // Use the stored sourceFile directly
                let sourcePdfDoc = pdfCache.get(page.sourceFile);
                
                if (!sourcePdfDoc) {
                    const sourceBuffer = await page.sourceFile.arrayBuffer();
                    sourcePdfDoc = await PDFDocument.load(sourceBuffer);
                    pdfCache.set(page.sourceFile, sourcePdfDoc);
                }
                
                const [copiedPage] = await newPdfDoc.copyPages(sourcePdfDoc, [page.sourceOriginalIndex]);
                newPdfDoc.addPage(copiedPage);
            }

            const pdfBytes = await newPdfDoc.save();
            const blob = new Blob([pdfBytes], { type: 'application/pdf' });
            const url = URL.createObjectURL(blob);
            window.open(url, '_blank');
        } catch (error) {
            console.error("Error previewing PDF:", error);
            alert("Failed to preview PDF.");
        } finally {
            setProcessing(false);
        }
    };

    const activePdf = getActivePdf();
    const currentSelected = activePdfId ? (selectedIds[activePdfId] || []) : [];

    // Initial upload screen
    if (pdfFiles.length === 0) {
        return (
            <div className="flex-1 flex flex-col items-center justify-start p-6 sm:p-12 pt-20 overflow-y-auto bg-slate-50/30 dark:bg-transparent transition-colors">
                <div className="w-full max-w-4xl space-y-12">
                    <ToolInitialHeader
                        title={t('Reorganize PDF')}
                        subtitle={t('reorganize_tool.subtitle')}
                        icon={Layout}
                        shareTitle={`${t("Reorganize & Reorder PDF Title")} | PDFZaf - PDF Tools`}
                    />

                    <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] shadow-2xl shadow-indigo-100 dark:shadow-none border border-slate-100 dark:border-slate-700 p-8 sm:p-12 transition-all">
                        <FileUploader
                            onFilesSelected={handleFilesSelected}
                            title={t('reorganize_tool.upload_title')}
                            subtitle="Select one or more PDF documents to reorganize"
                            allowMultiple={true}
                        />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                        <div className="flex flex-col items-center text-center p-4">
                            <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center mb-4"><FileStack size={24} /></div>
                            <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">Multi-PDF Support</h4>
                            <p className="text-xs text-slate-400">Open multiple PDFs and work with them simultaneously</p>
                        </div>
                        <div className="flex flex-col items-center text-center p-4">
                            <div className="w-12 h-12 bg-sky-50 text-sky-600 rounded-2xl flex items-center justify-center mb-4"><Copy size={24} /></div>
                            <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">Copy & Paste Pages</h4>
                            <p className="text-xs text-slate-400">Copy pages from one PDF and paste them into another</p>
                        </div>
                        <div className="flex flex-col items-center text-center p-4">
                            <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mb-4"><FolderArchive size={24} /></div>
                            <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">ZIP Download</h4>
                            <p className="text-xs text-slate-400">Download all reorganized PDFs as a single ZIP file</p>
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
                    }}
                />
            </div>
        );
    }

    return (
        <div className="flex-1 flex flex-col h-full overflow-hidden">
            {/* Hidden file input for adding more PDFs */}
            <input
                ref={fileInputRef}
                type="file"
                accept=".pdf"
                multiple
                onChange={handleFileInputChange}
                className="hidden"
            />

            {/* Header Controls */}
            <div className="sticky top-0 z-30 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-slate-200 dark:border-slate-700 p-4 md:px-8">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1">
                        <h1 className="text-xl font-bold text-slate-800 dark:text-slate-100">Reorganize PDF</h1>
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-widest">
                            {pdfFiles.length} PDF{pdfFiles.length > 1 ? 's' : ''} loaded • {activePdf ? activePdf.pages.length : 0} Pages
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {/* Add More PDFs */}
                        <button
                            onClick={handleAddMoreFiles}
                            disabled={processing || loading}
                            className="px-4 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 transition-colors flex items-center gap-2 border border-indigo-100 dark:border-indigo-800"
                        >
                            <Plus size={18} />
                            <span className="hidden sm:inline">Add PDF</span>
                        </button>

                        {/* Copy Button */}
                        {currentSelected.length > 0 && (
                            <button
                                onClick={handleCopyPages}
                                className="px-4 py-2 rounded-xl bg-sky-50 dark:bg-sky-900/20 text-sky-600 dark:text-sky-400 hover:bg-sky-100 transition-colors flex items-center gap-2 border border-sky-100 dark:border-sky-800"
                            >
                                <Copy size={18} />
                                <span className="hidden sm:inline">Copy</span> ({currentSelected.length})
                            </button>
                        )}

                        {/* Cut Button */}
                        {currentSelected.length > 0 && (
                            <button
                                onClick={handleCutPages}
                                className="px-4 py-2 rounded-xl bg-orange-50 dark:bg-orange-900/20 text-orange-600 dark:text-orange-400 hover:bg-orange-100 transition-colors flex items-center gap-2 border border-orange-100 dark:border-orange-800"
                            >
                                <Trash2 size={18} />
                                <span className="hidden sm:inline">Cut</span>
                            </button>
                        )}

                        {/* Paste Button */}
                        {clipboard && (
                            <div className="flex items-center gap-1">
                                <button
                                    onClick={() => handlePastePages()}
                                    className="px-4 py-2 rounded-l-xl bg-violet-50 dark:bg-violet-900/20 text-violet-600 dark:text-violet-400 hover:bg-violet-100 transition-colors flex items-center gap-2 border border-violet-100 dark:border-violet-800"
                                >
                                    <ClipboardPaste size={18} />
                                    <span className="hidden sm:inline">Paste</span> ({clipboard.pages.length})
                                </button>
                                <button
                                    onClick={handleToggleInsertMode}
                                    className={`px-3 py-2 rounded-r-xl transition-colors flex items-center gap-2 border ${
                                        insertMode 
                                            ? 'bg-violet-600 text-white border-violet-600' 
                                            : 'bg-violet-50 dark:bg-violet-900/20 text-violet-600 dark:text-violet-400 border-violet-100 dark:border-violet-800 hover:bg-violet-100'
                                    }`}
                                    title="Choose insert position"
                                >
                                    <ChevronRight size={18} />
                                </button>
                            </div>
                        )}

                        {/* Remove Selected */}
                        {currentSelected.length > 0 && (
                            <button
                                onClick={handleRemoveSelected}
                                className="px-4 py-2 rounded-xl bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 hover:bg-rose-100 transition-colors flex items-center gap-2 border border-rose-100 dark:border-rose-800"
                            >
                                <Trash2 size={18} />
                                <span className="hidden sm:inline">Delete</span>
                            </button>
                        )}

                        {/* Reverse */}
                        <button
                            onClick={handleReverse}
                            disabled={processing}
                            className="px-4 py-2 rounded-xl bg-orange-50 dark:bg-orange-900/20 text-orange-600 dark:text-orange-400 hover:bg-orange-100 transition-colors flex items-center gap-2 border border-orange-100 dark:border-orange-800"
                        >
                            <ArrowUpDown size={18} />
                            <span className="hidden sm:inline">Reverse</span>
                        </button>

                        {/* Preview */}
                        <button
                            onClick={handlePreviewInBrowser}
                            disabled={processing || !activePdf}
                            className="px-4 py-2 rounded-xl bg-sky-50 dark:bg-sky-900/20 text-sky-600 dark:text-sky-400 hover:bg-sky-100 transition-colors flex items-center gap-2 border border-sky-100 dark:border-sky-800"
                        >
                            <Eye size={18} />
                            <span className="hidden sm:inline">Preview</span>
                        </button>

                        {/* Reset */}
                        <button
                            onClick={handleReset}
                            disabled={processing}
                            className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors flex items-center gap-2 border border-slate-200 dark:border-slate-700"
                        >
                            <RotateCw size={18} className={loading ? 'animate-spin' : ''} />
                            <span className="hidden sm:inline">Reset</span>
                        </button>

                        {/* Save Current PDF */}
                        {activePdf && (
                            <button
                                onClick={() => handleSaveIndividualPdf(activePdf)}
                                disabled={processing || activePdf.pages.length === 0}
                                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold shadow-lg shadow-indigo-600/20 transition-all flex items-center gap-2 disabled:bg-indigo-400 active:scale-95"
                            >
                                {processing ? <Loader2 className="animate-spin" size={18} /> : <Download size={18} />}
                                <span className="hidden sm:inline">Save PDF</span>
                            </button>
                        )}

                        {/* Save All as ZIP */}
                        {pdfFiles.length > 1 && (
                            <button
                                onClick={handleSaveAllAsZip}
                                disabled={processing}
                                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold shadow-lg shadow-emerald-600/20 transition-all flex items-center gap-2 disabled:bg-emerald-400 active:scale-95"
                            >
                                {processing ? <Loader2 className="animate-spin" size={18} /> : <FolderArchive size={18} />}
                                <span className="hidden sm:inline">Download ZIP</span>
                            </button>
                        )}

                        {/* Close All */}
                        <button
                            onClick={() => {
                                setPdfFiles([]);
                                setActivePdfId(null);
                                setSelectedIds({});
                                setClipboard(null);
                            }}
                            className="px-4 py-2 rounded-xl bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/30 transition-colors flex items-center gap-2 border border-rose-100 dark:border-rose-800 font-bold"
                        >
                            <X size={18} />
                            <span className="hidden sm:inline">Close All</span>
                        </button>
                    </div>
                </div>

                {/* PDF Tabs */}
                <div className="mt-4 flex items-center gap-2 overflow-x-auto pb-2">
                    {pdfFiles.map((pdf, index) => {
                        const color = PDF_COLORS[pdf.colorIndex];
                        const isActive = pdf.id === activePdfId;
                        return (
                            <div 
                                key={pdf.id}
                                className={`flex items-center gap-2 px-4 py-2 rounded-xl cursor-pointer transition-all border-2 min-w-[150px] max-w-[250px] ${
                                    isActive 
                                        ? `${color.light} ${color.border}` 
                                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:border-slate-300'
                                }`}
                                onClick={() => setActivePdfId(pdf.id)}
                            >
                                <div className={`w-3 h-3 rounded-full ${color.bg} flex-shrink-0`} />
                                <span className={`text-sm font-bold truncate ${isActive ? color.text : 'text-slate-600 dark:text-slate-300'}`}>
                                    {pdf.name}
                                </span>
                                <span className="text-xs text-slate-400 flex-shrink-0">
                                    ({pdf.pages.length})
                                </span>
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        handleRemovePdf(pdf.id);
                                    }}
                                    className="ml-auto p-1 hover:bg-rose-100 dark:hover:bg-rose-900/30 rounded-md text-rose-500 transition-colors flex-shrink-0"
                                >
                                    <X size={14} />
                                </button>
                            </div>
                        );
                    })}
                </div>

                {/* Clipboard indicator */}
                {clipboard && (
                    <div className="mt-2 flex items-center gap-2 px-4 py-2 bg-violet-50 dark:bg-violet-900/20 rounded-xl border border-violet-200 dark:border-violet-800">
                        <ClipboardPaste size={16} className="text-violet-600 dark:text-violet-400" />
                        <span className="text-sm font-bold text-violet-600 dark:text-violet-400">
                            Clipboard: {clipboard.pages.length} page{clipboard.pages.length > 1 ? 's' : ''} from "{clipboard.sourcePdfName}"
                            {clipboard.isCut ? ' (cut)' : ' (copied)'}
                        </span>
                        <button
                            onClick={() => setClipboard(null)}
                            className="ml-auto p-1 hover:bg-violet-100 dark:hover:bg-violet-900/30 rounded-md text-violet-500"
                        >
                            <X size={14} />
                        </button>
                    </div>
                )}

                {/* Insert Mode indicator */}
                {insertMode && (
                    <div className="mt-2 flex items-center gap-2 px-4 py-2 bg-amber-50 dark:bg-amber-900/20 rounded-xl border border-amber-200 dark:border-amber-800">
                        <ChevronRight size={16} className="text-amber-600 dark:text-amber-400" />
                        <span className="text-sm font-bold text-amber-600 dark:text-amber-400">
                            Insert Mode: Click between pages to insert clipboard content
                        </span>
                        <button
                            onClick={() => setInsertMode(false)}
                            className="ml-auto p-1 hover:bg-amber-100 dark:hover:bg-amber-900/30 rounded-md text-amber-500"
                        >
                            <X size={14} />
                        </button>
                    </div>
                )}
            </div>

            <div className="flex-1 overflow-y-auto p-4 md:p-8 bg-slate-50/50 dark:bg-transparent">
                {/* Bulk Selection Controls */}
                {!loading && activePdf && activePdf.pages.length > 0 && (
                    <div className="flex items-center justify-between bg-white dark:bg-slate-800 p-2 pl-4 pr-2 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm mb-8">
                        <div className="flex items-center gap-4 text-xs font-bold uppercase tracking-widest text-slate-400">
                            Selection
                            <div className="flex bg-slate-100 dark:bg-slate-900 rounded-lg p-1">
                                <button onClick={handleSelectAll} className="px-4 py-1.5 hover:bg-white dark:hover:bg-slate-800 rounded-md text-indigo-600 transition-all">All</button>
                                <button onClick={handleClearSelection} className="px-4 py-1.5 hover:bg-white dark:hover:bg-slate-800 rounded-md text-slate-600 dark:text-slate-400 transition-all">None</button>
                            </div>
                        </div>
                        <div className="hidden md:flex items-center gap-2 text-[10px] font-black uppercase text-indigo-500/60 bg-indigo-50 dark:bg-indigo-900/20 px-4 py-2 rounded-xl">
                            <MousePointer2 size={14} />
                            <span>Drag pages to reorder • Copy pages between PDFs</span>
                        </div>
                    </div>
                )}

                {loading ? (
                    <div className="flex flex-col items-center justify-center py-24 bg-white dark:bg-slate-800 rounded-[2.5rem] border border-dashed border-slate-200 dark:border-slate-700">
                        <Loader2 className="animate-spin text-indigo-500 mb-4" size={56} />
                        <p className="text-slate-500 dark:text-slate-400 font-bold text-xl">Generating Previews...</p>
                        <p className="text-slate-400 text-sm mt-2">Processing your document locally</p>
                    </div>
                ) : activePdf ? (
                    <div className="min-h-[500px]">
                        <DndContext
                            sensors={sensors}
                            collisionDetection={closestCenter}
                            onDragStart={handleDragStart}
                            onDragEnd={handleDragEnd}
                        >
                            <SortableContext
                                items={activePdf.pages.map(p => p.id)}
                                strategy={rectSortingStrategy}
                            >
                                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 2xl:grid-cols-10 gap-6 pb-20">
                                    {activePdf.pages.map((page, index) => {
                                        const color = PDF_COLORS[activePdf.colorIndex];
                                        // Check if page came from a different PDF by comparing source name
                                        const isFromDifferentPdf = page.sourcePdfName !== activePdf.name;
                                        
                                        return (
                                            <React.Fragment key={page.id}>
                                                {/* Insert position indicator */}
                                                {insertMode && index === 0 && (
                                                    <InsertPositionIndicator 
                                                        position={0} 
                                                        onInsert={() => handlePastePages(0)} 
                                                    />
                                                )}
                                                
                                                <SortablePage
                                                    page={page}
                                                    isSelected={currentSelected.includes(page.id)}
                                                    onRemove={handleRemovePage}
                                                    onToggleSelect={handleToggleSelect}
                                                    onPreview={(p) => {
                                                        // Use the stored sourceFile directly
                                                        setPreviewPage({ page: p, file: p.sourceFile });
                                                    }}
                                                    colorClass={color.border}
                                                    showSourceBadge={isFromDifferentPdf}
                                                    sourcePdfName={page.sourcePdfName}
                                                />
                                                
                                                {/* Insert position indicator after each page */}
                                                {insertMode && (
                                                    <InsertPositionIndicator 
                                                        position={index + 1} 
                                                        onInsert={() => handlePastePages(index + 1)} 
                                                    />
                                                )}
                                            </React.Fragment>
                                        );
                                    })}
                                </div>
                            </SortableContext>
                        </DndContext>

                        {previewPage && (
                            <PreviewModal
                                file={previewPage.file}
                                pageIndex={previewPage.page.sourceOriginalIndex}
                                onClose={() => setPreviewPage(null)}
                            />
                        )}

                        {activePdf.pages.length === 0 && (
                            <div className="flex flex-col items-center justify-center py-32 text-slate-400 animate-in fade-in zoom-in-95">
                                <div className="mb-6 p-10 bg-slate-100 dark:bg-slate-800/50 rounded-full">
                                    <Trash2 size={80} className="opacity-10" />
                                </div>
                                <h3 className="text-2xl font-black text-slate-800 dark:text-white mb-2">Document Empty</h3>
                                <p className="text-slate-500 mb-6">All pages have been removed from this document</p>
                                <button
                                    onClick={handleReset}
                                    className="px-8 py-3 bg-indigo-600 text-white rounded-2xl font-black shadow-xl shadow-indigo-600/20 hover:bg-indigo-700 transition-all active:scale-95"
                                >
                                    Restore All Pages
                                </button>
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="flex flex-col items-center justify-center py-32 text-slate-400">
                        <p className="text-slate-500">Select a PDF from the tabs above</p>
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
                }}
            />
        </div>
    );
};
