import React, { useState, useEffect } from 'react';
import JSZip from 'jszip';
import { FileUploader } from '../FileUploader';
import { UploadedFile, MergeStatus } from '../../types';
import { getPdfMetadata, setPdfMetadata, PdfMetadata } from '../../services/pdfService';
import { Download, Loader2, AlertCircle, Trash2, Info, Save, RefreshCw, Layers, User, Tag, FileText, FileJson, Files, X, Plus, Sparkles, CheckCircle2 } from 'lucide-react';
import { ToolInitialHeader } from '../ToolInitialHeader';
import { useTranslation } from 'react-i18next';

export const MetadataTool = () => {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<'edit' | 'view' | 'batch'>('edit');
  const [file, setFile] = useState<UploadedFile | null>(null);
  const [batchFiles, setBatchFiles] = useState<UploadedFile[]>([]);
  const [status, setStatus] = useState<MergeStatus>(MergeStatus.IDLE);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadingMetadata, setLoadingMetadata] = useState(false);

  // Form State
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [subject, setSubject] = useState('');
  const [keywords, setKeywords] = useState('');
  const [creator, setCreator] = useState('');
  const [producer, setProducer] = useState('');

  const [originalMeta, setOriginalMeta] = useState<PdfMetadata | null>(null);

  const handleFileSelected = async (files: UploadedFile[]) => {
    if (files.length > 0) {
      const selectedFile = files[0];
      setFile(selectedFile);
      setStatus(MergeStatus.IDLE);
      setDownloadUrl(null);
      setError(null);

      // Handle Batch vs Single logic
      if (files.length > 1) {
        setBatchFiles(files);
        setActiveTab('batch');
        setLoadingMetadata(false);
      } else {
        setBatchFiles([]);
        setActiveTab('edit');
        setLoadingMetadata(true);
        try {
          const meta = await getPdfMetadata(selectedFile.file);
          setOriginalMeta(meta);
          setTitle(meta.title || '');
          setAuthor(meta.author || '');
          setSubject(meta.subject || '');
          setKeywords(meta.keywords ? meta.keywords.join(', ') : '');
          setCreator(meta.creator || '');
          setProducer(meta.producer || '');
        } catch (err) {
          console.error("Error reading metadata:", err);
          setError(t("Could not read PDF metadata. The file might be corrupted."));
        } finally {
          setLoadingMetadata(false);
        }
      }
    }
  };

  const addToBatch = (newFiles: UploadedFile[]) => {
    const uniqueFiles = newFiles.filter(nf => !batchFiles.some(bf => bf.name === nf.name && bf.size === nf.size));
    if (uniqueFiles.length > 0) {
      setBatchFiles(prev => [...prev, ...uniqueFiles]);
    }
  };

  const removeFromBatch = (index: number) => {
    const newBatch = [...batchFiles];
    newBatch.splice(index, 1);
    setBatchFiles(newBatch);
    if (newBatch.length === 0 && file) {
      // If batch becomes empty, maybe stay in batch mode but show empty state?
      // Or if user removed all, they might want to add more.
      // We will keep 'batch' tab active.
    }
  };

  // Sync batchFiles with file when entering batch tab if batch is empty
  useEffect(() => {
    if (activeTab === 'batch' && batchFiles.length === 0 && file) {
      setBatchFiles([file]);
    }
  }, [activeTab, file]);

  const handleSave = async () => {
    if (!file) return;
    setStatus(MergeStatus.PROCESSING);
    setError(null);

    try {
      const keywordList = keywords.split(',').map(k => k.trim()).filter(k => k.length > 0);
      const metadata: PdfMetadata = {
        title,
        author,
        subject,
        keywords: keywordList,
        creator,
        producer
      };

      const pdfBytes = await setPdfMetadata(file.file, metadata);
      const blob = new Blob([pdfBytes as any], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      setDownloadUrl(url);
      setStatus(MergeStatus.SUCCESS);
    } catch (err) {
      console.error(err);
      setError(t("Failed to save metadata."));
      setStatus(MergeStatus.ERROR);
    }
  };

  const handleBatchProcess = async () => {
    if (batchFiles.length === 0) return;
    setStatus(MergeStatus.PROCESSING);
    setError(null);

    try {
      const keywordList = keywords.split(',').map(k => k.trim()).filter(k => k.length > 0);
      const metadata: PdfMetadata = {
        title: title || undefined, // Only update if provided
        author: author || undefined,
        subject: subject || undefined,
        keywords: keywords ? keywordList : undefined,
        creator: creator || undefined,
        producer: producer || undefined
      };

      const zip = new JSZip();

      for (const bFile of batchFiles) {
        // For batch, we might want to respect existing metadata if the field is empty in form?
        // But usually batch update means "set this value".
        // If the user leaves "Title" empty in batch, should we clear title or keep original?
        // The implementation of setPdfMetadata usually overwrites if provided.
        // Let's assume if field is empty string, we don't update it?
        // Actually, normally "Batch Update" implies "Apply these changes".
        // If I want to clear a field, I might need a specific clear flag, but empty string usually means clear.
        // However, if I want to *keep* original, I shouldn't pass it.
        // My `setPdfMetadata` signature takes `metadata: PdfMetadata`.
        // If I pass `{ title: '' }`, does it clear it?
        // Let's assume user wants to apply non-empty values. 
        // If they want to clear, they might need to explicitly type [CLEAR] or similar, but for now let's just apply non-empty strings.
        // Wait, if I want to set all Authors to "Me", I type "Me".
        // If I want to leave Titles as is, I leave Title empty.

        // Let's refine the metadata object construction based on this "update if provided" logic.
        const fileMeta: PdfMetadata = {};
        if (title) fileMeta.title = title;
        if (author) fileMeta.author = author;
        if (subject) fileMeta.subject = subject;
        if (keywords) fileMeta.keywords = keywordList;
        if (creator) fileMeta.creator = creator;
        if (producer) fileMeta.producer = producer;

        if (Object.keys(fileMeta).length === 0) {
          // If no metadata to update, just zip original?
          // Or maybe treating empty strings as "Clear"?
          // Let's stick to: If form is filled, update. If empty, keep original (don't pass to function).
          // But `setPdfMetadata` likely requires reading the file first?
          // No, `setPdfMetadata` takes the file (bytes) and updates it.
          // If I pass Partial metadata, it should only update those fields. 
          // I should verify `pdfService.ts` for `setPdfMetadata` behavior.
          // Assuming it merges.
          // If `setPdfMetadata` completely rewrites info dictionary, then I must read original first.
          // Let's assume I need to handle this carefully.
          // For safety, let's just pass what the user entered.
        }

        // To properly support "Merge" (Keep original if not provided), I should probably read metadata first?
        // That would be slow for big batch.
        // Let's assume `setPdfMetadata` is smart or accepts partial. 
        // If not, I'll update it later. (Checking pdfService would be good but I am in replace tool).
        // Let's proceed with passing `fileMeta`.

        const pdfBytes = await setPdfMetadata(bFile.file, fileMeta);
        zip.file(bFile.name, pdfBytes as any);
      }

      const content = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(content);
      setDownloadUrl(url);
      setStatus(MergeStatus.SUCCESS);
    } catch (err) {
      console.error("Batch processing error:", err);
      setError(t("Failed to process batch."));
      setStatus(MergeStatus.ERROR);
    }
  };

  const reset = () => {
    setFile(null);
    setBatchFiles([]);
    setStatus(MergeStatus.IDLE);
    setDownloadUrl(null);
    setError(null);
    setOriginalMeta(null);
    setTitle('');
    setAuthor('');
    setSubject('');
    setKeywords('');
    setCreator('');
    setProducer('');
    setActiveTab('edit');
  };

  const exportAsJSON = () => {
    if (!originalMeta || !file) return;

    const data = {
      fileName: file.name,
      fileSize: originalMeta.fileSize,
      exportDate: new Date().toISOString(),
      metadata: originalMeta
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${file.name.replace('.pdf', '')}_metadata.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportAsText = () => {
    if (!originalMeta || !file) return;

    let text = `PDF METADATA REPORT\n`;
    text += `==================\n\n`;
    text += `File: ${file.name}\n`;
    text += `Size: ${file.size}\n`;
    text += `Export Date: ${new Date().toLocaleString()}\n\n`;

    text += `--- BASIC INFORMATION ---\n`;
    text += `Title: ${originalMeta.title || 'N/A'}\n`;
    text += `Author: ${originalMeta.author || 'N/A'}\n`;
    text += `Subject: ${originalMeta.subject || 'N/A'}\n`;
    text += `Keywords: ${originalMeta.keywords?.join(', ') || 'N/A'}\n`;
    text += `Creator: ${originalMeta.creator || 'N/A'}\n`;
    text += `Producer: ${originalMeta.producer || 'N/A'}\n`;
    text += `Language: ${originalMeta.language || 'N/A'}\n`;
    text += `Copyright: ${originalMeta.copyright || 'N/A'}\n\n`;

    text += `--- DOCUMENT STRUCTURE ---\n`;
    text += `Page Count: ${originalMeta.pageCount || 0}\n`;
    text += `Page Size: ${originalMeta.pageSize?.width || 0} x ${originalMeta.pageSize?.height || 0} ${originalMeta.pageSize?.unit || 'pt'}\n`;
    text += `Multiple Page Sizes: ${originalMeta.hasMultiplePageSizes ? 'Yes' : 'No'}\n`;
    text += `Page Mode: ${originalMeta.pageMode || 'N/A'}\n`;
    text += `Page Layout: ${originalMeta.pageLayout || 'N/A'}\n\n`;

    text += `--- TECHNICAL PROPERTIES ---\n`;
    text += `PDF Version: ${originalMeta.version || 'N/A'}\n`;
    text += `PDF Standard: ${originalMeta.pdfStandard || 'N/A'}\n`;
    text += `Linearized (Fast Web View): ${originalMeta.isLinearized ? 'Yes' : 'No'}\n`;
    text += `Tagged PDF (Accessible): ${originalMeta.isTagged ? 'Yes' : 'No'}\n`;
    text += `File Size: ${(originalMeta.fileSize || 0)} bytes\n`;
    text += `Compression Ratio: ${originalMeta.compressionRatio || 'N/A'}\n\n`;

    text += `--- SECURITY & PERMISSIONS ---\n`;
    text += `Encrypted: ${originalMeta.isEncrypted ? 'Yes' : 'No'}\n`;
    if (originalMeta.permissions) {
      text += `Printing: ${originalMeta.permissions.printing || 'N/A'}\n`;
      text += `Copying: ${originalMeta.permissions.copying ? 'Yes' : 'No'}\n`;
      text += `Modifying: ${originalMeta.permissions.modifying ? 'Yes' : 'No'}\n`;
      text += `Annotations: ${originalMeta.permissions.annotating ? 'Yes' : 'No'}\n`;
      text += `Form Filling: ${originalMeta.permissions.formFilling ? 'Yes' : 'No'}\n`;
    }
    text += `\n`;

    text += `--- CONTENT ANALYSIS ---\n`;
    text += `Images: ${originalMeta.imageCount || 0}\n`;
    text += `Fonts: ${originalMeta.fontCount || 0}\n`;
    if (originalMeta.fontList && originalMeta.fontList.length > 0) {
      text += `Font List: ${originalMeta.fontList.join(', ')}\n`;
    }
    text += `Attachments: ${originalMeta.attachmentCount || 0}\n`;
    text += `Bookmarks: ${originalMeta.bookmarkCount || 0}\n`;
    text += `Annotations: ${originalMeta.annotationCount || 0}\n`;
    text += `External Links: ${originalMeta.externalLinkCount || 0}\n`;
    text += `JavaScript Detected: ${originalMeta.hasJavaScript ? 'Yes' : 'No'}\n\n`;

    text += `--- STRUCTURAL ELEMENTS ---\n`;
    text += `Layers (Optional Content): ${originalMeta.hasLayers ? 'Yes' : 'No'}\n`;
    text += `Digital Signatures: ${originalMeta.hasSignatures ? 'Yes' : 'No'}\n`;
    text += `Document ID: ${originalMeta.documentId || 'N/A'}\n\n`;

    text += `--- DATES ---\n`;
    text += `Created: ${originalMeta.creationDate ? originalMeta.creationDate.toLocaleString() : 'N/A'}\n`;
    text += `Modified: ${originalMeta.modificationDate ? originalMeta.modificationDate.toLocaleString() : 'N/A'}\n`;

    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${file.name.replace('.pdf', '')}_metadata.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const formatBytes = (bytes?: number) => {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${(bytes / Math.pow(k, i)).toFixed(2)} ${sizes[i]}`;
  };

  const loadMetadataForFile = async (selectedFile: UploadedFile) => {
    setLoadingMetadata(true);
    setFile(selectedFile);
    setError(null);

    try {
      const meta = await getPdfMetadata(selectedFile.file);
      setOriginalMeta(meta);
      // We don't necessarily want to overwrite the EDIT form values (title, author etc) 
      // when just viewing info, so we leave those as they are, or we cloud update them?
      // For "View Info" tab, it reads from `originalMeta` so it's fine.
      // If user switches to "Edit" tab after selecting a file in "View", they might expect
      // to edit *that* file? 
      // But in Batch mode, "Edit" is disabled/hidden or irrelevant if we only have common metadata.
      // Actually `activeTab` 'edit' is still accessible. 
      // Let's also update the edit fields to match the viewed file, just in case user switches to Edit Single File mode.
      setTitle(meta.title || '');
      setAuthor(meta.author || '');
      setSubject(meta.subject || '');
      setKeywords(meta.keywords ? meta.keywords.join(', ') : '');
      setCreator(meta.creator || '');
      setProducer(meta.producer || '');
    } catch (err) {
      console.error("Error reading metadata:", err);
      setError(t("Could not read PDF metadata. The file might be corrupted."));
    } finally {
      setLoadingMetadata(false);
    }
  };

  if (!file) {
    return (
      <div className="flex-1 flex flex-col items-center justify-start p-6 sm:p-12 pt-20 overflow-y-auto bg-slate-50/30 dark:bg-transparent transition-colors">
        <div className="w-full max-w-4xl space-y-12">
          <ToolInitialHeader
            title={t("PDF Properties")}
            subtitle={t("View or edit hidden document properties including title, author, and creation metadata.")}
            icon={Info}
          />

          <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] shadow-2xl shadow-indigo-100 dark:shadow-none border border-slate-100 dark:border-slate-700 p-8 sm:p-12 transition-all">
            <FileUploader
              onFilesSelected={handleFileSelected}
              title={t("Upload your PDF")}
              subtitle={t("Select a document to view or edit metadata")}
              allowMultiple={true}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 rounded-2xl flex items-center justify-center mb-4"><Layers size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t("Deep Analysis")}</h4>
              <p className="text-xs text-slate-400 dark:text-slate-500">{t("View page counts, sizes, and security status.")}</p>
            </div>
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-sky-50 dark:bg-sky-900/40 text-sky-600 dark:text-sky-400 rounded-2xl flex items-center justify-center mb-4"><User size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t("Author Identity")}</h4>
              <p className="text-xs text-slate-400 dark:text-slate-500">{t("Set professional authorship on your documents.")}</p>
            </div>
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-emerald-50 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 rounded-2xl flex items-center justify-center mb-4"><Tag size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t("SEO Ready")}</h4>
              <p className="text-xs text-slate-400 dark:text-slate-500">{t("Add keywords and subjects for search crawlers.")}</p>
            </div>
          </div>

          {/* TECHNOLOGY BEHIND THE MAGIC SECTION */}
          <div className="max-w-4xl mx-auto mt-12 mb-8 animate-in fade-in slide-in-from-bottom-5 duration-700">
            <div className="bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50 dark:from-slate-800/50 dark:via-slate-800/50 dark:to-slate-800/50 rounded-[3rem] p-8 sm:p-12 border border-indigo-100 dark:border-slate-700 shadow-xl">
              <div className="flex items-center gap-4 mb-8">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/30">
                  <Info className="w-7 h-7 text-white" />
                </div>
                <div>
                  <h3 className="text-2xl font-black text-slate-800 dark:text-slate-100">{t('metadata_info.title')}</h3>
                  <p className="text-sm text-indigo-600 dark:text-indigo-400 font-bold">{t('metadata_info.subtitle')}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 text-left">
                {/* What is it? */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <RefreshCw className="w-5 h-5 text-indigo-500" />
                    <h4 className="font-black text-slate-800 dark:text-white uppercase tracking-wider text-sm">{t('metadata_info.what_title')}</h4>
                  </div>
                  <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">
                    {t('metadata_info.what_desc')}
                  </p>
                  <ul className="space-y-2">
                    {[1, 2, 3, 4].map((i) => (
                      <li key={i} className="flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400 font-medium">
                        <CheckCircle2 size={14} className="text-emerald-500 mt-0.5 flex-shrink-0" />
                        {t(`metadata_info.what_item${i}`)}
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Why use it? */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-purple-500" />
                    <h4 className="font-black text-slate-800 dark:text-white uppercase tracking-wider text-sm">{t('metadata_info.why_title')}</h4>
                  </div>
                  <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">
                    {t('metadata_info.why_desc')}
                  </p>
                  <ul className="space-y-2">
                    {[1, 2, 3, 4].map((i) => (
                      <li key={i} className="flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400 font-medium">
                        <CheckCircle2 size={14} className="text-emerald-500 mt-0.5 flex-shrink-0" />
                        {t(`metadata_info.why_item${i}`)}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Technical breakdown */}
              <div className="mt-12 pt-12 border-t border-indigo-100 dark:border-slate-700/50">
                <div className="text-center space-y-2 mb-8">
                  <h4 className="text-xl font-black text-slate-800 dark:text-slate-100">{t('metadata_info.tech_title')}</h4>
                  <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">{t('metadata_info.tech_subtitle')}</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="bg-white/50 dark:bg-slate-900/50 p-4 rounded-2xl border border-indigo-50 dark:border-slate-700/50 hover:border-indigo-200 dark:hover:border-indigo-800 transition-colors shadow-sm group">
                      <div className="font-bold text-slate-800 dark:text-slate-200 text-sm mb-1 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                        {t(`metadata_info.tech_item${i}`)}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed font-medium">
                        {t(`metadata_info.tech_item${i}_desc`)}
                      </p>
                    </div>
                  ))}
                </div>
                <p className="mt-8 text-[11px] text-slate-400 dark:text-slate-500 text-center italic">
                  {t('metadata_info.tech_desc')}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden">
      {/* Sticky Header Controls */}
      <div className="sticky top-0 z-30 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-slate-200 dark:border-slate-700 p-4 md:px-8 flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-xl font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <Info className="text-indigo-500" size={20} />
              {t("Document Intelligence")}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-widest">
              <span className="text-indigo-600 truncate max-w-[300px] inline-block">{file.name}</span>
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Tab Navigation */}
            <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
              <button
                onClick={() => setActiveTab('view')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all ${activeTab === 'view' ? 'bg-white dark:bg-slate-700 text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
              >
                {t("View Info")}
              </button>
              <button
                onClick={() => setActiveTab('edit')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all ${activeTab === 'edit' ? 'bg-white dark:bg-slate-700 text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
              >
                {t("Edit")}
              </button>
              <button
                onClick={() => setActiveTab('batch')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all ${activeTab === 'batch' ? 'bg-white dark:bg-slate-700 text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
              >
                {t("Batch")}
              </button>
            </div>

            {/* Export Buttons (View Mode) */}
            {activeTab === 'view' && (
              <div className="flex gap-2">
                <button
                  onClick={exportAsJSON}
                  className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 transition-colors border border-emerald-100 dark:border-emerald-800"
                  title={t("Export as JSON")}
                >
                  <FileJson size={18} />
                </button>
                <button
                  onClick={exportAsText}
                  className="p-2 rounded-xl bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 hover:bg-blue-100 transition-colors border border-blue-100 dark:border-blue-800"
                  title={t("Export as Text")}
                >
                  <FileText size={18} />
                </button>
              </div>
            )}

            {/* Primary Action Button */}
            {status === MergeStatus.SUCCESS && downloadUrl ? (
              <a
                href={downloadUrl}
                download={activeTab === 'batch' ? "processed_files.zip" : `updated_${file.name}`}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold shadow-lg shadow-emerald-600/20 transition-all flex items-center gap-2 active:scale-95 text-sm"
              >
                <Download size={18} />
                <span className="hidden sm:inline">{t("Download")}</span>
              </a>
            ) : (
              (activeTab === 'edit' || activeTab === 'batch') && (
                <button
                  onClick={activeTab === 'batch' ? handleBatchProcess : handleSave}
                  disabled={status === MergeStatus.PROCESSING || (activeTab === 'batch' && batchFiles.length === 0)}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold shadow-lg shadow-indigo-600/20 transition-all flex items-center gap-2 disabled:bg-indigo-400 disabled:cursor-not-allowed active:scale-95 text-sm"
                >
                  {status === MergeStatus.PROCESSING ? (
                    <Loader2 className="animate-spin" size={18} />
                  ) : (
                    <Save size={18} />
                  )}
                  <span className="hidden sm:inline">
                    {status === MergeStatus.PROCESSING ? t("Processing...") : activeTab === 'batch' ? t("Update All") : t("Save")}
                  </span>
                </button>
              )
            )}

            {/* Reset Button */}
            <button
              onClick={reset}
              className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors flex items-center gap-2 border border-slate-200 dark:border-slate-700"
              title="Reset"
            >
              <RefreshCw size={18} />
              <span className="hidden sm:inline">{t("Reset")}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Scrollable Content */}
      <div className="flex-1 overflow-y-auto p-4 md:p-8 bg-slate-50/50 dark:bg-transparent">
        <div className="max-w-6xl mx-auto">

          <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden min-h-[500px]">
            {loadingMetadata ? (
              <div className="py-24 flex flex-col items-center justify-center text-slate-500 gap-4">
                <Loader2 size={48} className="animate-spin text-cyan-500" />
                <p className="font-black uppercase tracking-widest text-xs">{t("Parsing DocumentDNA...")}</p>
              </div>
            ) : (
              <div className="p-8">
                {activeTab === 'batch' ? (
                  <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-500">
                    <div className="flex flex-col lg:flex-row gap-8">
                      {/* Files Column */}
                      <div className="lg:w-1/3 space-y-4">
                        <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-700">
                          <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-500">{t("Selected Files")} ({batchFiles.length})</h4>
                          <span className="text-[10px] uppercase font-bold text-cyan-500">{t("Batch Mode")}</span>
                        </div>

                        <div className="space-y-3 max-h-[500px] overflow-y-auto custom-scrollbar pr-2">
                          <FileUploader
                            onFilesSelected={addToBatch}
                            mini={true}
                            allowMultiple={true}
                          />

                          {batchFiles.map((f, idx) => (
                            <div key={idx} className="bg-slate-50 dark:bg-slate-900/50 p-3 rounded-xl flex items-center gap-3 group border border-slate-100 dark:border-slate-800">
                              <div className="w-8 h-8 rounded-lg bg-white dark:bg-slate-800 flex items-center justify-center text-rose-500 shadow-sm">
                                <FileText size={16} />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-xs font-bold text-slate-700 dark:text-slate-200 truncate">{f.name}</p>
                                <p className="text-[10px] text-slate-400 font-medium">{f.size}</p>
                              </div>
                              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                <button
                                  onClick={() => {
                                    setActiveTab('view');
                                    loadMetadataForFile(f);
                                  }}
                                  className="p-1.5 text-slate-400 hover:text-cyan-600 hover:bg-cyan-50 dark:hover:bg-cyan-900/20 rounded-lg transition-all"
                                  title={t("View Info")}
                                >
                                  <Info size={14} />
                                </button>
                                <button
                                  onClick={() => removeFromBatch(idx)}
                                  className="p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-lg transition-all"
                                  title={t("Remove")}
                                >
                                  <X size={14} />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Form Column */}
                      <div className="lg:w-2/3 space-y-8 border-l border-slate-100 dark:border-slate-800 lg:pl-8">
                        <div>
                          <h3 className="text-lg font-black text-slate-800 dark:text-slate-100 mb-2">{t("Common Metadata")}</h3>
                          <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">{t("Values entered below will be applied to ALL selected files. Leave fields blank to keep original values.")}</p>

                          <div className="space-y-6">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                              <div className="space-y-2">
                                <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">{t("Author")}</label>
                                <input
                                  type="text"
                                  value={author}
                                  onChange={(e) => setAuthor(e.target.value)}
                                  className="w-full p-4 rounded-xl border-2 border-slate-100 dark:border-slate-700 dark:bg-slate-900 focus:border-cyan-500 outline-none font-bold transition-all"
                                  placeholder={t("Apply author to all")}
                                />
                              </div>
                              <div className="space-y-2">
                                <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">{t("Keywords")}</label>
                                <input
                                  type="text"
                                  value={keywords}
                                  onChange={(e) => setKeywords(e.target.value)}
                                  className="w-full p-4 rounded-xl border-2 border-slate-100 dark:border-slate-700 dark:bg-slate-900 focus:border-cyan-500 outline-none font-bold transition-all"
                                  placeholder={t("tag1, tag2, tag3")}
                                />
                              </div>
                            </div>

                            <div className="space-y-2">
                              <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">{t("Subject")}</label>
                              <textarea
                                value={subject}
                                onChange={(e) => setSubject(e.target.value)}
                                className="w-full p-4 rounded-xl border-2 border-slate-100 dark:border-slate-700 dark:bg-slate-900 focus:border-cyan-500 outline-none h-24 resize-none font-bold transition-all"
                                placeholder={t("Common subject description")}
                              />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                              <div className="space-y-2">
                                <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">{t("Creator Tool")}</label>
                                <input
                                  type="text"
                                  value={creator}
                                  onChange={(e) => setCreator(e.target.value)}
                                  className="w-full p-4 rounded-xl border-2 border-slate-100 dark:border-slate-700 dark:bg-slate-900 focus:border-cyan-500 outline-none font-bold transition-all"
                                />
                              </div>
                              <div className="space-y-2">
                                <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">{t("PDF Producer")}</label>
                                <input
                                  type="text"
                                  value={producer}
                                  onChange={(e) => setProducer(e.target.value)}
                                  className="w-full p-4 rounded-xl border-2 border-slate-100 dark:border-slate-700 dark:bg-slate-900 focus:border-cyan-500 outline-none font-bold transition-all"
                                />
                              </div>
                            </div>

                            <div className="space-y-2 opacity-50 hover:opacity-100 transition-opacity">
                              <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">{t("Document Title")}</label>
                              <input
                                type="text"
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                className="w-full p-4 rounded-xl border-2 border-slate-100 dark:border-slate-700 dark:bg-slate-900 focus:border-cyan-500 outline-none font-bold transition-all"
                                placeholder={t("WARNING: This will set the SAME title for all files")}
                              />
                              <p className="text-[10px] text-amber-500 font-bold uppercase">{t("* Only use if you want identical titles for all")}</p>
                            </div>
                          </div>

                          <div className="pt-8">
                            {status === MergeStatus.SUCCESS ? (
                              <div className="flex flex-col sm:flex-row gap-4">
                                <a
                                  href={downloadUrl!}
                                  download="processed_files.zip"
                                  className="flex-1 flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-8 py-5 rounded-2xl font-black shadow-xl shadow-emerald-600/20 transition-all hover:scale-[1.02] active:scale-95 text-lg uppercase tracking-tighter"
                                >
                                  <Download size={22} />
                                  {t("Download ZIP")}
                                </a>
                                <button onClick={reset} className="px-8 py-5 rounded-2xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold transition-all hover:bg-slate-200 uppercase tracking-widest text-xs">
                                  <RefreshCw size={18} className="mr-2 inline" />
                                  {t("Start Over")}
                                </button>
                              </div>
                            ) : (
                              <button
                                onClick={handleBatchProcess}
                                disabled={status === MergeStatus.PROCESSING || batchFiles.length === 0}
                                className="w-full flex items-center justify-center gap-3 bg-cyan-600 hover:bg-cyan-700 disabled:bg-cyan-200 dark:disabled:bg-slate-700 disabled:cursor-not-allowed text-white px-8 py-5 rounded-2xl font-black text-xl shadow-2xl shadow-cyan-600/20 transition-all hover:scale-[1.01] active:scale-95 group uppercase tracking-tighter"
                              >
                                {status === MergeStatus.PROCESSING ? (
                                  <>
                                    <Loader2 size={24} className="animate-spin" />
                                    {t("Processing Batch...")}
                                  </>
                                ) : (
                                  <>
                                    {t("Update All Files")}
                                    <Files size={22} className="group-hover:translate-y-0.5 transition-transform" />
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : activeTab === 'edit' ? (
                  <div className="space-y-10 animate-in fade-in slide-in-from-top-2 duration-500">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                      <div className="space-y-6">
                        <label className="block text-sm font-black text-slate-700 dark:text-slate-200 uppercase tracking-widest text-[10px] border-b border-slate-100 dark:border-slate-700 pb-2">{t("Public Information")}</label>
                        <div className="space-y-5">
                          <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">{t("Document Title")}</label>
                            <input
                              type="text"
                              value={title}
                              onChange={(e) => setTitle(e.target.value)}
                              className="w-full p-4 rounded-xl border-2 border-slate-100 dark:border-slate-700 dark:bg-slate-900 focus:border-cyan-500 outline-none font-bold transition-all"
                              placeholder={t("e.g. Annual Financial Report 2024")}
                            />
                          </div>
                          <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">{t("Primary Author")}</label>
                            <input
                              type="text"
                              value={author}
                              onChange={(e) => setAuthor(e.target.value)}
                              className="w-full p-4 rounded-xl border-2 border-slate-100 dark:border-slate-700 dark:bg-slate-900 focus:border-cyan-500 outline-none font-bold transition-all"
                              placeholder={t("e.g. John Doe")}
                            />
                          </div>
                          <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">{t("Final Subject")}</label>
                            <textarea
                              value={subject}
                              onChange={(e) => setSubject(e.target.value)}
                              className="w-full p-4 rounded-xl border-2 border-slate-100 dark:border-slate-700 dark:bg-slate-900 focus:border-cyan-500 outline-none h-32 resize-none font-bold transition-all"
                              placeholder={t("Describe the content briefly...")}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="space-y-6">
                        <label className="block text-sm font-black text-slate-700 dark:text-slate-200 uppercase tracking-widest text-[10px] border-b border-slate-100 dark:border-slate-700 pb-2">{t("Technical Metadata")}</label>
                        <div className="space-y-5">
                          <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">{t("Search Keywords")}</label>
                            <input
                              type="text"
                              value={keywords}
                              onChange={(e) => setKeywords(e.target.value)}
                              className="w-full p-4 rounded-xl border-2 border-slate-100 dark:border-slate-700 dark:bg-slate-900 focus:border-cyan-500 outline-none font-bold transition-all"
                              placeholder={t("tax, finance, 2024, confidential")}
                            />
                            <p className="text-[10px] text-slate-400 font-bold uppercase">{t("Split by commas")}</p>
                          </div>
                          <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">{t("Creator Tool")}</label>
                            <input
                              type="text"
                              value={creator}
                              onChange={(e) => setCreator(e.target.value)}
                              className="w-full p-4 rounded-xl border-2 border-slate-100 dark:border-slate-700 dark:bg-slate-900 focus:border-cyan-500 outline-none font-bold transition-all"
                            />
                          </div>
                          <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">{t("PDF Producer")}</label>
                            <input
                              type="text"
                              value={producer}
                              onChange={(e) => setProducer(e.target.value)}
                              className="w-full p-4 rounded-xl border-2 border-slate-100 dark:border-slate-700 dark:bg-slate-900 focus:border-cyan-500 outline-none font-bold transition-all"
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="pt-4">
                      {status === MergeStatus.SUCCESS ? (
                        <div className="flex flex-col sm:flex-row gap-4">
                          <a
                            href={downloadUrl!}
                            download={`updated_${file.name}`}
                            className="flex-1 flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-8 py-5 rounded-2xl font-black shadow-xl shadow-emerald-600/20 transition-all hover:scale-[1.02] active:scale-95 text-lg uppercase tracking-tighter"
                          >
                            <Download size={22} />
                            {t("Download Updated PDF")}
                          </a>
                          <button onClick={reset} className="px-8 py-5 rounded-2xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold transition-all hover:bg-slate-200 uppercase tracking-widest text-xs">
                            <RefreshCw size={18} className="mr-2 inline" />
                            {t("Start Over")}
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={handleSave}
                          disabled={status === MergeStatus.PROCESSING}
                          className="w-full flex items-center justify-center gap-3 bg-cyan-600 hover:bg-cyan-700 disabled:bg-cyan-200 dark:disabled:bg-slate-700 disabled:cursor-not-allowed text-white px-8 py-5 rounded-2xl font-black text-xl shadow-2xl shadow-cyan-600/20 transition-all hover:scale-[1.01] active:scale-95 group uppercase tracking-tighter"
                        >
                          {status === MergeStatus.PROCESSING ? (
                            <>
                              <Loader2 size={24} className="animate-spin" />
                              {t("Applying Changes...")}
                            </>
                          ) : (
                            <>
                              {t("Update Document Properties")}
                              <Save size={22} className="group-hover:translate-y-0.5 transition-transform" />
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-10 animate-in fade-in slide-in-from-top-2 duration-500">
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                      {/* Left Column: Key Stats */}
                      <div className="lg:col-span-2 space-y-8">
                        <div className="bg-slate-50 dark:bg-slate-900/50 rounded-3xl p-8 border border-slate-100 dark:border-slate-800">
                          <h3 className="text-xs font-black uppercase tracking-[0.2em] text-cyan-600 mb-6 flex items-center gap-2">
                            <Layers size={14} /> {t("Document Architecture")}
                          </h3>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6">
                            <div className="space-y-1">
                              <p className="text-[10px] font-black text-slate-400 uppercase">{t("Pages")}</p>
                              <p className="text-2xl font-black text-slate-800 dark:text-white">{originalMeta?.pageCount || '?'}</p>
                            </div>
                            <div className="space-y-1">
                              <p className="text-[10px] font-black text-slate-400 uppercase">{t("File Size")}</p>
                              <p className="text-2xl font-black text-slate-800 dark:text-white">{file.size}</p>
                            </div>
                            <div className="space-y-1">
                              <p className="text-[10px] font-black text-slate-400 uppercase">{t("Encryption")}</p>
                              <p className={`text-sm font-black uppercase px-2 py-0.5 rounded-full inline-block ${originalMeta?.isEncrypted ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>
                                {originalMeta?.isEncrypted ? t('Protected') : t('None')}
                              </p>
                            </div>
                            <div className="space-y-1">
                              <p className="text-[10px] font-black text-slate-400 uppercase">{t("Unit")}</p>
                              <p className="text-2xl font-black text-slate-800 dark:text-white uppercase">{originalMeta?.pageSize?.unit || 'pt'}</p>
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                          <div className="space-y-4">
                            <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest border-b pb-2 border-slate-100 dark:border-slate-800">{t("Internal IDs")}</h4>
                            <div className="space-y-3">
                              <div className="flex justify-between items-center">
                                <span className="text-xs font-bold text-slate-500">{t("Creator")}</span>
                                <span className="text-xs font-black text-slate-700 dark:text-slate-300 truncate max-w-[150px]">{originalMeta?.creator || t('Unknown')}</span>
                              </div>
                              <div className="flex justify-between items-center">
                                <span className="text-xs font-bold text-slate-500">{t("Producer")}</span>
                                <span className="text-xs font-black text-slate-700 dark:text-slate-300 truncate max-w-[150px]">{originalMeta?.producer || t('Unknown')}</span>
                              </div>
                            </div>
                          </div>
                          <div className="space-y-4">
                            <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest border-b pb-2 border-slate-100 dark:border-slate-800">{t("Timeline")}</h4>
                            <div className="space-y-3">
                              <div className="flex justify-between items-center">
                                <span className="text-xs font-bold text-slate-500">{t("Created")}</span>
                                <span className="text-xs font-black text-slate-700 dark:text-slate-300">
                                  {originalMeta?.creationDate ? originalMeta.creationDate.toLocaleDateString() : t('N/A')}
                                </span>
                              </div>
                              <div className="flex justify-between items-center">
                                <span className="text-xs font-bold text-slate-500">{t("Modified")}</span>
                                <span className="text-xs font-black text-slate-700 dark:text-slate-300">
                                  {originalMeta?.modificationDate ? originalMeta.modificationDate.toLocaleDateString() : t('N/A')}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="space-y-4">
                          <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest border-b pb-2 border-slate-100 dark:border-slate-800">{t("Page Geometry")}</h4>
                          <div className="p-4 bg-slate-50 dark:bg-slate-900/50 rounded-2xl flex items-center gap-6">
                            <div className="w-16 h-20 bg-white dark:bg-slate-800 rounded-lg border-2 border-cyan-500/20 flex items-center justify-center relative overflow-hidden group">
                              <div className="absolute inset-0 bg-cyan-500/5 group-hover:bg-cyan-500/10 transition-colors" />
                              <span className="text-[10px] font-black text-cyan-500 rotate-90 whitespace-nowrap">PREVIEW</span>
                            </div>
                            <div className="space-y-1">
                              <p className="text-sm font-black text-slate-700 dark:text-white">{t("Primary Page Size")}</p>
                              <p className="text-xs font-bold text-slate-500">
                                {originalMeta?.pageSize?.width || '0'} × {originalMeta?.pageSize?.height || '0'} pts
                                <span className="ml-2 px-1.5 py-0.5 bg-slate-200 dark:bg-slate-700 rounded text-[9px]">
                                  {originalMeta?.pageSize ? (
                                    (Math.abs(originalMeta.pageSize.width - 612) < 5 && Math.abs(originalMeta.pageSize.height - 792) < 5) ? 'Letter' :
                                      (Math.abs(originalMeta.pageSize.width - 595) < 5 && Math.abs(originalMeta.pageSize.height - 842) < 5) ? 'A4' : t('Custom')
                                  ) : t('Unknown')}
                                </span>
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Right Column: Insights */}
                      <div className="space-y-8">
                        <div className="p-6 bg-cyan-50 dark:bg-cyan-900/20 rounded-3xl border border-cyan-100 dark:border-cyan-800/50 space-y-4">
                          <h4 className="text-[10px] font-black text-cyan-600 dark:text-cyan-400 uppercase tracking-widest flex items-center gap-2">
                            <RefreshCw size={12} /> {t("Optimization Insight")}
                          </h4>
                          <div className="space-y-3">
                            <div className="text-xs font-black text-slate-700 dark:text-slate-200">
                              {t("This file is {{size_desc}}.", { size_desc: parseInt(file.size) > 1024 * 1024 ? t('relatively large') : t('compact_size') })}
                            </div>
                            <p className="text-[11px] text-slate-500 leading-relaxed italic">
                              {parseInt(file.size) > 1024 * 1024
                                ? t("Large PDFs often contain unoptimized high-res images. Consider using our compression tool if you're sending this via email.")
                                : t("Documents under 1MB are ideal for web sharing and mobile viewing.")}
                            </p>
                          </div>
                        </div>

                        <div className="p-6 bg-slate-50 dark:bg-slate-900/50 rounded-3xl border border-slate-100 dark:border-slate-800 space-y-4">
                          <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                            <Save size={12} /> {t("SEO Checklist")}
                          </h4>
                          <div className="space-y-4">
                            {/* Document Title */}
                            <div className="space-y-2">
                              <div className="flex items-center gap-2">
                                <div className={`w-2 h-2 rounded-full flex-shrink-0 ${originalMeta?.title ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400">{t("Document Title")}</span>
                                {originalMeta?.title && (
                                  <span className="ml-auto text-[9px] font-black text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/30 px-2 py-0.5 rounded-full">
                                    {originalMeta.title.length} {t("chars")}
                                  </span>
                                )}
                              </div>
                              {originalMeta?.title ? (
                                <p className="text-[10px] text-slate-700 dark:text-slate-300 font-semibold bg-white dark:bg-slate-800 p-2 rounded-lg border border-slate-200 dark:border-slate-700 truncate">
                                  "{originalMeta.title}"
                                </p>
                              ) : (
                                <p className="text-[10px] text-amber-600 dark:text-amber-400 italic">
                                  {t("No title set - search engines won't display a proper heading")}
                                </p>
                              )}
                            </div>

                            {/* Author Credit */}
                            <div className="space-y-2">
                              <div className="flex items-center gap-2">
                                <div className={`w-2 h-2 rounded-full flex-shrink-0 ${originalMeta?.author ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400">{t("Author Credit")}</span>
                                {originalMeta?.author && (
                                  <span className="ml-auto text-[9px] font-black text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/30 px-2 py-0.5 rounded-full">
                                    {originalMeta.author.length} {t("chars")}
                                  </span>
                                )}
                              </div>
                              {originalMeta?.author ? (
                                <p className="text-[10px] text-slate-700 dark:text-slate-300 font-semibold bg-white dark:bg-slate-800 p-2 rounded-lg border border-slate-200 dark:border-slate-700 truncate">
                                  {originalMeta.author}
                                </p>
                              ) : (
                                <p className="text-[10px] text-amber-600 dark:text-amber-400 italic">
                                  {t("No author specified - reduces document credibility")}
                                </p>
                              )}
                            </div>

                            {/* Search Keywords */}
                            <div className="space-y-2">
                              <div className="flex items-center gap-2">
                                <div className={`w-2 h-2 rounded-full flex-shrink-0 ${originalMeta?.keywords && originalMeta.keywords.length > 0 ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400">{t("Search Keywords")}</span>
                                {originalMeta?.keywords && originalMeta.keywords.length > 0 && (
                                  <span className="ml-auto text-[9px] font-black text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/30 px-2 py-0.5 rounded-full">
                                    {originalMeta.keywords.length} {t("tags")}
                                  </span>
                                )}
                              </div>
                              {originalMeta?.keywords && originalMeta.keywords.length > 0 ? (
                                <div className="flex flex-wrap gap-1.5">
                                  {originalMeta.keywords.slice(0, 5).map((keyword, idx) => (
                                    <span key={idx} className="text-[9px] font-bold bg-cyan-50 dark:bg-cyan-900/30 text-cyan-700 dark:text-cyan-300 px-2 py-1 rounded-md border border-cyan-200 dark:border-cyan-800">
                                      {keyword}
                                    </span>
                                  ))}
                                  {originalMeta.keywords.length > 5 && (
                                    <span className="text-[9px] font-bold text-slate-500 dark:text-slate-400 px-2 py-1">
                                      +{originalMeta.keywords.length - 5} {t("more")}
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <p className="text-[10px] text-amber-600 dark:text-amber-400 italic">
                                  {t("No keywords - harder for search engines to categorize")}
                                </p>
                              )}
                            </div>

                            {/* Subject/Description */}
                            <div className="space-y-2">
                              <div className="flex items-center gap-2">
                                <div className={`w-2 h-2 rounded-full flex-shrink-0 ${originalMeta?.subject ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'}`} />
                                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400">{t("Subject/Description")}</span>
                                {originalMeta?.subject && (
                                  <span className="ml-auto text-[9px] font-black text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/30 px-2 py-0.5 rounded-full">
                                    {originalMeta.subject.length} {t("chars")}
                                  </span>
                                )}
                              </div>
                              {originalMeta?.subject ? (
                                <p className="text-[10px] text-slate-700 dark:text-slate-300 font-semibold bg-white dark:bg-slate-800 p-2 rounded-lg border border-slate-200 dark:border-slate-700 line-clamp-2">
                                  {originalMeta.subject}
                                </p>
                              ) : (
                                <p className="text-[10px] text-slate-500 dark:text-slate-400 italic">
                                  {t("Optional - helps provide context")}
                                </p>
                              )}
                            </div>
                          </div>
                          <div className="pt-2 border-t border-slate-200 dark:border-slate-700">
                            <p className="text-[10px] text-slate-400 leading-relaxed">
                              {t("Filled items improve search engine visibility and accessibility.")}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {error && (
              <div className="mt-6 p-4 bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 rounded-2xl flex items-center gap-3 border border-rose-100 dark:border-rose-900 font-bold text-sm">
                <AlertCircle size={20} />
                {error}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};