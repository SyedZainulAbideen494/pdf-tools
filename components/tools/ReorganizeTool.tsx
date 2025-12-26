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
import { FileUploader } from '../FileUploader';
import { UploadedFile } from '../../types';
import { reorderPdfPages } from '../../services/pdfService';
import { Loader2, Download, Trash2, GripVertical, RotateCw, CheckCircle2, Circle, MousePointer2, Maximize2, ZoomIn, ZoomOut, X, Layout, Grip } from 'lucide-react';
import { GoogleAd } from '../GoogleAd';
import { ToolInitialHeader } from '../ToolInitialHeader';
import { EthicalGuidelinesWarning } from '../EthicalGuidelinesWarning';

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

export const ReorganizeTool = () => {
    const { t } = useTranslation();
    const [file, setFile] = useState<UploadedFile | null>(null);
    const [pages, setPages] = useState<PageItem[]>([]);
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [loading, setLoading] = useState(false);
    const [processing, setProcessing] = useState(false);
    const [previewPage, setPreviewPage] = useState<PageItem | null>(null);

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
        setLoading(true);
        setFile(uploadedFile);
        setPages([]);
        setSelectedIds([]);

        try {
            const arrayBuffer = await uploadedFile.file.arrayBuffer();
            const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
            const pdf = await loadingTask.promise;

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
                        id: i.toString(),
                        originalIndex: i - 1,
                        canvasUrl: canvas.toDataURL('image/jpeg', 0.8)
                    });
                }
            }

            setPages(pageItems);
        } catch (error) {
            console.error("Error loading PDF:", error);
            alert("Failed to load PDF.");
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
        try {
            const newOrder = pages.map(p => p.originalIndex);
            const resultBytes = await reorderPdfPages(file.file, newOrder);

            const blob = new Blob([resultBytes as any], { type: 'application/pdf' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `reorganized_${file.name}`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);

            alert("PDF reorganized successfully!");
        } catch (e) {
            console.error(e);
            alert("Failed to reorganize PDF.");
        } finally {
            setProcessing(false);
        }
    };

    const handleReset = () => {
        if (file) {
            loadFile(file);
        }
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

                    <EthicalGuidelinesWarning toolId="scramble" />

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

                    {import.meta.env.VITE_GOOGLE_ADSENSE_SLOT_FOOTER && (
                        <div className="pt-8 border-t border-slate-100 dark:border-slate-800">
                            <GoogleAd slot={import.meta.env.VITE_GOOGLE_ADSENSE_SLOT_FOOTER} format="horizontal" />
                        </div>
                    )}
                </div>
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
                    <button
                        onClick={handleReset}
                        disabled={processing}
                        className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors flex items-center gap-2 border border-slate-200 dark:border-slate-700"
                    >
                        <RotateCw size={18} className={loading ? 'animate-spin' : ''} />
                        <span className="hidden sm:inline">{t('reorganize_tool.reset_order')}</span>
                    </button>
                    <button
                        onClick={handleSave}
                        disabled={processing || pages.length === 0}
                        className="px-6 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold shadow-lg shadow-indigo-600/20 transition-all flex items-center gap-2 disabled:bg-indigo-400 active:scale-95"
                    >
                        {processing ? <Loader2 className="animate-spin" size={18} /> : <Download size={18} />}
                        {t('reorganize_tool.download_pdf')}
                    </button>
                    <button
                        onClick={() => setFile(null)}
                        className="p-2 text-slate-400 hover:text-rose-500 transition-colors"
                        title="Close File"
                    >
                        <X size={20} />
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
        </div>
    );
};
