import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { FileUploader } from '../FileUploader';
import { UploadedFile, MergeStatus, ToolType } from '../../types';
import { addPageNumbers, removePageNumbers, PageNumberPosition, PageNumberFormat, setPdfMetadata, getDefaultPdfProducer } from '../../services/pdfService';
import { Download, Loader2, AlertCircle, Trash2, Hash, LayoutTemplate, RefreshCw, Eraser, Plus, Files, File as FileIcon, CheckCircle2, Sparkles, Layout } from 'lucide-react';
import { ToolInitialHeader } from '../ToolInitialHeader';
import JSZip from 'jszip';
import * as pdfjsLib from 'pdfjs-dist';
import { ProtectedDocumentModal } from '../ProtectedDocumentModal';
import { EncryptionWarningModal } from '../EncryptionWarningModal';
import { PDFDocument } from 'pdf-lib';

// Set worker
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

export const PageNumberTool = ({ initialFile = null, onSelectTool }: { initialFile?: UploadedFile | null, onSelectTool?: (tool: ToolType) => void }) => {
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
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<number>(0);

  // Options
  const [startFrom, setStartFrom] = useState<number>(1);
  const [position, setPosition] = useState<PageNumberPosition>('bc'); // bottom-center
  const [format, setFormat] = useState<PageNumberFormat>('p-n-of-total');
  const [fontFamily, setFontFamily] = useState<string>('Helvetica');
  const [isBold, setIsBold] = useState<boolean>(false);
  const [isItalic, setIsItalic] = useState<boolean>(false);
  const [isUnderline, setIsUnderline] = useState<boolean>(false);
  const [color, setColor] = useState<string>('#0f172a');
  const [mode, setMode] = useState<'add' | 'remove'>('add');

  const handleFilesSelected = async (selectedFiles: UploadedFile[]) => {
    if (selectedFiles.length > 0) {
      const safeFiles: UploadedFile[] = [];

      // Check for encryption
      for (const uploadedFile of selectedFiles) {
        console.log("Checking encryption for page numbers:", uploadedFile.name);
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
            console.log("Blocking encrypted file for page numbers:", uploadedFile.name, { encryptionMethod });
            setEncryptedFileName(uploadedFile.name);
            setEncryptedFileType(encryptionMethod);
            setShowEncryptedModal(true);
          } else {
            safeFiles.push(uploadedFile);
          }
        } catch (error: any) {
          console.error("Error checking PDF security:", error);
          if (error.name === 'PasswordException' || error.message?.includes('password')) {
            setEncryptedFileName(uploadedFile.name);
            setEncryptedFileType('Password Protected');
            setShowEncryptedModal(true);
          }
        }
      }

      if (safeFiles.length === 0) return;

      if (activeTab === 'single') {
        setFiles([safeFiles[0]]);
      } else {
        setFiles(prev => [...prev, ...safeFiles]);
      }
      setStatus(MergeStatus.IDLE);
      setDownloadUrl(null);
      setError(null);
      setProgress(0);
    }
  };

  const removeFile = (id: string) => {
    setFiles(prev => prev.filter(f => f.id !== id));
  };

  const handleProcess = async () => {
    if (files.length === 0) return;
    setStatus(MergeStatus.PROCESSING);
    setError(null);
    setProgress(0);

    try {
      if (files.length === 1) {
        let pdfBytes;
        if (mode === 'add') {
          pdfBytes = await addPageNumbers(files[0].file, startFrom, position, format, fontFamily, isBold, isItalic, isUnderline, color);
        } else {
          pdfBytes = await removePageNumbers(files[0].file, position, color);
        }
        const tempFile = new File([pdfBytes as any], 'temp.pdf', { type: 'application/pdf' });
        const bytesWithProducer = await setPdfMetadata(tempFile, { producer: getDefaultPdfProducer(), creator: getDefaultPdfProducer() });
        const blob = new Blob([bytesWithProducer], { type: 'application/pdf' });
        const url = URL.createObjectURL(blob);
        setDownloadUrl(url);
      } else {
        const zip = new JSZip();
        for (let i = 0; i < files.length; i++) {
          let pdfBytes;
          if (mode === 'add') {
            pdfBytes = await addPageNumbers(files[i].file, startFrom, position, format, fontFamily, isBold, isItalic, isUnderline, color);
          } else {
            pdfBytes = await removePageNumbers(files[i].file, position, color);
          }
          const tempFile = new File([pdfBytes as any], 'temp.pdf', { type: 'application/pdf' });
          const bytesWithProducer = await setPdfMetadata(tempFile, { producer: getDefaultPdfProducer(), creator: getDefaultPdfProducer() });
          zip.file(`numbered_${files[i].name}`, bytesWithProducer);
          setProgress(Math.round(((i + 1) / files.length) * 100));
        }

        const zipBlob = await zip.generateAsync({ type: 'blob' });
        const url = URL.createObjectURL(zipBlob);
        setDownloadUrl(url);
      }
      setStatus(MergeStatus.SUCCESS);
    } catch (err) {
      console.error(err);
      setError(t('page_number_tool.error_process'));
      setStatus(MergeStatus.ERROR);
    }
  };

  const reset = () => {
    setFiles([]);
    setStatus(MergeStatus.IDLE);
    setDownloadUrl(null);
    setError(null);
    setProgress(0);
  };

  if (files.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-start p-6 sm:p-12 pt-20 overflow-y-auto bg-slate-50/30 dark:bg-transparent transition-colors">
        <div className="w-full max-w-4xl space-y-12">
          <ToolInitialHeader
            title={t('page_number_tool.title')}
            subtitle={t('page_number_tool.subtitle')}
            icon={Hash}
            shareTitle={`${t("Add PDF Page Numbers Title")} | PDFZaf - PDF Tools`}
            afterHeader={onSelectTool ? (
              <div className="flex justify-center mb-6 -mt-8">
                <button
                  onClick={() => onSelectTool(ToolType.NUMBER_PAGES_MOBILE)}
                  className="flex items-center gap-2 px-4 py-2 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-xl text-xs font-black uppercase tracking-widest border border-indigo-100 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-all shadow-sm"
                >
                  <Layout size={16} />
                  {t("Switch to mobile version")}
                </button>
              </div>
            ) : undefined}
          />

          <div className="flex justify-center mt-4">
            <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm">
              <button
                onClick={() => setActiveTab('single')}
                className={`flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold text-sm transition-all ${activeTab === 'single' ? 'bg-white dark:bg-slate-700 text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
              >
                <FileIcon size={18} />
                {t('Single Mode')}
              </button>
              <button
                onClick={() => setActiveTab('batch')}
                className={`flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold text-sm transition-all ${activeTab === 'batch' ? 'bg-white dark:bg-slate-700 text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
              >
                <Files size={18} />
                {t('Batch Mode')}
              </button>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] shadow-2xl shadow-indigo-100 dark:shadow-none border border-slate-100 dark:border-slate-700 p-8 sm:p-12 transition-all">
            <FileUploader
              onFilesSelected={handleFilesSelected}
              title={activeTab === 'single' ? t('page_number_tool.upload_title') : t('page_number_tool.upload_title') + ' (Batch)'}
              subtitle={activeTab === 'single' ? t('page_number_tool.upload_subtitle') : t('Select multiple PDF files to add page numbers')}
              allowMultiple={activeTab === 'batch'}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 rounded-2xl flex items-center justify-center mb-4"><Hash size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t('page_number_tool.total_control')}</h4>
              <p className="text-xs text-slate-400 dark:text-slate-500">{t('page_number_tool.total_control_desc')}</p>
            </div>
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-sky-50 dark:bg-sky-900/40 text-sky-600 dark:text-sky-400 rounded-2xl flex items-center justify-center mb-4"><LayoutTemplate size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t('page_number_tool.easy_format')}</h4>
              <p className="text-xs text-slate-400 dark:text-slate-500">{t('page_number_tool.easy_format_desc')}</p>
            </div>
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-emerald-50 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 rounded-2xl flex items-center justify-center mb-4"><Download size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t('page_number_tool.instant_save')}</h4>
              <p className="text-xs text-slate-400 dark:text-slate-500">{t('page_number_tool.instant_save_desc')}</p>
            </div>
          </div>

          {/* TECHNOLOGY BEHIND THE MAGIC SECTION */}
          <div className="mt-12 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <div className="relative p-8 rounded-[2.5rem] bg-gradient-to-br from-indigo-50/50 to-sky-50/50 dark:from-indigo-900/10 dark:to-sky-900/10 border border-indigo-100 dark:border-indigo-800 overflow-hidden shadow-sm">
              <div className="absolute -right-8 -bottom-8 opacity-[0.03] dark:opacity-[0.05] pointer-events-none">
                <Hash size={200} />
              </div>

              <div className="relative z-10 space-y-8">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 bg-white dark:bg-slate-800 rounded-2xl flex items-center justify-center shadow-sm border border-slate-100 dark:border-slate-800">
                    <Hash size={28} className="text-indigo-600 dark:text-indigo-400" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">{t('page_number_info.title')}</h2>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest leading-none mt-1">{t('page_number_info.subtitle')}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                  <div className="space-y-5">
                    <div className="flex items-center gap-2">
                      <div className="w-10 h-10 bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 rounded-xl flex items-center justify-center shrink-0 shadow-sm">
                        <RefreshCw size={20} />
                      </div>
                      <h3 className="font-black text-xl text-slate-800 dark:text-white">{t('page_number_info.what_title')}</h3>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed font-bold">
                      {t('page_number_info.what_desc')}
                    </p>
                    <ul className="space-y-3">
                      {[1, 2, 3, 4].map((i) => (
                        <li key={i} className="flex items-start gap-3 group">
                          <div className="mt-1.5 w-2 h-2 rounded-full bg-indigo-500 group-hover:scale-125 transition-transform shrink-0 shadow-sm shadow-indigo-500/20" />
                          <span className="text-sm text-slate-600 dark:text-slate-400 font-bold group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                            {t(`page_number_info.what_item${i}`)}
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
                      <h3 className="font-black text-xl text-slate-800 dark:text-white">{t('page_number_info.why_title')}</h3>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed font-bold">
                      {t('page_number_info.why_desc')}
                    </p>
                    <ul className="space-y-3">
                      {[1, 2, 3, 4].map((i) => (
                        <li key={i} className="flex items-start gap-3 group">
                          <div className="mt-1.5 w-2 h-2 rounded-full bg-emerald-500 group-hover:scale-125 transition-transform shrink-0 shadow-sm shadow-emerald-500/20" />
                          <span className="text-sm text-slate-600 dark:text-slate-400 font-bold group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                            {t(`page_number_info.why_item${i}`)}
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
                      <h3 className="font-black text-xl text-slate-800 dark:text-white">{t('page_number_info.tech_title')}</h3>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">{t('page_number_info.tech_subtitle')}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {[1, 2, 3, 4].map((i) => (
                      <div key={i} className="p-4 rounded-2xl bg-white/50 dark:bg-slate-800/50 border border-indigo-50 dark:border-indigo-900/20 hover:border-indigo-200 transition-colors">
                        <h4 className="font-black text-sm text-indigo-600 dark:text-indigo-400 mb-1">{t(`page_number_info.tech_item${i}`)}</h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{t(`page_number_info.tech_item${i}_desc`)}</p>
                      </div>
                    ))}
                  </div>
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
  }

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-8">
      <div className="max-w-[1600px] mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 rounded-2xl flex items-center justify-center">
              {activeTab === 'batch' ? <Files size={24} /> : <Hash size={24} />}
            </div>
            <div>
              <h1 className="text-2xl font-black text-slate-800 dark:text-slate-100">{t('page_number_tool.header')}</h1>
              <p className="text-slate-500 text-sm font-medium">
                {files.length} {files.length === 1 ? 'document' : 'documents'} loaded
              </p>
            </div>
          </div>
          <div className="flex gap-3">
            <button onClick={reset} className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 transition-colors font-bold text-sm">
              {t('Change File')}
            </button>
            {onSelectTool && (
              <button
                onClick={() => onSelectTool(ToolType.NUMBER_PAGES_MOBILE)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-800 transition-all font-bold text-sm"
                title={t("Switch to mobile optimized version")}
              >
                <Layout size={18} />
                <span className="hidden sm:inline">{t("Switch to Mobile")}</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col xl:flex-row gap-8 items-start">
          {/* File List */}
          <div className="w-full xl:w-1/3 shrink-0">
            <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col h-[600px] xl:h-[800px]">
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
                {files.map((file) => (
                  <div key={file.id} className="flex items-center justify-between p-3 bg-white dark:bg-slate-800/40 rounded-xl border border-slate-100 dark:border-slate-700 shadow-sm">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 bg-indigo-50 dark:bg-indigo-900/30 rounded-lg flex items-center justify-center text-indigo-500 shrink-0">
                        <FileIcon size={16} />
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-slate-700 dark:text-slate-200 text-sm truncate">{file.name}</div>
                        <div className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{file.size}</div>
                      </div>
                    </div>
                    {status !== MergeStatus.SUCCESS ? (
                      <button onClick={() => removeFile(file.id)} className="shrink-0 p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-lg transition-all">
                        <Trash2 size={16} />
                      </button>
                    ) : (
                      <div className="shrink-0 text-emerald-500">
                        <CheckCircle2 size={18} />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Settings Panel */}
          <div className="flex-1 w-full space-y-6">
            <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 p-8 space-y-8">
              {/* Mode Toggle */}
              {status !== MergeStatus.SUCCESS && (
                <div className="flex bg-slate-100 dark:bg-slate-900/50 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-800">
                  <button
                    onClick={() => setMode('add')}
                    className={`flex-1 flex items-center justify-center gap-2 py-3.5 rounded-xl font-bold transition-all ${mode === 'add' ? 'bg-white dark:bg-slate-800 text-indigo-600 shadow-sm' : 'text-slate-500 hover:bg-white/50 dark:hover:bg-slate-800/50'}`}
                  >
                    <Plus size={18} />
                    {t('page_number_tool.add_mode')}
                  </button>
                  <button
                    onClick={() => setMode('remove')}
                    className={`flex-1 flex items-center justify-center gap-2 py-3.5 rounded-xl font-bold transition-all ${mode === 'remove' ? 'bg-white dark:bg-slate-800 text-rose-600 shadow-sm' : 'text-slate-500 hover:bg-white/50 dark:hover:bg-slate-800/50'}`}
                  >
                    <Eraser size={18} />
                    {t('page_number_tool.remove_mode')}
                  </button>
                </div>
              )}

              {/* Main Controls */}
              {status !== MergeStatus.SUCCESS && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                  <div className="space-y-6">
                    {mode === 'add' ? (
                      <>
                        <div>
                          <label className="block text-sm font-black text-slate-700 dark:text-slate-200 mb-4 uppercase tracking-widest text-[10px]">{t('page_number_tool.basic_config')}</label>
                          <div className="bg-slate-50 dark:bg-slate-900/50 p-6 rounded-2xl border border-slate-100 dark:border-slate-800">
                            <label className="block text-sm font-bold text-slate-700 dark:text-slate-200 mb-2">{t('page_number_tool.start_from')}</label>
                            <input
                              type="number"
                              value={startFrom}
                              onChange={(e) => setStartFrom(parseInt(e.target.value) || 1)}
                              className="w-full p-4 rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-800 focus:ring-2 focus:ring-indigo-500 outline-none font-bold text-xl"
                              min="1"
                            />
                            <p className="text-[10px] font-bold text-slate-400 mt-2 uppercase">{t('page_number_tool.tip_multipart')}</p>
                          </div>
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-4">
                            <label className="block text-sm font-black text-slate-700 dark:text-slate-200 uppercase tracking-widest text-[10px]">{t('page_number_tool.font_style')}</label>
                            <div className="flex gap-1 bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-800">
                              <button onClick={() => setIsBold(!isBold)} className={`w-8 h-8 flex items-center justify-center rounded-lg transition-all font-bold ${isBold ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800'}`}>B</button>
                              <button onClick={() => setIsItalic(!isItalic)} className={`w-8 h-8 flex items-center justify-center rounded-lg transition-all italic font-serif ${isItalic ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800'}`}>I</button>
                              <button onClick={() => setIsUnderline(!isUnderline)} className={`w-8 h-8 flex items-center justify-center rounded-lg transition-all underline ${isUnderline ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800'}`}>U</button>
                            </div>
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-[220px] overflow-y-auto p-4 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-inner">
                            {[
                              { id: 'Helvetica', label: 'Helvetica', css: 'sans-serif' },
                              { id: 'Arial', label: 'Arial', css: 'Arial' },
                              { id: 'TimesRoman', label: 'Times Roman', css: 'serif' },
                              { id: 'Courier', label: 'Monospace', css: 'monospace' },
                              { id: 'Verdana', label: 'Verdana', css: 'Verdana' },
                              { id: 'Georgia', label: 'Georgia', css: 'Georgia' },
                              { id: 'Garamond', label: 'Garamond', css: 'Garamond' },
                              { id: 'Comic Sans MS', label: 'Comic Sans', css: 'Comic Sans MS' },
                              { id: 'Trebuchet MS', label: 'Trebuchet', css: 'Trebuchet MS' },
                            ].map((f) => (
                              <button
                                key={f.id}
                                onClick={() => setFontFamily(f.id)}
                                className={`flex flex-col items-center justify-center p-3 rounded-2xl border-2 transition-all gap-1 ${fontFamily === f.id
                                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-lg shadow-indigo-600/20'
                                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-100 dark:border-slate-800 hover:border-indigo-300'
                                  }`}
                              >
                                <span style={{ fontFamily: f.css }} className="text-xl">Aa</span>
                                <span className={`text-[8px] font-bold uppercase tracking-widest truncate w-full text-center ${fontFamily === f.id ? 'text-indigo-100' : 'text-slate-400'}`}>{f.label}</span>
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <label className="block text-sm font-black text-slate-700 dark:text-slate-200 mb-4 uppercase tracking-widest text-[10px]">{t('page_number_tool.text_format')}</label>
                          <div className="grid grid-cols-1 gap-3">
                            {[
                              { id: 'n', label: t('page_number_tool.simple_number'), example: '1, 2, 3...' },
                              { id: 'p-n', label: t('page_number_tool.page_tag'), example: 'Page 1, Page 2...' },
                              { id: 'p-n-of-total', label: t('page_number_tool.progressive'), example: `Page 1 of N` }
                            ].map((opt) => (
                              <button
                                key={opt.id}
                                onClick={() => setFormat(opt.id as PageNumberFormat)}
                                className={`flex items-center justify-between p-4 rounded-xl border-2 transition-all ${format === opt.id
                                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-lg shadow-indigo-600/20'
                                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-100 dark:border-slate-800 hover:border-indigo-300'
                                  }`}
                              >
                                <div className="text-left">
                                  <div className="font-bold text-sm">{opt.label}</div>
                                  <div className={`text-[10px] font-medium ${format === opt.id ? 'text-indigo-100' : 'text-slate-400'}`}>{opt.example}</div>
                                </div>
                                <LayoutTemplate size={20} className={format === opt.id ? 'opacity-100' : 'opacity-20'} />
                              </button>
                            ))}
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="space-y-6">
                        <label className="block text-sm font-black text-slate-700 dark:text-slate-200 uppercase tracking-widest text-[10px]">{t('page_number_tool.remove_mode')}</label>
                        <div className="bg-rose-50 dark:bg-rose-900/10 p-8 rounded-3xl border border-rose-100 dark:border-rose-900/30 space-y-4">
                          <div className="w-16 h-16 bg-rose-100 dark:bg-rose-900/30 text-rose-600 rounded-2xl flex items-center justify-center mb-6">
                            <Eraser size={32} />
                          </div>
                          <h3 className="text-xl font-black text-slate-800 dark:text-white">{t('page_number_tool.remove_button')}</h3>
                          <p className="text-slate-500 dark:text-slate-400 font-medium leading-relaxed text-sm">
                            {t('page_number_tool.remove_desc')}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="space-y-6">
                    <label className="block text-sm font-black text-slate-700 dark:text-slate-200 mb-4 uppercase tracking-widest text-[10px]">{mode === 'add' ? t('page_number_tool.positioning') : t('page_number_tool.position_to_remove')}</label>
                    <div className="aspect-square bg-slate-50 dark:bg-slate-900 rounded-[2.5rem] border-2 border-dashed border-slate-200 dark:border-slate-800 p-8 flex flex-col items-center justify-center gap-8 group">
                      <div className="relative w-48 h-64 bg-white dark:bg-slate-800 rounded shadow-2xl border border-slate-200 dark:border-slate-700 flex flex-col justify-between p-4 transition-transform group-hover:scale-105 duration-500">
                        <div className="flex justify-between">
                          <button onClick={() => setPosition('tl')} className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${position === 'tl' ? 'bg-indigo-600 scale-125 shadow-lg' : 'bg-slate-100 dark:bg-slate-700 hover:bg-slate-200'}`}>
                            <div className={`w-1.5 h-1.5 rounded-full ${position === 'tl' ? 'bg-white' : 'bg-slate-300'}`}></div>
                          </button>
                          <button onClick={() => setPosition('tc')} className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${position === 'tc' ? 'bg-indigo-600 scale-125 shadow-lg' : 'bg-slate-100 dark:bg-slate-700 hover:bg-slate-200'}`}>
                            <div className={`w-4 h-1 rounded-full ${position === 'tc' ? 'bg-white' : 'bg-slate-300'}`}></div>
                          </button>
                          <button onClick={() => setPosition('tr')} className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${position === 'tr' ? 'bg-indigo-600 scale-125 shadow-lg' : 'bg-slate-100 dark:bg-slate-700 hover:bg-slate-200'}`}>
                            <div className={`w-1.5 h-1.5 rounded-full ${position === 'tr' ? 'bg-white' : 'bg-slate-300'}`}></div>
                          </button>
                        </div>

                        <div className="space-y-2 opacity-5">
                          <div className="h-1.5 bg-slate-900 dark:bg-white rounded w-full"></div>
                          <div className="h-1.5 bg-slate-900 dark:bg-white rounded w-5/6"></div>
                          <div className="h-1.5 bg-slate-900 dark:bg-white rounded w-full"></div>
                        </div>

                        <div className="flex justify-between">
                          <button onClick={() => setPosition('bl')} className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${position === 'bl' ? 'bg-indigo-600 scale-125 shadow-lg' : 'bg-slate-100 dark:bg-slate-700 hover:bg-slate-200'}`}>
                            <div className={`w-1.5 h-1.5 rounded-full ${position === 'bl' ? 'bg-white' : 'bg-slate-300'}`}></div>
                          </button>
                          <button onClick={() => setPosition('bc')} className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${position === 'bc' ? 'bg-indigo-600 scale-125 shadow-lg' : 'bg-slate-100 dark:bg-slate-700 hover:bg-slate-200'}`}>
                            <div className={`w-4 h-1 rounded-full ${position === 'bc' ? 'bg-white' : 'bg-slate-300'}`}></div>
                          </button>
                          <button onClick={() => setPosition('br')} className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${position === 'br' ? 'bg-indigo-600 scale-125 shadow-lg' : 'bg-slate-100 dark:bg-slate-700 hover:bg-slate-200'}`}>
                            <div className={`w-1.5 h-1.5 rounded-full ${position === 'br' ? 'bg-white' : 'bg-slate-300'}`}></div>
                          </button>
                        </div>
                      </div>
                      <div className="text-center">
                        <p className="text-xs font-black uppercase text-slate-400 tracking-widest">{position.replace('t', 'Top ').replace('b', 'Bottom ').replace('l', 'Left').replace('c', 'Center').replace('r', 'Right')}</p>
                      </div>
                    </div>

                    <div className="mt-6">
                      <label className="block text-sm font-black text-slate-700 dark:text-slate-200 mb-4 uppercase tracking-widest text-[10px]">
                        {mode === 'add' ? t('page_number_tool.color_palette') : t('page_number_tool.mask_color')}
                      </label>
                      <div className="flex flex-wrap gap-2 p-4 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-800">
                        {['#ffffff', '#ef4444', '#3b82f6', '#22c55e', '#0f172a', '#eab308', '#f97316', '#a855f7', '#ec4899', '#6366f1'].map((c) => (
                          <button
                            key={c}
                            onClick={() => setColor(c)}
                            className={`w-8 h-8 rounded-full border-2 transition-all ${color === c ? 'border-indigo-500 scale-125 shadow-lg' : 'border-transparent hover:scale-110'}`}
                            style={{ backgroundColor: c }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="pt-8 border-t border-slate-100 dark:border-slate-800">
                {status === MergeStatus.SUCCESS ? (
                  <div className="flex flex-col gap-4">
                    <a
                      href={downloadUrl!}
                      download={files.length === 1 ? `numbered_${files[0].name}` : 'numbered_files.zip'}
                      className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-8 py-5 rounded-2xl font-black shadow-xl shadow-emerald-600/20 transition-all hover:scale-[1.02] active:scale-95 text-xl"
                    >
                      <Download size={24} />
                      {t('page_number_tool.download_button')}
                    </a>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <button onClick={() => setStatus(MergeStatus.IDLE)} className="flex items-center justify-center gap-2 px-8 py-5 rounded-2xl bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 font-bold transition-all hover:bg-indigo-100 dark:hover:bg-indigo-900/40 hover:scale-[1.02] active:scale-100">
                        <RefreshCw size={22} /> {t('page_number_tool.edit_redo')}
                      </button>
                      <button onClick={reset} className="flex items-center justify-center gap-2 px-8 py-5 rounded-2xl bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 font-bold transition-all hover:bg-rose-100 dark:hover:bg-rose-900/40 hover:scale-[1.02] active:scale-100">
                        <Trash2 size={22} /> {t('page_number_tool.discard')}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    onClick={handleProcess}
                    disabled={status === MergeStatus.PROCESSING}
                    className="w-full flex items-center justify-center gap-3 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-200 dark:disabled:bg-slate-700 disabled:cursor-not-allowed text-white px-8 py-5 rounded-2xl font-black text-xl shadow-2xl shadow-indigo-600/20 transition-all hover:scale-[1.01] active:scale-95 group relative overflow-hidden"
                  >
                    {status === MergeStatus.PROCESSING && <div className="absolute bottom-0 left-0 h-1 bg-white/30 transition-all duration-300" style={{ width: `${progress}%` }} />}
                    {status === MergeStatus.PROCESSING ? (
                      <>
                        <Loader2 size={24} className="animate-spin" />
                        {activeTab === 'batch' ? `Processing... ${progress}%` : t('page_number_tool.processing')}
                      </>
                    ) : (
                      <>
                        {mode === 'add' ? t('page_number_tool.add_button') : t('page_number_tool.remove_button')}
                        {mode === 'add' ? <Hash size={22} className="group-hover:rotate-12 transition-transform" /> : <Eraser size={22} className="group-hover:-rotate-12 transition-transform" />}
                      </>
                    )}
                  </button>
                )}
                {error && (
                  <div className="mt-6 p-4 bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 rounded-2xl flex items-center gap-3 border border-rose-100 font-bold text-sm">
                    <AlertCircle size={20} />
                    {error}
                  </div>
                )}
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
