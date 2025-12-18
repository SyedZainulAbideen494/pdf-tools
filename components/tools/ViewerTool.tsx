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

interface PdfPageProps {
  page: any;
  scale: number;
  rotation: number;
  pageIndex: number;
  isSigningMode: boolean;
  isNightMode: boolean;
  onPageClick: (pageIndex: number, x: number, y: number, pageHeight: number) => void;
}

const PdfPage: React.FC<PdfPageProps> = ({ page, scale, rotation, pageIndex, isSigningMode, isNightMode, onPageClick }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const transformRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);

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

  const handleClick = (e: React.MouseEvent) => {
    if (!isSigningMode || !canvasRef.current || !page) return;

    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const viewport = page.getViewport({ scale, rotation });
    const [pdfX, pdfY] = viewport.convertToPdfPoint(x, y);

    onPageClick(pageIndex, pdfX, pdfY, viewport.height);
  };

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
      onClick={handleClick}
    >
      <canvas ref={canvasRef} className="block transition-opacity duration-300" />
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm">
          <Loader2 className="animate-spin text-indigo-500" size={32} />
        </div>
      )}
      <div className="absolute bottom-3 right-3 bg-black/60 text-white text-[10px] px-2 py-1 rounded backdrop-blur-md opacity-0 hover:opacity-100 transition-opacity">
        Page {pageIndex + 1}
      </div>
    </div>
  );
};

// Signature Pad Modal
interface SignaturePadProps {
  onSave: (dataUrl: string) => void;
  onCancel: () => void;
}

const SignaturePad: React.FC<SignaturePadProps> = ({ onSave, onCancel }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas) {
      canvas.width = 500;
      canvas.height = 200;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.strokeStyle = 'black';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
      }
    }
  }, []);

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
    e.preventDefault(); // Prevent scrolling on touch
    const ctx = canvasRef.current?.getContext('2d');
    const pos = getPos(e);
    ctx?.lineTo(pos.x, pos.y);
    ctx?.stroke();
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const clear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    ctx?.clearRect(0, 0, canvas!.width, canvas!.height);
  };

  const handleSave = () => {
    if (canvasRef.current) {
      onSave(canvasRef.current.toDataURL('image/png'));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex justify-between items-center">
          <h3 className="font-bold text-lg text-slate-800">Create Signature</h3>
          <button onClick={onCancel} className="text-slate-400 hover:text-slate-600"><X size={20} /></button>
        </div>
        <div className="p-4 bg-slate-50">
          <div className="bg-white rounded-xl shadow-inner border border-slate-200 overflow-hidden">
            <canvas
              ref={canvasRef}
              className="w-full h-48 touch-none cursor-crosshair block"
              onMouseDown={startDrawing}
              onMouseMove={draw}
              onMouseUp={stopDrawing}
              onMouseLeave={stopDrawing}
              onTouchStart={startDrawing}
              onTouchMove={draw}
              onTouchEnd={stopDrawing}
            />
          </div>
          <p className="text-xs text-slate-400 mt-2 text-center">Draw your signature above</p>
        </div>
        <div className="p-4 border-t border-slate-100 flex justify-between">
          <button onClick={clear} className="text-slate-500 hover:text-red-500 text-sm font-medium px-4 py-2">Clear</button>
          <div className="flex gap-2">
            <button onClick={onCancel} className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50">Cancel</button>
            <button onClick={handleSave} className="px-4 py-2 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 font-medium">Create Signature</button>
          </div>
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

export const ViewerTool = () => {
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

  const placeSignature = async (pageIndex: number, x: number, y: number, pageHeight: number) => {
    if (!file || !signatureData) return;

    const confirmPlace = window.confirm("Place signature here and save document?");
    if (!confirmPlace) return;

    setLoading(true);
    setIsSigningMode(false);

    try {
      const newPdfBytes = await addSignatureToPdf(
        file.file,
        signatureData,
        pageIndex,
        x,
        y // PDF coordinates are usually bottom-left, but pdf-lib logic in service handles translation or expects PDF coords. 
        // Our updated service expects Bottom-Left X/Y. 
        // The Click event in PdfPage gives us PDF X/Y (converted via viewport).
        // viewport.convertToPdfPoint returns X from left, Y from BOTTOM. 
        // So we pass x, y directly.
      );

      // Create new file object
      const newBlob = new Blob([newPdfBytes as any], { type: 'application/pdf' });
      const newFileObj = new File([newBlob], `signed_${file.name}`, { type: 'application/pdf' });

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
          <div className="space-y-6 max-w-2xl w-full">
            <div className="space-y-1 text-center">
              <h2 className="text-3xl font-bold text-slate-800 dark:text-slate-100">PDF Viewer</h2>
              <p className="text-slate-500 dark:text-slate-400">Advanced viewer with search, signature, thumbnails, and night mode.</p>
            </div>
            <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 p-8 transition-colors font-sans">
              <FileUploader
                onFilesSelected={handleFileSelected}
                title="Click or drop PDF to view"
                subtitle="Open and read PDF files"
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

                <button
                  onClick={initiateSigning}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${isSigningMode ? 'bg-rose-500 text-white' : 'bg-indigo-600 text-white hover:bg-indigo-700'}`}
                >
                  <PenTool size={16} />
                  <span className="hidden lg:inline">{isSigningMode ? 'Cancel' : 'Sign'}</span>
                </button>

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
                <div className="fixed top-24 left-1/2 -translate-x-1/2 z-40 bg-rose-600 text-white px-6 py-2 rounded-full shadow-lg text-sm font-semibold animate-bounce">
                  Click on page to place signature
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
                        onPageClick={placeSignature}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Modals */}
          {showSignaturePad && (
            <SignaturePad
              onSave={handleSignatureCreated}
              onCancel={() => setShowSignaturePad(false)}
            />
          )}
        </>
      )}
    </div>
  );
};