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
import { modifyPdfPages } from '../../services/pdfService';
import {
  Loader2,
  Download,
  Trash2,
  RotateCw,
  RotateCcw,
  CheckCircle2,
  Circle,
  MousePointer2,
  Maximize2,
  ZoomIn,
  ZoomOut,
  X,
  RefreshCw,
  GripVertical,
  FlipHorizontal,
  Check,
  Eye,
  Wand2,
  FlipVertical,
  FileX,
  Maximize,
  Minimize
} from 'lucide-react';
import { GoogleAd } from '../GoogleAd';
import { ToolInitialHeader } from '../ToolInitialHeader';

// Set worker - use local worker for PWA support
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

interface PageItem {
  id: string; // original index as string or unique id
  originalIndex: number;
  canvasUrl: string;
  rotation: number;
  mirrored: boolean;
  mirroredV: boolean;
  noTransition?: boolean; // Flag to disable CSS transition temporarily
  autoCorrected?: boolean; // Flag to indicate page was auto-corrected by OCR
  manuallyFixed?: boolean; // Flag to indicate page was manually corrected by user
  ocrConfidence?: number; // OCR confidence score (0-100)
}

interface RotatePageProps {
  page: PageItem;
  isSelected: boolean;
  onRotate: (id: string, degrees: number) => void;
  onMirror: (id: string) => void;
  onMirrorV: (id: string) => void;
  onRemove: (id: string) => void;
  onToggleSelect: (id: string) => void;
  onPreview: (page: PageItem) => void;
  ocrProcessing: boolean;
  ocrProgress: { current: number; total: number };
}

const RotatePage: React.FC<RotatePageProps> = ({ page, isSelected, onRotate, onMirror, onMirrorV, onRemove, onToggleSelect, onPreview, ocrProcessing, ocrProgress }) => {
  const { t } = useTranslation();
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
                ${page.autoCorrected ? 'border-emerald-500' : isSelected ? 'border-indigo-500 ring-2 ring-indigo-500/20' : 'border-slate-200 dark:border-slate-700'}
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
          onClick={(e) => {
            e.stopPropagation();
            onRemove(page.id);
          }}
          className="p-1.5 bg-white/90 dark:bg-slate-800/90 rounded-md shadow-sm border border-slate-200 dark:border-slate-700 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/40 transition-colors"
          title="Remove page"
        >
          <Trash2 size={16} />
        </button>
      </div>

      {/* Preview Button */}
      <div className="absolute bottom-10 right-2 z-10 opacity-0 group-hover:opacity-100 transition-opacity">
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

      {/* Rotate CCW Button (Floating Middle Left) */}
      <div className="absolute top-1/2 -translate-y-1/2 left-2 z-10 opacity-0 group-hover:opacity-100 transition-opacity">
        <button
          onClick={(e) => {
            e.stopPropagation();
            onRotate(page.id, -90);
          }}
          className="p-1.5 bg-indigo-600 text-white rounded-md shadow-lg border border-indigo-700 hover:bg-indigo-700 transition-colors"
          title="Rotate 90° Counter-Clockwise"
        >
          <RotateCcw size={16} />
        </button>
      </div>

      {/* Rotate CW Button (Floating Middle Right) */}
      <div className="absolute top-1/2 -translate-y-1/2 right-2 z-10 opacity-0 group-hover:opacity-100 transition-opacity">
        <button
          onClick={(e) => {
            e.stopPropagation();
            onRotate(page.id, 90);
          }}
          className="p-1.5 bg-indigo-600 text-white rounded-md shadow-lg border border-indigo-700 hover:bg-indigo-700 transition-colors"
          title="Rotate 90° Clockwise"
        >
          <RotateCw size={16} />
        </button>
      </div>

      {/* Page Content */}
      <div
        className="p-3 cursor-pointer"
        onClick={() => onToggleSelect(page.id)}
      >
        <div className="aspect-[3/4] bg-slate-50 dark:bg-slate-900 rounded-lg flex items-center justify-center border border-slate-100 dark:border-slate-800 relative" style={{ overflow: 'visible' }}>
          <div className="w-full h-full flex items-center justify-center" style={{ overflow: 'hidden' }}>
            <img
              src={page.canvasUrl}
              alt={`Page ${page.originalIndex + 1}`}
              className={`object-contain shadow-sm ${page.noTransition ? '' : 'transition-transform duration-300'}`}
              style={{
                transform: `rotate(${page.rotation}deg) scale(${page.mirrored ? -1 : 1}, ${page.mirroredV ? -1 : 1})`,
                maxWidth: page.rotation % 180 === 0 ? '100%' : '141%',
                maxHeight: page.rotation % 180 === 0 ? '100%' : '141%'
              }}
            />
          </div>
          {isSelected && (
            <div className="absolute inset-0 bg-indigo-600/10 flex items-center justify-center pointer-events-none">
              <div className="bg-indigo-600 text-white rounded-full p-2 shadow-lg scale-110">
                <CheckCircle2 size={24} />
              </div>
            </div>
          )}
          {page.rotation !== 0 && (
            <div className="absolute bottom-2 left-2 bg-indigo-600 text-white text-[10px] px-2 py-0.5 rounded-full font-bold">
              {page.rotation}°
            </div>
          )}
          {page.autoCorrected && (
            <div className="absolute top-2 left-2 bg-emerald-500 text-white text-[9px] px-2 py-0.5 rounded-full font-bold shadow-lg flex items-center gap-1 z-20">
              <Wand2 size={9} />
              AUTO-FIXED
            </div>
          )}
          {page.manuallyFixed && !page.autoCorrected && (
            <div className="absolute top-2 left-2 bg-blue-500 text-white text-[9px] px-2 py-0.5 rounded-full font-bold shadow-lg flex items-center gap-1 z-20">
              <svg className="w-2 h-2" fill="currentColor" viewBox="0 0 20 20">
                <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
              </svg>
              MANUAL
            </div>
          )}
          {page.ocrConfidence !== undefined && (
            <div className={`absolute bottom-2 right-2 text-white text-[9px] px-2 py-0.5 rounded-full font-bold shadow-sm ${page.ocrConfidence >= 80 ? 'bg-emerald-600' :
              page.ocrConfidence >= 60 ? 'bg-amber-500' :
                'bg-rose-500'
              }`}>
              {page.ocrConfidence.toFixed(0)}%
            </div>
          )}
          {/* OCR Processing Animation */}
          {ocrProcessing && ocrProgress.current === page.originalIndex + 1 && (
            <div className="absolute inset-0 bg-purple-600/20 backdrop-blur-[2px] flex items-center justify-center pointer-events-none animate-pulse">
              <div className="bg-purple-600 text-white rounded-lg px-3 py-2 shadow-2xl flex flex-col items-center gap-1">
                <Loader2 size={24} className="animate-spin" />
                <span className="text-[10px] font-bold">ANALYZING...</span>
              </div>
              {/* Scanning line animation */}
              <div className="absolute inset-0 overflow-hidden">
                <div className="absolute w-full h-1 bg-gradient-to-r from-transparent via-purple-400 to-transparent animate-scan"></div>
              </div>
            </div>
          )}
        </div>
        <div className={`mt-2 text-center text-xs font-bold transition-colors ${isSelected ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-500 dark:text-slate-400'}`}>
          Page {page.originalIndex + 1}
        </div>
      </div>

      {/* Bottom Quick Rotation Controls */}
      <div className="absolute inset-x-0 bottom-0 px-2 py-1.5 bg-slate-50/90 dark:bg-slate-900/90 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center opacity-0 group-hover:opacity-100 transition-opacity">
        <button
          onClick={(e) => {
            e.stopPropagation();
            onRotate(page.id, -90);
          }}
          className="p-1 text-slate-500 hover:text-indigo-600 transition-colors"
          title="Rotate Counter-Clockwise"
        >
          <RotateCcw size={14} />
        </button>
        <div className="flex gap-1">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onMirror(page.id);
            }}
            className={`p-1 transition-colors ${page.mirrored ? 'text-indigo-600 bg-indigo-50 dark:bg-indigo-900/30 rounded' : 'text-slate-400 hover:text-indigo-600'}`}
            title={t("rotate_tool.mirror_individual")}
          >
            <FlipHorizontal size={14} />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onMirrorV(page.id);
            }}
            className={`p-1 transition-colors ${page.mirroredV ? 'text-indigo-600 bg-indigo-50 dark:bg-indigo-900/30 rounded' : 'text-slate-400 hover:text-indigo-600'}`}
            title="Mirror Vertically"
          >
            <FlipVertical size={14} />
          </button>
        </div>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onRotate(page.id, 90);
          }}
          className="p-1 text-slate-500 hover:text-indigo-600 transition-colors"
          title="Rotate Clockwise"
        >
          <RotateCw size={14} />
        </button>
      </div>
    </div>
  );
};

interface PreviewModalProps {
  file: File;
  pageIndex: number;
  initialRotation: number;
  initialMirrored: boolean;
  initialMirroredV: boolean;
  ocrSettings: { minConfidence: number; minImprovement: number; quality: number };
  onClose: () => void;
  onKeep: (rotation: number, mirrored: boolean, mirroredV: boolean) => void;
  onKeepAsOCR: (rotation: number, mirrored: boolean, mirroredV: boolean) => void;
}

const PreviewModal: React.FC<PreviewModalProps> = ({ file, pageIndex, initialRotation, initialMirrored, initialMirroredV, ocrSettings, onClose, onKeep, onKeepAsOCR }) => {
  const { t } = useTranslation();
  const [scale, setScale] = useState(1.0);
  const [rotation, setRotation] = useState(initialRotation);
  const [mirrored, setMirrored] = useState(initialMirrored);
  const [mirroredV, setMirroredV] = useState(initialMirroredV);
  const [rendering, setRendering] = useState(false);
  const [ocrRunning, setOcrRunning] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [pdfPage, setPdfPage] = useState<any>(null);

  const handleAutoCorrectPage = async () => {
    if (!pdfPage || !canvasRef.current) return;
    setOcrRunning(true);

    try {
      const worker = await createWorker('eng');
      const img = new Image();
      // Use the high-res canvas if possible or render a temporary one
      const tempCanvas = document.createElement('canvas');
      const tempCtx = tempCanvas.getContext('2d');
      const view = pdfPage.getViewport({ scale: ocrSettings.quality }); // Use quality setting
      tempCanvas.width = view.width;
      tempCanvas.height = view.height;
      await pdfPage.render({ canvasContext: tempCtx, viewport: view }).promise;

      const tests = [
        { rotation: 0, mirrored: false, mirroredV: false },
        { rotation: 90, mirrored: false, mirroredV: false },
        { rotation: 180, mirrored: false, mirroredV: false },
        { rotation: 270, mirrored: false, mirroredV: false },
        { rotation: 0, mirrored: true, mirroredV: false },
        { rotation: 90, mirrored: true, mirroredV: false },
        { rotation: 180, mirrored: true, mirroredV: false },
        { rotation: 270, mirrored: true, mirroredV: false },
        { rotation: 0, mirrored: false, mirroredV: true },
        { rotation: 0, mirrored: true, mirroredV: true },
      ];

      // Simplified test for individual page
      let bestResult = { rotation, mirrored, mirroredV, confidence: 0 };

      for (const test of tests) {
        const testCanvas = document.createElement('canvas');
        const testCtx = testCanvas.getContext('2d');
        if (!testCtx) continue;

        if (test.rotation === 90 || test.rotation === 270) {
          testCanvas.width = tempCanvas.height;
          testCanvas.height = tempCanvas.width;
        } else {
          testCanvas.width = tempCanvas.width;
          testCanvas.height = tempCanvas.height;
        }

        testCtx.save();
        testCtx.translate(testCanvas.width / 2, testCanvas.height / 2);
        testCtx.rotate((test.rotation * Math.PI) / 180);
        testCtx.scale(test.mirrored ? -1 : 1, test.mirroredV ? -1 : 1);
        testCtx.drawImage(tempCanvas, -tempCanvas.width / 2, -tempCanvas.height / 2);
        testCtx.restore();

        const { data } = await worker.recognize(testCanvas);
        if (data.confidence > bestResult.confidence) {
          bestResult = { ...test, confidence: data.confidence };
        }
      }

      await worker.terminate();

      if (bestResult.confidence >= ocrSettings.minConfidence) {
        setRotation(bestResult.rotation);
        setMirrored(bestResult.mirrored);
        setMirroredV(bestResult.mirroredV);
      } else {
        alert(t("rotate_tool.no_corrections_needed"));
      }
    } catch (err) {
      console.error("OCR Page Error:", err);
    } finally {
      setOcrRunning(false);
    }
  };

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
        // Render at base orientation
        const viewport = pdfPage.getViewport({ scale });
        const canvas = canvasRef.current;
        const context = canvas.getContext('2d');
        if (context) {
          // Set canvas to original dimensions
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

  // Fit to Page - calculates scale to fit entire page in container
  const handleFitToPage = () => {
    if (!canvasRef.current || !containerRef.current || !pdfPage) return;

    const container = containerRef.current;
    const containerWidth = container.clientWidth - 64; // Account for padding
    const containerHeight = container.clientHeight - 64;

    const viewport = pdfPage.getViewport({ scale: 1.0 });
    const pageWidth = rotation % 180 === 0 ? viewport.width : viewport.height;
    const pageHeight = rotation % 180 === 0 ? viewport.height : viewport.width;

    const scaleX = containerWidth / pageWidth;
    const scaleY = containerHeight / pageHeight;
    const newScale = Math.min(scaleX, scaleY, 3.0); // Cap at 3.0x

    setScale(Math.max(0.2, newScale)); // Minimum 0.2x
  };

  // Fit to Width - calculates scale to fit page width in container
  const handleFitToWidth = () => {
    if (!canvasRef.current || !containerRef.current || !pdfPage) return;

    const container = containerRef.current;
    const containerWidth = container.clientWidth - 64; // Account for padding

    const viewport = pdfPage.getViewport({ scale: 1.0 });
    const pageWidth = rotation % 180 === 0 ? viewport.width : viewport.height;

    const newScale = containerWidth / pageWidth;

    setScale(Math.max(0.2, Math.min(newScale, 3.0))); // Between 0.2x and 3.0x
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-md p-4 animate-in fade-in duration-300">
      <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden border border-slate-200 dark:border-slate-800 transition-all scale-in duration-300">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-800/50">
          <div>
            <h3 className="font-bold text-lg text-slate-800 dark:text-white">{t("Preview")}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t("Page")} {pageIndex + 1} • {rotation}° {t("Rotate")}</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 mr-2 gap-3">
              <ZoomOut size={16} className="text-slate-500 dark:text-slate-400" />
              <input
                type="range"
                min="10"
                max="300"
                step="10"
                value={Math.round(scale * 100)}
                onChange={(e) => setScale(parseInt(e.target.value) / 100)}
                className="w-32 h-2 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                style={{
                  background: `linear-gradient(to right, rgb(79 70 229) 0%, rgb(79 70 229) ${((scale * 100 - 10) / 290) * 100}%, rgb(226 232 240) ${((scale * 100 - 10) / 290) * 100}%, rgb(226 232 240) 100%)`
                }}
                title="Zoom Level"
              />
              <ZoomIn size={16} className="text-slate-500 dark:text-slate-400" />
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300 min-w-[45px] text-center">
                {Math.round(scale * 100)}%
              </span>
              <div className="w-px h-6 bg-slate-200 dark:bg-slate-700 mx-1"></div>
              <button
                onClick={handleFitToPage}
                className="p-1.5 hover:bg-white dark:hover:bg-slate-700 rounded-lg transition-colors text-slate-600 dark:text-slate-300"
                title="Fit to Page"
              >
                <Maximize size={16} />
              </button>
              <button
                onClick={handleFitToWidth}
                className="p-1.5 hover:bg-white dark:hover:bg-slate-700 rounded-lg transition-colors text-slate-600 dark:text-slate-300"
                title="Fit to Width"
              >
                <Minimize size={16} />
              </button>
            </div>
            <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 mr-4">
              <button
                onClick={() => setMirrored(!mirrored)}
                className={`p-2 rounded-lg transition-colors ${mirrored ? 'bg-white dark:bg-slate-700 text-indigo-600' : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700'}`}
                title={t("rotate_tool.mirror_individual")}
              >
                <FlipHorizontal size={18} />
              </button>
              <button
                onClick={() => setMirroredV(!mirroredV)}
                className={`p-2 rounded-lg transition-colors ${mirroredV ? 'bg-white dark:bg-slate-700 text-indigo-600' : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700'}`}
                title="Mirror Vertically"
              >
                <FlipVertical size={18} />
              </button>
              <div className="w-px h-6 bg-slate-200 dark:bg-slate-700 mx-1 self-center"></div>
              <button
                onClick={() => setRotation(r => (r - 90 + 360) % 360)}
                className="p-2 hover:bg-white dark:hover:bg-slate-700 rounded-lg transition-colors text-slate-600 dark:text-slate-300"
                title="Rotate Counter-Clockwise"
              >
                <RotateCcw size={18} />
              </button>
              <button
                onClick={() => setRotation(r => (r + 90) % 360)}
                className="p-2 hover:bg-white dark:hover:bg-slate-700 rounded-lg transition-colors text-slate-600 dark:text-slate-300"
                title="Rotate Clockwise"
              >
                <RotateCw size={18} />
              </button>
              <button
                onClick={handleAutoCorrectPage}
                disabled={ocrRunning}
                className="p-2 ml-2 hover:bg-white dark:hover:bg-slate-700 rounded-lg transition-colors text-purple-600 dark:text-purple-400"
                title="Auto-Correct orientation"
              >
                {ocrRunning ? <Loader2 size={18} className="animate-spin" /> : <Wand2 size={18} />}
              </button>
            </div>
            <button onClick={onClose} className="p-2 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400 transition-colors">
              <X size={20} />
            </button>
          </div>
        </div>

        <div ref={containerRef} className="flex-1 overflow-auto p-8 bg-slate-100 dark:bg-slate-950 flex justify-center items-center">
          <div className="relative flex items-center justify-center">
            <canvas
              ref={canvasRef}
              className="block shadow-2xl rounded-sm"
              style={{
                transform: `rotate(${rotation}deg) scale(${mirrored ? -1 : 1}, ${mirroredV ? -1 : 1})`,
                transition: 'transform 300ms ease-in-out',
                backgroundColor: 'white'
              }}
            />
            {rendering && (
              <div className="absolute inset-0 flex items-center justify-center bg-white/50 dark:bg-black/50 backdrop-blur-[1px] rounded-sm">
                <Loader2 className="animate-spin text-indigo-500" size={32} />
              </div>
            )}
            {!pdfPage && !rendering && (
              <div className="absolute inset-0 flex items-center justify-center">
                <Loader2 className="animate-spin text-indigo-500" size={48} />
              </div>
            )}
          </div>
        </div>

        <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center gap-3 bg-slate-50/50 dark:bg-slate-800/50">
          <button
            onClick={onClose}
            className="px-6 py-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-700 font-bold transition-all"
          >
            {t("Cancel")}
          </button>
          <div className="flex gap-3">
            <button
              onClick={() => onKeepAsOCR(rotation, mirrored, mirroredV)}
              className="px-6 py-2 rounded-xl bg-emerald-600 text-white font-bold transition-all shadow-lg hover:bg-emerald-700 flex items-center gap-2"
              title="Accept this orientation as OCR auto-correction"
            >
              <Wand2 size={18} />
              Accept OCR
            </button>
            <button
              onClick={() => onKeep(rotation, mirrored, mirroredV)}
              className="px-6 py-2 rounded-xl bg-indigo-600 text-white font-bold transition-all shadow-lg hover:bg-indigo-700 flex items-center gap-2"
            >
              <Check size={18} />
              {t("rotate_tool.keep_changes")}
            </button>
          </div>
        </div>
      </div>
    </div >
  );
};

export const RotateTool = () => {
  const { t } = useTranslation();
  const [file, setFile] = useState<UploadedFile | null>(null);
  const [pages, setPages] = useState<PageItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [previewPage, setPreviewPage] = useState<PageItem | null>(null);
  const [status, setStatus] = useState<MergeStatus>(MergeStatus.IDLE);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [zoomLevel, setZoomLevel] = useState(0); // 0: Small (Default), 1: Medium, 2: Large
  const [ocrProcessing, setOcrProcessing] = useState(false);
  const [ocrProgress, setOcrProgress] = useState({ current: 0, total: 0 });
  const [ocrMinConfidence, setOcrMinConfidence] = useState(60); // Minimum confidence to accept (0-100)
  const [ocrMinImprovement, setOcrMinImprovement] = useState(15); // Minimum improvement required (0-100)
  const [ocrQuality, setOcrQuality] = useState(1.5); // OCR rendering quality: 0.5 (fast), 1.0 (balanced), 1.5 (high), 2.0 (best)
  const [ocrSettingsOpen, setOcrSettingsOpen] = useState(false); // OCR settings sidebar visibility
  const ocrCancelRef = useRef(false); // Flag to cancel OCR processing
  const ocrStartTimeRef = useRef<number | null>(null); // Track OCR start time for calculations
  const [ocrEstimatedTime, setOcrEstimatedTime] = useState<string>(''); // Estimated time remaining

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  // Handle ESC key to close OCR settings sidebar
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && ocrSettingsOpen) {
        setOcrSettingsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [ocrSettingsOpen]);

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
    setStatus(MergeStatus.IDLE);
    setDownloadUrl(null);

    try {
      const arrayBuffer = await uploadedFile.file.arrayBuffer();
      const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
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
            id: Math.random().toString(36).substr(2, 9), // Use random ID for better DND stability
            originalIndex: i - 1,
            canvasUrl: canvas.toDataURL('image/jpeg', 0.8),
            rotation: 0,
            mirrored: false,
            mirroredV: false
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

        if (selectedIds.includes(active.id)) {
          const movingItems = items.filter(p => selectedIds.includes(p.id));
          const remainingItems = items.filter(p => !selectedIds.includes(p.id));
          const targetIdx = remainingItems.findIndex(p => p.id === over.id);
          remainingItems.splice(targetIdx, 0, ...movingItems);
          return remainingItems;
        }

        return arrayMove(items, oldIndex, newIndex);
      });
    }
  };

  const handleRemove = (id: string) => {
    setPages(prev => prev.filter(p => p.id !== id));
    setSelectedIds(prev => prev.filter(sid => sid !== id));
  };

  const handleRemoveSelected = () => {
    if (selectedIds.length === 0) return;
    if (window.confirm(t("reorganize_tool.remove_selected") + ` (${selectedIds.length})?`)) {
      setPages(prev => prev.filter(p => !selectedIds.includes(p.id)));
      setSelectedIds([]);
    }
  };

  const handleRotate = (id: string, degrees: number) => {
    setPages(prevPages => prevPages.map(page => {
      if (page.id === id) {
        const newRotation = page.rotation + degrees;
        const wasChanged = true; // Any rotation is a change
        // If we're going from 270 to 360 (which should be 0), 
        // temporarily set to 360 to animate forward, then normalize
        if (page.rotation === 270 && degrees === 90) {
          setTimeout(() => {
            setPages(prev => prev.map(p =>
              p.id === id && p.rotation === 360 ? { ...p, rotation: 0, noTransition: true } : p
            ));
            setTimeout(() => {
              setPages(prev => prev.map(p =>
                p.id === id ? { ...p, noTransition: false } : p
              ));
            }, 50);
          }, 300);
          return { ...page, rotation: 360, manuallyFixed: wasChanged };
        }
        if (page.rotation === 0 && degrees === -90) {
          setTimeout(() => {
            setPages(prev => prev.map(p =>
              p.id === id && p.rotation === -90 ? { ...p, rotation: 270, noTransition: true } : p
            ));
            setTimeout(() => {
              setPages(prev => prev.map(p =>
                p.id === id ? { ...p, noTransition: false } : p
              ));
            }, 50);
          }, 300);
          return { ...page, rotation: -90, manuallyFixed: wasChanged };
        }
        return { ...page, rotation: (newRotation + 360) % 360, manuallyFixed: wasChanged };
      }
      return page;
    }));
  };

  const handleMirror = (id: string) => {
    setPages(prevPages => prevPages.map(page => {
      if (page.id === id) {
        return { ...page, mirrored: !page.mirrored, manuallyFixed: true };
      }
      return page;
    }));
  };

  const handleMirrorVertical = (id: string) => {
    setPages(prevPages => prevPages.map(page => {
      if (page.id === id) {
        return { ...page, mirroredV: !page.mirroredV, manuallyFixed: true };
      }
      return page;
    }));
  };

  const handleRotateSelected = (degrees: number) => {
    if (selectedIds.length === 0) {
      // Rotate all pages
      setPages(prevPages => prevPages.map(page => {
        const newRotation = page.rotation + degrees;
        if (page.rotation === 270 && degrees === 90) {
          setTimeout(() => {
            setPages(prev => prev.map(p =>
              p.rotation === 360 ? { ...p, rotation: 0, noTransition: true } : p
            ));
            setTimeout(() => {
              setPages(prev => prev.map(p =>
                p.rotation === 0 ? { ...p, noTransition: false } : p
              ));
            }, 50);
          }, 300);
          return { ...page, rotation: 360 };
        }
        if (page.rotation === 0 && degrees === -90) {
          setTimeout(() => {
            setPages(prev => prev.map(p =>
              p.rotation === -90 ? { ...p, rotation: 270, noTransition: true } : p
            ));
            setTimeout(() => {
              setPages(prev => prev.map(p =>
                p.rotation === 270 ? { ...p, noTransition: false } : p
              ));
            }, 50);
          }, 300);
          return { ...page, rotation: -90 };
        }
        return { ...page, rotation: (newRotation + 360) % 360 };
      }));
    } else {
      // Rotate selected pages
      setPages(prevPages => prevPages.map(page => {
        if (selectedIds.includes(page.id)) {
          const newRotation = page.rotation + degrees;
          if (page.rotation === 270 && degrees === 90) {
            setTimeout(() => {
              setPages(prev => prev.map(p =>
                selectedIds.includes(p.id) && p.rotation === 360 ? { ...p, rotation: 0, noTransition: true } : p
              ));
              setTimeout(() => {
                setPages(prev => prev.map(p =>
                  selectedIds.includes(p.id) && p.rotation === 0 ? { ...p, noTransition: false } : p
                ));
              }, 50);
            }, 300);
            return { ...page, rotation: 360 };
          }
          if (page.rotation === 0 && degrees === -90) {
            setTimeout(() => {
              setPages(prev => prev.map(p =>
                selectedIds.includes(p.id) && p.rotation === -90 ? { ...p, rotation: 270, noTransition: true } : p
              ));
              setTimeout(() => {
                setPages(prev => prev.map(p =>
                  selectedIds.includes(p.id) && p.rotation === 270 ? { ...p, noTransition: false } : p
                ));
              }, 50);
            }, 300);
            return { ...page, rotation: -90 };
          }
          return { ...page, rotation: (newRotation + 360) % 360 };
        }
        return page;
      }));
    }
  };

  const handleMirrorSelected = () => {
    if (selectedIds.length === 0) {
      setPages(prevPages => prevPages.map(page => ({
        ...page,
        mirrored: !page.mirrored
      })));
    } else {
      setPages(prevPages => prevPages.map(page => {
        if (selectedIds.includes(page.id)) {
          return { ...page, mirrored: !page.mirrored };
        }
        return page;
      }));
    }
  };

  const handleMirrorVerticalSelected = () => {
    if (selectedIds.length === 0) {
      setPages(prevPages => prevPages.map(page => ({
        ...page,
        mirroredV: !page.mirroredV
      })));
    } else {
      setPages(prevPages => prevPages.map(page => {
        if (selectedIds.includes(page.id)) {
          return { ...page, mirroredV: !page.mirroredV };
        }
        return page;
      }));
    }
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

  const handleReset = () => {
    if (file) loadFile(file);
  };

  const generatePdfBytes = async (items: PageItem[]) => {
    if (!file) return null;
    const modifications = items.map(p => ({
      originalIndex: p.originalIndex,
      rotation: p.rotation,
      mirrored: p.mirrored,
      mirroredV: p.mirroredV
    }));
    return await modifyPdfPages(file.file, modifications);
  };

  const handleSave = async () => {
    if (!file || pages.length === 0) return;

    setProcessing(true);
    setStatus(MergeStatus.PROCESSING);
    try {
      const resultBytes = await generatePdfBytes(pages);
      if (resultBytes) {
        const blob = new Blob([resultBytes as any], { type: 'application/pdf' });
        const url = URL.createObjectURL(blob);
        setDownloadUrl(url);
        setStatus(MergeStatus.SUCCESS);
      } else {
        throw new Error("Failed to generate PDF");
      }
    } catch (e) {
      console.error(e);
      setStatus(MergeStatus.ERROR);
      alert("Failed to process PDF.");
    } finally {
      setProcessing(false);
    }
  };

  const handlePreviewBrowser = async () => {
    if (!file || pages.length === 0) return;

    // Use a simpler loading state if desired, or reuse processing
    const originalStatus = status;
    setProcessing(true);

    try {
      const resultBytes = await generatePdfBytes(pages);
      if (resultBytes) {
        const blob = new Blob([resultBytes as any], { type: 'application/pdf' });
        const url = URL.createObjectURL(blob);
        window.open(url, '_blank');
      }
    } catch (e) {
      console.error(e);
      alert("Failed to preview PDF.");
    } finally {
      setProcessing(false);
      // Restore status if we were in success state, otherwise keep idle/error
      if (originalStatus === MergeStatus.SUCCESS) setStatus(MergeStatus.SUCCESS);
    }
  };

  const handleExportSelected = async () => {
    if (!file || selectedIds.length === 0) return;

    setProcessing(true);

    try {
      const selectedPages = pages.filter(p => selectedIds.includes(p.id));
      const resultBytes = await generatePdfBytes(selectedPages);

      if (resultBytes) {
        const blob = new Blob([resultBytes as any], { type: 'application/pdf' });
        const url = URL.createObjectURL(blob);

        // Trigger download immediately
        const link = document.createElement('a');
        link.href = url;
        link.download = `selected_pages_${file.name}`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      }
    } catch (e) {
      console.error(e);
      alert("Failed to export selected pages.");
    } finally {
      setProcessing(false);
    }
  };

  const handleAutoCorrect = async () => {
    if (!file || pages.length === 0) return;

    setOcrProcessing(true);
    setOcrProgress({ current: 0, total: pages.length });
    ocrCancelRef.current = false; // Reset cancel flag
    ocrStartTimeRef.current = Date.now(); // Track start time
    setOcrEstimatedTime('Calculating...');

    try {
      // Initialize worker with quiet logger and specific parameters
      const worker = await createWorker('eng', 1, {
        logger: () => { } // Quiet logger
      });

      // Set explicit DPI to stop "Estimating resolution" noise and improve consistency
      await worker.setParameters({
        user_defined_dpi: (72 * ocrQuality).toString(),
        tessedit_pageseg_mode: '3' as any,
      });

      const corrections: { id: string; rotation: number; mirrored: boolean; mirroredV: boolean; confidence: number; currentConfidence: number }[] = [];
      let changesNeeded = 0;

      // Load PDF for high-res rendering
      const arrayBuffer = await file.file.arrayBuffer();
      const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
      const pdf = await loadingTask.promise;

      for (let i = 0; i < pages.length; i++) {
        // Check if user cancelled
        if (ocrCancelRef.current) {
          console.log('OCR cancelled by user');
          break;
        }

        const page = pages[i];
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
          // Render page at high resolution
          const pdfPage = await pdf.getPage(page.originalIndex + 1);
          const tempCanvas = document.createElement('canvas');
          const tempCtx = tempCanvas.getContext('2d');
          const view = pdfPage.getViewport({ scale: ocrQuality });
          tempCanvas.width = view.width;
          tempCanvas.height = view.height;

          if (tempCtx) {
            // CRITICAL: Fill white background to prevent OCR artifacts on transparent PDFs
            tempCtx.fillStyle = 'white';
            tempCtx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);

            await pdfPage.render({
              canvasContext: tempCtx,
              viewport: view,
              background: 'transparent'
            }).promise;
          }

          // Test orientations
          const tests = [
            { rotation: 0, mirrored: false, mirroredV: false },
            { rotation: 90, mirrored: false, mirroredV: false },
            { rotation: 180, mirrored: false, mirroredV: false },
            { rotation: 270, mirrored: false, mirroredV: false },
            { rotation: 0, mirrored: true, mirroredV: false },
            { rotation: 90, mirrored: true, mirroredV: false },
            { rotation: 180, mirrored: true, mirroredV: false },
            { rotation: 270, mirrored: true, mirroredV: false },
            { rotation: 0, mirrored: false, mirroredV: true },
            { rotation: 0, mirrored: true, mirroredV: true },
          ];

          // Check current orientation
          const currentCanvas = document.createElement('canvas');
          const currentCtx = currentCanvas.getContext('2d');
          let currentConfidence = 0;

          if (currentCtx) {
            currentCanvas.width = tempCanvas.width;
            currentCanvas.height = tempCanvas.height;
            currentCtx.fillStyle = 'white';
            currentCtx.fillRect(0, 0, currentCanvas.width, currentCanvas.height);
            currentCtx.drawImage(tempCanvas, 0, 0);
            const currentResult = await worker.recognize(currentCanvas);
            currentConfidence = currentResult.data.confidence;
          }

          let bestConfig = {
            rotation: page.rotation,
            mirrored: page.mirrored,
            mirroredV: page.mirroredV,
            confidence: currentConfidence
          };

          for (const test of tests) {
            if (test.rotation === page.rotation && test.mirrored === page.mirrored && test.mirroredV === page.mirroredV) continue;

            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            if (!ctx) continue;

            if (test.rotation === 90 || test.rotation === 270) {
              canvas.width = tempCanvas.height;
              canvas.height = tempCanvas.width;
            } else {
              canvas.width = tempCanvas.width;
              canvas.height = tempCanvas.height;
            }

            ctx.fillStyle = 'white';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.save();
            ctx.translate(canvas.width / 2, canvas.height / 2);
            ctx.rotate((test.rotation * Math.PI) / 180);
            ctx.scale(test.mirrored ? -1 : 1, test.mirroredV ? -1 : 1);
            ctx.drawImage(tempCanvas, -tempCanvas.width / 2, -tempCanvas.height / 2);
            ctx.restore();

            const { data } = await worker.recognize(canvas);
            const confidenceImprovement = data.confidence - bestConfig.confidence;
            const minImprovement = bestConfig.confidence >= 70 ? ocrMinImprovement + 5 : ocrMinImprovement;

            if (data.confidence >= ocrMinConfidence && confidenceImprovement > minImprovement) {
              bestConfig = {
                rotation: test.rotation,
                mirrored: test.mirrored,
                mirroredV: test.mirroredV,
                confidence: data.confidence
              };
            }
          }

          if (bestConfig.rotation !== page.rotation || bestConfig.mirrored !== page.mirrored || bestConfig.mirroredV !== page.mirroredV) {
            changesNeeded++;
            setPages(prevPages => prevPages.map(p => {
              if (p.id === page.id) {
                return {
                  ...p,
                  rotation: bestConfig.rotation,
                  mirrored: bestConfig.mirrored,
                  mirroredV: bestConfig.mirroredV,
                  autoCorrected: true,
                  ocrConfidence: bestConfig.confidence
                };
              }
              return p;
            }));
          }

          corrections.push({
            id: page.id,
            rotation: bestConfig.rotation,
            mirrored: bestConfig.mirrored,
            mirroredV: bestConfig.mirroredV,
            confidence: bestConfig.confidence,
            currentConfidence: currentConfidence
          });

        } catch (err) {
          console.error(`OCR failed for page ${page.originalIndex + 1}:`, err);
          corrections.push({
            id: page.id,
            rotation: page.rotation,
            mirrored: page.mirrored,
            mirroredV: page.mirroredV,
            confidence: 0,
            currentConfidence: 0
          });
        }
      }

      await worker.terminate();

      // Check if cancelled
      if (ocrCancelRef.current) {
        alert('OCR processing was cancelled.');
        return;
      }

      // Check if any changes are needed
      if (changesNeeded === 0) {
        alert(t('rotate_tool.no_corrections_needed'));
        return;
      }

      // Apply all corrections
      setPages(prevPages => prevPages.map(page => {
        const correction = corrections.find(c => c.id === page.id);
        if (correction) {
          const wasChanged = correction.rotation !== page.rotation ||
            correction.mirrored !== page.mirrored ||
            correction.mirroredV !== page.mirroredV;
          return {
            ...page,
            rotation: correction.rotation,
            mirrored: correction.mirrored,
            mirroredV: correction.mirroredV,
            autoCorrected: wasChanged,
            ocrConfidence: correction.confidence
          };
        }
        return page;
      }));

      // Show summary with disclaimer
      alert(
        t('rotate_tool.corrections_applied', { count: changesNeeded, total: pages.length }) +
        '\n\n⚠️ ' + t('rotate_tool.ocr_disclaimer')
      );

    } catch (error) {
      console.error('Auto-correction failed:', error);
      alert(t('rotate_tool.auto_correct_failed'));
    } finally {
      setOcrProcessing(false);
      setOcrProgress({ current: 0, total: 0 });
      ocrStartTimeRef.current = null;
      setOcrEstimatedTime('');
    }
  };

  const handleStopOCR = () => {
    ocrCancelRef.current = true;
  };

  const changeFile = () => {
    setFile(null);
    setPages([]);
    setSelectedIds([]);
    setStatus(MergeStatus.IDLE);
    setDownloadUrl(null);
  };

  if (!file) {
    return (
      <div className="flex-1 flex flex-col items-center justify-start p-6 sm:p-12 pt-20 overflow-y-auto bg-slate-50/30 dark:bg-transparent transition-colors">
        <div className="w-full max-w-4xl space-y-12">
          <ToolInitialHeader
            title={t("Rotate PDF")}
            subtitle={t("rotate_tool.subtitle")}
            icon={RefreshCw}
          />

          <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] shadow-2xl shadow-indigo-100 dark:shadow-none border border-slate-100 dark:border-slate-700 p-8 sm:p-12 transition-all">
            <FileUploader
              onFilesSelected={handleFileSelected}
              title={t("Upload your PDF")}
              subtitle={t("Select the document you want to rotate")}
              allowMultiple={false}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center mb-4"><RotateCw size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t("rotate_tool.rotate_individual")}</h4>
              <p className="text-xs text-slate-400">{t("rotate_tool.rotate_individual_desc")}</p>
            </div>
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-sky-50 text-sky-600 rounded-2xl flex items-center justify-center mb-4"><RotateCw className="rotate-180" size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t("rotate_tool.bulk_action")}</h4>
              <p className="text-xs text-slate-400">{t("rotate_tool.bulk_action_desc")}</p>
            </div>
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mb-4"><Maximize2 size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t("rotate_tool.live_preview")}</h4>
              <p className="text-xs text-slate-400">{t("rotate_tool.live_preview_desc")}</p>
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
      <div className="sticky top-0 z-30 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-slate-200 dark:border-slate-700 p-4 md:px-8 flex flex-col gap-4">
        <div className="space-y-1">
          <h1 className="text-xl font-bold text-slate-800 dark:text-slate-100">{t("Rotate Pages")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-widest">
            {t("rotate_tool.working_with")} <span className="text-indigo-600">{file.name}</span> • {pages.length} {t("rotate_tool.pages")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedIds.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                onClick={handleExportSelected}
                disabled={processing}
                className="px-4 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 transition-colors flex items-center gap-2 border border-indigo-100 dark:border-indigo-800"
              >
                <Download size={18} />
                <span className="hidden sm:inline">{t("rotate_tool.export_selected")}</span>
              </button>
              <button
                onClick={handleRemoveSelected}
                className="px-4 py-2 rounded-xl bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 hover:bg-rose-100 transition-colors flex items-center gap-2 border border-rose-100 dark:border-rose-800"
              >
                <Trash2 size={18} />
                <span className="hidden sm:inline">{t("reorganize_tool.remove_selected")}</span> ({selectedIds.length})
              </button>
            </div>
          )}

          <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 mx-2">
            <button
              onClick={handleMirrorSelected}
              className="p-2 hover:bg-white dark:hover:bg-slate-700 rounded-lg transition-colors text-indigo-600 dark:text-indigo-400"
              title={t("rotate_tool.mirror_selected")}
            >
              <FlipHorizontal size={18} />
            </button>
            <button
              onClick={handleMirrorVerticalSelected}
              className="p-2 hover:bg-white dark:hover:bg-slate-700 rounded-lg transition-colors text-indigo-600 dark:text-indigo-400"
              title="Mirror Vertically"
            >
              <FlipVertical size={18} />
            </button>
            <div className="w-px h-6 bg-slate-200 dark:bg-slate-700 mx-1"></div>
            <button
              onClick={() => handleRotateSelected(-90)}
              className="p-2 hover:bg-white dark:hover:bg-slate-700 rounded-lg transition-colors text-indigo-600 dark:text-indigo-400"
              title="Rotate Selected Counter-Clockwise"
            >
              <RotateCcw size={18} />
            </button>
            <button
              onClick={() => handleRotateSelected(90)}
              className="p-2 hover:bg-white dark:hover:bg-slate-700 rounded-lg transition-colors text-indigo-600 dark:text-indigo-400"
              title="Rotate Selected Clockwise"
            >
              <RotateCw size={18} />
            </button>
          </div>

          <button
            onClick={() => setOcrSettingsOpen(!ocrSettingsOpen)}
            className="px-4 py-2 rounded-xl bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 hover:bg-purple-200 dark:hover:bg-purple-900/50 transition-colors flex items-center gap-2 border border-purple-300 dark:border-purple-700"
            title="Configure OCR Settings"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            <span className="hidden sm:inline">OCR Settings</span>
          </button>

          {/* Stop OCR Button (shown when OCR is running) */}
          {ocrProcessing && (
            <button
              onClick={handleStopOCR}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white transition-colors flex items-center gap-2 border border-rose-700"
              title="Stop OCR processing"
            >
              <X size={18} />
              <span className="hidden sm:inline">Stop OCR</span>
            </button>
          )}

          <button
            onClick={handleAutoCorrect}
            disabled={ocrProcessing || processing}
            className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white transition-colors flex items-center gap-2 border border-purple-700 disabled:opacity-50 disabled:cursor-not-allowed"
            title={`⚠️ OCR AUTO-CORRECTION WARNING

This tool uses Optical Character Recognition (OCR) to detect text orientation and automatically rotate pages.

IMPORTANT LIMITATIONS:
• OCR is based on text recognition patterns
• Results may not be 100% accurate
• Works best with clear, typed text
• May struggle with handwriting or low-quality scans

CURRENT SETTINGS:
• Min Confidence: ${ocrMinConfidence}% (how confident OCR must be)
• Min Improvement: ${ocrMinImprovement}% (how much better new orientation must be)

⚠️ ALWAYS REVIEW MANUALLY:
Please check all pages after auto-correction to ensure correct orientation before saving.

Click the settings button to adjust thresholds.`}
          >
            {ocrProcessing ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                <span className="hidden sm:inline">
                  {ocrProgress.current > 0
                    ? `${t("rotate_tool.analyzing")} (${ocrProgress.current}/${ocrProgress.total}) ${ocrEstimatedTime ? `• ${ocrEstimatedTime}` : ''}`
                    : t("rotate_tool.analyzing")}
                </span>
              </>
            ) : (
              <>
                <Wand2 size={18} />
                <span className="hidden sm:inline">{t("rotate_tool.auto_correct")}</span>
              </>
            )}
          </button>

          {/* Close File Button */}
          <button
            onClick={changeFile}
            className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors flex items-center gap-2 border border-slate-200 dark:border-slate-600"
            title="Close file and select a new one"
          >
            <FileX size={18} />
            <span className="hidden sm:inline">Close File</span>
          </button>

          <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 mx-2 hidden md:flex">
            <button
              onClick={() => setZoomLevel(prev => Math.max(0, prev - 1))}
              disabled={zoomLevel === 0}
              className="p-2 hover:bg-white dark:hover:bg-slate-700 rounded-lg transition-colors text-slate-600 dark:text-slate-300 disabled:opacity-50"
              title={t("Zoom Out")}
            >
              <ZoomOut size={18} />
            </button>
            <span className="px-2 flex items-center text-xs font-bold text-slate-400 select-none">
              {Math.round((zoomLevel + 1) * 33)}%
            </span>
            <button
              onClick={() => setZoomLevel(prev => Math.min(2, prev + 1))}
              disabled={zoomLevel === 2}
              className="p-2 hover:bg-white dark:hover:bg-slate-700 rounded-lg transition-colors text-slate-600 dark:text-slate-300 disabled:opacity-50"
              title={t("Zoom In")}
            >
              <ZoomIn size={18} />
            </button>
          </div>

          <button
            onClick={handleReset}
            disabled={processing}
            className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors flex items-center gap-2 border border-slate-200 dark:border-slate-700"
          >
            <RefreshCw size={18} className={loading || processing ? 'animate-spin' : ''} />
            <span className="hidden sm:inline">{t("rotate_tool.reset")}</span>
          </button>

          {status === MergeStatus.SUCCESS ? (
            <a
              href={downloadUrl!}
              download={`modified_${file.name}`}
              className="px-6 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold shadow-lg shadow-emerald-600/20 transition-all flex items-center gap-2 active:scale-95"
            >
              <Download size={18} />
              {t("Download PDF")}
            </a>
          ) : (
            <button
              onClick={handleSave}
              disabled={processing || pages.length === 0}
              className="px-6 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold shadow-lg shadow-indigo-600/20 transition-all flex items-center gap-2 disabled:bg-indigo-400 active:scale-95"
            >
              {processing ? <Loader2 className="animate-spin" size={18} /> : <Download size={18} />}
              {t("rotate_tool.save_rotation")}
            </button>
          )}



          <div className="h-8 w-px bg-slate-200 dark:bg-slate-700 mx-2 hidden sm:block"></div>

          <button
            onClick={handlePreviewBrowser}
            disabled={processing || pages.length === 0}
            className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors flex items-center gap-2 border border-slate-200 dark:border-slate-700"
            title={t("rotate_tool.preview_pdf")}
          >
            <Eye size={18} />
            <span className="hidden sm:inline">{t("Preview")}</span>
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 md:p-8 bg-slate-50/50 dark:bg-transparent">
        {/* Bulk Selection Controls */}
        {!loading && pages.length > 0 && (
          <div className="flex items-center justify-between bg-white dark:bg-slate-800 p-2 pl-4 pr-2 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm mb-8">
            <div className="flex items-center gap-4 text-xs font-bold uppercase tracking-widest text-slate-400">
              {t("rotate_tool.selection")}
              <div className="flex bg-slate-100 dark:bg-slate-900 rounded-lg p-1">
                <button onClick={handleSelectAll} className="px-4 py-1.5 hover:bg-white dark:hover:bg-slate-800 rounded-md text-indigo-600 transition-all">{t("rotate_tool.all")}</button>
                <button onClick={handleClearSelection} className="px-4 py-1.5 hover:bg-white dark:hover:bg-slate-800 rounded-md text-slate-600 dark:text-slate-400 transition-all">{t("rotate_tool.none")}</button>
              </div>
            </div>
            <div className="hidden md:flex items-center gap-2 text-[10px] font-black uppercase text-indigo-500/60 bg-indigo-50 dark:bg-indigo-900/20 px-4 py-2 rounded-xl">
              <MousePointer2 size={14} />
              <span>{t("rotate_tool.pro_tip")}</span>
            </div>
          </div>
        )}

        {loading ? (
          <div className="flex flex-col items-center justify-center py-24 bg-white dark:bg-slate-800 rounded-[2.5rem] border border-dashed border-slate-200 dark:border-slate-700">
            <Loader2 className="animate-spin text-indigo-500 mb-4" size={56} />
            <p className="text-slate-500 dark:text-slate-400 font-bold text-xl">{t("rotate_tool.generating_previews")}</p>
            <p className="text-slate-400 text-sm mt-2">{t("rotate_tool.processing_locally")}</p>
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
                <div className={`grid gap-6 pb-20 ${zoomLevel === 0 ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 2xl:grid-cols-10' :
                  zoomLevel === 1 ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5' :
                    'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4'
                  }`}>
                  {pages.map((page) => (
                    <RotatePage
                      key={page.id}
                      page={page}
                      isSelected={selectedIds.includes(page.id)}
                      onRotate={handleRotate}
                      onMirror={handleMirror}
                      onMirrorV={handleMirrorVertical}
                      onRemove={handleRemove}
                      onToggleSelect={handleToggleSelect}
                      onPreview={(p) => setPreviewPage(p)}
                      ocrProcessing={ocrProcessing}
                      ocrProgress={ocrProgress}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>

            {previewPage && file && (
              <PreviewModal
                file={file.file}
                pageIndex={previewPage.originalIndex}
                initialRotation={previewPage.rotation}
                initialMirrored={previewPage.mirrored}
                initialMirroredV={previewPage.mirroredV}
                ocrSettings={{ minConfidence: ocrMinConfidence, minImprovement: ocrMinImprovement, quality: ocrQuality }}
                onClose={() => setPreviewPage(null)}
                onKeep={(rotation, mirrored, mirroredV) => {
                  setPages(prev => prev.map(p => {
                    if (p.id === previewPage.id) {
                      const wasChanged = rotation !== p.rotation || mirrored !== p.mirrored || mirroredV !== p.mirroredV;
                      // If it was auto-corrected and user changes it, mark as manually fixed instead
                      const manuallyFixed = wasChanged;
                      const autoCorrected = p.autoCorrected && !wasChanged; // Keep auto-corrected only if unchanged
                      return { ...p, rotation, mirrored, mirroredV, manuallyFixed, autoCorrected };
                    }
                    return p;
                  }));
                  setPreviewPage(null);
                }}
                onKeepAsOCR={(rotation, mirrored, mirroredV) => {
                  setPages(prev => prev.map(p => {
                    if (p.id === previewPage.id) {
                      const wasChanged = rotation !== p.rotation || mirrored !== p.mirrored || mirroredV !== p.mirroredV;
                      // Mark as auto-corrected (OCR accepted)
                      return { ...p, rotation, mirrored, mirroredV, autoCorrected: true, manuallyFixed: false };
                    }
                    return p;
                  }));
                  setPreviewPage(null);
                }}
              />
            )}
          </div>
        )}
      </div>
      {/* OCR Settings Sidebar */}
      {ocrSettingsOpen && (
        <>
          {/* Overlay */}
          <div
            className="fixed inset-0 bg-black/50 z-40"
            onClick={() => setOcrSettingsOpen(false)}
          ></div>

          {/* Sidebar */}
          <div className="fixed right-0 top-0 bottom-0 w-full sm:w-[450px] bg-white dark:bg-slate-900 shadow-2xl z-50 overflow-y-auto">
            <div className="p-6">
              {/* Header */}
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <svg className="w-5 h-5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                  OCR Settings
                </h3>
                <button
                  onClick={() => setOcrSettingsOpen(false)}
                  className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Warning Box */}
              <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-4 mb-6">
                <div className="flex items-start gap-2">
                  <svg className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                  <div>
                    <h4 className="font-bold text-amber-900 dark:text-amber-200 text-sm mb-1">Important Notice</h4>
                    <p className="text-xs text-amber-800 dark:text-amber-300">
                      OCR auto-correction is based on text recognition and may not be perfect. Always review pages manually before saving.
                    </p>
                  </div>
                </div>
              </div>

              {/* OCR Quality Setting */}
              <div className="mb-8">
                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">
                  OCR Quality
                </label>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
                  Higher quality = better accuracy but slower processing. Adjust based on your needs.
                </p>

                <div className="flex items-center gap-3 mb-2">
                  <input
                    type="range"
                    min="0.5"
                    max="2.0"
                    step="0.5"
                    value={ocrQuality}
                    onChange={(e) => setOcrQuality(Number(e.target.value))}
                    className="flex-1 h-2 bg-purple-200 dark:bg-purple-800 rounded-lg appearance-none cursor-pointer accent-purple-600"
                  />
                  <div className="w-20 text-center">
                    <span className="text-2xl font-bold text-purple-600 dark:text-purple-400">
                      {ocrQuality === 0.5 ? 'Fast' : ocrQuality === 1.0 ? 'Good' : ocrQuality === 1.5 ? 'High' : 'Best'}
                    </span>
                  </div>
                </div>

                <div className="flex justify-between text-xs text-slate-400 mb-3">
                  <span>0.5x (Fastest)</span>
                  <span>2.0x (Best Quality)</span>
                </div>

                {/* Quality Guide with Time Estimates */}
                <div className="mt-3 space-y-2 bg-slate-50 dark:bg-slate-800/50 rounded-lg p-3">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <div className={`w-3 h-3 rounded-full ${ocrQuality === 0.5 ? 'bg-orange-500' : 'bg-slate-300'}`}></div>
                      <span className="text-slate-600 dark:text-slate-400">Fast (0.5x)</span>
                    </div>
                    <span className="text-slate-500 dark:text-slate-500">~1-2 sec/page</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <div className={`w-3 h-3 rounded-full ${ocrQuality === 1.0 ? 'bg-blue-500' : 'bg-slate-300'}`}></div>
                      <span className="text-slate-600 dark:text-slate-400">Good (1.0x)</span>
                    </div>
                    <span className="text-slate-500 dark:text-slate-500">~2-3 sec/page</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <div className={`w-3 h-3 rounded-full ${ocrQuality === 1.5 ? 'bg-emerald-500' : 'bg-slate-300'}`}></div>
                      <span className="text-slate-600 dark:text-slate-400">High (1.5x) - Recommended</span>
                    </div>
                    <span className="text-slate-500 dark:text-slate-500">~3-5 sec/page</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <div className={`w-3 h-3 rounded-full ${ocrQuality === 2.0 ? 'bg-purple-500' : 'bg-slate-300'}`}></div>
                      <span className="text-slate-600 dark:text-slate-400">Best (2.0x)</span>
                    </div>
                    <span className="text-slate-500 dark:text-slate-500">~5-8 sec/page</span>
                  </div>
                </div>

                {/* Time Warning */}
                {ocrQuality >= 1.5 && (
                  <div className="mt-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-3">
                    <p className="text-xs text-blue-800 dark:text-blue-300">
                      <strong>⏱️ Note:</strong> Higher quality settings provide better accuracy but take longer to process. For a 20-page document, expect {ocrQuality === 1.5 ? '1-2 minutes' : '2-3 minutes'}.
                    </p>
                  </div>
                )}
              </div>

              {/* Min Confidence Setting */}
              <div className="mb-8">
                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">
                  Minimum Confidence
                </label>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
                  How confident OCR must be to accept a rotation. Higher values = more conservative (fewer changes).
                </p>

                <div className="flex items-center gap-3 mb-2">
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={ocrMinConfidence}
                    onChange={(e) => setOcrMinConfidence(Number(e.target.value))}
                    className="flex-1 h-2 bg-purple-200 dark:bg-purple-800 rounded-lg appearance-none cursor-pointer accent-purple-600"
                  />
                  <div className="w-16 text-center">
                    <span className="text-2xl font-bold text-purple-600 dark:text-purple-400">
                      {ocrMinConfidence}
                    </span>
                    <span className="text-sm text-purple-600 dark:text-purple-400">%</span>
                  </div>
                </div>

                <div className="flex justify-between text-xs text-slate-400">
                  <span>0% (Aggressive)</span>
                  <span>100% (Conservative)</span>
                </div>

                {/* Confidence Guide */}
                <div className="mt-3 space-y-1">
                  <div className="flex items-center gap-2 text-xs">
                    <div className={`w-3 h-3 rounded-full ${ocrMinConfidence >= 80 ? 'bg-emerald-500' : 'bg-slate-300'}`}></div>
                    <span className="text-slate-600 dark:text-slate-400">80-100%: Very Conservative</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <div className={`w-3 h-3 rounded-full ${ocrMinConfidence >= 60 && ocrMinConfidence < 80 ? 'bg-amber-500' : 'bg-slate-300'}`}></div>
                    <span className="text-slate-600 dark:text-slate-400">60-79%: Balanced (Default)</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <div className={`w-3 h-3 rounded-full ${ocrMinConfidence < 60 ? 'bg-rose-500' : 'bg-slate-300'}`}></div>
                    <span className="text-slate-600 dark:text-slate-400">0-59%: Aggressive</span>
                  </div>
                </div>
              </div>

              {/* Min Improvement Setting */}
              <div className="mb-8">
                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">
                  Minimum Improvement
                </label>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
                  How much better the new orientation must be compared to current. Higher values = require stronger evidence.
                </p>

                <div className="flex items-center gap-3 mb-2">
                  <input
                    type="range"
                    min="0"
                    max="50"
                    value={ocrMinImprovement}
                    onChange={(e) => setOcrMinImprovement(Number(e.target.value))}
                    className="flex-1 h-2 bg-purple-200 dark:bg-purple-800 rounded-lg appearance-none cursor-pointer accent-purple-600"
                  />
                  <div className="w-16 text-center">
                    <span className="text-2xl font-bold text-purple-600 dark:text-purple-400">
                      {ocrMinImprovement}
                    </span>
                    <span className="text-sm text-purple-600 dark:text-purple-400">%</span>
                  </div>
                </div>

                <div className="flex justify-between text-xs text-slate-400">
                  <span>0% (Lenient)</span>
                  <span>50% (Strict)</span>
                </div>
              </div>

              {/* Preset Buttons */}
              <div className="mb-6">
                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-3">
                  Quick Presets
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    onClick={() => {
                      setOcrMinConfidence(50);
                      setOcrMinImprovement(10);
                      setOcrQuality(0.5);
                    }}
                    className="px-3 py-2 text-xs font-medium bg-rose-100 dark:bg-rose-900/30 text-rose-700 dark:text-rose-300 rounded-lg hover:bg-rose-200 dark:hover:bg-rose-900/50 transition-colors"
                  >
                    Fast
                  </button>
                  <button
                    onClick={() => {
                      setOcrMinConfidence(60);
                      setOcrMinImprovement(15);
                      setOcrQuality(1.5);
                    }}
                    className="px-3 py-2 text-xs font-medium bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 rounded-lg hover:bg-emerald-200 dark:hover:bg-emerald-900/50 transition-colors"
                  >
                    Balanced
                  </button>
                  <button
                    onClick={() => {
                      setOcrMinConfidence(80);
                      setOcrMinImprovement(20);
                      setOcrQuality(2.0);
                    }}
                    className="px-3 py-2 text-xs font-medium bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 rounded-lg hover:bg-indigo-200 dark:hover:bg-indigo-900/50 transition-colors"
                  >
                    Best Quality
                  </button>
                </div>
              </div>

              {/* Info Box */}
              <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                <h4 className="font-bold text-blue-900 dark:text-blue-200 text-sm mb-2">How It Works</h4>
                <ul className="text-xs text-blue-800 dark:text-blue-300 space-y-1">
                  <li>• OCR tests each page in all 4 rotations</li>
                  <li>• Measures text recognition confidence (0-100%)</li>
                  <li>• Only changes if new orientation is significantly better</li>
                  <li>• Shows confidence scores on each page</li>
                  <li>• Green border indicates auto-corrected pages</li>
                </ul>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};