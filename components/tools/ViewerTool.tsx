import React, { useState, useEffect, useRef, useCallback } from 'react';
import { FileUploader } from '../FileUploader';
import { UploadedFile } from '../../types';
import { addSignatureToPdf } from '../../services/pdfService';
import * as pdfjsLib from 'pdfjs-dist';
import {
  ZoomIn, ZoomOut, RotateCw, RotateCcw, Printer,
  Trash2, Loader2, Maximize, Minimize, Columns, FileText,
  Search, List, ChevronLeft, ChevronRight, PenTool, Download,
  Check, X, Eye, EyeOff
} from 'lucide-react';

// Ensure worker is set
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://esm.sh/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';

interface PdfPageProps {
  page: any;
  scale: number;
  rotation: number;
  pageIndex: number;
  isSigningMode: boolean;
  onPageClick: (pageIndex: number, x: number, y: number, pageHeight: number) => void;
}

const PdfPage: React.FC<PdfPageProps> = ({ page, scale, rotation, pageIndex, isSigningMode, onPageClick }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const renderPage = async () => {
      if (!canvasRef.current || !page) return;

      const viewport = page.getViewport({ scale, rotation });
      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');

      if (!context) return;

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

    // We need to pass the raw viewport coordinates and let the parent/service handle logic
    // But importantly, we need PDF coordinates. 
    // PDF.js Viewport helps convert standard coords to PDF coords
    const viewport = page.getViewport({ scale, rotation });

    // PDF coordinates: [x, y] where y is from bottom (Cartesian), but input is from top-left (Image)
    // We will pass the standard Canvas X/Y and the Dimensions to the parent.
    // The service expects Bottom-Left X/Y. 

    // Let's normalize to PDF "User Space"
    const [pdfX, pdfY] = viewport.convertToPdfPoint(x, y);

    onPageClick(pageIndex, pdfX, pdfY, viewport.height);
  };

  return (
    <div
      className={`relative bg-white shadow-lg mx-auto transition-all duration-200 ${isSigningMode ? 'cursor-crosshair ring-2 ring-indigo-500 ring-offset-4' : ''}`}
      style={{ width: 'fit-content' }}
      onClick={handleClick}
    >
      <canvas ref={canvasRef} className="block" />
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-white/50 backdrop-blur-sm">
          <Loader2 className="animate-spin text-indigo-500" size={32} />
        </div>
      )}
      {/* Page Number Overlay (optional/reader mode) */}
      <div className="absolute bottom-2 right-2 bg-black/50 text-white text-[10px] px-2 py-1 rounded">
        {pageIndex + 1}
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

export const ViewerTool = () => {
  const [file, setFile] = useState<UploadedFile | null>(null);
  const [pdfDoc, setPdfDoc] = useState<any>(null);
  const [pages, setPages] = useState<any[]>([]);
  const [scale, setScale] = useState(1.0);
  const [rotation, setRotation] = useState(0);
  const [loading, setLoading] = useState(false);
  const [outline, setOutline] = useState<any[]>([]);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [fullScreen, setFullScreen] = useState(false);
  const [viewMode, setViewMode] = useState<'single' | 'double'>('single');
  const [readerMode, setReaderMode] = useState(false);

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
      const newBlob = new Blob([newPdfBytes], { type: 'application/pdf' });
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

  return (
    <div ref={containerRef} className={`flex flex-col h-[calc(100vh-8rem)] ${fullScreen ? 'fixed inset-0 h-screen z-50 bg-slate-900' : ''}`}>
      {!file ? (
        <div className="space-y-6">
          <div className="space-y-1">
            <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100">PDF Viewer</h2>
            <p className="text-slate-500 dark:text-slate-400">Advanced viewer with search, signature, and reader modes.</p>
          </div>
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 transition-colors">
            <FileUploader
              onFilesSelected={handleFileSelected}
              title="Click or drop PDF to view"
              subtitle="Open and read PDF files"
              allowMultiple={false}
            />
          </div>
        </div>
      ) : (
        <>
          {/* Toolbar */}
          {!readerMode && (
            <div className="bg-white border-b border-slate-200 p-2 flex items-center justify-between shadow-sm z-20 sticky top-0 gap-2 overflow-x-auto">

              {/* Left Controls */}
              <div className="flex items-center gap-2">
                <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className={`p-2 rounded-lg hover:bg-slate-100 ${isSidebarOpen ? 'bg-indigo-50 text-indigo-600' : 'text-slate-600'}`} title="Table of Contents">
                  <List size={20} />
                </button>
                <div className="h-6 w-px bg-slate-200"></div>
                <button onClick={() => setSearchResults([])} className="p-2 rounded-lg hover:bg-slate-100 text-slate-600 md:hidden" title="Search">
                  <Search size={20} onClick={() => setShowSearchBar(!showSearchBar)} />
                </button>
                {/* Desktop Search Bar */}
                <div className="hidden md:flex items-center bg-slate-100 rounded-lg px-2 py-1">
                  <Search size={16} className="text-slate-400" />
                  <input
                    type="text"
                    className="bg-transparent border-none outline-none text-sm w-32 px-2"
                    placeholder="Find..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                  />
                  {searchResults.length > 0 && (
                    <div className="flex items-center gap-1 text-xs text-slate-500 border-l border-slate-300 pl-2 ml-1">
                      <span>{currentResultIndex + 1}/{searchResults.length}</span>
                      <button onClick={prevMatch} className="hover:text-slate-800"><ChevronLeft size={14} /></button>
                      <button onClick={nextMatch} className="hover:text-slate-800"><ChevronRight size={14} /></button>
                    </div>
                  )}
                </div>
              </div>

              {/* Center Controls (Zoom/View) */}
              <div className="flex items-center gap-2 shrink-0">
                <div className="flex items-center bg-slate-100 rounded-lg p-1">
                  <button onClick={() => setScale(s => Math.max(0.5, s - 0.1))} className="p-1.5 hover:bg-white rounded text-slate-600"><ZoomOut size={16} /></button>
                  <span className="text-xs font-mono w-10 text-center">{Math.round(scale * 100)}%</span>
                  <button onClick={() => setScale(s => Math.min(3, s + 0.1))} className="p-1.5 hover:bg-white rounded text-slate-600"><ZoomIn size={16} /></button>
                </div>
                <div className="flex items-center bg-slate-100 rounded-lg p-1">
                  <button onClick={() => setRotation(r => (r - 90) % 360)} className="p-1.5 hover:bg-white rounded text-slate-600"><RotateCcw size={16} /></button>
                  <button onClick={() => setRotation(r => (r + 90) % 360)} className="p-1.5 hover:bg-white rounded text-slate-600"><RotateCw size={16} /></button>
                </div>
                <div className="flex items-center bg-slate-100 rounded-lg p-1">
                  <button
                    onClick={() => setViewMode(viewMode === 'single' ? 'double' : 'single')}
                    className={`p-1.5 rounded text-slate-600 ${viewMode === 'double' ? 'bg-white shadow-sm text-indigo-600' : 'hover:bg-white'}`}
                    title="Two Page View"
                  >
                    <Columns size={16} />
                  </button>
                </div>
              </div>

              {/* Right Controls */}
              <div className="flex items-center gap-2">
                <button
                  onClick={initiateSigning}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${isSigningMode ? 'bg-rose-100 text-rose-700' : 'bg-indigo-50 text-indigo-600 hover:bg-indigo-100'}`}
                >
                  <PenTool size={16} />
                  <span className="hidden sm:inline">{isSigningMode ? 'Cancel Sign' : 'Sign'}</span>
                </button>

                <button onClick={() => setReaderMode(true)} className="p-2 text-slate-600 hover:bg-slate-100 rounded-lg" title="Reader Mode">
                  <Eye size={20} />
                </button>

                <button onClick={toggleFullScreen} className="p-2 text-slate-600 hover:bg-slate-100 rounded-lg" title="Fullscreen">
                  {fullScreen ? <Minimize size={20} /> : <Maximize size={20} />}
                </button>

                <div className="h-6 w-px bg-slate-200"></div>

                <a
                  href={URL.createObjectURL(new Blob([file.file], { type: 'application/pdf' }))}
                  download={file.name}
                  className="p-2 text-slate-600 hover:bg-slate-100 rounded-lg"
                  title="Save & Open in Acrobat"
                >
                  <Download size={20} />
                </a>

                <button onClick={closeFile} className="p-2 text-red-500 hover:bg-red-50 rounded-lg">
                  <Trash2 size={20} />
                </button>
              </div>
            </div>
          )}

          {/* Mobile Search Bar Overlay */}
          {showSearchBar && (
            <div className="bg-white p-2 border-b border-slate-200 flex items-center gap-2 md:hidden">
              <input
                type="text"
                className="flex-1 bg-slate-100 rounded px-2 py-1 text-sm outline-none"
                placeholder="Find..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              />
              <button onClick={handleSearch} className="p-1 bg-indigo-600 text-white rounded"><Search size={16} /></button>
              {searchResults.length > 0 && (
                <div className="flex items-center gap-1">
                  <button onClick={prevMatch} className="p-1 bg-slate-200 rounded"><ChevronLeft size={16} /></button>
                  <button onClick={nextMatch} className="p-1 bg-slate-200 rounded"><ChevronRight size={16} /></button>
                </div>
              )}
            </div>
          )}

          {/* Main Content Area */}
          <div className="flex flex-1 overflow-hidden relative">

            {/* Sidebar ToC */}
            {isSidebarOpen && !readerMode && (
              <div className="w-64 bg-white border-r border-slate-200 overflow-y-auto shrink-0 hidden md:block">
                <div className="p-4 font-semibold text-slate-700 border-b border-slate-100">Contents</div>
                <div className="p-2">
                  {outline.length > 0 ? (
                    <ul className="space-y-1">
                      {outline.map((item: any, idx) => (
                        <li key={idx}>
                          <button className="text-left text-sm text-slate-600 hover:text-indigo-600 hover:bg-slate-50 w-full p-2 rounded truncate block">
                            {item.title}
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="text-sm text-slate-400 p-4 text-center italic">No outline found</div>
                  )}
                </div>
              </div>
            )}

            {/* PDF Viewer */}
            <div
              ref={scrollContainerRef}
              className={`flex-1 overflow-auto p-8 relative scroll-smooth ${readerMode ? 'bg-[#f8f5e6]' : 'bg-slate-200/50'}`}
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
                <div className="fixed top-24 left-1/2 -translate-x-1/2 z-40 bg-indigo-600 text-white px-6 py-2 rounded-full shadow-lg text-sm font-semibold animate-bounce">
                  Click anywhere on the document to place your signature
                </div>
              )}

              {loading ? (
                <div className="flex items-center justify-center h-full flex-col gap-4">
                  <Loader2 className="animate-spin text-indigo-500" size={48} />
                  <p className="text-slate-500">Rendering...</p>
                </div>
              ) : (
                <div className={`mx-auto ${viewMode === 'double' ? 'flex flex-wrap justify-center gap-4' : ''}`}>
                  {pages.map((page, index) => (
                    <div key={index} id={`pdf-page-${index}`} className={`${viewMode === 'double' ? 'w-auto' : ''} ${searchResults.some(r => r.pageIndex === index) ? 'ring-4 ring-yellow-400' : ''}`}>
                      <PdfPage
                        page={page}
                        scale={scale}
                        rotation={rotation}
                        pageIndex={index}
                        isSigningMode={isSigningMode}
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