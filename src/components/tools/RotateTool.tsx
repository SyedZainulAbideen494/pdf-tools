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
import { modifyPdfPages, setPdfMetadata, getDefaultPdfProducer } from '../../services/pdfService';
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
  Minimize,
  LayoutList,
  Hash,
  ArrowUpDown,
  SortAsc,
  Search,
  Zap,
  ChevronLeft,
  ChevronRight,
  Settings,
  Sparkles
} from 'lucide-react';
import { GoogleAd } from '../GoogleAd';
import { ToolInitialHeader } from '../ToolInitialHeader';
import { ProtectedDocumentModal } from '../ProtectedDocumentModal';
import { PDFDocument } from 'pdf-lib';
import { EncryptionWarningModal } from '../EncryptionWarningModal';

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
  userLocked?: boolean; // Flag to prevent OCR from overwriting user's manual changes
}

// Tesseract OSD (Orientation and Script Detection) data structure
// These properties exist at runtime but aren't in the official TypeScript definitions
interface TesseractOSDData {
  text: string;
  confidence: number;
  orientation?: number; // Detected rotation angle (0, 90, 180, 270)
  orientation_conf?: number; // Confidence score for orientation detection
  script?: string;
  script_conf?: number;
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
                width: page.rotation % 180 === 0 ? '100%' : 'auto',
                height: page.rotation % 180 === 0 ? '100%' : 'auto',
                maxWidth: page.rotation % 180 === 0 ? '100%' : '200%',
                maxHeight: page.rotation % 180 === 0 ? '100%' : '200%'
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
          {page.userLocked && (
            <div className="absolute top-2 left-2 bg-indigo-600 text-white text-[9px] px-2 py-0.5 rounded-full font-bold shadow-lg flex items-center gap-1 z-20">
              <svg className="w-2 h-2" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
              </svg>
              LOCKED
            </div>
          )}
          {page.manuallyFixed && !page.autoCorrected && !page.userLocked && (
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
  totalPages: number;
  initialRotation: number;
  initialMirrored: boolean;
  initialMirroredV: boolean;
  ocrSettings: { minConfidence: number; minImprovement: number; quality: number };
  onClose: () => void;
  onKeep: (rotation: number, mirrored: boolean, mirroredV: boolean) => void;
  onKeepAsOCR: (rotation: number, mirrored: boolean, mirroredV: boolean) => void;
  onNavigate: (newPageIndex: number) => void;
}

const PreviewModal: React.FC<PreviewModalProps> = ({ file, pageIndex, totalPages, initialRotation, initialMirrored, initialMirroredV, ocrSettings, onClose, onKeep, onKeepAsOCR, onNavigate }) => {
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
  const renderTaskRef = useRef<any>(null); // Track ongoing render task

  // Dragging state
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const dialogRef = useRef<HTMLDivElement>(null);

  // Sync local state with props when they change (e.g., when reopening the modal or navigating)
  useEffect(() => {
    setRotation(initialRotation);
    setMirrored(initialMirrored);
    setMirroredV(initialMirroredV);
  }, [pageIndex, initialRotation, initialMirrored, initialMirroredV]);

  // Handle keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' && pageIndex > 0) {
        e.preventDefault();
        onNavigate(pageIndex - 1);
      } else if (e.key === 'ArrowRight' && pageIndex < totalPages - 1) {
        e.preventDefault();
        onNavigate(pageIndex + 1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pageIndex, totalPages, onNavigate]);

  // Handle dragging
  const handleMouseDown = (e: React.MouseEvent) => {
    // Only start dragging if clicking on the header
    if ((e.target as HTMLElement).closest('.dialog-header')) {
      setIsDragging(true);
      setDragStart({
        x: e.clientX - position.x,
        y: e.clientY - position.y
      });
    }
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isDragging) {
        setPosition({
          x: e.clientX - dragStart.x,
          y: e.clientY - dragStart.y
        });
      }
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, dragStart]);

  const handleAutoCorrectPage = async () => {
    if (!pdfPage || !canvasRef.current) return;
    setOcrRunning(true);

    try {
      // MAGIC FIX 1: Use ULTRA-HIGH quality for better detection
      const ultraQuality = Math.max(3.0, ocrSettings.quality); // Minimum 3x

      // STRATEGY 1: Try Tesseract OSD (Orientation and Script Detection) first
      // This directly detects the rotation angle without testing all orientations
      const worker = await createWorker('eng', 1, {
        logger: () => { } // Quiet logger
      });

      // CRITICAL FIX: Render the PDF with the CURRENT rotation applied
      // This ensures OCR evaluates what the user currently sees, not the original orientation
      const baseCanvas = document.createElement('canvas');
      const baseCtx = baseCanvas.getContext('2d');
      const view = pdfPage.getViewport({ scale: ultraQuality });
      baseCanvas.width = view.width;
      baseCanvas.height = view.height;

      if (baseCtx) {
        baseCtx.fillStyle = 'white';
        baseCtx.fillRect(0, 0, baseCanvas.width, baseCanvas.height);
        await pdfPage.render({
          canvasContext: baseCtx,
          viewport: view,
          background: 'transparent'
        }).promise;
      }

      // Now apply the current UI rotation to create what the user sees
      const tempCanvas = document.createElement('canvas');
      const tempCtx = tempCanvas.getContext('2d');
      if (!tempCtx) throw new Error("Canvas context failed");

      // Adjust canvas size based on current rotation
      if (rotation === 90 || rotation === 270) {
        tempCanvas.width = baseCanvas.height;
        tempCanvas.height = baseCanvas.width;
      } else {
        tempCanvas.width = baseCanvas.width;
        tempCanvas.height = baseCanvas.height;
      }

      // Apply current rotation and mirroring
      tempCtx.fillStyle = 'white';
      tempCtx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);
      tempCtx.save();
      tempCtx.translate(tempCanvas.width / 2, tempCanvas.height / 2);
      tempCtx.rotate((rotation * Math.PI) / 180);
      tempCtx.scale(mirrored ? -1 : 1, mirroredV ? -1 : 1);
      tempCtx.drawImage(baseCanvas, -baseCanvas.width / 2, -baseCanvas.height / 2);
      tempCtx.restore();

      console.log(`Current UI state: ${rotation}° rotation, mirrored: ${mirrored}, mirroredV: ${mirroredV}`);

      // MAGIC FIX 2: Use ULTRA preprocessing for better text detection
      applySmartHybridPreprocessing(tempCanvas, 'ultra');

      let detectedRotation: number | null = null;
      let detectedMirrored = mirrored;
      let detectedMirroredV = mirroredV;
      let osdConfidence = 0;

      try {
        // Try OSD mode first (Page Segmentation Mode 0)
        // This tests the CURRENT rotated view to see if it needs further rotation
        await worker.setParameters({
          user_defined_dpi: (72 * ultraQuality).toString(),
          tessedit_pageseg_mode: '0' as any, // OSD only
        });

        const { data: osdData } = await worker.recognize(tempCanvas);
        // Cast to our custom interface since Tesseract's types are incomplete
        const osdResult = osdData as unknown as TesseractOSDData;

        // Tesseract OSD returns orientation in degrees (0, 90, 180, 270)
        // 0 = correct orientation, 90/180/270 = needs that much clockwise rotation to fix
        if (osdResult.orientation_conf && osdResult.orientation_conf > 1.5) {
          const osdRotation = osdResult.orientation || 0;
          osdConfidence = osdResult.orientation_conf;

          console.log(`OSD Detection on current view (${rotation}°): needs ${osdRotation}° additional rotation (confidence: ${osdConfidence.toFixed(2)})`);

          if (osdRotation === 0) {
            // Current orientation is correct!
            console.log(`✓ OSD confirms current ${rotation}° orientation is correct`);
            detectedRotation = rotation;
          } else {
            // Need to apply additional rotation
            detectedRotation = (rotation + osdRotation) % 360;
            console.log(`→ Suggested rotation: ${detectedRotation}°`);
          }
        } else {
          console.log(`OSD confidence too low (${osdResult.orientation_conf?.toFixed(2) || 'N/A'}), will use fallback`);
        }
      } catch (osdError) {
        console.warn("OSD detection failed, falling back to multi-orientation test:", osdError);
      }

      // STRATEGY 2: If OSD failed or has low confidence, test all orientations
      if (detectedRotation === null || osdConfidence < 2.0) {
        console.log("Using fallback: testing all orientations from base PDF...");

        await worker.setParameters({
          user_defined_dpi: (72 * ultraQuality).toString(),
          tessedit_pageseg_mode: '1' as any, // Automatic with OSD
          tessedit_char_whitelist: '',
        });

        const tests = [
          { rotation: 0, mirrored: false, mirroredV: false },
          { rotation: 90, mirrored: false, mirroredV: false },
          { rotation: 180, mirrored: false, mirroredV: false },
          { rotation: 270, mirrored: false, mirroredV: false },
          { rotation: 0, mirrored: true, mirroredV: false },
          { rotation: 90, mirrored: true, mirroredV: false },
          { rotation: 180, mirrored: true, mirroredV: false },
          { rotation: 270, mirrored: true, mirroredV: false },
        ];

        let bestResult = { rotation: 0, mirrored: false, mirroredV: false, confidence: 0, textLength: 0, wordCount: 0 };
        let currentUIConfidence = 0;
        let currentUITextLength = 0;
        let currentUIWordCount = 0;

        // Test all orientations from the BASE PDF (not the already-rotated canvas)
        for (const test of tests) {
          const testCanvas = document.createElement('canvas');
          const testCtx = testCanvas.getContext('2d');
          if (!testCtx) continue;

          // Size based on test rotation
          if (test.rotation === 90 || test.rotation === 270) {
            testCanvas.width = baseCanvas.height;
            testCanvas.height = baseCanvas.width;
          } else {
            testCanvas.width = baseCanvas.width;
            testCanvas.height = baseCanvas.height;
          }

          testCtx.fillStyle = 'white';
          testCtx.fillRect(0, 0, testCanvas.width, testCanvas.height);
          testCtx.save();
          testCtx.translate(testCanvas.width / 2, testCanvas.height / 2);
          testCtx.rotate((test.rotation * Math.PI) / 180);
          testCtx.scale(test.mirrored ? -1 : 1, test.mirroredV ? -1 : 1);
          testCtx.drawImage(baseCanvas, -baseCanvas.width / 2, -baseCanvas.height / 2);
          testCtx.restore();

          // MAGIC FIX 3: Apply ULTRA preprocessing to each test
          applySmartHybridPreprocessing(testCanvas, 'ultra');

          const { data } = await worker.recognize(testCanvas);
          const textLen = data.text.trim().length;
          const confidence = data.confidence || 0;

          // MAGIC FIX 4: Count actual words (not just characters)
          const words = data.text.trim().split(/\s+/).filter(w => w.length > 2);
          const wordCount = words.length;

          console.log(`Test ${test.rotation}° (mirrored: ${test.mirrored}): confidence=${confidence.toFixed(1)}, textLen=${textLen}, words=${wordCount}`);

          // Track current UI state - this test matches what user currently sees
          if (test.rotation === rotation && test.mirrored === mirrored && test.mirroredV === mirroredV) {
            currentUIConfidence = confidence;
            currentUITextLength = textLen;
            currentUIWordCount = wordCount;
            console.log(`  ↑ This is the CURRENT UI state`);
          }

          // MAGIC FIX 5: HEAVILY penalize 90/270 degree orientations
          // Sideways text should have MUCH lower scores
          let rotationPenalty = 1.0;
          if (test.rotation === 90 || test.rotation === 270) {
            rotationPenalty = 0.5; // 50% penalty for sideways text
            console.log(`  ⚠ Applying 50% penalty for sideways orientation`);
          }

          // MAGIC FIX 6: Improved scoring that prioritizes word count over raw text length
          // Formula: (confidence × 0.4) + (wordCount × 0.4) + (textLength × 0.2)
          const score = ((confidence * 0.4) + (wordCount * 0.4) + (textLen * 0.2)) * rotationPenalty;
          const bestScore = (bestResult.confidence * 0.4) + (bestResult.wordCount * 0.4) + (bestResult.textLength * 0.2);

          console.log(`  Score: ${score.toFixed(2)} (best so far: ${bestScore.toFixed(2)})`);

          if (score > bestScore && confidence >= 15) { // Lower threshold to catch poor scans
            bestResult = { ...test, confidence: confidence, textLength: textLen, wordCount: wordCount };
            console.log(`  ✓ New best result!`);
          }
        }

        console.log(`\n=== FINAL RESULTS ===`);
        console.log(`Best result: ${bestResult.rotation}° (confidence: ${bestResult.confidence.toFixed(1)}, words: ${bestResult.wordCount}, textLen: ${bestResult.textLength})`);
        console.log(`Current state: ${rotation}° (confidence: ${currentUIConfidence.toFixed(1)}, words: ${currentUIWordCount}, textLen: ${currentUITextLength})`);

        // MAGIC FIX 7: Much more aggressive "better than current" detection
        const rotationChanged = bestResult.rotation !== rotation || bestResult.mirrored !== mirrored || bestResult.mirroredV !== mirroredV;

        // If current is 90/270 and best is 0/180, apply it even with small improvement
        const currentIsSideways = (rotation === 90 || rotation === 270);
        const bestIsNormal = (bestResult.rotation === 0 || bestResult.rotation === 180);

        const isActuallyBetter =
          (currentIsSideways && bestIsNormal && bestResult.confidence > 20) || // Force fix sideways
          (bestResult.confidence > currentUIConfidence + 2) ||
          (bestResult.wordCount > currentUIWordCount * 1.1 && bestResult.confidence > 25);

        console.log(`Rotation changed: ${rotationChanged}, Actually better: ${isActuallyBetter}`);
        console.log(`Current sideways: ${currentIsSideways}, Best normal: ${bestIsNormal}`);

        if (rotationChanged && isActuallyBetter) {
          console.log(`✓ Applying better orientation: ${bestResult.rotation}°`);
          setRotation(bestResult.rotation);
          setMirrored(bestResult.mirrored);
          setMirroredV(bestResult.mirroredV);
        } else {
          console.log(`✗ Current orientation is already best`);
          alert(t("rotate_tool.page_already_correct"));
        }
      } else {
        // OSD was successful - apply the detected rotation
        if (detectedRotation !== rotation || detectedMirrored !== mirrored || detectedMirroredV !== mirroredV) {
          console.log(`✓ Applying OSD-detected orientation: ${detectedRotation}°`);
          setRotation(detectedRotation);
          setMirrored(detectedMirrored);
          setMirroredV(detectedMirroredV);
        } else {
          console.log(`✓ OSD confirms current orientation is correct`);
          alert(t("rotate_tool.page_already_correct"));
        }
      }

      await worker.terminate();

    } catch (err) {
      console.error("OCR Page Error:", err);
      alert("OCR detection failed. Please try rotating manually or adjusting OCR quality settings.");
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

      // Cancel any ongoing render task
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
        renderTaskRef.current = null;
      }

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

          // Start render and track the task
          renderTaskRef.current = pdfPage.render({
            canvasContext: context,
            viewport: viewport
          });

          await renderTaskRef.current.promise;
          renderTaskRef.current = null; // Clear after successful render
        }
      } catch (error: any) {
        // Ignore cancellation errors
        if (error?.name !== 'RenderingCancelledException') {
          console.error("Error rendering preview:", error);
        }
      } finally {
        setRendering(false);
      }
    };
    renderPage();

    // Cleanup: cancel render on unmount
    return () => {
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
        renderTaskRef.current = null;
      }
    };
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
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/15 p-4 animate-in fade-in duration-300">
      <div
        ref={dialogRef}
        onMouseDown={handleMouseDown}
        className={`bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden border border-slate-200 dark:border-slate-800 ${isDragging ? '' : 'transition-all scale-in duration-300'}`}
        style={{
          transform: `translate(${position.x}px, ${position.y}px)`,
          cursor: isDragging ? 'grabbing' : 'default',
          willChange: isDragging ? 'transform' : 'auto'
        }}
      >
        <div className="dialog-header p-4 border-b border-indigo-200 dark:border-indigo-900 flex justify-between items-center bg-gradient-to-r from-indigo-500 to-indigo-600 dark:from-indigo-700 dark:to-indigo-800 cursor-move select-none">
          <div>
            <h3 className="font-bold text-lg text-white flex items-center gap-2">
              <GripVertical size={18} className="opacity-60" />
              {t("Preview")}
            </h3>
            <p className="text-xs text-indigo-100 dark:text-indigo-200">{t("Page")} {pageIndex + 1} of {totalPages} • {rotation}° {t("Rotate")}</p>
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
            <button onClick={onClose} className="p-2 rounded-full hover:bg-white/20 dark:hover:bg-white/10 text-white transition-colors">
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
          <div className="flex items-center gap-2">
            <button
              onClick={() => onNavigate(pageIndex - 1)}
              disabled={pageIndex === 0}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 font-bold transition-all disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-2"
              title="Previous Page (←)"
            >
              <ChevronLeft size={18} />
              Previous
            </button>
            <button
              onClick={() => onNavigate(pageIndex + 1)}
              disabled={pageIndex >= totalPages - 1}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 font-bold transition-all disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-2"
              title="Next Page (→)"
            >
              Next
              <ChevronRight size={18} />
            </button>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => onKeep(rotation, mirrored, mirroredV)}
              className="px-6 py-2 rounded-xl bg-indigo-600 text-white font-bold transition-all shadow-lg hover:bg-indigo-700 flex items-center gap-2"
              title="Apply changes to this page"
            >
              <Check size={18} />
              {t("rotate_tool.keep_changes")}
            </button>
            <button
              onClick={() => onKeepAsOCR(rotation, mirrored, mirroredV)}
              className="px-6 py-2 rounded-xl bg-emerald-600 text-white font-bold transition-all shadow-lg hover:bg-emerald-700 flex items-center gap-2"
              title="Accept this orientation as OCR auto-correction"
            >
              <Wand2 size={18} />
              Accept OCR
            </button>
          </div>
          <button
            onClick={onClose}
            className="px-6 py-2 rounded-xl bg-slate-600 hover:bg-slate-700 text-white font-bold transition-all shadow-lg flex items-center gap-2"
          >
            <X size={18} />
            Close
          </button>
        </div>
      </div>
    </div >
  );
};

export const RotateTool = ({ initialFile = null }: { initialFile?: UploadedFile | null }) => {
  const { t } = useTranslation();
  const [file, setFile] = useState<UploadedFile | null>(null);

  // Load initialFile when provided
  useEffect(() => {
    if (initialFile) {
      loadFile(initialFile);
    }
  }, [initialFile]);
  const [pages, setPages] = useState<PageItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [previewPage, setPreviewPage] = useState<PageItem | null>(null);
  const [previewFile, setPreviewFile] = useState<File | null>(null); // Modified PDF for preview
  const [previewGenerating, setPreviewGenerating] = useState(false);
  const [status, setStatus] = useState<MergeStatus>(MergeStatus.IDLE);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [zoomLevel, setZoomLevel] = useState(0); // 0: Small (Default), 1: Medium, 2: Large
  const [ocrProcessing, setOcrProcessing] = useState(false);
  const [ocrStopping, setOcrStopping] = useState(false); // Track if OCR is being stopped
  const [ocrProgress, setOcrProgress] = useState({ current: 0, total: 0 });
  const [ocrMinConfidence, setOcrMinConfidence] = useState(60); // Minimum confidence to accept (0-100)
  const [ocrMinImprovement, setOcrMinImprovement] = useState(15); // Minimum improvement required (0-100)
  const [ocrQuality, setOcrQuality] = useState(2.0); // Default bumped to 2.0x for better detection
  const [ocrSettingsOpen, setOcrSettingsOpen] = useState(false); // OCR settings sidebar visibility
  const ocrCancelRef = useRef(false); // Flag to cancel OCR processing
  const ocrStartTimeRef = useRef<number | null>(null); // Track OCR start time for calculations
  const [ocrEstimatedTime, setOcrEstimatedTime] = useState<string>(''); // Estimated time remaining
  const [rearrangeDialogOpen, setRearrangeDialogOpen] = useState(false);
  const [pageNumberPosition, setPageNumberPosition] = useState<'header' | 'footer'>('footer');
  const [rearrangeProgress, setRearrangeProgress] = useState({ current: 0, total: 0 });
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
  const [ocrDPI, setOcrDPI] = useState<number>(2.0); // 1.0 = normal, 2.0 = high, 3.0 = ultra
  const [ocrPreprocessing, setOcrPreprocessing] = useState<'normal' | 'aggressive'>('normal');
  const [useCharacterWhitelist, setUseCharacterWhitelist] = useState(true);
  const [showProtectedModal, setShowProtectedModal] = useState(false);
  const [showEncryptedModal, setShowEncryptedModal] = useState(false);
  const [encryptedFileName, setEncryptedFileName] = useState('');
  const [encryptedFileType, setEncryptedFileType] = useState('');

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

  // Reset download status when pages are modified after successful download
  // This ensures the "Save" button reappears and regenerates the PDF with new changes
  useEffect(() => {
    if (status === MergeStatus.SUCCESS && pages.length > 0) {
      // Reset to IDLE so user can save again with new changes
      setStatus(MergeStatus.IDLE);
      // Clean up old download URL
      if (downloadUrl) {
        URL.revokeObjectURL(downloadUrl);
        setDownloadUrl(null);
      }
    }
  }, [pages]); // Watch for any changes to pages array

  // Generate preview file when preview page is selected or pages change
  useEffect(() => {
    let cancelled = false;

    if (previewPage && file) {
      console.log('🔄 Regenerating preview file for page:', previewPage.id, 'with current pages state');
      setPreviewFile(null); // Clear old preview to show loading
      generatePreviewFile().then(modifiedFile => {
        if (!cancelled && modifiedFile) {
          console.log('✅ Preview file generated successfully');
          setPreviewFile(modifiedFile);
        }
      }).catch(error => {
        if (!cancelled) {
          console.error('❌ Failed to generate preview file:', error);
        }
      });
    }

    return () => {
      cancelled = true; // Cleanup: cancel any pending async operations
    };
  }, [previewPage, pages]); // Regenerate when preview page OR pages state changes

  const handleFileSelected = (files: UploadedFile[]) => {
    if (files.length > 0) {
      loadFile(files[0]);
    }
  };

  const loadFile = async (uploadedFile: UploadedFile) => {
    console.log("Loading file into RotateTool:", uploadedFile.name);
    setLoading(true);
    setPages([]);
    setSelectedIds([]);
    setPreviewPage(null);
    setStatus(MergeStatus.IDLE);
    setDownloadUrl(null);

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
      // Clone the buffer because getDocument might detach it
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
    console.log('🔧 generatePdfBytes - modifications:', modifications);
    return await modifyPdfPages(file.file, modifications);
  };

  // Generate a modified PDF file for preview with current transformations
  const generatePreviewFile = async (): Promise<File | null> => {
    if (!file || pages.length === 0) return null;

    try {
      setPreviewGenerating(true);
      const resultBytes = await generatePdfBytes(pages);
      if (resultBytes) {
        const blob = new Blob([resultBytes as any], { type: 'application/pdf' });
        const modifiedFile = new File([blob], file.name, { type: 'application/pdf' });
        return modifiedFile;
      }
      return null;
    } catch (error) {
      console.error('Error generating preview file:', error);
      return null;
    } finally {
      setPreviewGenerating(false);
    }
  };


  const handleSave = async () => {
    if (!file || pages.length === 0) return;

    setProcessing(true);
    setStatus(MergeStatus.PROCESSING);
    try {
      const resultBytes = await generatePdfBytes(pages);
      if (resultBytes) {
        const tempFile = new File([resultBytes as any], 'temp.pdf', { type: 'application/pdf' });
        const bytesWithProducer = await setPdfMetadata(tempFile, { producer: getDefaultPdfProducer(), creator: getDefaultPdfProducer() });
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
        const tempFile = new File([resultBytes as any], 'temp.pdf', { type: 'application/pdf' });
        const bytesWithProducer = await setPdfMetadata(tempFile, { producer: getDefaultPdfProducer(), creator: getDefaultPdfProducer() });
        const blob = new Blob([bytesWithProducer], { type: 'application/pdf' });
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
    if (selectedIds.length === 0) return;

    const selectedPages = pages.filter(p => selectedIds.includes(p.id));
    setProcessing(true);
    try {
      const resultBytes = await generatePdfBytes(selectedPages);
      if (resultBytes) {
        const tempFile = new File([resultBytes as any], 'temp.pdf', { type: 'application/pdf' });
        const bytesWithProducer = await setPdfMetadata(tempFile, { producer: getDefaultPdfProducer(), creator: getDefaultPdfProducer() });
        const blob = new Blob([bytesWithProducer], { type: 'application/pdf' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `selected_pages_${file?.name || 'document.pdf'}`;
        a.click();
        URL.revokeObjectURL(url);
      } else {
        throw new Error("Failed to generate PDF");
      }
    } catch (e) {
      console.error(e);
      alert("Failed to export selected pages.");
    } finally {
      setProcessing(false);
    }
  };

  const handleStopOCR = () => {
    setOcrStopping(true);
    ocrCancelRef.current = true;
  };

  const handleAutoCorrect = async () => {
    if (!file || pages.length === 0) return;

    setOcrProcessing(true);
    setOcrProgress({ current: 0, total: pages.length });
    ocrCancelRef.current = false; // Reset cancel flag
    ocrStartTimeRef.current = Date.now(); // Track start time
    setOcrEstimatedTime('Calculating...');

    try {
      // MAGIC FIX 1: Use ULTRA-HIGH quality for better detection
      const ultraQuality = Math.max(3.0, ocrQuality); // Minimum 3x

      // Initialize worker with quiet logger and specific parameters
      const worker = await createWorker('eng', 1, {
        logger: () => { } // Quiet logger
      });

      // Set explicit DPI to stop "Estimating resolution" noise and improve consistency
      await worker.setParameters({
        user_defined_dpi: (72 * ultraQuality).toString(),
        tessedit_pageseg_mode: '1' as any, // PASS 1: Automatic segmentation with OSD (Orientation and Script Detection)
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

        // Skip pages that user has manually locked
        if (page.userLocked) {
          console.log(`⏭️ Skipping page ${page.originalIndex + 1} - user has manually edited it`);
          continue;
        }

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
          // Render page at ULTRA-HIGH resolution
          const pdfPage = await pdf.getPage(page.originalIndex + 1);
          const tempCanvas = document.createElement('canvas');
          const tempCtx = tempCanvas.getContext('2d');
          const view = pdfPage.getViewport({ scale: ultraQuality });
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
          ];

          let bestConfig = {
            rotation: page.rotation,
            mirrored: page.mirrored,
            mirroredV: page.mirroredV,
            confidence: 0,
            textLength: 0,
            wordCount: 0
          };
          let currentUIConfidence = 0;
          let currentUITextLength = 0;
          let currentUIWordCount = 0;
          let currentConfidence = 0;

          for (const test of tests) {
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

            // MAGIC FIX 2 & 3: Apply ULTRA preprocessing to each test
            applySmartHybridPreprocessing(canvas, 'ultra');

            const { data } = await worker.recognize(canvas);
            const textLen = data.text.trim().length;
            const confidence = data.confidence || 0;

            // MAGIC FIX 4: Count actual words (not just characters)
            const words = data.text.trim().split(/\s+/).filter(w => w.length > 2);
            const wordCount = words.length;

            // Baseline: Store current orientation's performance
            if (test.rotation === page.rotation && test.mirrored === page.mirrored && test.mirroredV === page.mirroredV) {
              currentUIConfidence = confidence;
              currentUITextLength = textLen;
              currentUIWordCount = wordCount;
              currentConfidence = confidence;
            }

            // MAGIC FIX 5: HEAVILY penalize 90/270 degree orientations
            let rotationPenalty = 1.0;
            if (test.rotation === 90 || test.rotation === 270) {
              rotationPenalty = 0.5; // 50% penalty for sideways text
            }

            // MAGIC FIX 6: Improved scoring that prioritizes word count over raw text length
            const score = ((confidence * 0.4) + (wordCount * 0.4) + (textLen * 0.2)) * rotationPenalty;
            const bestScore = (bestConfig.confidence * 0.4) + (bestConfig.wordCount * 0.4) + (bestConfig.textLength * 0.2);

            if (score > bestScore && confidence >= 15) {
              bestConfig = {
                rotation: test.rotation,
                mirrored: test.mirrored,
                mirroredV: test.mirroredV,
                confidence: confidence,
                textLength: textLen,
                wordCount: wordCount
              };
            }
          }

          // MAGIC FIX 7: Much more aggressive "better than current" detection
          const rotationChanged = bestConfig.rotation !== page.rotation || bestConfig.mirrored !== page.mirrored || bestConfig.mirroredV !== page.mirroredV;

          // If current is 90/270 and best is 0/180, apply it even with small improvement
          const currentIsSideways = (page.rotation === 90 || page.rotation === 270);
          const bestIsNormal = (bestConfig.rotation === 0 || bestConfig.rotation === 180);

          const isActuallyBetter =
            (currentIsSideways && bestIsNormal && bestConfig.confidence > 20) || // Force fix sideways
            (bestConfig.confidence > currentUIConfidence + 2) ||
            (bestConfig.wordCount > currentUIWordCount * 1.1 && bestConfig.confidence > 25);

          if (rotationChanged && isActuallyBetter) {
            changesNeeded++;
            console.log(`Page ${page.originalIndex + 1}: ${page.rotation}° → ${bestConfig.rotation}° (confidence: ${currentUIConfidence.toFixed(1)} → ${bestConfig.confidence.toFixed(1)}, words: ${currentUIWordCount} → ${bestConfig.wordCount})`);

            // Update page in real-time as soon as OCR completes for that page
            setPages(prevPages => prevPages.map(p => {
              if (p.id === page.id && !p.userLocked) { // Don't update if user has locked this page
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

      // Pages are already updated in real-time (lines 1284-1296), no need to reapply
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
      setOcrStopping(false);
      setOcrProgress({ current: 0, total: 0 });
      ocrStartTimeRef.current = null;
      setOcrEstimatedTime('');
    }
  };



  /**
   * Enhances a canvas for better OCR results.
   */
  const preprocessCanvasForOCR = (canvas: HTMLCanvasElement) => {
    // 1. First sharpen the image to define edges
    sharpenCanvas(canvas);

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;

    let min = 255;
    let max = 0;
    const grays = new Uint8ClampedArray(data.length / 4);

    for (let i = 0; i < data.length; i += 4) {
      const gray = Math.round(data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114);
      grays[i / 4] = gray;
      if (gray < min) min = gray;
      if (gray > max) max = gray;
    }

    const range = max - min;
    // Aggressive threshold for low contrast
    const threshold = range > 15 ? min + (range * 0.6) : 128;

    for (let i = 0; i < data.length; i += 4) {
      const g = grays[i / 4];
      const newVal = g < threshold ? 0 : 255;
      data[i] = data[i + 1] = data[i + 2] = newVal;
      data[i + 3] = 255;
    }

    ctx.putImageData(imageData, 0, 0);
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
            shareTitle={`${t("Rotate PDF Pages Title")} | PDFZaf - PDF Tools`}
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
              <div className="w-12 h-12 bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 rounded-2xl flex items-center justify-center mb-4"><RotateCw size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t("rotate_tool.rotate_individual")}</h4>
              <p className="text-xs text-slate-400 dark:text-slate-500">{t("rotate_tool.rotate_individual_desc")}</p>
            </div>
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-sky-50 dark:bg-sky-900/40 text-sky-600 dark:text-sky-400 rounded-2xl flex items-center justify-center mb-4"><RotateCw className="rotate-180" size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t("rotate_tool.bulk_action")}</h4>
              <p className="text-xs text-slate-400 dark:text-slate-500">{t("rotate_tool.bulk_action_desc")}</p>
            </div>
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-emerald-50 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 rounded-2xl flex items-center justify-center mb-4"><Maximize2 size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t("rotate_tool.live_preview")}</h4>
              <p className="text-xs text-slate-400 dark:text-slate-500">{t("rotate_tool.live_preview_desc")}</p>
            </div>
          </div>

          {/* TECHNOLOGY BEHIND THE MAGIC SECTION */}
          <div className="mt-12 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <div className="relative p-8 rounded-[2.5rem] bg-gradient-to-br from-indigo-50/50 to-sky-50/50 dark:from-indigo-900/10 dark:to-sky-900/10 border border-indigo-100 dark:border-indigo-800 overflow-hidden shadow-sm">
              <div className="absolute -right-8 -bottom-8 opacity-[0.03] dark:opacity-[0.05] pointer-events-none">
                <RefreshCw size={200} />
              </div>

              <div className="relative z-10 space-y-8">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 bg-white dark:bg-slate-800 rounded-2xl flex items-center justify-center shadow-sm border border-slate-100 dark:border-slate-800">
                    <RefreshCw size={28} className="text-indigo-600 dark:text-indigo-400" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">{t('rotate_info.title')}</h2>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest leading-none mt-1">{t('rotate_info.subtitle')}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                  <div className="space-y-5">
                    <div className="flex items-center gap-2">
                      <div className="w-10 h-10 bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 rounded-xl flex items-center justify-center shrink-0 shadow-sm">
                        <RefreshCw size={20} />
                      </div>
                      <h3 className="font-black text-xl text-slate-800 dark:text-white">{t('rotate_info.what_title')}</h3>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed font-bold">
                      {t('rotate_info.what_desc')}
                    </p>
                    <ul className="space-y-3">
                      {[1, 2, 3, 4].map((i) => (
                        <li key={i} className="flex items-start gap-3 group">
                          <div className="mt-1.5 w-2 h-2 rounded-full bg-indigo-500 group-hover:scale-125 transition-transform shrink-0 shadow-sm shadow-indigo-500/20" />
                          <span className="text-sm text-slate-600 dark:text-slate-400 font-bold group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                            {t(`rotate_info.what_item${i}`)}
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
                      <h3 className="font-black text-xl text-slate-800 dark:text-white">{t('rotate_info.why_title')}</h3>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed font-bold">
                      {t('rotate_info.why_desc')}
                    </p>
                    <ul className="space-y-3">
                      {[1, 2, 3, 4].map((i) => (
                        <li key={i} className="flex items-start gap-3 group">
                          <div className="mt-1.5 w-2 h-2 rounded-full bg-emerald-500 group-hover:scale-125 transition-transform shrink-0 shadow-sm shadow-emerald-500/20" />
                          <span className="text-sm text-slate-600 dark:text-slate-400 font-bold group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                            {t(`rotate_info.why_item${i}`)}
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
                      <h3 className="font-black text-xl text-slate-800 dark:text-white">{t('rotate_info.tech_title')}</h3>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">{t('rotate_info.tech_subtitle')}</p>
                    </div>
                  </div>

                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed font-bold mb-6">
                    {t('rotate_info.tech_desc')}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {[1, 2, 3, 4].map((i) => (
                      <div key={i} className="p-4 rounded-2xl bg-white/50 dark:bg-slate-800/50 border border-indigo-50 dark:border-indigo-900/20 hover:border-indigo-200 transition-colors">
                        <h4 className="font-black text-sm text-indigo-600 dark:text-indigo-400 mb-1">{t(`rotate_info.tech_item${i}`)}</h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{t(`rotate_info.tech_item${i}_desc`)}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Technology Behind the Magic (Legacy) - Removing this in favor of the new section above */}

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
              disabled={ocrStopping}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white transition-colors flex items-center gap-2 border border-rose-700 disabled:opacity-70 disabled:cursor-not-allowed"
              title="Stop OCR processing"
            >
              {ocrStopping ? <Loader2 size={18} className="animate-spin" /> : <X size={18} />}
              <span className="hidden sm:inline">{ocrStopping ? 'Stopping...' : 'Stop OCR'}</span>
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

          <button
            onClick={() => setRearrangeDialogOpen(true)}
            disabled={ocrProcessing || processing}
            className="px-4 py-2 rounded-xl bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-200 dark:hover:bg-indigo-900/50 transition-colors flex items-center gap-2 border border-indigo-300 dark:border-indigo-700"
            title={t("rotate_tool.rearrange_by_numbers_desc")}
          >
            <LayoutList size={18} />
            <span className="hidden sm:inline">{t("rotate_tool.rearrange_by_numbers")}</span>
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

            {previewPage && file && (() => {
              // Always get the current page state from the pages array to avoid stale state
              const currentPage = pages.find(p => p.id === previewPage.id);
              if (!currentPage) return null;

              // Show loading overlay while generating preview
              if (previewGenerating || !previewFile) {
                return (
                  <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm">
                    <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl p-8 flex flex-col items-center gap-4">
                      <Loader2 className="animate-spin text-indigo-500" size={48} />
                      <p className="text-slate-700 dark:text-slate-300 font-bold text-lg">Generating Preview...</p>
                      <p className="text-slate-500 dark:text-slate-400 text-sm">Applying transformations to PDF</p>
                    </div>
                  </div>
                );
              }

              // IMPORTANT: The previewFile already has all transformations baked in
              // So we pass 0 rotation and no mirroring to the PreviewModal
              // Any changes made in the preview will be relative to the already-transformed state
              return (
                <PreviewModal
                  file={previewFile}
                  pageIndex={currentPage.originalIndex}
                  totalPages={pages.length}
                  initialRotation={0}
                  initialMirrored={false}
                  initialMirroredV={false}
                  ocrSettings={{ minConfidence: ocrMinConfidence, minImprovement: ocrMinImprovement, quality: ocrQuality }}
                  onClose={() => {
                    setPreviewPage(null);
                    setPreviewFile(null); // Clean up preview file
                  }}
                  onNavigate={(newPageIndex) => {
                    // Find the page with the new originalIndex
                    const newPage = pages.find(p => p.originalIndex === newPageIndex);
                    if (newPage) {
                      setPreviewPage(newPage);
                    }
                  }}
                  onKeep={async (rotation, mirrored, mirroredV) => {
                    console.log('📝 Preview onKeep called (deltas):', { rotation, mirrored, mirroredV, pageId: currentPage.id });
                    // rotation, mirrored, mirroredV are DELTAS from the preview modal
                    // We need to ADD them to the current page state
                    setPages(prev => prev.map(p => {
                      if (p.id === currentPage.id) {
                        // Calculate new absolute rotation
                        const newRotation = (currentPage.rotation + rotation) % 360;
                        const newMirrored = currentPage.mirrored !== mirrored; // XOR for toggle
                        const newMirroredV = currentPage.mirroredV !== mirroredV; // XOR for toggle

                        const wasChanged = newRotation !== currentPage.rotation || newMirrored !== currentPage.mirrored || newMirroredV !== currentPage.mirroredV;
                        const manuallyFixed = wasChanged;
                        const userLocked = wasChanged;
                        const autoCorrected = p.autoCorrected && !wasChanged;

                        const updated = { ...p, rotation: newRotation, mirrored: newMirrored, mirroredV: newMirroredV, manuallyFixed, autoCorrected, userLocked };
                        console.log('📝 Updating page (userLocked:', userLocked, '):', updated);
                        return updated;
                      }
                      return p;
                    }));
                    // Preview will auto-regenerate via useEffect when pages state changes
                    // Don't close the dialog - let user navigate to other pages or close manually
                  }}
                  onKeepAsOCR={async (rotation, mirrored, mirroredV) => {
                    // rotation, mirrored, mirroredV are DELTAS from the preview modal
                    setPages(prev => prev.map(p => {
                      if (p.id === currentPage.id) {
                        // Calculate new absolute rotation
                        const newRotation = (currentPage.rotation + rotation) % 360;
                        const newMirrored = currentPage.mirrored !== mirrored; // XOR for toggle
                        const newMirroredV = currentPage.mirroredV !== mirroredV; // XOR for toggle

                        return { ...p, rotation: newRotation, mirrored: newMirrored, mirroredV: newMirroredV, autoCorrected: true, manuallyFixed: false };
                      }
                      return p;
                    }));
                    // Preview will auto-regenerate via useEffect when pages state changes
                    // Don't close the dialog - let user navigate to other pages or close manually
                  }}
                />
              );
            })()}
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
      {/* Professional Centered Dialog - Matching Reorganize PDF */}
      {rearrangeDialogOpen && (
        <>
          {/* Professional Centered Dialog - Matching Reorganize PDF */}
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
                    className="w-full px-8 py-4 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-black uppercase text-xs tracking-widest shadow-xl shadow-rose-600/20 transition-all flex items-center justify-center gap-3"
                  >
                    <X size={16} />
                    {t('rotate_tool.stop_processing')}
                  </button>
                )}
              </div>
            </div>
          </div>
        </>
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
