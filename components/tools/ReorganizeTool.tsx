import React, { useState, useEffect, useRef } from 'react';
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
    verticalListSortingStrategy,
    rectSortingStrategy,
    useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import * as pdfjsLib from 'pdfjs-dist';
import { FileUploader } from '../FileUploader';
import { UploadedFile } from '../../types';
import { reorderPdfPages } from '../../services/pdfService';
import { Loader2, Download, Trash2, GripVertical, RotateCw } from 'lucide-react';

// Set worker
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://esm.sh/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';

interface PageItem {
    id: string; // original index as string
    originalIndex: number;
    canvasUrl: string;
}

interface SortablePageProps {
    page: PageItem;
    onRemove: (id: string) => void;
}

const SortablePage: React.FC<SortablePageProps> = ({ page, onRemove }) => {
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
            className={`relative group bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden transition-shadow hover:shadow-md ${isDragging ? 'ring-2 ring-indigo-500 shadow-xl scale-105' : ''}`}
        >
            <div className="absolute top-2 left-2 z-10 opacity-0 group-hover:opacity-100 transition-opacity">
                <div {...attributes} {...listeners} className="p-1.5 bg-white/90 dark:bg-slate-800/90 rounded-md shadow-sm border border-slate-200 dark:border-slate-700 cursor-grab active:cursor-grabbing text-slate-500 hover:text-indigo-600 transition-colors">
                    <GripVertical size={16} />
                </div>
            </div>

            <div className="absolute top-2 right-2 z-10 opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                    onClick={() => onRemove(page.id)}
                    className="p-1.5 bg-white/90 dark:bg-slate-800/90 rounded-md shadow-sm border border-slate-200 dark:border-slate-700 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/40 transition-colors"
                >
                    <Trash2 size={16} />
                </button>
            </div>

            <div className="p-3">
                <div className="aspect-[3/4] bg-slate-50 dark:bg-slate-900 rounded-lg overflow-hidden flex items-center justify-center border border-slate-100 dark:border-slate-800">
                    <img src={page.canvasUrl} alt={`Page ${page.originalIndex + 1}`} className="max-w-full max-h-full object-contain shadow-sm" />
                </div>
                <div className="mt-2 text-center text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Page {page.originalIndex + 1}
                </div>
            </div>

            {/* Drag overlay trigger for mobile or easier targeting */}
            <div {...attributes} {...listeners} className="absolute inset-x-0 bottom-0 h-8 cursor-grab flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-gradient-to-t from-slate-100/50 dark:from-slate-900/50 to-transparent">
                <div className="w-8 h-1 bg-slate-300 dark:bg-slate-600 rounded-full"></div>
            </div>
        </div>
    );
};

export const ReorganizeTool = () => {
    const [file, setFile] = useState<UploadedFile | null>(null);
    const [pages, setPages] = useState<PageItem[]>([]);
    const [loading, setLoading] = useState(false);
    const [processing, setProcessing] = useState(false);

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

        if (active.id !== over.id) {
            setPages((items) => {
                const oldIndex = items.findIndex((item) => item.id === active.id);
                const newIndex = items.findIndex((item) => item.id === over.id);
                return arrayMove(items, oldIndex, newIndex);
            });
        }
    };

    const handleRemove = (id: string) => {
        setPages(pages.filter(p => p.id !== id));
    };

    const handleSave = async () => {
        if (!file || pages.length === 0) return;

        setProcessing(true);
        try {
            const newOrder = pages.map(p => p.originalIndex);
            const resultBytes = await reorderPdfPages(file.file, newOrder);

            const blob = new Blob([resultBytes], { type: 'application/pdf' });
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

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                    <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100">Reorganize PDF</h2>
                    <p className="text-slate-500 dark:text-slate-400">Drag and drop pages to change their order or remove them.</p>
                </div>

                {file && pages.length > 0 && (
                    <div className="flex items-center gap-2">
                        <button
                            onClick={handleReset}
                            disabled={processing}
                            className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors flex items-center gap-2 border border-slate-200 dark:border-slate-700"
                        >
                            <RotateCw size={18} className={loading ? 'animate-spin' : ''} />
                            Reset
                        </button>
                        <button
                            onClick={handleSave}
                            disabled={processing}
                            className="px-6 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-semibold shadow-lg shadow-indigo-200 dark:shadow-none transition-all flex items-center gap-2 disabled:bg-indigo-400"
                        >
                            {processing ? <Loader2 className="animate-spin" size={18} /> : <Download size={18} />}
                            Save & Download
                        </button>
                    </div>
                )}
            </div>

            {!file ? (
                <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 p-8 transition-colors">
                    <FileUploader
                        onFilesSelected={handleFileSelected}
                        title="Upload PDF to reorganize"
                        subtitle="Drag and drop or click to select"
                        allowMultiple={false}
                    />
                </div>
            ) : (
                <div className="space-y-4">
                    {loading ? (
                        <div className="flex flex-col items-center justify-center py-24 bg-white dark:bg-slate-800 rounded-3xl border border-dashed border-slate-200 dark:border-slate-700">
                            <Loader2 className="animate-spin text-indigo-500 mb-4" size={48} />
                            <p className="text-slate-500 dark:text-slate-400 font-medium">Generating thumbnails...</p>
                        </div>
                    ) : (
                        <div className="bg-slate-100/50 dark:bg-slate-900/50 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 min-h-[400px]">
                            <DndContext
                                sensors={sensors}
                                collisionDetection={closestCenter}
                                onDragEnd={handleDragEnd}
                            >
                                <SortableContext
                                    items={pages.map(p => p.id)}
                                    strategy={rectSortingStrategy}
                                >
                                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-6">
                                        {pages.map((page) => (
                                            <SortablePage key={page.id} page={page} onRemove={handleRemove} />
                                        ))}
                                    </div>
                                </SortableContext>
                            </DndContext>

                            {pages.length === 0 && (
                                <div className="flex flex-col items-center justify-center py-20 text-slate-400">
                                    <div className="mb-4 p-4 bg-slate-50 dark:bg-slate-800 rounded-full">
                                        <Trash2 size={48} />
                                    </div>
                                    <p>All pages removed. Reset to restore.</p>
                                </div>
                            )}
                        </div>
                    )}

                    <div className="flex items-center justify-between p-4 bg-indigo-50 dark:bg-indigo-900/30 rounded-2xl border border-indigo-100 dark:border-indigo-800">
                        <div className="flex items-center gap-3 text-indigo-700 dark:text-indigo-300">
                            <Info size={20} />
                            <p className="text-sm font-medium">Original File: <span className="font-bold">{file.name}</span> ({pages.length} pages currently)</p>
                        </div>
                        <button onClick={() => setFile(null)} className="text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 text-sm font-bold">Change File</button>
                    </div>
                </div>
            )}
        </div>
    );
};

const Info = ({ size, className }: { size: number, className?: string }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
        <circle cx="12" cy="12" r="10" /><path d="M12 16v-4" /><path d="M12 8h.01" />
    </svg>
);
