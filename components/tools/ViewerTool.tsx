import React, { useState, useEffect, useRef, useCallback } from 'react';
import { FileUploader } from '../FileUploader';
import { UploadedFile } from '../../types';
import { addSignatureToPdf } from '../../services/pdfService';
import * as pdfjsLib from 'pdfjs-dist';
import {
  ZoomIn, ZoomOut, RotateCw, RotateCcw, Printer,
  Trash2, Loader2, Maximize, Minimize, Columns, FileText,
  Search, List, ChevronLeft, ChevronRight, PenTool, Download,
  Check, X, Eye, EyeOff, Moon, ExternalLink, Brush, Layout, Sparkles,
  BookOpen, RefreshCcw
} from 'lucide-react';
import HTMLFlipBook from 'react-pageflip';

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
  isReaderMode?: boolean;
}

const PdfPage = React.forwardRef<HTMLDivElement, PdfPageProps>(({
  page, scale, rotation, pageIndex, isSigningMode, isNightMode, signatureData, pendingSignature,
  onPageClick, onUpdatePending, isReaderMode
}, ref) => {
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

      setLoading(true);

      // Small delay for reader mode to ensure parent container dimensions are ready
      if (isReaderMode) {
        await new Promise(r => setTimeout(r, 150));
      }

      const viewport = page.getViewport({ scale, rotation });
      const canvas = canvasRef.current;
      if (!canvas) return; // Re-check after delay
      const context = canvas.getContext('2d');

      if (!context) return;

      // Set canvas dimensions
      canvas.height = viewport.height;
      canvas.width = viewport.width;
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
      ref={ref}
      id={`pdf-page-${pageIndex}`}
      data-page-index={pageIndex}
      className={`page relative bg-white transition-all duration-300 rounded-sm overflow-hidden ${!isReaderMode ? 'shadow-xl' : ''} ${isSigningMode ? 'cursor-crosshair ring-2 ring-indigo-500 ring-offset-4' : ''}`}
      style={{
        width: isReaderMode ? '100%' : 'fit-content',
        height: isReaderMode ? '100%' : 'auto',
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
});

PdfPage.displayName = 'PdfPage';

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
  const [columns, setColumns] = useState(1);
  const [readerMode, setReaderMode] = useState(false);
  const [isNightMode, setIsNightMode] = useState(false);

  useEffect(() => {
    if (readerMode) {
      setIsSidebarOpen(false);
    }
  }, [readerMode]);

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
  const [pageDimensions, setPageDimensions] = useState<{ width: number, height: number }>({ width: 595, height: 842 });
  const flipBookRef = useRef<any>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Auto-track current page on scroll
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container || readerMode) return;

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
  }, [file, pages, readerMode]);

  // Keyboard Navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't navigate if user is typing in an input
      if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') {
        return;
      }

      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        if (currentPage < pages.length - 1) {
          scrollToPage(currentPage + columns);
        }
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        if (currentPage > 0) {
          scrollToPage(currentPage - columns);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentPage, pages.length, readerMode]);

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

      if (loadedPages.length > 0) {
        const viewport = loadedPages[0].getViewport({ scale: 1 });
        setPageDimensions({ width: viewport.width, height: viewport.height });
      }

      // Load Outline
      const toc = await pdf.getOutline();
      setOutline(toc || []);

      if (initialSigning) {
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
    if (readerMode) {
      if (flipBookRef.current) {
        flipBookRef.current.pageFlip().flip(pageIndex);
      }
      return;
    }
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

    setPendingSignature({
      pageIndex,
      pdfX: x - 100,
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
      alert("Failed to burn signature into PDF.");
    } finally {
      setLoading(false);
    }
  };

  if (!file) {
    return (
      <div className="flex-1 flex flex-col items-center justify-start p-6 sm:p-12 pt-20 overflow-y-auto bg-slate-50/30 dark:bg-transparent transition-colors">
        <div className="w-full max-w-4xl space-y-12">
          {!hideHeader && (
            <div className="text-center space-y-3 font-sans">
              <h2 className="text-4xl font-black text-slate-800 dark:text-slate-100 tracking-tight">PDF Viewer & Signer</h2>
              <p className="text-slate-500 dark:text-slate-400 text-lg font-medium max-w-2xl mx-auto">
                {initialSigning
                  ? "Open any document and apply legally-binding signatures with ease."
                  : "Experience a premium reading experience with built-in search, night mode, and navigation."}
              </p>
            </div>
          )}

          <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] shadow-2xl shadow-indigo-100 dark:shadow-none border border-slate-100 dark:border-slate-700 p-8 sm:p-12 transition-all">
            <FileUploader
              onFilesSelected={handleFileSelected}
              title={initialSigning ? "Upload PDF to Sign" : "Upload PDF to View"}
              subtitle="Select the document you want to work with"
              allowMultiple={false}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 font-sans">
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center mb-4"><Columns size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">Sidebar Nav</h4>
              <p className="text-xs text-slate-400">Thumbnails and outline for quick jumping.</p>
            </div>
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-sky-50 text-sky-600 rounded-2xl flex items-center justify-center mb-4"><Search size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">Deep Search</h4>
              <p className="text-xs text-slate-400">Find any text instantly across all pages.</p>
            </div>
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mb-4"><Brush size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">Visual Sign</h4>
              <p className="text-xs text-slate-400">Adopt and place your signature anywhere.</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className={`flex flex-col flex-1 h-full min-h-0 bg-slate-100 dark:bg-slate-950 overflow-hidden font-sans ${isNightMode ? 'dark' : ''}`}>
      {/* Dynamic Toolbar */}
      <div className="h-14 sticky top-0 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 flex items-center justify-between px-4 z-50 shrink-0 shadow-sm">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setFile(null)}
            className="p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/30 rounded-lg transition-colors"
            title="Switch / Close File"
          >
            <Trash2 size={20} />
          </button>
          <div className="h-4 w-[1px] bg-slate-300 dark:bg-slate-700 mx-2 hidden sm:block"></div>
          <button
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className={`p-2 rounded-lg transition-colors ${isSidebarOpen ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-900/30' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
            title="Toggle Sidebar"
          >
            <Columns size={20} />
          </button>
          <div className="h-4 w-[1px] bg-slate-300 dark:bg-slate-700 mx-2 hidden sm:block"></div>

          <div className="flex items-center gap-3 bg-slate-100 dark:bg-slate-800 rounded-xl px-3 py-1.5 border border-slate-200 dark:border-slate-700">
            <button
              onClick={() => setScale(s => Math.max(0.2, s - 0.1))}
              className="text-slate-500 hover:text-indigo-600 transition-colors"
            >
              <ZoomOut size={16} />
            </button>
            <input
              type="range"
              min="0.2"
              max="3"
              step="0.1"
              value={scale}
              onChange={(e) => setScale(parseFloat(e.target.value))}
              className="w-24 sm:w-32 accent-indigo-600 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer"
            />
            <button
              onClick={() => setScale(s => Math.min(3, s + 0.1))}
              className="text-slate-500 hover:text-indigo-600 transition-colors"
            >
              <ZoomIn size={16} />
            </button>
            <div className="w-[1px] h-4 bg-slate-300 dark:bg-slate-700 mx-1"></div>
            <button
              onClick={() => setScale(1.0)}
              className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-[10px] font-black uppercase tracking-wider transition-all ${scale === 1 ? 'bg-indigo-600 text-white' : 'text-slate-500 hover:bg-white dark:hover:bg-slate-700'}`}
              title="Reset Zoom"
            >
              <RefreshCcw size={12} className={scale !== 1 ? 'animate-pulse' : ''} />
              {Math.round(scale * 100)}%
            </button>
          </div>
        </div>

        {/* Center: Pagination */}
        <div className="flex items-center gap-2">
          <button
            disabled={currentPage <= 0}
            onClick={() => scrollToPage(Math.max(0, currentPage - columns))}
            className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full disabled:opacity-30 transition-colors"
          >
            <ChevronLeft size={20} />
          </button>
          <div className="flex items-center gap-2 px-3 py-1 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
            <input
              type="text"
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  const p = parseInt(pageInput);
                  if (!isNaN(p) && p > 0 && p <= pages.length) scrollToPage(p - 1);
                }
              }}
              className="w-8 bg-transparent text-center text-sm font-bold text-indigo-600 focus:outline-none"
            />
            <span className="text-xs text-slate-400 font-bold">/</span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-bold">{pages.length}</span>
          </div>
          <button
            disabled={currentPage >= pages.length - 1}
            onClick={() => scrollToPage(Math.min(pages.length - 1, currentPage + columns))}
            className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full disabled:opacity-30 transition-colors"
          >
            <ChevronRight size={20} />
          </button>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-1 sm:gap-2">
          <button
            onClick={() => setShowSearchBar(!showSearchBar)}
            className={`p-2 rounded-lg transition-colors ${showSearchBar ? 'bg-sky-50 text-sky-600' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
            title="Search"
          >
            <Search size={20} />
          </button>

          <button
            onClick={() => setIsNightMode(!isNightMode)}
            className={`p-2 rounded-lg transition-colors ${isNightMode ? 'bg-amber-50 text-amber-600' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
            title="Night Mode"
          >
            <Moon size={20} />
          </button>

          <div className="h-4 w-[1px] bg-slate-300 dark:bg-slate-700 mx-1 hidden md:block"></div>

          <button
            onClick={initiateSigning}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all ${isSigningMode ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'}`}
          >
            <PenTool size={18} />
            <span className="hidden lg:inline">Sign</span>
          </button>

          <button
            onClick={() => window.print()}
            className="p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
            title="Print Document"
          >
            <Printer size={20} />
          </button>

          <button
            onClick={() => setReaderMode(!readerMode)}
            className={`p-2 rounded-lg transition-colors ${readerMode ? 'bg-indigo-50 text-indigo-600' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
            title="Reader Mode (Book View)"
          >
            <BookOpen size={20} />
          </button>

          {!readerMode && (
            <div className="flex bg-slate-100 dark:bg-slate-800 rounded-lg p-0.5 border border-slate-200 dark:border-slate-700 hidden sm:flex">
              <button
                onClick={() => setColumns(1)}
                className={`p-1.5 rounded-md transition-all ${columns === 1 ? 'bg-white dark:bg-slate-700 text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                title="Single Page"
              >
                <FileText size={16} />
              </button>
              <button
                onClick={() => setColumns(2)}
                className={`p-1.5 rounded-md transition-all ${columns === 2 ? 'bg-white dark:bg-slate-700 text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                title="Two Pages Side-by-Side"
              >
                <Columns size={16} />
              </button>
            </div>
          )}

          <button
            onClick={toggleFullScreen}
            className="p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
            title="Fullscreen"
          >
            {fullScreen ? <Minimize size={20} /> : <Maximize size={20} />}
          </button>
        </div>
      </div>

      {/* Floating Search Bar */}
      {showSearchBar && (
        <div className="absolute top-16 right-4 z-[60] animate-in fade-in slide-in-from-top-2">
          <div className="bg-white dark:bg-slate-800 shadow-2xl rounded-2xl p-2 border border-slate-200 dark:border-slate-700 flex items-center gap-2">
            <input
              autoFocus
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              placeholder="Find text..."
              className="px-4 py-2 bg-slate-100 dark:bg-slate-900 border-none focus:ring-0 rounded-xl text-sm w-48 sm:w-64 outline-none font-medium"
            />
            {searchResults.length > 0 && (
              <div className="flex items-center gap-1 border-l border-slate-200 dark:border-slate-700 pl-2">
                <span className="text-[10px] font-black text-slate-400 px-2">
                  {currentResultIndex + 1}/{searchResults.length}
                </span>
                <button onClick={prevMatch} className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg text-slate-500"><ChevronLeft size={16} /></button>
                <button onClick={nextMatch} className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg text-slate-500"><ChevronRight size={16} /></button>
              </div>
            )}
            <button
              onClick={handleSearch}
              className="p-2 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-colors"
            >
              {isSearching ? <Loader2 size={18} className="animate-spin" /> : <Search size={18} />}
            </button>
            <button onClick={() => setShowSearchBar(false)} className="p-2 text-slate-400 hover:text-rose-500"><X size={18} /></button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex overflow-hidden relative min-h-0">
        {/* Sidebar */}
        {isSidebarOpen && (
          <div className="w-64 bg-slate-50 dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col shrink-0 animate-in slide-in-from-left duration-300">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex gap-2">
              <button
                onClick={() => setSidebarTab('thumbnails')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-black uppercase tracking-widest transition-all ${sidebarTab === 'thumbnails' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'}`}
              >
                Pages
              </button>
              <button
                onClick={() => setSidebarTab('outline')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-black uppercase tracking-widest transition-all ${sidebarTab === 'outline' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'}`}
              >
                Outline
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
                      >
                        {item.title}
                      </button>
                    ))
                  ) : (
                    <div className="py-20 text-center space-y-3">
                      <List size={40} className="mx-auto text-slate-200 dark:text-slate-800" />
                      <p className="text-xs text-slate-400 font-bold uppercase tracking-widest">No Outline Found</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* PDF Viewport */}
        <div
          ref={scrollContainerRef}
          className={`flex-1 ${readerMode ? 'overflow-hidden' : 'overflow-auto scroll-smooth'} bg-slate-200/50 dark:bg-slate-950 p-4 sm:p-8`}
        >
          <div className={`${readerMode ? 'h-full flex items-center justify-center' : 'w-full min-w-fit pb-32'}`}>
            {readerMode ? (
              <div className="flex flex-col items-center justify-center h-full w-full animate-fade-in relative overflow-hidden">
                <div className="absolute inset-0 bg-indigo-500/5 dark:bg-indigo-500/10 blur-[100px] rounded-full pointer-events-none"></div>
                {/* @ts-ignore */}
                <HTMLFlipBook
                  width={Math.round((pageDimensions.width / pageDimensions.height) * 750 * scale)}
                  height={Math.round(750 * scale)}
                  size="fixed"
                  minWidth={315}
                  maxWidth={1200}
                  minHeight={400}
                  maxHeight={1600}
                  maxShadowOpacity={0.4}
                  showCover={true}
                  mobileScrollSupport={true}
                  className="mx-auto shadow-[0_20px_50px_rgba(0,0,0,0.5)]"
                  ref={flipBookRef}
                  onFlip={(e) => {
                    setCurrentPage(e.data);
                    setPageInput((e.data + 1).toString());
                  }}
                  style={{ backgroundColor: 'transparent' }}
                  usePortrait={false}
                  startZIndex={0}
                  autoSize={true}
                  clickEventForward={true}
                  useMouseEvents={true}
                  swipeDistance={30}
                  showPageCorners={true}
                  disableFlipByClick={false}
                >
                  {pages.map((p, idx) => (
                    <PdfPage
                      key={idx}
                      page={p}
                      pageIndex={idx}
                      scale={2} // Use constant high scale for reader mode quality
                      rotation={rotation}
                      isSigningMode={isSigningMode}
                      isNightMode={isNightMode}
                      signatureData={signatureData}
                      pendingSignature={pendingSignature}
                      onPageClick={placeSignature}
                      onUpdatePending={(update) => setPendingSignature(prev => prev ? { ...prev, ...update } : null)}
                      isReaderMode={true}
                    />
                  ))}
                </HTMLFlipBook>
              </div>
            ) : (
              <div
                className={`grid pb-32 mx-auto`}
                style={{
                  gridTemplateColumns: `repeat(${columns}, auto)`,
                  gap: '5rem',
                  justifyContent: 'center',
                  width: 'fit-content',
                  minWidth: '100%'
                }}
              >
                {pages.map((p, idx) => (
                  <div key={idx} className="flex justify-center min-w-0">
                    <PdfPage
                      page={p}
                      pageIndex={idx}
                      scale={scale}
                      rotation={rotation}
                      isSigningMode={isSigningMode}
                      isNightMode={isNightMode}
                      signatureData={signatureData}
                      pendingSignature={pendingSignature}
                      onPageClick={placeSignature}
                      onUpdatePending={(update) => setPendingSignature(prev => prev ? { ...prev, ...update } : null)}
                      isReaderMode={false}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Global Floating Action: Finish Signing */}
        {pendingSignature && (
          <div className="absolute bottom-8 left-1/2 -translate-x-1/2 animate-in slide-in-from-bottom-8 duration-500 z-[70]">
            <div className="bg-slate-900 text-white px-8 py-4 rounded-3xl shadow-2xl border border-slate-700 flex items-center gap-6 backdrop-blur-xl">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-indigo-600 rounded-full flex items-center justify-center animate-pulse">
                  <Check size={20} />
                </div>
                <div>
                  <p className="text-sm font-black">Signature Placed</p>
                  <p className="text-[10px] text-slate-400 uppercase font-black">Ready to certify document</p>
                </div>
              </div>
              <div className="h-8 w-[1px] bg-slate-700"></div>
              <div className="flex gap-3">
                <button
                  onClick={() => setPendingSignature(null)}
                  className="px-4 py-2 text-xs font-bold text-slate-400 hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={burnSignature}
                  className="px-6 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black shadow-lg shadow-indigo-600/30 transition-all flex items-center gap-2 group"
                >
                  CERTIFY & DOWNLOAD
                  <Download size={14} className="group-hover:translate-y-0.5 transition-transform" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Status Overlay */}
        {loading && (
          <div className="absolute inset-0 z-[80] flex items-center justify-center bg-white/40 dark:bg-black/40 backdrop-blur-[2px]">
            <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] shadow-2xl flex flex-col items-center gap-4 border border-slate-100 dark:border-slate-800">
              <div className="relative">
                <div className="absolute inset-0 bg-indigo-500 blur-xl opacity-20 animate-pulse"></div>
                <Loader2 size={48} className="animate-spin text-indigo-600 relative" />
              </div>
              <p className="font-black text-xs uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">Processing Document</p>
            </div>
          </div>
        )}
      </div>

      {showSignaturePad && (
        <SignatureModal
          onSave={handleSignatureCreated}
          onCancel={() => { setShowSignaturePad(false); setIsSigningMode(false); }}
        />
      )}
    </div>
  );
};