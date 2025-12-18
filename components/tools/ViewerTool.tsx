import React, { useState, useEffect, useRef, useCallback } from 'react';
import { FileUploader } from '../FileUploader';
import { UploadedFile } from '../../types';
import { addSignatureToPdf } from '../../services/pdfService';
import * as pdfjsLib from 'pdfjs-dist';
import {
  ZoomIn, ZoomOut, RotateCw, RotateCcw, Printer,
  Trash2, Loader2, Maximize, Minimize, Columns, FileText,
  Search, List, ChevronLeft, ChevronRight, PenTool, Download,
  Check, X, Eye, EyeOff, Moon, ExternalLink
} from 'lucide-react';

// Ensure worker is set
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://esm.sh/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';

interface PendingSignature {
  pageIndex: number;
  pdfX: number; // Bottom-left X
  pdfY: number; // Bottom-left Y
  pdfWidth: number;
  pdfHeight: number;
  dataUrl: string;
}

interface PdfPageProps {
  page: any;
  scale: number;
  rotation: number;
  pageIndex: number;
  isSigningMode: boolean;
  isNightMode: boolean;
  signatureData: string | null;
  pendingSignature: PendingSignature | null;
  onPageClick: (pageIndex: number, x: number, y: number) => void;
  onUpdatePending: (update: Partial<PendingSignature>) => void;
}

const PdfPage: React.FC<PdfPageProps> = ({
  page, scale, rotation, pageIndex, isSigningMode, isNightMode, signatureData, pendingSignature,
  onPageClick, onUpdatePending
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const transformRef = useRef<HTMLDivElement>(null);
  const [isResizing, setIsResizing] = useState<string | null>(null);
  const [isMoving, setIsMoving] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [loading, setLoading] = useState(true);
  const [mousePos, setMousePos] = useState<{ x: number, y: number } | null>(null);

  useEffect(() => {
    const renderPage = async () => {
      if (!canvasRef.current || !page) return;

      const viewport = page.getViewport({ scale, rotation });
      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');

      if (!context) return;

      // Set canvas dimensions
      canvas.height = viewport.height;
      canvas.width = viewport.width;

      setLoading(true);
      try {
        await page.render({
          canvasContext: context,
          viewport: viewport
        }).promise;
      } catch (err) {
        console.error("Page render error:", err);
      } finally {
        setLoading(false);
      }
    };

    renderPage();
  }, [page, scale, rotation]);

  const handleMouseMove = (e: React.MouseEvent) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (isSigningMode) {
      setMousePos({ x, y });
    }

    if (isResizing && pendingSignature) {
      const viewport = page.getViewport({ scale, rotation });
      const [pdfX, pdfY] = viewport.convertToPdfPoint(x, y);
      const newWidth = Math.max(20, pdfX - pendingSignature.pdfX);
      const newHeight = newWidth * (pendingSignature.pdfHeight / pendingSignature.pdfWidth);
      onUpdatePending({ pdfWidth: newWidth, pdfHeight: newHeight });
    }

    if (isMoving && pendingSignature) {
      const viewport = page.getViewport({ scale, rotation });
      const [currentPdfX, currentPdfY] = viewport.convertToPdfPoint(x, y);
      const [startPdfX, startPdfY] = viewport.convertToPdfPoint(dragStart.x, dragStart.y);
      onUpdatePending({
        pdfX: pendingSignature.pdfX + (currentPdfX - startPdfX),
        pdfY: pendingSignature.pdfY + (currentPdfY - startPdfY)
      });
      setDragStart({ x, y });
    }
  };

  const handleClick = (e: React.MouseEvent) => {
    if (!isSigningMode || !canvasRef.current || !page) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const viewport = page.getViewport({ scale, rotation });
    const [pdfX, pdfY] = viewport.convertToPdfPoint(x, y);
    onPageClick(pageIndex, pdfX, pdfY);
  };

  const stopInteracting = () => {
    setIsResizing(null);
    setIsMoving(false);
  };

  let overlayStyles = {};
  if (pendingSignature && pendingSignature.pageIndex === pageIndex) {
    const viewport = page.getViewport({ scale, rotation });
    const [vx, vy] = viewport.convertToViewportPoint(pendingSignature.pdfX, pendingSignature.pdfY);
    overlayStyles = {
      left: vx,
      top: vy - (pendingSignature.pdfHeight * scale),
      width: pendingSignature.pdfWidth * scale,
      height: pendingSignature.pdfHeight * scale,
    };
  }

  return (
    <div
      ref={transformRef}
      id={`pdf-page-${pageIndex}`}
      data-page-index={pageIndex}
      className={`relative bg-white shadow-xl mx-auto transition-all duration-300 rounded-sm overflow-hidden ${isSigningMode ? 'cursor-crosshair ring-2 ring-indigo-500 ring-offset-4' : ''}`}
      style={{
        width: 'fit-content',
        filter: isNightMode ? 'invert(90%) hue-rotate(180deg) brightness(1.1) contrast(0.9)' : 'none'
      }}
      onMouseMove={handleMouseMove}
      onMouseUp={stopInteracting}
      onMouseLeave={() => { setMousePos(null); stopInteracting(); }}
      onClick={handleClick}
    >
      <canvas ref={canvasRef} className="block transition-opacity duration-300" />
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm">
          <Loader2 className="animate-spin text-indigo-500" size={32} />
        </div>
      )}

      {isSigningMode && mousePos && signatureData && (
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
            Click to Place
          </div>
        </div>
      )}

      {pendingSignature && pendingSignature.pageIndex === pageIndex && (
        <div
          className="absolute z-40 group select-none transition-shadow"
          style={{
            ...overlayStyles,
            cursor: isMoving ? 'grabbing' : 'grab',
            boxShadow: isMoving || isResizing ? '0 0 0 2px #4f46e5, 0 20px 25px -5px rgb(0 0 0 / 0.1)' : '0 0 0 1px #4f46e5'
          }}
          onMouseDown={(e) => {
            e.stopPropagation();
            const rect = canvasRef.current?.getBoundingClientRect();
            if (rect) {
              setIsMoving(true);
              setDragStart({ x: e.clientX - rect.left, y: e.clientY - rect.top });
            }
          }}
        >
          <img src={pendingSignature.dataUrl} className="w-full h-full pointer-events-none" draggable={false} />
          <div
            className="absolute -right-2 -bottom-2 w-5 h-5 bg-white border-2 border-indigo-600 rounded-full cursor-nwse-resize shadow-md flex items-center justify-center hover:scale-125 transition-transform"
            onMouseDown={(e) => { e.stopPropagation(); e.preventDefault(); setIsResizing('br'); }}
          >
            <div className="w-1.5 h-1.5 bg-indigo-600 rounded-full" />
          </div>
          <div className="absolute -top-12 left-1/2 -translate-x-1/2 bg-slate-900/90 text-white text-[11px] px-3 py-1.5 rounded-lg whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-3 border border-slate-700 backdrop-blur-sm">
            <span>Drag to Move • Resize Handle →</span>
            <div className="w-[1px] h-3 bg-slate-700 mx-1" />
            <button
              onMouseDown={(e) => {
                e.stopPropagation();
                onPageClick(-1, 0, 0); // Simplified way to signal clear
              }}
              className="text-rose-400 hover:text-rose-300 flex items-center gap-1 font-bold"
            >
              <Trash2 size={14} /> Remove
            </button>
          </div>
        </div>
      )}

      <div className="absolute bottom-3 right-3 bg-black/60 text-white text-[10px] px-2 py-1 rounded backdrop-blur-md opacity-0 hover:opacity-100 transition-opacity">
        Page {pageIndex + 1}
      </div>
    </div>
  );
};

// Google Fonts for signatures
const SIGNATURE_FONTS = [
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

const SIGNATURE_COLORS = [
  { name: 'Black', value: '#0f172a' },
  { name: 'Royal Blue', value: '#2563eb' },
  { name: 'Deep Red', value: '#dc2626' }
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
}

const SignatureModal: React.FC<SignatureModalProps> = ({ onSave, onCancel, initialName = "" }) => {
  const [tab, setTab] = useState<'draw' | 'type' | 'upload'>('draw');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [typedName, setTypedName] = useState(initialName);
  const [selectedFont, setSelectedFont] = useState(SIGNATURE_FONTS[0]);
  const [selectedColor, setSelectedColor] = useState(SIGNATURE_COLORS[0].value);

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
      ctx.font = `60px "${selectedFont}", cursive`;
      ctx.fillStyle = selectedColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(typedName || "Signature", canvas.width / 2, canvas.height / 2);
      onSave(canvas.toDataURL('image/png'));
    }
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
      handleCreateFromText();
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-md p-4 animate-in fade-in duration-300">
      <FontLoader />
      <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden border border-slate-200 dark:border-slate-800 transition-all scale-in duration-300">
        <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-800/50">
          <div>
            <h3 className="font-bold text-xl text-slate-800 dark:text-white">Adopt Your Signature</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Choose how you want to sign your document</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex bg-slate-200 dark:bg-slate-800 p-1 rounded-full border border-slate-300 dark:border-slate-700">
              {SIGNATURE_COLORS.map(color => (
                <button
                  key={color.value}
                  onClick={() => setSelectedColor(color.value)}
                  title={color.name}
                  className={`w-8 h-8 rounded-full border-2 transition-all ${selectedColor === color.value ? 'scale-110 border-white shadow-lg z-10' : 'border-transparent opacity-60 hover:opacity-100'}`}
                  style={{ backgroundColor: color.value }}
                />
              ))}
            </div>
            <button onClick={onCancel} className="p-2 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400 transition-colors">
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="p-6">
          {/* Tabs */}
          <div className="flex p-1 bg-slate-100 dark:bg-slate-800 rounded-xl mb-6">
            <button
              onClick={() => setTab('draw')}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-semibold rounded-lg transition-all ${tab === 'draw' ? 'bg-white dark:bg-slate-700 shadow-sm text-indigo-600 dark:text-indigo-400' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
            >
              <PenTool size={18} /> Draw
            </button>
            <button
              onClick={() => setTab('type')}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-semibold rounded-lg transition-all ${tab === 'type' ? 'bg-white dark:bg-slate-700 shadow-sm text-indigo-600 dark:text-indigo-400' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
            >
              <FileText size={18} /> Type
            </button>
            <button
              onClick={() => setTab('upload')}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-semibold rounded-lg transition-all ${tab === 'upload' ? 'bg-white dark:bg-slate-700 shadow-sm text-indigo-600 dark:text-indigo-400' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
            >
              <Download size={18} /> Upload
            </button>
          </div>

          <div className="min-h-[260px] flex flex-col">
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
                    <button onClick={clear} className="bg-white/90 dark:bg-slate-800/90 shadow-lg p-2 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/30 transition-colors" title="Clear Canvas">
                      <Trash2 size={18} />
                    </button>
                  </div>
                </div>
                <p className="text-center text-xs text-slate-400 mt-4">Draw your signature in the area above</p>
              </div>
            )}

            {tab === 'type' && (
              <div className="space-y-6 flex-1">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-700 dark:text-slate-300">Your Name</label>
                  <input
                    type="text"
                    value={typedName}
                    onChange={(e) => setTypedName(e.target.value)}
                    placeholder="Enter your name..."
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all outline-none"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-700 dark:text-slate-300">Select Style</label>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                    {SIGNATURE_FONTS.map(font => (
                      <button
                        key={font}
                        onClick={() => setSelectedFont(font)}
                        style={{ fontFamily: font }}
                        className={`p-4 rounded-xl border-2 text-xl transition-all ${selectedFont === font ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-300' : 'border-slate-100 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200'}`}
                      >
                        {typedName || "Signature"}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tab === 'upload' && (
              <div className="flex-1 flex flex-col items-center justify-center border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-2xl bg-slate-50 dark:bg-slate-950 p-8">
                <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl shadow-xl mb-4 text-indigo-500">
                  <Download size={48} />
                </div>
                <h4 className="font-bold text-slate-800 dark:text-white mb-2">Upload Signature Image</h4>
                <p className="text-sm text-slate-500 dark:text-slate-400 text-center mb-6">PNG, JPG or SVG formats supported.<br />Transparency works best.</p>
                <label className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2.5 rounded-xl font-semibold cursor-pointer transition-all shadow-lg shadow-indigo-500/20 active:scale-95">
                  Select Image
                  <input type="file" className="hidden" accept="image/*" onChange={handleFileUpload} />
                </label>
              </div>
            )}
          </div>
        </div>

        <div className="p-6 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-3 bg-slate-50/50 dark:bg-slate-800/50">
          <button
            onClick={onCancel}
            className="px-6 py-2.5 rounded-xl text-slate-600 dark:text-slate-300 font-semibold hover:bg-slate-200 dark:hover:bg-slate-700 transition-all"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={tab === 'type' && !typedName}
            className={`px-8 py-2.5 rounded-xl bg-indigo-600 text-white font-bold transition-all shadow-lg shadow-indigo-500/25 hover:bg-indigo-700 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:pointer-events-none`}
          >
            Create & Adopt
          </button>
        </div>
      </div>
    </div>
  );
};

const Thumbnail: React.FC<{ page: any, pageIndex: number, isActive: boolean, onClick: (idx: number) => void }> = ({ page, pageIndex, isActive, onClick }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const renderThumbnail = async () => {
      if (!canvasRef.current || !page) return;
      const viewport = page.getViewport({ scale: 0.2 });
      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');
      if (!context) return;

      canvas.height = viewport.height;
      canvas.width = viewport.width;

      await page.render({ canvasContext: context, viewport }).promise;
    };
    renderThumbnail();
  }, [page]);

  return (
    <div
      onClick={() => onClick(pageIndex)}
      className={`p-2 cursor-pointer transition-all ${isActive ? 'bg-indigo-50 dark:bg-indigo-900/40 border-indigo-200' : 'hover:bg-slate-50 dark:hover:bg-slate-700/50 border-transparent'} border-l-4 mb-2`}
    >
      <div className="bg-white shadow-sm border border-slate-200 overflow-hidden rounded-sm flex justify-center">
        <canvas ref={canvasRef} className="max-w-full" />
      </div>
      <div className="text-[10px] text-center mt-1 text-slate-500 font-medium">Page {pageIndex + 1}</div>
    </div>
  );
};

export const ViewerTool = ({ initialSigning = false, hideHeader = false }: { initialSigning?: boolean, hideHeader?: boolean }) => {
  const [file, setFile] = useState<UploadedFile | null>(null);
  const [pdfDoc, setPdfDoc] = useState<any>(null);
  const [pages, setPages] = useState<any[]>([]);
  const [scale, setScale] = useState(1.0);
  const [rotation, setRotation] = useState(0);
  const [loading, setLoading] = useState(false);
  const [outline, setOutline] = useState<any[]>([]);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [sidebarTab, setSidebarTab] = useState<'outline' | 'thumbnails'>('thumbnails');
  const [fullScreen, setFullScreen] = useState(false);
  const [viewMode, setViewMode] = useState<'single' | 'double'>('single');
  const [readerMode, setReaderMode] = useState(false);
  const [isNightMode, setIsNightMode] = useState(false);

  // Pagination
  const [currentPage, setCurrentPage] = useState(0);
  const [pageInput, setPageInput] = useState('1');

  // Search
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<{ pageIndex: number, textStr: string }[]>([]);
  const [currentResultIndex, setCurrentResultIndex] = useState(0);
  const [isSearching, setIsSearching] = useState(false);
  const [showSearchBar, setShowSearchBar] = useState(false);

  // Signing
  const [isSigningMode, setIsSigningMode] = useState(false);
  const [showSignaturePad, setShowSignaturePad] = useState(false);
  const [signatureData, setSignatureData] = useState<string | null>(null);
  const [pendingSignature, setPendingSignature] = useState<PendingSignature | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Auto-track current page on scroll
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const handleScroll = () => {
      const pageElements = container.querySelectorAll('[data-page-index]');
      let mostVisiblePage = 0;
      let maxVisibleHeight = 0;

      pageElements.forEach((el: any) => {
        const rect = el.getBoundingClientRect();
        const containerRect = container.getBoundingClientRect();
        const visibleHeight = Math.min(rect.bottom, containerRect.bottom) - Math.max(rect.top, containerRect.top);

        if (visibleHeight > maxVisibleHeight) {
          maxVisibleHeight = visibleHeight;
          mostVisiblePage = parseInt(el.getAttribute('data-page-index') || '0');
        }
      });

      setCurrentPage(mostVisiblePage);
      setPageInput((mostVisiblePage + 1).toString());
    };

    container.addEventListener('scroll', handleScroll);
    return () => container.removeEventListener('scroll', handleScroll);
  }, [file, pages]);

  const handleFileSelected = async (files: UploadedFile[]) => {
    if (files.length > 0) {
      loadFile(files[0].file, files[0]);
    }
  };

  const loadFile = async (rawFile: File, meta: UploadedFile) => {
    setLoading(true);
    setFile(meta);
    setScale(1.0);
    setRotation(0);
    setPages([]);
    setOutline([]);
    setSearchResults([]);
    setSearchQuery('');

    try {
      const arrayBuffer = await rawFile.arrayBuffer();
      const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
      const pdf = await loadingTask.promise;
      setPdfDoc(pdf);

      // Load Pages
      const pagesPromises = [];
      for (let i = 1; i <= pdf.numPages; i++) {
        pagesPromises.push(pdf.getPage(i));
      }
      const loadedPages = await Promise.all(pagesPromises);
      setPages(loadedPages);

      // Load Outline
      const toc = await pdf.getOutline();
      setOutline(toc || []);

      if (initialSigning) {
        // We delay a tiny bit to ensure state settles
        setTimeout(() => {
          if (!signatureData) {
            setShowSignaturePad(true);
          } else {
            setIsSigningMode(true);
          }
        }, 100);
      }

    } catch (error) {
      console.error("Error loading PDF:", error);
      alert("Could not load PDF. It might be corrupted or encrypted.");
    } finally {
      setLoading(false);
    }
  };

  const toggleFullScreen = () => {
    if (!document.fullscreenElement) {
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

    const matches: { pageIndex: number, textStr: string }[] = [];

    // Simple search: check text content of each page
    for (let i = 0; i < pages.length; i++) {
      const textContent = await pages[i].getTextContent();
      const str = textContent.items.map((item: any) => item.str).join(' ');
      if (str.toLowerCase().includes(searchQuery.toLowerCase())) {
        matches.push({ pageIndex: i, textStr: str });
      }
    }

    setSearchResults(matches);
    setIsSearching(false);

    if (matches.length > 0) {
      scrollToPage(matches[0].pageIndex);
    }
  };

  const scrollToPage = (pageIndex: number) => {
    const element = document.getElementById(`pdf-page-${pageIndex}`);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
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
    const nextIndex = (currentResultIndex - 1 + searchResults.length) % searchResults.length;
    setCurrentResultIndex(nextIndex);
    scrollToPage(searchResults[nextIndex].pageIndex);
  };

  // Sign Logic
  const initiateSigning = () => {
    if (!signatureData) {
      setShowSignaturePad(true);
    } else {
      setIsSigningMode(!isSigningMode);
    }
  };

  const handleSignatureCreated = (data: string) => {
    setSignatureData(data);
    setShowSignaturePad(false);
    setIsSigningMode(true);
  };

  const placeSignature = async (pageIndex: number, x: number, y: number) => {
    if (pageIndex === -1) {
      setPendingSignature(null);
      return;
    }

    if (!file || !signatureData) return;

    // Set pending signature for UI adjustment instead of burning immediately
    setPendingSignature({
      pageIndex,
      pdfX: x - 100, // Offset to center on click
      pdfY: y - 50,
      pdfWidth: 200,
      pdfHeight: 100,
      dataUrl: signatureData
    });
    setIsSigningMode(false);
  };

  const burnSignature = async () => {
    if (!file || !pendingSignature) return;
    setLoading(true);
    const p = pendingSignature;
    setPendingSignature(null);

    try {
      const newPdfBytes = await addSignatureToPdf(
        file.file,
        p.dataUrl,
        p.pageIndex,
        p.pdfX,
        p.pdfY,
        p.pdfWidth,
        p.pdfHeight
      );

      const newBlob = new Blob([newPdfBytes as any], { type: 'application/pdf' });
      const newFileObj = new File([newBlob], `signed_${file.name}`, { type: 'application/pdf' });

      // Auto download the signed document
      const url = URL.createObjectURL(newBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `signed_${file.name}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      const newUploadedFile: UploadedFile = {
        ...file,
        file: newFileObj,
        size: (newFileObj.size / 1024 / 1024).toFixed(2) + ' MB'
      };
      await loadFile(newFileObj, newUploadedFile);
    } catch (e) {
      console.error(e);
      alert("Failed to sign document.");
    } finally {
      setLoading(false);
    }
  };

  const updatePendingSignature = (update: Partial<PendingSignature>) => {
    setPendingSignature(prev => prev ? { ...prev, ...update } : null);
  };

  const closeFile = () => {
    setFile(null);
    setPdfDoc(null);
    setPages([]);
    setOutline([]);
  };

  const handlePageScroll = (pageIdx: number) => {
    scrollToPage(pageIdx);
    setCurrentPage(pageIdx);
  };

  const jumpToPage = () => {
    const p = parseInt(pageInput);
    if (!isNaN(p) && p >= 1 && p <= pages.length) {
      handlePageScroll(p - 1);
    } else {
      setPageInput((currentPage + 1).toString());
    }
  };

  const handlePrint = () => {
    if (!file) return;
    const url = URL.createObjectURL(new Blob([file.file as any], { type: 'application/pdf' }));
    const iframe = document.createElement('iframe');
    iframe.style.display = 'none';
    iframe.src = url;
    document.body.appendChild(iframe);
    iframe.onload = () => {
      iframe.contentWindow?.print();
    };
  };

  const openInNativeViewer = () => {
    if (!file) return;
    const url = URL.createObjectURL(new Blob([file.file as any], { type: 'application/pdf' }));
    window.open(url, '_blank');
  };

  const copyAllText = async () => {
    if (!pdfDoc) return;
    setLoading(true);
    try {
      let fullText = '';
      for (let i = 0; i < pages.length; i++) {
        const textContent = await pages[i].getTextContent();
        fullText += textContent.items.map((item: any) => item.str).join(' ') + '\n\n';
      }
      await navigator.clipboard.writeText(fullText);
      alert("All text copied to clipboard!");
    } catch (e) {
      console.error(e);
      alert("Failed to copy text.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div ref={containerRef} className={`flex flex-col h-[calc(100vh-4rem)] ${fullScreen ? 'fixed inset-0 h-screen z-50 bg-slate-900' : ''}`}>
      {!file ? (
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="space-y-6 w-full">
            {!hideHeader && (
              <div className="space-y-1 text-center">
                <h2 className="text-3xl font-bold text-slate-800 dark:text-slate-100">{initialSigning ? 'Digital Sign PDF' : 'PDF Viewer'}</h2>
                <p className="text-slate-500 dark:text-slate-400">{initialSigning ? 'Add legally-binding signatures to your documents securely.' : 'Advanced viewer with search, signature, thumbnails, and night mode.'}</p>
              </div>
            )}
            <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 p-8 transition-colors font-sans">
              <FileUploader
                onFilesSelected={handleFileSelected}
                title={initialSigning ? "Upload PDF to sign" : "Click or drop PDF to view"}
                subtitle={initialSigning ? "Digitally sign and download" : "Open and read PDF files"}
                allowMultiple={false}
              />
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Toolbar */}
          {!readerMode && (
            <div className={`border-b px-4 py-2 flex items-center justify-between shadow-sm z-20 sticky top-0 gap-2 overflow-x-auto transition-colors ${isNightMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-200'}`}>

              {/* Left Controls */}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                  className={`p-2 rounded-lg transition-colors ${isSidebarOpen ? (isNightMode ? 'bg-indigo-900/50 text-indigo-400' : 'bg-indigo-50 text-indigo-600') : (isNightMode ? 'text-slate-400 hover:bg-slate-800' : 'text-slate-600 hover:bg-slate-100')}`}
                  title="Toggle Sidebar"
                >
                  <List size={20} />
                </button>
                <div className={`h-6 w-px ${isNightMode ? 'bg-slate-700' : 'bg-slate-200'}`}></div>

                {/* Page Navigation */}
                <div className={`flex items-center gap-1 px-2 py-1 rounded-lg ${isNightMode ? 'bg-slate-800' : 'bg-slate-100'}`}>
                  <input
                    type="text"
                    value={pageInput}
                    onChange={(e) => setPageInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && jumpToPage()}
                    className={`w-10 bg-transparent border-none text-center text-sm font-medium focus:outline-none ${isNightMode ? 'text-white' : 'text-slate-700'}`}
                  />
                  <span className={`text-xs ${isNightMode ? 'text-slate-500' : 'text-slate-400'}`}>/ {pages.length}</span>
                </div>

                <div className={`h-6 w-px ${isNightMode ? 'bg-slate-700' : 'bg-slate-200'}`}></div>

                {/* Desktop Search Bar */}
                <div className={`hidden md:flex items-center rounded-lg px-2 py-1 ${isNightMode ? 'bg-slate-800' : 'bg-slate-100'}`}>
                  <Search size={16} className={isNightMode ? 'text-slate-500' : 'text-slate-400'} />
                  <input
                    type="text"
                    className={`bg-transparent border-none outline-none text-sm w-32 px-2 ${isNightMode ? 'text-white' : 'text-slate-700'}`}
                    placeholder="Find..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                  />
                  {searchResults.length > 0 && (
                    <div className={`flex items-center gap-1 text-xs border-l pl-2 ml-1 ${isNightMode ? 'text-slate-400 border-slate-700' : 'text-slate-500 border-slate-300'}`}>
                      <span>{currentResultIndex + 1}/{searchResults.length}</span>
                      <button onClick={prevMatch} className="hover:text-indigo-400"><ChevronLeft size={14} /></button>
                      <button onClick={nextMatch} className="hover:text-indigo-400"><ChevronRight size={14} /></button>
                    </div>
                  )}
                </div>
              </div>

              {/* Center Controls (Zoom/View) */}
              <div className="flex items-center gap-2 shrink-0">
                <div className={`flex items-center rounded-lg p-1 ${isNightMode ? 'bg-slate-800' : 'bg-slate-100'}`}>
                  <button onClick={() => setScale(s => Math.max(0.5, s - 0.1))} className={`p-1.5 rounded transition-colors ${isNightMode ? 'hover:bg-slate-700 text-slate-400' : 'hover:bg-white text-slate-600'}`}><ZoomOut size={16} /></button>
                  <span className={`text-xs font-mono w-10 text-center ${isNightMode ? 'text-slate-300' : 'text-slate-700'}`}>{Math.round(scale * 100)}%</span>
                  <button onClick={() => setScale(s => Math.min(3, s + 0.1))} className={`p-1.5 rounded transition-colors ${isNightMode ? 'hover:bg-slate-700 text-slate-400' : 'hover:bg-white text-slate-600'}`}><ZoomIn size={16} /></button>
                </div>
                <div className={`flex items-center rounded-lg p-1 ${isNightMode ? 'bg-slate-800' : 'bg-slate-100'}`}>
                  <button onClick={() => setRotation(r => (r - 90) % 360)} className={`p-1.5 rounded transition-colors ${isNightMode ? 'hover:bg-slate-700 text-slate-400' : 'hover:bg-white text-slate-600'}`}><RotateCcw size={16} /></button>
                  <button onClick={() => setRotation(r => (r + 90) % 360)} className={`p-1.5 rounded transition-colors ${isNightMode ? 'hover:bg-slate-700 text-slate-400' : 'hover:bg-white text-slate-600'}`}><RotateCw size={16} /></button>
                </div>
                <div className={`flex items-center rounded-lg p-1 ${isNightMode ? 'bg-slate-800' : 'bg-slate-100'}`}>
                  <button
                    onClick={() => setViewMode(viewMode === 'single' ? 'double' : 'single')}
                    className={`p-1.5 rounded transition-colors ${viewMode === 'double' ? (isNightMode ? 'bg-slate-700 text-indigo-400' : 'bg-white shadow-sm text-indigo-600') : (isNightMode ? 'text-slate-400 hover:bg-slate-700' : 'text-slate-600 hover:bg-white')}`}
                    title="Two Page View"
                  >
                    <Columns size={16} />
                  </button>
                </div>
              </div>

              {/* Right Controls */}
              <div className="flex items-center gap-1 md:gap-2">
                <button
                  onClick={() => setIsNightMode(!isNightMode)}
                  className={`p-2 rounded-lg transition-colors ${isNightMode ? 'bg-amber-900/40 text-amber-400' : 'text-slate-600 hover:bg-slate-100'}`}
                  title="Night Mode"
                >
                  <Moon size={20} />
                </button>

                <button
                  onClick={copyAllText}
                  className={`p-2 rounded-lg transition-colors ${isNightMode ? 'text-slate-400 hover:bg-slate-800' : 'text-slate-600 hover:bg-slate-100'}`}
                  title="Copy All Text"
                >
                  <FileText size={20} />
                </button>

                <button
                  onClick={handlePrint}
                  className={`p-2 rounded-lg transition-colors ${isNightMode ? 'text-slate-400 hover:bg-slate-800' : 'text-slate-600 hover:bg-slate-100'}`}
                  title="Print"
                >
                  <Printer size={20} />
                </button>

                <button
                  onClick={openInNativeViewer}
                  className={`p-2 rounded-lg transition-colors ${isNightMode ? 'text-slate-400 hover:bg-slate-800' : 'text-slate-600 hover:bg-slate-100'}`}
                  title="Open in Browser View"
                >
                  <ExternalLink size={20} />
                </button>

                <div className={`h-6 w-px ${isNightMode ? 'bg-slate-700' : 'bg-slate-200'}`}></div>

                <div className="flex items-center gap-1 group">
                  <button
                    onClick={initiateSigning}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${isSigningMode ? 'bg-rose-500 text-white ring-4 ring-rose-500/20' : 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-md shadow-indigo-500/20'}`}
                  >
                    <PenTool size={16} />
                    <span className="hidden lg:inline">{isSigningMode ? 'Cancel' : 'Sign'}</span>
                  </button>
                  {signatureData && !isSigningMode && (
                    <button
                      onClick={() => setShowSignaturePad(true)}
                      className={`p-1.5 rounded-lg border transition-colors ${isNightMode ? 'border-slate-700 hover:bg-slate-800 text-slate-400' : 'border-slate-200 hover:bg-slate-50 text-slate-600'}`}
                      title="Change Signature"
                    >
                      <RotateCw size={16} />
                    </button>
                  )}
                </div>

                <button onClick={() => setReaderMode(true)} className={`p-2 rounded-lg transition-colors ${isNightMode ? 'text-slate-400 hover:bg-slate-800' : 'text-slate-600 hover:bg-slate-100'}`} title="Reader Mode">
                  <Eye size={20} />
                </button>


                <button onClick={toggleFullScreen} className={`p-2 rounded-lg transition-colors ${isNightMode ? 'text-slate-400 hover:bg-slate-800' : 'text-slate-600 hover:bg-slate-100'}`} title="Fullscreen">
                  {fullScreen ? <Minimize size={20} /> : <Maximize size={20} />}
                </button>

                <div className={`h-6 w-px ${isNightMode ? 'bg-slate-700' : 'bg-slate-200'}`}></div>

                <button onClick={closeFile} className="p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/30 rounded-lg transition-colors" title="Close Document">
                  <Trash2 size={20} />
                </button>
              </div>
            </div>
          )}

          {/* ... */}

          {/* Main Content Area */}
          <div className="flex flex-1 overflow-hidden relative">

            {/* Sidebar ToC / Thumbnails */}
            {isSidebarOpen && !readerMode && (
              <div className={`w-64 border-r flex flex-col shrink-0 hidden md:flex transition-colors ${isNightMode ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-200'}`}>
                <div className={`p-2 border-b flex gap-1 ${isNightMode ? 'border-slate-700' : 'border-slate-100'}`}>
                  <button
                    onClick={() => setSidebarTab('thumbnails')}
                    className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-colors ${sidebarTab === 'thumbnails' ? (isNightMode ? 'bg-slate-800 text-indigo-400' : 'bg-indigo-50 text-indigo-600') : (isNightMode ? 'text-slate-500' : 'text-slate-400')}`}
                  >
                    Thumbnails
                  </button>
                  <button
                    onClick={() => setSidebarTab('outline')}
                    className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-colors ${sidebarTab === 'outline' ? (isNightMode ? 'bg-slate-800 text-indigo-400' : 'bg-indigo-50 text-indigo-600') : (isNightMode ? 'text-slate-500' : 'text-slate-400')}`}
                  >
                    Outline
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto custom-scrollbar">
                  {sidebarTab === 'thumbnails' ? (
                    <div className="p-2">
                      {pages.map((p, idx) => (
                        <Thumbnail
                          key={idx}
                          page={p}
                          pageIndex={idx}
                          isActive={currentPage === idx}
                          onClick={handlePageScroll}
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="p-2">
                      {outline.length > 0 ? (
                        <ul className="space-y-1">
                          {outline.map((item: any, idx) => (
                            <li key={idx}>
                              <button className={`text-left text-sm w-full p-2 rounded truncate block transition-colors ${isNightMode ? 'text-slate-400 hover:text-indigo-400 hover:bg-slate-800' : 'text-slate-600 hover:text-indigo-600 hover:bg-slate-50'}`}>
                                {item.title}
                              </button>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <div className="text-sm text-slate-400 p-8 text-center italic">No outline found</div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* PDF Viewer */}
            <div
              ref={scrollContainerRef}
              className={`flex-1 overflow-auto p-4 md:p-8 relative scroll-smooth transition-colors ${readerMode ? 'bg-[#f8f5e6]' : (isNightMode ? 'bg-slate-950/95' : 'bg-slate-200/50')}`}
            >
              {readerMode && (
                <button
                  onClick={() => setReaderMode(false)}
                  className="fixed top-4 right-8 z-50 bg-black/70 text-white px-4 py-2 rounded-full text-sm font-medium hover:bg-black transition-colors flex items-center gap-2"
                >
                  <EyeOff size={16} /> Exit Reader
                </button>
              )}

              {isSigningMode && (
                <div className="fixed top-24 left-1/2 -translate-x-1/2 z-40 bg-indigo-600 text-white px-6 py-3 rounded-2xl shadow-2xl text-sm font-bold animate-bounce flex items-center gap-3 backdrop-blur-md bg-opacity-90 border border-indigo-400">
                  <div className="bg-white/20 p-1.5 rounded-lg">
                    <PenTool size={18} />
                  </div>
                  <span>Click on the document to place your signature</span>
                  <button
                    onClick={() => setIsSigningMode(false)}
                    className="ml-4 text-white/70 hover:text-white transition-colors"
                  >
                    <X size={18} />
                  </button>
                </div>
              )}

              {pendingSignature && (
                <div className="fixed top-24 left-1/2 -translate-x-1/2 z-50 bg-white dark:bg-slate-900 px-6 py-4 rounded-3xl shadow-2xl flex items-center gap-6 border-2 border-indigo-500 animate-in slide-in-from-top-4 duration-300">
                  <div className="flex flex-col">
                    <span className="text-sm font-bold text-slate-800 dark:text-white">Adjust Placement</span>
                    <span className="text-[10px] text-slate-500">Drag to move, use handles to resize</span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setPendingSignature(null)}
                      className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={burnSignature}
                      className="px-6 py-2 rounded-xl bg-indigo-600 text-white font-bold shadow-lg shadow-indigo-500/20 hover:bg-indigo-700 transition-colors flex items-center gap-2"
                    >
                      <Check size={18} /> Finalize Signature
                    </button>
                  </div>
                </div>
              )}

              {loading ? (
                <div className="flex items-center justify-center h-full flex-col gap-4">
                  <Loader2 className="animate-spin text-indigo-500" size={48} />
                  <p className={isNightMode ? 'text-slate-400' : 'text-slate-500'}>Processing...</p>
                </div>
              ) : (
                <div className={`mx-auto ${viewMode === 'double' ? 'flex flex-wrap justify-center gap-6' : 'space-y-6'}`}>
                  {pages.map((page, index) => (
                    <div key={index} className={`${viewMode === 'double' ? 'w-auto' : ''} ${searchResults.some(r => r.pageIndex === index) ? 'ring-4 ring-yellow-400 ring-offset-4 rounded-sm' : ''}`}>
                      <PdfPage
                        page={page}
                        scale={scale}
                        rotation={rotation}
                        pageIndex={index}
                        isSigningMode={isSigningMode}
                        isNightMode={isNightMode}
                        signatureData={signatureData}
                        pendingSignature={pendingSignature}
                        onPageClick={placeSignature}
                        onUpdatePending={updatePendingSignature}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Modals */}
          {showSignaturePad && (
            <SignatureModal
              onSave={handleSignatureCreated}
              onCancel={() => setShowSignaturePad(false)}
            />
          )}
        </>
      )}
    </div>
  );
};