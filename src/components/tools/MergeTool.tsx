import React, { useState, useMemo, useEffect } from 'react';
import { FileUploader } from '../FileUploader';
import { FileList } from '../FileList';
import { ToolType, UploadedFile, MergeStatus, CompressionLevel } from '../../types';
import { mergePdfs, formatFileSize, setPdfMetadata } from '../../services/pdfService';
import { Download, Loader2, AlertCircle, RefreshCw, Settings, Info, Gauge, Files, CheckCircle2, Sparkles, Layout } from 'lucide-react';
import { ShareButtons } from '../ShareButtons';
import { GoogleAd } from '../GoogleAd';
import { ToolInitialHeader } from '../ToolInitialHeader';
import { useTranslation } from 'react-i18next';


import { ProtectedDocumentModal } from '../ProtectedDocumentModal';
import { EncryptionWarningModal } from '../EncryptionWarningModal';
import { PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

// Initialize worker
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

export const MergeTool = ({ initialFile = null, onSelectTool }: { initialFile?: UploadedFile | null, onSelectTool?: (tool: ToolType) => void }) => {
  const { t } = useTranslation();
  const [files, setFiles] = useState<UploadedFile[]>(initialFile ? [initialFile] : []);
  const [status, setStatus] = useState<MergeStatus>(MergeStatus.IDLE);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [压缩, setCompression] = useState<CompressionLevel>(CompressionLevel.NONE);
  const [finalSize, setFinalSize] = useState<string | null>(null);
  const [showProtectedModal, setShowProtectedModal] = useState(false);
  const [showEncryptedModal, setShowEncryptedModal] = useState(false);
  const [encryptedFileName, setEncryptedFileName] = useState('');
  const [encryptedFileType, setEncryptedFileType] = useState('');

  // Handle initialFile changes
  useEffect(() => {
    if (initialFile) {
      setFiles(prev => {
        // Only add if not already in the list
        if (prev.some(f => f.id === initialFile.id || (f.file.name === initialFile.file.name && f.file.size === initialFile.file.size))) {
          return prev;
        }
        return [...prev, initialFile];
      });
    }
  }, [initialFile]);

  const totalInputSize = useMemo(() => files.reduce((acc, f) => acc + f.file.size, 0), [files]);

  const handleFilesSelected = async (newFiles: UploadedFile[]) => {
    const safeFiles: UploadedFile[] = [];
    let hasEncrypted = false;

    for (const uploadedFile of newFiles) {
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
          safeFiles.push(uploadedFile);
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
      setFiles((prev) => [...prev, ...safeFiles]);
      if (status === MergeStatus.SUCCESS) {
        resetMergeState();
      }
    }
  };

  const resetMergeState = () => {
    setStatus(MergeStatus.IDLE);
    if (downloadUrl) {
      URL.revokeObjectURL(downloadUrl);
      setDownloadUrl(null);
    }
    setErrorMessage(null);
    setFinalSize(null);
  };

  const handleRemoveFile = (id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
    if (status === MergeStatus.SUCCESS) resetMergeState();
  };

  const handleMoveUp = (index: number) => {
    if (index === 0) return;
    setFiles((prev) => {
      const newFiles = [...prev];
      [newFiles[index - 1], newFiles[index]] = [newFiles[index], newFiles[index - 1]];
      return newFiles;
    });
    if (status === MergeStatus.SUCCESS) resetMergeState();
  };

  const handleMoveDown = (index: number) => {
    if (index === files.length - 1) return;
    setFiles((prev) => {
      const newFiles = [...prev];
      [newFiles[index + 1], newFiles[index]] = [newFiles[index], newFiles[index + 1]];
      return newFiles;
    });
    if (status === MergeStatus.SUCCESS) resetMergeState();
  };

  const handleMerge = async () => {
    if (files.length < 2) return;

    setStatus(MergeStatus.PROCESSING);
    setErrorMessage(null);
    setFinalSize(null);

    try {
      const rawFiles = files.map((f) => f.file);
      const mergedPdfBytes = await mergePdfs(rawFiles, 压缩);

      const tempFile = new File([mergedPdfBytes as any], 'temp.pdf', { type: 'application/pdf' });
      const bytesWithProducer = await setPdfMetadata(tempFile, { producer: 'CraniumIT - PDF Tools', creator: 'CraniumIT - PDF Tools' });

      const blob = new Blob([bytesWithProducer], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);

      setDownloadUrl(url);
      setFinalSize(formatFileSize(blob.size));
      setStatus(MergeStatus.SUCCESS);
    } catch (error) {
      console.error("Merge error:", error);
      setErrorMessage(t("An error occurred while merging."));
      setStatus(MergeStatus.ERROR);
    }
  };

  const handleReset = () => {
    if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    setFiles([]);
    setStatus(MergeStatus.IDLE);
    setDownloadUrl(null);
    setErrorMessage(null);
    setFinalSize(null);
    setCompression(CompressionLevel.NONE);
  };

  const getEstimatedSize = (level: CompressionLevel) => {
    let multiplier = 1;
    switch (level) {
      case CompressionLevel.LOSSLESS: multiplier = 0.9; break;
      case CompressionLevel.MEDIUM: multiplier = 0.5; break;
      case CompressionLevel.HIGH: multiplier = 0.25; break;
      default: multiplier = 1;
    }
    return formatFileSize(totalInputSize * multiplier);
  };

  if (files.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-start p-6 sm:p-12 pt-20 overflow-y-auto bg-slate-50/30 dark:bg-transparent transition-colors">
        <div className="w-full max-w-4xl space-y-12">
          <ToolInitialHeader
            title={t("Merge PDF")}
            subtitle={t("Combine multiple PDF files into a single document in your preferred order with optional compression.")}
            icon={Files}
          />

          {onSelectTool && (
            <div className="flex justify-center mb-6 -mt-8">
              <button
                onClick={() => onSelectTool(ToolType.MERGE_MOBILE)}
                className="flex items-center gap-2 px-4 py-2 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-xl text-xs font-black uppercase tracking-widest border border-indigo-100 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-all shadow-sm"
              >
                <Layout size={16} />
                {t("Switch to mobile version")}
              </button>
            </div>
          )}

          <div className="flex justify-center -mt-6">
            <ShareButtons title={t("Merge PDF Files - Secure & Private")} />
          </div>



          <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] shadow-2xl shadow-indigo-100 dark:shadow-none border border-slate-100 dark:border-slate-700 p-8 sm:p-12 transition-all">
            <FileUploader
              onFilesSelected={handleFilesSelected}
              title={t("Upload your PDFs")}
              subtitle={t("Select the documents you want to combine")}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 rounded-2xl flex items-center justify-center mb-4"><Download size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t("Easy Download")}</h4>
              <p className="text-xs text-slate-400 dark:text-slate-500">{t("Save your merged PDF instantly.")}</p>
            </div>
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-sky-50 dark:bg-sky-900/40 text-sky-600 dark:text-sky-400 rounded-2xl flex items-center justify-center mb-4"><Settings size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t("Smart Order")}</h4>
              <p className="text-xs text-slate-400 dark:text-slate-500">{t("Rearrange pages before merging.")}</p>
            </div>
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-emerald-50 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 rounded-2xl flex items-center justify-center mb-4"><Gauge size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t("Compression")}</h4>
              <p className="text-xs text-slate-400 dark:text-slate-500">{t("Reduce size while combining.")}</p>
            </div>
          </div>

          {/* TECHNOLOGY BEHIND THE MAGIC SECTION */}
          <div className="mt-12 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <div className="relative p-8 rounded-[2.5rem] bg-gradient-to-br from-indigo-50/50 to-sky-50/50 dark:from-indigo-900/10 dark:to-sky-900/10 border border-indigo-100 dark:border-indigo-800 overflow-hidden shadow-sm">
              <div className="absolute -right-8 -bottom-8 opacity-[0.03] dark:opacity-[0.05] pointer-events-none">
                <Files size={200} />
              </div>

              <div className="relative z-10 space-y-8">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 bg-white dark:bg-slate-800 rounded-2xl flex items-center justify-center shadow-sm border border-slate-100 dark:border-slate-800">
                    <Files size={28} className="text-indigo-600 dark:text-indigo-400" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">{t('merge_info.title')}</h2>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest leading-none mt-1">{t('merge_info.subtitle')}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                  <div className="space-y-5">
                    <div className="flex items-center gap-2">
                      <div className="w-10 h-10 bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 rounded-xl flex items-center justify-center shrink-0 shadow-sm">
                        <RefreshCw size={20} />
                      </div>
                      <h3 className="font-black text-xl text-slate-800 dark:text-white">{t('merge_info.what_title')}</h3>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed font-bold">
                      {t('merge_info.what_desc')}
                    </p>
                    <ul className="space-y-3">
                      {[1, 2, 3, 4].map((i) => (
                        <li key={i} className="flex items-start gap-3 group">
                          <div className="mt-1.5 w-2 h-2 rounded-full bg-indigo-500 group-hover:scale-125 transition-transform shrink-0 shadow-sm shadow-indigo-500/20" />
                          <span className="text-sm text-slate-600 dark:text-slate-400 font-bold group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                            {t(`merge_info.what_item${i}`)}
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
                      <h3 className="font-black text-xl text-slate-800 dark:text-white">{t('merge_info.why_title')}</h3>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed font-bold">
                      {t('merge_info.why_desc')}
                    </p>
                    <ul className="space-y-3">
                      {[1, 2, 3, 4].map((i) => (
                        <li key={i} className="flex items-start gap-3 group">
                          <div className="mt-1.5 w-2 h-2 rounded-full bg-emerald-500 group-hover:scale-125 transition-transform shrink-0 shadow-sm shadow-emerald-500/20" />
                          <span className="text-sm text-slate-600 dark:text-slate-400 font-bold group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                            {t(`merge_info.why_item${i}`)}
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
                      <h3 className="font-black text-xl text-slate-800 dark:text-white">{t('merge_info.tech_title')}</h3>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">{t('merge_info.tech_subtitle')}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {[1, 2, 3, 4].map((i) => (
                      <div key={i} className="p-4 rounded-2xl bg-white/50 dark:bg-slate-800/50 border border-indigo-50 dark:border-indigo-900/20 hover:border-indigo-200 transition-colors">
                        <h4 className="font-black text-sm text-indigo-600 dark:text-indigo-400 mb-1">{t(`merge_info.tech_item${i}`)}</h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{t(`merge_info.tech_item${i}_desc`)}</p>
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
    <div className="flex-1 overflow-y-auto p-4 sm:p-8 space-y-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700">
          <div>
            <h1 className="text-2xl font-black text-slate-800 dark:text-slate-100">{t("Merge Files")}</h1>
            <p className="text-slate-500 text-sm font-medium">{t("Arrange your documents in the exact order you need.")}</p>
          </div>
          <div className="flex items-center gap-6">
            <ShareButtons title={t("Merging PDFs with CraniumIT - PDF Tools")} />
            <div className="flex gap-3">
              <button
                onClick={() => document.getElementById('add-more-input-merge')?.click()}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 font-bold text-sm shadow-lg shadow-indigo-600/20 transition-all active:scale-95"
              >
                {t("Add More")}
              </button>
              <input
                type="file"
                id="add-more-input-merge"
                className="hidden"
                multiple
                accept="application/pdf"
                onChange={(e) => {
                  if (e.target.files) {
                    const newFiles: UploadedFile[] = Array.from(e.target.files).map((file: File) => ({
                      id: Math.random().toString(36).substring(7),
                      file,
                      name: file.name,
                      size: formatFileSize(file.size)
                    }));
                    handleFilesSelected(newFiles);
                    e.target.value = '';
                  }
                }}
              />
              <button
                onClick={handleReset}
                className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 transition-colors font-bold text-sm"
              >
                {t("Reset")}
              </button>
              {onSelectTool && (
                <button
                  onClick={() => onSelectTool(ToolType.MERGE_MOBILE)}
                  className="px-4 py-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 transition-colors font-bold text-sm border border-indigo-100 dark:border-indigo-800"
                  title={t("Switch to mobile optimized version")}
                >
                  <Layout size={18} className="sm:hidden" />
                  <span className="hidden sm:inline">{t("Switch to Mobile")}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 p-8 space-y-8 overflow-hidden">
          <FileList
            files={files}
            title={t("Merge Sequence")}
            subtitle={t("Files will be merged in this exact order")}
            onRemove={handleRemoveFile}
            onMoveUp={handleMoveUp}
            onMoveDown={handleMoveDown}
          />

          {files.length === 1 && (
            <div className="flex items-center gap-2 text-amber-600 dark:text-amber-500 bg-amber-50 dark:bg-amber-900/20 p-4 rounded-2xl text-sm border border-amber-100">
              <AlertCircle size={18} />
              <span className="font-medium">{t("Please add at least one more file to enable merging.")}</span>
            </div>
          )}

          <div className="pt-8 border-t border-slate-100 dark:border-slate-700 space-y-8">
            {status !== MergeStatus.SUCCESS && (
              <div className="bg-slate-50 dark:bg-slate-900/50 p-6 rounded-2xl border border-slate-200 dark:border-slate-700">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">{t("Compression Settings")}</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{t("Optimize file size while merging.")}</p>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs bg-indigo-50 dark:bg-indigo-900/30 px-3 py-1.5 rounded-full text-indigo-700 dark:text-indigo-300 font-bold border border-indigo-100 dark:border-indigo-800">
                      <Gauge size={14} />
                      <span>{t("Est. Output")}: ~{getEstimatedSize(压缩)}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                      { level: CompressionLevel.NONE, label: t('None'), desc: t('Max Quality') },
                      { level: CompressionLevel.LOSSLESS, label: t('Lossless'), desc: t('Optimized') },
                      { level: CompressionLevel.MEDIUM, label: t('Medium'), desc: t('Balanced') },
                      { level: CompressionLevel.HIGH, label: t('High'), desc: t('Compact') }
                    ].map((opt) => (
                      <button
                        key={opt.level}
                        onClick={() => setCompression(opt.level)}
                        className={`
                        flex flex-col items-center p-4 rounded-2xl border-2 transition-all text-center gap-1
                        ${压缩 === opt.level
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-lg shadow-indigo-600/20'
                            : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-100 dark:border-slate-700 hover:border-indigo-300'
                          }`}
                      >
                        <span className="text-sm font-black tracking-tight">{opt.label}</span>
                        <span className={`text-[10px] font-medium ${压缩 === opt.level ? 'opacity-80' : 'text-slate-400'}`}>
                          {opt.desc}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-col items-center gap-4">
              {status === MergeStatus.SUCCESS ? (
                <div className="w-full space-y-4 animate-in fade-in slide-in-from-bottom-2">
                  <div className="p-4 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 rounded-2xl text-sm font-bold text-center flex items-center justify-center gap-3">
                    <div className="bg-emerald-100 dark:bg-emerald-800 p-1.5 rounded-full"><Gauge size={16} /></div>
                    <span>{t("Merged Success • Output Size: {{size}}", { size: finalSize })}</span>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-4 w-full">
                    <a
                      href={downloadUrl!}
                      download="merged_document.pdf"
                      className="flex-1 flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-8 py-4 rounded-2xl font-black shadow-xl shadow-emerald-600/20 transition-all hover:scale-[1.02] active:scale-95"
                    >
                      <Download size={22} />
                      {t("Download PDF")}
                    </a>
                    <button
                      onClick={handleReset}
                      className="flex-initial flex items-center justify-center gap-2 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 px-8 py-4 rounded-2xl font-bold transition-all hover:bg-slate-200"
                    >
                      <RefreshCw size={20} />
                      {t("Start Over")}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={handleMerge}
                  disabled={files.length < 2 || status === MergeStatus.PROCESSING}
                  className="w-full flex items-center justify-center gap-3 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-200 dark:disabled:bg-slate-700 disabled:cursor-not-allowed text-white px-8 py-5 rounded-2xl font-black text-lg shadow-2xl shadow-indigo-600/20 transition-all hover:scale-[1.01] active:scale-95 group"
                >
                  {status === MergeStatus.PROCESSING ? (
                    <>
                      <Loader2 size={24} className="animate-spin" />
                      {t("Merging Documents...")}
                    </>
                  ) : (
                    <>
                      {t("Merge {{count}} Files", { count: files.length })}
                      <Download size={22} className="group-hover:translate-y-0.5 transition-transform" />
                    </>
                  )}
                </button>
              )}
            </div>

            {errorMessage && (
              <div className="p-4 bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 rounded-2xl flex items-center gap-3 border border-rose-100 font-bold text-sm">
                <AlertCircle size={20} />
                {errorMessage}
              </div>
            )}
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
