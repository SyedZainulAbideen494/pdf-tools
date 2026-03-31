import React, { useState, useEffect } from 'react';
import { FileUploader } from '../FileUploader';
import { ToolType, UploadedFile, MergeStatus, CompressionLevel, CompressionConfig, CompressionEstimate } from '../../types';
import { compressPdf, estimateCompressionSize, formatFileSize, estimatePdfDpi, setPdfMetadata } from '../../services/pdfService';
import { Download, Loader2, AlertCircle, Minimize2, Trash2, Info, Settings, FileCheck, Image, Gauge, TrendingDown, RefreshCw, Files, File as FileIcon, Target, Zap, Search, SearchX, CheckCircle2, Sparkles, Layout } from 'lucide-react';
import JSZip from 'jszip';
import { ShareButtons } from '../ShareButtons';
import { GoogleAd } from '../GoogleAd';
import { ToolInitialHeader } from '../ToolInitialHeader';
import { useTranslation } from 'react-i18next';
import * as pdfjsLib from 'pdfjs-dist';
import { ProtectedDocumentModal } from '../ProtectedDocumentModal';
import { EncryptionWarningModal } from '../EncryptionWarningModal';
import { PDFDocument } from 'pdf-lib';

// Set worker
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

export const CompressTool = ({ initialFile = null, onSelectTool }: { initialFile?: UploadedFile | null, onSelectTool?: (tool: ToolType) => void }) => {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<'single' | 'batch'>('single');
  const [showProtectedModal, setShowProtectedModal] = useState(false);
  const [showEncryptedModal, setShowEncryptedModal] = useState(false);
  const [encryptedFileName, setEncryptedFileName] = useState('');
  const [encryptedFileType, setEncryptedFileType] = useState('');
  const [files, setFiles] = useState<UploadedFile[]>([]);

  // Load initialFile when provided
  useEffect(() => {
    if (initialFile) {
      handleFilesSelected([initialFile]);
    }
  }, [initialFile]);
  const [status, setStatus] = useState<MergeStatus>(MergeStatus.IDLE);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [compression, setCompression] = useState<CompressionLevel>(CompressionLevel.LOSSLESS);
  const [customDpi, setCustomDpi] = useState<number>(72);
  const [customQuality, setCustomQuality] = useState<number>(0.4);
  const [error, setError] = useState<string | null>(null);
  const [estimates, setEstimates] = useState<CompressionEstimate[]>([]);
  const [targetSize, setTargetSize] = useState<string>(''); // Target in MB
  const [suggestedLevel, setSuggestedLevel] = useState<CompressionLevel | null>(null);
  const [actualCompressedSize, setActualCompressedSize] = useState<number | null>(null);
  const [compressionProgress, setCompressionProgress] = useState<number>(0);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [useRasterize, setUseRasterize] = useState<boolean>(true);

  // Update estimates when compression settings change
  const updateEstimates = React.useCallback(async () => {
    if (files.length === 0) return;

    const config: CompressionConfig = {
      level: compression,
      dpi: compression === CompressionLevel.CUSTOM ? customDpi : undefined,
      quality: compression === CompressionLevel.CUSTOM ? customQuality : undefined,
      rasterize: compression === CompressionLevel.LOSSLESS ? false : useRasterize,
    };

    try {
      const newEstimates = await Promise.all(
        files.map(f => estimateCompressionSize(f.file, config))
      );
      setEstimates(newEstimates);

      // Auto-suggest level if target size is set
      if (targetSize && activeTab === 'batch') {
        const targetBytes = parseFloat(targetSize) * 1024 * 1024;
        const levels = [
          { level: CompressionLevel.LOSSLESS, label: 'Lossless' },
          { level: CompressionLevel.MEDIUM, label: 'Balanced' },
          { level: CompressionLevel.HIGH, label: 'Strong' }
        ];

        let bestLvl = CompressionLevel.LOSSLESS;
        let minDiff = Infinity;

        for (const opt of levels) {
          const optEstimates = await Promise.all(
            files.map(f => estimateCompressionSize(f.file, { level: opt.level }))
          );
          const totalEst = optEstimates.reduce((sum, e) => sum + e.estimatedSize, 0);
          const diff = Math.abs(totalEst - targetBytes);
          if (diff < minDiff) {
            minDiff = diff;
            bestLvl = opt.level;
          }
        }
        setSuggestedLevel(bestLvl);
      } else {
        setSuggestedLevel(null);
      }
    } catch (err) {
      console.error('Estimation error:', err);
    }
  }, [files, compression, customDpi, customQuality, targetSize, activeTab, useRasterize]);

  useEffect(() => {
    if (files.length > 0) {
      updateEstimates();
    }
  }, [files, updateEstimates]);

  const handleFilesSelected = async (selectedFiles: UploadedFile[]) => {
    if (selectedFiles.length > 0) {
      setIsUploading(true);

      // Auto-switch to batch mode if multiple files dropped
      if (selectedFiles.length > 1 && activeTab === 'single') {
        setActiveTab('batch');
      }

      const safeFiles: UploadedFile[] = [];
      let hasEncrypted = false;

      // Check for encryption
      for (const uploadedFile of selectedFiles) {
        console.log("Checking encryption for:", uploadedFile.name);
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

          if (isEncrypted) {
            console.log("Blocking encrypted file:", uploadedFile.name, { encryptionMethod });
            setEncryptedFileName(uploadedFile.name);
            setEncryptedFileType(encryptionMethod);
            setShowEncryptedModal(true);
            hasEncrypted = true;
          } else {
            // Estimate DPI for high-quality metadata display
            const technicalDpi = await estimatePdfDpi(uploadedFile.file);
            safeFiles.push({ ...uploadedFile, technicalDpi });
          }
        } catch (error: any) {
          console.error("Error checking PDF security:", error);
          if (error.name === 'PasswordException' || error.message?.includes('password')) {
            setEncryptedFileName(uploadedFile.name);
            setEncryptedFileType('Password Protected');
            setShowEncryptedModal(true);
            hasEncrypted = true;
          }
        }
      }

      if (safeFiles.length > 0) {
        if (selectedFiles.length > 1) {
          setFiles(prev => [...prev, ...safeFiles]);
        } else {
          if (activeTab === 'single') {
            setFiles([safeFiles[0]]);
          } else {
            setFiles(prev => [...prev, ...safeFiles]);
          }
        }
      }
      setIsUploading(false);
      setStatus(MergeStatus.IDLE);
      setDownloadUrl(null);
      setError(null);
      setActualCompressedSize(null);
      setCompression(CompressionLevel.LOSSLESS);
    }
  };

  const removeFile = (id: string) => {
    setFiles(prev => prev.filter(f => f.id !== id));
  };

  const totalInputSize = files.reduce((sum, f) => sum + f.file.size, 0);
  const totalEstimatedSize = estimates.reduce((sum, e) => sum + e.estimatedSize, 0);

  const handleCompress = async () => {
    if (files.length === 0) return;
    setStatus(MergeStatus.PROCESSING);
    setCompressionProgress(0);
    setError(null);

    const config: CompressionConfig = {
      level: compression,
      dpi: compression === CompressionLevel.CUSTOM ? customDpi : undefined,
      quality: compression === CompressionLevel.CUSTOM ? customQuality : undefined,
      rasterize: compression === CompressionLevel.LOSSLESS ? false : useRasterize,
    };

    try {
      if (files.length === 1) {
        const compressedBytes = await compressPdf(files[0].file, config);
        const tempFile = new File([compressedBytes as any], 'temp.pdf', { type: 'application/pdf' });
        const bytesWithProducer = await setPdfMetadata(tempFile, { producer: 'CraniumIT - PDF Tools', creator: 'CraniumIT - PDF Tools' });
        const blob = new Blob([bytesWithProducer], { type: 'application/pdf' });
        const url = URL.createObjectURL(blob);
        setDownloadUrl(url);
        setActualCompressedSize(blob.size);
      } else {
        const zip = new JSZip();
        for (let i = 0; i < files.length; i++) {
          const compressedBytes = await compressPdf(files[i].file, config);
          const tempFile = new File([compressedBytes as any], 'temp.pdf', { type: 'application/pdf' });
          const bytesWithProducer = await setPdfMetadata(tempFile, { producer: 'CraniumIT - PDF Tools', creator: 'CraniumIT - PDF Tools' });
          zip.file(`compressed_${files[i].name}`, bytesWithProducer);
          setCompressionProgress(Math.round(((i + 1) / files.length) * 100));
        }

        const zipBlob = await zip.generateAsync({ type: 'blob' });
        const url = URL.createObjectURL(zipBlob);
        setDownloadUrl(url);
        setActualCompressedSize(zipBlob.size);
      }
      setStatus(MergeStatus.SUCCESS);
    } catch (err) {
      console.error(err);
      setError("Compression failed. Some files might be encrypted or corrupted.");
      setStatus(MergeStatus.ERROR);
    }
  };

  const reset = () => {
    setFiles([]);
    setStatus(MergeStatus.IDLE);
    setDownloadUrl(null);
    setError(null);
    setEstimates([]);
    setActualCompressedSize(null);
    setTargetSize('');
    setSuggestedLevel(null);
  };

  if (files.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-start p-6 sm:p-12 pt-20 overflow-y-auto bg-slate-50/30 dark:bg-transparent transition-colors">
        <div className="w-full max-w-4xl space-y-12">
          <ToolInitialHeader
            title={t("Compress PDF")}
            subtitle={t("Reduce PDF file size while maintaining the best possible quality for your needs.")}
            icon={Minimize2}
          />

          {onSelectTool && (
            <div className="flex justify-center mb-6 -mt-8">
              <button
                onClick={() => onSelectTool(ToolType.COMPRESS_MOBILE)}
                className="flex items-center gap-2 px-4 py-2 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-xl text-xs font-black uppercase tracking-widest border border-indigo-100 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-all shadow-sm"
              >
                <Layout size={16} />
                {t("Switch to mobile version")}
              </button>
            </div>
          )}

          <div className="flex justify-center -mt-6">
            <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm">
              <button
                onClick={() => setActiveTab('single')}
                className={`flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold text-sm transition-all ${activeTab === 'single' ? 'bg-white dark:bg-slate-700 text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
              >
                <FileIcon size={18} />
                {t("Single Mode")}
              </button>
              <button
                onClick={() => setActiveTab('batch')}
                className={`flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold text-sm transition-all ${activeTab === 'batch' ? 'bg-white dark:bg-slate-700 text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
              >
                <Files size={18} />
                {t("Batch Mode")}
              </button>
            </div>
          </div>

          <div className="flex justify-center mt-6">
            <ShareButtons title={t("Compress PDF Online - Fast & Private")} />
          </div>

          <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] shadow-2xl shadow-indigo-100 dark:shadow-none border border-slate-100 dark:border-slate-700 p-8 sm:p-12 transition-all relative overflow-hidden">
            {isUploading && (
              <div className="absolute inset-0 bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm z-50 flex flex-col items-center justify-center animate-in fade-in duration-300">
                <div className="relative">
                  <div className="w-20 h-20 border-4 border-indigo-100 dark:border-indigo-900/30 rounded-full"></div>
                  <div className="w-20 h-20 border-4 border-indigo-600 rounded-full border-t-transparent animate-spin absolute top-0 left-0"></div>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <Sparkles size={24} className="text-indigo-600 animate-pulse" />
                  </div>
                </div>
                <h3 className="mt-6 text-xl font-black text-slate-800 dark:text-white tracking-tight">{t("Analyzing Documents...")}</h3>
                <p className="text-sm font-bold text-slate-400 uppercase tracking-widest mt-2 px-8 text-center">{t("Ensuring your files are secure and ready for optimization")}</p>
              </div>
            )}
            <FileUploader
              onFilesSelected={handleFilesSelected}
              title={activeTab === 'single' ? t("Upload your PDF") : t("Upload your PDF Batch")}
              subtitle={activeTab === 'single' ? t("Select the document you want to compress") : t("Select multiple documents to compress in one go")}
              allowMultiple={activeTab === 'batch' || true} // Allow dropping multiple even in single to trigger auto-switch
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 rounded-2xl flex items-center justify-center mb-4"><FileCheck size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t("Extreme Compression")}</h4>
              <p className="text-xs text-slate-400 dark:text-slate-500">{t("Smallest file size, lower quality.")}</p>
            </div>
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-sky-50 dark:bg-sky-900/40 text-sky-600 dark:text-sky-400 rounded-2xl flex items-center justify-center mb-4"><Image size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t("Recommended")}</h4>
              <p className="text-xs text-slate-400 dark:text-slate-500">{t("Good size and high quality.")}</p>
            </div>
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-emerald-50 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 rounded-2xl flex items-center justify-center mb-4"><Minimize2 size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t("Less Compression")}</h4>
              <p className="text-xs text-slate-400 dark:text-slate-500">{t("Higher quality, larger file size.")}</p>
            </div>
          </div>

          {/* TECHNOLOGY BEHIND THE MAGIC SECTION */}
          <div className="mt-12 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <div className="relative p-8 rounded-[2.5rem] bg-gradient-to-br from-indigo-50/50 to-sky-50/50 dark:from-indigo-900/10 dark:to-sky-900/10 border border-indigo-100 dark:border-indigo-800 overflow-hidden shadow-sm">
              <div className="absolute -right-8 -bottom-8 opacity-[0.03] dark:opacity-[0.05] pointer-events-none">
                <Minimize2 size={200} />
              </div>

              <div className="relative z-10 space-y-8">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 bg-white dark:bg-slate-800 rounded-2xl flex items-center justify-center shadow-sm border border-slate-100 dark:border-slate-800">
                    <Minimize2 size={28} className="text-indigo-600 dark:text-indigo-400" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">{t('compress_info.title')}</h2>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest leading-none mt-1">{t('compress_info.subtitle')}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                  <div className="space-y-5">
                    <div className="flex items-center gap-2">
                      <div className="w-10 h-10 bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 rounded-xl flex items-center justify-center shrink-0 shadow-sm">
                        <RefreshCw size={20} />
                      </div>
                      <h3 className="font-black text-xl text-slate-800 dark:text-white">{t('compress_info.what_title')}</h3>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed font-bold">
                      {t('compress_info.what_desc')}
                    </p>
                    <ul className="space-y-3">
                      {[1, 2, 3, 4].map((i) => (
                        <li key={i} className="flex items-start gap-3 group">
                          <div className="mt-1.5 w-2 h-2 rounded-full bg-indigo-500 group-hover:scale-125 transition-transform shrink-0 shadow-sm shadow-indigo-500/20" />
                          <span className="text-sm text-slate-600 dark:text-slate-400 font-bold group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                            {t(`compress_info.what_item${i}`)}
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
                      <h3 className="font-black text-xl text-slate-800 dark:text-white">{t('compress_info.why_title')}</h3>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed font-bold">
                      {t('compress_info.why_desc')}
                    </p>
                    <ul className="space-y-3">
                      {[1, 2, 3, 4].map((i) => (
                        <li key={i} className="flex items-start gap-3 group">
                          <div className="mt-1.5 w-2 h-2 rounded-full bg-emerald-500 group-hover:scale-125 transition-transform shrink-0 shadow-sm shadow-emerald-500/20" />
                          <span className="text-sm text-slate-600 dark:text-slate-400 font-bold group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                            {t(`compress_info.why_item${i}`)}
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
                      <h3 className="font-black text-xl text-slate-800 dark:text-white">{t('compress_info.tech_title')}</h3>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">{t('compress_info.tech_subtitle')}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {[1, 2, 3, 4].map((i) => (
                      <div key={i} className="p-4 rounded-2xl bg-white/50 dark:bg-slate-800/50 border border-indigo-50 dark:border-indigo-900/20 hover:border-indigo-200 transition-colors">
                        <h4 className="font-black text-sm text-indigo-600 dark:text-indigo-400 mb-1">{t(`compress_info.tech_item${i}`)}</h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{t(`compress_info.tech_item${i}_desc`)}</p>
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
    <div className="flex-1 overflow-y-auto p-4 sm:p-8">
      <div className="max-w-[1400px] mx-auto space-y-6">
        {/* Header Section */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between bg-white dark:bg-slate-800 p-8 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 gap-6">
          <div className="flex items-center gap-5">
            <div className="w-14 h-14 bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 rounded-2xl flex items-center justify-center shadow-inner">
              {activeTab === 'batch' ? <Files size={28} /> : <FileIcon size={28} />}
            </div>
            <div>
              <h1 className="text-2xl font-black text-slate-800 dark:text-slate-100 tracking-tight">
                {activeTab === 'batch' ? 'Batch Compression' : 'Compression Settings'}
              </h1>
              <p className="text-slate-500 dark:text-slate-400 text-sm font-bold flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                {files.length} {files.length === 1 ? 'document' : 'documents'} ready for optimization
              </p>
            </div>
          </div>
          <div className="flex gap-3 w-full sm:w-auto">
            <button onClick={reset} className="flex-1 sm:flex-none px-6 py-3 rounded-xl bg-slate-50 dark:bg-slate-700 text-slate-600 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-600 border border-slate-200 dark:border-slate-600 transition-all font-bold text-sm shadow-sm">
              Reset All
            </button>
            {onSelectTool && (
              <button
                onClick={() => onSelectTool(ToolType.COMPRESS_MOBILE)}
                className="flex items-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 transition-all font-bold text-sm shadow-lg shadow-indigo-200 dark:shadow-none"
                title={t("Switch to mobile optimized version")}
              >
                <Layout size={18} />
                <span className="hidden sm:inline">{t("Switch to Mobile")}</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col lg:flex-row gap-8 items-start">
          {/* Main Content Area: File List */}
          <div className="flex-1 w-full">
            {/* Compact File List Area */}
            <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col h-[650px] relative">
              {isUploading && (
                <div className="absolute inset-0 bg-white/60 dark:bg-slate-800/60 backdrop-blur-[2px] z-50 flex items-center justify-center animate-in fade-in duration-300">
                  <div className="flex flex-col items-center gap-3">
                    <Loader2 className="animate-spin text-indigo-600" size={32} />
                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">{t("Adding Files...")}</span>
                  </div>
                </div>
              )}
              <div className="p-5 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between bg-slate-50/50 dark:bg-slate-900/20">
                <h3 className="font-bold text-slate-800 dark:text-white flex items-center gap-2 text-sm uppercase tracking-wider">
                  <FileIcon size={16} className="text-indigo-500" />
                  Files ({files.length})
                </h3>
                {status !== MergeStatus.SUCCESS && activeTab === 'batch' && (
                  <FileUploader
                    onFilesSelected={handleFilesSelected}
                    title="Add Files"
                    mini
                    allowMultiple={true}
                  />
                )}
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-2">
                {files.map((file, index) => (
                  <div key={file.id} className="flex items-center justify-between p-3 bg-white dark:bg-slate-800/40 rounded-xl border border-slate-100 dark:border-slate-700 group hover:border-indigo-200 dark:hover:border-indigo-900/50 transition-all shadow-sm">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 bg-indigo-50 dark:bg-indigo-900/30 rounded-lg flex items-center justify-center text-indigo-500 shrink-0">
                        <FileIcon size={16} />
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-slate-700 dark:text-slate-200 text-sm truncate">{file.name}</div>
                        <div className="flex items-center gap-2 text-[9px] font-bold text-slate-400 uppercase tracking-widest">
                          <span>{file.size}</span>
                          {file.technicalDpi && (
                            <>
                              <span className="text-slate-300">•</span>
                              <span className="text-indigo-400">{file.technicalDpi} DPI ORIG</span>
                            </>
                          )}
                          {estimates[index] && (
                            <>
                              <span className="text-slate-300">•</span>
                              <span className="text-emerald-500">→ {formatFileSize(estimates[index].estimatedSize)}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                    {status !== MergeStatus.SUCCESS && (
                      <button onClick={() => removeFile(file.id)} className="shrink-0 p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-lg transition-all">
                        <Trash2 size={16} />
                      </button>
                    )}
                    {status === MergeStatus.SUCCESS && (
                      <div className="shrink-0 text-emerald-500">
                        <CheckCircle2 size={18} />
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {status === MergeStatus.SUCCESS && (
                <div className="p-4 bg-emerald-50 dark:bg-emerald-900/10 border-t border-emerald-100 dark:border-emerald-900/20">
                  <p className="text-[10px] font-black text-emerald-600 dark:text-emerald-400 uppercase tracking-[0.2em] text-center italic">
                    All Files Compressed Successfully
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Right Sidebar: Controls & Stats */}
          <div className="w-full lg:w-[380px] shrink-0 space-y-5 sticky top-8">
            {/* Searchability Warning - High Visibility */}
            <div className={`p-4 rounded-2xl border-2 transition-all duration-300 transform hover:scale-[1.02] ${compression === CompressionLevel.LOSSLESS
              ? 'bg-emerald-500 text-white border-emerald-400 shadow-lg shadow-emerald-500/20'
              : 'bg-amber-500 text-white border-amber-400 shadow-lg shadow-amber-500/20'}`}>
              <div className="flex gap-3">
                <div className="shrink-0 bg-white/20 p-2 rounded-xl h-fit">
                  {compression === CompressionLevel.LOSSLESS ? <Search size={20} /> : <SearchX size={20} />}
                </div>
                <div className="space-y-0.5">
                  <h4 className="font-black text-xs uppercase tracking-wider">
                    {compression === CompressionLevel.LOSSLESS ? 'Searchability: ON' : 'Searchability: OFF'}
                  </h4>
                  <p className="text-[11px] font-bold opacity-90 leading-tight">
                    {compression === CompressionLevel.LOSSLESS
                      ? "Full text search is preserved. Perfect for legal and business docs."
                      : "Pages are rasterized. Text will not be searchable after compression."}
                  </p>
                </div>
              </div>
            </div>

            {/* Stats Card - Professional & Clean */}
            <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden relative">
              <div className="absolute top-0 right-0 p-4 opacity-[0.03] dark:opacity-[0.05] pointer-events-none">
                <TrendingDown size={100} />
              </div>

              <div className="relative space-y-6">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-4">
                  <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Compression Economics</h3>
                  <div className="px-2.5 py-1 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-lg text-[9px] font-black tracking-widest border border-indigo-100 dark:border-indigo-800">OPTIMIZING</div>
                </div>

                <div className="grid grid-cols-2 gap-8">
                  <div>
                    <div className="text-[9px] font-black uppercase text-slate-400 tracking-widest mb-1.5">Total Input</div>
                    <div className="text-xl font-black text-slate-700 dark:text-slate-200">{formatFileSize(totalInputSize)}</div>
                  </div>
                  <div>
                    <div className="text-[9px] font-black uppercase text-slate-400 tracking-widest mb-1.5">Efficiency</div>
                    <div className={`text-xl font-black transition-colors ${(status === MergeStatus.SUCCESS && actualCompressedSize && actualCompressedSize < totalInputSize) ||
                      (status !== MergeStatus.SUCCESS && totalEstimatedSize < totalInputSize)
                      ? 'text-emerald-500'
                      : 'text-slate-400'
                      }`}>
                      {(() => {
                        const val = status === MergeStatus.SUCCESS && actualCompressedSize
                          ? Math.round((1 - actualCompressedSize / totalInputSize) * 100)
                          : Math.round((1 - (totalEstimatedSize / totalInputSize)) * 100 || 0);
                        return val <= 0 ? (status === MergeStatus.SUCCESS ? '0%' : '~0%') : `${val}%`;
                      })()}
                    </div>
                  </div>
                </div>

                <div className="p-5 bg-gradient-to-br from-indigo-50 to-sky-50 dark:from-indigo-950/30 dark:to-sky-950/30 rounded-2xl flex items-center justify-between border border-indigo-100/50 dark:border-indigo-800/30">
                  <div>
                    <div className="text-[9px] font-black text-indigo-500 dark:text-indigo-400 uppercase tracking-widest mb-1">
                      {status === MergeStatus.SUCCESS && actualCompressedSize && actualCompressedSize >= totalInputSize
                        ? 'Optimized Size (Original)'
                        : 'Projected Output'}
                    </div>
                    <div className="text-2xl font-black text-indigo-700 dark:text-indigo-300 leading-none tracking-tight">
                      {formatFileSize(status === MergeStatus.SUCCESS ? actualCompressedSize! : totalEstimatedSize)}
                    </div>
                  </div>
                  <div className="h-12 w-12 bg-white dark:bg-slate-800 rounded-xl flex items-center justify-center shadow-sm border border-indigo-100 dark:border-indigo-800/50">
                    <Zap size={20} className="text-indigo-500" />
                  </div>
                </div>
              </div>
            </div>

            {/* Config Card - High Density */}
            <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 shadow-sm border border-slate-200 dark:border-slate-700 space-y-6">
              {status !== MergeStatus.SUCCESS && (
                <>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Compression Mode</h4>
                      {suggestedLevel && (
                        <div className="flex items-center gap-1 text-[9px] font-black text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-100 animate-pulse">
                          <Zap size={10} fill="currentColor" /> AI RECOMMENDED
                        </div>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      {[
                        { level: CompressionLevel.LOSSLESS, label: 'Lossless', icon: FileCheck, desc: 'Maximum Quality', activeClass: 'bg-indigo-50 dark:bg-indigo-900/20 border-indigo-500 text-indigo-700 dark:text-indigo-300', iconActiveClass: 'bg-indigo-500 text-white', metrics: 'Original DPI' },
                        { level: CompressionLevel.MEDIUM, label: 'Balanced', icon: Image, desc: 'Optimal Savings', activeClass: 'bg-sky-50 dark:bg-sky-900/20 border-sky-500 text-sky-700 dark:text-sky-300', iconActiveClass: 'bg-sky-500 text-white', metrics: '72 DPI / 40%' },
                        { level: CompressionLevel.HIGH, label: 'Strong', icon: Minimize2, desc: 'Minimal Size', activeClass: 'bg-amber-50 dark:bg-amber-900/20 border-amber-500 text-amber-700 dark:text-amber-300', iconActiveClass: 'bg-amber-500 text-white', metrics: '55 DPI / 25%' },
                        { level: CompressionLevel.CUSTOM, label: 'Custom', icon: Settings, desc: 'Manual Control', activeClass: 'bg-purple-50 dark:bg-purple-900/20 border-purple-500 text-purple-700 dark:text-purple-300', iconActiveClass: 'bg-purple-500 text-white', metrics: `${customDpi} DPI / ${Math.round(customQuality * 100)}%` }
                      ].map((opt) => (
                        <button
                          key={opt.level}
                          onClick={() => setCompression(opt.level)}
                          className={`flex flex-col items-center justify-center gap-2 p-4 rounded-2xl border-2 font-black transition-all text-center relative group ${compression === opt.level
                            ? `${opt.activeClass} shadow-sm scale-[1.02]`
                            : suggestedLevel === opt.level
                              ? 'bg-emerald-50 dark:bg-emerald-900/10 text-slate-600 dark:text-slate-300 border-emerald-200 dark:border-emerald-800'
                              : 'bg-slate-50 dark:bg-slate-900 text-slate-400 border-slate-100 dark:border-slate-800 hover:border-slate-200 dark:hover:border-slate-700'
                            }`}
                        >
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${compression === opt.level ? opt.iconActiveClass : 'bg-white dark:bg-slate-800 text-slate-400 shadow-sm'}`}>
                            <opt.icon size={20} />
                          </div>
                          <div className="space-y-0.5">
                            <span className="text-xs uppercase tracking-wider block">{opt.label}</span>
                            <span className={`text-[8px] uppercase tracking-widest font-bold opacity-60 block`}>
                              {opt.metrics}
                            </span>
                          </div>

                          {suggestedLevel === opt.level && compression !== opt.level && (
                            <div className="absolute -top-2 -right-1 bg-emerald-500 text-white text-[7px] px-2 py-0.5 rounded-full font-black shadow-sm animate-bounce">
                              AI BEST FIT
                            </div>
                          )}
                        </button>
                      ))}
                    </div>

                    {compression !== CompressionLevel.LOSSLESS && (
                      <div className="pt-2">
                        <div className="p-4 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-4">
                          <div className="flex items-center justify-between">
                            <div className="space-y-1">
                              <h5 className="text-[10px] font-black uppercase tracking-widest text-slate-700 dark:text-slate-200">Quality Guard</h5>
                              <p className="text-[9px] font-medium text-slate-400 leading-tight">Rasterization ensures the smallest file size but removes text searchability.</p>
                            </div>
                            <button
                              onClick={() => setUseRasterize(!useRasterize)}
                              className={`group relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${useRasterize ? 'bg-indigo-600' : 'bg-slate-200 dark:bg-slate-700'}`}
                            >
                              <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${useRasterize ? 'translate-x-5' : 'translate-x-0'}`} />
                            </button>
                          </div>

                          <div className="flex flex-wrap items-center gap-4 text-[9px] font-black uppercase tracking-widest border-t border-slate-100 dark:border-slate-800 pt-3 mt-1">
                            <div className="flex items-center gap-1.5 text-slate-500">
                              <Search size={12} className={!useRasterize ? 'text-emerald-500' : 'text-slate-400'} />
                              SEARCH: <span className={!useRasterize ? 'text-emerald-500' : 'text-slate-400'}>{!useRasterize ? 'ON' : 'OFF'}</span>
                            </div>
                            <div className="flex items-center gap-1.5 text-slate-500">
                              <Minimize2 size={12} className={useRasterize ? 'text-indigo-500' : 'text-slate-400'} />
                              REDUCTION: <span className={useRasterize ? 'text-indigo-500' : 'text-slate-400'}>{useRasterize ? 'MAX' : 'MODERATE'}</span>
                            </div>
                            {files.length > 0 && files[0].technicalDpi && (
                              <div className="flex items-center gap-1.5 text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md ml-auto">
                                <Gauge size={10} />
                                SRC: {files[0].technicalDpi} DPI
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {activeTab === 'batch' && (
                    <div className="space-y-4 pt-6 border-t border-slate-50 dark:border-slate-700">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[10px] font-black text-slate-400 uppercase tracking-widest">
                          <span className="flex items-center gap-1"><Target size={12} /> Target Size</span>
                        </div>
                        <p className="text-[9px] font-medium text-slate-400 leading-tight">
                          Enter your desired total size. We'll recommend the best level to hit this mark.
                        </p>
                      </div>
                      <div className="relative group">
                        <input
                          type="number" min="0.1" step="0.1"
                          value={targetSize}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (parseFloat(val) < 0) return;
                            setTargetSize(val);
                          }}
                          placeholder="e.g. 5"
                          className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 focus:ring-2 focus:ring-indigo-500 outline-none rounded-xl px-4 py-2.5 font-black text-lg transition-all"
                        />
                        <div className="absolute right-3 top-1/2 -translate-y-1/2 font-black text-slate-400 text-[9px] tracking-widest">MB</div>
                      </div>
                    </div>
                  )}

                  {compression === CompressionLevel.CUSTOM && (
                    <div className="space-y-6 pt-4 animate-in fade-in slide-in-from-top-2 duration-300">
                      {/* Resolution Slider */}
                      <div className="space-y-3">
                        <div className="flex justify-between items-end">
                          <div>
                            <h5 className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1.5 flex items-center gap-1.5">
                              <Minimize2 size={10} /> Resolution
                            </h5>
                            <div className="flex items-center gap-2">
                              <span className={`text-[8px] font-black px-2 py-0.5 rounded-full ${customDpi <= 60 ? 'bg-rose-50 text-rose-600 border border-rose-100' :
                                customDpi <= 100 ? 'bg-amber-50 text-amber-600 border border-amber-100' :
                                  'bg-emerald-50 text-emerald-600 border border-emerald-100'
                                } uppercase tracking-tighter transition-colors`}>
                                {customDpi <= 60 ? 'Worst' : customDpi <= 100 ? 'Fair' : customDpi <= 200 ? 'Good' : 'High'}
                              </span>
                              <div className="relative group">
                                <input
                                  type="number"
                                  value={customDpi}
                                  onChange={(e) => setCustomDpi(Math.max(1, parseInt(e.target.value) || 1))}
                                  className="w-16 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1 text-sm font-black text-slate-700 dark:text-slate-100 outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all font-mono"
                                />
                                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[8px] font-black text-slate-400 uppercase tracking-widest pointer-events-none">DPI</span>
                              </div>
                            </div>
                          </div>
                          <div className="text-right">
                            <span className="text-[8px] font-black text-slate-300 dark:text-slate-500 uppercase tracking-[0.2em] block mb-1.5">Presets</span>
                            <div className="flex gap-1.5 justify-end">
                              {[72, 96, 150, 300].map(m => (
                                <button
                                  key={m}
                                  onClick={() => setCustomDpi(m)}
                                  className={`text-[8px] font-black px-2 py-1 rounded-md transition-all ${customDpi === m ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-200 scale-105' : 'bg-slate-100 dark:bg-slate-700 text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-600'}`}
                                >
                                  {m}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>

                        <input
                          type="range" min="30" max="300" step="1"
                          value={customDpi}
                          onChange={(e) => setCustomDpi(parseInt(e.target.value))}
                          className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full appearance-none accent-indigo-600 cursor-pointer hover:accent-indigo-500 transition-all outline-none"
                        />

                        <div className="flex justify-between text-[7px] font-black uppercase text-slate-400 dark:text-slate-500 tracking-[0.15em] px-0.5">
                          <span>Blurry</span>
                          <span>Balanced</span>
                          <span>Sharp</span>
                          <span>Original</span>
                        </div>
                      </div>

                      {/* Quality Slider */}
                      <div className="space-y-3 pt-2">
                        <div className="flex justify-between items-end">
                          <div>
                            <h5 className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1.5 flex items-center gap-1.5">
                              <Image size={10} /> Image Quality
                            </h5>
                            <div className="flex items-center gap-2">
                              <span className={`text-[8px] font-black px-2 py-0.5 rounded-full ${customQuality <= 0.3 ? 'bg-rose-50 text-rose-600 border border-rose-100' :
                                customQuality <= 0.6 ? 'bg-amber-50 text-amber-600 border border-amber-100' :
                                  'bg-emerald-50 text-emerald-600 border border-emerald-100'
                                } uppercase tracking-tighter transition-colors`}>
                                {customQuality <= 0.3 ? 'Lowest' : customQuality <= 0.6 ? 'Medium' : 'Premium'}
                              </span>
                              <div className="relative group">
                                <input
                                  type="number"
                                  value={Math.round(customQuality * 100)}
                                  onChange={(e) => setCustomQuality(Math.min(100, Math.max(1, parseInt(e.target.value) || 1)) / 100)}
                                  className="w-16 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1 text-sm font-black text-slate-700 dark:text-slate-100 outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all font-mono"
                                />
                                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[8px] font-black text-slate-400 uppercase tracking-widest pointer-events-none">%</span>
                              </div>
                            </div>
                          </div>
                          <div className="text-right">
                            <span className="text-[8px] font-black text-slate-300 dark:text-slate-500 uppercase tracking-[0.2em] block mb-1.5">Presets</span>
                            <div className="flex gap-1.5 justify-end">
                              {[25, 50, 75, 90].map(m => (
                                <button
                                  key={m}
                                  onClick={() => setCustomQuality(m / 100)}
                                  className={`text-[8px] font-black px-2 py-1 rounded-md transition-all ${Math.round(customQuality * 100) === m ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-200 scale-105' : 'bg-slate-100 dark:bg-slate-700 text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-600'}`}
                                >
                                  {m}%
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>

                        <input
                          type="range" min="0.1" max="1.0" step="0.05"
                          value={customQuality}
                          onChange={(e) => setCustomQuality(parseFloat(e.target.value))}
                          className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full appearance-none accent-indigo-600 cursor-pointer hover:accent-indigo-500 transition-all outline-none"
                        />

                        <div className="flex justify-between text-[7px] font-black uppercase text-slate-400 dark:text-slate-500 tracking-[0.15em] px-0.5">
                          <span>Smallest</span>
                          <span>Balanced</span>
                          <span>Best Quality</span>
                        </div>
                      </div>
                    </div>
                  )}
                </>
              )}

              <div className="pt-2">
                {status === MergeStatus.SUCCESS ? (
                  <div className="flex flex-col gap-2">
                    <a
                      href={downloadUrl!}
                      download={files.length === 1 ? `compressed_${files[0].name}` : `compressed_pdfs.zip`}
                      className="w-full h-14 flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-black shadow-lg shadow-emerald-500/20 transition-all hover:scale-[1.02]"
                    >
                      <Download size={20} />
                      Download Files
                    </a>
                    <button onClick={reset} className="w-full py-3 h-12 flex items-center justify-center gap-2 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl font-bold hover:bg-slate-200 transition-colors">
                      <RefreshCw size={16} /> New Session
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={handleCompress}
                    disabled={status === MergeStatus.PROCESSING || files.length === 0}
                    className="w-full h-16 relative overflow-hidden flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-100 dark:disabled:bg-slate-800 disabled:text-slate-400 text-white rounded-2xl font-black text-lg transition-all hover:scale-[1.01] active:translate-y-0.5 group shadow-xl shadow-indigo-500/20"
                  >
                    {status === MergeStatus.PROCESSING && (
                      <div className="absolute bottom-0 left-0 h-1 bg-white/30 transition-all duration-300" style={{ width: `${compressionProgress}%` }} />
                    )}
                    {status === MergeStatus.PROCESSING ? (
                      <div className="flex items-center gap-2">
                        <Loader2 size={18} className="animate-spin" />
                        <span className="text-sm uppercase tracking-widest">Optimizing... {compressionProgress}%</span>
                      </div>
                    ) : (
                      <>
                        START COMPRESSION
                        <TrendingDown size={18} className="group-hover:translate-x-1 group-hover:translate-y-1 transition-transform" />
                      </>
                    )}
                  </button>
                )}
                {error && <div className="mt-4 p-3 bg-rose-50 text-rose-600 rounded-xl flex items-center gap-2 border border-rose-100 font-bold text-[10px] uppercase tracking-wider"><AlertCircle size={14} /> {error} </div>}
              </div>
            </div>
          </div>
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
