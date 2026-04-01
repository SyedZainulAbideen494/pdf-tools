import React, { useState, useEffect, useRef, useCallback, useTransition, useLayoutEffect, useMemo } from 'react';
import { FileUploader } from '../FileUploader';
import { UploadedFile, ToolType } from '../../types';
import { addSignaturesToPdf, addTextAnnotationsToPdf, applyFullModificationsToPdf, setPdfMetadata, analyzePdfStructure, formatFileSize, detectSteganography, getRawPdfPermissions, getPdfExpirationDate, SteganographyAnalysisResult } from '../../services/pdfService';
import * as pdfjsLib from 'pdfjs-dist';
import {
  ZoomIn, ZoomOut, RotateCw, RotateCcw, Printer,
  Trash2, Loader2, Maximize, Minimize, Maximize2, Minimize2, Columns, FileText,
  Search, List, ChevronLeft, ChevronRight, PenTool, Download,
  Check, X, Eye, EyeOff, Moon, Sun, ExternalLink, Brush, Layout, LayoutGrid, Sparkles,
  BookOpen, RefreshCcw, Save, XCircle, Calendar, Type, Plus, Minus as MinusIcon,
  Bold, Italic, Underline, AlignLeft, AlignCenter, AlignRight, Move, StretchHorizontal, Scan,
  RefreshCw, CheckCircle2, Droplet, Settings, Activity, AlertCircle,
  Copy, ChevronUp, ChevronDown, Square, Menu,
  ArrowUpDown, ArrowLeftRight, Presentation, Split, Contrast, Play, Pause, Timer, Dices,
  Shield, AlertTriangle, Info, Microscope, Zap, Bell,
  CaseSensitive, WholeWord, Regex, Ruler, Keyboard, Hand, Home, Smartphone
} from 'lucide-react';
import HTMLFlipBook from 'react-pageflip';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../hooks/useTheme';
import { GoogleAd } from '../GoogleAd';
import { ToolInitialHeader } from '../ToolInitialHeader';
import { ShareButtons } from '../ShareButtons';
import { PasswordPromptModal } from '../PasswordPromptModal';
import { LocalEmbedPDF } from '../viewer/LocalEmbedPDF';

import { PDFDocument, rgb, StandardFonts } from '@cantoo/pdf-lib';
import { pdfWorkerManager } from '../../services/pdfWorkerManager';
import {
  computeDocumentFingerprint,
  fetchPageHitCounts,
  formatHitCountDisplay,
  incrementPageHit,
} from '../../services/pageHitCounter';

// Ensure worker is set
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

interface PendingSignature {
  id: string;
  pageIndex: number;
  pdfX: number; // Bottom-left X
  pdfY: number; // Bottom-left Y
  pdfWidth: number;
  pdfHeight: number;
  dataUrl: string;
}

interface TextAnnotation {
  id: string;
  pageIndex: number;
  x: number;
  y: number;
  text: string;
  fontSize: number;
  fontFamily: string;
  color: string;
  letterSpacing: number;
  lineHeight: number;
  isBold?: boolean;
  isItalic?: boolean;
  isUnderline?: boolean;
  textAlign?: 'left' | 'center' | 'right';
  backgroundColor?: string;
  opacity?: number;
  rotation?: number;
  padding?: number;
  borderRadius?: number;
  borderWidth?: number;
  borderColor?: string;
  width?: number;
}

type MeasurementType = 'distance' | 'perimeter' | 'area';

interface Measurement {
  id: string;
  pageIndex: number;
  type: MeasurementType;
  points: { pdfX: number, pdfY: number }[]; // In PDF points
  label: string;
  color: string;
  unit: string;
  scale: number; // Conversion factor from PDF points to units
}

interface PdfPageProps {
  page: any;
  scale: number;
  rotation: number;
  pageIndex: number;
  isSigningMode: boolean;
  isNightMode: boolean;
  isGrayscale: boolean;
  signatureData: string | null;
  pendingSignatures: PendingSignature[];
  onPageClick: (pageIndex: number, x: number, y: number) => void;
  onUpdatePending: (id: string, update: Partial<PendingSignature>) => void;
  onRemovePending: (id: string) => void;
  isReaderMode?: boolean;
  searchResults?: { pageIndex: number, rect: { x: number, y: number, width: number, height: number } }[];
  currentMatchIndex?: number;
  // Text annotation props
  isTextMode?: boolean;
  textAnnotations?: TextAnnotation[];
  onTextClick?: (pageIndex: number, x: number, y: number) => void;
  onUpdateText?: (id: string, update: Partial<TextAnnotation>) => void;
  onRemoveText?: (id: string) => void;
  selectedTextId?: string | null;
  onSelectText?: (id: string | null) => void;
  editingTextId?: string | null;
  onEditText?: (id: string | null) => void;
  pdfDoc?: any;
  isInverted?: boolean;
  isMeasureMode?: boolean;
  measurements?: Measurement[];
  onAddMeasurement?: (m: Measurement) => void;
  onRemoveMeasurement?: (id: string) => void;
  measureType?: MeasurementType;
  measureUnit?: 'in' | 'cm' | 'mm' | 'pt';
  isPinching?: boolean;
}

const PdfPage = React.forwardRef<HTMLDivElement, PdfPageProps>(({
  page, scale, rotation, pageIndex, isSigningMode, isNightMode, isGrayscale, signatureData, pendingSignatures = [],
  onPageClick, onUpdatePending, onRemovePending, isReaderMode, searchResults = [],
  isTextMode, textAnnotations = [], onTextClick, onUpdateText, onRemoveText, selectedTextId, onSelectText, editingTextId, onEditText,
  pdfDoc, isInverted = false, currentMatchIndex,
  isMeasureMode, measurements = [], onAddMeasurement, onRemoveMeasurement, measureType = 'distance', measureUnit = 'cm',
  isPinching = false
}, ref) => {
  const { t } = useTranslation();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const placeholderRef = useRef<HTMLCanvasElement>(null);
  const transformRef = useRef<HTMLDivElement>(null);
  const [isResizing, setIsResizing] = useState<string | false>(false);
  const [isMoving, setIsMoving] = useState<string | false>(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [loading, setLoading] = useState(true);
  const annotationLayerRef = useRef<HTMLDivElement>(null);
  const textLayerRef = useRef<HTMLDivElement>(null);
  const [mousePos, setMousePos] = useState<{ x: number, y: number } | null>(null);
  const [visualRotation, setVisualRotation] = useState(rotation);
  const [currentMeasurePoints, setCurrentMeasurePoints] = useState<{ pdfX: number, pdfY: number }[]>([]);
  const [measureMousePos, setMeasureMousePos] = useState<{ x: number, y: number } | null>(null);

  const calculateMeasurement = (points: { pdfX: number, pdfY: number }[]) => {
    if (points.length < 2) return "";

    const ppu = measureUnit === 'cm' ? 28.3465 : (measureUnit === 'in' ? 72 : (measureUnit === 'mm' ? 2.83465 : 1));

    if (measureType === 'distance') {
      const p1 = points[0];
      const p2 = points[points.length - 1];
      const dist = Math.sqrt(Math.pow(p2.pdfX - p1.pdfX, 2) + Math.pow(p2.pdfY - p1.pdfY, 2));
      return `${(dist / ppu).toFixed(2)} ${measureUnit}`;
    } else if (measureType === 'perimeter') {
      let total = 0;
      for (let i = 0; i < points.length - 1; i++) {
        total += Math.sqrt(Math.pow(points[i + 1].pdfX - points[i].pdfX, 2) + Math.pow(points[i + 1].pdfY - points[i].pdfY, 2));
      }
      return `${(total / ppu).toFixed(2)} ${measureUnit}`;
    } else if (measureType === 'area') {
      if (points.length < 3) return "";
      let area = 0;
      for (let i = 0; i < points.length; i++) {
        const p1 = points[i];
        const p2 = points[(i + 1) % points.length];
        area += p1.pdfX * p2.pdfY - p2.pdfX * p1.pdfY;
      }
      area = Math.abs(area) / 2;
      const areaUnit = measureUnit === 'pt' ? 'pt²' : `${measureUnit}²`;
      return `${(area / (ppu * ppu)).toFixed(2)} ${areaUnit}`;
    }
    return "";
  };

  useEffect(() => {
    // Calculate shortest path for rotation to avoid 360-degree snap-backs
    const currentBase = visualRotation;
    const targetBase = rotation;
    let delta = (targetBase - (currentBase % 360) + 540) % 360 - 180;
    setVisualRotation(currentBase + delta);
  }, [rotation]);

  // Smooth Zoom Logic
  const [renderedScale, setRenderedScale] = useState(scale);
  const renderTaskRef = useRef<any>(null);
  const phase2HandleRef = useRef<ReturnType<typeof setTimeout> | number | null>(null);
  const hasPaintedRef = useRef(false);

  // Debounce scale updates for smooth wheel zoom, but update immediately for large leaps (Fit to Width/Page)
  useEffect(() => {
    const diff = Math.abs(scale - renderedScale);
    if (diff > 0.1) {
      setRenderedScale(scale);
    } else {
      const timeout = setTimeout(() => {
        setRenderedScale(scale);
      }, 150);
      return () => clearTimeout(timeout);
    }
  }, [scale]);

  useEffect(() => {
    let isCurrent = true;
    if (!canvasRef.current || canvasRef.current.width === 0 || canvasRef.current.height === 0) {
      hasPaintedRef.current = false;
    }

    const runPhase2 = async () => {
      if (!canvasRef.current || !page || !isCurrent) return;
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
        renderTaskRef.current = null;
      }
      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');
      if (!context) return;

      const viewport = page.getViewport({ scale: renderedScale, rotation: 0 });
      const outputScale = window.devicePixelRatio || 1;

      if (canvas.width > 0 && canvas.height > 0 && placeholderRef.current) {
        const ph = placeholderRef.current;
        ph.width = canvas.width;
        ph.height = canvas.height;
        const phCtx = ph.getContext('2d');
        if (phCtx) {
          phCtx.drawImage(canvas, 0, 0);
          placeholderRef.current.style.opacity = '1';
          canvas.style.opacity = '0';
        }
      }

      canvas.width = Math.floor(viewport.width * outputScale);
      canvas.height = Math.floor(viewport.height * outputScale);
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = 'high';
      const transform = outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : null;

      try {
        renderTaskRef.current = page.render({
          canvasContext: context,
          viewport: viewport,
          transform: transform as any,
          intent: 'display',
          renderInteractiveForms: true,
          annotationMode: 2,
        });
        await renderTaskRef.current.promise;
      } catch (err: any) {
        if (isCurrent && err.name !== 'RenderingCancelledException') {
          console.error("Page render error (Phase 2):", err);
        }
      }
      if (!isCurrent) return;
      renderTaskRef.current = null;

      if (textLayerRef.current && isCurrent) {
        try {
          textLayerRef.current.innerHTML = '';
          textLayerRef.current.style.width = `${viewport.width}px`;
          textLayerRef.current.style.height = `${viewport.height}px`;
          textLayerRef.current.style.setProperty('--scale-factor', String(renderedScale));
          const textContent = await page.getTextContent();
          const textLayer = new pdfjsLib.TextLayer({
            textContentSource: textContent,
            container: textLayerRef.current,
            viewport: viewport,
          });
          await textLayer.render();
        } catch (textErr: any) {
          if (isCurrent && textErr.name !== 'RenderingCancelledException') {
            console.warn("Text layer render warning (non-critical):", textErr.message || textErr);
          }
        }
      }

      if (annotationLayerRef.current && isCurrent) {
        try {
          annotationLayerRef.current.innerHTML = '';
          annotationLayerRef.current.style.width = `${viewport.width}px`;
          annotationLayerRef.current.style.height = `${viewport.height}px`;
          const [annotationsRaw, fieldObjects] = await Promise.all([
            page.getAnnotations(),
            pdfDoc?.getFieldObjects?.() || Promise.resolve(null),
          ]);
          const annotations = Array.isArray(annotationsRaw) ? annotationsRaw.filter(Boolean) : [];
          const annLayer = new pdfjsLib.AnnotationLayer({
            div: annotationLayerRef.current,
            viewport: viewport,
            page: page,
            accessibilityManager: null,
            annotationCanvasMap: null,
            annotationEditorUIManager: null,
            structTreeLayer: null,
            // pdf.js v5 types require these in the constructor (even if render() also receives them)
            commentManager: null,
            linkService: null as any,
            annotationStorage: pdfDoc?.annotationStorage || null,
          });
          await annLayer.render({
            viewport: viewport,
            div: annotationLayerRef.current,
            annotations,
            page,
            renderForms: true,
            intent: 'display',
            annotationStorage: pdfDoc?.annotationStorage || null,
            fieldObjects: fieldObjects || null,
            linkService: {
              externalLinkTarget: 2,
              getDestinationHash: (dest: any) => dest,
              getAnchorUrl: (anchor: any) => anchor,
              setHash: () => { },
              executeNamedAction: () => { },
              executeSetOCGState: () => { },
              pagesCount: page.pdfPage?.numPages ?? 0,
              page: pageIndex + 1,
              rotation: 0,
              isInPresentationMode: false,
              externalLinkEnabled: true,
              goToDestination: () => { },
              goToPage: () => { },
              addLinkAttributes: (link: HTMLAnchorElement | null, url: string, newWindow: boolean) => {
                if (!link) return;
                link.href = url;
                link.target = newWindow ? '_blank' : '_self';
                link.rel = 'noopener noreferrer';
              },
            } as any,
          } as any);
        } catch (annErr: any) {
          if (isCurrent && annErr.name !== 'RenderingCancelledException') {
            const msg = annErr?.message ?? '';
            if (!msg.includes("Cannot destructure property 'style'") && !msg.includes("'d' as it is null")) {
              console.warn("Annotation layer render warning (non-critical):", msg || annErr);
            }
          }
        }
      }

      if (isCurrent && canvasRef.current && placeholderRef.current) {
        canvasRef.current.style.opacity = '1';
        placeholderRef.current.style.opacity = '0';
        hasPaintedRef.current = true;
      }
    };

    const renderPage = async () => {
      if (!canvasRef.current || !page) return;

      if (typeof performance !== 'undefined' && performance.mark) {
        performance.mark(`pdf-page-render-start-${pageIndex}`);
      }

      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
        renderTaskRef.current = null;
      }
      if (phase2HandleRef.current != null) {
        if (typeof cancelIdleCallback !== 'undefined') {
          cancelIdleCallback(phase2HandleRef.current as number);
        } else {
          clearTimeout(phase2HandleRef.current);
        }
        phase2HandleRef.current = null;
      }

      setLoading(true);
      if (isReaderMode) await Promise.resolve();
      if (!isCurrent) return;

      const quickScale = Math.min(1.2, renderedScale * 0.4);
      const viewport = page.getViewport({ scale: quickScale, rotation: 0 });
      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');
      if (!context) return;

      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = 'high';
      const outputScale = window.devicePixelRatio || 1;

      if (canvas.width > 0 && canvas.height > 0 && placeholderRef.current) {
        const ph = placeholderRef.current;
        ph.width = canvas.width;
        ph.height = canvas.height;
        const phCtx = ph.getContext('2d');
        if (phCtx) {
          phCtx.drawImage(canvas, 0, 0);
          ph.style.opacity = '1';
          canvas.style.opacity = '0';
        }
      }

      canvas.width = Math.floor(viewport.width * outputScale);
      canvas.height = Math.floor(viewport.height * outputScale);
      const transform = outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : null;

      try {
        renderTaskRef.current = page.render({
          canvasContext: context,
          viewport: viewport,
          transform: transform as any,
          intent: 'display',
          renderInteractiveForms: true,
          annotationMode: 2,
        });
        await renderTaskRef.current.promise;
      } catch (err: any) {
        if (isCurrent && err.name !== 'RenderingCancelledException') {
          console.error("Page render error:", err);
        }
      }

      if (!isCurrent) return;
      renderTaskRef.current = null;
      setLoading(false);
      hasPaintedRef.current = true;
      if (canvasRef.current && placeholderRef.current) {
        canvasRef.current.style.opacity = '1';
        placeholderRef.current.style.opacity = '0';
      }

      if (typeof performance !== 'undefined' && performance.mark && performance.measure) {
        performance.mark(`pdf-page-first-paint-${pageIndex}`);
        try {
          performance.measure(
            `pdf-page-first-paint-${pageIndex}`,
            `pdf-page-render-start-${pageIndex}`,
            `pdf-page-first-paint-${pageIndex}`
          );
          const entries = performance.getEntriesByName(`pdf-page-first-paint-${pageIndex}`);
          if (entries.length && import.meta.env.DEV) {
            console.debug(`[PdfPage ${pageIndex + 1}] first paint: ${entries[0].duration.toFixed(0)}ms`);
          }
        } catch (_) { /* ignore */ }
      }

      const schedulePhase2 = () => {
        const cb = () => { runPhase2(); phase2HandleRef.current = null; };
        if (typeof requestIdleCallback !== 'undefined') {
          phase2HandleRef.current = requestIdleCallback(cb, { timeout: 200 });
        } else {
          phase2HandleRef.current = setTimeout(cb, 0);
        }
      };
      schedulePhase2();
    };

    renderPage();

    return () => {
      isCurrent = false;
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
        renderTaskRef.current = null;
      }
      if (phase2HandleRef.current != null) {
        if (typeof cancelIdleCallback !== 'undefined') {
          cancelIdleCallback(phase2HandleRef.current as number);
        } else {
          clearTimeout(phase2HandleRef.current);
        }
        phase2HandleRef.current = null;
      }
    };
  }, [page, renderedScale, isNightMode, isGrayscale]);


  const handleMouseMove = (e: React.MouseEvent) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // Use current rotation to get PDF coordinates correctly
    const viewport = page.getViewport({ scale, rotation });
    const [pdfX, pdfY] = viewport.convertToPdfPoint(x, y);

    // Use 0-rotation viewport for rendering-space coordinates (where our div layers live)
    const viewport0 = page.getViewport({ scale, rotation: 0 });
    const [vx, vy] = viewport0.convertToViewportPoint(pdfX, pdfY);

    if (isSigningMode || isTextMode || isMeasureMode) {
      setMousePos({ x: vx, y: vy });
    }

    if (isMeasureMode) {
      setMeasureMousePos({ x: pdfX, y: pdfY });
    }

    if (isResizing) {
      const sig = pendingSignatures.find(s => s.id === isResizing);
      if (sig) {
        const newWidth = Math.max(20, pdfX - sig.pdfX);
        const newHeight = newWidth * (sig.pdfHeight / sig.pdfWidth);
        onUpdatePending(sig.id, { pdfWidth: newWidth, pdfHeight: newHeight });
      } else {
        const textAnn = textAnnotations.find(t => t.id === isResizing);
        if (textAnn && onUpdateText) {
          // Resizing box width
          const [startPdfX] = viewport.convertToPdfPoint(dragStart.x, dragStart.y);
          const delta = pdfX - startPdfX;
          const newWidth = Math.max(50, (textAnn.width || 200) + delta);

          onUpdateText(textAnn.id, { width: newWidth });
          setDragStart({ x, y });
        }
      }
    }


    if (isMoving) {
      // Check if it's a signature being moved
      const sig = pendingSignatures.find(s => s.id === isMoving);
      if (sig) {
        const [startPdfX, startPdfY] = viewport.convertToPdfPoint(dragStart.x, dragStart.y);
        onUpdatePending(sig.id, {
          pdfX: sig.pdfX + (pdfX - startPdfX),
          pdfY: sig.pdfY + (pdfY - startPdfY)
        });
        setDragStart({ x, y });
      } else {
        // Check if it's a text annotation being moved
        const textAnn = textAnnotations.find(t => t.id === isMoving);
        if (textAnn && onUpdateText) {
          const [startPdfX, startPdfY] = viewport.convertToPdfPoint(dragStart.x, dragStart.y);

          onUpdateText(textAnn.id, {
            x: textAnn.x + (pdfX - startPdfX),
            y: textAnn.y + (pdfY - startPdfY)
          });
          setDragStart({ x, y });
        }
      }
    }
  };

  const handleClick = (e: React.MouseEvent) => {
    if (!canvasRef.current || !page) return;

    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const viewport = page.getViewport({ scale, rotation });
    const [pdfX, pdfY] = viewport.convertToPdfPoint(x, y);

    if (isMeasureMode) {
      if (e.detail === 2) { // Double click to finish
        if (currentMeasurePoints.length >= (measureType === 'area' ? 3 : 2)) {
          const m: Measurement = {
            id: Math.random().toString(36).substr(2, 9),
            pageIndex: pageIndex,
            type: measureType as MeasurementType,
            points: currentMeasurePoints,
            label: calculateMeasurement(currentMeasurePoints),
            color: '#6366f1',
            unit: measureUnit,
            scale: 1
          };
          onAddMeasurement?.(m);
        }
        setCurrentMeasurePoints([]);
      } else {
        setCurrentMeasurePoints([...currentMeasurePoints, { pdfX, pdfY } as any]);
      }
      return;
    }

    onPageClick(pageIndex, pdfX, pdfY);
  };

  const stopInteracting = () => {
    setIsResizing(false);
    setIsMoving(false);
  };

  const getOverlayStyles = (sig: PendingSignature) => {
    const viewport = page.getViewport({ scale, rotation: 0 });
    // Use center point for robust rotation handling
    const cx = sig.pdfX + (sig.pdfWidth / 2);
    const cy = sig.pdfY + (sig.pdfHeight / 2);
    const [vx, vy] = viewport.convertToViewportPoint(cx, cy);

    const width = sig.pdfWidth * scale;
    const height = sig.pdfHeight * scale;

    return {
      left: vx - (width / 2),
      top: vy - (height / 2),
      width: width,
      height: height,
    };
  };

  const getHighlightStyles = (rect: { x: number, y: number, width: number, height: number }) => {
    const viewport = page.getViewport({ scale, rotation: 0 });
    const [vx, vy] = viewport.convertToViewportPoint(rect.x, rect.y);
    return {
      left: vx,
      top: vy - (rect.height * scale),
      width: rect.width * scale,
      height: rect.height * scale,
    };
  };

  if (!page) {
    return (
      <div
        id={`pdf-page-${pageIndex}`}
        className="min-h-[300px] flex flex-col items-center justify-center bg-slate-100 dark:bg-slate-800 rounded-sm"
        style={{ minWidth: 200 }}
      >
        <Loader2 className="animate-spin text-indigo-500" size={28} />
        <span className="mt-2 text-sm text-slate-500 dark:text-slate-400">{t('Loading page')}...</span>
      </div>
    );
  }

  return (
    <div
      ref={ref}
      id={`pdf-page-${pageIndex}`}
      data-page-index={pageIndex}
      className={`page relative bg-white transition-all duration-500 ease-in-out rounded-sm ${!isReaderMode ? 'shadow-xl' : ''} ${isSigningMode ? 'cursor-crosshair ring-2 ring-indigo-500 ring-offset-4' : ''} ${isTextMode ? 'cursor-text ring-2 ring-purple-500 ring-offset-4' : ''}`}
      style={{
        width: page.getViewport({ scale: renderedScale, rotation }).width,
        height: page.getViewport({ scale: renderedScale, rotation }).height,
        filter: `${isGrayscale ? 'grayscale(100%) ' : ''}${isInverted ? 'invert(100%) ' : ''}${isNightMode ? 'invert(90%) hue-rotate(180deg) brightness(1.1) contrast(0.9)' : ''}`.trim() || 'none',
        transform: `scale(${scale / renderedScale}) translateZ(0)`,
        transformOrigin: 'center center',
        transition: isPinching ? 'none' : 'width 0.8s cubic-bezier(0.19, 1, 0.22, 1), height 0.8s cubic-bezier(0.19, 1, 0.22, 1), transform 0.8s cubic-bezier(0.19, 1, 0.22, 1)',
        willChange: 'transform, width, height',
        backfaceVisibility: 'hidden',
        transformStyle: 'preserve-3d',
        zIndex: (selectedTextId && textAnnotations.some(t => t.id === selectedTextId && t.pageIndex === pageIndex)) ? 10000 : 1,
        position: 'relative'
      }}
      onMouseMove={handleMouseMove}
      onMouseUp={stopInteracting}
      onMouseLeave={() => { setMousePos(null); stopInteracting(); }}
      onClick={handleClick}
    >
      <div
        className="absolute transition-transform duration-800"
        style={{
          width: page.getViewport({ scale: renderedScale, rotation: 0 }).width,
          height: page.getViewport({ scale: renderedScale, rotation: 0 }).height,
          left: '50%',
          top: '50%',
          transform: `translate(-50%, -50%) rotate(${visualRotation}deg) translateZ(0)`,
          transformOrigin: 'center center',
          transitionTimingFunction: 'cubic-bezier(0.19, 1, 0.22, 1)',
          backfaceVisibility: 'hidden',
          transformStyle: 'preserve-3d'
        }}
      >
        <canvas
          ref={canvasRef}
          className="block origin-top-left backface-hidden absolute inset-0 z-10 transition-opacity duration-200"
          style={{
            width: '100%',
            height: '100%',
          }}
        />
        {/* Placeholder Canvas for Double Buffering */}
        <canvas
          ref={placeholderRef}
          className="block origin-top-left backface-hidden absolute inset-0 z-0 pointer-events-none"
          style={{
            width: '100%',
            height: '100%',
            opacity: 0,
          }}
        />

        {/* PDF.js Text Layer (for selection) */}
        <div ref={textLayerRef} className="textLayer absolute inset-0" />

        {/* PDF.js Annotation Layer (for form fields) */}
        <div
          ref={annotationLayerRef}
          className={`annotationLayer absolute inset-0 ${(isSigningMode || isTextMode) ? 'pointer-events-none' : ''}`}
        />


        {/* Search Highlights */}
        {
          searchResults.map((res, i) => {
            if (res.pageIndex !== pageIndex) return null;
            const isActive = i === currentMatchIndex;
            return (
              <div
                key={i}
                className={`absolute mix-blend-multiply pointer-events-none z-10 transition-colors duration-300 ${isActive ? 'bg-orange-500/60 ring-1 ring-orange-600' : 'bg-yellow-400/40'}`}
                style={getHighlightStyles(res.rect)}
              />
            );
          })
        }

        {
          isSigningMode && mousePos && signatureData && (
            <div
              className="absolute pointer-events-none group"
              style={{
                left: mousePos.x,
                top: mousePos.y,
                transform: 'translate(-50%, -50%)',
                zIndex: 40
              }}
            >
              <img
                src={signatureData}
                className="opacity-60 border-2 border-indigo-500 border-dashed bg-indigo-50/10 shadow-lg"
                style={{ width: `${200 * scale}px`, height: 'auto' }}
              />
              <div className="absolute -top-10 left-1/2 -translate-x-1/2 bg-indigo-600 text-white text-[10px] px-3 py-1 rounded-full whitespace-nowrap shadow-xl font-bold animate-pulse">
                {t('Click to Place')}
              </div>
            </div>
          )
        }

        {
          isTextMode && mousePos && (
            <div
              className="absolute pointer-events-none"
              style={{
                left: mousePos.x,
                top: mousePos.y,
                zIndex: 100, // Top of everything
                pointerEvents: 'none'
              }}
            >
              <div className="w-[2px] h-6 bg-purple-600 animate-pulse absolute left-0 top-0"></div>
              <div className="absolute left-3 top-0 text-[10px] font-black bg-purple-600 text-white px-2 py-0.5 rounded shadow-lg whitespace-nowrap opacity-80 uppercase tracking-tighter">
                {t('Type Here')}
              </div>
            </div>

          )
        }

        {
          pendingSignatures.filter(s => s.pageIndex === pageIndex).map(sig => (
            <div
              key={sig.id}
              className="absolute z-40 group select-none transition-shadow"
              style={{
                ...getOverlayStyles(sig),
                cursor: isMoving === sig.id ? 'grabbing' : 'grab',
                boxShadow: isMoving === sig.id || isResizing === sig.id ? '0 0 0 2px #4f46e5, 0 20px 25px -5px rgb(0 0 0 / 0.1)' : '0 0 0 1px #4f46e5',
                transformOrigin: 'center center'
              }}
              onMouseDown={(e) => {
                e.stopPropagation();
                const rect = canvasRef.current?.getBoundingClientRect();
                if (rect) {
                  setIsMoving(sig.id);
                  setDragStart({ x: e.clientX - rect.left, y: e.clientY - rect.top });
                }
              }}
            >
              <img src={sig.dataUrl} className="w-full h-full pointer-events-none" draggable={false} />
              <div
                className="absolute -right-2 -bottom-2 w-5 h-5 bg-white border-2 border-indigo-600 rounded-full cursor-nwse-resize shadow-md flex items-center justify-center hover:scale-125 transition-transform"
                onMouseDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  setIsResizing(sig.id);
                  const rect = canvasRef.current?.getBoundingClientRect();
                  if (rect) {
                    setDragStart({ x: e.clientX - rect.left, y: e.clientY - rect.top });
                  }
                }}
              >
                <div className="w-1.5 h-1.5 bg-indigo-600 rounded-full" />
              </div>
              <div className="absolute -top-12 left-1/2 -translate-x-1/2 bg-slate-900/90 text-white text-[11px] px-3 py-1.5 rounded-lg whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-3 border border-slate-700 backdrop-blur-sm shadow-2xl">
                <span>{t('Drag to Move • Resize Handle →')}</span>
                <div className="w-[1px] h-3 bg-slate-700 mx-1" />
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemovePending(sig.id);
                  }}
                  className="text-rose-400 hover:text-rose-300 flex items-center gap-1 font-bold"
                >
                  <Trash2 size={14} /> {t('Remove')}
                </button>
              </div>
            </div>
          ))
        }

        {/* Text Annotations */}
        {
          textAnnotations?.filter(t => t.pageIndex === pageIndex).map(textAnn => {
            const isSelected = selectedTextId === textAnn.id;
            const isEditing = editingTextId === textAnn.id;
            const viewport = page.getViewport({ scale, rotation: 0 });
            const [vx, vy] = viewport.convertToViewportPoint(textAnn.x, textAnn.y);

            // Calculate the approximate height of the text in PDF units
            // Each line is approximately fontSize * lineHeight
            const lineCount = textAnn.text.split('\n').length;
            const textTop = vy;

            return (
              <div
                key={textAnn.id}
                className={`absolute cursor-move group ${isSelected ? 'ring-1 ring-purple-500' : ''}`}
                style={{
                  left: vx - (textAnn.padding || 0) * scale,
                  top: textTop - (textAnn.padding || 0) * scale,
                  fontSize: `${textAnn.fontSize * scale}px`,
                  fontFamily: `"${textAnn.fontFamily}", cursive, sans-serif`,
                  color: textAnn.color,
                  letterSpacing: `${textAnn.letterSpacing * scale}px`,
                  lineHeight: textAnn.lineHeight,
                  fontWeight: textAnn.isBold ? 'bold' : 'normal',
                  fontStyle: textAnn.isItalic ? 'italic' : 'normal',
                  textDecoration: textAnn.isUnderline ? 'underline' : 'none',
                  textAlign: textAnn.textAlign || 'left',
                  backgroundColor: textAnn.backgroundColor || 'transparent',
                  opacity: textAnn.opacity !== undefined ? textAnn.opacity : 1,
                  padding: `${(textAnn.padding || 0) * scale}px`,
                  borderRadius: `${(textAnn.borderRadius || 0) * scale}px`,
                  border: textAnn.borderWidth ? `${textAnn.borderWidth * scale}px solid ${textAnn.borderColor || textAnn.color}` : 'none',
                  zIndex: isSelected ? 40 : 30,
                  transform: `rotate(${(textAnn.rotation || 0)}deg)`,
                  transformOrigin: `${(textAnn.padding || 0) * scale}px ${(textAnn.padding || 0) * scale}px`,
                  boxSizing: 'border-box',
                  width: textAnn.width ? `${textAnn.width * scale}px` : 'auto',
                  minWidth: '50px'
                }}
                onMouseDown={(e) => {
                  e.stopPropagation();
                  if (isEditing) return;
                  const rect = canvasRef.current?.getBoundingClientRect();
                  if (rect) {
                    setIsMoving(textAnn.id);
                    setDragStart({ x: e.clientX - rect.left, y: e.clientY - rect.top });
                  }
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  onSelectText?.(textAnn.id);
                  onEditText?.(textAnn.id);
                }}
                onClick={(e) => e.stopPropagation()}
              >
                {isEditing ? (
                  <textarea
                    autoFocus
                    value={textAnn.text}
                    onChange={(e) => onUpdateText?.(textAnn.id, { text: e.target.value })}
                    onBlur={() => onEditText?.(null)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        onEditText?.(null);
                      }
                    }}
                    onFocus={(e) => {
                      const len = e.target.value.length;
                      e.target.setSelectionRange(len, len);
                    }}
                    placeholder={t('Start typing here...')}
                    className="bg-transparent border border-purple-500 rounded-none p-0 resize-none focus:outline-none focus:ring-0 min-w-[150px] min-h-[1em] placeholder:text-purple-300 dark:placeholder:text-purple-700 w-full"
                    style={{
                      fontSize: `${textAnn.fontSize * scale}px`,
                      fontFamily: `"${textAnn.fontFamily}", cursive, sans-serif`,
                      color: textAnn.color,
                      letterSpacing: `${textAnn.letterSpacing * scale}px`,
                      lineHeight: textAnn.lineHeight,
                      fontWeight: textAnn.isBold ? 'bold' : 'normal',
                      fontStyle: textAnn.isItalic ? 'italic' : 'normal',
                      textDecoration: textAnn.isUnderline ? 'underline' : 'none',
                      textAlign: textAnn.textAlign || 'left',
                      width: '100%'
                    }}
                    rows={Math.max(1, textAnn.text.split('\n').length)}
                  />
                ) : (
                  <div
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectText?.(textAnn.id);
                    }}
                    className={`whitespace-pre-wrap select-none bg-transparent p-0 rounded-none w-full ${!textAnn.text ? 'opacity-30 italic' : ''}`}
                    style={{
                      lineHeight: textAnn.lineHeight,
                      textAlign: textAnn.textAlign || 'left'
                    }}
                  >
                    {textAnn.text || "Start typing here..."}
                  </div>
                )}
                {isSelected && (
                  <>
                    {/* Inline Text Controls */}
                    <div
                      className="absolute -top-14 left-1/2 -translate-x-1/2 bg-white border border-slate-200 text-slate-700 p-1 rounded-xl shadow-2xl flex items-center gap-1 z-[99999] pointer-events-auto animate-in fade-in zoom-in-95 duration-200 whitespace-nowrap min-w-max"
                      onMouseDown={(e) => e.stopPropagation()}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        onClick={(e) => { e.stopPropagation(); onRemoveText?.(textAnn.id); }}
                        className="p-1.5 bg-rose-500/10 text-rose-500 hover:bg-rose-500 hover:text-white rounded-lg transition-all mr-1"
                        title={t('Delete')}
                      >
                        <Trash2 size={14} />
                      </button>

                      <div className="h-4 w-px bg-slate-200 mx-0.5" />

                      <div className="flex bg-slate-100 rounded-lg p-0.5 gap-0.5">
                        <button
                          onClick={(e) => { e.stopPropagation(); onUpdateText?.(textAnn.id, { isBold: !textAnn.isBold }); }}
                          className={`p-1.5 rounded-md transition-all ${textAnn.isBold ? 'bg-purple-600 text-white shadow-lg' : 'hover:bg-slate-200 text-slate-500'}`}
                          title={t('Bold')}
                        >
                          <Bold size={14} />
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); onUpdateText?.(textAnn.id, { isItalic: !textAnn.isItalic }); }}
                          className={`p-1.5 rounded-md transition-all ${textAnn.isItalic ? 'bg-purple-600 text-white shadow-lg' : 'hover:bg-slate-200 text-slate-500'}`}
                          title={t('Italic')}
                        >
                          <Italic size={14} />
                        </button>
                      </div>

                      <div className="h-4 w-px bg-slate-200 mx-0.5" />

                      <div className="flex bg-slate-100 rounded-lg p-0.5 gap-0.5">
                        <button
                          onClick={(e) => { e.stopPropagation(); onUpdateText?.(textAnn.id, { textAlign: 'left' }); }}
                          className={`p-1.5 rounded-md transition-all ${textAnn.textAlign === 'left' || !textAnn.textAlign ? 'bg-purple-600 text-white shadow-lg' : 'hover:bg-slate-200 text-slate-500'}`}
                          title={t('Align Left')}
                        >
                          <AlignLeft size={14} />
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); onUpdateText?.(textAnn.id, { textAlign: 'center' }); }}
                          className={`p-1.5 rounded-md transition-all ${textAnn.textAlign === 'center' ? 'bg-purple-600 text-white shadow-lg' : 'hover:bg-slate-200 text-slate-500'}`}
                          title={t('Align Center')}
                        >
                          <AlignCenter size={14} />
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); onUpdateText?.(textAnn.id, { textAlign: 'right' }); }}
                          className={`p-1.5 rounded-md transition-all ${textAnn.textAlign === 'right' ? 'bg-purple-600 text-white shadow-lg' : 'hover:bg-slate-200 text-slate-500'}`}
                          title={t('Align Right')}
                        >
                          <AlignRight size={14} />
                        </button>
                      </div>

                      <div className="h-4 w-px bg-slate-200 mx-0.5" />

                      <div className="flex items-center gap-1 bg-slate-100 rounded-lg px-2 py-1">
                        <button
                          onClick={(e) => { e.stopPropagation(); onUpdateText?.(textAnn.id, { fontSize: Math.max(8, textAnn.fontSize - 2) }); }}
                          className="p-1 hover:bg-slate-200 rounded-md text-slate-500 transition-colors"
                        >
                          <MinusIcon size={12} />
                        </button>
                        <span className="text-[10px] font-black w-6 text-center tabular-nums text-purple-400">{Math.round(textAnn.fontSize)}</span>
                        <button
                          onClick={(e) => { e.stopPropagation(); onUpdateText?.(textAnn.id, { fontSize: Math.min(100, textAnn.fontSize + 2) }); }}
                          className="p-1 hover:bg-slate-200 rounded-md text-slate-500 transition-colors"
                        >
                          <Plus size={12} />
                        </button>
                      </div>

                      <div className="h-4 w-px bg-slate-200 mx-0.5" />

                      <div className="flex gap-1.5 px-1.5">
                        {['#000000', '#2563eb', '#dc2626', '#16a34a', '#7c3aed'].map(color => (
                          <button
                            key={color}
                            onClick={(e) => { e.stopPropagation(); onUpdateText?.(textAnn.id, { color }); }}
                            className={`w-4 h-4 rounded-full border border-slate-200 transition-all hover:scale-125 hover:rotate-12 ${textAnn.color === color ? 'ring-2 ring-purple-500 ring-offset-2 ring-offset-white scale-110' : 'opacity-60 hover:opacity-100'}`}
                            style={{ backgroundColor: color }}
                          />
                        ))}
                      </div>
                    </div>

                    {/* Resize Handle for Text */}
                    <div
                      className="absolute -right-2 -bottom-2 w-5 h-5 bg-white border-2 border-purple-600 rounded-full cursor-nwse-resize shadow-md flex items-center justify-center hover:scale-125 transition-transform z-50 pointer-events-auto"
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        e.preventDefault();
                        setIsResizing(textAnn.id);
                        const rect = canvasRef.current?.getBoundingClientRect();
                        if (rect) {
                          setDragStart({ x: e.clientX - rect.left, y: e.clientY - rect.top });
                        }
                      }}
                    >
                      <div className="w-1.5 h-1.5 bg-purple-600 rounded-full" />
                    </div>
                  </>
                )}
              </div>
            );
          })
        }

        {/* Measurements Overlay */}
        <svg
          className="absolute inset-0 z-20 pointer-events-none"
          style={{ width: '100%', height: '100%' }}
        >
          {measurements?.map((m) => {
            const viewport = page.getViewport({ scale, rotation: 0 });
            const vPoints = m.points.map(p => {
              const [vx, vy] = viewport.convertToViewportPoint(p.pdfX, p.pdfY);
              return { x: vx, y: vy };
            });

            return (
              <g key={m.id}>
                {m.type === 'distance' && vPoints.length >= 2 && (
                  <>
                    <line
                      x1={vPoints[0].x} y1={vPoints[0].y}
                      x2={vPoints[vPoints.length - 1].x} y2={vPoints[vPoints.length - 1].y}
                      stroke={m.color} strokeWidth={2 * scale}
                    />
                    <circle cx={vPoints[0].x} cy={vPoints[0].y} r={4 * scale} fill={m.color} />
                    <circle cx={vPoints[vPoints.length - 1].x} cy={vPoints[vPoints.length - 1].y} r={4 * scale} fill={m.color} />
                  </>
                )}
                {(m.type === 'perimeter' || m.type === 'area') && vPoints.length >= 2 && (
                  <path
                    d={`M ${vPoints.map(p => `${p.x} ${p.y}`).join(' L ')} ${m.type === 'area' ? 'Z' : ''}`}
                    stroke={m.color} strokeWidth={2 * scale}
                    fill={m.type === 'area' ? `${m.color}33` : 'none'}
                  />
                )}
                {vPoints.length >= 1 && (
                  <foreignObject
                    x={vPoints[vPoints.length - 1].x + 10}
                    y={vPoints[vPoints.length - 1].y - 20}
                    width="120" height="40"
                    className="overflow-visible"
                  >
                    <div className="flex items-center gap-1">
                      <div className="bg-slate-900/90 text-white text-[10px] px-2 py-0.5 rounded font-black whitespace-nowrap border border-white/20 shadow-xl">
                        {m.label}
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemoveMeasurement?.(m.id);
                        }}
                        className="p-1 bg-rose-600 text-white rounded-full pointer-events-auto hover:bg-rose-700 transition-colors shadow-lg"
                      >
                        <Trash2 size={8} />
                      </button>
                    </div>
                  </foreignObject>
                )}
              </g>
            );
          })}

          {/* Current Measurement Drawing */}
          {isMeasureMode && currentMeasurePoints.length > 0 && (
            <g>
              {(() => {
                const viewport = page.getViewport({ scale, rotation: 0 });
                const vPoints = currentMeasurePoints.map(p => {
                  const [vx, vy] = viewport.convertToViewportPoint(p.pdfX, p.pdfY);
                  return { x: vx, y: vy };
                });

                let liveVPoint = null;
                if (measureMousePos) {
                  const [mvx, mvy] = viewport.convertToViewportPoint(measureMousePos.x, measureMousePos.y);
                  liveVPoint = { x: mvx, y: mvy };
                }

                return (
                  <>
                    <path
                      d={`M ${vPoints.map(p => `${p.x} ${p.y}`).join(' L ')} ${liveVPoint ? `L ${liveVPoint.x} ${liveVPoint.y}` : ''} ${measureType === 'area' && liveVPoint ? 'Z' : ''}`}
                      stroke="#6366f1" strokeWidth={2 * scale}
                      strokeDasharray="4,4"
                      fill={measureType === 'area' ? '#6366f122' : 'none'}
                    />
                    {vPoints.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={3 * scale} fill="#6366f1" />)}
                    {liveVPoint && <circle cx={liveVPoint.x} cy={liveVPoint.y} r={3 * scale} fill="#6366f1" />}

                    {liveVPoint && (
                      <foreignObject
                        x={liveVPoint.x + 10}
                        y={liveVPoint.y - 20}
                        width="100" height="30"
                      >
                        <div className="bg-indigo-600 text-white text-[10px] px-2 py-0.5 rounded font-black whitespace-nowrap shadow-xl">
                          {calculateMeasurement([...currentMeasurePoints, { pdfX: measureMousePos!.x, pdfY: measureMousePos!.y }])}
                        </div>
                      </foreignObject>
                    )}
                  </>
                );
              })()}
            </g>
          )}
        </svg>
      </div>


      {
        loading && !hasPaintedRef.current && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm">
            <Loader2 className="animate-spin text-indigo-500" size={32} />
          </div>
        )
      }

      <div className="absolute bottom-3 right-3 bg-black/60 text-white text-[10px] px-2 py-1 rounded backdrop-blur-md opacity-0 hover:opacity-100 transition-opacity">
        {t('Page')} {pageIndex + 1}
      </div>
    </div >
  );
});

PdfPage.displayName = 'PdfPage';

// Saved signature interface
interface SavedSignature {
  id: string;
  name: string;
  dataUrl: string;
  createdAt: number;
}

// Google Fonts for signatures (Cursive/Handwriting)
const CURSIVE_FONTS = [
  'Dancing Script',
  'Pacifico',
  'Satisfy',
  'Caveat',
  'Great Vibes',
  'Alex Brush',
  'Cookie',
  'Yellowtail',
  'Kaushan Script',
  'Marck Script',
  'MonteCarlo',
  'Pinyon Script',
  'Mr De Haviland',
  'Arizonia'
];

// Normal text fonts
const NORMAL_FONTS = [
  'Arial',
  'Times New Roman',
  'Courier New',
  'Georgia',
  'Verdana',
  'Helvetica'
];

const SIGNATURE_COLORS = [
  { name: 'Black', value: '#0f172a' },
  { name: 'Royal Blue', value: '#2563eb' },
  { name: 'Deep Red', value: '#dc2626' },
  { name: 'Dark Green', value: '#15803d' },
  { name: 'Purple', value: '#7c3aed' },
  { name: 'Brown', value: '#92400e' }
];

const FONT_SIZES = [
  { label: 'Small', value: 40 },
  { label: 'Medium', value: 60 },
  { label: 'Large', value: 80 },
  { label: 'X-Large', value: 100 }
];

const FontLoader = () => (
  <style dangerouslySetInnerHTML={{
    __html: `
    @import url('https://fonts.googleapis.com/css2?family=Alex+Brush&family=Arizonia&family=Caveat&family=Cookie&family=Dancing+Script&family=Great+Vibes&family=Kaushan+Script&family=Marck+Script&family=MonteCarlo&family=Mr+De+Haviland&family=Pacifico&family=Pinyon+Script&family=Satisfy&family=Yellowtail&display=swap');
  `}} />
);

// Signature Modal
interface SignatureModalProps {
  onSave: (dataUrl: string) => void;
  onCancel: () => void;
  initialName?: string;
  savedSignatures: SavedSignature[];
  onSaveSignature: (signature: SavedSignature) => void;
  onDeleteSignature: (id: string) => void;
  onSelectSavedSignature: (dataUrl: string) => void;
}

const SignatureModal: React.FC<SignatureModalProps> = ({
  onSave,
  onCancel,
  initialName = "",
  savedSignatures,
  onSaveSignature,
  onDeleteSignature,
  onSelectSavedSignature
}) => {
  const { t } = useTranslation();
  const [tab, setTab] = useState<'draw' | 'type' | 'upload' | 'saved'>('saved');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [typedName, setTypedName] = useState(initialName);
  const [fontStyle, setFontStyle] = useState<'cursive' | 'normal'>('cursive');
  const [selectedFont, setSelectedFont] = useState(CURSIVE_FONTS[0]);
  const [selectedColor, setSelectedColor] = useState(SIGNATURE_COLORS[0].value);
  const [fontSize, setFontSize] = useState(FONT_SIZES[1].value);
  const [isBold, setIsBold] = useState(false);
  const [isItalic, setIsItalic] = useState(false);
  const [isUnderline, setIsUnderline] = useState(false);
  const [signatureName, setSignatureName] = useState('');
  const [showSaveDialog, setShowSaveDialog] = useState(false);

  useEffect(() => {
    if (tab === 'draw') {
      const canvas = canvasRef.current;
      if (canvas) {
        canvas.width = canvas.offsetWidth * 2;
        canvas.height = canvas.offsetHeight * 2;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.scale(2, 2);
          ctx.strokeStyle = selectedColor;
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
        }
      }
    }
  }, [tab, selectedColor]);

  // Update selected font when font style changes
  useEffect(() => {
    if (fontStyle === 'cursive') {
      setSelectedFont(CURSIVE_FONTS[0]);
    } else {
      setSelectedFont(NORMAL_FONTS[0]);
    }
  }, [fontStyle]);

  const getPos = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    return {
      x: clientX - rect.left,
      y: clientY - rect.top
    };
  };

  const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    setIsDrawing(true);
    const ctx = canvasRef.current?.getContext('2d');
    const pos = getPos(e);
    ctx?.beginPath();
    ctx?.moveTo(pos.x, pos.y);
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing) return;
    e.preventDefault();
    const ctx = canvasRef.current?.getContext('2d');
    const pos = getPos(e);
    ctx?.lineTo(pos.x, pos.y);
    ctx?.stroke();
  };

  const stopDrawing = () => {
    if (isDrawing) {
      setIsDrawing(false);
      const ctx = canvasRef.current?.getContext('2d');
      ctx?.closePath();
    }
  };

  const clear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width / 2, canvas.height / 2);
    }
  };

  const handleCreateFromText = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 600;
    canvas.height = 200;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = 'transparent';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Build font string
      let fontString = '';
      if (isBold) fontString += 'bold ';
      if (isItalic) fontString += 'italic ';
      fontString += `${fontSize}px `;

      if (fontStyle === 'cursive') {
        fontString += `"${selectedFont}", cursive`;
      } else {
        fontString += `"${selectedFont}", sans-serif`;
      }

      ctx.font = fontString;
      ctx.fillStyle = selectedColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const text = typedName || "Signature";
      ctx.fillText(text, canvas.width / 2, canvas.height / 2);

      // Add underline if needed
      if (isUnderline) {
        const metrics = ctx.measureText(text);
        const textWidth = metrics.width;
        const y = canvas.height / 2 + fontSize / 3;
        ctx.beginPath();
        ctx.strokeStyle = selectedColor;
        ctx.lineWidth = 2;
        ctx.moveTo((canvas.width - textWidth) / 2, y);
        ctx.lineTo((canvas.width + textWidth) / 2, y);
        ctx.stroke();
      }

      return canvas.toDataURL('image/png');
    }
    return null;
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        onSave(event.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSave = () => {
    if (tab === 'draw' && canvasRef.current) {
      // Check if canvas is empty
      const canvas = canvasRef.current;
      const blank = document.createElement('canvas');
      blank.width = canvas.width;
      blank.height = canvas.height;
      if (canvas.toDataURL() === blank.toDataURL()) {
        alert("Please draw your signature first.");
        return;
      }
      onSave(canvas.toDataURL('image/png'));
    } else if (tab === 'type') {
      const dataUrl = handleCreateFromText();
      if (dataUrl) {
        onSave(dataUrl);
      }
    }
  };

  const handleSaveToLibrary = () => {
    let dataUrl: string | null = null;

    if (tab === 'draw' && canvasRef.current) {
      const canvas = canvasRef.current;
      const blank = document.createElement('canvas');
      blank.width = canvas.width;
      blank.height = canvas.height;
      if (canvas.toDataURL() === blank.toDataURL()) {
        alert("Please draw your signature first.");
        return;
      }
      dataUrl = canvas.toDataURL('image/png');
    } else if (tab === 'type') {
      dataUrl = handleCreateFromText();
    }

    if (dataUrl && signatureName.trim()) {
      const newSignature: SavedSignature = {
        id: Math.random().toString(36).substr(2, 9),
        name: signatureName.trim(),
        dataUrl: dataUrl,
        createdAt: Date.now()
      };
      onSaveSignature(newSignature);
      setSignatureName('');
      setShowSaveDialog(false);
      setTab('saved');
    } else if (!signatureName.trim()) {
      alert("Please enter a name for this signature.");
    }
  };

  const handleReset = () => {
    if (confirm("Are you sure you want to reset? This will clear your current work.")) {
      setTypedName('');
      setIsBold(false);
      setIsItalic(false);
      setIsUnderline(false);
      setFontSize(FONT_SIZES[1].value);
      setSelectedColor(SIGNATURE_COLORS[0].value);
      setFontStyle('cursive');
      clear();
    }
  };

  const availableFonts = fontStyle === 'cursive' ? CURSIVE_FONTS : NORMAL_FONTS;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-md p-4 animate-in fade-in duration-300">
      <FontLoader />
      <div className="bg-white dark:bg-slate-900 shadow-2xl w-full max-w-4xl overflow-hidden border border-slate-200 dark:border-slate-800 transition-all scale-in duration-300 max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-800/50 sticky top-0 z-10">
          <div>
            <h3 className="font-bold text-xl text-slate-800 dark:text-white">{t('Adopt Your Signature')}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{t('Choose how you want to sign your document')}</p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={handleReset}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/30 transition-colors"
              title="Reset signature"
            >
              <RefreshCcw size={16} />
              <span className="hidden sm:inline">Reset</span>
            </button>
            <button onClick={onCancel} className="p-2 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400 transition-colors">
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Info banner when changing signature */}
        {initialName && (
          <div className="mx-6 mt-4 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg flex items-start gap-3">
            <div className="flex-shrink-0 mt-0.5">
              <Check className="text-blue-600 dark:text-blue-400" size={18} />
            </div>
            <div className="flex-1">
              <p className="text-sm font-semibold text-blue-900 dark:text-blue-100">Signature Selected</p>
              <p className="text-xs text-blue-700 dark:text-blue-300 mt-0.5">You can select a different saved signature or create a new one below.</p>
            </div>
          </div>
        )}

        <div className="p-6">
          {/* Tabs */}
          <div className="flex p-1 bg-slate-100 dark:bg-slate-800 rounded-xl mb-6">
            <button
              onClick={() => setTab('saved')}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-semibold rounded-lg transition-all ${tab === 'saved' ? 'bg-white dark:bg-slate-700 shadow-sm text-indigo-600 dark:text-indigo-400' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
            >
              <Save size={18} /> {t('Saved')} ({savedSignatures.length})
            </button>
            <button
              onClick={() => setTab('draw')}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-semibold rounded-lg transition-all ${tab === 'draw' ? 'bg-white dark:bg-slate-700 shadow-sm text-indigo-600 dark:text-indigo-400' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
            >
              <PenTool size={18} /> {t('Draw')}
            </button>
            <button
              onClick={() => setTab('type')}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-semibold rounded-lg transition-all ${tab === 'type' ? 'bg-white dark:bg-slate-700 shadow-sm text-indigo-600 dark:text-indigo-400' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
            >
              <FileText size={18} /> {t('Type')}
            </button>
            <button
              onClick={() => setTab('upload')}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-semibold rounded-lg transition-all ${tab === 'upload' ? 'bg-white dark:bg-slate-700 shadow-sm text-indigo-600 dark:text-indigo-400' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
            >
              <Download size={18} /> {t('Upload')}
            </button>
          </div>

          <div className="min-h-[320px] flex flex-col">
            {/* Saved Signatures Tab */}
            {tab === 'saved' && (
              <div className="flex-1">
                {savedSignatures.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-64 text-center">
                    <div className="bg-slate-100 dark:bg-slate-800 p-6 rounded-2xl mb-4">
                      <Save size={48} className="text-slate-400" />
                    </div>
                    <h4 className="font-bold text-slate-700 dark:text-slate-300 mb-2">No Saved Signatures</h4>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">Create and save signatures for quick reuse</p>
                    <button
                      onClick={() => setTab('type')}
                      className="px-4 py-2 bg-indigo-600 text-white rounded-lg font-semibold hover:bg-indigo-700 transition-colors"
                    >
                      Create First Signature
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {savedSignatures.map(sig => (
                      <div
                        key={sig.id}
                        className="border-2 border-slate-200 dark:border-slate-700 rounded-xl p-4 hover:border-indigo-500 transition-all group cursor-pointer"
                        onClick={() => {
                          onSelectSavedSignature(sig.dataUrl);
                          onSave(sig.dataUrl);
                        }}
                      >
                        <div className="flex items-start justify-between mb-3">
                          <div>
                            <h4 className="font-bold text-slate-800 dark:text-white">{sig.name}</h4>
                            <p className="text-xs text-slate-400">{new Date(sig.createdAt).toLocaleDateString()}</p>
                          </div>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              if (confirm(`Delete "${sig.name}"?`)) {
                                onDeleteSignature(sig.id);
                              }
                            }}
                            className="p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/30 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                        <div className="bg-slate-50 dark:bg-slate-800 rounded-lg p-4 flex items-center justify-center h-24">
                          <img src={sig.dataUrl} alt={sig.name} className="max-h-full max-w-full object-contain" />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tab === 'draw' && (
              <div className="flex-1 flex flex-col">
                <div className="flex-1 bg-slate-50 dark:bg-slate-950 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800 relative group overflow-hidden">
                  <canvas
                    ref={canvasRef}
                    className="w-full h-64 touch-none cursor-crosshair block"
                    onMouseDown={startDrawing}
                    onMouseMove={draw}
                    onMouseUp={stopDrawing}
                    onMouseLeave={stopDrawing}
                    onTouchStart={startDrawing}
                    onTouchMove={draw}
                    onTouchEnd={stopDrawing}
                  />
                  <div className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onClick={clear} className="bg-white/90 dark:bg-slate-800/90 shadow-lg p-2 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/30 transition-colors" title={t('Clear Canvas')}>
                      <Trash2 size={18} />
                    </button>
                  </div>
                </div>
                <p className="text-center text-xs text-slate-400 mt-4">{t('Draw your signature in the area above')}</p>
              </div>
            )}

            {tab === 'type' && (
              <div className="space-y-5 flex-1">
                {/* Signature Text Input with Date/Time Buttons */}
                <div className="space-y-3">
                  <label className="text-sm font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                    <PenTool size={16} className="text-indigo-600" />
                    Signature Text
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={typedName}
                      onChange={(e) => setTypedName(e.target.value)}
                      placeholder="Enter your signature text..."
                      className="w-full px-4 py-3.5 pr-12 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-4 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all outline-none font-medium text-slate-800 dark:text-slate-100 placeholder:text-slate-400"
                    />
                    <div className="absolute right-2 top-1/2 -translate-y-1/2">
                      <button
                        onClick={() => setTypedName(typedName + (typedName ? ' - ' : '') + new Date().toLocaleDateString())}
                        className="p-2 text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 rounded-lg transition-colors"
                        title="Insert current date"
                      >
                        <Calendar size={18} />
                      </button>
                    </div>
                  </div>

                  {/* Quick Date/Time Insert Buttons */}
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => setTypedName(typedName + (typedName ? '\n' : '') + new Date().toLocaleDateString())}
                      className="px-3 py-1.5 text-xs font-medium bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 text-blue-700 dark:text-blue-300 rounded-lg hover:from-blue-100 hover:to-indigo-100 dark:hover:from-blue-900/30 dark:hover:to-indigo-900/30 transition-all border border-blue-200 dark:border-blue-800"
                    >
                      + Date
                    </button>
                    <button
                      onClick={() => setTypedName(typedName + (typedName ? ' ' : '') + new Date().toLocaleTimeString())}
                      className="px-3 py-1.5 text-xs font-medium bg-gradient-to-r from-purple-50 to-pink-50 dark:from-purple-900/20 dark:to-pink-900/20 text-purple-700 dark:text-purple-300 rounded-lg hover:from-purple-100 hover:to-pink-100 dark:hover:from-purple-900/30 dark:hover:to-pink-900/30 transition-all border border-purple-200 dark:border-purple-800"
                    >
                      + Time
                    </button>
                    <button
                      onClick={() => setTypedName(typedName + (typedName ? '\n' : '') + new Date().toLocaleString())}
                      className="px-3 py-1.5 text-xs font-medium bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-900/20 dark:to-teal-900/20 text-emerald-700 dark:text-emerald-300 rounded-lg hover:from-emerald-100 hover:to-teal-100 dark:hover:from-emerald-900/30 dark:hover:to-teal-900/30 transition-all border border-emerald-200 dark:border-emerald-800"
                    >
                      + Date & Time
                    </button>
                  </div>
                </div>

                {/* Font Style Toggle - Enhanced */}
                <div className="space-y-3">
                  <label className="text-sm font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                    <Sparkles size={16} className="text-indigo-600" />
                    Font Style
                  </label>
                  <div className="grid grid-cols-2 gap-3 p-1 bg-gradient-to-r from-slate-100 to-slate-50 dark:from-slate-800 dark:to-slate-900 rounded-xl border border-slate-200 dark:border-slate-700">
                    <button
                      onClick={() => setFontStyle('cursive')}
                      className={`px-4 py-3 rounded-lg font-semibold transition-all ${fontStyle === 'cursive' ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg shadow-indigo-500/30' : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'}`}
                    >
                      ✍️ Cursive
                    </button>
                    <button
                      onClick={() => setFontStyle('normal')}
                      className={`px-4 py-3 rounded-lg font-semibold transition-all ${fontStyle === 'normal' ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg shadow-indigo-500/30' : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'}`}
                    >
                      📝 Normal
                    </button>
                  </div>
                </div>

                {/* Text Formatting (only for normal fonts) - Enhanced */}
                {fontStyle === 'normal' && (
                  <div className="space-y-3">
                    <label className="text-sm font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                      <Layout size={16} className="text-indigo-600" />
                      Text Formatting
                    </label>
                    <div className="grid grid-cols-3 gap-2 p-1 bg-gradient-to-r from-slate-100 to-slate-50 dark:from-slate-800 dark:to-slate-900 rounded-xl border border-slate-200 dark:border-slate-700">
                      <button
                        onClick={() => setIsBold(!isBold)}
                        className={`px-4 py-3 rounded-lg font-bold text-lg transition-all ${isBold ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-lg' : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'}`}
                      >
                        B
                      </button>
                      <button
                        onClick={() => setIsItalic(!isItalic)}
                        className={`px-4 py-3 rounded-lg italic text-lg transition-all ${isItalic ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-lg' : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'}`}
                      >
                        I
                      </button>
                      <button
                        onClick={() => setIsUnderline(!isUnderline)}
                        className={`px-4 py-3 rounded-lg underline text-lg transition-all ${isUnderline ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-lg' : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'}`}
                      >
                        U
                      </button>
                    </div>
                  </div>
                )}

                {/* Font Size - Enhanced */}
                <div className="space-y-3">
                  <label className="text-sm font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                    <ZoomIn size={16} className="text-indigo-600" />
                    Font Size
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {FONT_SIZES.map(size => (
                      <button
                        key={size.value}
                        onClick={() => setFontSize(size.value)}
                        className={`px-3 py-3 rounded-xl font-semibold text-sm transition-all ${fontSize === size.value ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg shadow-indigo-500/30 scale-105' : 'bg-gradient-to-r from-slate-100 to-slate-50 dark:from-slate-800 dark:to-slate-900 text-slate-600 dark:text-slate-300 hover:scale-105 border border-slate-200 dark:border-slate-700'}`}
                      >
                        {size.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Color Picker - Enhanced */}
                <div className="space-y-3">
                  <label className="text-sm font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                    <Brush size={16} className="text-indigo-600" />
                    Signature Color
                  </label>
                  <div className="flex gap-3 p-3 bg-gradient-to-r from-slate-100 to-slate-50 dark:from-slate-800 dark:to-slate-900 rounded-xl border border-slate-200 dark:border-slate-700">
                    {SIGNATURE_COLORS.map(color => (
                      <button
                        key={color.value}
                        onClick={() => setSelectedColor(color.value)}
                        title={color.name}
                        className={`w-12 h-12 rounded-xl border-3 transition-all hover:scale-110 ${selectedColor === color.value ? 'scale-125 border-white shadow-2xl ring-4 ring-indigo-500/50' : 'border-slate-300 dark:border-slate-600 opacity-70 hover:opacity-100'}`}
                        style={{ backgroundColor: color.value }}
                      />
                    ))}
                  </div>
                </div>

                {/* Font Selection - Enhanced */}
                <div className="space-y-3">
                  <label className="text-sm font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                    <FileText size={16} className="text-indigo-600" />
                    Select Font
                  </label>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3 max-h-56 overflow-y-auto p-3 bg-gradient-to-br from-slate-50 to-white dark:from-slate-900 dark:to-slate-800 rounded-xl border-2 border-slate-200 dark:border-slate-700">
                    {availableFonts.map(font => (
                      <button
                        key={font}
                        onClick={() => setSelectedFont(font)}
                        style={{
                          fontFamily: fontStyle === 'cursive' ? font : font,
                          fontWeight: fontStyle === 'normal' && isBold ? 'bold' : 'normal',
                          fontStyle: fontStyle === 'normal' && isItalic ? 'italic' : 'normal',
                          textDecoration: fontStyle === 'normal' && isUnderline ? 'underline' : 'none'
                        }}
                        className={`p-4 rounded-xl border-2 text-lg transition-all hover:scale-105 ${selectedFont === font ? 'border-indigo-500 bg-gradient-to-r from-indigo-50 to-purple-50 dark:from-indigo-900/30 dark:to-purple-900/30 text-indigo-700 dark:text-indigo-300 shadow-lg' : 'border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200'}`}
                      >
                        {typedName || "Signature"}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Preview - Enhanced */}
                <div className="space-y-3">
                  <label className="text-sm font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                    <Eye size={16} className="text-indigo-600" />
                    Live Preview
                  </label>
                  <div className="relative bg-gradient-to-br from-slate-50 via-white to-slate-50 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900 rounded-2xl p-8 flex items-center justify-center min-h-[140px] border-2 border-dashed border-indigo-200 dark:border-indigo-800 overflow-hidden">
                    {/* Decorative background pattern */}
                    <div className="absolute inset-0 opacity-5">
                      <div className="absolute top-0 left-0 w-full h-full" style={{ backgroundImage: 'radial-gradient(circle, #6366f1 1px, transparent 1px)', backgroundSize: '20px 20px' }}></div>
                    </div>

                    <div
                      className="relative z-10 text-center max-w-full break-words px-4"
                      style={{
                        fontFamily: fontStyle === 'cursive' ? `"${selectedFont}", cursive` : `"${selectedFont}", sans-serif`,
                        fontSize: `${fontSize}px`,
                        color: selectedColor,
                        fontWeight: fontStyle === 'normal' && isBold ? 'bold' : 'normal',
                        fontStyle: fontStyle === 'normal' && isItalic ? 'italic' : 'normal',
                        textDecoration: fontStyle === 'normal' && isUnderline ? 'underline' : 'none',
                        whiteSpace: 'pre-wrap'
                      }}
                    >
                      {typedName || "Signature"}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {tab === 'upload' && (
              <div className="flex-1 flex flex-col items-center justify-center border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-2xl bg-slate-50 dark:bg-slate-950 p-8">
                <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl shadow-xl mb-4 text-indigo-500">
                  <Download size={48} />
                </div>
                <h4 className="font-bold text-slate-800 dark:text-white mb-2">{t('Upload Signature Image')}</h4>
                <p className="text-sm text-slate-500 dark:text-slate-400 text-center mb-6">{t('PNG, JPG or SVG formats supported. Transparency works best.')}</p>
                <label className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2.5 rounded-xl font-semibold cursor-pointer transition-all shadow-lg shadow-indigo-500/20 active:scale-95">
                  {t('Select Image')}
                  <input type="file" className="hidden" accept="image/*" onChange={handleFileUpload} />
                </label>
              </div>
            )}
          </div>
        </div>

        <div className="p-6 border-t border-slate-100 dark:border-slate-800 flex justify-between gap-3 bg-slate-50/50 dark:bg-slate-800/50 sticky bottom-0">
          <div>
            {(tab === 'draw' || tab === 'type') && (
              <button
                onClick={() => setShowSaveDialog(!showSaveDialog)}
                className="px-4 py-2.5 rounded-xl text-indigo-600 dark:text-indigo-400 font-semibold hover:bg-indigo-50 dark:hover:bg-indigo-900/30 transition-all flex items-center gap-2"
              >
                <Save size={18} />
                Save to Library
              </button>
            )}
          </div>
          <div className="flex gap-3">
            <button
              onClick={onCancel}
              className="px-6 py-2.5 rounded-xl text-slate-600 dark:text-slate-300 font-semibold hover:bg-slate-200 dark:hover:bg-slate-700 transition-all"
            >
              {t('Cancel')}
            </button>
            {tab !== 'saved' && (
              <button
                onClick={handleSave}
                disabled={tab === 'type' && !typedName}
                className={`px-8 py-2.5 rounded-xl bg-indigo-600 text-white font-bold transition-all shadow-lg shadow-indigo-500/25 hover:bg-indigo-700 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:pointer-events-none`}
              >
                {t('Create & Adopt')}
              </button>
            )}
          </div>
        </div>

        {/* Save to Library Dialog */}
        {showSaveDialog && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 backdrop-blur-sm">
            <div className="bg-white dark:bg-slate-800 p-6 w-full max-w-md shadow-2xl border border-slate-200 dark:border-slate-700">
              <h4 className="font-bold text-lg mb-4 text-slate-800 dark:text-white">Save Signature to Library</h4>
              <input
                type="text"
                value={signatureName}
                onChange={(e) => setSignatureName(e.target.value)}
                placeholder="Enter signature name (e.g., Sign-1, Work Signature)"
                className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all outline-none mb-4"
                autoFocus
              />
              <div className="flex gap-3 justify-end">
                <button
                  onClick={() => { setShowSaveDialog(false); setSignatureName(''); }}
                  className="px-4 py-2 rounded-lg text-slate-600 dark:text-slate-300 font-semibold hover:bg-slate-100 dark:hover:bg-slate-700 transition-all"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveToLibrary}
                  className="px-6 py-2 bg-indigo-600 text-white rounded-lg font-semibold hover:bg-indigo-700 transition-all"
                >
                  Save
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const Thumbnail: React.FC<{
  page: any,
  pageIndex: number,
  isActive: boolean,
  onClick: (idx: number) => void,
  className?: string,
  showPageNumber?: boolean,
  targetWidth?: number;
  rotation?: number;
  /** Formatted lifetime view count for this page (1-based), or omit to hide */
  lifetimeViews?: string | null;
}> = ({ page, pageIndex, isActive, onClick, className, showPageNumber = true, targetWidth, rotation = 0, lifetimeViews }) => {
  const { t } = useTranslation();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const renderTaskRef = useRef<any>(null);
  const [visualRotation, setVisualRotation] = useState(rotation);

  // All hooks must run unconditionally (no early return before hooks)
  // Smooth rotation transition - same as PdfPage (skip when placeholder to avoid mass setState)
  useEffect(() => {
    if (!page) return;
    const currentBase = visualRotation;
    const targetBase = rotation;
    let delta = (targetBase - (currentBase % 360) + 540) % 360 - 180;
    setVisualRotation(currentBase + delta);
  }, [rotation]);

  useEffect(() => {
    if (!page) return; // placeholder: no render work, no cleanup
    let isCurrent = true;
    const renderThumbnail = async () => {
      if (!canvasRef.current || !page) return;

      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
        renderTaskRef.current = null;
      }

      const baseViewport = page.getViewport({ scale: 1.0 });
      const rotatedViewport = page.getViewport({ scale: 1.0, rotation });
      const scale = targetWidth ? (targetWidth / rotatedViewport.width) : 0.3;
      const viewport = page.getViewport({ scale, rotation: 0 }); // Render at 0 for smooth CSS rotation animation
      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');
      if (!context) return;

      canvas.height = viewport.height;
      canvas.width = viewport.width;

      // Clear previous content
      context.clearRect(0, 0, canvas.width, canvas.height);

      if (!isCurrent) return;

      try {
        renderTaskRef.current = page.render({ canvasContext: context, viewport });
        await renderTaskRef.current.promise;
      } catch (err: any) {
        if (isCurrent && err.name !== 'RenderingCancelledException') {
          console.error("Thumbnail render error:", err);
        }
      } finally {
        if (isCurrent) {
          renderTaskRef.current = null;
        }
      }
    };
    renderThumbnail();

    return () => {
      isCurrent = false;
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
      }
    };
  }, [page, targetWidth]); // rotation used inside but omitted from deps to avoid re-render loops; we use CSS transform

  // Placeholder when page is not yet loaded (lazy-loaded docs) — after all hooks
  if (!page) {
    const w = targetWidth || 80;
    const h = (w * 4) / 3;
    return (
      <div
        onClick={() => onClick(pageIndex)}
        className={className || `p-2 cursor-pointer transition-all ${isActive ? 'bg-indigo-50 dark:bg-indigo-900/40 border-indigo-200' : 'hover:bg-slate-50 dark:hover:bg-slate-700/50 border-transparent'} border-l-4 mb-2`}
      >
        <div
          className="bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-sm flex items-center justify-center mx-auto"
          style={{ width: w, height: h }}
        >
          <Loader2 size={20} className="animate-spin text-slate-400" />
        </div>
        {showPageNumber && (
          <div className="text-[10px] text-center mt-1 space-y-0.5">
            <div className="text-slate-500 font-medium">{t('Page')} {pageIndex + 1}</div>
            {lifetimeViews != null && lifetimeViews !== '' && (
              <div
                className="text-[9px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums tracking-tight"
                title={t('Lifetime page views')}
              >
                {lifetimeViews}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  const baseViewport = page.getViewport({ scale: 1.0 });
  const rotatedViewport = page.getViewport({ scale: 1.0, rotation });
  const thumbScale = targetWidth ? (targetWidth / rotatedViewport.width) : 0.3; // Slightly larger default for sidebar

  const displayWidth = rotatedViewport.width * thumbScale;
  const displayHeight = rotatedViewport.height * thumbScale;

  return (
    <div
      onClick={() => onClick(pageIndex)}
      className={className || `p-2 cursor-pointer transition-all ${isActive ? 'bg-indigo-50 dark:bg-indigo-900/40 border-indigo-200' : 'hover:bg-slate-50 dark:hover:bg-slate-700/50 border-transparent'} border-l-4 mb-2`}
    >
      <div
        className="bg-white shadow-sm border border-slate-200 overflow-hidden rounded-sm flex items-center justify-center relative mx-auto"
        style={{
          width: displayWidth,
          height: displayHeight,
          transition: 'width 0.8s cubic-bezier(0.19, 1, 0.22, 1), height 0.8s cubic-bezier(0.19, 1, 0.22, 1)'
        }}
      >
        <div
          className="absolute transition-transform duration-500 ease-in-out"
          style={{
            width: baseViewport.width * thumbScale,
            height: baseViewport.height * thumbScale,
            transform: `rotate(${visualRotation}deg) translateZ(0)`,
            transformOrigin: 'center center',
            transition: 'transform 0.8s cubic-bezier(0.19, 1, 0.22, 1)'
          }}
        >
          <canvas
            ref={canvasRef}
            className="block w-full h-full"
          />
        </div>
      </div>
      {showPageNumber && (
        <div className="text-[10px] text-center mt-1 space-y-0.5">
          <div className="text-slate-500 font-medium">{t('Page')} {pageIndex + 1}</div>
          {lifetimeViews != null && lifetimeViews !== '' && (
            <div
              className="text-[9px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums tracking-tight"
              title={t('Lifetime page views')}
            >
              {lifetimeViews}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const ViewerTool = ({ initialSigning = false, hideHeader = false, initialFile = null, onToggleAppSidebar, onSelectTool }: { initialSigning?: boolean, hideHeader?: boolean, initialFile?: UploadedFile | null, onToggleAppSidebar?: () => void, onSelectTool?: (tool: ToolType) => void }) => {
  const { t } = useTranslation();
  const [file, setFile] = useState<UploadedFile | null>(initialFile);
  const [useFastEmbedViewer, setUseFastEmbedViewer] = useState(() => {
    try {
      return localStorage.getItem('pdfToolsUseFastEmbedViewer') !== 'false';
    } catch {
      return true;
    }
  });
  const [pdfDoc, setPdfDoc] = useState<any>(null);
  /** SHA-256 hex id for page-hit storage (one file per document on server) */
  const [docFingerprint, setDocFingerprint] = useState<string | null>(null);
  /** 1-based page number -> formatted hit count string */
  const [pageHitCounts, setPageHitCounts] = useState<Record<number, string>>({});
  /** Avoid recording a hit before initial GET completes (prevents stale overwrite). */
  const [pageHitsFetchReady, setPageHitsFetchReady] = useState(false);
  const pageHitLastSentRef = useRef<{ page: number; at: number }>({ page: -1, at: 0 });
  const contentRef = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState<any[]>([]);
  const [scale, setScale] = useState(1.0);
  const [isManualZoom, setIsManualZoom] = useState(false);
  const [rotation, setRotation] = useState(0);
  // Ref to store the center point we want to maintain during zoom
  const zoomCenterRef = useRef<{ x: number, y: number } | null>(null);
  const [pageRotations, setPageRotations] = useState<Record<number, number>>({});
  const [selectedPages, setSelectedPages] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(false);
  const [outline, setOutline] = useState<any[]>([]);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [sidebarTab, setSidebarTab] = useState<'outline' | 'thumbnails'>('thumbnails');
  const [fullScreen, setFullScreen] = useState(false);
  const [columns, setColumns] = useState(1);
  const [readerMode, setReaderMode] = useState(false);
  const [readerFitMode, setReaderFitMode] = useState<'width' | 'page'>('page');
  const [isGridView, setIsGridView] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [gridThumbnailSize, setGridThumbnailSize] = useState(200);

  // ── Grid Viewport Focus Tracking ──
  // Track which tiles are visible so the batch loader can prioritize them
  const gridVisibleTilesRef = useRef<Set<number>>(new Set());
  const gridScrollCenterRef = useRef<number>(0);
  const gridObserverRef = useRef<IntersectionObserver | null>(null);
  const gridTileRefsMap = useRef<Map<number, HTMLDivElement>>(new Map());

  const { theme, toggleTheme } = useTheme();
  const [isNightMode, setIsNightMode] = useState(false);
  const [isPresentationMode, setIsPresentationMode] = useState(false);
  const [isSplitView, setIsSplitView] = useState(false);
  const [isInverted, setIsInverted] = useState(false);
  const [presentationScale, setPresentationScale] = useState(1.0);
  const [isPresTransitioning, setIsPresTransitioning] = useState(false);
  const [presDirection, setPresDirection] = useState<'next' | 'prev' | 'none'>('none');
  const [presTransition, setPresTransition] = useState<'fade' | 'slide' | 'zoom' | 'flip' | 'cube' | 'shuffle' | 'spin' | 'bounce' | 'reveal' | 'glitch' | 'skew' | 'perspective' | 'fly' | 'stack' | 'blur' | 'spiral' | 'elastic' | 'fan' | 'pulse' | 'wipe' | 'door' | 'iris' | 'prism' | 'scatter' | 'ghost' | 'pixelate' | 'dissolve' | 'flash' | 'vortex' | 'ripple' | 'curtain' | 'unfold' | 'shrink' | 'expand' | 'swing' | 'wobble' | 'heartbeat' | 'jello' | 'tada'>('slide');
  const [preFullScreenScale, setPreFullScreenScale] = useState<number | null>(null);

  const [presTimerSeconds, setPresTimerSeconds] = useState(5);
  const [isPresTimerEnabled, setIsPresTimerEnabled] = useState(false);
  const [presTimerMode, setPresTimerMode] = useState<'sequential' | 'random'>('sequential');

  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [passwordReason, setPasswordReason] = useState<'need_password' | 'wrong_password'>('need_password');
  const [pendingLoadArgs, setPendingLoadArgs] = useState<{ rawFile: File, meta: UploadedFile } | null>(null);

  const [isGrayscale, setIsGrayscale] = useState(false);
  const [showMetadata, setShowMetadata] = useState(false);
  const [showStegoAlert, setShowStegoAlert] = useState(false);
  const [metadata, setMetadata] = useState<any>(null);
  const [isPinching, setIsPinching] = useState(false);


  // Mobile Bottom Bar Drag State
  const [bottomBarPos, setBottomBarPos] = useState({ x: 0, y: 0 });
  const [isDraggingBottomBar, setIsDraggingBottomBar] = useState(false);
  const [bottomBarDragStart, setBottomBarDragStart] = useState({ x: 0, y: 0 });

  // Desktop Detection
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const checkDevice = () => {
      const isMobileUA = /iPhone|iPad|iPod|Android|webOS|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
      setIsDesktop(!isMobileUA && window.innerWidth >= 1024);
    };
    checkDevice();
    window.addEventListener('resize', checkDevice);
    return () => window.removeEventListener('resize', checkDevice);
  }, []);

  // Pan Tool State (Ref-based for performance)
  const [isPanMode, setIsPanMode] = useState(false);
  // We use a ref for active panning state to avoid re-renders during high-frequency mouse events
  const panState = useRef({
    isPanning: false,
    startX: 0,
    startY: 0,
    scrollLeft: 0,
    scrollTop: 0
  });
  // We still need a state to update the cursor in the UI immediately
  const [isPanningUI, setIsPanningUI] = useState(false);

  const presentationContainerRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const flipBookRef = useRef<any>(null);
  const lastAutoFitDocRef = useRef<any>(null);



  // Presentation mouse tracking for laser pointer
  useEffect(() => {
    if (!isPresentationMode) return;

    const handleMouseMove = (e: MouseEvent) => {
      if (presentationContainerRef.current) {
        presentationContainerRef.current.style.setProperty('--mouse-x', `${e.clientX}px`);
        presentationContainerRef.current.style.setProperty('--mouse-y', `${e.clientY}px`);
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, [isPresentationMode]);

  // ESC key handler for Document Properties modal
  useEffect(() => {
    if (!showMetadata) return;

    const handleEscKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowMetadata(false);
      }
    };

    window.addEventListener('keydown', handleEscKey);
    return () => window.removeEventListener('keydown', handleEscKey);
  }, [showMetadata]);

  const [healthData, setHealthData] = useState<any>(null);
  const [pdfExpirationDate, setPdfExpirationDate] = useState<Date | null>(null);
  const [stegoData, setStegoData] = useState<SteganographyAnalysisResult | null>(null);
  const [statsData, setStatsData] = useState<any>(null);
  const [propertiesTab, setPropertiesTab] = useState<'general' | 'technical' | 'security' | 'health' | 'stego' | 'stats'>('general');

  // Load metadata when file changes
  useEffect(() => {
    if (file && pdfDoc) {
      if (pdfDoc.getMetadata) {
        pdfDoc.getMetadata().then(async (data: any) => {
          // Extract permissions using the same logic as pdfService.ts
          let permissions: any = undefined;
          const info = data.info as any;

          // Try to get permissions from getPermissions() if available (modern PDF.js)
          let permFlags = (pdfDoc as any)._pdfInfo?.permissions; // Fallback to _pdfInfo
          if (pdfDoc.getPermissions) {
            try {
              const p = await pdfDoc.getPermissions();
              if (p !== null && p !== undefined) {
                // p can be a number or an array/typed-array of one or more integers
                permFlags = Array.isArray(p) ? p.reduce((acc, val) => acc | val, 0) : (typeof p === 'number' ? p : Number(p));
              }
            } catch (pErr) {
              console.warn("getPermissions failed", pErr);
            }
          }

          // Fallback to raw PDF structure reading (most reliable)
          if (permFlags === undefined || permFlags === null) {
            try {
              // We need the file object. Using 'file.file' from the state.
              const rawPerms = await getRawPdfPermissions(file.file);
              if (rawPerms !== null) {
                permFlags = rawPerms;
                console.log("Using raw PDF permissions from structure:", rawPerms);
              }
            } catch (e) {
              console.warn("Raw permission read failed", e);
            }
          }

          // Check for encryption filter name which strongly indicates encryption
          const encryptionFilter = (pdfDoc as any)._pdfInfo?.encryptFilterName;

          // Debug encryption detection
          console.log("PDF Encryption Debug:", {
            permFlags,
            infoIsEncrypted: info?.IsEncrypted,
            pdfDocIsEncrypted: (pdfDoc as any).isEncrypted,
            _pdfInfoIsEncrypted: (pdfDoc as any)._pdfInfo?.isEncrypted,
            encryptFilterName: encryptionFilter,
            fingerprint: (pdfDoc as any).fingerprint
          });

          // Check if document is encrypted - handle various formats of the flag
          // Using permFlags as a strong indicator if other flags are missing
          const isEncrypted = (permFlags !== undefined && permFlags !== null) ||
            info?.IsEncrypted === 'True' ||
            info?.IsEncrypted === 'true' ||
            info?.IsEncrypted === true ||
            (pdfDoc as any).isEncrypted ||
            (pdfDoc as any)._pdfInfo?.isEncrypted ||
            !!encryptionFilter ||
            // Consider the file encrypted if it was loaded with a password
            (file as any)._passwordUsedToLoad;

          if (isEncrypted) {
            try {
              if (permFlags !== undefined && permFlags !== null) {
                // Ensure we have a number for bitwise operations
                const p = Number(permFlags);

                permissions = {
                  printing: (p & 4) ? 'Allowed' : 'Not Allowed',
                  modifying: !!(p & 8),
                  copying: !!(p & 16),
                  annotating: !!(p & 32),
                  formFilling: !!(p & 256),
                  accessibility: !!(p & 512),
                  documentAssembly: !!(p & 1024)
                };
              } else {
                // If encrypted but permission flags unavailable, usually means we have owner access or no specific restrictions
                // However, to be safe we often assumed restricted. 
                // But if the user removed permissions, maybe we should default to allowed?
                // Let's stick to restricted for now but log it.
                console.warn("Encrypted but no permissions found. Defaulting to full restrictions.");

                permissions = {
                  printing: 'Not Allowed',
                  modifying: false,
                  copying: false,
                  annotating: false,
                  formFilling: false,
                  accessibility: false,
                  documentAssembly: false
                };
              }
            } catch (e) {
              console.warn("Could not extract permissions from encrypted PDF", e);
              // Assume restricted if we can't read permissions from encrypted PDF
              permissions = {
                printing: 'Not Allowed',
                modifying: false,
                copying: false,
                annotating: false,
                formFilling: false,
                accessibility: false,
                documentAssembly: false
              };
            }
          }

          // Detect PDF/A (Archiving) from XMP or Producer fallback
          let pdfFormat = 'Standard PDF';
          if (info?.Producer?.includes('Archive Engine')) {
            pdfFormat = 'PDF/A-1b';
          }

          if (data.metadata) {
            try {
              let xmpString = '';
              if (typeof data.metadata.getRaw === 'function') xmpString = data.metadata.getRaw();
              else if (typeof (data.metadata as any).getString === 'function') xmpString = (data.metadata as any).getString();
              else xmpString = String(data.metadata);

              const pdfaPart = xmpString.match(/<pdfaid:part>(.*?)<\/pdfaid:part>/i);
              const pdfaConf = xmpString.match(/<pdfaid:conformance>(.*?)<\/pdfaid:conformance>/i);
              if (pdfaPart && pdfaPart[1]) {
                const part = pdfaPart[1].trim();
                const conf = pdfaConf ? pdfaConf[1].trim() : '';
                pdfFormat = `PDF/A-${part}${conf}`;
              }
            } catch (e) { }
          }

          if (isEncrypted) {
            setIsSigningMode(false);
            setIsTextMode(false);
          }
          setMetadata({ ...data, permissions, pdfFormat, info: { ...info, IsEncrypted: isEncrypted ? 'True' : 'False' } });
        }).catch((err: any) => console.error("Error loading metadata", err));
      }

      // Analyze health
      if (file.file) {

        analyzePdfStructure(file.file).then((health) => {
          setHealthData(health);
        }).catch(err => console.error("Health check failed", err));

        // Pass the existing unlocked pdfDoc to avoid re-parsing errors with encrypted files
        detectSteganography(file.file, file.file.name, pdfDoc).then((stego) => {
          setStegoData(stego);
          if (stego.findings.length > 0) {
            setShowStegoAlert(true);
          }
        }).catch(err => console.error("Steganography check failed", err));
      }
    }
  }, [file, pdfDoc]);

  // Calculate stats when tab is visited
  useEffect(() => {
    if (propertiesTab === 'stats' && !statsData && pages.length > 0) {
      const calculateStats = async () => {
        try {
          let rasterCount = 0;
          let minArea = Infinity;
          let maxArea = 0;
          let minPage = { width: 0, height: 0, pageIndex: 0 };
          let maxPage = { width: 0, height: 0, pageIndex: 0 };
          const sizes: Record<string, number> = {};

          for (let i = 0; i < pages.length; i++) {
            const page = pages[i];
            if (!page) continue;
            const viewport = page.getViewport({ scale: 1.0 });
            const { width, height } = viewport;
            const area = width * height;

            // Size stats
            if (area < minArea) {
              minArea = area;
              minPage = { width, height, pageIndex: i };
            }
            if (area > maxArea) {
              maxArea = area;
              maxPage = { width, height, pageIndex: i };
            }

            const wMm = Math.round(width * 0.352778);
            const hMm = Math.round(height * 0.352778);
            const sizeKey = `${Math.round(width)} x ${Math.round(height)} pt (${wMm} x ${hMm} mm)`;
            sizes[sizeKey] = (sizes[sizeKey] || 0) + 1;

            // Raster check (no text content)
            // Use a timeout to not block UI thread too much
            const textContent = await page.getTextContent();
            if (textContent.items.length === 0) {
              rasterCount++;
            }
          }

          setStatsData({
            totalPages: pages.length,
            rasterizedPages: rasterCount,
            rasterizedPercentage: ((rasterCount / pages.length) * 100).toFixed(1),
            pageSizes: sizes,
            minSize: minPage,
            maxSize: maxPage,
            fileSize: file?.size || 'Unknown'
          });

        } catch (e) {
          console.error("Stats calculation failed", e);
        }
      };

      calculateStats();
    }
  }, [propertiesTab, pages, statsData]);

  useEffect(() => {
    if (readerMode || fullScreen || isGridView) {
      setIsSidebarOpen(false);
    }
  }, [readerMode, fullScreen, isGridView]);

  const [isMeasureMode, setIsMeasureMode] = useState(false);
  const [measureType, setMeasureType] = useState<'distance' | 'perimeter' | 'area'>('distance');
  const [measureUnit, setMeasureUnit] = useState<'cm' | 'in' | 'mm' | 'pt'>('cm');
  const [measurements, setMeasurements] = useState<Measurement[]>([]);

  const handleAddMeasurement = (m: Measurement) => {
    setMeasurements([...measurements, m]);
  };

  const handleRemoveMeasurement = (id: string) => {
    setMeasurements(measurements.filter(m => m.id !== id));
  };

  // Pagination
  const [currentPage, setCurrentPage] = useState(0);
  const [displayedPage, setDisplayedPage] = useState(0);
  const [pageInput, setPageInput] = useState('1');
  // Search
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<{
    pageIndex: number,
    rect: { x: number, y: number, width: number, height: number }
  }[]>([]);
  const [currentResultIndex, setCurrentResultIndex] = useState(0);
  const [isSearching, setIsSearching] = useState(false);
  const [showSearchBar, setShowSearchBar] = useState(false);
  const [matchCase, setMatchCase] = useState(false);
  const [wholeWord, setWholeWord] = useState(false);
  const [useRegex, setUseRegex] = useState(false);

  // Scroll Indicator
  const [isScrolling, setIsScrolling] = useState(false);
  const scrollTimeoutRef = useRef<any>(null);
  // When set, scroll handler won't overwrite currentPage until we've reached this page (stops spinner during programmatic nav)
  const programmaticScrollTargetRef = useRef<number | null>(null);
  const programmaticScrollTimeoutRef = useRef<any>(null);

  // Signing
  const [isSigningMode, setIsSigningMode] = useState(false);
  const [showSignaturePad, setShowSignaturePad] = useState(false);
  const [signatureData, setSignatureData] = useState<string | null>(null);
  const [pendingSignatures, setPendingSignatures] = useState<PendingSignature[]>([]);
  const [pageDimensions, setPageDimensions] = useState<{ width: number, height: number }>({ width: 595, height: 842 });
  // Max dimensions across all pages - used for book reading mode to ensure all pages fit
  const [maxPageDimensions, setMaxPageDimensions] = useState<{ width: number, height: number }>({ width: 595, height: 842 });

  // Text Annotation
  const [isTextMode, setIsTextMode] = useState(false);
  const [textAnnotations, setTextAnnotations] = useState<TextAnnotation[]>([]);
  const [selectedTextId, setSelectedTextId] = useState<string | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [textToolConfig, setTextToolConfig] = useState({
    fontSize: 16,
    fontFamily: 'Helvetica',
    color: '#000000',
    letterSpacing: 0,
    lineHeight: 1.0,
    isBold: false,
    isItalic: false,
    isUnderline: false,
    textAlign: 'left' as const,
    backgroundColor: 'transparent',
    opacity: 1,
    rotation: 0,
    padding: 0,
    borderRadius: 0,
    borderWidth: 0,
    borderColor: '#6366f1',
    width: 200
  });

  // Full Screen Controls Visibility
  const [showControls, setShowControls] = useState(false);
  const [showToolbar, setShowToolbar] = useState(() => {
    try {
      return localStorage.getItem('CraniumIT - PDF ToolsShowToolbar') !== 'false';
    } catch {
      return true;
    }
  });
  const [showShortcutsHelp, setShowShortcutsHelp] = useState(false);
  const [showZoomMenu, setShowZoomMenu] = useState(false);
  const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  // Force re-render counter for flipbook when toolbar visibility changes
  const [toolbarChangeCounter, setToolbarChangeCounter] = useState(0);

  useEffect(() => {
    try {
      localStorage.setItem('CraniumIT - PDF ToolsShowToolbar', String(showToolbar));
    } catch (_) { }
  }, [showToolbar]);

  // Fullscreen Toolbar Position (draggable) - NOT persisted, resets to center
  const [toolbarPosition, setToolbarPosition] = useState({ x: 0, y: 0 });
  const [isDraggingToolbar, setIsDraggingToolbar] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  const [isToolbarMinified, setIsToolbarMinified] = useState(false);

  // Toolbar Color - Load from localStorage
  const [toolbarColor, setToolbarColor] = useState(() => {
    try {
      return localStorage.getItem('CraniumIT - PDF ToolsToolbarColor') || '#1e293b';
    } catch {
      return '#1e293b';
    }
  });

  // Toolbar Orientation - Load from localStorage
  const [toolbarOrientation, setToolbarOrientation] = useState<'horizontal' | 'vertical'>(() => {
    try {
      return (localStorage.getItem('CraniumIT - PDF ToolsToolbarOrientation') as 'horizontal' | 'vertical') || 'horizontal';
    } catch {
      return 'horizontal';
    }
  });

  // Persist toolbar color to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('CraniumIT - PDF ToolsToolbarColor', toolbarColor);
    } catch (error) {
      console.error('Failed to save toolbar color:', error);
    }
  }, [toolbarColor]);

  // Persist toolbar orientation to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('CraniumIT - PDF ToolsToolbarOrientation', toolbarOrientation);
    } catch (error) {
      console.error('Failed to save toolbar orientation:', error);
    }
  }, [toolbarOrientation]);

  // Pan Mode (Ctrl + Drag)
  const [isCtrlPressed, setIsCtrlPressed] = useState(false);

  const scrollToPage = (pageIndex: number) => {
    // Validate page index
    if (pageIndex < 0 || pageIndex >= pages.length) {
      console.warn(`Invalid page index: ${pageIndex}`);
      return;
    }

    if (readerMode && flipBookRef.current) {
      try {
        const pageFlip = flipBookRef.current.pageFlip();
        if (!pageFlip) {
          console.warn('PageFlip API not available');
          return;
        }
        // Use flip() directly with the target page index for more reliable navigation
        pageFlip.flip(pageIndex);
      } catch (error) {
        console.error('Error flipping page:', error);
      }
      return;
    }

    // For non-reader mode, scroll to the page element (retry until DOM is ready after view switch)
    // Prevent scroll handler from overwriting currentPage during smooth scroll so viewport loading keeps the target page
    programmaticScrollTargetRef.current = pageIndex;
    if (programmaticScrollTimeoutRef.current) clearTimeout(programmaticScrollTimeoutRef.current);
    programmaticScrollTimeoutRef.current = setTimeout(() => {
      programmaticScrollTargetRef.current = null;
      programmaticScrollTimeoutRef.current = null;
    }, 3500);

    const attemptScroll = (retriesLeft: number) => {
      const element = document.getElementById(`pdf-page-${pageIndex}`);
      if (element) {
        requestAnimationFrame(() => {
          element.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      } else if (retriesLeft > 0) {
        setTimeout(() => attemptScroll(retriesLeft - 1), 250);
      } else {
        console.warn(`Page element not found after retries: pdf-page-${pageIndex}`);
        programmaticScrollTargetRef.current = null;
        if (programmaticScrollTimeoutRef.current) clearTimeout(programmaticScrollTimeoutRef.current);
      }
    };
    attemptScroll(15); // up to 15 retries (~3.75s) so view switch from grid has time to mount
  };

  const handlePresPageChange = useCallback((direction: 'next' | 'prev' | 'none', targetIdx?: number) => {
    if (isPresTransitioning) return;

    const nextIdx = targetIdx !== undefined ? targetIdx : (direction === 'next' ? currentPage + 1 : currentPage - 1);
    if (nextIdx < 0 || nextIdx >= pages.length || nextIdx === currentPage) return;

    setPresDirection(direction);
    setIsPresTransitioning(true);

    // Phase 1: Wipe/Fade out current content
    setTimeout(() => {
      setCurrentPage(nextIdx);
      scrollToPage(nextIdx);
      // Phase 2: Fade in new content
    }, 350);

    // Update displayed page with a significant delay to ensure stability (as requested by USER)
    setTimeout(() => {
      setDisplayedPage(nextIdx);
      setPageInput((nextIdx + 1).toString());
    }, 2000);

    setTimeout(() => {
      setIsPresTransitioning(false);
      setPresDirection('none');
    }, 800);
  }, [isPresTransitioning, currentPage, pages.length]);

  // Presentation Auto-Advance Timer
  useEffect(() => {
    let interval: any;
    if (isPresentationMode && isPresTimerEnabled && !isPresTransitioning) {
      interval = setInterval(() => {
        if (presTimerMode === 'random') {
          let nextIdx = Math.floor(Math.random() * pages.length);
          // Try not to pick the same page if there's more than one
          if (pages.length > 1) {
            while (nextIdx === currentPage) {
              nextIdx = Math.floor(Math.random() * pages.length);
            }
          }
          handlePresPageChange('next', nextIdx);
        } else {
          // If at the end, go back to start or stop
          if (currentPage >= pages.length - 1) {
            handlePresPageChange('next', 0); // Loop back to start
          } else {
            handlePresPageChange('next');
          }
        }
      }, presTimerSeconds * 1000);
    }
    return () => clearInterval(interval);
  }, [isPresentationMode, isPresTimerEnabled, presTimerSeconds, presTimerMode, isPresTransitioning, currentPage, pages.length]);




  const handleMouseMove = () => {
    setShowControls(true);
    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current);
    }
    controlsTimeoutRef.current = setTimeout(() => {
      if (fullScreen) {
        setShowControls(false);
      }
    }, 3000);
  };

  useEffect(() => {
    return () => {
      if (controlsTimeoutRef.current) {
        clearTimeout(controlsTimeoutRef.current);
      }
    };
  }, []);

  // Handle toolbar dragging
  useEffect(() => {
    let animationFrameId: number;

    const handleGlobalMouseMove = (e: MouseEvent) => {
      if (isDraggingToolbar) {
        e.preventDefault();

        // Use requestAnimationFrame to smooth out re-renders during dragging
        if (animationFrameId) {
          cancelAnimationFrame(animationFrameId);
        }

        animationFrameId = requestAnimationFrame(() => {
          if (isDraggingToolbar) {
            setToolbarPosition({
              x: e.clientX - dragStart.x,
              y: e.clientY - dragStart.y
            });
          }
        });
      }
    };

    const handleGlobalMouseUp = () => {
      setIsDraggingToolbar(false);
    };

    if (isDraggingToolbar) {
      window.addEventListener('mousemove', handleGlobalMouseMove);
      window.addEventListener('mouseup', handleGlobalMouseUp);
    }

    return () => {
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
      }
      window.removeEventListener('mousemove', handleGlobalMouseMove);
      window.removeEventListener('mouseup', handleGlobalMouseUp);
    };
  }, [isDraggingToolbar, dragStart]);

  // Pinch to Zoom Implementation (Optimized for Smoothness)
  useEffect(() => {
    const container = scrollContainerRef.current;
    const content = contentRef.current;
    if (!container || !content) return;

    let initialDist = 0;
    let initialScale = scale;
    let isPinching = false;
    let currentScaleFactor = 1;
    let rafId: number | null = null;
    let pendingScaleFactor = 1;

    // Pan state within pinch
    let initialCenter = { x: 0, y: 0 };
    let initialContentRect = { left: 0, top: 0 };
    let currentTranslate = { x: 0, y: 0 };

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        if (e.cancelable) e.preventDefault();

        const t1 = e.touches[0];
        const t2 = e.touches[1];

        initialDist = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
        initialScale = scale;
        initialCenter = {
          x: (t1.clientX + t2.clientX) / 2,
          y: (t1.clientY + t2.clientY) / 2
        };

        const rect = content.getBoundingClientRect();
        initialContentRect = { left: rect.left, top: rect.top };

        currentScaleFactor = 1;
        pendingScaleFactor = 1;
        currentTranslate = { x: 0, y: 0 };
        isPinching = true;
        setIsPinching(true);

        content.style.transition = 'none';
        content.style.transformOrigin = '0 0';
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (isPinching && e.touches.length === 2) {
        if (e.cancelable) e.preventDefault();

        const t1 = e.touches[0];
        const t2 = e.touches[1];

        const currentDist = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
        const currentCenter = {
          x: (t1.clientX + t2.clientX) / 2,
          y: (t1.clientY + t2.clientY) / 2
        };

        if (initialDist > 0) {
          // Add sensitivity damping (0.75 multiplier)
          const rawFactor = currentDist / initialDist;
          const factor = 1 + (rawFactor - 1) * 0.75;

          const targetScale = initialScale * factor;
          const clampedScale = Math.min(5, Math.max(0.2, targetScale));

          if (!isManualZoom) setIsManualZoom(true);

          pendingScaleFactor = clampedScale / initialScale;

          const dx = currentCenter.x - initialCenter.x;
          const dy = currentCenter.y - initialCenter.y;

          // Use the initial rect for stable pivot calculations
          const pivotX = initialCenter.x - initialContentRect.left;
          const pivotY = initialCenter.y - initialContentRect.top;

          const tx = dx - pivotX * (pendingScaleFactor - 1);
          const ty = dy - pivotY * (pendingScaleFactor - 1);

          if (rafId) cancelAnimationFrame(rafId);
          rafId = requestAnimationFrame(() => {
            currentScaleFactor = pendingScaleFactor;
            currentTranslate = { x: tx, y: ty };
            content.style.transform = `translate(${tx}px, ${ty}px) scale(${currentScaleFactor})`;
            rafId = null;
          });
        }
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (isPinching && e.touches.length < 2) {
        isPinching = false;

        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }

        const finalScale = Math.min(5, Math.max(0.2, initialScale * currentScaleFactor));

        if (Math.abs(finalScale - scale) > 0.001 || Math.abs(currentTranslate.x) > 1 || Math.abs(currentTranslate.y) > 1) {
          const rect = content.getBoundingClientRect();
          const containerRect = container.getBoundingClientRect();
          const scrollLeft = container.scrollLeft;
          const scrollTop = container.scrollTop;

          // Use the fixed padding that matches the new stable layout
          const basePadding = 32;
          const paddingX = basePadding;
          const paddingY = basePadding;

          // Current visual offset of the document's top-left from the viewport container
          const vOffsetX = rect.left - containerRect.left;
          const vOffsetY = rect.top - containerRect.top;

          const totalScale = initialScale * currentScaleFactor;

          // Store the visual anchor (top-left of the document)
          zoomCenterRef.current = {
            x: (vOffsetX + scrollLeft - paddingX) / totalScale,
            y: (vOffsetY + scrollTop - paddingY) / totalScale,
            viewportOffsetX: vOffsetX,
            viewportOffsetY: vOffsetY
          };

          setScale(finalScale);
        } else {
          content.style.transform = '';
          setIsPinching(false);
        }
      }
    };

    container.addEventListener('touchstart', handleTouchStart, { passive: false });
    container.addEventListener('touchmove', handleTouchMove, { passive: false });
    container.addEventListener('touchend', handleTouchEnd);
    container.addEventListener('touchcancel', handleTouchEnd);

    return () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
      }
      container.removeEventListener('touchstart', handleTouchStart);
      container.removeEventListener('touchmove', handleTouchMove);
      container.removeEventListener('touchend', handleTouchEnd);
      container.removeEventListener('touchcancel', handleTouchEnd);
    };
  }, [scale, isManualZoom]);

  // Restore scroll position after zoom scale update (keeps point under cursor fixed)
  const ZOOM_RESTORE_PADDING = 32; // matches content padding 2rem
  useLayoutEffect(() => {
    if (zoomCenterRef.current && scrollContainerRef.current && contentRef.current) {
      const container = scrollContainerRef.current;
      const { x, y, viewportOffsetX, viewportOffsetY } = zoomCenterRef.current as { x: number; y: number; viewportOffsetX: number; viewportOffsetY: number };

      const newScrollLeft = (x * scale) - viewportOffsetX + ZOOM_RESTORE_PADDING;
      const newScrollTop = (y * scale) - viewportOffsetY + ZOOM_RESTORE_PADDING;

      const maxScrollLeft = Math.max(0, container.scrollWidth - container.clientWidth);
      const maxScrollTop = Math.max(0, container.scrollHeight - container.clientHeight);
      container.scrollLeft = Math.max(0, Math.min(maxScrollLeft, newScrollLeft));
      container.scrollTop = Math.max(0, Math.min(maxScrollTop, newScrollTop));

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          contentRef.current!.style.transform = '';
          setIsPinching(false);
        });
      });

      zoomCenterRef.current = null;
    }
  }, [scale]);



  // Pan Tool Handlers
  const startPan = (e: React.MouseEvent) => {
    // Enable pan if Pan Mode is on OR Ctrl is pressed
    if ((!isPanMode && !isCtrlPressed) || !scrollContainerRef.current) return;

    // Only pan on left click
    if (e.button !== 0) return;

    e.preventDefault();

    panState.current = {
      isPanning: true,
      startX: e.clientX,
      startY: e.clientY,
      scrollLeft: scrollContainerRef.current.scrollLeft,
      scrollTop: scrollContainerRef.current.scrollTop
    };

    setIsPanningUI(true);
  };

  useEffect(() => {
    if (!isPanningUI || !scrollContainerRef.current) return;

    let rafId: number;
    const container = scrollContainerRef.current;

    const handleGlobalMouseMove = (e: MouseEvent) => {
      if (!panState.current.isPanning) return;

      if (rafId) cancelAnimationFrame(rafId);

      rafId = requestAnimationFrame(() => {
        const deltaX = e.clientX - panState.current.startX;
        const deltaY = e.clientY - panState.current.startY;

        container.scrollLeft = panState.current.scrollLeft - deltaX;
        container.scrollTop = panState.current.scrollTop - deltaY;
      });
    };

    const handleGlobalMouseUp = () => {
      panState.current.isPanning = false;
      setIsPanningUI(false);
      if (rafId) cancelAnimationFrame(rafId);
    };

    window.addEventListener('mousemove', handleGlobalMouseMove, { passive: true });
    window.addEventListener('mouseup', handleGlobalMouseUp);

    return () => {
      window.removeEventListener('mousemove', handleGlobalMouseMove);
      window.removeEventListener('mouseup', handleGlobalMouseUp);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [isPanningUI]);


  // Saved Signatures
  const [savedSignatures, setSavedSignatures] = useState<SavedSignature[]>(() => {
    try {
      const saved = localStorage.getItem('CraniumIT - PDF ToolsSavedSignatures');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Persist saved signatures to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('CraniumIT - PDF ToolsSavedSignatures', JSON.stringify(savedSignatures));
    } catch (error) {
      console.error('Failed to save signatures to localStorage:', error);
    }
  }, [savedSignatures]);

  // Handlers for saved signatures
  const handleSaveSignature = (signature: SavedSignature) => {
    setSavedSignatures(prev => [...prev, signature]);
  };

  const handleDeleteSignature = (id: string) => {
    setSavedSignatures(prev => prev.filter(sig => sig.id !== id));
  };

  const handleSelectSavedSignature = (dataUrl: string) => {
    setSignatureData(dataUrl);
  };

  // Auto-fit reader mode on enter and fullScreen toggle
  useEffect(() => {
    if (isManualZoom) return;
    if (readerMode && scrollContainerRef.current && maxPageDimensions.height > 0) {
      const performAutoFit = () => {
        // If exiting fullscreen, restore previous scale if it exists
        if (!fullScreen && preFullScreenScale !== null) {
          setScale(preFullScreenScale);
          setPreFullScreenScale(null);
          return;
        }

        // If entering fullscreen, save current scale if we haven't already
        if (fullScreen && preFullScreenScale === null) {
          setPreFullScreenScale(scale);
        }

        const isRotated = (rotation / 90) % 2 !== 0;
        const effectiveMaxWidth = isRotated ? maxPageDimensions.height : maxPageDimensions.width;
        const effectiveMaxHeight = isRotated ? maxPageDimensions.width : maxPageDimensions.height;

        // Use consistent dimension calculation: in fullScreen, window dimensions are most stable
        const containerWidth = fullScreen ? window.innerWidth : scrollContainerRef.current!.clientWidth;
        const containerHeight = fullScreen ? window.innerHeight : scrollContainerRef.current!.clientHeight;

        const verticalPadding = fullScreen ? 0 : 60; // Remove vertical padding in fullScreen for true "Fit"
        const horizontalPadding = fullScreen ? 20 : 120;
        const availableHeight = containerHeight - verticalPadding;
        const availableWidth = containerWidth - horizontalPadding;
        const aspectRatio = effectiveMaxWidth / effectiveMaxHeight;

        // Reader flipbook uses fit-to-width base × scale; 1.0 = fit to width
        setScale(1.0);
      };

      // Add a substantial delay for fullscreen transitions to allow browser to finish animating
      // Also add delay when toolbar visibility changes to allow the DOM to update
      const delay = fullScreen ? 500 : 100;
      const timeoutId = setTimeout(performAutoFit, delay);
      return () => clearTimeout(timeoutId);
    }
  }, [readerMode, fullScreen, rotation, showToolbar]);

  // Force flipbook dimensions recalculation when toolbar visibility changes
  useEffect(() => {
    if (!readerMode) return;
    // Increased delay to ensure DOM and container dimensions have fully updated
    const timeoutId = setTimeout(() => {
      setToolbarChangeCounter(prev => prev + 1);
    }, 200);
    return () => clearTimeout(timeoutId);
  }, [showToolbar, readerMode]);

  // When entering reader mode, sync flipbook to current page (startPage is not always respected on mount)
  useEffect(() => {
    if (!readerMode || pages.length === 0) return;
    const pageToShow = currentPage;
    const timeoutId = setTimeout(() => {
      try {
        const pageFlip = flipBookRef.current?.pageFlip();
        if (pageFlip && pageToShow >= 0 && pageToShow < pages.length) {
          pageFlip.flip(pageToShow);
        }
      } catch (_) { }
    }, 150);
    return () => clearTimeout(timeoutId);
  }, [readerMode]);

  // Initial Fit to Page on Document Load
  useEffect(() => {
    if (isManualZoom) return;
    if (pdfDoc && pdfDoc !== lastAutoFitDocRef.current && pages.length > 0 && pageDimensions.width > 0 && scrollContainerRef.current) {
      const containerWidth = scrollContainerRef.current.clientWidth;
      const containerHeight = scrollContainerRef.current.clientHeight;

      if (containerWidth > 0 && containerHeight > 0) {
        const isRotated = (rotation / 90) % 2 !== 0;

        if (readerMode) {
          setScale(1.0);
        } else {
          const effectiveWidth = isRotated ? pageDimensions.height : pageDimensions.width;
          const effectiveHeight = isRotated ? pageDimensions.width : pageDimensions.height;
          const gap = 80; // 5rem grid gap
          const scrollbarWidth = 17;
          const contentPadding = 64; // 2rem * 2 sides
          const h = containerHeight - 80;
          const w = containerWidth - scrollbarWidth - contentPadding - (gap * (columns - 1));

          let targetScale;
          if (isDesktop) {
            // Fit to Page for Desktop - fits the smaller of height or width
            targetScale = Math.min(h / effectiveHeight, (w / columns) / effectiveWidth) * 0.95;
          } else {
            // Fit to Width for Mobile - better readability
            targetScale = ((w / columns) / effectiveWidth) * 0.98;
          }

          setScale(Math.min(3, Math.max(0.2, targetScale)));
        }
      }
    }
  }, [pdfDoc, pages, pageDimensions, readerMode, columns, fullScreen, rotation, isManualZoom, isDesktop]);

  // Auto-fit when switching to Two-Page View (Columns = 2)
  useEffect(() => {
    if (isManualZoom) return;
    if (columns === 2 && scrollContainerRef.current && pageDimensions.width > 0 && pageDimensions.height > 0) {
      const isRotated = (rotation / 90) % 2 !== 0;
      const containerWidth = scrollContainerRef.current.clientWidth;
      const containerHeight = scrollContainerRef.current.clientHeight;

      const effectiveWidth = isRotated ? pageDimensions.height : pageDimensions.width;
      const effectiveHeight = isRotated ? pageDimensions.width : pageDimensions.height;
      const gap = 80;
      // Add extra buffer for side padding and scrollbars
      const w = containerWidth - 120 - (gap * (columns - 1));
      const h = containerHeight - 100;

      // Fit to facilitate 2 pages side-by-side
      const targetScale = Math.min(
        h / effectiveHeight,
        (w / columns) / effectiveWidth
      ) * 0.95; // 95% to ensure some margin

      setScale(Math.min(3, Math.max(0.2, targetScale)));
    }
  }, [columns, pageDimensions, rotation, isManualZoom]);
  // Auto-track current page on scroll (throttled with rAF for performance)
  const scrollRafRef = useRef<number | null>(null);
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container || readerMode) return;

    const handleScroll = () => {
      // Throttle: skip if a rAF is already queued
      if (scrollRafRef.current) return;
      scrollRafRef.current = requestAnimationFrame(() => {
        scrollRafRef.current = null;
        const containerRect = container.getBoundingClientRect();
        const pageElements = container.querySelectorAll('[data-page-index]');
        let mostVisiblePage = 0;
        let maxVisibleHeight = 0;

        pageElements.forEach((el: any) => {
          const rect = el.getBoundingClientRect();
          const visibleHeight = Math.min(rect.bottom, containerRect.bottom) - Math.max(rect.top, containerRect.top);

          if (visibleHeight > maxVisibleHeight) {
            maxVisibleHeight = visibleHeight;
            mostVisiblePage = parseInt(el.getAttribute('data-page-index') || '0');
          }
        });

        const target = programmaticScrollTargetRef.current;
        if (target !== null) {
          // Only accept scroll updates once we've reached the programmatic target (or within 1 page)
          if (Math.abs(mostVisiblePage - target) <= 1) {
            programmaticScrollTargetRef.current = null;
            if (programmaticScrollTimeoutRef.current) {
              clearTimeout(programmaticScrollTimeoutRef.current);
              programmaticScrollTimeoutRef.current = null;
            }
            setCurrentPage(mostVisiblePage);
            setPageInput((mostVisiblePage + 1).toString());
          }
          // else: keep currentPage as target so viewport loading keeps loading that page
        } else {
          setCurrentPage(mostVisiblePage);
          setPageInput((mostVisiblePage + 1).toString());
        }

        // Show scroll indicator
        setIsScrolling(true);
        if (scrollTimeoutRef.current) {
          clearTimeout(scrollTimeoutRef.current);
        }
        scrollTimeoutRef.current = setTimeout(() => {
          setIsScrolling(false);
        }, 1000);
      });
    };

    container.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      container.removeEventListener('scroll', handleScroll);
      if (scrollRafRef.current) {
        cancelAnimationFrame(scrollRafRef.current);
        scrollRafRef.current = null;
      }
      if (programmaticScrollTimeoutRef.current) {
        clearTimeout(programmaticScrollTimeoutRef.current);
        programmaticScrollTimeoutRef.current = null;
      }
      programmaticScrollTargetRef.current = null;
    };
  }, [file, pages, readerMode]);

  // Ctrl Key Tracking for Pan Mode
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Control' && !e.repeat) {
        setIsCtrlPressed(true);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Control') {
        setIsCtrlPressed(false);
        // Stop panning if we were only panning because of Ctrl and not in Pan Mode
        if (!isPanMode) {
          panState.current.isPanning = false;
          setIsPanningUI(false);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [isPanMode]);

  // Keyboard Shortcuts for Tools
  useEffect(() => {
    const handleToolShortcuts = (e: KeyboardEvent) => {
      // Ignore if typing in input, UNLESS it is Escape key (to close search/modals)
      if ((document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') && e.key !== 'Escape') {
        return;
      }

      if (e.key === '?') {
        setShowShortcutsHelp(true);
      } else if (e.key === '+' || e.key === '=') {
        setScale(s => Math.min(3, s + 0.1));
      } else if (e.key === '-') {
        setScale(s => Math.max(0.2, s - 0.1));
      } else if (e.key === '0') {
        // Reset to fit page
        setScale(1.0);
      } else if (e.key.toLowerCase() === 'r') {
        // Rotate 90
        setRotation(r => (r + 90) % 360);
      } else if (e.code === 'KeyF') {
        if (e.shiftKey) {
          e.preventDefault();
          if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen().catch(err => console.error(err));
          } else {
            if (document.exitFullscreen) {
              document.exitFullscreen();
            }
          }
        } else if (e.ctrlKey || e.metaKey) {
          // Ctrl+F - Force open search
          e.preventDefault();
          setShowSearchBar(true);
        } else if (!e.altKey) {
          // Plain F - Toggle search
          e.preventDefault();
          setShowSearchBar(prev => !prev);
        }
      } else if (e.key === 'F2') {
        if (selectedTextId) {
          e.preventDefault();
          setEditingTextId(selectedTextId);
        }
      } else if (e.key === 'Escape') {
        if (showShortcutsHelp) setShowShortcutsHelp(false);
        if (showSearchBar) {
          setShowSearchBar(false);
          // Defocus active element if it's an input (like the search bar)
          if (document.activeElement instanceof HTMLElement) {
            document.activeElement.blur();
          }
        }
      }
    };

    window.addEventListener('keydown', handleToolShortcuts);
    return () => window.removeEventListener('keydown', handleToolShortcuts);
  }, [showShortcutsHelp, showSearchBar, selectedTextId, setEditingTextId]);

  // Keyboard Navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't navigate if user is typing in an input
      if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') {
        return;
      }

      if (e.key === 'Escape' && isPresentationMode) {
        setIsPresentationMode(false);
        setPresentationScale(1.0);
        return;
      }

      if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'PageDown') {
        if (e.ctrlKey && e.key === 'PageDown') {
          e.preventDefault();
          if (isPresentationMode) {
            handlePresPageChange('none', pages.length - 1);
          } else {
            scrollToPage(pages.length - 1);
          }
          return;
        }
        if (isPresentationMode) {
          e.preventDefault();
          handlePresPageChange('next');
        } else if (currentPage < pages.length - 1) {
          scrollToPage(currentPage + (e.key === 'PageDown' ? 1 : columns));
        }
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp') {
        if (e.ctrlKey && e.key === 'PageUp') {
          e.preventDefault();
          if (isPresentationMode) {
            handlePresPageChange('none', 0);
          } else {
            scrollToPage(0);
          }
          return;
        }
        if (isPresentationMode) {
          e.preventDefault();
          handlePresPageChange('prev');
        } else if (currentPage > 0) {
          scrollToPage(currentPage - (e.key === 'PageUp' ? 1 : columns));
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentPage, pages.length, readerMode, isPresentationMode, handlePresPageChange, columns]);

  // Listen for Full Screen changes (e.g. Escape key)
  useEffect(() => {
    const handleFullScreenChange = () => {
      setFullScreen(!!document.fullscreenElement);
    };

    document.addEventListener('fullscreenchange', handleFullScreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullScreenChange);
  }, []);



  // Ctrl+Mouse Wheel Zoom: zoom in place under cursor, no page scrolling/jumping
  const WHEEL_ZOOM_PADDING = 32; // matches content padding 2rem
  useEffect(() => {
    let wheelZoomTimeout: NodeJS.Timeout | null = null;
    let accumulatedFactor = 1;
    let initialZoomScale = scale;
    let wheelRafId: number | null = null;

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        e.stopPropagation();

        const container = scrollContainerRef.current;
        const content = contentRef.current;
        if (!container || !content) return;

        if (!wheelZoomTimeout) {
          initialZoomScale = scale;
          accumulatedFactor = 1;
          content.style.transition = 'none';
          content.style.transformOrigin = '0 0';
        } else {
          clearTimeout(wheelZoomTimeout);
        }

        const delta = -e.deltaY;
        const factor = Math.pow(1.1, delta / 100);
        accumulatedFactor *= factor;
        accumulatedFactor = Math.min(5 / initialZoomScale, Math.max(0.2 / initialZoomScale, accumulatedFactor));

        const rect = content.getBoundingClientRect();
        const pivotX = e.clientX - rect.left;
        const pivotY = e.clientY - rect.top;

        const tx = -pivotX * (accumulatedFactor - 1);
        const ty = -pivotY * (accumulatedFactor - 1);

        if (wheelRafId) cancelAnimationFrame(wheelRafId);
        wheelRafId = requestAnimationFrame(() => {
          content.style.transform = `translate(${tx}px, ${ty}px) scale(${accumulatedFactor})`;
          wheelRafId = null;
        });

        if (!isManualZoom) setIsManualZoom(true);

        wheelZoomTimeout = setTimeout(() => {
          const finalScale = initialZoomScale * accumulatedFactor;
          const totalScale = finalScale;
          const containerRect = container.getBoundingClientRect();
          const viewportOffsetX = e.clientX - containerRect.left;
          const viewportOffsetY = e.clientY - containerRect.top;

          // Anchor point from current scroll + cursor (avoids transform-skewed getBoundingClientRect)
          const scrollLeft = container.scrollLeft;
          const scrollTop = container.scrollTop;
          const contentX = scrollLeft + viewportOffsetX - WHEEL_ZOOM_PADDING;
          const contentY = scrollTop + viewportOffsetY - WHEEL_ZOOM_PADDING;
          const x = contentX / totalScale;
          const y = contentY / totalScale;

          zoomCenterRef.current = {
            x,
            y,
            viewportOffsetX,
            viewportOffsetY
          };

          setScale(finalScale);
          wheelZoomTimeout = null;
        }, 150);
      }
    };

    const container = scrollContainerRef.current;
    if (container) {
      container.addEventListener('wheel', handleWheel, { passive: false });
      return () => container.removeEventListener('wheel', handleWheel);
    }
  }, [file, scale, isManualZoom]);

  const handleFileSelected = async (files: UploadedFile[]) => {
    if (files.length > 0) {
      loadFile(files[0].file, files[0]);
    }
  };

  const handlePasswordConfirm = (password: string) => {
    if (pendingLoadArgs) {
      loadFile(pendingLoadArgs.rawFile, pendingLoadArgs.meta, password);
      setShowPasswordModal(false);
    }
  };

  const handlePasswordCancel = () => {
    setShowPasswordModal(false);
    setPendingLoadArgs(null);
  };

  const loadFile = useCallback(async (rawFile: File, meta: UploadedFile, password?: string) => {
    setLoading(true);
    setShowStegoAlert(false);
    setPdfExpirationDate(null);
    // Tear down any previously-open document ASAP to avoid cumulative memory/CPU.
    setPdfDoc((prev: any) => {
      try {
        pdfWorkerManager.destroyDocument(prev);
      } catch {
        // ignore
      }
      return null;
    });
    // Store password status on the file object for cleaner metadata detection later
    if (password) {
      (meta as any)._passwordUsedToLoad = true;
    }
    setFile(meta);
    setRotation(0);
    setPageRotations({});
    setIsManualZoom(false);
    setSelectedPages(new Set());
    setPages([]);
    setOutline([]);
    setSearchResults([]);
    setSearchQuery('');
    setUseSwapMode(false);
    setDocFingerprint(null);
    setPageHitCounts({});
    setPageHitsFetchReady(false);
    pageHitLastSentRef.current = { page: -1, at: 0 };

    try {
      const arrayBuffer = await rawFile.arrayBuffer();
      const pdf = await pdfWorkerManager.createDocument(arrayBuffer, {
        password,
        disableAutoFetch: true,
        disableStream: true,
        stopAtErrors: false,
        verbosity: 0,
      });
      setPdfDoc(pdf);

      getPdfExpirationDate(rawFile).then(setPdfExpirationDate).catch(() => setPdfExpirationDate(null));

      // Lazy-load pages: load first page only so the viewer opens quickly (fixes hang for large PDFs e.g. 600+ pages)
      const numPages = pdf.numPages;
      try {
        const fp = await computeDocumentFingerprint(arrayBuffer, rawFile.name, rawFile.size, numPages);
        setDocFingerprint(fp);
      } catch (fpErr) {
        console.warn('Document fingerprint for page hits failed', fpErr);
        setDocFingerprint(null);
      }
      const firstPage = await pdf.getPage(1);
      const initialPages: (typeof firstPage | null)[] = Array.from({ length: numPages }, (_, i) => (i === 0 ? firstPage : null));
      setPages(initialPages);

      const viewport = firstPage.getViewport({ scale: 1 });
      setPageDimensions({ width: viewport.width, height: viewport.height });
      setMaxPageDimensions({ width: viewport.width, height: viewport.height });

      // Load Outline (can be slow on huge docs; keep for TOC)
      const toc = await pdf.getOutline();
      setOutline(toc || []);

      if (initialSigning) {
        setTimeout(() => {
          // Check for encryption to prevent auto-enabling signing on protected files
          const isEnc = (pdf as any).isEncrypted || (pdf as any)._pdfInfo?.isEncrypted || (meta as any)._passwordUsedToLoad;
          if (!isEnc) {
            if (!signatureData) {
              setShowSignaturePad(true);
            } else {
              setIsSigningMode(true);
            }
          }
        }, 100);
      }

    } catch (error: any) {
      if (error.name === 'PasswordException' || error.message?.includes('password')) {
        setPendingLoadArgs({ rawFile, meta });
        setPasswordReason(password ? 'wrong_password' : 'need_password');
        setShowPasswordModal(true);
        setLoading(false);
        return;
      }
      console.error("Error loading PDF:", error);
      setDocFingerprint(null);
      setPageHitCounts({});
      alert(t("Could not load PDF. It might be corrupted or encrypted."));
    } finally {
      setLoading(false);
    }
  }, [initialSigning, signatureData, t]);

  useEffect(() => {
    if (initialFile && initialFile.file) {
      loadFile(initialFile.file, initialFile);
    }
  }, [initialFile, loadFile]);

  useEffect(() => {
    try {
      localStorage.setItem('pdfToolsUseFastEmbedViewer', String(useFastEmbedViewer));
    } catch {
      // ignore
    }
  }, [useFastEmbedViewer]);

  const showPageHitCounts =
    docFingerprint !== null && docFingerprint !== '' && pages.length > 0 && pageHitsFetchReady;
  /** Fast embed mode does not drive `currentPage`; only legacy viewer records scroll/navigation hits. */
  const recordPageHits = showPageHitCounts && !useFastEmbedViewer;

  useEffect(() => {
    if (!docFingerprint || pages.length === 0) {
      setPageHitsFetchReady(false);
      return;
    }
    let cancelled = false;
    setPageHitsFetchReady(false);
    fetchPageHitCounts(docFingerprint, pages.length)
      .then((rows) => {
        if (!cancelled) {
          setPageHitCounts(rows);
          setPageHitsFetchReady(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          const zeros: Record<number, string> = {};
          for (let i = 1; i <= pages.length; i++) {
            zeros[i] = formatHitCountDisplay(0);
          }
          setPageHitCounts(zeros);
          setPageHitsFetchReady(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [docFingerprint, pages.length]);

  useEffect(() => {
    if (!recordPageHits || !docFingerprint || !pageHitsFetchReady) return;
    const pageNum = currentPage + 1;
    const now = Date.now();
    const last = pageHitLastSentRef.current;
    if (last.page === pageNum && now - last.at < 900) return;
    pageHitLastSentRef.current = { page: pageNum, at: now };
    incrementPageHit(docFingerprint, pageNum)
      .then((c) => {
        setPageHitCounts((prev) => ({ ...prev, [pageNum]: formatHitCountDisplay(c) }));
      })
      .catch(() => { });
  }, [recordPageHits, docFingerprint, pageHitsFetchReady, currentPage, pages.length]);

  // Ensure we always cleanup the currently loaded PDF document on unmount.
  useEffect(() => {
    return () => {
      try {
        pdfWorkerManager.destroyDocument(pdfDoc);
      } catch {
        // ignore
      }
    };
  }, [pdfDoc]);

  // ── Viewport-Priority Page Loading ──
  // When navigating to any page (e.g. page 432 from tile view), IMMEDIATELY load
  // that page + ±10 surrounding pages in one batch with NO delay.
  const viewportLoadingRef = useRef(false);
  const lastViewportCenterRef = useRef(-1);
  const VIEWPORT_RADIUS = 10;

  // Use a ref to access current pages in the effect without adding it to dependencies.
  // This prevents the effect from re-running (and cancelling in-flight requests) 
  // every time a page loads and updates the state.
  const pagesRef = useRef(pages);
  pagesRef.current = pages;

  useEffect(() => {
    // Use the ref value to avoid stale closure issues without triggering re-renders
    const currentPages = pagesRef.current;

    if (!pdfDoc || currentPages.length === 0) return;
    const idx = currentPage;
    if (idx < 0 || idx >= currentPages.length) return;

    const start = Math.max(0, idx - VIEWPORT_RADIUS);
    const end = Math.min(currentPages.length - 1, idx + VIEWPORT_RADIUS);
    const missing: number[] = [];
    for (let i = start; i <= end; i++) {
      // Check using ref to get most up-to-date state
      if (currentPages[i] == null) missing.push(i);
    }

    if (missing.length === 0) {
      lastViewportCenterRef.current = idx;
      return;
    }

    missing.sort((a, b) => Math.abs(a - idx) - Math.abs(b - idx));

    let cancelled = false;
    viewportLoadingRef.current = true;

    Promise.all(missing.map(i => pdfDoc.getPage(i + 1))).then((loaded) => {
      if (!cancelled) {
        setPages(prev => {
          const n = [...prev];
          missing.forEach((pageIdx, j) => { n[pageIdx] = loaded[j]; });
          return n;
        });
        lastViewportCenterRef.current = idx;
      }
    }).catch((err: any) => {
      console.error('Viewport page load error', err);
    }).finally(() => {
      viewportLoadingRef.current = false;
    });

    return () => { cancelled = true; viewportLoadingRef.current = false; };
  }, [pdfDoc, currentPage]); // Removing 'pages' from deps is crucial to prevent cancellation loops

  // ── Full PDF in-memory preload (background) ──
  const FULL_PRELOAD_BATCH = 25;
  const FULL_PRELOAD_DELAY_MS = 60;
  const MAX_PAGES_IN_MEMORY = 200; // cap when using swap to avoid OOM
  const SWAP_WINDOW = 75; // keep currentPage ± this in memory when swap is active
  const [fullPreloadTick, setFullPreloadTick] = useState(0);
  const [useSwapMode, setUseSwapMode] = useState(false);
  const [memoryUsedMB, setMemoryUsedMB] = useState<number | null>(null);
  const [showMemoryBar, setShowMemoryBar] = useState(() => {
    try { return localStorage.getItem('CraniumIT - PDF ToolsShowMemoryBar') !== 'false'; } catch { return true; }
  });
  const pdfDocRef = useRef<typeof pdfDoc>(null);

  useEffect(() => {
    try { localStorage.setItem('CraniumIT - PDF ToolsShowMemoryBar', String(showMemoryBar)); } catch (_) { }
  }, [showMemoryBar]);

  const pagesInMemory = useMemo(() => pages.filter(p => p != null).length, [pages]);
  const totalPages = pages.length;

  useEffect(() => {
    if (!pdfDoc || totalPages === 0) return;
    const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
    if (mem?.usedJSHeapSize != null) {
      setMemoryUsedMB(Math.round(mem.usedJSHeapSize / (1024 * 1024)));
      const id = setInterval(() => {
        const m = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
        if (m?.usedJSHeapSize != null) setMemoryUsedMB(Math.round(m.usedJSHeapSize / (1024 * 1024)));
      }, 2000);
      return () => clearInterval(id);
    }
  }, [pdfDoc, totalPages]);

  useEffect(() => {
    if (!pdfDoc || pages.length === 0) return;
    if (useSwapMode) return;
    pdfDocRef.current = pdfDoc;

    const viewportStart = Math.max(0, currentPage - VIEWPORT_RADIUS);
    const viewportEnd = Math.min(pages.length - 1, currentPage + VIEWPORT_RADIUS);

    let nextPages = pages;
    const inMemory = nextPages.filter(p => p != null).length;
    if (inMemory >= MAX_PAGES_IN_MEMORY) {
      setUseSwapMode(true);
      nextPages = nextPages.map((p, i) => {
        if (p == null) return null;
        if (i >= currentPage - SWAP_WINDOW && i <= currentPage + SWAP_WINDOW) return p;
        return null;
      }) as typeof pages;
      setPages(nextPages);
      return;
    }

    const nullIndices = nextPages
      .map((p, i) => (p == null ? i : -1))
      .filter(i => i >= 0 && (i < viewportStart || i > viewportEnd));

    if (nullIndices.length === 0) return;

    const docRef = pdfDoc;
    const batch = nullIndices.slice(0, FULL_PRELOAD_BATCH);

    Promise.all(batch.map(i => docRef.getPage(i + 1))).then((loaded) => {
      if (pdfDocRef.current !== docRef) return;
      setPages(prev => {
        const n = [...prev];
        const inMem = n.filter(p => p != null).length + batch.length;
        if (inMem >= MAX_PAGES_IN_MEMORY) {
          setUseSwapMode(true);
          batch.forEach((pageIdx, j) => { n[pageIdx] = loaded[j]; });
          for (let i = 0; i < n.length; i++) {
            if (n[i] != null && (i < currentPage - SWAP_WINDOW || i > currentPage + SWAP_WINDOW)) n[i] = null;
          }
          return n;
        }
        batch.forEach((pageIdx, j) => { n[pageIdx] = loaded[j]; });
        return n;
      });
      setTimeout(() => setFullPreloadTick(t => t + 1), FULL_PRELOAD_DELAY_MS);
    }).catch((err: any) => {
      if (pdfDocRef.current === docRef) console.error('Full preload batch error', err);
    });
  }, [pdfDoc, pages, currentPage, fullPreloadTick, useSwapMode]);

  // ── Background Batch Loader (fallback when full preload hasn't filled yet) ──
  // Loads remaining (non-viewport) pages in staggered batches for thumbnails/grid.
  // When in grid view, prioritises tiles the user is actually looking at.
  const batchLoadingRef = useRef(false);
  const BATCH_SIZE = 20;
  const GRID_BATCH_SIZE = 40;
  useEffect(() => {
    if (!pdfDoc || pages.length === 0) return;
    if (viewportLoadingRef.current || batchLoadingRef.current) return;

    const nullIndices = pages.map((p, i) => (p == null ? i : -1)).filter(i => i >= 0);
    if (nullIndices.length === 0) return;

    const viewportStart = Math.max(0, currentPage - VIEWPORT_RADIUS);
    const viewportEnd = Math.min(pages.length - 1, currentPage + VIEWPORT_RADIUS);
    const nonViewportMissing = nullIndices.filter(i => i < viewportStart || i > viewportEnd);
    if (nonViewportMissing.length === 0) return;

    batchLoadingRef.current = true;

    let sorted: number[];
    const batchSize = isGridView ? GRID_BATCH_SIZE : BATCH_SIZE;
    const staggerDelay = isGridView ? 100 : 500;

    if (isGridView) {
      const visibleTiles = gridVisibleTilesRef.current;
      const center = gridScrollCenterRef.current;
      const visibleMissing = nonViewportMissing.filter(i => visibleTiles.has(i));
      const otherMissing = nonViewportMissing.filter(i => !visibleTiles.has(i));
      visibleMissing.sort((a, b) => Math.abs(a - center) - Math.abs(b - center));
      otherMissing.sort((a, b) => Math.abs(a - center) - Math.abs(b - center));
      sorted = [...visibleMissing, ...otherMissing];
    } else {
      sorted = [...nonViewportMissing].sort((a, b) => Math.abs(a - currentPage) - Math.abs(b - currentPage));
    }

    const batch = sorted.slice(0, batchSize);
    let cancelled = false;

    Promise.all(batch.map(i => pdfDoc.getPage(i + 1))).then((loaded) => {
      if (!cancelled) {
        setPages(prev => { const n = [...prev]; batch.forEach((idx, j) => { n[idx] = loaded[j]; }); return n; });
      }
    }).catch((err: any) => console.error('Background page load error', err)).finally(() => {
      setTimeout(() => { batchLoadingRef.current = false; }, staggerDelay);
    });

    return () => { cancelled = true; batchLoadingRef.current = false; };
  }, [pdfDoc, pages, currentPage, isGridView]);

  const toggleFullScreen = () => {
    if (!document.fullscreenElement) {
      if (readerMode) {
        setPreFullScreenScale(scale);
      }
      containerRef.current?.requestFullscreen();
      setFullScreen(true);
    } else {
      document.exitFullscreen();
      setFullScreen(false);
    }
  };

  const handleSearch = async () => {
    if (!searchQuery || !pdfDoc) return;
    setIsSearching(true);
    setSearchResults([]);
    setCurrentResultIndex(0);

    const allMatches: {
      pageIndex: number,
      rect: { x: number, y: number, width: number, height: number }
    }[] = [];

    // Load any missing pages in batches so search can run over full document
    let pagesToSearch = [...pages];
    const missing = pagesToSearch.map((p, i) => (p == null ? i : -1)).filter(i => i >= 0);
    const BATCH = 20;
    for (let s = 0; s < missing.length; s += BATCH) {
      const batch = missing.slice(s, s + BATCH);
      const loaded = await Promise.all(batch.map(i => pdfDoc.getPage(i + 1)));
      batch.forEach((idx, j) => { pagesToSearch[idx] = loaded[j]; });
      setPages(prev => { const n = [...prev]; batch.forEach((idx, j) => { n[idx] = loaded[j]; }); return n; });
    }

    let regex: RegExp;
    try {
      if (useRegex) {
        regex = new RegExp(searchQuery, matchCase ? 'g' : 'gi');
      } else {
        const queryEscaped = searchQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        let pattern = queryEscaped;
        if (wholeWord) {
          pattern = `\\b${pattern}\\b`;
        }
        regex = new RegExp(pattern, matchCase ? 'g' : 'gi');
      }
    } catch (e) {
      console.error("Invalid search pattern", e);
      setIsSearching(false);
      return;
    }

    for (let i = 0; i < pagesToSearch.length; i++) {
      const pg = pagesToSearch[i];
      if (!pg) continue;
      const textContent = await pg.getTextContent();

      textContent.items.forEach((item: any) => {
        const str = item.str || '';

        regex.lastIndex = 0;
        let match;

        while ((match = regex.exec(str)) !== null) {
          const matchText = match[0];
          const startIndex = match.index;

          const textLen = str.length || 1;
          const charWidth = item.width / textLen;
          const matchWidth = matchText.length * charWidth;
          const matchOffset = startIndex * charWidth;

          allMatches.push({
            pageIndex: i,
            rect: {
              x: item.transform[4] + matchOffset,
              y: item.transform[5] - 1,
              width: matchWidth,
              height: (item.height || 12) + 2
            }
          });

          if (match.index === regex.lastIndex) {
            regex.lastIndex++;
          }
        }
      });
    }

    setSearchResults(allMatches);
    setIsSearching(false);

    if (allMatches.length > 0) {
      scrollToPage(allMatches[0].pageIndex);
    }
  };



  const nextMatch = () => {
    if (searchResults.length === 0) return;
    const nextIndex = (currentResultIndex + 1) % searchResults.length;
    setCurrentResultIndex(nextIndex);
    scrollToPage(searchResults[nextIndex].pageIndex);
  };

  const prevMatch = () => {
    if (searchResults.length === 0) return;
    const prevIndex = (currentResultIndex - 1 + searchResults.length) % searchResults.length;
    setCurrentResultIndex(prevIndex);
    scrollToPage(searchResults[prevIndex].pageIndex);
  };

  const initiateSigning = () => {
    // Always show signature pad to allow changing signatures
    setShowSignaturePad(true);
  };

  const resetSignature = () => {
    setSignatureData(null);
    setIsSigningMode(false);
    setPendingSignatures([]);
  };

  const handleSignatureCreated = (data: string) => {
    setSignatureData(data);
    setShowSignaturePad(false);
    setIsSigningMode(true);
  };

  const placeSignature = async (pageIndex: number, x: number, y: number) => {
    if (!file || !signatureData) return;

    const newSig: PendingSignature = {
      id: Math.random().toString(36).substr(2, 9),
      pageIndex,
      pdfX: x - 100,
      pdfY: y - 50,
      pdfWidth: 200,
      pdfHeight: 100,
      dataUrl: signatureData
    };

    setPendingSignatures(prev => [...prev, newSig]);
    setIsSigningMode(false);
  };

  const updatePendingSignature = (id: string, update: Partial<PendingSignature>) => {
    setPendingSignatures(prev => prev.map(sig => sig.id === id ? { ...sig, ...update } : sig));
  };

  const removePendingSignature = (id: string) => {
    setPendingSignatures(prev => prev.filter(sig => sig.id !== id));
  };

  const handleSaveDocument = async (isSaveAs: boolean = false) => {
    if (!file || !pdfDoc) return;
    setLoading(true);

    try {
      // 1. Get filled form field data from PDF.js
      const filledPdfBytes = await pdfDoc.saveDocument();

      // 2. Combine with custom annotations and signatures
      const finalPdfBytes = await applyFullModificationsToPdf(
        filledPdfBytes,
        textAnnotations
          .filter(ann => ann.text.trim().length > 0)
          .map(ann => ({
            text: ann.text,
            pageIndex: ann.pageIndex,
            x: ann.x,
            y: ann.y,
            fontSize: ann.fontSize,
            fontFamily: ann.fontFamily,
            color: ann.color,
            letterSpacing: ann.letterSpacing,
            lineHeight: ann.lineHeight,
            isBold: ann.isBold,
            isItalic: ann.isItalic,
            isUnderline: ann.isUnderline,
            rotation: ann.rotation,
            opacity: ann.opacity,
            width: ann.width,
            textAlign: ann.textAlign
          })),
        pendingSignatures.map(s => ({
          pngImageBase64: s.dataUrl,
          pageIndex: s.pageIndex,
          x: s.pdfX,
          y: s.pdfY,
          width: s.pdfWidth,
          height: s.pdfHeight
        }))
      );

      // Set producer metadata to CraniumIT - PDF Tools for saves from Viewer & Signer
      const tempFile = new File([new Uint8Array(finalPdfBytes)], 'temp.pdf', { type: 'application/pdf' });
      const bytesWithProducer = await setPdfMetadata(tempFile, { producer: 'CraniumIT - PDF Tools', creator: 'CraniumIT - PDF Tools' });

      const fileName = isSaveAs ? `edited_${file.name}` : file.name;
      const newBlob = new Blob([new Uint8Array(bytesWithProducer)], { type: 'application/pdf' });
      const newFileObj = new File([newBlob], fileName, { type: 'application/pdf' });

      // 3. Trigger Download
      const url = URL.createObjectURL(newBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      if (!isSaveAs) {
        // Clear local state if "Save" (since it's now part of the file)
        setPendingSignatures([]);
        setTextAnnotations([]);

        // Reload into viewer
        const newUploadedFile: UploadedFile = {
          ...file,
          file: newFileObj,
          size: (newFileObj.size / 1024 / 1024).toFixed(2) + ' MB'
        };
        await loadFile(newFileObj, newUploadedFile);
      }

    } catch (e) {
      console.error("Failed to save document:", e);
      alert(t("Failed to save document."));
    } finally {
      setLoading(false);
    }
  };

  const burnSignature = async () => {
    await handleSaveDocument(false);
  };

  const burnTextAnnotations = async () => {
    await handleSaveDocument(false);
  };

  const handlePreview = async () => {
    if (!file) return;
    setLoading(true);

    try {
      const formattedSignatures = pendingSignatures.map(s => ({
        pngImageBase64: s.dataUrl,
        pageIndex: s.pageIndex,
        x: s.pdfX,
        y: s.pdfY,
        width: s.pdfWidth,
        height: s.pdfHeight
      }));

      const formattedText = textAnnotations
        .filter(ann => ann.text.trim().length > 0)
        .map(ann => ({
          ...ann,
          rotation: ann.rotation,
          opacity: ann.opacity
        }));

      // Check if document is heavily restricted or encrypted
      // If encrypted and we can't easily modify it to show preview, just show the original
      // Or if copying is not allowed, we shouldn't really generate a new modified PDF
      const isEncrypted = metadata?.info?.IsEncrypted === 'True' || (file as any)._passwordUsedToLoad;

      if (isEncrypted) {
        // If encrypted, we likely can't use applyFullModificationsToPdf without failing on PDFDocument.load
        // unless we had the password. Since we don't easily have the password here to pass to pdf-lib,
        // We should just open the original file blob.
        const url = URL.createObjectURL(file.file);
        window.open(url, '_blank');
        return;
      }

      const newPdfBytes = await applyFullModificationsToPdf(
        file.file,
        formattedText,
        formattedSignatures
      );

      const blob = new Blob([new Uint8Array(newPdfBytes)], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank');
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (error) {
      console.error("Preview generation failed:", error);
      alert(t("Failed to generate preview."));
    } finally {
      setLoading(false);
    }
  };

  // Mobile Bottom Bar Drag Handler
  useEffect(() => {
    const handleMove = (clientX: number, clientY: number) => {
      if (isDraggingBottomBar) {
        setBottomBarPos({
          x: clientX - bottomBarDragStart.x,
          y: clientY - bottomBarDragStart.y
        });
      }
    };

    const handleUp = () => {
      setIsDraggingBottomBar(false);
    };

    const onMouseMove = (e: MouseEvent) => handleMove(e.clientX, e.clientY);
    const onTouchMove = (e: TouchEvent) => {
      if (isDraggingBottomBar) e.preventDefault();
      handleMove(e.touches[0].clientX, e.touches[0].clientY);
    };
    const onMouseUp = () => handleUp();
    const onTouchEnd = () => handleUp();

    if (isDraggingBottomBar) {
      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('touchmove', onTouchMove, { passive: false });
      window.addEventListener('mouseup', onMouseUp);
      window.addEventListener('touchend', onTouchEnd);
    }

    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, [isDraggingBottomBar, bottomBarDragStart]);

  const handlePrint = async () => {
    if (!file || !pdfDoc) return;
    setLoading(true);

    try {
      const isEncrypted = metadata?.info?.IsEncrypted === 'True' || (file as any)._passwordUsedToLoad;
      const hasAnnotations = textAnnotations.filter(ann => ann.text.trim().length > 0).length > 0;
      const hasSignatures = pendingSignatures.length > 0;

      console.log('Print Debug:', { isEncrypted, hasAnnotations, hasSignatures });

      let finalPdfBytes: Uint8Array;

      // If encrypted and no modifications, print the original file directly
      if (isEncrypted && !hasAnnotations && !hasSignatures) {
        console.log('Printing encrypted PDF directly without modifications');

        try {
          // Use getData() from the already-loaded pdfDoc instead of re-reading the file
          // This is more reliable and avoids issues with consumed File objects
          const pdfData = await pdfDoc.getData();
          console.log('PDF data obtained from pdfDoc, size:', pdfData.length);
          finalPdfBytes = pdfData;
          console.log('Ready to print, bytes length:', finalPdfBytes.length);
        } catch (err) {
          console.error('Error getting PDF data:', err);
          throw err;
        }
      } else {
        console.log('Processing PDF with modifications');
        // 1. Get filled form field data from PDF.js
        const filledPdfBytes = await pdfDoc.saveDocument();

        // 2. Combine with custom annotations and signatures
        finalPdfBytes = await applyFullModificationsToPdf(
          filledPdfBytes,
          textAnnotations
            .filter(ann => ann.text.trim().length > 0)
            .map(ann => ({
              text: ann.text,
              pageIndex: ann.pageIndex,
              x: ann.x,
              y: ann.y,
              fontSize: ann.fontSize,
              fontFamily: ann.fontFamily,
              color: ann.color,
              letterSpacing: ann.letterSpacing,
              lineHeight: ann.lineHeight
            })),
          pendingSignatures.map(s => ({
            pngImageBase64: s.dataUrl,
            pageIndex: s.pageIndex,
            x: s.pdfX,
            y: s.pdfY,
            width: s.pdfWidth,
            height: s.pdfHeight
          }))
        );
      }

      console.log('PDF bytes prepared, size:', finalPdfBytes.length);

      // Ensure we have a standard Uint8Array with ArrayBuffer (not SharedArrayBuffer)
      const newBlob = new Blob([new Uint8Array(finalPdfBytes)], { type: 'application/pdf' });
      const url = URL.createObjectURL(newBlob);

      console.log('Blob created, URL:', url);

      // Open in new window for printing - more reliable than iframe
      const printWindow = window.open(url, '_blank');

      if (!printWindow) {
        // Popup was blocked
        alert(t('Please allow popups to print. The PDF will open in a new tab where you can print it.'));
        // Fallback: try to open anyway
        window.location.href = url;
      } else {
        console.log('Print window opened');

        // Wait for the PDF to load, then trigger print
        printWindow.onload = () => {
          console.log('Print window loaded, triggering print dialog');
          setTimeout(() => {
            try {
              printWindow.print();
              console.log('Print dialog triggered');
            } catch (e) {
              console.error('Print error:', e);
            }
          }, 500); // Small delay to ensure PDF is fully rendered
        };

        // Cleanup URL after 5 minutes
        setTimeout(() => {
          URL.revokeObjectURL(url);
        }, 300000);
      }

    } catch (e) {
      console.error("Failed to prepare document for printing:", e);
      alert(t("Failed to print document."));
    } finally {
      setLoading(false);
    }
  };


  // Text Annotation Handlers
  const handleTextClick = (pageIndex: number, x: number, y: number) => {
    if (!isTextMode) return;

    const newText: TextAnnotation = {
      id: Math.random().toString(36).substr(2, 9),
      pageIndex,
      x, // Precise horizontal start
      y, // Precise baseline position
      text: '',
      ...textToolConfig
    };

    setTextAnnotations(prev => [...prev, newText]);
    setSelectedTextId(newText.id);
    setEditingTextId(newText.id);
    setIsTextMode(false);
  };


  const handlePageClick = (pageIndex: number, x: number, y: number) => {
    if (isTextMode) {
      handleTextClick(pageIndex, x, y);
    } else if (isSigningMode) {
      placeSignature(pageIndex, x, y);
    } else {
      setSelectedTextId(null);
      setEditingTextId(null);
    }
  };

  const updateTextAnnotation = (id: string, update: Partial<TextAnnotation>) => {
    setTextAnnotations(prev => prev.map(text =>
      text.id === id ? { ...text, ...update } : text
    ));
  };

  const removeTextAnnotation = (id: string) => {
    setTextAnnotations(prev => prev.filter(text => text.id !== id));
    if (selectedTextId === id) setSelectedTextId(null);
    if (editingTextId === id) setEditingTextId(null);
  };

  const duplicateTextAnnotation = (id: string) => {
    const original = textAnnotations.find(t => t.id === id);
    if (!original) return;

    const duplicate: TextAnnotation = {
      ...original,
      id: Math.random().toString(36).substr(2, 9),
      x: original.x + 10, // Offset slightly
      y: original.y - 10,
    };

    setTextAnnotations(prev => [...prev, duplicate]);
    setSelectedTextId(duplicate.id);
  };

  const moveTextLayer = (id: string, direction: 'front' | 'back') => {
    setTextAnnotations(prev => {
      const idx = prev.findIndex(t => t.id === id);
      if (idx === -1) return prev;
      const newArr = [...prev];
      const [item] = newArr.splice(idx, 1);
      if (direction === 'front') newArr.push(item);
      else newArr.unshift(item);
      return newArr;
    });
  };


  // Page rotation helpers
  const rotatePages = (pageIndices: number[], degrees: number) => {
    setPageRotations(prev => {
      const updated = { ...prev };
      pageIndices.forEach(idx => {
        const currentRotation = updated[idx] || 0;
        updated[idx] = (currentRotation + degrees) % 360;
      });
      return updated;
    });
  };

  const rotateAllPages = (degrees: number) => {
    setPageRotations(prev => {
      const updated = { ...prev };
      pages.forEach((_, idx) => {
        const currentRotation = updated[idx] || 0;
        updated[idx] = (currentRotation + degrees) % 360;
      });
      return updated;
    });
  };

  const rotateSelectedPages = (degrees: number) => {
    if (selectedPages.size === 0) return;
    rotatePages(Array.from(selectedPages), degrees);
  };

  const togglePageSelection = (pageIndex: number) => {
    setSelectedPages(prev => {
      const newSet = new Set(prev);
      if (newSet.has(pageIndex)) {
        newSet.delete(pageIndex);
      } else {
        newSet.add(pageIndex);
      }
      return newSet;
    });
  };

  const selectAllPages = () => {
    setSelectedPages(new Set(pages.map((_, idx) => idx)));
  };

  const clearPageSelection = () => {
    setSelectedPages(new Set());
  };


  // Synchronize displayedPage with currentPage for regular mode (non-presentation)
  useEffect(() => {
    if (!isPresentationMode) {
      setDisplayedPage(currentPage);
    }
  }, [currentPage, isPresentationMode]);

  if (!file) {
    return (
      <div className="flex-1 flex flex-col items-center justify-start p-6 sm:p-12 pt-20 overflow-y-auto bg-slate-50/30 dark:bg-transparent transition-colors">
        <div className="w-full max-w-4xl space-y-12">
          {!hideHeader ? (
            <ToolInitialHeader
              title={t('PDF Viewer & Signer Title')}
              subtitle={initialSigning
                ? t('Sign PDF documents with digital signatures or handwritten-style signs. Verify PDF authenticity easily.')
                : t('View, read, and edit PDF documents online with our free and secure PDF viewer. No installation required.')}
              icon={Eye}
              shareTitle={`${t('PDF Viewer & Signer Title')} | CraniumIT - PDF Tools`}
              afterHeader={onSelectTool ? (
                <div className="flex justify-center mb-6 -mt-8">
                  <button
                    onClick={() => onSelectTool(ToolType.VIEW_MOBILE)}
                    className="flex items-center gap-2 px-4 py-2 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-xl text-xs font-black uppercase tracking-widest border border-indigo-100 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-all shadow-sm"
                  >
                    <Layout size={16} />
                    {t("Switch to mobile version")}
                  </button>
                </div>
              ) : undefined}
            />
          ) : (
            <>
              {onSelectTool && (
                <div className="flex justify-center mb-6 -mt-8">
                  <button
                    onClick={() => onSelectTool(ToolType.VIEW_MOBILE)}
                    className="flex items-center gap-2 px-4 py-2 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-xl text-xs font-black uppercase tracking-widest border border-indigo-100 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-all shadow-sm"
                  >
                    <Layout size={16} />
                    {t("Switch to mobile version")}
                  </button>
                </div>
              )}
              <div className="flex justify-center -mt-6">
                <ShareButtons title={`${t('PDF Viewer & Signer Title')} | CraniumIT - PDF Tools`} />
              </div>
            </>
          )}

          <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] shadow-2xl shadow-indigo-100 dark:shadow-none border border-slate-100 dark:border-slate-700 p-8 sm:p-12 transition-all">
            <FileUploader
              onFilesSelected={handleFileSelected}
              title={initialSigning ? t('Upload PDF to Sign') : t('Upload PDF to View')}
              subtitle={t('Select the document you want to work with')}
              allowMultiple={false}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 font-sans">
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center mb-4"><Columns size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t('viewer.feature.sidebar.title')}</h4>
              <p className="text-xs text-slate-400">{t('viewer.feature.sidebar.desc')}</p>
            </div>
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-sky-50 text-sky-600 rounded-2xl flex items-center justify-center mb-4"><Search size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t('viewer.feature.search.title')}</h4>
              <p className="text-xs text-slate-400">{t('viewer.feature.search.desc')}</p>
            </div>
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mb-4"><Brush size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t('viewer.feature.sign.title')}</h4>
              <p className="text-xs text-slate-400">{t('viewer.feature.sign.desc')}</p>
            </div>
          </div>

          {/* New Informational Verbiage Section */}
          <div className="mt-12 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <div className="relative p-8 rounded-[2.5rem] bg-gradient-to-br from-indigo-50/50 to-sky-50/50 dark:from-indigo-900/10 dark:to-sky-900/10 border border-indigo-100 dark:border-indigo-800 overflow-hidden shadow-sm">
              <div className="absolute -right-8 -bottom-8 opacity-[0.03] dark:opacity-[0.05] pointer-events-none">
                <Eye size={200} />
              </div>

              <div className="relative z-10 space-y-8">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 bg-white dark:bg-slate-800 rounded-2xl flex items-center justify-center shadow-sm border border-slate-100 dark:border-slate-800">
                    <Eye size={28} className="text-indigo-600 dark:text-indigo-400" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">{t('viewer_info.title')}</h2>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest leading-none mt-1">{t('viewer_info.subtitle')}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                  <div className="space-y-5">
                    <div className="flex items-center gap-2">
                      <div className="w-10 h-10 bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 rounded-xl flex items-center justify-center shrink-0 shadow-sm">
                        <RefreshCw size={20} />
                      </div>
                      <h3 className="font-black text-xl text-slate-800 dark:text-white">{t('viewer_info.what_title')}</h3>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed font-bold">
                      {t('viewer_info.what_desc')}
                    </p>
                    <ul className="space-y-3">
                      {[1, 2, 3, 4].map((i) => (
                        <li key={i} className="flex items-start gap-3 group">
                          <div className="mt-1.5 w-2 h-2 rounded-full bg-indigo-500 group-hover:scale-125 transition-transform shrink-0 shadow-sm shadow-indigo-500/20" />
                          <span className="text-sm text-slate-600 dark:text-slate-400 font-bold group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                            {t(`viewer_info.what_item${i}`)}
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
                      <h3 className="font-black text-xl text-slate-800 dark:text-white">{t('viewer_info.why_title')}</h3>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed font-bold">
                      {t('viewer_info.why_desc')}
                    </p>
                    <ul className="space-y-3">
                      {[1, 2, 3, 4].map((i) => (
                        <li key={i} className="flex items-start gap-3 group">
                          <div className="mt-1.5 w-2 h-2 rounded-full bg-emerald-500 group-hover:scale-125 transition-transform shrink-0 shadow-sm shadow-emerald-500/20" />
                          <span className="text-sm text-slate-600 dark:text-slate-400 font-bold group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                            {t(`viewer_info.why_item${i}`)}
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
                      <h3 className="font-black text-xl text-slate-800 dark:text-white">{t('viewer_info.tech_title')}</h3>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">{t('viewer_info.tech_subtitle')}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {[1, 2, 3, 4].map((i) => (
                      <div key={i} className="p-4 rounded-2xl bg-white/50 dark:bg-slate-800/50 border border-indigo-50 dark:border-indigo-900/20 hover:border-indigo-200 transition-colors">
                        <h4 className="font-black text-sm text-indigo-600 dark:text-indigo-400 mb-1">{t(`viewer_info.tech_item${i}`)}</h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{t(`viewer_info.tech_item${i}_desc`)}</p>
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
      </div>
    );
  }

  const isDocumentProtected = metadata?.info?.IsEncrypted === 'True' || (file as any)._passwordUsedToLoad;

  return (
    <div ref={containerRef} onMouseMove={handleMouseMove} className={`flex flex-col flex-1 h-full h-0 min-h-0 bg-slate-100 dark:bg-slate-950 overflow-hidden font-sans ${isNightMode ? 'dark' : ''}`}>
      <FontLoader />
      {/* Dynamic Toolbar - Hidden in Full Screen */}
      {!fullScreen && showToolbar && (
        <>
          <div className="sticky top-0 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 z-50 shrink-0 shadow-sm">
            {/* Top Row: Filename - Hidden on mobile to save space */}
            <div className="hidden sm:block px-3 py-1.5 border-b border-slate-100 dark:border-slate-800/50 bg-slate-50/50 dark:bg-slate-900/30">
              <div className="flex items-center gap-2 max-w-full">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate" title={file.name}>
                    {file.name}
                  </span>
                  <span className="text-[10px] text-slate-400 font-medium shrink-0">{file.size}</span>
                </div>
                {onSelectTool && (
                  <button
                    onClick={() => onSelectTool(ToolType.VIEW_MOBILE)}
                    className="flex items-center gap-2 px-3 py-1 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-lg text-[10px] font-black uppercase tracking-widest border border-indigo-100 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-all shadow-sm shrink-0"
                  >
                    <Layout size={14} />
                    {t("Switch to mobile version")}
                  </button>
                )}
                <button
                  onClick={() => setShowShortcutsHelp(true)}
                  className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 rounded transition-colors shrink-0"
                  title={t('Keyboard Shortcuts')}
                >
                  <Keyboard size={16} />
                </button>
                <button
                  onClick={() => setShowMetadata(true)}
                  className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 rounded transition-colors shrink-0 relative group"
                  title={t('Document Properties')}
                >
                  <Settings size={16} className="group-hover:rotate-90 transition-transform duration-500" />
                  {stegoData && stegoData.findings.length > 0 && (
                    <div className="absolute top-0 right-0 p-0.5">
                      <Bell size={8} className="text-rose-500 fill-current animate-bounce" />
                    </div>
                  )}
                </button>
                <button
                  onClick={toggleFullScreen}
                  className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 rounded transition-colors shrink-0"
                  title={t('Fullscreen')}
                >
                  {fullScreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
                </button>
                <button
                  onClick={() => setShowToolbar(false)}
                  className="p-1 text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-900/30 rounded transition-colors shrink-0"
                  title={t('Hide Toolbar')}
                >
                  <EyeOff size={16} />
                </button>
                <button
                  onClick={() => setFile(null)}
                  className="p-1 text-rose-500 hover:text-rose-700 hover:bg-rose-100 dark:hover:bg-rose-900/30 rounded transition-colors shrink-0"
                  title={t('Switch / Close File')}
                >
                  <XCircle size={16} />
                </button>
              </div>
            </div>

            {/* Bottom Row: Controls */}
            <div className="flex items-center justify-start sm:justify-between px-1 sm:px-3 py-1.5 gap-1 sm:gap-4 overflow-x-auto sm:overflow-x-visible no-scrollbar">
              {/* 1. Sidebar & Basic Navigation */}
              <div className="flex items-center bg-transparent sm:bg-slate-100/50 dark:sm:bg-slate-800/50 rounded-xl p-0.5 sm:p-1 sm:border border-slate-200 dark:border-slate-700 gap-1 shadow-none sm:shadow-sm shrink-0">

                {/* Mobile Sidebar Toggle */}
                <button
                  onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                  className={`sm:hidden p-2 rounded-lg transition-all ${isSidebarOpen ? 'bg-white dark:bg-slate-700 text-indigo-600 shadow-sm' : 'text-slate-500 hover:bg-white dark:hover:bg-slate-700'}`}
                  title={t('Toggle Sidebar')}
                >
                  <Columns size={18} />
                </button>
                <div className="sm:hidden h-4 w-px bg-slate-300 dark:bg-slate-700 mx-1" />

                {/* Mobile Tools (Sign, Text, Search, Save) */}
                <button
                  onClick={() => {
                    if (!isDocumentProtected) {
                      initiateSigning();
                      setIsPanMode(false);
                      setIsTextMode(false);
                      setIsMeasureMode(false);
                    }
                  }}
                  disabled={isDocumentProtected}
                  className={`sm:hidden p-2 rounded-lg transition-all ${isSigningMode ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
                  title={t('Sign')}
                >
                  <PenTool size={18} />
                </button>
                <button
                  onClick={() => {
                    if (!isDocumentProtected) {
                      setIsTextMode(!isTextMode);
                      setIsPanMode(false);
                      setIsSigningMode(false);
                      setIsMeasureMode(false);
                    }
                  }}
                  disabled={isDocumentProtected}
                  className={`sm:hidden p-2 rounded-lg transition-all ${isTextMode ? 'bg-purple-600 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
                  title={t('Text')}
                >
                  <Type size={18} />
                </button>
                <button
                  onClick={() => setShowSearchBar(!showSearchBar)}
                  className={`sm:hidden p-2 rounded-lg transition-all ${showSearchBar ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
                  title={t('Search')}
                >
                  <Search size={18} />
                </button>
                <div className="sm:hidden h-4 w-px bg-slate-300 dark:bg-slate-700 mx-1" />

                <button
                  disabled={metadata?.permissions?.modifying === false || isDocumentProtected}
                  onClick={() => handleSaveDocument(false)}
                  className="sm:hidden p-2 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-all"
                  title={t('Save')}
                >
                  <Save size={18} />
                </button>
                <div className="sm:hidden h-4 w-px bg-slate-300 dark:bg-slate-700 mx-1" />

                {/* Mobile Page Indicator */}
                <div className="sm:hidden flex items-center gap-1 bg-slate-100 dark:bg-slate-800 rounded-md px-2 py-1">
                  <span className="text-[10px] font-black text-slate-700 dark:text-slate-300">{currentPage + 1}</span>
                  <span className="text-[8px] font-bold text-slate-400 uppercase">/ {pages.length}</span>
                  {showPageHitCounts && pageHitCounts[currentPage + 1] ? (
                    <span
                      className="text-[8px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums ml-0.5"
                      title={t('Lifetime page views')}
                    >
                      ({pageHitCounts[currentPage + 1]})
                    </span>
                  ) : null}
                </div>
                <div className="sm:hidden h-4 w-px bg-slate-300 dark:bg-slate-700 mx-1" />


                {/* Desktop Sidebar Toggle */}
                <button
                  onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                  className={`hidden sm:block p-2 rounded-lg transition-all ${isSidebarOpen ? 'bg-white dark:bg-slate-700 text-indigo-600 shadow-sm' : 'text-slate-500 hover:bg-white dark:hover:bg-slate-700'}`}
                  title={t('Toggle Sidebar')}
                >
                  <Columns size={18} />
                </button>
                <div className="hidden sm:block h-4 w-px bg-slate-300 dark:bg-slate-700 mx-1" />
                <button
                  onClick={() => setRotation(r => r - 90)}
                  className="p-2 text-slate-500 hover:bg-white dark:hover:bg-slate-700 hover:text-indigo-600 rounded-lg transition-all"
                  title={t('Rotate Anti-Clockwise')}
                >
                  <RotateCcw size={18} />
                </button>
                <button
                  onClick={() => setRotation(r => r + 90)}
                  className="p-2 text-slate-500 hover:bg-white dark:hover:bg-slate-700 hover:text-indigo-600 rounded-lg transition-all"
                  title={t('Rotate Clockwise')}
                >
                  <RotateCw size={18} />
                </button>
                <div className="sm:hidden h-4 w-px bg-slate-300 dark:bg-slate-700 mx-1" />
                {/* Mobile Zoom Dropdown */}
                <div className="sm:hidden relative group">
                  <select
                    value={scale}
                    onChange={(e) => { setIsManualZoom(true); setScale(parseFloat(e.target.value)); }}
                    className="appearance-none bg-transparent pl-2 pr-6 py-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 focus:outline-none"
                  >
                    {[0.5, 0.75, 1.0, 1.25, 1.5, 2.0, 3.0].map(p => (
                      <option key={p} value={p}>{Math.round(p * 100)}%</option>
                    ))}
                  </select>
                  <div className="absolute right-1 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                    <ChevronDown size={12} />
                  </div>
                </div>
                <div className="sm:hidden h-4 w-px bg-slate-300 dark:bg-slate-700 mx-1" />

                {/* Mobile Preview Button */}
                <button
                  onClick={handlePreview}
                  className="sm:hidden p-2 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-all"
                  title={t('Preview in Acrobat / Browser')}
                >
                  <ExternalLink size={18} />
                </button>
                <button
                  disabled={metadata?.permissions?.printing === 'Not Allowed'}
                  onClick={handlePrint}
                  className="sm:hidden p-2 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-all"
                  title={metadata?.permissions?.printing === 'Not Allowed' ? t('Printing is restricted by document permissions') : t('Print')}
                >
                  <Printer size={18} />
                </button>
              </div>

              {/* 2. Zoom & Fit Group */}
              <div className="flex items-center bg-transparent sm:bg-white dark:sm:bg-slate-900 rounded-xl p-0.5 sm:p-1 sm:border border-slate-200 dark:border-slate-800 gap-1 sm:gap-2 shadow-none sm:shadow-sm shrink-0 min-h-[36px] sm:min-h-[42px]">
                <div className="hidden sm:flex items-center gap-1 sm:gap-2 px-1 sm:px-2">
                  <button
                    onClick={() => { setIsManualZoom(true); setScale(s => Math.max(0.2, s - 0.1)); }}
                    className="p-1.5 text-slate-400 hover:text-indigo-600 transition-colors"
                  >
                    <ZoomOut size={16} />
                  </button>
                  <input
                    type="range"
                    min="0.2"
                    max="3"
                    step="0.01"
                    value={scale}
                    onChange={(e) => { setIsManualZoom(true); setScale(parseFloat(e.target.value)); }}
                    className="hidden sm:block w-20 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                  />
                  <button
                    onClick={() => { setIsManualZoom(true); setScale(s => Math.min(3, s + 0.1)); }}
                    className="p-1.5 text-slate-400 hover:text-indigo-600 transition-colors"
                  >
                    <ZoomIn size={16} />
                  </button>
                </div>

                <div className="hidden sm:flex items-center border-l border-slate-100 dark:border-slate-800 h-full relative group">
                  <select
                    value={scale}
                    onChange={(e) => { setIsManualZoom(true); setScale(parseFloat(e.target.value)); }}
                    className="appearance-none bg-transparent pl-3 pr-8 py-1.5 text-[11px] font-black text-indigo-600 dark:text-indigo-400 focus:outline-none cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                  >
                    {![0.1, 0.25, 0.5, 0.75, 1.0, 1.25, 1.5, 2.0, 3.0, 4.0, 5.0].includes(scale) && (
                      <option value={scale}>{Math.round(scale * 100)}%</option>
                    )}
                    {[0.1, 0.25, 0.5, 0.75, 1.0, 1.25, 1.5, 2.0, 3.0, 4.0, 5.0].map(p => (
                      <option key={p} value={p}>{Math.round(p * 100)}%</option>
                    ))}
                  </select>
                  <div className="absolute right-2 pointer-events-none text-slate-400 group-hover:text-indigo-500 transition-colors">
                    <ChevronDown size={12} />
                  </div>
                </div>
                <div className="hidden sm:block h-4 w-px bg-slate-200 dark:bg-slate-700 mx-1" />
                <button
                  onClick={() => setScale(1.0)}
                  className="p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-all hidden sm:block"
                  title={t('Reset Zoom')}
                >
                  <RefreshCcw size={16} />
                </button>
                <div className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-1" />
                <button
                  onClick={() => {
                    if (scrollContainerRef.current && pageDimensions.width > 0) {
                      const isRotated = (rotation / 90) % 2 !== 0;
                      const containerWidth = scrollContainerRef.current.clientWidth;
                      const containerHeight = scrollContainerRef.current.clientHeight;

                      if (readerMode) {
                        setReaderFitMode('width');
                        setScale(1.0);
                        setToolbarChangeCounter((c) => c + 1);
                      } else {
                        const effectiveWidth = isRotated ? pageDimensions.height : pageDimensions.width;
                        const gap = 80; // 5rem grid gap
                        // Account for content padding (2rem * 2 = 64px) + scrollbar (~17px) + margins
                        const scrollbarWidth = 17;
                        const contentPadding = 64; // 2rem * 2 sides
                        const availableWidth = containerWidth - scrollbarWidth - contentPadding - (gap * (columns - 1));
                        setScale(Math.min(3, Math.max(0.2, (availableWidth / columns) / effectiveWidth)));
                      }
                    }
                  }}
                  className="p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-all"
                  title={t('Fit to Width')}
                >
                  <StretchHorizontal size={16} />
                </button>
                <button
                  onClick={() => {
                    if (scrollContainerRef.current && pageDimensions.width > 0 && pageDimensions.height > 0) {
                      const isRotated = (rotation / 90) % 2 !== 0;
                      const containerWidth = scrollContainerRef.current.clientWidth;
                      const containerHeight = scrollContainerRef.current.clientHeight;

                      if (readerMode) {
                        setReaderFitMode('page');
                        setScale(1.0);
                        setToolbarChangeCounter((c) => c + 1);
                      } else {
                        const effectiveWidth = isRotated ? pageDimensions.height : pageDimensions.width;
                        const effectiveHeight = isRotated ? pageDimensions.width : pageDimensions.height;
                        const gap = 80; // 5rem grid gap
                        const scrollbarWidth = 17;
                        const contentPadding = 64; // 2rem * 2 sides
                        const h = containerHeight - 80;
                        const w = containerWidth - scrollbarWidth - contentPadding - (gap * (columns - 1));
                        const targetScale = Math.min(h / effectiveHeight, (w / columns) / effectiveWidth) * 0.95;
                        setScale(Math.min(3, Math.max(0.2, targetScale)));
                      }
                    }
                  }}
                  className="p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-all"
                  title={t('Fit to Page')}
                >
                  <Scan size={16} />
                </button>
              </div>

              {/* 3. Pagination (Centered) - Hidden on Mobile */}
              <div className="hidden sm:flex items-center gap-1 bg-slate-100/50 dark:bg-slate-800/50 rounded-xl p-1 border border-slate-200 dark:border-slate-700 shrink-0 flex-wrap">
                <button
                  disabled={currentPage <= 0}
                  onClick={() => {
                    const prev = Math.max(0, currentPage - columns);
                    setCurrentPage(prev);
                    setPageInput((prev + 1).toString());
                    scrollToPage(prev);
                  }}
                  className="p-1.5 hover:bg-white dark:hover:bg-slate-700 rounded-lg disabled:opacity-30 transition-all text-slate-500 hover:text-indigo-600"
                >
                  <ChevronLeft size={18} />
                </button>
                <div className="flex items-center gap-1.5 px-3 py-1 bg-white dark:bg-slate-900 rounded-lg shadow-sm border border-slate-200 dark:border-slate-700">
                  <input
                    type="text"
                    value={pageInput}
                    onChange={(e) => setPageInput(e.target.value)}
                    onKeyDown={async (e) => {
                      if (e.key === 'Enter') {
                        const target = parseInt(pageInput) - 1;
                        if (target >= 0 && target < pages.length) {
                          if (pdfDoc && pages[target] == null) {
                            try {
                              const loaded = await pdfDoc.getPage(target + 1);
                              setPages(prev => {
                                const n = [...prev];
                                n[target] = loaded;
                                return n;
                              });
                            } catch (err) {
                              console.error('Error pre-loading page for jump:', err);
                            }
                          }
                          setCurrentPage(target);
                          setPageInput((target + 1).toString());
                          requestAnimationFrame(() => {
                            setTimeout(() => scrollToPage(target), 50);
                          });
                        } else {
                          setPageInput((currentPage + 1).toString());
                        }
                        (e.target as HTMLInputElement).blur();
                      }
                    }}
                    onBlur={() => {
                      // Only reset if the input value doesn't match a valid page
                      // (prevents stale closure from overwriting a successful jump)
                      const val = parseInt(pageInput);
                      if (isNaN(val) || val < 1 || val > pages.length) {
                        setPageInput((currentPage + 1).toString());
                      }
                    }}
                    className="w-8 bg-transparent text-center text-xs font-black text-indigo-600 dark:text-indigo-400 focus:outline-none"
                  />
                  <span className="text-[10px] text-slate-400 font-bold">/ {pages.length}</span>
                  {showPageHitCounts && pageHitCounts[currentPage + 1] ? (
                    <span
                      className="text-[9px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums ml-1 shrink-0"
                      title={t('Lifetime page views')}
                    >
                      {pageHitCounts[currentPage + 1]}
                    </span>
                  ) : null}
                </div>
                <button
                  disabled={currentPage >= pages.length - 1}
                  onClick={() => {
                    const next = Math.min(pages.length - 1, currentPage + columns);
                    setCurrentPage(next);
                    setPageInput((next + 1).toString());
                    scrollToPage(next);
                  }}
                  className="p-1.5 hover:bg-white dark:hover:bg-slate-700 rounded-lg disabled:opacity-30 transition-all text-slate-500 hover:text-indigo-600"
                >
                  <ChevronRight size={18} />
                </button>
              </div>

              {/* 4. Unified View Modes Group */}
              <div className="flex items-center bg-transparent sm:bg-white dark:sm:bg-slate-900 rounded-xl p-0.5 sm:p-1 sm:border border-slate-200 dark:border-slate-800 gap-0.5 shadow-none sm:shadow-sm shrink-0">
                <button
                  onClick={() => {
                    setIsPresentationMode(true);
                    setPresentationScale(1.0);
                    setIsGridView(false);
                    setReaderMode(false);
                    setIsSplitView(false);
                    setTimeout(() => scrollToPage(currentPage), 50);
                  }}
                  className={`p-2 rounded-lg transition-all hidden sm:block ${isPresentationMode ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-indigo-600'}`}
                  title={`${t('Presentation Mode')}: ${t('Presentation Mode Desc')}`}
                >
                  <Presentation size={18} />
                </button>
                <button
                  onClick={() => {
                    const nextValue = !isSplitView;
                    setIsSplitView(nextValue);
                    if (nextValue) {
                      setIsGridView(false);
                      setReaderMode(false);
                      setIsPresentationMode(false);
                    }
                    setTimeout(() => scrollToPage(currentPage), 50);
                  }}
                  className={`p-2 rounded-lg transition-all hidden sm:block ${isSplitView ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
                  title={`${t('Split View')}: ${t('Split View Desc')}`}
                >
                  <Split size={18} />
                </button>

                <div className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-1 hidden sm:block" />

                <button
                  onClick={() => {
                    const nextValue = !isGridView;
                    if (nextValue) {
                      setIsGridView(true);
                      setReaderMode(false);
                      setIsPresentationMode(false);
                      setIsSplitView(false);
                    } else {
                      const leaveGrid = () => {
                        setIsGridView(false);
                        setTimeout(() => scrollToPage(currentPage), 50);
                      };
                      if (pdfDoc && pages[currentPage] == null) {
                        pdfDoc.getPage(currentPage + 1).then((loaded) => {
                          setPages(prev => { const n = [...prev]; n[currentPage] = loaded; return n; });
                          setTimeout(leaveGrid, 120);
                        }).catch((err) => { console.error('Error pre-loading page when leaving grid:', err); leaveGrid(); });
                      } else {
                        leaveGrid();
                      }
                    }
                  }}
                  className={`p-2 rounded-lg transition-all hidden sm:block ${isGridView ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
                  title={t('Thumbnail Grid View')}
                >
                  <LayoutGrid size={18} />
                </button>
                <button
                  onClick={() => {
                    const nextValue = !readerMode;
                    if (nextValue && isGridView && pdfDoc && pages[currentPage] == null) {
                      pdfDoc.getPage(currentPage + 1).then((loaded) => {
                        setPages(prev => { const n = [...prev]; n[currentPage] = loaded; return n; });
                        setTimeout(() => {
                          setIsGridView(false);
                          setIsPresentationMode(false);
                          setIsSplitView(false);
                          setReaderMode(true);
                        }, 120);
                      }).catch((err) => {
                        console.error('Error pre-loading page for reader mode:', err);
                        setIsGridView(false);
                        setIsPresentationMode(false);
                        setIsSplitView(false);
                        setTimeout(() => setReaderMode(true), 50);
                      });
                    } else if (nextValue) {
                      setIsGridView(false);
                      setIsPresentationMode(false);
                      setIsSplitView(false);
                      setTimeout(() => setReaderMode(true), 50);
                    } else {
                      setReaderMode(false);
                      setTimeout(() => scrollToPage(currentPage), 150);
                    }
                  }}
                  className={`p-2 rounded-lg transition-all hidden sm:block ${readerMode ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
                  title={t('Reader Mode (Book View)')}
                >
                  <BookOpen size={18} />
                </button>

                <div className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-1 hidden sm:block" />

                <button
                  onClick={() => onSelectTool && onSelectTool(ToolType.VIEW_MOBILE)}
                  className="p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-all hidden sm:block"
                  title={t('Switch to Mobile Mode')}
                >
                  <Smartphone size={18} />
                </button>

                <div className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-1 hidden sm:block" />

                <button
                  onClick={() => setIsNightMode(!isNightMode)}
                  className={`p-2 rounded-lg transition-all hidden sm:block ${isNightMode ? 'bg-amber-500 text-white shadow-md' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
                  title={t('Night Mode')}
                >
                  <Moon size={18} />
                </button>


                <button
                  onClick={() => setIsGrayscale(!isGrayscale)}
                  className={`p-2 rounded-lg transition-all hidden sm:block ${isGrayscale ? 'bg-slate-500 text-white shadow-md' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
                  title={t('Black & White')}
                >
                  <Droplet size={18} className={isGrayscale ? 'fill-current' : ''} />
                </button>
                <button
                  onClick={() => setIsInverted(!isInverted)}
                  className={`p-2 rounded-lg transition-all hidden sm:block ${isInverted ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
                  title={`${t('Inverted View')}: ${t('Inverted View Desc')}`}
                >
                  <Contrast size={18} />
                </button>

                <div className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-1 hidden sm:block" />

                <div className="flex bg-slate-50 dark:bg-slate-800 rounded-lg p-0.5 hidden sm:flex">
                  <button
                    onClick={() => {
                      const applySingle = () => {
                        setColumns(1);
                        setIsGridView(false);
                        setReaderMode(false);
                        setIsPresentationMode(false);
                        setIsSplitView(false);
                        setTimeout(() => scrollToPage(currentPage), 150);
                      };
                      if (isGridView && pdfDoc && pages[currentPage] == null) {
                        pdfDoc.getPage(currentPage + 1).then((loaded) => {
                          setPages(prev => { const n = [...prev]; n[currentPage] = loaded; return n; });
                          setTimeout(applySingle, 120);
                        }).catch((err) => { console.error('Error pre-loading page for single view:', err); applySingle(); });
                      } else {
                        applySingle();
                      }
                    }}
                    className={`p-1.5 rounded-md transition-all ${(columns === 1 && !isGridView && !readerMode && !isPresentationMode && !isSplitView) ? 'bg-white dark:bg-slate-700 text-indigo-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
                    title={t('Single Page')}
                  >
                    <FileText size={16} />
                  </button>
                  <button
                    onClick={() => {
                      const applyTwo = () => {
                        setColumns(2);
                        setIsGridView(false);
                        setReaderMode(false);
                        setIsPresentationMode(false);
                        setIsSplitView(false);
                        setTimeout(() => scrollToPage(currentPage), 150);
                      };
                      if (isGridView && pdfDoc && pages[currentPage] == null) {
                        pdfDoc.getPage(currentPage + 1).then((loaded) => {
                          setPages(prev => { const n = [...prev]; n[currentPage] = loaded; return n; });
                          setTimeout(applyTwo, 120);
                        }).catch((err) => { console.error('Error pre-loading page for two-page view:', err); applyTwo(); });
                      } else {
                        applyTwo();
                      }
                    }}
                    className={`p-1.5 rounded-md transition-all ${(columns === 2 && !isGridView && !readerMode && !isPresentationMode && !isSplitView) ? 'bg-white dark:bg-slate-700 text-indigo-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
                    title={t('Two Pages Side-by-Side')}
                  >
                    <Columns size={16} />
                  </button>
                </div>
              </div>

              {/* 5. Tools & Search - Hidden on Mobile */}
              <div className="hidden sm:flex items-center bg-transparent sm:bg-slate-100/50 dark:sm:bg-slate-800/50 rounded-xl p-0.5 sm:p-1 sm:border border-slate-200 dark:border-slate-700 gap-1 shadow-none sm:shadow-sm shrink-0">
                <button
                  onClick={() => setShowSearchBar(!showSearchBar)}
                  className={`p-2 rounded-lg transition-all ${showSearchBar ? 'bg-white dark:bg-slate-700 text-sky-600 shadow-sm' : 'text-slate-500 hover:bg-white dark:hover:bg-slate-700'}`}
                  title={t('Search')}
                >
                  <Search size={18} />
                </button>
                <button
                  onClick={() => {
                    if (!isDocumentProtected) {
                      initiateSigning();
                      setIsPanMode(false);
                      setIsTextMode(false);
                      setIsMeasureMode(false);
                    }
                  }}
                  disabled={isDocumentProtected}
                  title={isDocumentProtected ? t('Signing is disabled for protected documents') : t('Sign')}
                  className={`p-2 rounded-lg transition-all ${isSigningMode ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-700'} ${isDocumentProtected ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <PenTool size={18} />
                </button>
                <button
                  onClick={() => {
                    if (!isDocumentProtected) {
                      setIsTextMode(!isTextMode);
                      setIsPanMode(false);
                      setIsSigningMode(false);
                      setIsMeasureMode(false);
                    }
                  }}
                  disabled={isDocumentProtected}
                  title={isDocumentProtected ? t('Text annotation is disabled for protected documents') : t('Text')}
                  className={`p-2 rounded-lg transition-all ${isTextMode ? 'bg-purple-600 text-white shadow-lg' : 'text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-700'} ${isDocumentProtected ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <Type size={18} />
                </button>
                <button
                  onClick={() => {
                    setIsMeasureMode(!isMeasureMode);
                    setIsPanMode(false);
                    setIsSigningMode(false);
                    setIsTextMode(false);
                  }}
                  title={t('Measurement Tools')}
                  className={`p-2 rounded-lg transition-all ${isMeasureMode ? 'bg-emerald-600 text-white shadow-lg' : 'text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-700'}`}
                >
                  <Ruler size={18} />
                </button>
                <button
                  onClick={() => {
                    setIsPanMode(!isPanMode);
                    setIsMeasureMode(false);
                    setIsSigningMode(false);
                    setIsTextMode(false);
                  }}
                  title={t('Pan Tool')}
                  className={`p-2 rounded-lg transition-all ${isPanMode ? 'bg-amber-600 text-white shadow-lg' : 'text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-700'}`}
                >
                  <Hand size={18} />
                </button>
              </div>

              {/* 6. Document Actions & Properties - Hidden on Mobile */}
              <div className="hidden sm:flex items-center gap-1 shrink-0">
                <button
                  disabled={metadata?.permissions?.modifying === false || isDocumentProtected}
                  onClick={() => handleSaveDocument(false)}
                  className={`p-2.5 rounded-xl shadow-lg transition-all ${metadata?.permissions?.modifying === false || isDocumentProtected ? 'bg-slate-300 text-slate-500 cursor-not-allowed' : 'bg-indigo-600 text-white shadow-indigo-500/20 hover:bg-indigo-700 hover:-translate-y-0.5'}`}
                  title={metadata?.permissions?.modifying === false || isDocumentProtected ? t('Saving is restricted by document permissions') : t('Save and View')}
                >
                  <Save size={18} />
                </button>
                <button
                  onClick={handlePreview}
                  className="p-2.5 bg-sky-500 text-white rounded-xl shadow-lg shadow-sky-500/20 hover:bg-sky-600 hover:-translate-y-0.5 transition-all"
                  title={t('Preview in Browser')}
                >
                  <ExternalLink size={20} />
                </button>
                <button
                  disabled={metadata?.permissions?.printing === 'Not Allowed'}
                  onClick={handlePrint}
                  className={`p-2.5 rounded-xl shadow-lg transition-all ${metadata?.permissions?.printing === 'Not Allowed' ? 'bg-slate-300 text-slate-500 cursor-not-allowed' : 'bg-slate-600 text-white shadow-slate-500/20 hover:bg-slate-700 hover:-translate-y-0.5'}`}
                  title={metadata?.permissions?.printing === 'Not Allowed' ? t('Printing is restricted by document permissions') : t('Print')}
                >
                  <Printer size={18} />
                </button>

              </div>
            </div>

            {selectedTextId && (
              <TextControlsDialog
                selectedTextId={selectedTextId}
                textToolConfig={textToolConfig}
                setTextToolConfig={setTextToolConfig}
                updateTextAnnotation={updateTextAnnotation}
                duplicateTextAnnotation={duplicateTextAnnotation}
                moveTextLayer={moveTextLayer}
                removeTextAnnotation={removeTextAnnotation}
                setIsTextMode={setIsTextMode}
                setSelectedTextId={setSelectedTextId}
                t={t}
                NORMAL_FONTS={NORMAL_FONTS}
                CURSIVE_FONTS={CURSIVE_FONTS}
              />
            )}

            <MeasureControlsDialog
              isMeasureMode={isMeasureMode}
              setIsMeasureMode={setIsMeasureMode}
              measureType={measureType}
              setMeasureType={setMeasureType}
              measureUnit={measureUnit}
              setMeasureUnit={setMeasureUnit}
              measurements={measurements}
              setMeasurements={setMeasurements}
              t={t}
            />



          </div>
        </>
      )}

      {/* PDF Expiration Notice */}
      {file && pdfExpirationDate && (
        <div className={`shrink-0 px-4 py-2 flex items-center justify-center gap-2 text-sm font-bold border-b ${pdfExpirationDate.getTime() < Date.now() ? 'bg-rose-100 dark:bg-rose-900/30 text-rose-800 dark:text-rose-200 border-rose-200 dark:border-rose-800' : 'bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-800'}`}>
          <Timer size={18} />
          {pdfExpirationDate.getTime() < Date.now()
            ? t('This document has expired.')
            : t('This document expires on {{date}}', { date: pdfExpirationDate.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) })}
        </div>
      )}

      {/* Floating Toolbar Toggle Button - Shows when toolbar is hidden */}
      {!fullScreen && !showToolbar && (
        <button
          onClick={() => setShowToolbar(true)}
          className="fixed top-4 right-4 z-[60] p-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-full shadow-2xl shadow-indigo-500/30 transition-all hover:scale-110 active:scale-95 animate-in fade-in slide-in-from-top-2"
          title={t('Show Toolbar')}
        >
          <Menu size={20} />
        </button>
      )}

      {/* Steganography Attention Alert */}
      {
        showStegoAlert && stegoData && stegoData.findings.length > 0 && !fullScreen && (
          <div className="absolute top-24 left-1/2 -translate-x-1/2 z-[100] animate-in slide-in-from-top-4 duration-500 max-w-lg w-full px-4">
            <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-rose-100 dark:border-rose-900/30 rounded-2xl shadow-[0_20px_50px_rgba(225,29,72,0.15)] p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-rose-50 dark:bg-rose-900/20 rounded-xl flex items-center justify-center shrink-0">
                  <AlertTriangle className="text-rose-600 animate-pulse" size={24} />
                </div>
                <div>
                  <h4 className="text-sm font-black text-slate-800 dark:text-white leading-tight">
                    {t('Steganography Detected')}
                  </h4>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider mt-0.5">
                    {t('Potential hidden data or structural anomalies found')}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setPropertiesTab('stego');
                    setShowMetadata(true);
                    setShowStegoAlert(false);
                  }}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-black uppercase tracking-widest rounded-lg transition-all shadow-lg shadow-rose-600/20"
                >
                  {t('View Findings')}
                </button>
                <button
                  onClick={() => setShowStegoAlert(false)}
                  className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                  title={t('Dismiss')}
                >
                  <X size={16} />
                </button>
              </div>
            </div>
          </div>
        )
      }

      {/* Floating Search Bar */}
      {
        showSearchBar && (
          <div className="absolute top-16 right-4 z-[60] animate-in fade-in slide-in-from-top-2">
            <div className="bg-white dark:bg-slate-800 shadow-2xl rounded-2xl p-2 border border-slate-200 dark:border-slate-700 flex items-center gap-2">
              <input
                autoFocus
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                placeholder={t('Find text...')}
                className="px-4 py-2 bg-slate-100 dark:bg-slate-900 border-none focus:ring-0 rounded-xl text-sm w-48 sm:w-64 outline-none font-medium"
              />
              <div className="flex items-center gap-1 border-l border-slate-200 dark:border-slate-700 pl-2 pr-1">
                <button
                  onClick={() => setMatchCase(!matchCase)}
                  className={`p-1.5 rounded-lg text-[10px] font-black transition-all ${matchCase ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700'}`}
                  title={t('Match Case')}
                >
                  <CaseSensitive size={14} />
                </button>
                <button
                  onClick={() => setWholeWord(!wholeWord)}
                  className={`p-1.5 rounded-lg text-[10px] font-black transition-all ${wholeWord ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700'}`}
                  title={t('Whole Word')}
                >
                  <WholeWord size={14} />
                </button>
                <button
                  onClick={() => setUseRegex(!useRegex)}
                  className={`p-1.5 rounded-lg text-[10px] font-black transition-all ${useRegex ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700'}`}
                  title={t('Regex Search')}
                >
                  <Zap size={14} />
                </button>
              </div>
              {searchResults.length > 0 && (
                <div className="flex items-center gap-1 border-l border-slate-200 dark:border-slate-700 pl-2">
                  <span className="text-[10px] font-black text-slate-400 px-2 tabular-nums">
                    {currentResultIndex + 1} / {searchResults.length}
                  </span>
                  <button
                    onClick={prevMatch}
                    className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg text-slate-500 transition-colors group"
                    title={t('Find Previous')}
                  >
                    <ChevronUp size={16} className="group-hover:-translate-y-0.5 transition-transform" />
                  </button>
                  <button
                    onClick={nextMatch}
                    className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg text-slate-500 transition-colors group"
                    title={t('Find Next')}
                  >
                    <ChevronDown size={16} className="group-hover:translate-y-0.5 transition-transform" />
                  </button>
                </div>
              )}
              <button
                onClick={handleSearch}
                className="p-2 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-colors"
              >
                {isSearching ? <Loader2 size={18} className="animate-spin" /> : <Search size={18} />}
              </button>
              <button onClick={() => { setShowSearchBar(false); setSearchResults([]); }} className="p-2 text-slate-400 hover:text-rose-500"><X size={18} /></button>
            </div>
          </div>
        )
      }

      {/* Main Content Area */}
      <div className="flex-1 flex overflow-hidden relative min-h-0 h-0">
        {/* Sidebar */}
        {isSidebarOpen && (
          <div className="w-64 bg-slate-50 dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col shrink-0 animate-in slide-in-from-left duration-300">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex gap-2">
              <button
                onClick={() => setSidebarTab('thumbnails')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-black uppercase tracking-widest transition-all ${sidebarTab === 'thumbnails' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'}`}
              >
                {t('Pages')}
              </button>
              <button
                onClick={() => setSidebarTab('outline')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-black uppercase tracking-widest transition-all ${sidebarTab === 'outline' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'}`}
              >
                {t('Outline')}
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 min-h-0 custom-scrollbar">
              {sidebarTab === 'thumbnails' ? (
                <div className="space-y-4">
                  {pages.map((p, idx) => (
                    <Thumbnail
                      key={idx}
                      page={p}
                      pageIndex={idx}
                      isActive={currentPage === idx}
                      onClick={scrollToPage}
                      rotation={pageRotations[idx] || rotation}
                      lifetimeViews={pageHitCounts[idx + 1] ?? null}
                    />
                  ))}
                </div>
              ) : (
                <div className="space-y-1">
                  {outline.length > 0 ? (
                    outline.map((item, idx) => (
                      <button
                        key={idx}
                        className="w-full text-left px-3 py-2 text-sm text-slate-600 dark:text-slate-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 hover:text-indigo-600 rounded-lg transition-all font-medium truncate"
                        title={item.title}
                        onClick={async () => {
                          if (!pdfDoc || !item.dest) return;
                          try {
                            // Resolve the outline destination to a page index
                            let dest = item.dest;
                            // If dest is a string (named destination), resolve it
                            if (typeof dest === 'string') {
                              dest = await pdfDoc.getDestination(dest);
                            }
                            if (!dest || !Array.isArray(dest)) return;
                            // dest[0] is a page reference object, resolve it to a page index
                            const pageIndex = await pdfDoc.getPageIndex(dest[0]);
                            // Eagerly load the page if not loaded
                            if (pages[pageIndex] == null) {
                              try {
                                const start = Math.max(0, pageIndex - VIEWPORT_RADIUS);
                                const end = Math.min(pages.length - 1, pageIndex + VIEWPORT_RADIUS);
                                const missing: number[] = [];
                                for (let i = start; i <= end; i++) {
                                  if (pages[i] == null) missing.push(i);
                                }
                                missing.sort((a, b) => Math.abs(a - pageIndex) - Math.abs(b - pageIndex));
                                const loaded = await Promise.all(missing.map(i => pdfDoc.getPage(i + 1)));
                                setPages(prev => {
                                  const n = [...prev];
                                  missing.forEach((pIdx, j) => { n[pIdx] = loaded[j]; });
                                  return n;
                                });
                              } catch (loadErr) {
                                console.error('Error pre-loading outline page:', loadErr);
                              }
                            }
                            // If in grid view, exit it first
                            if (isGridView) setIsGridView(false);
                            setCurrentPage(pageIndex);
                            setPageInput((pageIndex + 1).toString());
                            setTimeout(() => scrollToPage(pageIndex), 100);
                          } catch (err) {
                            console.error('Error navigating to outline item:', err);
                          }
                        }}
                      >
                        {item.title}
                      </button>
                    ))
                  ) : (
                    <div className="py-20 text-center space-y-3">
                      <List size={40} className="mx-auto text-slate-200 dark:text-slate-800" />
                      <p className="text-xs text-slate-400 font-bold uppercase tracking-widest">{t('No Outline Found')}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* PDF Viewport */}
        <div className="flex-1 flex">
          {useFastEmbedViewer && file?.file && !initialSigning && !isSigningMode && !isTextMode && !isMeasureMode && !isGridView && !readerMode && !isSplitView && !isPresentationMode ? (
            <div className="flex-1 flex flex-col min-h-0">
              <div className="px-3 py-2 bg-white/70 dark:bg-slate-900/60 backdrop-blur border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  {t('Fast Viewer')}{' '}
                  <span className="text-slate-400 font-semibold">
                    ({t('Powered by tiling + viewport virtualization')})
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setUseFastEmbedViewer(false)}
                    className="px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-200 transition-colors"
                    title={t('Switch back to legacy viewer')}
                  >
                    {t('Use legacy viewer')}
                  </button>
                </div>
              </div>
              <div className="flex-1 min-h-0">
                <LocalEmbedPDF file={file.file} fileName={file.file.name} className="h-full w-full" />
              </div>
            </div>
          ) : (
          <div
            ref={scrollContainerRef}
            className={`flex-1 overflow-auto overflow-x-auto ${isPanningUI ? '' : 'scroll-smooth'} bg-slate-200/50 dark:bg-slate-950 p-0 sm:p-6 border-r border-slate-300 dark:border-slate-800 transition-all scrollbar-thin scrollbar-thumb-slate-400 scrollbar-track-transparent ${isSplitView ? 'w-1/2' : 'w-full border-r-0'}`}
            style={{
              cursor: isPanningUI ? 'grabbing' : (isPanMode ? 'grab' : (isCtrlPressed ? 'grab' : 'default')),
              WebkitOverflowScrolling: 'touch'
            }}
            onMouseDown={startPan}
          >
            {pdfDoc && totalPages > 0 && (
              <>
                {showMemoryBar ? (
                  <div className="fixed bottom-4 right-4 z-[100] flex items-center gap-2 py-2 px-3 rounded-xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border border-slate-200 dark:border-slate-700 shadow-lg pointer-events-auto">
                    <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">{t('Memory')}</span>
                    <div className="w-16 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-indigo-500 dark:bg-indigo-600 transition-all duration-300"
                        style={{ width: `${totalPages ? Math.round((pagesInMemory / totalPages) * 100) : 0}%` }}
                      />
                    </div>
                    <span className="text-[10px] font-mono text-slate-600 dark:text-slate-300">{pagesInMemory}/{totalPages}</span>
                    {memoryUsedMB != null && (
                      <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500">~{memoryUsedMB} MB</span>
                    )}
                    {useSwapMode && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-200 font-medium max-w-[140px] truncate" title={t('Only nearby pages kept in memory (limit reached)')}>
                        {t('Swap')}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowMemoryBar(false)}
                      className="ml-0.5 p-0.5 rounded text-slate-400 hover:text-slate-600 hover:bg-slate-200 dark:hover:bg-slate-700 dark:hover:text-slate-300 transition-colors"
                      title={t('Hide memory bar')}
                      aria-label={t('Hide memory bar')}
                    >
                      <EyeOff size={12} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowMemoryBar(true)}
                    className="fixed bottom-4 right-4 z-[100] py-1.5 px-2.5 rounded-lg bg-slate-200/90 dark:bg-slate-700/90 hover:bg-slate-300 dark:hover:bg-slate-600 text-[10px] font-medium text-slate-600 dark:text-slate-300 shadow-md transition-colors pointer-events-auto border border-slate-200 dark:border-slate-600"
                    title={t('Show memory bar')}
                  >
                    {t('Memory')}
                  </button>
                )}
              </>
            )}
            {isGridView ? (
              <div className="flex-1 flex flex-col min-h-0 bg-slate-50 dark:bg-slate-900">
                {/* Tile Mode (Grid View) Zoom Controls */}
                <div className="sticky top-0 z-20 px-6 py-4 bg-white/50 dark:bg-slate-900/50 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 flex items-center justify-between pointer-events-auto flex-wrap gap-4">
                  <div className="flex flex-col">
                    <h3 className="text-sm font-black text-slate-800 dark:text-white uppercase tracking-tighter italic">{t('Thumbnail Organizer')}</h3>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">
                      {selectedPages.size > 0 ? `${selectedPages.size} ${t('pages selected')}` : t('Manage and preview all pages')}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 flex-wrap">
                    {/* Rotation Controls */}
                    <div className="flex items-center gap-2 bg-white dark:bg-slate-800 p-1.5 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700">
                      <button
                        onClick={() => selectedPages.size > 0 ? rotateSelectedPages(-90) : rotateAllPages(-90)}
                        className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition-all text-slate-500 hover:text-indigo-600"
                        title={selectedPages.size > 0 ? t('Rotate Selected Left') : t('Rotate All Left')}
                      >
                        <RotateCcw size={16} />
                      </button>
                      <button
                        onClick={() => selectedPages.size > 0 ? rotateSelectedPages(90) : rotateAllPages(90)}
                        className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition-all text-slate-500 hover:text-indigo-600"
                        title={selectedPages.size > 0 ? t('Rotate Selected Right') : t('Rotate All Right')}
                      >
                        <RotateCw size={16} />
                      </button>

                      {selectedPages.size > 0 && (
                        <>
                          <div className="h-4 w-px bg-slate-200 dark:bg-slate-700" />
                          <button
                            onClick={clearPageSelection}
                            className="px-3 py-1.5 bg-rose-50 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400 rounded-xl text-[10px] font-black uppercase tracking-tighter hover:bg-rose-600 hover:text-white transition-all"
                          >
                            {t('Clear')}
                          </button>
                        </>
                      )}

                      <div className="h-4 w-px bg-slate-200 dark:bg-slate-700" />
                      <button
                        onClick={selectedPages.size === pages.length ? clearPageSelection : selectAllPages}
                        className="px-3 py-1.5 bg-sky-50 dark:bg-sky-900/30 text-sky-600 dark:text-sky-400 rounded-xl text-[10px] font-black uppercase tracking-tighter hover:bg-sky-600 hover:text-white transition-all"
                      >
                        {selectedPages.size === pages.length ? t('Deselect All') : t('Select All')}
                      </button>
                    </div>
                    {/* Size Controls */}
                    <div className="flex items-center gap-3 bg-white dark:bg-slate-800 p-1.5 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700">
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => setGridThumbnailSize(prev => Math.max(100, prev - 20))}
                          className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition-all text-slate-500"
                        >
                          <MinusIcon size={16} />
                        </button>
                        <div className="px-3 min-w-[4rem] text-center">
                          <span className="text-xs font-black text-indigo-600 dark:text-indigo-400">{gridThumbnailSize}px</span>
                        </div>
                        <button
                          onClick={() => setGridThumbnailSize(prev => Math.min(400, prev + 20))}
                          className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition-all text-slate-500"
                        >
                          <Plus size={16} />
                        </button>
                      </div>
                      <div className="h-4 w-px bg-slate-200 dark:bg-slate-700" />
                      <button
                        onClick={() => setGridThumbnailSize(200)}
                        className="px-3 py-1.5 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-xl text-[10px] font-black uppercase tracking-tighter hover:bg-indigo-600 hover:text-white transition-all"
                      >
                        {t('Reset')}
                      </button>
                    </div>
                  </div>
                </div>

                <div
                  className="flex-1 overflow-y-auto p-4 sm:p-10 custom-scrollbar pb-32"
                  ref={(el: HTMLDivElement | null) => {
                    // ── IntersectionObserver for grid tiles ──
                    // Observes which tiles scroll into view so the batch loader
                    // can prioritise them. The observer is recreated whenever
                    // the scroll container changes.
                    if (gridObserverRef.current) {
                      gridObserverRef.current.disconnect();
                      gridObserverRef.current = null;
                    }
                    if (!el) return;
                    const observer = new IntersectionObserver(
                      (entries) => {
                        entries.forEach((entry) => {
                          const pageIdx = Number(entry.target.getAttribute('data-grid-idx'));
                          if (isNaN(pageIdx)) return;
                          if (entry.isIntersecting) {
                            gridVisibleTilesRef.current.add(pageIdx);
                          } else {
                            gridVisibleTilesRef.current.delete(pageIdx);
                          }
                        });
                        // Compute the centre of what's visible
                        const visible = gridVisibleTilesRef.current;
                        if (visible.size > 0) {
                          const arr: number[] = Array.from(visible);
                          const min = Math.min(...arr);
                          const max = Math.max(...arr);
                          gridScrollCenterRef.current = Math.round((min + max) / 2);
                        }
                      },
                      { root: el, rootMargin: '200px 0px', threshold: 0 }
                    );
                    gridObserverRef.current = observer;
                    // Observe any tiles already mounted
                    gridTileRefsMap.current.forEach((node) => observer.observe(node));
                  }}
                >

                  <div
                    className="grid gap-8 justify-center"
                    style={{
                      gridTemplateColumns: `repeat(auto-fill, minmax(${gridThumbnailSize}px, 1fr))`,
                      maxWidth: '100%'
                    }}
                  >
                    {pages.map((p, idx) => {
                      const pageRotation = pageRotations[idx] || 0;
                      const isSelected = selectedPages.has(idx);

                      return (
                        <div
                          key={idx}
                          data-grid-idx={idx}
                          ref={(node: HTMLDivElement | null) => {
                            if (node) {
                              gridTileRefsMap.current.set(idx, node);
                              gridObserverRef.current?.observe(node);
                            } else {
                              const prev = gridTileRefsMap.current.get(idx);
                              if (prev) gridObserverRef.current?.unobserve(prev);
                              gridTileRefsMap.current.delete(idx);
                            }
                          }}
                          className="flex flex-col gap-3 group"
                        >
                          {/* Selection Checkbox */}
                          <div className="flex items-center justify-end mb-1">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={(e) => {
                                e.stopPropagation();
                                togglePageSelection(idx);
                              }}
                              className="w-4 h-4 text-indigo-600 bg-white border-slate-300 rounded focus:ring-indigo-500 cursor-pointer"
                            />
                          </div>
                          <div
                            onClick={() => {
                              const doSwitch = () => {
                                setCurrentPage(idx);
                                setPageInput((idx + 1).toString());
                                setIsGridView(false);
                                setTimeout(() => {
                                  requestAnimationFrame(() => scrollToPage(idx));
                                }, 50);
                              };
                              if (pdfDoc && pages[idx] == null) {
                                pdfDoc.getPage(idx + 1).then((loaded) => {
                                  setPages(prev => {
                                    const n = [...prev];
                                    n[idx] = loaded;
                                    return n;
                                  });
                                  // Wait for React to commit setPages so single/two-page view sees the loaded page.
                                  setTimeout(doSwitch, 120);
                                }).catch((err) => {
                                  console.error('Error pre-loading page from grid:', err);
                                });
                              } else {
                                setTimeout(doSwitch, 50);
                              }
                            }}
                            className="cursor-pointer"
                          >
                            <div className={`relative aspect-[3/4] bg-white dark:bg-slate-800 rounded-xl shadow-sm overflow-hidden border-2 transition-all duration-300 group-hover:shadow-2xl group-hover:-translate-y-2 ${isSelected ? 'border-sky-600 ring-4 ring-sky-500/20' : currentPage === idx ? 'border-indigo-600 ring-4 ring-indigo-500/20' : 'border-transparent group-hover:border-indigo-400'}`}>
                              {p ? (
                                <Thumbnail
                                  page={p}
                                  pageIndex={idx}
                                  isActive={currentPage === idx}
                                  onClick={() => { }}
                                  className="p-0 border-none mb-0 bg-transparent"
                                  showPageNumber={false}
                                  targetWidth={gridThumbnailSize}
                                  rotation={pageRotation}
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center bg-slate-100 dark:bg-slate-800">
                                  <Loader2 size={32} className="animate-spin text-indigo-500" />
                                </div>
                              )}
                              <div className="absolute inset-0 bg-indigo-600/0 group-hover:bg-indigo-600/5 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                                <div className="bg-indigo-600 text-white px-4 py-2 rounded-full text-xs font-black shadow-xl scale-90 group-hover:scale-100 transition-all">
                                  {t('VIEW PAGE')}
                                </div>
                              </div>
                            </div>
                            <div className="flex flex-col items-center justify-center gap-0.5 mt-2">
                              <span className={`text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded-md transition-colors ${currentPage === idx ? 'bg-indigo-600 text-white' : 'text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200'}`}>
                                {t('Page')} {idx + 1}
                              </span>
                              {pageHitCounts[idx + 1] ? (
                                <span
                                  className="text-[9px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums"
                                  title={t('Lifetime page views')}
                                >
                                  {pageHitCounts[idx + 1]}
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <div className="w-full min-w-fit pb-12 flex items-center justify-center min-h-full">
                {readerMode ? (
                  <div className={`flex items-center justify-center h-full w-full animate-fade-in relative group ${fullScreen ? 'px-4' : 'px-12'}`}>
                    <div className="absolute inset-0 bg-indigo-500/5 dark:bg-indigo-500/10 blur-[100px] rounded-full pointer-events-none"></div>

                    {/* Floating Nav: Left */}
                    <button
                      disabled={currentPage <= 0}
                      onClick={() => flipBookRef.current?.pageFlip().flipPrev()}
                      className="absolute left-4 z-50 p-4 bg-white/10 hover:bg-white/20 dark:bg-black/10 dark:hover:bg-black/20 backdrop-blur-md rounded-full text-slate-400 hover:text-indigo-500 transition-all opacity-0 group-hover:opacity-100 disabled:opacity-0 pointer-events-auto border border-white/20 shadow-xl"
                    >
                      <ChevronLeft size={32} />
                    </button>


                    {(() => {
                      const isRotated = (rotation / 90) % 2 !== 0;
                      const effectiveMaxWidth = isRotated ? maxPageDimensions.height : maxPageDimensions.width;
                      const effectiveMaxHeight = isRotated ? maxPageDimensions.width : maxPageDimensions.height;
                      const aspectRatio = effectiveMaxWidth / effectiveMaxHeight;

                      // Use visible viewport so flipbook never exceeds what the user sees (avoids cut-off)
                      const containerWidth = fullScreen ? window.innerWidth : Math.min(scrollContainerRef.current?.clientWidth ?? window.innerWidth, window.innerWidth);
                      const containerHeight = fullScreen ? window.innerHeight : Math.min(scrollContainerRef.current?.clientHeight ?? window.innerHeight, window.innerHeight);

                      const verticalPadding = fullScreen ? 20 : 60;
                      const horizontalPadding = fullScreen ? 40 : 120;
                      const availableHeight = containerHeight - verticalPadding;
                      const availableWidth = containerWidth - horizontalPadding;

                      let flipbookWidth: number;
                      let flipbookHeight: number;
                      if (readerFitMode === 'width') {
                        // Fit to width: fill horizontal space; height from aspect (may exceed viewport, user scrolls)
                        flipbookWidth = Math.floor(availableWidth / 2);
                        flipbookHeight = Math.round((effectiveMaxHeight / effectiveMaxWidth) * flipbookWidth);
                      } else {
                        // Fit to page: fit entire spread in viewport
                        flipbookWidth = Math.floor(availableWidth / 2);
                        flipbookHeight = Math.round((effectiveMaxHeight / effectiveMaxWidth) * flipbookWidth);
                        if (flipbookHeight > availableHeight) {
                          flipbookHeight = Math.floor(availableHeight);
                          flipbookWidth = Math.floor((effectiveMaxWidth / effectiveMaxHeight) * flipbookHeight);
                        }
                      }
                      let w = Math.round(flipbookWidth * scale);
                      let h = Math.round(flipbookHeight * scale);
                      if (readerFitMode === 'page') {
                        if (w * 2 > availableWidth || h > availableHeight) {
                          const r = Math.min((availableWidth / 2) / w, availableHeight / h);
                          w = Math.floor(w * r);
                          h = Math.floor(h * r);
                        }
                      } else {
                        if (w * 2 > availableWidth) {
                          const r = (availableWidth / 2) / w;
                          w = Math.floor(w * r);
                          h = Math.floor(h * r);
                        }
                      }
                      const finalFlipbookWidth = Math.max(100, w);
                      const finalFlipbookHeight = Math.max(100, h);

                      return (
                        <HTMLFlipBook
                          key={`${readerMode}-${rotation}-${fullScreen}-${toolbarChangeCounter}-${readerFitMode}`}
                          width={finalFlipbookWidth}
                          height={finalFlipbookHeight}
                          size="fixed"
                          minWidth={100}
                          maxWidth={5000}
                          minHeight={100}
                          maxHeight={5000}
                          maxShadowOpacity={0.5}
                          showCover={true}
                          mobileScrollSupport={false}
                          className="mx-auto shadow-[0_40px_80px_rgba(0,0,0,0.6)]"
                          ref={flipBookRef}
                          onFlip={(e) => {
                            setCurrentPage(e.data);
                            setPageInput((e.data + 1).toString());
                          }}
                          style={{ backgroundColor: 'transparent', margin: 'auto' }}
                          usePortrait={false}
                          startZIndex={0}
                          autoSize={false}
                          clickEventForward={true}
                          useMouseEvents={true}
                          swipeDistance={30}
                          showPageCorners={true}
                          disableFlipByClick={false}
                          flippingTime={800}
                          drawShadow={true}
                          startPage={currentPage}
                        >
                          {pages.map((p, idx) => {
                            // Performance: Only fully render pages near the current page
                            // For large PDFs (1000+ pages), rendering all pages as PdfPage 
                            // components crashes the browser. Use lightweight placeholders 
                            // for distant pages.
                            const RENDER_WINDOW = 6; // pages before/after current to fully render
                            const isNearCurrent = Math.abs(idx - currentPage) <= RENDER_WINDOW;

                            if (!p || !isNearCurrent) {
                              return (
                                <div key={idx} className="bg-white dark:bg-slate-800 overflow-hidden flex items-center justify-center">
                                  {!p && isNearCurrent ? (
                                    <Loader2 className="animate-spin text-indigo-500" size={32} />
                                  ) : (
                                    <div className="w-full h-full bg-slate-50 dark:bg-slate-800 flex items-center justify-center">
                                      <span className="text-slate-300 dark:text-slate-600 text-xs font-bold">{idx + 1}</span>
                                    </div>
                                  )}
                                </div>
                              );
                            }

                            // Calculate local scale for this page to fit perfectly into the flipbook page size
                            const pVp = p.getViewport({ scale: 1, rotation: pageRotations[idx] || rotation });
                            const pScale = Math.min(finalFlipbookWidth / pVp.width, finalFlipbookHeight / pVp.height);

                            return (
                              <div key={idx} className="bg-white overflow-hidden flex items-center justify-center">
                                <PdfPage
                                  page={p}
                                  pageIndex={idx}
                                  scale={pScale}
                                  rotation={pageRotations[idx] || rotation}
                                  isSigningMode={isSigningMode}
                                  isNightMode={isNightMode}
                                  isGrayscale={isGrayscale}
                                  isInverted={isInverted}
                                  signatureData={signatureData}
                                  pendingSignatures={pendingSignatures}
                                  onPageClick={handlePageClick}
                                  onUpdatePending={updatePendingSignature}
                                  onRemovePending={removePendingSignature}
                                  isReaderMode={true}
                                  searchResults={searchResults}
                                  isTextMode={isTextMode}
                                  textAnnotations={textAnnotations}
                                  onTextClick={handleTextClick}
                                  onUpdateText={updateTextAnnotation}
                                  onRemoveText={removeTextAnnotation}
                                  selectedTextId={selectedTextId}
                                  onSelectText={setSelectedTextId}
                                  editingTextId={editingTextId}
                                  onEditText={setEditingTextId}
                                  pdfDoc={pdfDoc}
                                  currentMatchIndex={currentResultIndex}
                                  isMeasureMode={isMeasureMode}
                                  measurements={measurements.filter(m => m.pageIndex === idx)}
                                  onAddMeasurement={handleAddMeasurement}
                                  onRemoveMeasurement={handleRemoveMeasurement}
                                  measureType={measureType}
                                  measureUnit={measureUnit}
                                />
                              </div>
                            );
                          })}
                        </HTMLFlipBook>
                      );
                    })()}

                    {/* Floating Nav: Right */}
                    <button
                      disabled={currentPage >= pages.length - 1}
                      onClick={() => flipBookRef.current?.pageFlip().flipNext()}
                      className="absolute right-4 z-50 p-4 bg-white/10 hover:bg-white/20 dark:bg-black/10 dark:hover:bg-black/20 backdrop-blur-md rounded-full text-slate-400 hover:text-indigo-500 transition-all opacity-0 group-hover:opacity-100 disabled:opacity-0 pointer-events-auto border border-white/20 shadow-xl"
                    >
                      <ChevronRight size={32} />
                    </button>
                  </div>
                ) : (
                  <div
                    ref={contentRef}
                    style={{
                      minWidth: '100%',
                      width: 'fit-content',
                      minHeight: '100%',
                      padding: '2rem' // Add some base padding for breathing room
                    }}
                  >
                    <div
                      className={`grid pb-12 ${isDesktop ? 'mx-auto' : ''}`}
                      style={{
                        gridTemplateColumns: `repeat(${columns}, auto)`,
                        gap: '5rem',
                        alignItems: 'start',
                        justifyContent: isDesktop ? 'center' : 'start',
                        width: 'fit-content'
                      }}
                    >
                      {pages.map((p, idx) => {
                        // Virtualization: only render full PdfPage for pages near the viewport
                        const SCROLL_RENDER_WINDOW = 5;
                        const isNearViewport = Math.abs(idx - currentPage) <= SCROLL_RENDER_WINDOW;

                        if (!isNearViewport || !p) {
                          // Lightweight placeholder with correct dimensions for scroll sizing
                          const isRotated90 = ((pageRotations[idx] || rotation) / 90) % 2 !== 0;
                          const placeholderW = (isRotated90 ? pageDimensions.height : pageDimensions.width) * scale;
                          const placeholderH = (isRotated90 ? pageDimensions.width : pageDimensions.height) * scale;
                          return (
                            <div key={idx} className="flex justify-center">
                              <div
                                id={`pdf-page-${idx}`}
                                data-page-index={idx}
                                className="bg-white dark:bg-slate-800 rounded-sm shadow-xl flex items-center justify-center"
                                style={{ width: placeholderW, height: placeholderH }}
                              >
                                {!p && isNearViewport ? (
                                  <div className="flex flex-col items-center gap-2">
                                    <Loader2 className="animate-spin text-indigo-500" size={28} />
                                    <span className="text-xs text-slate-400">{idx + 1}</span>
                                  </div>
                                ) : (
                                  <span className="text-slate-300 dark:text-slate-600 text-sm font-bold">{idx + 1}</span>
                                )}
                              </div>
                            </div>
                          );
                        }

                        return (
                          <div key={idx} className="flex justify-center">
                            <PdfPage
                              page={p}
                              pageIndex={idx}
                              scale={scale}
                              rotation={pageRotations[idx] || rotation}
                              isSigningMode={isSigningMode}
                              isNightMode={isNightMode}
                              isGrayscale={isGrayscale}
                              signatureData={signatureData}
                              pendingSignatures={pendingSignatures}
                              onPageClick={handlePageClick}
                              onUpdatePending={updatePendingSignature}
                              onRemovePending={removePendingSignature}
                              isReaderMode={false}
                              searchResults={searchResults}
                              isTextMode={isTextMode}
                              textAnnotations={textAnnotations}
                              onTextClick={handleTextClick}
                              onUpdateText={updateTextAnnotation}
                              onRemoveText={removeTextAnnotation}
                              selectedTextId={selectedTextId}
                              onSelectText={setSelectedTextId}
                              editingTextId={editingTextId}
                              onEditText={setEditingTextId}
                              pdfDoc={pdfDoc}
                              isInverted={isInverted}
                              currentMatchIndex={currentResultIndex}
                              isMeasureMode={isMeasureMode}
                              measurements={measurements.filter(m => m.pageIndex === idx)}
                              onAddMeasurement={handleAddMeasurement}
                              onRemoveMeasurement={handleRemoveMeasurement}
                              measureType={measureType}
                              measureUnit={measureUnit}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
          )}

          {isSplitView && (
            <div
              className={`flex-1 overflow-auto scroll-smooth bg-slate-200/50 dark:bg-slate-950 p-4 sm:p-6 animate-in slide-in-from-right duration-500`}
            >
              <div className="w-full min-w-fit pb-12 flex items-center justify-center min-h-full">
                <div
                  className={`grid pb-12 mx-auto`}
                  style={{
                    gridTemplateColumns: `repeat(${columns}, auto)`,
                    gap: '5rem',
                    justifyContent: 'center',
                    alignItems: 'start',
                    width: 'fit-content',
                    minWidth: '100%'
                  }}
                >
                  {pages.map((p, idx) => (
                    <div key={`split-${idx}`} className="flex justify-center min-w-0">
                      <PdfPage
                        page={p}
                        pageIndex={idx}
                        scale={scale * 0.8} // Slightly smaller scale for split view
                        rotation={pageRotations[idx] || rotation}
                        isSigningMode={false}
                        isNightMode={isNightMode}
                        isGrayscale={isGrayscale}
                        signatureData={null}
                        pendingSignatures={[]}
                        onPageClick={() => { }}
                        onUpdatePending={() => { }}
                        onRemovePending={() => { }}
                        isReaderMode={false}
                        searchResults={[]}
                        isTextMode={false}
                        textAnnotations={[]}
                        onTextClick={() => { }}
                        onUpdateText={() => { }}
                        onRemoveText={() => { }}
                        selectedTextId={null}
                        onSelectText={() => { }}
                        editingTextId={null}
                        onEditText={() => { }}
                        pdfDoc={pdfDoc}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>



        {/* Status Overlay */}
        {loading && (
          <div className="absolute inset-0 z-[80] flex items-center justify-center bg-white/40 dark:bg-black/40 backdrop-blur-[2px]">
            <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] shadow-2xl flex flex-col items-center gap-4 border border-slate-100 dark:border-slate-800">
              <div className="relative">
                <div className="absolute inset-0 bg-indigo-500 blur-xl opacity-20 animate-pulse"></div>
                <Loader2 size={48} className="animate-spin text-indigo-600 relative" />
              </div>
              <p className="font-black text-xs uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">{t('Processing Document')}</p>
            </div>
          </div>
        )}
      </div>

      {/* Full Screen Zen Mode Controls */}
      {
        fullScreen && (
          <div
            className={`fixed z-[100] transition-opacity duration-500 ease-out ${showControls ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
            style={{
              left: '50%',
              bottom: '2rem',
              transform: `translate(calc(-50% + ${toolbarPosition.x}px), ${toolbarPosition.y}px)`,
              cursor: isDraggingToolbar ? 'grabbing' : 'grab',
              userSelect: 'none'
            }}
            onMouseDown={(e) => {
              if (e.button === 0) {
                e.preventDefault();
                setIsDraggingToolbar(true);
                setDragStart({ x: e.clientX - toolbarPosition.x, y: e.clientY - toolbarPosition.y });
              }
            }}
          >
            <div
              className={`backdrop-blur-xl border border-white/10 text-white shadow-[0_0_50px_rgba(0,0,0,0.5)] ${toolbarOrientation === 'horizontal'
                ? 'rounded-full px-6 py-3 flex-row'
                : 'rounded-3xl px-4 py-6 flex-col'
                } flex items-center gap-4 flex-wrap justify-center`}
              style={{
                backgroundColor: `${toolbarColor}e6` // e6 = 90% opacity
              }}
            >
              {/* Drag Handle & Orientation Toggle */}
              <div className={`flex items-center gap-2 text-white/40 ${toolbarOrientation === 'horizontal' ? 'border-r border-white/20 pr-4' : 'border-b border-white/20 pb-4 w-full justify-center'
                }`}>
                <Move size={16} />
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setToolbarOrientation(prev => prev === 'horizontal' ? 'vertical' : 'horizontal');
                  }}
                  onMouseDown={(e) => e.stopPropagation()}
                  className="p-1.5 hover:bg-white/10 rounded-lg transition-all hover:text-white"
                  title={t('Toggle Orientation')}
                >
                  {toolbarOrientation === 'horizontal' ? <ArrowUpDown size={14} /> : <ArrowLeftRight size={14} />}
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsToolbarMinified(!isToolbarMinified);
                  }}
                  onMouseDown={(e) => e.stopPropagation()}
                  className={`p-1.5 hover:bg-white/10 rounded-lg transition-all ${isToolbarMinified ? 'text-indigo-400 bg-white/5' : 'hover:text-white'}`}
                  title={isToolbarMinified ? t('Expand Toolbar') : t('Minify Toolbar')}
                >
                  {isToolbarMinified ? <Maximize2 size={14} /> : <Minimize2 size={14} />}
                </button>
                <div className="w-[1px] h-3 bg-white/20 mx-0.5"></div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleTheme();
                  }}
                  onMouseDown={(e) => e.stopPropagation()}
                  className="p-1.5 hover:bg-white/10 rounded-lg transition-all hover:text-white"
                  title={theme === 'light' ? t('Switch to Night Mode') : t('Switch to Light Mode')}
                >
                  {theme === 'light' ? <Moon size={14} /> : <Sun size={14} />}
                </button>
              </div>

              {!isToolbarMinified && (
                <>

                  {/* Color Picker */}
                  <div className={`flex items-center gap-2 ${toolbarOrientation === 'horizontal' ? 'border-r border-white/20 pr-4 flex-row' : 'border-b border-white/20 pb-4 w-full flex-col'
                    }`}>
                    <div className="relative group">
                      <input
                        type="color"
                        value={toolbarColor}
                        onChange={(e) => setToolbarColor(e.target.value)}
                        className="w-8 h-8 rounded-lg cursor-pointer border-2 border-white/20 hover:border-white/40 transition-all"
                        title={t('Toolbar Color')}
                        onClick={(e) => e.stopPropagation()}
                        onMouseDown={(e) => e.stopPropagation()}
                      />
                    </div>
                    {/* Quick Color Presets */}
                    <div className={`flex gap-1 ${toolbarOrientation === 'vertical' ? 'flex-wrap justify-center' : ''}`}>
                      {['#1e293b', '#7c3aed', '#dc2626', '#059669', '#ea580c', '#0891b2'].map((color) => (
                        <button
                          key={color}
                          onClick={(e) => {
                            e.stopPropagation();
                            setToolbarColor(color);
                          }}
                          onMouseDown={(e) => e.stopPropagation()}
                          className="w-5 h-5 rounded-full border-2 border-white/20 hover:border-white/60 hover:scale-110 transition-all"
                          style={{ backgroundColor: color }}
                          title={color}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Zoom Controls */}
                  <div className={`flex items-center gap-2 ${toolbarOrientation === 'horizontal' ? 'border-r border-white/20 pr-6' : 'border-b border-white/20 pb-4 w-full justify-center flex-wrap'
                    }`}>
                    <button onClick={() => setScale(s => Math.max(0.2, s - 0.1))} className="hover:text-indigo-400 transition-colors" title={t('Zoom Out')}><ZoomOut size={16} /></button>
                    <button
                      onClick={() => setScale(1.0)}
                      className="hover:text-indigo-400 transition-colors px-2 py-1 rounded-lg hover:bg-white/10"
                      title={t('Reset Zoom (100%)')}
                    >
                      <RefreshCcw size={14} />
                    </button>
                    <button onClick={() => setScale(s => Math.min(3, s + 0.1))} className="hover:text-indigo-400 transition-colors" title={t('Zoom In')}><ZoomIn size={16} /></button>

                    <div className="relative">
                      <button
                        onClick={() => setShowZoomMenu(!showZoomMenu)}
                        className="font-mono text-xs min-w-[4ch] text-center font-black ml-2 uppercase tracking-tighter tabular-nums hover:bg-white/10 px-2 py-1 rounded transition-colors"
                      >
                        {Math.round(scale * 100)}%
                      </button>

                      {showZoomMenu && (
                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-32 bg-slate-800 border border-slate-700 rounded-xl shadow-xl overflow-hidden py-1 z-[60]">
                          {[50, 75, 100, 125, 150, 200].map((zoom) => (
                            <button
                              key={zoom}
                              onClick={() => {
                                setScale(zoom / 100);
                                setShowZoomMenu(false);
                              }}
                              className={`w-full px-4 py-2 text-left text-xs font-bold hover:bg-slate-700 transition-colors ${Math.round(scale * 100) === zoom ? 'text-indigo-400' : 'text-slate-300'}`}
                            >
                              {zoom}%
                            </button>
                          ))}
                          <div className="h-px bg-slate-700 my-1" />
                          <button
                            onClick={() => {
                              if (scrollContainerRef.current && pageDimensions.width > 0) {
                                const isRotated = (rotation / 90) % 2 !== 0;
                                const containerWidth = scrollContainerRef.current.clientWidth;
                                const containerHeight = scrollContainerRef.current.clientHeight;
                                const effectiveMaxWidth = isRotated ? maxPageDimensions.height : maxPageDimensions.width;
                                const effectiveMaxHeight = isRotated ? maxPageDimensions.width : maxPageDimensions.height;
                                const availableHeight = containerHeight - (fullScreen ? 20 : 60);

                                if (readerMode) {
                                  setReaderFitMode('width');
                                  setScale(1.0);
                                  setToolbarChangeCounter((c) => c + 1);
                                } else {
                                  const effectiveWidth = isRotated ? pageDimensions.height : pageDimensions.width;
                                  const gap = 80;
                                  const availableWidth = containerWidth - 100 - (gap * (columns - 1));
                                  setScale(Math.min(3, Math.max(0.2, (availableWidth / columns) / effectiveWidth)));
                                }
                              }
                              setShowZoomMenu(false);
                            }}
                            className="w-full px-4 py-2 text-left text-xs font-bold text-slate-300 hover:bg-slate-700 transition-colors"
                          >
                            {t('Fit to Width')}
                          </button>
                          <button
                            onClick={() => {
                              if (scrollContainerRef.current && pageDimensions.width > 0 && pageDimensions.height > 0) {
                                const isRotated = (rotation / 90) % 2 !== 0;
                                const containerWidth = scrollContainerRef.current.clientWidth;
                                const containerHeight = scrollContainerRef.current.clientHeight;

                                if (readerMode) {
                                  setReaderFitMode('page');
                                  setScale(1.0);
                                  setToolbarChangeCounter((c) => c + 1);
                                } else {
                                  const effectiveWidth = isRotated ? pageDimensions.height : pageDimensions.width;
                                  const effectiveHeight = isRotated ? pageDimensions.width : pageDimensions.height;
                                  const gap = 80;
                                  const h = containerHeight - 80;
                                  const w = containerWidth - 100 - (gap * (columns - 1));
                                  const targetScale = Math.min(h / effectiveHeight, (w / columns) / effectiveWidth) * 0.95;
                                  setScale(Math.min(3, Math.max(0.2, targetScale)));
                                }
                              }
                              setShowZoomMenu(false);
                            }}
                            className="w-full px-4 py-2 text-left text-xs font-bold text-slate-300 hover:bg-slate-700 transition-colors"
                          >
                            {t('Fit to Page')}
                          </button>
                        </div>
                      )}
                    </div>
                    <div className="w-[1px] h-5 bg-white/20 mx-2"></div>
                    <button
                      onClick={() => {
                        if (scrollContainerRef.current && pageDimensions.width > 0) {
                          const isRotated = (rotation / 90) % 2 !== 0;
                          const containerWidth = scrollContainerRef.current.clientWidth;
                          const containerHeight = scrollContainerRef.current.clientHeight;

                          if (readerMode) {
                            setScale(1.0);
                            setToolbarChangeCounter((c) => c + 1);
                          } else {
                            const effectiveWidth = isRotated ? pageDimensions.height : pageDimensions.width;
                            const gap = 80;
                            const availableWidth = containerWidth - 100 - (gap * (columns - 1));
                            setScale(Math.min(3, Math.max(0.2, (availableWidth / columns) / effectiveWidth)));
                          }
                        }
                      }}
                      className="hover:text-indigo-400 transition-colors"
                      title={t('Fit to Width')}
                    >
                      <StretchHorizontal size={20} />
                    </button>
                    <button
                      onClick={() => {
                        if (scrollContainerRef.current && pageDimensions.width > 0 && pageDimensions.height > 0) {
                          const isRotated = (rotation / 90) % 2 !== 0;
                          const containerWidth = scrollContainerRef.current.clientWidth;
                          const containerHeight = scrollContainerRef.current.clientHeight;

                          if (readerMode) {
                            setScale(1.0);
                            setToolbarChangeCounter((c) => c + 1);
                          } else {
                            const effectiveWidth = isRotated ? pageDimensions.height : pageDimensions.width;
                            const effectiveHeight = isRotated ? pageDimensions.width : pageDimensions.height;
                            const gap = 80;
                            const h = containerHeight - 80;
                            const w = containerWidth - 100 - (gap * (columns - 1));
                            const targetScale = Math.min(h / effectiveHeight, (w / columns) / effectiveWidth) * 0.95;
                            setScale(Math.min(3, Math.max(0.2, targetScale)));
                          }
                        }
                      }}
                      className="hover:text-indigo-400 transition-colors"
                      title={t('Fit to Page')}
                    >
                      <Scan size={20} />
                    </button>
                  </div>

                  <div className={`flex items-center gap-3 ${toolbarOrientation === 'horizontal' ? 'border-r border-white/20 pr-6' : 'border-b border-white/20 pb-4 w-full justify-center'
                    }`}>
                    <button
                      onClick={() => setIsPresentationMode(true)}
                      className="p-2 hover:bg-white/10 rounded-lg transition-all"
                      title={`${t('Presentation Mode')}: ${t('Presentation Mode Desc')}`}
                    >
                      <Presentation size={18} />
                    </button>
                    <button
                      onClick={() => setIsSplitView(!isSplitView)}
                      className={`p-2 rounded-lg transition-all ${isSplitView ? 'bg-indigo-600 text-white' : 'hover:bg-white/10'}`}
                      title={`${t('Split View')}: ${t('Split View Desc')}`}
                    >
                      <Split size={18} />
                    </button>
                    <button
                      onClick={() => setIsNightMode(!isNightMode)}
                      className={`p-2 rounded-lg transition-all ${isNightMode ? 'bg-amber-500 text-white shadow-md' : 'hover:bg-white/10'}`}
                      title={t('Night Mode')}
                    >
                      <Moon size={18} />
                    </button>
                    <button
                      onClick={() => setIsGrayscale(!isGrayscale)}
                      className={`p-2 rounded-lg transition-all ${isGrayscale ? 'bg-slate-500 text-white' : 'hover:bg-white/10'}`}
                      title={t('Black & White')}
                    >
                      <Droplet size={18} className={isGrayscale ? 'fill-current' : ''} />
                    </button>
                    <button
                      onClick={() => setIsInverted(!isInverted)}
                      className={`p-2 rounded-lg transition-all ${isInverted ? 'bg-white text-slate-900' : 'hover:bg-white/10'}`}
                      title={`${t('Inverted View')}: ${t('Inverted View Desc')}`}
                    >
                      <Contrast size={18} />
                    </button>
                  </div>

                  {/* Main Tools */}
                  <div className={`flex items-center gap-2 ${toolbarOrientation === 'horizontal' ? 'border-r border-white/20 pr-6' : 'border-b border-white/20 pb-4 w-full justify-center flex-wrap'
                    }`}>
                    <button
                      onClick={() => {
                        if (!isDocumentProtected) {
                          initiateSigning();
                          setIsPanMode(false);
                          setIsTextMode(false);
                          setIsMeasureMode(false);
                        }
                      }}
                      disabled={isDocumentProtected}
                      className={`p-2 rounded-lg transition-all ${isSigningMode ? 'bg-indigo-600 text-white shadow-lg' : 'hover:bg-white/10'}`}
                      title={t('Sign')}
                    >
                      <PenTool size={18} />
                    </button>
                    <button
                      onClick={() => {
                        if (!isDocumentProtected) {
                          setIsTextMode(!isTextMode);
                          setIsPanMode(false);
                          setIsSigningMode(false);
                          setIsMeasureMode(false);
                        }
                      }}
                      disabled={isDocumentProtected}
                      className={`p-2 rounded-lg transition-all ${isTextMode ? 'bg-purple-600 text-white shadow-lg' : 'hover:bg-white/10'}`}
                      title={t('Text')}
                    >
                      <Type size={18} />
                    </button>
                    <button
                      onClick={() => {
                        setIsMeasureMode(!isMeasureMode);
                        setIsPanMode(false);
                        setIsSigningMode(false);
                        setIsTextMode(false);
                      }}
                      className={`p-2 rounded-lg transition-all ${isMeasureMode ? 'bg-emerald-600 text-white shadow-lg' : 'hover:bg-white/10'}`}
                      title={t('Measure')}
                    >
                      <Ruler size={18} />
                    </button>
                    <button
                      onClick={() => {
                        setIsPanMode(!isPanMode);
                        setIsMeasureMode(false);
                        setIsSigningMode(false);
                        setIsTextMode(false);
                      }}
                      className={`p-2 rounded-lg transition-all ${isPanMode ? 'bg-amber-600 text-white shadow-lg' : 'hover:bg-white/10'}`}
                      title={t('Pan Tool')}
                    >
                      <Hand size={18} />
                    </button>
                  </div>

                  {/* Page Status */}
                  <div className={`font-mono text-sm whitespace-nowrap flex items-center gap-1 ${toolbarOrientation === 'vertical' ? 'border-b border-white/20 pb-4 w-full justify-center' : ''
                    }`}>
                    <button
                      disabled={currentPage <= 0}
                      onClick={() => scrollToPage(Math.max(0, currentPage - 1))}
                      className="p-1.5 hover:bg-white/10 rounded-lg disabled:opacity-30 transition-all"
                      title={t('Previous Page')}
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <div className="flex items-center">
                      <span className="text-white/50 mr-2">{t('Page')}</span>
                      <input
                        type="text"
                        value={pageInput}
                        onChange={(e) => setPageInput(e.target.value)}
                        onKeyDown={async (e) => {
                          if (e.key === 'Enter') {
                            const pageNum = parseInt(pageInput);
                            if (!isNaN(pageNum) && pageNum >= 1 && pageNum <= pages.length) {
                              const target = pageNum - 1;
                              if (pdfDoc && pages[target] == null) {
                                try {
                                  const loaded = await pdfDoc.getPage(target + 1);
                                  setPages(prev => {
                                    const n = [...prev];
                                    n[target] = loaded;
                                    return n;
                                  });
                                } catch (err) {
                                  console.error('Error pre-loading page for jump:', err);
                                }
                              }
                              setCurrentPage(target);
                              setPageInput((target + 1).toString());
                              requestAnimationFrame(() => {
                                setTimeout(() => scrollToPage(target), 50);
                              });
                              (e.target as HTMLInputElement).blur();
                            } else {
                              setPageInput((currentPage + 1).toString());
                            }
                          }
                        }}
                        onBlur={() => {
                          const val = parseInt(pageInput);
                          if (isNaN(val) || val < 1 || val > pages.length) setPageInput((currentPage + 1).toString());
                        }}
                        onMouseDown={(e) => e.stopPropagation()}
                        onFocus={(e) => e.target.select()}
                        className="w-12 bg-white/10 border border-white/20 rounded-md px-1 text-center text-white font-mono font-bold focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 hover:bg-white/20 hover:border-white/40 transition-all tabular-nums cursor-text"
                      />
                      <span className="text-white/30 mx-2">/</span>
                      <span className="text-white/50 tabular-nums">{pages.length}</span>
                    </div>
                    <button
                      disabled={currentPage >= pages.length - 1}
                      onClick={() => scrollToPage(Math.min(pages.length - 1, currentPage + 1))}
                      className="p-1.5 hover:bg-white/10 rounded-lg disabled:opacity-30 transition-all"
                      title={t('Next Page')}
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>

                  {/* View Mode Controls */}
                  <div className={`flex items-center gap-3 ${toolbarOrientation === 'horizontal' ? 'border-l border-white/20 pl-6' : 'border-b border-white/20 pb-4 w-full justify-center'
                    }`}>
                    <div className={`flex items-center gap-1 ${isGridView ? 'bg-white/10 p-1 rounded-xl' : ''}`}>
                      <button
                        onClick={() => {
                          if (!isGridView) {
                            setIsGridView(true);
                            setReaderMode(false);
                            setIsSidebarOpen(false);
                          } else {
                            const leaveGrid = () => {
                              setIsGridView(false);
                              setTimeout(() => scrollToPage(currentPage), 50);
                            };
                            if (pdfDoc && pages[currentPage] == null) {
                              pdfDoc.getPage(currentPage + 1).then((loaded) => {
                                setPages(prev => { const n = [...prev]; n[currentPage] = loaded; return n; });
                                setTimeout(leaveGrid, 120);
                              }).catch((err) => { console.error('Error pre-loading page when leaving grid:', err); leaveGrid(); });
                            } else {
                              leaveGrid();
                            }
                          }
                        }}
                        className={`flex items-center gap-2 px-3 py-1.5 rounded-lg transition-all ${isGridView ? 'bg-indigo-600 text-white' : 'hover:bg-white/10'}`}
                        title={t('Thumbnail Grid Mode')}
                      >
                        <LayoutGrid size={18} />
                        <span className="text-xs font-bold hidden lg:inline">{t('Grid')}</span>
                      </button>
                      {isGridView && (
                        <div className="flex items-center gap-1 pl-1 border-l border-white/20">
                          <button
                            onClick={() => setGridThumbnailSize(s => Math.max(100, s - 50))}
                            className="p-1.5 hover:bg-white/20 rounded-lg transition-all"
                            title={t('Zoom Out Thumbnails')}
                          >
                            <MinusIcon size={14} />
                          </button>
                          <button
                            onClick={() => setGridThumbnailSize(s => Math.min(500, s + 50))}
                            className="p-1.5 hover:bg-white/20 rounded-lg transition-all"
                            title={t('Zoom In Thumbnails')}
                          >
                            <Plus size={14} />
                          </button>
                        </div>
                      )}
                    </div>
                    <button
                      onClick={() => {
                        const nextValue = !readerMode;
                        if (nextValue && isGridView && pdfDoc && pages[currentPage] == null) {
                          pdfDoc.getPage(currentPage + 1).then((loaded) => {
                            setPages(prev => { const n = [...prev]; n[currentPage] = loaded; return n; });
                            setTimeout(() => {
                              setIsGridView(false);
                              setReaderMode(true);
                            }, 120);
                          }).catch((err) => {
                            console.error('Error pre-loading page for reader mode:', err);
                            setIsGridView(false);
                            setTimeout(() => setReaderMode(true), 50);
                          });
                        } else if (nextValue) {
                          setIsGridView(false);
                          setTimeout(() => setReaderMode(true), 50);
                        } else {
                          setReaderMode(false);
                          setTimeout(() => scrollToPage(currentPage), 150);
                        }
                      }}
                      className={`flex items-center gap-2 px-3 py-1.5 rounded-lg transition-all ${readerMode ? 'bg-indigo-600 text-white' : 'hover:bg-white/10'}`}
                      title={t('Reader Mode (Book View)')}
                    >
                      <BookOpen size={18} />
                      <span className="text-xs font-bold hidden lg:inline">{t('Book')}</span>
                    </button>
                    <button
                      onClick={() => {
                        const applyColumns = () => {
                          const newColumns = columns === 2 ? 1 : 2;
                          setColumns(newColumns);
                          setIsGridView(false);
                          setReaderMode(false);
                          setTimeout(() => scrollToPage(currentPage), 50);
                        };
                        if (isGridView && pdfDoc && pages[currentPage] == null) {
                          pdfDoc.getPage(currentPage + 1).then((loaded) => {
                            setPages(prev => { const n = [...prev]; n[currentPage] = loaded; return n; });
                            setTimeout(applyColumns, 120);
                          }).catch((err) => { console.error('Error pre-loading page:', err); applyColumns(); });
                        } else {
                          applyColumns();
                        }
                      }}
                      className={`flex items-center gap-2 px-3 py-1.5 rounded-lg transition-all ${columns === 2 && !isGridView && !readerMode ? 'bg-indigo-600 text-white' : 'hover:bg-white/10'}`}
                      title={t('Two Page View')}
                    >
                      <Layout size={18} />
                      <span className="text-xs font-bold hidden lg:inline">{columns === 2 ? '2' : '1'}</span>
                    </button>
                  </div>

                  <div className={toolbarOrientation === 'horizontal' ? 'border-l border-white/20 pl-6' : 'w-full flex justify-center'}>
                    <button
                      onClick={toggleFullScreen}
                      className="flex items-center gap-2 hover:text-rose-400 transition-colors group"
                    >
                      <Minimize2 size={20} className="group-hover:scale-90 transition-transform" />
                      <span className="text-xs font-bold uppercase tracking-wider hidden sm:inline">Exit</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )
      }

      {
        showSignaturePad && (
          <SignatureModal
            onSave={handleSignatureCreated}
            onCancel={() => { setShowSignaturePad(false); setIsSigningMode(false); }}
            initialName={signatureData ? "existing" : ""}
            savedSignatures={savedSignatures}
            onSaveSignature={handleSaveSignature}
            onDeleteSignature={handleDeleteSignature}
            onSelectSavedSignature={handleSelectSavedSignature}
          />
        )
      }

      {/* Metadata Modal */}
      {
        showMetadata && metadata && (
          <div className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
            <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl max-w-7xl w-full max-h-[90vh] min-h-[600px] overflow-hidden flex flex-col border border-slate-200 dark:border-slate-700 animate-in zoom-in-95 duration-200 resize-x" style={{ resize: 'horizontal' }}>
              {/* Header */}
              <div className="flex items-center justify-between p-6 border-b border-slate-100 dark:border-slate-700">
                <div className="flex flex-col">
                  <h3 className="text-xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
                    <div className="relative">
                      <Settings className="text-indigo-500" size={24} />
                      {stegoData && stegoData.findings.length > 0 && (
                        <Bell size={12} className="absolute -top-1 -right-1 text-rose-500 fill-current animate-bounce" />
                      )}
                    </div>
                    {t('Document Properties')}
                  </h3>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">
                    {file?.name}
                  </p>
                </div>
                <button
                  onClick={() => setShowMetadata(false)}
                  className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-full transition-colors text-slate-500 dark:text-slate-400"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Tabs Navigation */}
              <div className="flex px-6 border-b border-slate-100 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/20">
                {[
                  { id: 'general', label: t('General'), icon: FileText },
                  { id: 'technical', label: t('Technical'), icon: Layout },
                  { id: 'security', label: t('Security'), icon: EyeOff },
                  { id: 'stats', label: t('Statistics'), icon: Activity },
                  { id: 'health', label: t('Health'), icon: Activity },
                  { id: 'stego', label: t('Steganography'), icon: Microscope }
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setPropertiesTab(tab.id as any)}
                    className={`flex items-center gap-2 px-6 py-3.5 text-xs font-black uppercase tracking-widest border-b-2 transition-all ${propertiesTab === tab.id
                      ? 'border-indigo-500 text-indigo-600 dark:text-indigo-400 bg-white dark:bg-slate-800'
                      : 'border-transparent text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/50'
                      }`}
                  >
                    <div className="relative">
                      <tab.icon size={14} />
                      {tab.id === 'stego' && stegoData && stegoData.findings.length > 0 && (
                        <Bell size={10} className="absolute -top-2 -right-2 text-rose-500 fill-current animate-pulse" />
                      )}
                    </div>
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Content */}
              <div className="p-6 overflow-y-auto custom-scrollbar flex-1 min-h-0">
                {propertiesTab === 'general' && (
                  <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-6">
                      <div className="col-span-1 sm:col-span-2">
                        <span className="block text-[10px] font-bold uppercase text-slate-400 mb-1">{t('File Name')}</span>
                        <span className="text-sm font-medium text-slate-700 dark:text-slate-300 break-all">{file?.name}</span>
                      </div>
                      <div>
                        <span className="block text-[10px] font-bold uppercase text-slate-400 mb-1">{t('File Size')}</span>
                        <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{file?.size}</span>
                      </div>
                      <div>
                        <span className="block text-[10px] font-bold uppercase text-slate-400 mb-1">{t('Page Count')}</span>
                        <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{pages.length}</span>
                      </div>
                      <div className="col-span-1 sm:col-span-2">
                        <span className="block text-[10px] font-bold uppercase text-slate-400 mb-1">{t('Title')}</span>
                        <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{metadata.info?.Title || '-'}</span>
                      </div>
                      <div className="col-span-1 sm:col-span-2">
                        <span className="block text-[10px] font-bold uppercase text-slate-400 mb-1">{t('Author')}</span>
                        <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{metadata.info?.Author || '-'}</span>
                      </div>
                      <div className="col-span-1 sm:col-span-2">
                        <span className="block text-[10px] font-bold uppercase text-slate-400 mb-1">{t('Subject')}</span>
                        <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{metadata.info?.Subject || '-'}</span>
                      </div>
                      <div className="col-span-1 sm:col-span-2">
                        <span className="block text-[10px] font-bold uppercase text-slate-400 mb-1">{t('Keywords')}</span>
                        <div className="flex flex-wrap gap-2 mt-1">
                          {metadata.info?.Keywords ? (
                            metadata.info.Keywords.split(/[;,]/).map((k: string, i: number) => (
                              <span key={i} className="px-2 py-1 bg-slate-100 dark:bg-slate-700 rounded-md text-xs font-medium text-slate-600 dark:text-slate-300">{k.trim()}</span>
                            ))
                          ) : '-'}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {propertiesTab === 'technical' && (
                  <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-6">
                      <div>
                        <span className="block text-[10px] font-bold uppercase text-slate-400 mb-1">{t('PDF Version')}</span>
                        <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{metadata.info?.PDFFormatVersion || '1.7'}</span>
                      </div>
                      <div>
                        <span className="block text-[10px] font-bold uppercase text-slate-400 mb-1">{t('Linearized')}</span>
                        <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{(metadata.info as any)?.IsLinearized ? t('Yes') : t('No')}</span>
                      </div>
                      <div>
                        <span className="block text-[10px] font-bold uppercase text-slate-400 mb-1">{t('Document Format')}</span>
                        {(() => {
                          const pdfFormat = metadata.pdfFormat || 'Standard PDF';
                          const isPDFA = pdfFormat.startsWith('PDF/A');
                          return (
                            <>
                              <span className={`text-sm font-bold ${isPDFA ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-700 dark:text-slate-300'}`}>
                                {isPDFA ? pdfFormat : t('Standard PDF')}
                              </span>
                              <span className="block text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                                {isPDFA ? t('Document format PDF/A') : t('Document format standard')}
                              </span>
                            </>
                          );
                        })()}
                      </div>
                      <div className="col-span-1 sm:col-span-2">
                        <span className="block text-[10px] font-bold uppercase text-slate-400 mb-1">{t('Creator')}</span>
                        <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{metadata.info?.Creator || '-'}</span>
                      </div>
                      <div className="col-span-1 sm:col-span-2">
                        <span className="block text-[10px] font-bold uppercase text-slate-400 mb-1">{t('Producer')}</span>
                        <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{metadata.info?.Producer || '-'}</span>
                      </div>
                      <div>
                        <span className="block text-[10px] font-bold uppercase text-slate-400 mb-1">{t('Created')}</span>
                        <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{metadata.info?.CreationDate ? new Date(metadata.info.CreationDate.substring(2).replace(/'/g, '').replace(/(....)(..)(..)(..)(..)(..)/, '$1-$2-$3T$4:$5:$6')).toLocaleString() : '-'}</span>
                      </div>
                      <div>
                        <span className="block text-[10px] font-bold uppercase text-slate-400 mb-1">{t('Modified')}</span>
                        <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{metadata.info?.ModDate ? new Date(metadata.info.ModDate.substring(2).replace(/'/g, '').replace(/(....)(..)(..)(..)(..)(..)/, '$1-$2-$3T$4:$5:$6')).toLocaleString() : '-'}</span>
                      </div>
                    </div>
                  </div>
                )}

                {propertiesTab === 'security' && (
                  <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                    {/* Permissions Section */}
                    <div className="space-y-4">
                      <h4 className="text-xs font-black uppercase tracking-widest text-slate-400 dark:text-slate-500 border-b border-slate-100 dark:border-slate-700 pb-2">{t('Document Permissions')}</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {[
                          { label: t('Printing'), value: metadata.permissions ? metadata.permissions.printing === 'Allowed' : true },
                          { label: t('Modifying'), value: metadata.permissions ? metadata.permissions.modifying === true : true },
                          { label: t('Copying'), value: metadata.permissions ? metadata.permissions.copying === true : true },
                          { label: t('Annotating'), value: metadata.permissions ? metadata.permissions.annotating === true : true },
                          { label: t('Form Filling'), value: metadata.permissions ? metadata.permissions.formFilling === true : true },
                          { label: t('Accessibility'), value: metadata.permissions ? metadata.permissions.accessibility === true : true },
                          { label: t('Document Assembly'), value: metadata.permissions ? metadata.permissions.documentAssembly === true : true }
                        ].map((perm, idx) => (
                          <div key={idx} className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-900/40 rounded-xl border border-slate-100 dark:border-slate-700/50">
                            <span className="text-xs font-bold text-slate-600 dark:text-slate-400">{perm.label}</span>
                            <div className="flex items-center gap-2">
                              {perm.value ? (
                                <CheckCircle2 size={16} className="text-emerald-500" />
                              ) : (
                                <XCircle size={16} className="text-rose-500" />
                              )}
                              <span className={`text-[10px] font-black uppercase tracking-tighter ${perm.value ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                                {perm.value ? t('Allowed') : t('Restricted')}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-4">
                      <h4 className="text-xs font-black uppercase tracking-widest text-slate-400 dark:text-slate-500 border-b border-slate-100 dark:border-slate-700 pb-2">{t('Security Method')}</h4>
                      <div className="flex items-center gap-3 p-4 bg-indigo-50 dark:bg-indigo-900/20 rounded-2xl border border-indigo-100 dark:border-indigo-800/50">
                        <div className={`p-2 rounded-lg ${metadata.info?.IsEncrypted === 'True' ? 'bg-amber-100 text-amber-600 dark:bg-amber-900/30' : 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30'}`}>
                          {metadata.info?.IsEncrypted === 'True' ? <EyeOff size={18} /> : <Eye size={18} />}
                        </div>
                        <div>
                          <p className="text-xs font-bold text-slate-800 dark:text-white">
                            {metadata.info?.IsEncrypted === 'True' ? t('Password Protected') : t('No Security')}
                          </p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400">
                            {metadata.info?.IsEncrypted === 'True' ? t('This document is encrypted and may require a password to modify.') : t('This document has no open password or restrictions.')}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {propertiesTab === 'health' && healthData && (
                  <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                    <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm relative overflow-hidden">
                      <div className={`absolute top-0 right-0 p-8 opacity-10 ${healthData.corruptionLevel === 'Healthy' ? 'text-emerald-500' :
                        healthData.corruptionLevel === 'Minor' ? 'text-amber-500' :
                          'text-rose-500'
                        }`}>
                        <Activity size={100} />
                      </div>

                      <div className="relative z-10">
                        <div className="flex items-center gap-3 mb-2">
                          <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Diagnosis Report</span>
                        </div>
                        <div className="flex items-center gap-4 mb-4">
                          <h2 className="text-3xl font-black text-slate-800 dark:text-white">
                            {healthData.corruptionLevel}
                          </h2>
                          <div className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${healthData.corruptionLevel === 'Healthy' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' :
                            healthData.corruptionLevel === 'Minor' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' :
                              'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400'
                            }`}>
                            {healthData.isValid ? 'Valid PDF' : 'Corrupted'}
                          </div>
                        </div>

                        <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed max-w-lg">
                          {healthData.corruptionLevel === 'Healthy' && "No structural issues detected. The PDF has a valid header, end-of-file marker, and readable XREF table."}
                          {healthData.corruptionLevel === 'Minor' && "Some minor irregularities found. The file structure is slightly damaged but likely readable."}
                          {healthData.corruptionLevel === 'Major' && "Significant structural damage detected. This file may not open in some viewers."}
                          {healthData.corruptionLevel === 'Critical' && "Severe corruption. The file header is missing or unreadable. Recovery recommended."}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">PDF Version</div>
                        <div className="text-xl font-black text-slate-800 dark:text-white font-mono">{healthData.version || 'Unknown'}</div>
                        <div className="text-[10px] text-slate-400 mt-1">{healthData.headerRaw || 'Header Missing'}</div>
                      </div>

                      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Object Count</div>
                        <div className="text-xl font-black text-slate-800 dark:text-white font-mono">{healthData.objectCount}</div>
                        <div className="text-[10px] text-slate-400 mt-1">{healthData.streamCount} Streams detected</div>
                      </div>

                      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Repairability</div>
                        <div className={`text-xl font-black ${healthData.repairability === 'High' ? 'text-emerald-500' :
                          healthData.repairability === 'Medium' ? 'text-amber-500' :
                            healthData.repairability === 'Low' ? 'text-rose-500' : 'text-slate-400'
                          }`}>{healthData.repairability}</div>
                        <div className="text-[10px] text-slate-400 mt-1">Based on damage type</div>
                      </div>

                      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">File Size</div>
                        <div className="text-xl font-black text-slate-800 dark:text-white">{formatFileSize(healthData.fileSize)}</div>
                        <div className="text-[10px] text-slate-400 mt-1">Raw bytes</div>
                      </div>
                    </div>

                    <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                      <div className="p-4 border-b border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50">
                        <h3 className="font-bold text-sm text-slate-800 dark:text-white">Internal Structure Map</h3>
                      </div>
                      <div className="divide-y divide-slate-100 dark:divide-slate-700">
                        <div className="flex items-center justify-between p-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                          <div className="flex items-center gap-3">
                            <div className={`w-2.5 h-2.5 rounded-full ${healthData.headerFound ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                            <div>
                              <div className="font-bold text-sm text-slate-700 dark:text-slate-200">PDF Header</div>
                              <div className="text-[10px] text-slate-500">Must start with %PDF-x.y</div>
                            </div>
                          </div>
                          <div className="font-mono text-xs text-slate-600 dark:text-slate-400">
                            {healthData.headerFound ? 'DETECTED' : 'MISSING'}
                          </div>
                        </div>

                        <div className="flex items-center justify-between p-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                          <div className="flex items-center gap-3">
                            <div className={`w-2.5 h-2.5 rounded-full ${healthData.xrefFound ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                            <div>
                              <div className="font-bold text-sm text-slate-700 dark:text-slate-200">XREF Table</div>
                              <div className="text-[10px] text-slate-500">Cross-reference table for object lookup</div>
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="font-mono text-xs text-slate-600 dark:text-slate-400">
                              {healthData.xrefFound ? 'DETECTED' : 'MISSING'}
                            </div>
                            <div className="text-[8px] text-slate-400 uppercase tracking-wider">{healthData.xrefType}</div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between p-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                          <div className="flex items-center gap-3">
                            <div className={`w-2.5 h-2.5 rounded-full ${healthData.eofFound ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                            <div>
                              <div className="font-bold text-sm text-slate-700 dark:text-slate-200">EOF Marker</div>
                              <div className="text-[10px] text-slate-500">%%EOF at end of file</div>
                            </div>
                          </div>
                          <div className="font-mono text-xs text-slate-600 dark:text-slate-400">
                            {healthData.eofFound ? 'DETECTED' : 'MISSING'}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {propertiesTab === 'stego' && stegoData && (
                  <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                    <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm relative overflow-hidden">
                      <div className={`absolute top-0 right-0 p-8 opacity-10 ${stegoData.overallRisk === 'low' ? 'text-emerald-500' :
                        stegoData.overallRisk === 'medium' ? 'text-amber-500' :
                          'text-rose-500'
                        }`}>
                        <Shield size={100} />
                      </div>

                      <div className="relative z-10">
                        <div className="flex items-center gap-3 mb-2">
                          <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Steganography Scan</span>
                        </div>
                        <div className="flex items-center gap-4 mb-4">
                          <h2 className="text-3xl font-black text-slate-800 dark:text-white uppercase">
                            {stegoData.overallRisk} {t('Risk')}
                          </h2>
                          <div className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${stegoData.overallRisk === 'low' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' :
                            stegoData.overallRisk === 'medium' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' :
                              'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400'
                            }`}>
                            {stegoData.findings.length === 0 ? t('Clean Scan') : `${stegoData.findings.length} ${t('Findings')}`}
                          </div>
                        </div>

                        <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed max-w-lg">
                          {stegoData.overallRisk === 'low' && "No significant steganographic patterns or hidden data areas were detected in this document."}
                          {stegoData.overallRisk === 'medium' && "Some suspicious structural anomalies or layout patterns were found that might indicate hidden information."}
                          {stegoData.overallRisk === 'high' && "Multiple high-confidence steganographic signatures or explicitly hidden data streams were detected."}
                        </p>
                      </div>
                    </div>

                    {stegoData.findings.length > 0 ? (
                      <div className="space-y-3">
                        <h4 className="text-xs font-black uppercase tracking-widest text-slate-400 dark:text-slate-500 pb-1">{t('Detection Details')}</h4>
                        {stegoData.findings.map((finding, idx) => (
                          <div key={idx} className="flex gap-4 p-4 bg-slate-50 dark:bg-slate-900/40 rounded-2xl border border-slate-100 dark:border-slate-700/50">
                            <div className={`mt-1 ${finding.severity === 'high' ? 'text-rose-500' : finding.severity === 'medium' ? 'text-amber-500' : 'text-blue-500'}`}>
                              {finding.severity === 'high' ? <AlertCircle size={20} /> : finding.severity === 'medium' ? <AlertTriangle size={20} /> : <Info size={20} />}
                            </div>
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                <span className="text-sm font-black text-slate-800 dark:text-white">{t(finding.description)}</span>
                                <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-md ${finding.severity === 'high' ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400' :
                                  finding.severity === 'medium' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' :
                                    'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
                                  }`}>
                                  {finding.severity}
                                </span>
                              </div>
                              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{t(finding.details)}</p>
                              {finding.location && (
                                <p className="text-[10px] font-bold text-indigo-500 dark:text-indigo-400 mt-2 uppercase tracking-tighter">
                                  {t('Location')}: {finding.location}
                                </p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center p-12 bg-slate-50 dark:bg-slate-900/20 rounded-3xl border-2 border-dashed border-slate-200 dark:border-slate-800">
                        <CheckCircle2 size={48} className="text-emerald-500 mb-4 opacity-50" />
                        <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">{t('No Hidden Data Detected')}</p>
                      </div>
                    )}
                  </div>
                )}

                {propertiesTab === 'stats' && (
                  <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                    {!statsData ? (
                      <div className="flex flex-col items-center justify-center p-12">
                        <Loader2 className="animate-spin text-indigo-500 mb-4" size={32} />
                        <p className="text-sm font-semibold text-slate-500">{t('Analyzing Document Statistics...')}</p>
                        <p className="text-xs text-slate-400 mt-1">{t('Scanning page content and dimensions')}</p>
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                          <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">{t('Total Pages')}</div>
                            <div className="text-2xl font-black text-slate-800 dark:text-white tabular-nums">{statsData.totalPages}</div>
                          </div>

                          <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">{t('Flattened / Rasterized')}</div>
                            <div className="flex items-baseline gap-2">
                              <span className="text-2xl font-black text-indigo-600 dark:text-indigo-400 tabular-nums">{statsData.rasterizedPages}</span>
                              <span className="text-xs font-bold text-slate-400">({statsData.rasterizedPercentage}%)</span>
                            </div>
                            <div className="text-[10px] text-slate-400 mt-1">{t('Pages with no selectable text')}</div>
                          </div>

                          <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">{t('Smallest Page')}</div>
                            <div className="text-sm font-bold text-slate-700 dark:text-slate-300">
                              {Math.round(statsData.minSize.width)} x {Math.round(statsData.minSize.height)} pt
                            </div>
                            <div className="text-[10px] text-slate-400 mt-1">Page {statsData.minSize.pageIndex + 1}</div>
                          </div>

                          <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">{t('Largest Page')}</div>
                            <div className="text-sm font-bold text-slate-700 dark:text-slate-300">
                              {Math.round(statsData.maxSize.width)} x {Math.round(statsData.maxSize.height)} pt
                            </div>
                            <div className="text-[10px] text-slate-400 mt-1">Page {statsData.maxSize.pageIndex + 1}</div>
                          </div>
                        </div>

                        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm">
                          <div className="p-4 border-b border-slate-100 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/50">
                            <h4 className="font-bold text-sm text-slate-800 dark:text-white uppercase tracking-wider">{t('Page Size Distribution')}</h4>
                          </div>
                          <div className="divide-y divide-slate-100 dark:divide-slate-700">
                            {Object.entries(statsData.pageSizes).map(([size, count], idx) => (
                              <div key={idx} className="flex items-center justify-between p-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                                <span className="text-sm font-mono text-slate-600 dark:text-slate-300">{size}</span>
                                <div className="flex items-center gap-3">
                                  <div className="h-1.5 bg-slate-100 dark:bg-slate-700 w-24 rounded-full overflow-hidden">
                                    <div
                                      className="h-full bg-indigo-500 rounded-full"
                                      style={{ width: `${((count as number) / statsData.totalPages) * 100}%` }}
                                    />
                                  </div>
                                  <span className="text-sm font-bold text-slate-800 dark:text-white w-8 text-right tabular-nums">{count as number}</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="p-4 bg-slate-50 dark:bg-slate-900/50 border-t border-slate-100 dark:border-slate-700 flex justify-end">
                <button
                  onClick={() => setShowMetadata(false)}
                  className="px-6 py-2 bg-slate-900 dark:bg-slate-700 text-white rounded-xl font-bold shadow-lg hover:scale-105 transition-all text-sm"
                >
                  {t('Close')}
                </button>
              </div>
            </div>
          </div>
        )
      }

      {/* Scroll Indicator Tooltip */}
      {
        isScrolling && !readerMode && (
          <div className="absolute right-8 top-1/2 -translate-y-1/2 z-[60] pointer-events-none animate-in fade-in zoom-in duration-200">
            <div className="bg-slate-900/80 backdrop-blur-md text-white px-4 py-2 rounded-lg shadow-xl font-bold text-sm tracking-wide border border-white/10 flex items-center justify-center min-w-[120px]">
              <span className="text-white/50 mr-2">{t('Page')}</span>
              <span className="font-mono tabular-nums w-[3ch] text-center">{displayedPage + 1}</span>
              <span className="text-white/40 mx-1">/</span>
              <span className="text-white/40 font-mono tabular-nums w-[3ch] text-center">{pages.length}</span>
            </div>
          </div>
        )
      }
      {/* Presentation Mode Overlay */}
      {
        isPresentationMode && (
          <div
            ref={presentationContainerRef}
            onMouseMove={handleMouseMove}
            className={`fixed inset-0 z-[200] bg-black flex flex-col items-center justify-center animate-in fade-in zoom-in-95 duration-500 overflow-hidden select-none ${showControls ? 'cursor-default' : 'cursor-none'}`}
          >
            <div className={`absolute top-6 left-6 right-6 z-[210] flex justify-between items-center pointer-events-none transition-all duration-500 ${showControls ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-8'}`}>
              <div className="flex items-center gap-3">
                <div className="bg-white/10 backdrop-blur-md px-6 py-2 rounded-full border border-white/10 flex items-center justify-center text-white/90 text-sm font-bold shadow-2xl min-w-[200px] pointer-events-auto gap-2">
                  <button
                    disabled={currentPage <= 0}
                    onClick={() => handlePresPageChange('prev')}
                    className="p-1.5 hover:bg-white/10 rounded-lg disabled:opacity-30 transition-all text-white/50 hover:text-white"
                    title={t('Previous Page')}
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <div className="flex items-center">
                    <span className="text-white/50 mr-2">{t('Page')}</span>
                    <div className="relative flex items-center justify-center">
                      <input
                        type="text"
                        value={pageInput}
                        onChange={(e) => setPageInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            const targetPage = parseInt(pageInput) - 1;
                            if (!isNaN(targetPage) && targetPage >= 0 && targetPage < pages.length) {
                              handlePresPageChange('none', targetPage);
                            }
                          }
                          e.stopPropagation();
                        }}
                        onMouseDown={(e) => e.stopPropagation()}
                        onFocus={(e) => e.target.select()}
                        className="w-10 bg-white/10 border border-white/20 rounded-lg px-2 py-0.5 text-center font-mono tabular-nums text-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 hover:bg-white/20 hover:border-white/40 transition-all text-sm cursor-text"
                      />
                    </div>
                    <span className="text-white/20 mx-2">/</span>
                    <span className="font-mono tabular-nums text-white/50 w-[3ch] text-center">{pages.length}</span>
                  </div>
                  <button
                    disabled={currentPage >= pages.length - 1}
                    onClick={() => handlePresPageChange('next')}
                    className="p-1.5 hover:bg-white/10 rounded-lg disabled:opacity-30 transition-all text-white/50 hover:text-white"
                    title={t('Next Page')}
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>

                <div className="bg-white/10 backdrop-blur-md p-1.5 rounded-full border border-white/10 flex items-center gap-1 shadow-2xl pointer-events-auto">
                  <button
                    onClick={() => setIsPresTimerEnabled(!isPresTimerEnabled)}
                    className={`p-2 rounded-full transition-all ${isPresTimerEnabled ? 'bg-indigo-500 text-white shadow-lg shadow-indigo-500/30' : 'text-white/70 hover:bg-white/10 hover:text-white'}`}
                    title={isPresTimerEnabled ? t('Pause Auto-Advance') : t('Start Auto-Advance')}
                  >
                    {isPresTimerEnabled ? <Pause size={18} /> : <Play size={18} />}
                  </button>
                  {isPresTimerEnabled && (
                    <>
                      <div className="h-4 w-px bg-white/10 mx-1" />
                      <button
                        onClick={() => setPresTimerMode(presTimerMode === 'sequential' ? 'random' : 'sequential')}
                        className={`p-2 rounded-full transition-all ${presTimerMode === 'random' ? 'text-indigo-400' : 'text-white/70'} hover:bg-white/10 hover:text-white`}
                        title={presTimerMode === 'random' ? t('Switch to Sequential') : t('Switch to Random')}
                      >
                        {presTimerMode === 'random' ? <Dices size={18} /> : <Timer size={18} />}
                      </button>
                      <div className="h-4 w-px bg-white/10 mx-1" />
                      <div className="flex items-center gap-1 select-none px-2 relative">
                        <select
                          value={presTimerSeconds}
                          onChange={(e) => setPresTimerSeconds(parseInt(e.target.value))}
                          className="bg-transparent text-white text-[11px] font-black outline-none cursor-pointer hover:text-indigo-400 transition-colors appearance-none pr-4"
                        >
                          {[2, 3, 5, 10, 15, 20, 30, 45, 60].map(s => (
                            <option key={s} value={s} className="bg-slate-900">{s}s</option>
                          ))}
                        </select>
                        <div className="absolute right-1 top-1/2 -translate-y-1/2 pointer-events-none text-white/40">
                          <ChevronDown size={10} />
                        </div>
                      </div>
                    </>
                  )}
                </div>

                <div className="bg-white/10 backdrop-blur-md p-1.5 rounded-full border border-white/10 flex items-center gap-2 shadow-2xl pointer-events-auto">
                  <div className="flex items-center gap-2 px-3 py-1 bg-white/5 rounded-full">
                    <Zap size={14} className="text-indigo-400" />
                    <select
                      value={presTransition}
                      onChange={(e) => setPresTransition(e.target.value as any)}
                      className="bg-transparent text-white text-[10px] font-black uppercase tracking-widest outline-none cursor-pointer pr-4 hover:text-indigo-300 transition-colors appearance-none"
                    >
                      <optgroup label="Standard" className="bg-slate-900 text-white">
                        {['fade', 'slide', 'zoom', 'flip', 'cube'].map(e => <option key={e} value={e}>{e}</option>)}
                      </optgroup>
                      <optgroup label="Dynamic" className="bg-slate-900 text-white">
                        {['shuffle', 'spin', 'bounce', 'reveal', 'glitch', 'skew'].map(e => <option key={e} value={e}>{e}</option>)}
                      </optgroup>
                      <optgroup label="3D & Space" className="bg-slate-900 text-white">
                        {['perspective', 'fly', 'stack', 'blur', 'spiral', 'elastic', 'fan', 'pulse'].map(e => <option key={e} value={e}>{e}</option>)}
                      </optgroup>
                      <optgroup label="New Effects" className="bg-slate-900 text-white">
                        {['wipe', 'door', 'iris', 'prism', 'scatter', 'ghost', 'pixelate', 'dissolve', 'flash', 'vortex', 'ripple', 'curtain', 'unfold', 'shrink', 'expand', 'swing', 'wobble', 'heartbeat', 'jello', 'tada'].map(e => <option key={e} value={e}>{e}</option>)}
                      </optgroup>
                    </select>
                  </div>
                </div>

                <div className="bg-white/10 backdrop-blur-md p-1 rounded-full border border-white/10 flex items-center gap-1 shadow-2xl pointer-events-auto">
                  <button
                    onClick={() => setPresentationScale(1.0)}
                    className="p-2 hover:bg-white/10 rounded-full text-white/70 hover:text-white transition-all"
                    title={t('Fit to Screen')}
                  >
                    <Scan size={18} />
                  </button>
                  <button
                    onClick={() => {
                      if (pages[currentPage]) {
                        const availableWidth = window.innerWidth * 0.95;
                        const p = pages[currentPage];
                        const baseScale = Math.min(availableWidth / p.view[2], (window.innerHeight * 0.9) / p.view[3]);
                        setPresentationScale((availableWidth / p.view[2]) / baseScale);
                      }
                    }}
                    className="p-2 hover:bg-white/10 rounded-full text-white/70 hover:text-white transition-all"
                    title={t('Fit to Width')}
                  >
                    <StretchHorizontal size={18} />
                  </button>
                  <div className="h-4 w-px bg-white/10 mx-1" />
                  <div className="relative flex items-center px-2 select-none">
                    <select
                      value={presentationScale}
                      onChange={(e) => setPresentationScale(parseFloat(e.target.value))}
                      className="bg-transparent text-[11px] font-black text-white/70 hover:text-white outline-none cursor-pointer appearance-none pr-4 transition-colors"
                    >
                      {![0.5, 0.75, 1.0, 1.25, 1.5, 2.0, 3.0].includes(presentationScale) && (
                        <option value={presentationScale} className="bg-slate-900">{Math.round(presentationScale * 100)}%</option>
                      )}
                      {[0.5, 0.75, 1.0, 1.25, 1.5, 2.0, 3.0].map(p => (
                        <option key={p} value={p} className="bg-slate-900">{Math.round(p * 100)}%</option>
                      ))}
                    </select>
                    <div className="absolute right-1 top-1/2 -translate-y-1/2 pointer-events-none text-white/40">
                      <ChevronDown size={10} />
                    </div>
                  </div>
                </div>

                <div className="bg-white/10 backdrop-blur-md p-1 rounded-full border border-white/10 flex items-center gap-1 shadow-2xl pointer-events-auto">
                  <button
                    onClick={toggleFullScreen}
                    className="p-2 hover:bg-white/10 rounded-full text-white/70 hover:text-white transition-all"
                    title={t('Toggle Fullscreen')}
                  >
                    {fullScreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
                  </button>
                </div>
              </div>

              <button
                onClick={() => {
                  setIsPresentationMode(false);
                  setPresentationScale(1.0);
                }}
                className="p-3 bg-white/10 hover:bg-rose-500 text-white rounded-full transition-all border border-white/10 group active:scale-95 pointer-events-auto shadow-2xl"
                title={t('Exit Presentation')}
              >
                <X size={24} className="group-hover:rotate-90 transition-transform" />
              </button>
            </div>

            {/* Laser Pointer Container */}
            <div className="relative w-full h-full flex items-center justify-center group/laser">
              <div
                className="absolute pointer-events-none w-8 h-8 border-2 border-rose-500/50 bg-rose-500/20 rounded-full blur-[2px] z-[205]"
                style={{
                  left: 'var(--mouse-x, 0)',
                  top: 'var(--mouse-y, 0)',
                  transform: 'translate(-50%, -50%)',
                }}
              />
              <div
                className="absolute pointer-events-none w-2 h-2 bg-rose-500 rounded-full z-[206] shadow-[0_0_10px_#f43f5e]"
                style={{
                  left: 'var(--mouse-x, 0)',
                  top: 'var(--mouse-y, 0)',
                  transform: 'translate(-50%, -50%)',
                }}
              />
              {/* Nav: Left */}
              <button
                disabled={currentPage <= 0 || isPresTransitioning}
                onClick={() => handlePresPageChange('prev')}
                className="absolute left-8 z-[210] p-6 bg-white/5 hover:bg-white/10 rounded-full text-white/20 hover:text-white transition-all opacity-0 group-hover/laser:opacity-100 disabled:opacity-0 active:scale-90 pointer-events-auto"
              >
                <ChevronLeft size={48} />
              </button>

              <div
                className={`max-w-[95vw] max-h-[90vh] shadow-[0_0_100px_rgba(255,255,255,0.15)] rounded-2xl overflow-auto transition-all duration-700 ease-in-out custom-scrollbar relative bg-white`}
                style={{
                  perspective: '1500px',
                  opacity: isPresTransitioning ? 0 : 1,
                  transformOrigin: presTransition === 'cube' ? (presDirection === 'next' ? 'right center' : 'left center') :
                    presTransition === 'fan' ? 'bottom center' : 'center center',
                  transform: isPresTransitioning
                    ? (presTransition === 'slide' ? `translateX(${presDirection === 'next' ? '300px' : '-300px'})` :
                      presTransition === 'zoom' ? 'scale(0.3) rotate(15deg)' :
                        presTransition === 'flip' ? 'rotateY(180deg) scale(0.8)' :
                          presTransition === 'cube' ? `rotateY(${presDirection === 'next' ? '-90deg' : '90deg'}) scale(0.8)` :
                            presTransition === 'shuffle' ? `translateX(${presDirection === 'next' ? '150%' : '-150%'}) rotate(${presDirection === 'next' ? '30deg' : '-30deg'}) scale(0.3)` :
                              presTransition === 'spin' ? 'rotate(360deg) scale(0)' :
                                presTransition === 'bounce' ? 'translateY(-100%) scale(0.5) rotate(10deg)' :
                                  presTransition === 'reveal' ? `scale(1.5) translateY(${presDirection === 'next' ? '-30%' : '30%'})` :
                                    presTransition === 'glitch' ? 'translate(10px, -10px) skew(5deg) scale(0.9)' :
                                      presTransition === 'skew' ? `skew(${presDirection === 'next' ? '20deg, 10deg' : '-20deg, -10deg'}) scale(0.7)` :
                                        presTransition === 'perspective' ? 'rotateX(45deg) rotateY(45deg) scale(0.5)' :
                                          presTransition === 'fly' ? `translateZ(-1000px) translateY(${presDirection === 'next' ? '-100vh' : '100vh'}) rotate(${presDirection === 'next' ? '45deg' : '-45deg'})` :
                                            presTransition === 'stack' ? 'translateY(100px) scale(0.8) translateZ(-200px)' :
                                              presTransition === 'blur' ? 'scale(1.1) blur(20px)' :
                                                presTransition === 'spiral' ? 'rotate(720deg) scale(0) blur(10px)' :
                                                  presTransition === 'elastic' ? 'scale(1.2) translateY(30px)' :
                                                    presTransition === 'fan' ? `rotate(${presDirection === 'next' ? '90deg' : '-90deg'})` :
                                                      presTransition === 'pulse' ? 'scale(1.1) rotate(2deg)' :
                                                        presTransition === 'wipe' ? `translateX(${presDirection === 'next' ? '100%' : '-100%'}) scale(0.95)` :
                                                          presTransition === 'door' ? 'rotateY(90deg) scale(0.5)' :
                                                            presTransition === 'iris' ? 'scale(0) perspective(1000px) rotateX(20deg)' :
                                                              presTransition === 'prism' ? `rotateY(${presDirection === 'next' ? '45deg' : '-45deg'}) translateZ(400px) scale(0.6)` :
                                                                presTransition === 'scatter' ? 'translate(100px, 100px) rotate(45deg) scale(0)' :
                                                                  presTransition === 'ghost' ? 'translateY(-50px) scale(0.9) brightness(2)' :
                                                                    presTransition === 'pixelate' ? 'blur(40px) contrast(0.5) scale(0.8)' :
                                                                      presTransition === 'dissolve' ? 'scale(1.1) blur(10px) contrast(0)' :
                                                                        presTransition === 'flash' ? 'brightness(5) scale(1.05)' :
                                                                          presTransition === 'vortex' ? 'rotate(-1080deg) scale(0)' :
                                                                            presTransition === 'ripple' ? 'scale(1.2) translateY(20px) rotate(2deg)' :
                                                                              presTransition === 'curtain' ? 'scaleX(0) scaleY(1.1)' :
                                                                                presTransition === 'unfold' ? 'rotateX(-90deg) translateZ(200px)' :
                                                                                  presTransition === 'shrink' ? 'scale(0.1)' :
                                                                                    presTransition === 'expand' ? 'scale(2)' :
                                                                                      presTransition === 'swing' ? 'rotate(15deg)' :
                                                                                        presTransition === 'wobble' ? 'translateX(-25%) rotate(-5deg)' :
                                                                                          presTransition === 'heartbeat' ? 'scale(1.15)' :
                                                                                            presTransition === 'jello' ? 'skewX(-12deg) skewY(-12deg)' :
                                                                                              presTransition === 'tada' ? 'scale(1.1) rotate(3deg)' :
                                                                                                'scale(0.95)')
                    : 'translateX(0) scale(1) rotate(0deg) rotateY(0deg) translateY(0) rotateX(0deg) translateZ(0) skew(0)',
                  filter: isPresTransitioning
                    ? (presTransition === 'glitch' ? 'hue-rotate(90deg) contrast(200%) saturate(200%)' :
                      presTransition === 'reveal' ? 'blur(30px) grayscale(100%)' :
                        presTransition === 'blur' ? 'blur(50px) brightness(1.5)' :
                          presTransition === 'spiral' ? 'hue-rotate(180deg) blur(20px)' :
                            presTransition === 'flash' ? 'brightness(10)' :
                              presTransition === 'pixelate' ? 'blur(20px) contrast(200%)' :
                                presTransition === 'dissolve' ? 'opacity(0) blur(20px)' :
                                  'blur(15px)')
                    : 'blur(0) hue-rotate(0deg) contrast(100%) saturate(100%)',
                  transitionTimingFunction: 'cubic-bezier(0.4, 0, 0.2, 1)'
                }}
              >
                {(() => {
                  const availableWidth = window.innerWidth * 0.95;
                  const availableHeight = window.innerHeight * 0.9;
                  const currentP = pages[currentPage];
                  const baseScale = currentP ? Math.min(availableWidth / currentP.view[2], availableHeight / currentP.view[3]) : 1.0;

                  return (
                    <div
                      className="p-10 flex items-center justify-center min-w-full min-h-full"
                      style={{ transformOrigin: 'center' }}
                    >
                      <PdfPage
                        page={pages[currentPage]}
                        pageIndex={currentPage}
                        scale={baseScale * presentationScale}
                        rotation={rotation}
                        isSigningMode={false}
                        isNightMode={false}
                        isGrayscale={false}
                        isInverted={isInverted}
                        signatureData={null}
                        pendingSignatures={[]}
                        onPageClick={() => { }}
                        onUpdatePending={() => { }}
                        onRemovePending={() => { }}
                        isReaderMode={false}
                        searchResults={[]}
                        isTextMode={false}
                        textAnnotations={[]}
                        onTextClick={() => { }}
                        onUpdateText={() => { }}
                        onRemoveText={() => { }}
                        selectedTextId={null}
                        onSelectText={() => { }}
                        editingTextId={null}
                        onEditText={() => { }}
                        pdfDoc={pdfDoc}
                      />
                    </div>
                  );
                })()}
              </div>

              {/* Nav: Right */}
              <button
                disabled={currentPage >= pages.length - 1 || isPresTransitioning}
                onClick={() => handlePresPageChange('next')}
                className="absolute right-8 z-[210] p-6 bg-white/5 hover:bg-white/10 rounded-full text-white/20 hover:text-white transition-all opacity-0 group-hover/laser:opacity-100 disabled:opacity-0 active:scale-90 pointer-events-auto"
              >
                <ChevronRight size={48} />
              </button>
            </div>

            {/* Quick Bar */}
            <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-white/5 backdrop-blur-xl p-2 rounded-2xl border border-white/10 opacity-0 hover:opacity-100 transition-opacity z-[210]">
              {pages.map((_, idx) => (
                <button
                  key={`pres-nav-${idx}`}
                  onClick={() => {
                    if (isPresTransitioning || idx === currentPage) return;
                    handlePresPageChange(idx > currentPage ? 'next' : 'prev', idx);
                  }}
                  className={`w-2 h-2 rounded-full transition-all pointer-events-auto ${currentPage === idx ? 'bg-indigo-500 w-8' : 'bg-white/20 hover:bg-white/40'}`}
                />
              ))}
            </div>
          </div>
        )
      }

      {
        showPasswordModal && (
          <PasswordPromptModal
            onConfirm={handlePasswordConfirm}
            onCancel={handlePasswordCancel}
            reason={passwordReason}
          />
        )
      }

      {
        showShortcutsHelp && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in duration-200" onClick={() => setShowShortcutsHelp(false)}>
            <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200 dark:border-slate-700 animate-in zoom-in-95 duration-200" onClick={e => e.stopPropagation()}>
              <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-800/50">
                <h3 className="font-bold text-lg text-slate-800 dark:text-white flex items-center gap-2">
                  <Keyboard className="text-indigo-500" size={20} />
                  {t('Keyboard Shortcuts')}
                </h3>
                <button onClick={() => setShowShortcutsHelp(false)} className="p-2 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400 transition-colors">
                  <X size={20} />
                </button>
              </div>
              <div className="p-6 space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-600 dark:text-slate-300">Zoom In</span>
                      <kbd className="px-2 py-1 bg-slate-100 dark:bg-slate-900 rounded-md text-xs font-mono border border-slate-200 dark:border-slate-700 text-slate-500 font-bold shadow-sm">+</kbd>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-600 dark:text-slate-300">Zoom Out</span>
                      <kbd className="px-2 py-1 bg-slate-100 dark:bg-slate-900 rounded-md text-xs font-mono border border-slate-200 dark:border-slate-700 text-slate-500 font-bold shadow-sm">-</kbd>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-600 dark:text-slate-300">Rotate</span>
                      <kbd className="px-2 py-1 bg-slate-100 dark:bg-slate-900 rounded-md text-xs font-mono border border-slate-200 dark:border-slate-700 text-slate-500 font-bold shadow-sm">R</kbd>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-600 dark:text-slate-300">Reset Zoom</span>
                      <kbd className="px-2 py-1 bg-slate-100 dark:bg-slate-900 rounded-md text-xs font-mono border border-slate-200 dark:border-slate-700 text-slate-500 font-bold shadow-sm">0</kbd>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-600 dark:text-slate-300">Next Page</span>
                      <kbd className="px-2 py-1 bg-slate-100 dark:bg-slate-900 rounded-md text-xs font-mono border border-slate-200 dark:border-slate-700 text-slate-500 font-bold shadow-sm">→</kbd>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-600 dark:text-slate-300">Prev Page</span>
                      <kbd className="px-2 py-1 bg-slate-100 dark:bg-slate-900 rounded-md text-xs font-mono border border-slate-200 dark:border-slate-700 text-slate-500 font-bold shadow-sm">←</kbd>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-600 dark:text-slate-300">Search</span>
                      <kbd className="px-2 py-1 bg-slate-100 dark:bg-slate-900 rounded-md text-xs font-mono border border-slate-200 dark:border-slate-700 text-slate-500 font-bold shadow-sm">F</kbd>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-600 dark:text-slate-300">Full Screen</span>
                      <div className="flex gap-1">
                        <kbd className="px-2 py-1 bg-slate-100 dark:bg-slate-900 rounded-md text-xs font-mono border border-slate-200 dark:border-slate-700 text-slate-500 font-bold shadow-sm">Shift</kbd>
                        <span className="self-center">+</span>
                        <kbd className="px-2 py-1 bg-slate-100 dark:bg-slate-900 rounded-md text-xs font-mono border border-slate-200 dark:border-slate-700 text-slate-500 font-bold shadow-sm">F</kbd>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-600 dark:text-slate-300">Close</span>
                      <kbd className="px-2 py-1 bg-slate-100 dark:bg-slate-900 rounded-md text-xs font-mono border border-slate-200 dark:border-slate-700 text-slate-500 font-bold shadow-sm">Esc</kbd>
                    </div>
                  </div>
                </div>
              </div>
              <div className="p-4 bg-slate-50 dark:bg-slate-900/50 border-t border-slate-100 dark:border-slate-800 text-center">
                <p className="text-xs text-slate-400">Press <kbd className="font-mono font-bold bg-white dark:bg-slate-800 px-1 rounded shadow-sm border border-slate-200 dark:border-slate-700">?</kbd> to toggle this menu anytime</p>
              </div>
            </div>
          </div>
        )
      }
      {/* Mobile Bottom Toolbar */}
    </div >
  );
};

// Memoized Text Controls Dialog with localized dragging for performance
const TextControlsDialog = React.memo(({
  selectedTextId,
  textToolConfig,
  setTextToolConfig,
  updateTextAnnotation,
  duplicateTextAnnotation,
  moveTextLayer,
  removeTextAnnotation,
  setIsTextMode,
  setSelectedTextId,
  t,
  NORMAL_FONTS,
  CURSIVE_FONTS
}: {
  selectedTextId: string;
  textToolConfig: any;
  setTextToolConfig: React.Dispatch<React.SetStateAction<any>>;
  updateTextAnnotation: (id: string, update: any) => void;
  duplicateTextAnnotation: (id: string) => void;
  moveTextLayer: (id: string, direction: 'front' | 'back') => void;
  removeTextAnnotation: (id: string) => void;
  setIsTextMode: (val: boolean) => void;
  setSelectedTextId: (id: string | null) => void;
  t: any;
  NORMAL_FONTS: string[];
  CURSIVE_FONTS: string[];
}) => {
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  useEffect(() => {
    let animationFrameId: number;

    const handleMouseMove = (e: MouseEvent) => {
      if (isDragging) {
        e.preventDefault();
        if (animationFrameId) cancelAnimationFrame(animationFrameId);

        animationFrameId = requestAnimationFrame(() => {
          setPosition({
            x: e.clientX - dragStart.x,
            y: e.clientY - dragStart.y
          });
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
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, dragStart]);

  return (
    <div
      className="absolute bg-white dark:bg-slate-800 rounded-2xl shadow-[0_10px_40px_rgba(0,0,0,0.15)] border border-slate-200 dark:border-slate-700 z-[100] w-72 animate-in fade-in zoom-in duration-200 backdrop-blur-xl bg-white/95 dark:bg-slate-800/95 overflow-hidden will-change-transform"
      style={{
        top: '90px',
        right: '24px',
        transform: `translate(${position.x}px, ${position.y}px)`,
      }}
    >
      {/* Header - Draggable Area */}
      <div
        className="flex items-center justify-between p-3 border-b border-slate-100 dark:border-slate-700 cursor-move bg-slate-50/50 dark:bg-slate-900/20 select-none"
        onMouseDown={(e) => {
          setIsDragging(true);
          setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y });
        }}
      >
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-purple-100 dark:bg-purple-900/30 rounded-lg flex items-center justify-center text-purple-600">
            <Type size={16} />
          </div>
          <h3 className="font-bold text-xs text-slate-800 dark:text-white uppercase tracking-tighter italic">
            {t('Text Controls')}
          </h3>
        </div>
        <button
          onClick={() => {
            setIsTextMode(false);
            setSelectedTextId(null);
          }}
          className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-full transition-colors text-slate-400"
        >
          <X size={16} />
        </button>
      </div>

      <div className="p-4 space-y-4 max-h-[75vh] overflow-y-auto custom-scrollbar">
        {/* Category 1: Typography */}
        <div className="space-y-3">
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => {
                const newBold = !textToolConfig.isBold;
                setTextToolConfig((p: any) => ({ ...p, isBold: newBold }));
                if (selectedTextId) updateTextAnnotation(selectedTextId, { isBold: newBold });
              }}
              className={`flex-1 py-1.5 rounded-lg border flex items-center justify-center transition-all ${textToolConfig.isBold ? 'bg-purple-600 border-purple-600 text-white shadow-sm' : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'}`}
              title={t('Bold')}
            >
              <Bold size={16} />
            </button>
            <button
              onClick={() => {
                const newItalic = !textToolConfig.isItalic;
                setTextToolConfig((p: any) => ({ ...p, isItalic: newItalic }));
                if (selectedTextId) updateTextAnnotation(selectedTextId, { isItalic: newItalic });
              }}
              className={`flex-1 py-1.5 rounded-lg border flex items-center justify-center transition-all ${textToolConfig.isItalic ? 'bg-purple-600 border-purple-600 text-white shadow-sm' : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'}`}
              title={t('Italic')}
            >
              <Italic size={16} />
            </button>
            <button
              onClick={() => {
                const newUnderline = !textToolConfig.isUnderline;
                setTextToolConfig((p: any) => ({ ...p, isUnderline: newUnderline }));
                if (selectedTextId) updateTextAnnotation(selectedTextId, { isUnderline: newUnderline });
              }}
              className={`flex-1 py-1.5 rounded-lg border flex items-center justify-center transition-all ${textToolConfig.isUnderline ? 'bg-purple-600 border-purple-600 text-white shadow-sm' : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'}`}
              title={t('Underline')}
            >
              <Underline size={16} />
            </button>
            <div className="flex items-center bg-slate-100 dark:bg-slate-800/50 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 ml-1">
              {(['left', 'center', 'right'] as const).map((align) => (
                <button
                  key={align}
                  onClick={() => {
                    setTextToolConfig((p: any) => ({ ...p, textAlign: align }));
                    if (selectedTextId) updateTextAnnotation(selectedTextId, { textAlign: align });
                  }}
                  className={`p-1.5 rounded-md flex items-center justify-center transition-all ${textToolConfig.textAlign === align ? 'bg-white dark:bg-slate-600 text-purple-600 shadow-sm' : 'text-slate-400 hover:text-slate-500'}`}
                >
                  {align === 'left' && <AlignLeft size={16} />}
                  {align === 'center' && <AlignCenter size={16} />}
                  {align === 'right' && <AlignRight size={16} />}
                </button>
              ))}
            </div>
          </div>

          <div className="relative">
            <select
              value={textToolConfig.fontFamily}
              onChange={(e) => {
                const newFont = e.target.value;
                setTextToolConfig((p: any) => ({ ...p, fontFamily: newFont }));
                if (selectedTextId) updateTextAnnotation(selectedTextId, { fontFamily: newFont });
              }}
              className="w-full bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 outline-none focus:ring-1 focus:ring-purple-500 transition-all cursor-pointer appearance-none"
            >
              <optgroup label={t('Regular Fonts')}>
                {NORMAL_FONTS.map(font => (
                  <option key={font} value={font} style={{ fontFamily: font }}>{font}</option>
                ))}
              </optgroup>
              <optgroup label={t('Handwriting Fonts')}>
                {CURSIVE_FONTS.map(font => (
                  <option key={font} value={font} style={{ fontFamily: font }}>{font}</option>
                ))}
              </optgroup>
            </select>
            <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
              <ChevronDown size={12} />
            </div>
          </div>
        </div>

        {/* Resizing and Spacing */}
        <div className="space-y-4 pt-1">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <div className="flex justify-between items-center px-0.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-tight">{t('Size')}</label>
                <span className="text-[10px] font-black text-purple-600">{textToolConfig.fontSize}px</span>
              </div>
              <input
                type="range" min="8" max="120" value={textToolConfig.fontSize}
                onChange={(e) => {
                  const newSize = parseInt(e.target.value);
                  setTextToolConfig((p: any) => ({ ...p, fontSize: newSize }));
                  if (selectedTextId) updateTextAnnotation(selectedTextId, { fontSize: newSize });
                }}
                className="w-full accent-purple-600 h-1 bg-slate-100 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer"
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between items-center px-0.5">
                <div className="flex items-center gap-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-tight">{t('Spacing')}</label>
                  <button
                    onClick={() => {
                      setTextToolConfig((p: any) => ({ ...p, letterSpacing: 0 }));
                      if (selectedTextId) updateTextAnnotation(selectedTextId, { letterSpacing: 0 });
                    }}
                    className="text-slate-300 hover:text-purple-500 transition-colors"
                    title={t('Reset')}
                  >
                    <RefreshCcw size={10} />
                  </button>
                </div>
                <span className="text-[10px] font-black text-slate-600 dark:text-slate-400">{textToolConfig.letterSpacing}px</span>
              </div>
              <input
                type="range" min="-2" max="10" step="0.5" value={textToolConfig.letterSpacing}
                onChange={(e) => {
                  const newSpacing = parseFloat(e.target.value);
                  setTextToolConfig((p: any) => ({ ...p, letterSpacing: newSpacing }));
                  if (selectedTextId) updateTextAnnotation(selectedTextId, { letterSpacing: newSpacing });
                }}
                className="w-full accent-slate-500 h-1 bg-slate-100 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <div className="flex justify-between items-center px-0.5">
                <div className="flex items-center gap-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-tight">{t('Opacity')}</label>
                  <button
                    onClick={() => {
                      setTextToolConfig((p: any) => ({ ...p, opacity: 1 }));
                      if (selectedTextId) updateTextAnnotation(selectedTextId, { opacity: 1 });
                    }}
                    className="text-slate-300 hover:text-purple-500 transition-colors"
                    title={t('Reset')}
                  >
                    <RefreshCcw size={10} />
                  </button>
                </div>
                <span className="text-[10px] font-black text-slate-600 dark:text-slate-400">{Math.round(textToolConfig.opacity * 100)}%</span>
              </div>
              <input
                type="range" min="0.1" max="1" step="0.1" value={textToolConfig.opacity}
                onChange={(e) => {
                  const newOpacity = parseFloat(e.target.value);
                  setTextToolConfig((p: any) => ({ ...p, opacity: newOpacity }));
                  if (selectedTextId) updateTextAnnotation(selectedTextId, { opacity: newOpacity });
                }}
                className="w-full h-1 bg-slate-100 dark:bg-slate-700 rounded-lg appearance-none accent-slate-500"
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between items-center px-0.5">
                <div className="flex items-center gap-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-tight">{t('Rotate')}</label>
                  <button
                    onClick={() => {
                      setTextToolConfig((p: any) => ({ ...p, rotation: 0 }));
                      if (selectedTextId) updateTextAnnotation(selectedTextId, { rotation: 0 });
                    }}
                    className="text-slate-300 hover:text-purple-500 transition-colors"
                    title={t('Reset')}
                  >
                    <RefreshCcw size={10} />
                  </button>
                </div>
                <span className="text-[10px] font-black text-slate-600 dark:text-slate-400">{textToolConfig.rotation}°</span>
              </div>
              <input
                type="range" min="-180" max="180" value={textToolConfig.rotation}
                onChange={(e) => {
                  const newRotation = parseInt(e.target.value);
                  setTextToolConfig((p: any) => ({ ...p, rotation: newRotation }));
                  if (selectedTextId) updateTextAnnotation(selectedTextId, { rotation: newRotation });
                }}
                className="w-full h-1 bg-slate-100 dark:bg-slate-700 rounded-lg appearance-none accent-slate-500"
              />
            </div>
          </div>
        </div>

        {/* Colors */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-700">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <span className="text-[9px] font-black text-slate-400 uppercase tracking-tight">{t('Text')}</span>
              <div className="flex items-center gap-2 px-2 py-1 bg-slate-50 dark:bg-slate-900/50 rounded-lg border border-slate-100 dark:border-slate-700">
                <input
                  type="color" value={textToolConfig.color}
                  onChange={(e) => {
                    const newColor = e.target.value;
                    setTextToolConfig((p: any) => ({ ...p, color: newColor }));
                    if (selectedTextId) updateTextAnnotation(selectedTextId, { color: newColor });
                  }}
                  className="w-5 h-5 rounded cursor-pointer border-none bg-transparent"
                />
                <span className="text-[9px] font-mono font-bold uppercase text-slate-500">{textToolConfig.color.slice(1)}</span>
              </div>
            </div>
            <div className="space-y-1">
              <span className="text-[9px] font-black text-slate-400 uppercase tracking-tight">{t('Highlight')}</span>
              <div className="flex items-center gap-2 px-2 py-1 bg-slate-50 dark:bg-slate-900/50 rounded-lg border border-slate-100 dark:border-slate-700">
                <input
                  type="color" value={textToolConfig.backgroundColor === 'transparent' ? '#ffffff' : textToolConfig.backgroundColor}
                  onChange={(e) => {
                    const newColor = e.target.value;
                    setTextToolConfig((p: any) => ({ ...p, backgroundColor: newColor }));
                    if (selectedTextId) updateTextAnnotation(selectedTextId, { backgroundColor: newColor });
                  }}
                  className="w-5 h-5 rounded cursor-pointer border-none bg-transparent"
                />
                <button
                  onClick={() => {
                    setTextToolConfig((p: any) => ({ ...p, backgroundColor: 'transparent' }));
                    if (selectedTextId) updateTextAnnotation(selectedTextId, { backgroundColor: 'transparent' });
                  }}
                  className={`p-1 transition-colors ${textToolConfig.backgroundColor === 'transparent' ? 'text-purple-600' : 'text-slate-300 hover:text-rose-500'}`}
                  title={t('Transparent')}
                >
                  <Droplet size={14} />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Layers & Actions */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-700 space-y-2">
          <div className="flex items-center gap-2">
            <button
              onClick={() => selectedTextId && duplicateTextAnnotation(selectedTextId)}
              className="flex-1 py-2 bg-slate-100 dark:bg-slate-700/50 rounded-lg text-slate-600 dark:text-slate-300 font-bold text-[10px] flex items-center justify-center gap-1.5 hover:bg-purple-100 hover:text-purple-600 dark:hover:bg-purple-900/30 transition-all border border-transparent hover:border-purple-200"
            >
              <Copy size={14} /> {t('Duplicate')}
            </button>
            <div className="flex items-center gap-0.5 bg-slate-100 dark:bg-slate-700/50 rounded-lg p-0.5 border border-slate-200 dark:border-slate-700">
              <button
                onClick={() => selectedTextId && moveTextLayer(selectedTextId, 'front')}
                title={t('Bring to Front')}
                className="p-1.5 hover:bg-white dark:hover:bg-slate-600 rounded text-slate-500 transition-all"
              >
                <ChevronUp size={16} />
              </button>
              <button
                onClick={() => selectedTextId && moveTextLayer(selectedTextId, 'back')}
                title={t('Send to Back')}
                className="p-1.5 hover:bg-white dark:hover:bg-slate-600 rounded text-slate-500 transition-all"
              >
                <ChevronDown size={16} />
              </button>
            </div>
          </div>

          <button
            onClick={() => selectedTextId && removeTextAnnotation(selectedTextId)}
            className="w-full py-2 bg-rose-50 text-rose-600 dark:bg-rose-900/10 dark:text-rose-400 rounded-lg font-bold uppercase tracking-widest text-[9px] hover:bg-rose-600 hover:text-white transition-all flex items-center justify-center gap-1.5 border border-rose-100 dark:border-rose-900/20"
          >
            <Trash2 size={14} />
            {t('Delete')}
          </button>
        </div>
      </div>
    </div>
  );
});

TextControlsDialog.displayName = 'TextControlsDialog';

const MeasureControlsDialog = React.memo(({
  isMeasureMode, setIsMeasureMode, measureType, setMeasureType, measureUnit, setMeasureUnit, measurements, setMeasurements, t
}: {
  isMeasureMode: boolean; setIsMeasureMode: (v: boolean) => void;
  measureType: MeasurementType; setMeasureType: (v: MeasurementType) => void;
  measureUnit: 'cm' | 'in' | 'mm' | 'pt'; setMeasureUnit: (v: 'cm' | 'in' | 'mm' | 'pt') => void;
  measurements: Measurement[]; setMeasurements: (m: Measurement[]) => void;
  t: any;
}) => {
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  useEffect(() => {
    let animationFrameId: number;
    const handleMouseMove = (e: MouseEvent) => {
      if (isDragging) {
        e.preventDefault();
        if (animationFrameId) cancelAnimationFrame(animationFrameId);
        animationFrameId = requestAnimationFrame(() => {
          setPosition({ x: e.clientX - dragStart.x, y: e.clientY - dragStart.y });
        });
      }
    };
    const handleMouseUp = () => setIsDragging(false);
    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, dragStart]);

  if (!isMeasureMode) return null;

  return (
    <div
      className="absolute bg-white dark:bg-slate-800 rounded-2xl shadow-[0_10px_40px_rgba(0,0,0,0.15)] border border-slate-200 dark:border-slate-700 z-[100] w-72 animate-in fade-in zoom-in duration-200 backdrop-blur-xl bg-white/95 dark:bg-slate-800/95 overflow-hidden will-change-transform"
      style={{
        top: '90px',
        right: '320px', // Offset from TextControls if both are open
        transform: `translate(${position.x}px, ${position.y}px)`,
      }}
    >
      <div
        className="flex items-center justify-between p-3 border-b border-slate-100 dark:border-slate-700 cursor-move bg-slate-50/50 dark:bg-slate-900/20 select-none"
        onMouseDown={(e) => {
          setIsDragging(true);
          setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y });
        }}
      >
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-emerald-100 dark:bg-emerald-900/30 rounded-lg flex items-center justify-center text-emerald-600">
            <Ruler size={16} />
          </div>
          <h3 className="font-bold text-xs text-slate-800 dark:text-white uppercase tracking-tighter italic">
            {t('Measure Controls')}
          </h3>
        </div>
        <button
          onClick={() => setIsMeasureMode(false)}
          className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-full transition-colors text-slate-400"
        >
          <X size={16} />
        </button>
      </div>

      <div className="p-4 space-y-4">
        <div className="space-y-2">
          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-tight">{t('Measurement Type')}</label>
          <div className="grid grid-cols-3 gap-1 bg-slate-100 dark:bg-slate-900/50 p-1 rounded-xl">
            {(['distance', 'perimeter', 'area'] as const).map((type) => (
              <button
                key={type}
                onClick={() => setMeasureType(type)}
                className={`py-2 rounded-lg text-[10px] font-black uppercase transition-all flex flex-col items-center gap-1 ${measureType === type ? 'bg-white dark:bg-slate-700 text-emerald-600 shadow-sm' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'}`}
              >
                {type === 'distance' && <Move size={14} />}
                {type === 'perimeter' && <RefreshCw size={14} />}
                {type === 'area' && <Maximize size={14} />}
                {t(type)}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-tight">{t('Units')}</label>
          <div className="grid grid-cols-4 gap-1">
            {(['cm', 'in', 'mm', 'pt'] as const).map((u) => (
              <button
                key={u}
                onClick={() => setMeasureUnit(u)}
                className={`py-1.5 rounded-lg border text-[11px] font-bold transition-all ${measureUnit === u ? 'bg-emerald-600 border-emerald-600 text-white shadow-md' : 'bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100'}`}
              >
                {u}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-700">
          <button
            onClick={() => setMeasurements([])}
            className="w-full py-2 bg-rose-50 text-rose-600 dark:bg-rose-900/10 dark:text-rose-400 rounded-lg font-bold uppercase tracking-widest text-[9px] hover:bg-rose-600 hover:text-white transition-all flex items-center justify-center gap-1.5 border border-rose-100 dark:border-rose-900/20"
          >
            <Trash2 size={14} />
            {t('Clear All Measurements')}
          </button>
        </div>

        <div className="p-3 bg-indigo-50 dark:bg-indigo-900/20 rounded-xl border border-indigo-100 dark:border-indigo-900/30">
          <p className="text-[10px] text-indigo-700 dark:text-indigo-300 leading-relaxed font-medium">
            <Sparkles size={12} className="inline mr-1 mb-0.5" />
            <strong>{t('How to use')}:</strong> {t('Click to add points. Double-click to complete. Measurements are calculated in PDF units (1pt = 1/72 inch).')}
          </p>
        </div>
      </div>
    </div>
  );
});

MeasureControlsDialog.displayName = 'MeasureControlsDialog';

export default ViewerTool;
