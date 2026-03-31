import React, { useState, useEffect } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import { FileUploader } from '../FileUploader';
import { ToolType, UploadedFile, MergeStatus } from '../../types';
import { splitPdf, splitPdfToMultiple, setPdfMetadata } from '../../services/pdfService';
import JSZip from 'jszip';
import { useTranslation } from 'react-i18next';
import { ShareButtons } from '../ShareButtons';
import { GoogleAd } from '../GoogleAd';
import { ToolInitialHeader } from '../ToolInitialHeader';
import { ProtectedDocumentModal } from '../ProtectedDocumentModal';
import { EncryptionWarningModal } from '../EncryptionWarningModal';
import { PDFDocument } from 'pdf-lib';
import {
  Download,
  Loader2,
  AlertCircle,
  Scissors,
  Trash2,
  Plus,
  ArrowRight,
  Split,
  Files,
  Maximize2,
  ChevronRight,
  Info,
  Check,
  LayoutGrid,
  CheckCircle2,
  Circle,
  X,
  ZoomIn,
  ZoomOut,
  RotateCw,
  Sparkles,
  RefreshCw,
  Layout
} from 'lucide-react';

// Set worker - use local worker for PWA support
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

interface PageRange {
  from: number;
  to: number;
}

enum SplitMode {
  RANGE = 'range',
  PAGES = 'pages',
  SIZE = 'size'
}

enum RangeMode {
  CUSTOM = 'custom',
  FIXED = 'fixed'
}

enum ExtractMode {
  ALL = 'all',
  SELECT = 'select'
}

interface PageItem {
  id: string;
  originalIndex: number;
  canvasUrl: string;
}

const PreviewModal: React.FC<{ file: File; pageIndex: number; onClose: () => void }> = ({ file, pageIndex, onClose }) => {
  const [scale, setScale] = useState(1.0);
  const [rendering, setRendering] = useState(false);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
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
          await pdfPage.render({ canvasContext: context, viewport }).promise;
        }
      } catch (error) {
        console.error("Error rendering preview:", error);
      } finally {
        setRendering(false);
      }
    };
    renderPage();
  }, [pdfPage, scale]);

  // Ctrl+Mouse Wheel Zoom
  const scrollContainerRef = React.useRef<HTMLDivElement>(null);
  useEffect(() => {
    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey) {
        e.preventDefault();
        const delta = e.deltaY > 0 ? -0.2 : 0.2;
        setScale(prevScale => Math.max(0.2, Math.min(3.0, prevScale + delta)));
      }
    };

    const container = scrollContainerRef.current;
    if (container) {
      container.addEventListener('wheel', handleWheel, { passive: false });
      return () => container.removeEventListener('wheel', handleWheel);
    }
  }, []);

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
              <button onClick={() => setScale(s => Math.max(0.2, s - 0.2))} className="p-2 hover:bg-white dark:hover:bg-slate-700 rounded-lg transition-colors text-slate-600 dark:text-slate-300"><ZoomOut size={18} /></button>
              <span className="px-3 flex items-center text-xs font-bold text-slate-600 dark:text-slate-300 min-w-[60px] justify-center">{Math.round(scale * 100)}%</span>
              <button onClick={() => setScale(s => Math.min(3.0, s + 0.2))} className="p-2 hover:bg-white dark:hover:bg-slate-700 rounded-lg transition-colors text-slate-600 dark:text-slate-300"><ZoomIn size={18} /></button>
            </div>
            <button onClick={onClose} className="p-2 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400 transition-colors"><X size={20} /></button>
          </div>
        </div>
        <div ref={scrollContainerRef} className="flex-1 overflow-auto p-8 bg-slate-100 dark:bg-slate-950 flex justify-center items-start">
          <div className="relative bg-white shadow-2xl rounded-sm overflow-hidden min-w-[200px] min-h-[200px] flex items-center justify-center">
            <canvas ref={canvasRef} className="block" />
            {rendering && (
              <div className="absolute inset-0 flex items-center justify-center bg-white/50 dark:bg-black/50 backdrop-blur-[1px]">
                <Loader2 className="animate-spin text-indigo-500" size={32} />
              </div>
            )}
            {!pdfPage && !rendering && <Loader2 className="animate-spin text-indigo-500" size={48} />}
          </div>
        </div>
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex justify-end bg-slate-50/50 dark:bg-slate-800/50">
          <button onClick={onClose} className="px-6 py-2 rounded-xl bg-indigo-600 text-white font-bold transition-all shadow-lg hover:bg-indigo-700">Close</button>
        </div>
      </div>
    </div>
  );
};

export const SplitTool = ({ initialFile = null, onSelectTool }: { initialFile?: UploadedFile | null, onSelectTool?: (tool: ToolType) => void }) => {
  const { t } = useTranslation();
  const [file, setFile] = useState<UploadedFile | null>(initialFile);
  const [totalPages, setTotalPages] = useState(0);
  const [pages, setPages] = useState<PageItem[]>([]);
  const [loadingThumbnails, setLoadingThumbnails] = useState(false);
  const [previewPage, setPreviewPage] = useState<PageItem | null>(null);
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);

  // Split Options State
  const [splitMode, setSplitMode] = useState<SplitMode>(SplitMode.RANGE);

  // Range Mode States
  const [rangeMode, setRangeMode] = useState<RangeMode>(RangeMode.CUSTOM);
  const [customRanges, setCustomRanges] = useState<PageRange[]>([{ from: 1, to: 1 }]);
  const [fixedRangeValue, setFixedRangeValue] = useState(1);

  // Pages Mode States
  const [extractMode, setExtractMode] = useState<ExtractMode>(ExtractMode.ALL);
  const [pagesToExtract, setPagesToExtract] = useState('');

  // Size Mode States
  const [targetSizeMb, setTargetSizeMb] = useState(10);

  const [mergeAll, setMergeAll] = useState(false);

  const [status, setStatus] = useState<MergeStatus>(MergeStatus.IDLE);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [zipResult, setZipResult] = useState(false);
  const [showProtectedModal, setShowProtectedModal] = useState(false);
  const [showEncryptedModal, setShowEncryptedModal] = useState(false);
  const [encryptedFileName, setEncryptedFileName] = useState('');
  const [encryptedFileType, setEncryptedFileType] = useState('');

  // Reset status when any relevant option changes to prevent stale download URLs
  useEffect(() => {
    if (status === MergeStatus.SUCCESS) {
      setStatus(MergeStatus.IDLE);
      setDownloadUrl(null);
      setZipResult(false);
    }
  }, [splitMode, rangeMode, customRanges, fixedRangeValue, extractMode, pagesToExtract, targetSizeMb, mergeAll]);

  useEffect(() => {
    if (file) {
      loadThumbnails();
    }
  }, [file]);

  const loadThumbnails = async () => {
    if (!file) return;
    setLoadingThumbnails(true);
    try {
      const buffer = await file.file.arrayBuffer();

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
        console.log("Blocking encrypted file:", file.name, { encryptionMethod });
        setEncryptedFileName(file.name);
        setEncryptedFileType(encryptionMethod);
        setShowEncryptedModal(true);

        setFile(null);
        setLoadingThumbnails(false);
        return;
      }

      setTotalPages(pdf.numPages);

      // Only load a subset of thumbnails if the file is huge, for Split tool maybe just first and last of selected ranges?
      // No, let's load all if it's reasonable, or just a few for preview.
      // Usually Split tools show 1st and last page of each range in the main view.
      const pageItems: PageItem[] = [];
      const renderLimit = Math.min(pdf.numPages, 100); // Increased limit as user wants Reorganize experience

      for (let i = 1; i <= renderLimit; i++) {
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: 0.3 });
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        if (context) {
          canvas.height = viewport.height;
          canvas.width = viewport.width;
          await page.render({ canvasContext: context, viewport }).promise;
          pageItems.push({
            id: i.toString(),
            originalIndex: i - 1,
            canvasUrl: canvas.toDataURL('image/jpeg', 0.8)
          });
        }
      }
      setPages(pageItems);

      // Default the first range to the whole PDF if it hasn't been set
      if (customRanges.length === 1 && customRanges[0].to === 1 && pdf.numPages > 1) {
        setCustomRanges([{ from: 1, to: pdf.numPages }]);
      }
    } catch (err: any) {
      console.error("Error loading thumbnails:", err);
      if (err.name === 'PasswordException' || err.message?.includes('password')) {
        setEncryptedFileName(file.name);
        setEncryptedFileType('Password Protected');
        setShowEncryptedModal(true);
        setFile(null);
      }
    } finally {
      setLoadingThumbnails(false);
    }
  };

  const handleFileSelected = (files: UploadedFile[]) => {
    if (files.length > 0) {
      setFile(files[0]);
      setStatus(MergeStatus.IDLE);
      setDownloadUrl(null);
      setError(null);
    }
  };

  const addRange = () => {
    const lastRange = customRanges[customRanges.length - 1];
    const nextStart = Math.min(lastRange.to + 1, totalPages);
    setCustomRanges([...customRanges, { from: nextStart, to: totalPages }]);
  };

  const removeRange = (index: number) => {
    if (customRanges.length <= 1) return;
    setCustomRanges(customRanges.filter((_, i) => i !== index));
  };

  const updateRange = (index: number, field: keyof PageRange, value: string) => {
    const num = parseInt(value) || 0;
    const newRanges = [...customRanges];
    newRanges[index] = { ...newRanges[index], [field]: num };
    setCustomRanges(newRanges);
  };

  const togglePageSelection = (index: number) => {
    let newSelection = [...selectedIndices];
    if (newSelection.includes(index)) {
      newSelection = newSelection.filter(i => i !== index);
    } else {
      newSelection.push(index);
    }
    newSelection.sort((a, b) => a - b);
    setSelectedIndices(newSelection);

    // Sync with pagesToExtract string
    if (splitMode === SplitMode.PAGES && extractMode === ExtractMode.SELECT) {
      // Basic grouping: 1, 2, 3 -> 1-3
      const groups: string[] = [];
      if (newSelection.length > 0) {
        let start = newSelection[0] + 1;
        let prev = start;
        for (let i = 1; i <= newSelection.length; i++) {
          const current = (newSelection[i] ?? -10) + 1;
          if (current !== prev + 1) {
            groups.push(start === prev ? `${start}` : `${start}-${prev}`);
            start = current;
          }
          prev = current;
        }
      }
      setPagesToExtract(groups.join(', '));
    }

    // In Range mode, update active range
    if (splitMode === SplitMode.RANGE && rangeMode === RangeMode.CUSTOM) {
      const activeIdx = customRanges.length - 1;
      const newRanges = [...customRanges];
      // Logic: if current range from is unset or clicking again
      // simplified: just toggle start/end
      if (newRanges[activeIdx].from === 1 && newRanges[activeIdx].to === 1) {
        newRanges[activeIdx].from = index + 1;
        newRanges[activeIdx].to = index + 1;
      } else {
        // determine if we should set from or to based on distance?
        // Let's just set 'to' if clicked page > from
        if (index + 1 > newRanges[activeIdx].from) {
          newRanges[activeIdx].to = index + 1;
        } else {
          newRanges[activeIdx].from = index + 1;
        }
      }
      setCustomRanges(newRanges);
    }
  };

  const handleSplit = async () => {
    if (!file) return;

    // Validation for empty selections
    if (splitMode === SplitMode.PAGES && extractMode === ExtractMode.SELECT && !pagesToExtract.trim()) {
      setError("Please specify the pages you want to extract (e.g. 1-5, 8).");
      return;
    }

    if (splitMode === SplitMode.RANGE && rangeMode === RangeMode.CUSTOM && customRanges.length === 0) {
      setError("Please add at least one range.");
      return;
    }

    setStatus(MergeStatus.PROCESSING);
    setError(null);

    try {
      // Build range string based on configuration
      let rangeParts: string[] = [];
      if (splitMode === SplitMode.RANGE) {
        if (rangeMode === RangeMode.CUSTOM) {
          rangeParts = customRanges.map(r => `${r.from}-${r.to}`);
        } else {
          // Fixed ranges: e.g. every 2 pages
          for (let i = 1; i <= totalPages; i += fixedRangeValue) {
            const end = Math.min(i + fixedRangeValue - 1, totalPages);
            rangeParts.push(`${i}-${end}`);
          }
        }
      } else if (splitMode === SplitMode.PAGES) {
        if (extractMode === ExtractMode.ALL) {
          rangeParts = Array.from({ length: totalPages }, (_, i) => (i + 1).toString());
        } else {
          const rawParts = pagesToExtract.split(',').map(p => p.trim()).filter(p => p.length > 0);
          if (!mergeAll) {
            // Explode ranges into individual pages for "separate files" mode
            rangeParts = [];
            rawParts.forEach(part => {
              if (part.includes('-')) {
                const [start, end] = part.split('-').map(n => parseInt(n));
                if (!isNaN(start) && !isNaN(end)) {
                  const s = Math.min(start, end);
                  const e = Math.max(start, end);
                  for (let i = s; i <= e; i++) rangeParts.push(i.toString());
                } else {
                  rangeParts.push(part);
                }
              } else {
                rangeParts.push(part);
              }
            });
          } else {
            rangeParts = rawParts;
          }
        }
      } else if (splitMode === SplitMode.SIZE) {
        const avgPageSize = file.file.size / totalPages;
        const pagesPerSplit = Math.max(1, Math.floor((targetSizeMb * 1024 * 1024) / avgPageSize));
        for (let i = 1; i <= totalPages; i += pagesPerSplit) {
          const end = Math.min(i + pagesPerSplit - 1, totalPages);
          rangeParts.push(`${i}-${end}`);
        }
      }

      const rangeStr = rangeParts.join(', ');

      if (mergeAll) {
        const splitBytes = await splitPdf(file.file, rangeStr);
        const tempFile = new File([splitBytes as any], 'temp.pdf', { type: 'application/pdf' });
        const bytesWithProducer = await setPdfMetadata(tempFile, { producer: 'CraniumIT - PDF Tools', creator: 'CraniumIT - PDF Tools' });
        const blob = new Blob([bytesWithProducer], { type: 'application/pdf' });
        setDownloadUrl(URL.createObjectURL(blob));
        setZipResult(false);
      } else {
        // Multiple files -> ZIP
        const results = await splitPdfToMultiple(file.file, rangeStr);
        if (results.length === 0) {
          setError("No valid pages found in your selection.");
          setStatus(MergeStatus.ERROR);
          return;
        }

        if (results.length === 1) {
          const tempFile = new File([results[0].data as any], 'temp.pdf', { type: 'application/pdf' });
          const bytesWithProducer = await setPdfMetadata(tempFile, { producer: 'CraniumIT - PDF Tools', creator: 'CraniumIT - PDF Tools' });
          const blob = new Blob([bytesWithProducer], { type: 'application/pdf' });
          setDownloadUrl(URL.createObjectURL(blob));
          setZipResult(false);
        } else {
          const zip = new JSZip();
          for (const res of results) {
            const tempFile = new File([res.data as any], 'temp.pdf', { type: 'application/pdf' });
            const bytesWithProducer = await setPdfMetadata(tempFile, { producer: 'CraniumIT - PDF Tools', creator: 'CraniumIT - PDF Tools' });
            zip.file(res.name, bytesWithProducer);
          }
          const zipBlob = await zip.generateAsync({ type: 'blob' });
          setDownloadUrl(URL.createObjectURL(zipBlob));
          setZipResult(true);
        }
      }

      setStatus(MergeStatus.SUCCESS);
    } catch (err) {
      console.error(err);
      setError("Failed to split PDF. Please verify your selected pages and ranges.");
      setStatus(MergeStatus.ERROR);
    }
  };

  const reset = () => {
    setFile(null);
    setPages([]);
    setSelectedIndices([]);
    setCustomRanges([{ from: 1, to: 1 }]);
    setPagesToExtract('');
    setExtractMode(ExtractMode.ALL);
    setSplitMode(SplitMode.RANGE);
    setRangeMode(RangeMode.CUSTOM);
    setStatus(MergeStatus.IDLE);
    setDownloadUrl(null);
    setZipResult(false);
    setError(null);
  };

  if (!file) {
    return (
      <div className="flex-1 flex flex-col items-center justify-start p-6 sm:p-12 pt-20 overflow-y-auto bg-slate-50/30 dark:bg-transparent transition-colors">
        <div className="w-full max-w-4xl space-y-12">
          <ToolInitialHeader
            title={t("Split PDF")}
            subtitle={t("Extract specific pages or separate your entire document into individual PDF files with ease.")}
            icon={Split}
          />

          {onSelectTool && (
            <div className="flex justify-center mb-6 -mt-8">
              <button
                onClick={() => onSelectTool(ToolType.SPLIT_MOBILE)}
                className="flex items-center gap-2 px-4 py-2 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-xl text-xs font-black uppercase tracking-widest border border-indigo-100 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-all shadow-sm"
              >
                <Layout size={16} />
                {t("Switch to mobile version")}
              </button>
            </div>
          )}

          <div className="flex justify-center -mt-6">
            <ShareButtons title={t("Split PDF Pages Online - Fast & Private")} />
          </div>

          <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] shadow-2xl shadow-indigo-100 dark:shadow-none border border-slate-100 dark:border-slate-700 p-8 sm:p-12 transition-all">
            <FileUploader
              onFilesSelected={handleFileSelected}
              title={t("Upload your PDF")}
              subtitle={t("Select the document you want to split")}
              allowMultiple={false}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 rounded-2xl flex items-center justify-center mb-4"><Split size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t("Split by Range")}</h4>
              <p className="text-xs text-slate-400 dark:text-slate-500">{t("Extract custom page groups into new files.")}</p>
            </div>
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-sky-50 dark:bg-sky-900/40 text-sky-600 dark:text-sky-400 rounded-2xl flex items-center justify-center mb-4"><Files size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t("Every Page")}</h4>
              <p className="text-xs text-slate-400 dark:text-slate-500">{t("Turn every single page into its own PDF.")}</p>
            </div>
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-emerald-50 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 rounded-2xl flex items-center justify-center mb-4"><LayoutGrid size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t("Split by Size")}</h4>
              <p className="text-xs text-slate-400 dark:text-slate-500">{t("Separate files based on target megabytes.")}</p>
            </div>
          </div>

          {/* TECHNOLOGY BEHIND THE MAGIC SECTION */}
          <div className="mt-12 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <div className="relative p-8 rounded-[2.5rem] bg-gradient-to-br from-indigo-50/50 to-sky-50/50 dark:from-indigo-900/10 dark:to-sky-900/10 border border-indigo-100 dark:border-indigo-800 overflow-hidden shadow-sm">
              <div className="absolute -right-8 -bottom-8 opacity-[0.03] dark:opacity-[0.05] pointer-events-none">
                <Split size={200} />
              </div>

              <div className="relative z-10 space-y-8">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 bg-white dark:bg-slate-800 rounded-2xl flex items-center justify-center shadow-sm border border-slate-100 dark:border-slate-800">
                    <Split size={28} className="text-indigo-600 dark:text-indigo-400" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">{t('split_info.title')}</h2>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest leading-none mt-1">{t('split_info.subtitle')}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                  <div className="space-y-5">
                    <div className="flex items-center gap-2">
                      <div className="w-10 h-10 bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 rounded-xl flex items-center justify-center shrink-0 shadow-sm">
                        <RefreshCw size={20} />
                      </div>
                      <h3 className="font-black text-xl text-slate-800 dark:text-white">{t('split_info.what_title')}</h3>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed font-bold">
                      {t('split_info.what_desc')}
                    </p>
                    <ul className="space-y-3">
                      {[1, 2, 3, 4].map((i) => (
                        <li key={i} className="flex items-start gap-3 group">
                          <div className="mt-1.5 w-2 h-2 rounded-full bg-indigo-500 group-hover:scale-125 transition-transform shrink-0 shadow-sm shadow-indigo-500/20" />
                          <span className="text-sm text-slate-600 dark:text-slate-400 font-bold group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                            {t(`split_info.what_item${i}`)}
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
                      <h3 className="font-black text-xl text-slate-800 dark:text-white">{t('split_info.why_title')}</h3>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed font-bold">
                      {t('split_info.why_desc')}
                    </p>
                    <ul className="space-y-3">
                      {[1, 2, 3, 4].map((i) => (
                        <li key={i} className="flex items-start gap-3 group">
                          <div className="mt-1.5 w-2 h-2 rounded-full bg-emerald-500 group-hover:scale-125 transition-transform shrink-0 shadow-sm shadow-emerald-500/20" />
                          <span className="text-sm text-slate-600 dark:text-slate-400 font-bold group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                            {t(`split_info.why_item${i}`)}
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
                      <h3 className="font-black text-xl text-slate-800 dark:text-white">{t('split_info.tech_title')}</h3>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">{t('split_info.tech_subtitle')}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {[1, 2, 3, 4].map((i) => (
                      <div key={i} className="p-4 rounded-2xl bg-white/50 dark:bg-slate-800/50 border border-indigo-50 dark:border-indigo-900/20 hover:border-indigo-200 transition-colors">
                        <h4 className="font-black text-sm text-indigo-600 dark:text-indigo-400 mb-1">{t(`split_info.tech_item${i}`)}</h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{t(`split_info.tech_item${i}_desc`)}</p>
                      </div>
                    ))}
                  </div>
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
        {showProtectedModal && <ProtectedDocumentModal onClose={() => setShowProtectedModal(false)} />}
        <EncryptionWarningModal
          isOpen={showEncryptedModal}
          onClose={() => setShowEncryptedModal(false)}
          fileName={encryptedFileName}
          encryptionType={encryptedFileType}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col lg:flex-row flex-1 overflow-hidden bg-white dark:bg-slate-900 transition-colors duration-200">
      {/* Main Content Area - Preview */}
      <div className="flex-1 overflow-y-auto bg-slate-100/50 dark:bg-slate-950 p-8 flex flex-col items-center gap-12">
        {splitMode === SplitMode.RANGE && rangeMode === RangeMode.CUSTOM ? (
          customRanges.map((range, idx) => (
            <div key={idx} className="flex flex-col items-center gap-4 w-full max-w-2xl">
              <div className="text-sm font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Range {idx + 1}</div>
              <div className="relative group flex items-center justify-center gap-8 p-12 bg-white/40 dark:bg-slate-900/40 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-3xl w-full hover:bg-white/60 dark:hover:bg-slate-800/60 transition-all">
                {/* Visual indicator of range */}
                <div className="flex flex-col items-center gap-2">
                  <div className="w-24 h-32 bg-white rounded shadow-md border border-slate-200 overflow-hidden flex items-center justify-center">
                    {pages[range.from - 1] ? (
                      <img src={pages[range.from - 1].canvasUrl} alt="Start" className="w-full h-full object-cover" />
                    ) : (
                      <div className="text-slate-300">?</div>
                    )}
                  </div>
                  <span className="text-xs font-bold text-slate-500">{range.from}</span>
                </div>

                <div className="text-slate-300">
                  <ChevronRight size={32} />
                  <ChevronRight size={32} className="-mt-4 opacity-50" />
                  <ChevronRight size={32} className="-mt-4 opacity-25" />
                </div>

                <div className="flex flex-col items-center gap-2">
                  <div className="w-24 h-32 bg-white rounded shadow-md border border-slate-200 overflow-hidden flex items-center justify-center">
                    {pages[range.to - 1] ? (
                      <img src={pages[range.to - 1].canvasUrl} alt="End" className="w-full h-full object-cover" />
                    ) : (
                      <div className="text-slate-300">?</div>
                    )}
                  </div>
                  <span className="text-xs font-bold text-slate-500">{range.to}</span>
                </div>

                {customRanges.length > 1 && (
                  <button
                    onClick={(e) => { e.stopPropagation(); removeRange(idx); }}
                    className="absolute -top-3 -right-3 w-8 h-8 bg-white text-indigo-500 rounded-full shadow-lg border border-indigo-50 flex items-center justify-center hover:bg-indigo-50 transition-colors"
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            </div>
          ))
        ) : (
          <div className="w-full px-4">
            {loadingThumbnails ? (
              <div className="flex flex-col items-center justify-center py-20">
                <Loader2 className="animate-spin text-indigo-500 mb-4" size={48} />
                <p className="text-slate-500 font-medium tracking-tight">Generating previews...</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-6 max-w-7xl mx-auto">
                {pages.map((page, i) => {
                  const isSelected = selectedIndices.includes(i);
                  return (
                    <div
                      key={page.id}
                      onClick={() => togglePageSelection(i)}
                      className={`relative group bg-white dark:bg-slate-800 rounded-xl border transition-all duration-200 shadow-sm overflow-hidden hover:shadow-md cursor-pointer
                        ${isSelected ? 'border-indigo-500 ring-2 ring-indigo-500/20 shadow-lg' : 'border-slate-200 hover:border-indigo-300'}`}
                    >
                      {/* Selection Toggle Visual */}
                      <div className={`absolute top-2 right-2 z-10 w-6 h-6 rounded-full border transition-all flex items-center justify-center
                        ${isSelected ? 'bg-indigo-600 border-indigo-600' : 'bg-white/80 border-slate-200 opacity-0 group-hover:opacity-100'}`}
                      >
                        {isSelected ? <CheckCircle2 size={14} className="text-white" /> : <Circle size={14} className="text-slate-400" />}
                      </div>

                      {/* Preview Button */}
                      <div className="absolute top-2 left-2 z-10 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewPage(page);
                          }}
                          className="p-1.5 bg-indigo-600 text-white rounded-md shadow-lg border border-indigo-700 hover:bg-indigo-700 transition-colors"
                          title="Preview page"
                        >
                          <Maximize2 size={14} />
                        </button>
                      </div>

                      <div className="p-3">
                        <div className="aspect-[3/4] bg-slate-50 dark:bg-slate-900 rounded-lg overflow-hidden flex items-center justify-center border border-slate-100 relative">
                          <img src={page.canvasUrl} alt={`Page ${i + 1}`} className="max-w-full max-h-full object-contain" />
                          {isSelected && <div className="absolute inset-0 bg-indigo-600/5 animate-pulse" />}
                        </div>
                        <div className={`mt-2 text-center text-xs font-bold transition-colors ${isSelected ? 'text-indigo-600' : 'text-slate-500'}`}>
                          Page {i + 1}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Limit info if necessary */}
            {totalPages > pages.length && (
              <div className="mt-8 text-center text-slate-400 text-sm font-medium">
                Showing first {pages.length} pages of {totalPages}
              </div>
            )}
          </div>
        )}

        {previewPage && file && (
          <PreviewModal
            file={file.file}
            pageIndex={previewPage.originalIndex}
            onClose={() => setPreviewPage(null)}
          />
        )}
      </div>

      {/* Sidebar - Options */}
      <div className="w-full lg:w-[400px] bg-white dark:bg-slate-800 border-l border-slate-200 dark:border-slate-700 flex flex-col shadow-2xl z-10 transition-colors duration-200">
        <div className="p-6 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
          <h3 className="text-xl font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            Split
          </h3>
          {onSelectTool && (
            <button
              onClick={() => onSelectTool(ToolType.SPLIT_MOBILE)}
              className="px-3 py-1.5 rounded-lg bg-pink-50 dark:bg-pink-900/30 text-pink-600 dark:text-pink-400 hover:bg-pink-100 transition-colors font-bold text-[10px] border border-pink-100 dark:border-pink-800 flex items-center gap-1.5 shadow-sm"
              title={t('Switch to mobile optimized version')}
            >
              <Layout size={14} className="sm:hidden" />
              <span className="hidden sm:inline">{t("Switch to Mobile")}</span>
            </button>
          )}
        </div>

        <div className="p-6 space-y-6 border-b border-slate-100 dark:border-slate-700">
          {/* Mode Tabs */}
          <div className="grid grid-cols-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden shadow-sm">
            <button
              onClick={() => setSplitMode(SplitMode.RANGE)}
              className={`flex flex-col items-center gap-1 py-4 border-r border-slate-100 dark:border-slate-700 transition-all ${splitMode === SplitMode.RANGE ? 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600' : 'bg-white dark:bg-transparent text-slate-400 hover:text-slate-600'}`}
            >
              <div className="relative">
                <Split size={20} />
                {splitMode === SplitMode.RANGE && (
                  <div className="absolute -top-2 -right-2 w-2 h-2 bg-green-500 rounded-full border-2 border-white dark:border-slate-800"></div>
                )}
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider">Range</span>
            </button>
            <button
              onClick={() => setSplitMode(SplitMode.PAGES)}
              className={`flex flex-col items-center gap-1 py-4 border-r border-slate-100 dark:border-slate-700 transition-all ${splitMode === SplitMode.PAGES ? 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600' : 'bg-white dark:bg-transparent text-slate-400 hover:text-slate-600'}`}
            >
              <div className="relative">
                <Files size={20} />
                {splitMode === SplitMode.PAGES && (
                  <div className="absolute -top-2 -right-2 w-2 h-2 bg-green-500 rounded-full border-2 border-white dark:border-slate-800"></div>
                )}
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider">Pages</span>
            </button>
            <button
              onClick={() => setSplitMode(SplitMode.SIZE)}
              className={`flex flex-col items-center gap-1 py-4 transition-all relative ${splitMode === SplitMode.SIZE ? 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600' : 'bg-white dark:bg-transparent text-slate-400 hover:text-slate-600'}`}
            >
              <div className="relative">
                <LayoutGrid size={20} />
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider">Size</span>
            </button>
          </div>

          {/* Action Button - Moved Here and Reduced Size */}
          <div className="pt-2">
            {status === MergeStatus.SUCCESS ? (
              <div className="flex gap-2">
                <a
                  href={downloadUrl!}
                  download={zipResult ? `${file.name.replace(/\.pdf$/i, '')}_split.zip` : `${file.name.replace(/\.pdf$/i, '')}_split.pdf`}
                  className="w-full flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white px-4 py-3 rounded-xl font-bold shadow-lg shadow-green-600/10 transition-all hover:scale-[1.02] active:scale-95 text-sm"
                >
                  <Download size={18} />
                  {zipResult ? 'Download ZIP' : 'Download PDF'}
                </a>
                <button
                  onClick={reset}
                  className="p-3 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-xl hover:bg-slate-200 transition-colors"
                  title="Start Over"
                >
                  <RotateCw size={18} />
                </button>
              </div>
            ) : (
              <button
                onClick={handleSplit}
                disabled={
                  status === MergeStatus.PROCESSING ||
                  totalPages === 0 ||
                  (splitMode === SplitMode.PAGES && extractMode === ExtractMode.SELECT && !pagesToExtract.trim())
                }
                className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 dark:disabled:bg-slate-700 disabled:cursor-not-allowed text-white px-6 py-3.5 rounded-xl font-bold text-base shadow-lg shadow-indigo-600/20 transition-all hover:scale-[1.02] active:scale-95 group"
              >
                {status === MergeStatus.PROCESSING ? (
                  <>
                    <Loader2 size={20} className="animate-spin" />
                    Splitting...
                  </>
                ) : (
                  <>
                    Split PDF
                    <ChevronRight size={18} className="group-hover:translate-x-1 transition-transform" />
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-8">

          {splitMode === SplitMode.RANGE && (
            <div className="space-y-6">
              <div className="space-y-3">
                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Range Mode</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => setRangeMode(RangeMode.CUSTOM)}
                    className={`px-4 py-3 rounded-xl border-2 text-sm font-bold transition-all ${rangeMode === RangeMode.CUSTOM ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400' : 'border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:border-slate-200 dark:hover:border-slate-700'}`}
                  >
                    Custom ranges
                  </button>
                  <button
                    onClick={() => setRangeMode(RangeMode.FIXED)}
                    className={`px-4 py-3 rounded-xl border-2 text-sm font-bold transition-all ${rangeMode === RangeMode.FIXED ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400' : 'border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:border-slate-200 dark:hover:border-slate-700'}`}
                  >
                    Fixed ranges
                  </button>
                </div>
              </div>

              {rangeMode === RangeMode.CUSTOM ? (
                <div className="space-y-4">
                  {customRanges.map((range, idx) => (
                    <div key={idx} className="bg-slate-50 p-4 rounded-xl space-y-3 relative group">
                      <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
                        <ArrowRight size={14} className="text-indigo-600" />
                        Range {idx + 1}
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="flex-1">
                          <label className="text-[10px] text-slate-400 dark:text-slate-500 block mb-1">From Page</label>
                          <input
                            type="number"
                            min="1"
                            max={totalPages}
                            value={range.from}
                            onChange={(e) => updateRange(idx, 'from', e.target.value)}
                            className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg p-2 text-sm focus:ring-2 focus:ring-indigo-600 outline-none"
                          />
                        </div>
                        <div className="flex-1">
                          <label className="text-[10px] text-slate-400 dark:text-slate-500 block mb-1">To Page</label>
                          <input
                            type="number"
                            min="1"
                            max={totalPages}
                            value={range.to}
                            onChange={(e) => updateRange(idx, 'to', e.target.value)}
                            className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg p-2 text-sm focus:ring-2 focus:ring-indigo-600 outline-none"
                          />
                        </div>
                      </div>
                      {customRanges.length > 1 && (
                        <button
                          onClick={() => removeRange(idx)}
                          className="absolute top-2 right-2 text-slate-300 hover:text-rose-500 transition-colors"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  ))}
                  <button
                    onClick={addRange}
                    className="w-full py-3 border-2 border-dashed border-indigo-200 text-indigo-600 rounded-xl text-sm font-bold flex items-center justify-center gap-2 hover:bg-indigo-50 transition-all active:scale-95"
                  >
                    <Plus size={18} />
                    Add Range
                  </button>
                </div>
              ) : (
                <div className="bg-slate-50 dark:bg-slate-900/50 p-6 rounded-2xl space-y-4">
                  <div className="space-y-1">
                    <label className="text-sm font-bold text-slate-700 dark:text-slate-200">Pages per range</label>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Document will be split every X pages.</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <input
                      type="number"
                      min="1"
                      max={totalPages}
                      value={fixedRangeValue}
                      onChange={(e) => setFixedRangeValue(parseInt(e.target.value) || 1)}
                      className="w-24 bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl p-3 font-bold text-center focus:border-indigo-600 outline-none"
                    />
                    <div className="text-sm font-medium text-slate-400 dark:text-slate-500">
                      Result: <span className="text-slate-800 dark:text-slate-100 font-bold">{Math.ceil(totalPages / fixedRangeValue)}</span> files
                    </div>
                  </div>
                </div>
              )}

              <div className="pt-4">
                <label className="flex items-center gap-3 cursor-pointer group">
                  <div className={`w-6 h-6 rounded-md border-2 flex items-center justify-center transition-all ${mergeAll ? 'bg-indigo-600 border-indigo-600' : 'border-slate-200 dark:border-slate-700 group-hover:border-slate-300 dark:group-hover:border-slate-600'}`}>
                    {mergeAll && <Check size={16} className="text-white" />}
                    <input
                      type="checkbox"
                      className="hidden"
                      checked={mergeAll}
                      onChange={() => setMergeAll(!mergeAll)}
                    />
                  </div>
                  <span className="text-sm font-medium text-slate-600 dark:text-slate-300">Merge all ranges in one PDF file.</span>
                </label>
              </div>
            </div>
          )}

          {splitMode === SplitMode.PAGES && (
            <div className="space-y-6">
              <div className="space-y-3">
                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Extract mode:</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => setExtractMode(ExtractMode.ALL)}
                    className={`px-4 py-3 rounded-xl border-2 text-sm font-bold transition-all ${extractMode === ExtractMode.ALL ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 font-black' : 'border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:border-slate-200 dark:hover:border-slate-700'}`}
                  >
                    Extract all pages
                  </button>
                  <button
                    onClick={() => setExtractMode(ExtractMode.SELECT)}
                    className={`px-4 py-3 rounded-xl border-2 text-sm font-bold transition-all ${extractMode === ExtractMode.SELECT ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 font-black' : 'border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:border-slate-200 dark:hover:border-slate-700'}`}
                  >
                    Select pages
                  </button>
                </div>
              </div>

              {extractMode === ExtractMode.SELECT && (
                <div className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-sm font-bold text-slate-700 dark:text-slate-200">Pages to extract:</label>
                    <input
                      type="text"
                      placeholder="e.g. 1-4, 8-25"
                      value={pagesToExtract}
                      onChange={(e) => setPagesToExtract(e.target.value)}
                      className="w-full bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 rounded-xl p-3 focus:border-indigo-600 outline-none font-medium"
                    />
                  </div>
                </div>
              )}

              <div className="pt-2">
                <label className="flex items-center gap-3 cursor-pointer group">
                  <div className={`w-6 h-6 rounded-md border-2 flex items-center justify-center transition-all ${mergeAll ? 'bg-indigo-600 border-indigo-600' : 'border-slate-200 dark:border-slate-700 group-hover:border-slate-300 dark:group-hover:border-slate-600'}`}>
                    {mergeAll && <Check size={16} className="text-white" />}
                    <input
                      type="checkbox"
                      className="hidden"
                      checked={mergeAll}
                      onChange={() => setMergeAll(!mergeAll)}
                    />
                  </div>
                  <span className="text-sm font-medium text-slate-600 dark:text-slate-300">Merge extracted pages into one PDF file.</span>
                </label>
              </div>

              <div className="p-4 bg-sky-50 dark:bg-sky-900/20 rounded-2xl border border-sky-100 dark:border-sky-800 flex gap-3">
                <Info size={20} className="text-sky-500 dark:text-sky-400 shrink-0 mt-0.5" />
                <p className="text-xs text-sky-700 dark:text-sky-300 leading-relaxed font-medium">
                  {extractMode === ExtractMode.ALL
                    ? (mergeAll ? `Every page of this PDF will be converted and merged into one PDF file.` : `Every page of this PDF will be converted into separate PDF files. ${totalPages} PDF will be created.`)
                    : `${mergeAll ? 'Selected pages will be merged into one PDF file. 1 PDF' : 'Selected pages will be converted into separate PDF files. ' + (pagesToExtract ? pagesToExtract.split(',').reduce((count, part) => {
                      const [start, end] = part.split('-').map(p => parseInt(p.trim()));
                      if (!isNaN(start) && !isNaN(end)) return count + (Math.abs(end - start) + 1);
                      if (!isNaN(start)) return count + 1;
                      return count;
                    }, 0) : 0) + ' PDF'} will be created.`}
                </p>
              </div>
            </div>
          )}

          {splitMode === SplitMode.SIZE && (
            <div className="space-y-6">
              <div className="space-y-3">
                <label className="text-sm font-bold text-slate-700 dark:text-slate-200">Split by size:</label>
                <div className="p-4 bg-indigo-50 dark:bg-indigo-900/40 rounded-2xl border border-indigo-100 dark:border-indigo-800 flex gap-3">
                  <Info size={20} className="text-indigo-500 dark:text-indigo-400 shrink-0 mt-0.5" />
                  <p className="text-xs text-indigo-700 dark:text-indigo-300 leading-relaxed font-medium">
                    This will split the PDF into multiple files, each aiming to be no larger than the specified size.
                  </p>
                </div>

                <div className="flex items-center gap-3 bg-white dark:bg-slate-900 border-2 border-slate-100 dark:border-slate-800 rounded-xl p-4">
                  <div className="flex-1">
                    <label className="text-xs text-slate-400 dark:text-slate-500 block mb-1">Target Size (MB)</label>
                    <input
                      type="number"
                      min="1"
                      value={targetSizeMb}
                      onChange={(e) => setTargetSizeMb(parseInt(e.target.value) || 1)}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-3 font-bold focus:ring-2 focus:ring-indigo-600 outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl border-2 border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50">
                <div className="text-[10px] font-black uppercase text-slate-400 dark:text-slate-500 mb-1">Estimated Files</div>
                <div className="text-2xl font-black text-indigo-600 dark:text-indigo-400">
                  {Math.ceil((file.file.size / (1024 * 1024)) / targetSizeMb)}
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="p-4 bg-red-50 text-red-600 rounded-xl flex items-center gap-2 text-sm">
              <AlertCircle size={18} />
              {error}
            </div>
          )}
        </div>

      </div>
      {showProtectedModal && <ProtectedDocumentModal onClose={() => setShowProtectedModal(false)} />}
      <EncryptionWarningModal
        isOpen={showEncryptedModal}
        onClose={() => setShowEncryptedModal(false)}
        fileName={encryptedFileName}
        encryptionType={encryptedFileType}
      />
    </div>
  );
};
