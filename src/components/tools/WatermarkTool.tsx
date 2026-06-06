import React, { useState, useEffect } from 'react';
import { FileUploader } from '../FileUploader';
import { ToolType, UploadedFile, MergeStatus } from '../../types';
import { watermarkPdf, WatermarkPosition, WatermarkStyle, WatermarkOptions, generateWatermarkPreview, setPdfMetadata, getDefaultPdfProducer } from '../../services/pdfService';
import { Download, Loader2, AlertCircle, Trash2, Stamp, CheckCircle2, Ban, ShieldCheck, Eye, EyeOff, Circle, Square, Slash, Type, RefreshCw, Lock, Zap, FileText, Sheet, AlertTriangle, Layers, Printer, Sparkles, Info, Layout, Image as ImageIcon, Upload, ChevronLeft, ChevronRight, Key, Shield } from 'lucide-react';
import { ToolInitialHeader } from '../ToolInitialHeader';
import { useTranslation } from 'react-i18next';
import JSZip from 'jszip';
import * as pdfjsLib from 'pdfjs-dist';
import { ProtectedDocumentModal } from '../ProtectedDocumentModal';
import { EncryptionWarningModal } from '../EncryptionWarningModal';
import { PDFDocument } from 'pdf-lib';

// Set worker
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

export const WatermarkTool = ({ initialFile = null, onSelectTool }: { initialFile?: UploadedFile | null, onSelectTool?: (tool: ToolType) => void }) => {
  const { t } = useTranslation();
  const [showProtectedModal, setShowProtectedModal] = useState(false);
  const [showEncryptedModal, setShowEncryptedModal] = useState(false);
  const [encryptedFileName, setEncryptedFileName] = useState('');
  const [encryptedFileType, setEncryptedFileType] = useState('');
  const [files, setFiles] = useState<UploadedFile[]>([]);

  // Load initialFile when provided
  useEffect(() => {
    if (initialFile) {
      handleFileSelected([initialFile]);
    }
  }, [initialFile]);
  const [status, setStatus] = useState<MergeStatus>(MergeStatus.IDLE);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [downloadName, setDownloadName] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  // Configuration
  const [text, setText] = useState('CONFIDENTIAL');
  const [position, setPosition] = useState<WatermarkPosition>('center');
  const [color, setColor] = useState('#94a3b8'); // Default gray
  const [opacity, setOpacity] = useState(0.3);
  const [style, setStyle] = useState<WatermarkStyle>('text');
  const [fontSize, setFontSize] = useState<number>(0); // 0 = auto
  const [rotation, setRotation] = useState<number>(45); // Default 45 degrees
  const [fontFamily, setFontFamily] = useState<string>('Helvetica');
  const [flatten, setFlatten] = useState<boolean>(false);
  const [removePermissions, setRemovePermissions] = useState<boolean>(false);
  const [xOffset, setXOffset] = useState<number>(0);
  const [yOffset, setYOffset] = useState<number>(0);
  const [includePages, setIncludePages] = useState<string>('');
  const [excludePages, setExcludePages] = useState<string>('');

  // Metadata sanitization state
  const [sanitizeMetadata, setSanitizeMetadata] = useState<boolean>(false);
  const [updateMetadata, setUpdateMetadata] = useState<boolean>(false);
  const [metaTitle, setMetaTitle] = useState<string>('');
  const [metaAuthor, setMetaAuthor] = useState<string>('');
  const [metaSubject, setMetaSubject] = useState<string>('');
  const [metaKeywords, setMetaKeywords] = useState<string>('');
  const [metaCreator, setMetaCreator] = useState<string>('');
  const [metaProducer, setMetaProducer] = useState<string>('');
  const [totalPages, setTotalPages] = useState<number>(0);

  // Password protection state
  const [passwordProtect, setPasswordProtect] = useState<boolean>(false);
  const [userPassword, setUserPassword] = useState<string>('');
  const [ownerPassword, setOwnerPassword] = useState<string>('');
  const [allowPrinting, setAllowPrinting] = useState<'highResolution' | 'lowResolution' | false>('lowResolution');
  const [allowModifying, setAllowModifying] = useState<boolean>(false);
  const [allowCopying, setAllowCopying] = useState<boolean>(false);
  const [allowAnnotating, setAllowAnnotating] = useState<boolean>(false);
  const [allowFillingForms, setAllowFillingForms] = useState<boolean>(false);
  const [allowAssembly, setAllowAssembly] = useState<boolean>(false);
  const [showUserPassword, setShowUserPassword] = useState<boolean>(false);
  const [showOwnerPassword, setShowOwnerPassword] = useState<boolean>(false);


  // Store the processed PDF bytes to enable reapplying watermark
  const [processedPdfBytes, setProcessedPdfBytes] = useState<Uint8Array | null>(null);
  const [settingsChanged, setSettingsChanged] = useState<boolean>(false);
  const [watermarkImage, setWatermarkImage] = useState<File | null>(null);
  const [watermarkImageUrl, setWatermarkImageUrl] = useState<string | null>(null);
  const [pagePreviewUrl, setPagePreviewUrl] = useState<string | null>(null);
  const [isPreviewLoading, setIsPreviewLoading] = useState<boolean>(false);
  const [currentPreviewPage, setCurrentPreviewPage] = useState<number>(1);

  const presets = [
    { label: 'CONFIDENTIAL', color: '#94a3b8', icon: Eye },
    { label: 'APPROVED', color: '#16a34a', icon: CheckCircle2 },
    { label: 'REJECTED', color: '#dc2626', icon: Ban },
    { label: 'AUTHORIZED', color: '#2563eb', icon: ShieldCheck },
    { label: 'DRAFT', color: '#d97706', icon: Stamp },
    { label: 'COPY', color: '#64748b', icon: Sheet },
    { label: 'ORIGINAL', color: '#0f172a', icon: Zap },
    { label: 'TOP SECRET', color: '#ef4444', icon: Lock },
    { label: 'URGENT', color: '#dc2626', icon: AlertTriangle },
  ];

  // Real-time preview effect
  useEffect(() => {
    let isMounted = true;
    const generatePreview = async () => {
      if (files.length === 0) {
        setPagePreviewUrl(null);
        return;
      }

      if (style !== 'image' && !text) {
        setPagePreviewUrl(null);
        return;
      }

      if (style === 'image' && !watermarkImage) {
        setPagePreviewUrl(null);
        return;
      }

      setIsPreviewLoading(true);
      try {
        let imageBytes: Uint8Array | undefined;
        if (style === 'image' && watermarkImage) {
          imageBytes = new Uint8Array(await watermarkImage.arrayBuffer());
        }

        const options: WatermarkOptions = {
          text: text.toUpperCase(),
          position,
          colorHex: color,
          opacity,
          style,
          fontSize: fontSize > 0 ? fontSize : undefined,
          rotation,
          fontFamily,
          imageBytes,
          xOffset,
          yOffset
        };

        const previewUrl = await generateWatermarkPreview(files[0].file, options, currentPreviewPage);
        if (isMounted) {
          setPagePreviewUrl(previewUrl);
        }
      } catch (err) {
        console.error("Preview generation failed:", err);
      } finally {
        if (isMounted) {
          setIsPreviewLoading(false);
        }
      }
    };

    const timeoutId = setTimeout(generatePreview, 500); // 500ms debounce
    return () => {
      isMounted = false;
      clearTimeout(timeoutId);
    };
  }, [files, text, position, color, opacity, style, fontSize, rotation, fontFamily, watermarkImage, xOffset, yOffset, currentPreviewPage]);

  const styleOptions = [
    { value: 'text' as WatermarkStyle, label: t('Text'), icon: Type, desc: t('Simple text overlay') },
    { value: 'circle' as WatermarkStyle, label: t('Seal'), icon: Circle, desc: t('Circular stamp') },
    { value: 'rectangle' as WatermarkStyle, label: t('Stamp'), icon: Square, desc: t('Rectangular style') },
    { value: 'diagonal' as WatermarkStyle, label: t('Banner'), icon: Slash, desc: t('Diagonal overlay') },
    { value: 'image' as WatermarkStyle, label: t('Image'), icon: ImageIcon, desc: t('Upload logo/image') },
  ];

  const handleFileSelected = async (uploadedFiles: UploadedFile[]) => {
    if (uploadedFiles.length > 0) {
      const safeFiles: UploadedFile[] = [];

      // Check for encryption
      for (const uploadedFile of uploadedFiles) {
        console.log("Checking encryption for watermark:", uploadedFile.name);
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
            console.log("Blocking encrypted file for watermark:", uploadedFile.name, { encryptionMethod });
            setEncryptedFileName(uploadedFile.name);
            setEncryptedFileType(encryptionMethod);
            setShowEncryptedModal(true);
          } else {
            safeFiles.push(uploadedFile);
            // Set total pages from the first valid file
            if (safeFiles.length === 1) {
              setTotalPages(pdf.numPages);
            }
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

      setFiles(safeFiles);
      setStatus(MergeStatus.IDLE);
      setDownloadUrl(null);
      setError(null);
    }
  };

  const applyPreset = (preset: typeof presets[0]) => {
    setText(preset.label);
    setColor(preset.color);
    setOpacity(0.3);
    if (status === MergeStatus.SUCCESS) setSettingsChanged(true);
  };

  const markSettingsChanged = () => {
    if (status === MergeStatus.SUCCESS && processedPdfBytes) {
      setSettingsChanged(true);
    }
  };

  const handleProcess = async () => {
    if (files.length === 0) return;
    if (style !== 'image' && !text) return;
    if (style === 'image' && !watermarkImage) {
      setError(t("Please upload an image for the watermark."));
      return;
    }

    setStatus(MergeStatus.PROCESSING);
    setError(null);

    try {
      let imageBytes: Uint8Array | undefined;
      if (style === 'image' && watermarkImage) {
        imageBytes = new Uint8Array(await watermarkImage.arrayBuffer());
      }

      const options: WatermarkOptions = {
        text: text.toUpperCase(),
        position,
        colorHex: color,
        opacity,
        style,
        fontSize: fontSize > 0 ? fontSize : undefined,
        rotation: rotation,
        fontFamily,
        flatten,
        removePermissions,
        sanitizeMetadata,
        metadata: updateMetadata ? {
          title: metaTitle,
          author: metaAuthor,
          subject: metaSubject,
          keywords: metaKeywords,
          creator: metaCreator,
          producer: metaProducer
        } : undefined,
        imageBytes,
        xOffset,
        yOffset,
        includePages,
        excludePages,
        passwordProtect,
        userPassword: passwordProtect ? userPassword : undefined,
        ownerPassword: passwordProtect ? ownerPassword : undefined,
        permissions: passwordProtect ? {
          printing: allowPrinting,
          modifying: allowModifying,
          copying: allowCopying,
          annotating: allowAnnotating,
          fillingForms: allowFillingForms,
          contentAccessibility: true,
          documentAssembly: allowAssembly,
        } : undefined,
      };

      if (files.length === 1) {
        const pdfBytes = await watermarkPdf(files[0].file, options);
        setProcessedPdfBytes(pdfBytes); // Store for reapplying
        setSettingsChanged(false); // Reset settings changed flag
        const tempFile = new File([pdfBytes as any], 'temp.pdf', { type: 'application/pdf' });
        const bytesWithProducer = await setPdfMetadata(tempFile, { producer: getDefaultPdfProducer(), creator: getDefaultPdfProducer() });
        const blob = new Blob([bytesWithProducer], { type: 'application/pdf' });
        const url = URL.createObjectURL(blob);
        setDownloadUrl(url);
        setDownloadName(`watermarked_${files[0].name}`);
      } else {
        // Batch processing
        const zip = new JSZip();

        for (const file of files) {
          const pdfBytes = await watermarkPdf(file.file, options);
          const tempFile = new File([pdfBytes as any], 'temp.pdf', { type: 'application/pdf' });
          const bytesWithProducer = await setPdfMetadata(tempFile, { producer: getDefaultPdfProducer(), creator: getDefaultPdfProducer() });
          zip.file(`watermarked_${file.name}`, bytesWithProducer);
        }

        const content = await zip.generateAsync({ type: "blob" });
        const url = URL.createObjectURL(content);
        setDownloadUrl(url);
        setDownloadName("watermarked_files.zip");
      }

      setStatus(MergeStatus.SUCCESS);
    } catch (err) {
      console.error(err);
      setError(t("Failed to add watermark."));
      setStatus(MergeStatus.ERROR);
    }
  };

  const reset = () => {
    setFiles([]);
    setStatus(MergeStatus.IDLE);
    setDownloadUrl(null);
    setError(null);
    setProcessedPdfBytes(null);
    setSettingsChanged(false);
    // Reset metadata fields
    setSanitizeMetadata(false);
    setUpdateMetadata(false);
    setMetaTitle('');
    setMetaAuthor('');
    setMetaSubject('');
    setMetaKeywords('');
    setMetaCreator('');
    setMetaProducer('');
    setWatermarkImage(null);
    setPagePreviewUrl(null);
    setCurrentPreviewPage(1);
    setXOffset(0);
    setYOffset(0);
    setIncludePages('');
    setExcludePages('');
    setTotalPages(0);
    // Reset password protection fields
    setPasswordProtect(false);
    setUserPassword('');
    setOwnerPassword('');
    setAllowPrinting('lowResolution');
    setAllowModifying(false);
    setAllowCopying(false);
    setAllowAnnotating(false);
    setAllowFillingForms(false);
    setAllowAssembly(false);
    setShowUserPassword(false);
    setShowOwnerPassword(false);
    if (watermarkImageUrl) {
      URL.revokeObjectURL(watermarkImageUrl);
      setWatermarkImageUrl(null);
    }
  };

  const reapplyWatermark = async () => {
    if (!processedPdfBytes || files.length === 0) return;
    if (style !== 'image' && !text) return;
    if (style === 'image' && !watermarkImage) return;

    setStatus(MergeStatus.PROCESSING);
    setError(null);

    try {
      let imageBytes: Uint8Array | undefined;
      if (style === 'image' && watermarkImage) {
        imageBytes = new Uint8Array(await watermarkImage.arrayBuffer());
      }

      // Always start from the original file to avoid compounding effects
      const options: WatermarkOptions = {
        text: text.toUpperCase(),
        position,
        colorHex: color,
        opacity,
        style,
        fontSize: fontSize > 0 ? fontSize : undefined,
        rotation: rotation,
        fontFamily,
        flatten,
        removePermissions,
        sanitizeMetadata,
        metadata: updateMetadata ? {
          title: metaTitle,
          author: metaAuthor,
          subject: metaSubject,
          keywords: metaKeywords,
          creator: metaCreator,
          producer: metaProducer
        } : undefined,
        imageBytes,
        xOffset,
        yOffset,
        includePages,
        excludePages,
        passwordProtect,
        userPassword: passwordProtect ? userPassword : undefined,
        ownerPassword: passwordProtect ? ownerPassword : undefined,
        permissions: passwordProtect ? {
          printing: allowPrinting,
          modifying: allowModifying,
          copying: allowCopying,
          annotating: allowAnnotating,
          fillingForms: allowFillingForms,
          contentAccessibility: true,
          documentAssembly: allowAssembly,
        } : undefined,
      };

      const pdfBytes = await watermarkPdf(files[0].file, options);
      setProcessedPdfBytes(pdfBytes);
      setSettingsChanged(false); // Reset settings changed flag
      const tempFile = new File([pdfBytes as any], 'temp.pdf', { type: 'application/pdf' });
      const bytesWithProducer = await setPdfMetadata(tempFile, { producer: getDefaultPdfProducer(), creator: getDefaultPdfProducer() });
      const newBlob = new Blob([bytesWithProducer], { type: 'application/pdf' });

      if (downloadUrl) {
        URL.revokeObjectURL(downloadUrl);
      }

      const url = URL.createObjectURL(newBlob);
      setDownloadUrl(url);
      setDownloadName(`watermarked_${files[0].name}`);

      setStatus(MergeStatus.SUCCESS);
    } catch (err) {
      console.error(err);
      setError(t("Failed to reapply watermark."));
      setStatus(MergeStatus.ERROR);
    }
  };

  if (files.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-start p-6 sm:p-12 pt-20 overflow-y-auto bg-slate-50/30 dark:bg-transparent transition-colors">
        <div className="w-full max-w-4xl space-y-12">
          <ToolInitialHeader
            title={t("Watermark PDF")}
            subtitle={t("Protect your documents with professional stamps, seals, or banners. Fully customizable text and positioning.")}
            icon={Stamp}
            shareTitle={`${t("Add PDF Watermark Title")} | PDFZaf - PDF Tools`}
            afterHeader={onSelectTool ? (
              <div className="flex justify-center mb-6 -mt-8">
                <button
                  onClick={() => onSelectTool(ToolType.WATERMARK_MOBILE)}
                  className="flex items-center gap-2 px-4 py-2 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-xl text-xs font-black uppercase tracking-widest border border-indigo-100 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-all shadow-sm"
                >
                  <Layout size={16} />
                  {t("Switch to mobile version")}
                </button>
              </div>
            ) : undefined}
          />

          <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] shadow-2xl shadow-indigo-100 dark:shadow-none border border-slate-100 dark:border-slate-700 p-8 sm:p-12 transition-all">
            <FileUploader
              onFilesSelected={handleFileSelected}
              title={t("Upload PDF files")}
              subtitle={t("Select one or more documents to watermark")}
              allowMultiple={true}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 rounded-2xl flex items-center justify-center mb-4"><Type size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t("Custom Text")}</h4>
              <p className="text-xs text-slate-400 dark:text-slate-500">{t("Add CONFIDENTIAL, DRAFT, or any text you like.")}</p>
            </div>
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-sky-50 dark:bg-sky-900/40 text-sky-600 dark:text-sky-400 rounded-2xl flex items-center justify-center mb-4"><Stamp size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t("Seal Styles")}</h4>
              <p className="text-xs text-slate-400 dark:text-slate-500">{t("Choose from circular seals, stamps, or banners.")}</p>
            </div>
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-emerald-50 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 rounded-2xl flex items-center justify-center mb-4"><CheckCircle2 size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t("Ownership")}</h4>
              <p className="text-xs text-slate-400 dark:text-slate-500">{t("Mark approved documents with a professional look.")}</p>
            </div>
          </div>

          {/* TECHNOLOGY BEHIND THE MAGIC SECTION */}
          <div className="mt-12 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <div className="relative p-8 rounded-[2.5rem] bg-gradient-to-br from-indigo-50/50 to-sky-50/50 dark:from-indigo-900/10 dark:to-sky-900/10 border border-indigo-100 dark:border-indigo-800 overflow-hidden shadow-sm">
              <div className="absolute -right-8 -bottom-8 opacity-[0.03] dark:opacity-[0.05] pointer-events-none">
                <Stamp size={200} />
              </div>

              <div className="relative z-10 space-y-8">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 bg-white dark:bg-slate-800 rounded-2xl flex items-center justify-center shadow-sm border border-slate-100 dark:border-slate-800">
                    <Stamp size={28} className="text-indigo-600 dark:text-indigo-400" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">{t('watermark_info.title')}</h2>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest leading-none mt-1">{t('watermark_info.subtitle')}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                  <div className="space-y-5">
                    <div className="flex items-center gap-2">
                      <div className="w-10 h-10 bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 rounded-xl flex items-center justify-center shrink-0 shadow-sm">
                        <RefreshCw size={20} />
                      </div>
                      <h3 className="font-black text-xl text-slate-800 dark:text-white">{t('watermark_info.what_title')}</h3>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed font-bold">
                      {t('watermark_info.what_desc')}
                    </p>
                    <ul className="space-y-3">
                      {[1, 2, 3, 4].map((i) => (
                        <li key={i} className="flex items-start gap-3 group">
                          <div className="mt-1.5 w-2 h-2 rounded-full bg-indigo-500 group-hover:scale-125 transition-transform shrink-0 shadow-sm shadow-indigo-500/20" />
                          <span className="text-sm text-slate-600 dark:text-slate-400 font-bold group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                            {t(`watermark_info.what_item${i}`)}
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
                      <h3 className="font-black text-xl text-slate-800 dark:text-white">{t('watermark_info.why_title')}</h3>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed font-bold">
                      {t('watermark_info.why_desc')}
                    </p>
                    <ul className="space-y-3">
                      {[1, 2, 3, 4].map((i) => (
                        <li key={i} className="flex items-start gap-3 group">
                          <div className="mt-1.5 w-2 h-2 rounded-full bg-emerald-500 group-hover:scale-125 transition-transform shrink-0 shadow-sm shadow-emerald-500/20" />
                          <span className="text-sm text-slate-600 dark:text-slate-400 font-bold group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                            {t(`watermark_info.why_item${i}`)}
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
                      <h3 className="font-black text-xl text-slate-800 dark:text-white">{t('watermark_info.tech_title')}</h3>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">{t('watermark_info.tech_subtitle')}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {[1, 2, 3, 4].map((i) => (
                      <div key={i} className="p-4 rounded-2xl bg-white/50 dark:bg-slate-800/50 border border-indigo-50 dark:border-indigo-900/20 hover:border-indigo-200 transition-colors">
                        <h4 className="font-black text-sm text-indigo-600 dark:text-indigo-400 mb-1">{t(`watermark_info.tech_item${i}`)}</h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{t(`watermark_info.tech_item${i}_desc`)}</p>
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
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex items-center justify-between bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700">
          <div>
            <h1 className="text-2xl font-black text-slate-800 dark:text-slate-100">{t("Watermark Configuration")}</h1>
            <p className="text-slate-500 text-sm font-medium">{t("Customize the appearance and position of your watermark.")}</p>
          </div>
          <div className="flex gap-3">
            <button onClick={reset} className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 transition-colors font-bold text-sm">
              {t("Change File")}
            </button>
            {onSelectTool && (
              <button
                onClick={() => onSelectTool(ToolType.WATERMARK_MOBILE)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-800 transition-all font-bold text-sm"
                title={t("Switch to mobile optimized version")}
              >
                <Layout size={18} />
                <span className="hidden sm:inline">{t("Switch to Mobile")}</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* LEFT COLUMN - Preview & Files */}
          <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-6">
            {/* Visual Preview */}
            <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
              <h3 className="font-bold text-slate-800 dark:text-white text-sm mb-4 flex items-center gap-2">
                <Eye size={16} className="text-indigo-500" />
                {t("Live Preview")}
              </h3>

              <div className="flex items-center justify-between mb-4 px-2">
                <div className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse"></div>
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t("Page")} {currentPreviewPage} / {totalPages || 1}</span>
                </div>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => setCurrentPreviewPage(prev => Math.max(1, prev - 1))}
                    disabled={currentPreviewPage <= 1 || isPreviewLoading}
                    className="p-1.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 text-slate-400 hover:text-indigo-600 hover:border-indigo-100 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <button
                    onClick={() => setCurrentPreviewPage(prev => Math.min(totalPages || 1, prev + 1))}
                    disabled={currentPreviewPage >= (totalPages || 1) || isPreviewLoading}
                    className="p-1.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 text-slate-400 hover:text-indigo-600 hover:border-indigo-100 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>

              <div className="relative w-full aspect-[4/3] bg-slate-50 dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 overflow-hidden flex items-center justify-center p-6 shadow-inner">
                {pagePreviewUrl ? (
                  <div className="relative w-full h-full flex items-center justify-center animate-in fade-in duration-500">
                    <img
                      src={pagePreviewUrl}
                      alt="Watermark Preview"
                      className="max-w-full max-h-full object-contain shadow-2xl border border-slate-200 dark:border-slate-700"
                    />
                    {isPreviewLoading && (
                      <div className="absolute inset-0 bg-white/40 dark:bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center z-20">
                        <Loader2 className="animate-spin text-indigo-500" size={32} />
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="relative w-full h-full bg-white dark:bg-slate-800 shadow-xl border border-slate-200 dark:border-slate-700 rounded-sm flex flex-col justify-between p-4 overflow-hidden transition-all duration-300">
                    <div className="space-y-2 opacity-[0.05] dark:opacity-[0.03] select-none pointer-events-none">
                      <div className="h-4 w-1/3 bg-slate-900 dark:bg-white rounded mb-8"></div>
                      {Array.from({ length: 12 }).map((_, i) => (
                        <div key={i} className={`h-1.5 rounded-full bg-slate-900 dark:bg-white`} style={{ width: `${Math.random() * 40 + 60}%` }}></div>
                      ))}
                    </div>

                    {/* Simulated Watermark (Only if no real preview) */}
                    {!pagePreviewUrl && (
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none transition-all duration-300 z-10">
                        <div
                          style={{
                            color: color,
                            opacity: opacity,
                            fontSize: fontSize > 0 ? `${fontSize / 3}px` : (style === 'diagonal' ? '24px' : '16px'),
                            fontWeight: 900,
                            textTransform: 'uppercase',
                            position: 'absolute',
                            textAlign: 'center',
                            fontFamily: fontFamily === 'Courier' ? 'Courier New, Courier, monospace' : (fontFamily === 'Times' ? 'Times New Roman, Times, serif' : 'Helvetica, Arial, sans-serif'),
                            lineHeight: 1,
                            whiteSpace: 'nowrap',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            ...(position === 'center' && { top: `calc(50% - ${yOffset}%)`, left: `calc(50% + ${xOffset}%)`, transform: `translate(-50%, -50%) rotate(-${rotation}deg)` }),
                            ...(position === 'top' && { top: `calc(20px - ${yOffset}%)`, left: `calc(50% + ${xOffset}%)`, transform: `translateX(-50%) rotate(-${rotation}deg)` }),
                            ...(position === 'bottom' && { bottom: `calc(20px + ${yOffset}%)`, left: `calc(50% + ${xOffset}%)`, transform: `translateX(-50%) rotate(-${rotation}deg)` }),
                            ...(position === 'tl' && { top: `calc(20px - ${yOffset}%)`, left: `calc(20px + ${xOffset}%)`, transform: `rotate(-${rotation}deg)` }),
                            ...(position === 'tr' && { top: `calc(20px - ${yOffset}%)`, right: `calc(20px - ${xOffset}%)`, transform: `rotate(-${rotation}deg)` }),
                            ...(position === 'bl' && { bottom: `calc(20px + ${yOffset}%)`, left: `calc(20px + ${xOffset}%)`, transform: `rotate(-${rotation}deg)` }),
                            ...(position === 'br' && { bottom: `calc(20px + ${yOffset}%)`, right: `calc(20px - ${xOffset}%)`, transform: `rotate(-${rotation}deg)` }),
                          }}
                          className={style === 'seal' || style === 'circle' ? 'border-4 border-current rounded-full p-4 aspect-square flex items-center justify-center' : (style === 'rectangle' ? 'border-4 border-current p-3 px-6' : '')}
                        >
                          {style === 'image' ? (
                            watermarkImageUrl ? (
                              <img
                                src={watermarkImageUrl}
                                alt="Watermark"
                                style={{
                                  maxWidth: '100%',
                                  maxHeight: '100%',
                                  objectFit: 'contain',
                                  opacity: opacity,
                                  transform: position === 'center' ? 'none' : `rotate(-${rotation}deg)`
                                }}
                              />
                            ) : (
                              <div className="flex flex-col items-center gap-2 text-slate-400">
                                <ImageIcon size={32} />
                                <span className="text-[10px] font-bold uppercase tracking-widest">{t("Upload Image")}</span>
                              </div>
                            )
                          ) : (text || 'PREVIEW')}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Position Grid */}
              <div className="mt-6">
                <label className="block text-xs font-bold text-slate-500 mb-3 uppercase tracking-wider text-center">{t("Positioning")}</label>
                <div className="grid grid-cols-3 gap-2 max-w-[200px] mx-auto">
                  <button onClick={() => { setPosition('tl'); markSettingsChanged(); }} className={`h-10 rounded-lg border transition-all ${position === 'tl' ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-slate-50 hover:bg-slate-100 border-slate-200'}`} title="Top Left"></button>
                  <button onClick={() => { setPosition('top'); markSettingsChanged(); }} className={`h-10 rounded-lg border transition-all ${position === 'top' ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-slate-50 hover:bg-slate-100 border-slate-200'}`} title="Top Center"></button>
                  <button onClick={() => { setPosition('tr'); markSettingsChanged(); }} className={`h-10 rounded-lg border transition-all ${position === 'tr' ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-slate-50 hover:bg-slate-100 border-slate-200'}`} title="Top Right"></button>

                  <button onClick={() => { setPosition('center'); markSettingsChanged(); }} className={`h-10 col-span-3 rounded-lg border transition-all text-[10px] font-bold uppercase tracking-widest ${position === 'center' ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-400'}`}>Center</button>

                  <button onClick={() => { setPosition('bl'); markSettingsChanged(); }} className={`h-10 rounded-lg border transition-all ${position === 'bl' ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-slate-50 hover:bg-slate-100 border-slate-200'}`} title="Bottom Left"></button>
                  <button onClick={() => { setPosition('bottom'); markSettingsChanged(); }} className={`h-10 rounded-lg border transition-all ${position === 'bottom' ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-slate-50 hover:bg-slate-100 border-slate-200'}`} title="Bottom Center"></button>
                  <button onClick={() => { setPosition('br'); markSettingsChanged(); }} className={`h-10 rounded-lg border transition-all ${position === 'br' ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-slate-50 hover:bg-slate-100 border-slate-200'}`} title="Bottom Right"></button>
                </div>

                {/* Fine Adjustments */}
                <div className="mt-8 space-y-4 px-2">
                  <div className="space-y-2">
                    <div className="flex justify-between items-center text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                      <span>Horizontal Offset</span>
                      <span className="text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-lg">{xOffset}%</span>
                    </div>
                    <input
                      type="range"
                      min="-50"
                      max="50"
                      step="1"
                      value={xOffset}
                      onChange={(e) => { setXOffset(parseInt(e.target.value)); markSettingsChanged(); }}
                      className="w-full accent-indigo-600 h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full appearance-none cursor-pointer"
                    />
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between items-center text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                      <span>Vertical Offset</span>
                      <span className="text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-lg">{yOffset}%</span>
                    </div>
                    <input
                      type="range"
                      min="-50"
                      max="50"
                      step="1"
                      value={yOffset}
                      onChange={(e) => { setYOffset(parseInt(e.target.value)); markSettingsChanged(); }}
                      className="w-full accent-indigo-600 h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full appearance-none cursor-pointer"
                    />
                  </div>
                  <button
                    onClick={() => { setXOffset(0); setYOffset(0); markSettingsChanged(); }}
                    className="w-full py-2 text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 hover:text-indigo-600 transition-colors"
                  >
                    Reset Offsets
                  </button>
                </div>
              </div>
            </div>

            {/* File List */}
            {files.length > 0 && (
              <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 p-5">
                <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-3 uppercase tracking-widest flex items-center justify-between">
                  <span>{t("Selected Files")}</span>
                  <span className="bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded-full text-[10px]">{files.length}</span>
                </h3>
                <div className="flex flex-col gap-2 max-h-[200px] overflow-y-auto custom-scrollbar pr-2">
                  {files.map((file, index) => (
                    <div key={index} className="flex items-center gap-3 px-3 py-2 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-800">
                      <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                        <FileText size={14} />
                      </div>
                      <span className="text-xs font-medium text-slate-700 dark:text-slate-300 truncate">{file.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* RIGHT COLUMN - Settings */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 md:p-8 space-y-8">

              {/* Text Input */}
              <div className="space-y-3">
                <label className="flex items-center gap-2 text-sm font-bold text-slate-700 dark:text-slate-200 uppercase tracking-widest text-[11px]">
                  <Type size={14} className="text-indigo-500" />
                  {t("Watermark Text")}
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={text}
                    onChange={(e) => { setText(e.target.value); markSettingsChanged(); }}
                    className="w-full p-4 pl-12 rounded-2xl border border-slate-200 dark:border-slate-700 dark:bg-slate-900 focus:ring-4 focus:ring-indigo-100 dark:focus:ring-indigo-900/30 focus:border-indigo-500 transition-all outline-none font-black uppercase tracking-wider text-lg"
                    placeholder={t("ENTER TEXT...")}
                  />
                  <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
                    <Type size={20} />
                  </div>
                </div>
              </div>

              {/* Image Upload Area - Only shown when style is 'image' */}
              {style === 'image' && (
                <div className="space-y-3 animate-in fade-in slide-in-from-top-4 duration-300">
                  <label className="flex items-center gap-2 text-sm font-bold text-slate-700 dark:text-slate-200 uppercase tracking-widest text-[11px]">
                    <ImageIcon size={14} className="text-indigo-500" />
                    {t("Watermark Image")}
                  </label>
                  <div
                    className={`relative border-2 border-dashed rounded-2xl p-8 flex flex-col items-center justify-center transition-all ${watermarkImage
                      ? 'border-indigo-400 bg-indigo-50/50 dark:bg-indigo-900/10'
                      : 'border-slate-200 dark:border-slate-700 hover:border-indigo-300'
                      }`}
                  >
                    {watermarkImageUrl ? (
                      <div className="relative group">
                        <img
                          src={watermarkImageUrl}
                          alt="Watermark"
                          className="max-h-32 rounded-lg shadow-sm"
                        />
                        <button
                          onClick={() => {
                            setWatermarkImage(null);
                            setWatermarkImageUrl(null);
                            markSettingsChanged();
                          }}
                          className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-red-500 text-white flex items-center justify-center shadow-lg transform scale-0 group-hover:scale-100 transition-transform"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ) : (
                      <div className="text-center space-y-4">
                        <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-2xl flex items-center justify-center mx-auto text-slate-400">
                          <Upload size={32} />
                        </div>
                        <div className="space-y-1">
                          <p className="text-sm font-bold text-slate-700 dark:text-white">{t("Upload Logo / Image")}</p>
                          <p className="text-xs text-slate-400">{t("PNG or JPG recommended")}</p>
                        </div>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              setWatermarkImage(file);
                              const url = URL.createObjectURL(file);
                              setWatermarkImageUrl(url);
                              markSettingsChanged();
                            }
                          }}
                          className="absolute inset-0 opacity-0 cursor-pointer"
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Presets - Horizontal Scroll for compactness */}
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-3 uppercase tracking-wider">{t("Quick Presets")}</label>
                <div className="flex flex-wrap gap-2">
                  {presets.map((preset) => (
                    <button
                      key={preset.label}
                      onClick={() => applyPreset(preset)}
                      className={`group flex items-center gap-2 px-3 py-2 rounded-xl border transition-all text-xs font-bold ${text === preset.label
                        ? 'bg-slate-800 text-white border-slate-800 shadow-lg shadow-slate-200'
                        : 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:border-slate-300 hover:bg-slate-50'
                        }`}
                    >
                      <preset.icon size={12} className={text === preset.label ? 'text-white' : 'text-slate-400 group-hover:text-slate-600'} />
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="h-px bg-slate-100 dark:bg-slate-800 w-full"></div>

              {/* Customization Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">

                {/* Visual Style */}
                <div className="space-y-3">
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">{t("Visual Style")}</label>
                  <div className="grid grid-cols-2 gap-2">
                    {styleOptions.map((opt) => (
                      <button
                        key={opt.value}
                        onClick={() => { setStyle(opt.value); markSettingsChanged(); }}
                        className={`flex flex-col items-center justify-center gap-1 p-3 rounded-xl border transition-all text-center h-20 ${style === opt.value
                          ? 'bg-indigo-50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-700/50'
                          : 'bg-white dark:bg-slate-900 text-slate-500 border-slate-200 dark:border-slate-700 hover:border-indigo-200'
                          }`}
                      >
                        <opt.icon size={18} />
                        <span className="text-[10px] font-bold">{opt.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Font Family */}
                <div className="space-y-3">
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">{t("Typography")}</label>
                  <div className="space-y-2">
                    {['Helvetica', 'Times', 'Courier'].map((font) => (
                      <button
                        key={font}
                        onClick={() => { setFontFamily(font); markSettingsChanged(); }}
                        className={`w-full flex items-center justify-between px-4 py-2.5 rounded-xl border text-xs font-bold transition-all ${fontFamily === font
                          ? 'bg-slate-800 text-white border-slate-800'
                          : 'bg-white dark:bg-slate-900 text-slate-600 border-slate-200 hover:bg-slate-50'
                          }`}
                      >
                        <span>{font}</span>
                        {fontFamily === font && <CheckCircle2 size={12} />}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Color & Opacity */}
                <div className="space-y-4">
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">{t("Appearance")}</label>

                  <div className="flex items-center gap-3">
                    <div className="relative overflow-hidden w-12 h-12 rounded-xl border border-slate-200 ring-2 ring-transparent hover:ring-indigo-100 transition-all">
                      <input
                        type="color"
                        value={color}
                        onChange={(e) => { setColor(e.target.value); markSettingsChanged(); }}
                        className="absolute inset-0 w-[150%] h-[150%] -translate-x-1/4 -translate-y-1/4 p-0 m-0 border-none cursor-pointer"
                      />
                    </div>
                    <div className="flex-1">
                      <div className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Color Code</div>
                      <div className="text-[10px] font-mono text-slate-400 bg-slate-50 dark:bg-slate-900 px-2 py-1 rounded border border-slate-100 inline-block">{color.toUpperCase()}</div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-between text-[10px] font-bold text-slate-500">
                      <span>OPACITY</span>
                      <span>{Math.round(opacity * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min="0.1"
                      max="1"
                      step="0.05"
                      value={opacity}
                      onChange={(e) => { setOpacity(parseFloat(e.target.value)); markSettingsChanged(); }}
                      className="w-full accent-indigo-600 h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full appearance-none cursor-pointer"
                    />
                  </div>
                </div>

                {/* Metrics */}
                <div className="space-y-4">
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">{t("Dimensions")}</label>

                  <div className="space-y-3">
                    <div className="space-y-2">
                      <div className="flex justify-between text-[10px] font-bold text-slate-500">
                        <span>SIZE SCALING</span>
                        <span className="text-indigo-600">{fontSize === 0 ? 'AUTO' : `${fontSize}px`}</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="144"
                        step="4"
                        value={fontSize}
                        onChange={(e) => { setFontSize(parseInt(e.target.value)); markSettingsChanged(); }}
                        className="w-full accent-indigo-600 h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full appearance-none cursor-pointer"
                      />
                    </div>

                    <div className="space-y-2">
                      <div className="flex justify-between text-[10px] font-bold text-slate-500">
                        <span>ROTATION</span>
                        <span className="text-indigo-600">{rotation}°</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="360"
                        step="5"
                        value={rotation}
                        onChange={(e) => { setRotation(parseInt(e.target.value)); markSettingsChanged(); }}
                        className="w-full accent-indigo-600 h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full appearance-none cursor-pointer"
                      />
                    </div>
                  </div>
                </div>

              </div>

              <div className="h-px bg-slate-100 dark:bg-slate-800 w-full"></div>

              {/* Advanced Checkboxes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-100 transition-colors group relative">
                  <input
                    type="checkbox"
                    checked={flatten}
                    onChange={(e) => { setFlatten(e.target.checked); markSettingsChanged(); }}
                    className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 border-slate-300"
                  />
                  <div className="flex-1">
                    <div className="flex items-center gap-1.5">
                      <div className="font-bold text-slate-700 dark:text-slate-200 text-xs">{t("Flatten PDF")}</div>
                      <div className="group/tip relative">
                        <Info size={12} className="text-slate-400 hover:text-indigo-500 transition-colors" />
                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-48 p-2 bg-slate-800 text-white text-[10px] rounded-lg opacity-0 group-hover/tip:opacity-100 pointer-events-none transition-opacity z-50 shadow-xl">
                          {t("Converts the watermark and document into a single image layer, making the watermark impossible to remove or edit using standard PDF tools.")}
                          <div className="absolute top-full left-1/2 -translate-x-1/2 border-8 border-transparent border-t-slate-800"></div>
                        </div>
                      </div>
                    </div>
                    <div className="text-[10px] text-slate-400">{t("Merge watermark permanently")}</div>
                  </div>
                </label>

                <label className={`flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-100 transition-colors group relative ${passwordProtect ? 'opacity-50 cursor-not-allowed' : ''}`}>
                  <input
                    type="checkbox"
                    checked={removePermissions}
                    disabled={passwordProtect}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setPasswordProtect(false); // Disable password protect when enabling lock document
                      }
                      setRemovePermissions(e.target.checked);
                      markSettingsChanged();
                    }}
                    className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 border-slate-300 disabled:opacity-50 disabled:cursor-not-allowed"
                  />
                  <div className="flex-1">
                    <div className="flex items-center gap-1.5">
                      <div className="font-bold text-slate-700 dark:text-slate-200 text-xs">{t("Lock Document")}</div>
                      <div className="group/tip relative">
                        <Info size={12} className="text-slate-400 hover:text-indigo-500 transition-colors" />
                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-48 p-2 bg-slate-800 text-white text-[10px] rounded-lg opacity-0 group-hover/tip:opacity-100 pointer-events-none transition-opacity z-50 shadow-xl">
                          {t("Applies read-only restrictions to prevent editing, copying content, and high-quality printing, while keeping the document openable without a password.")}
                          <div className="absolute top-full left-1/2 -translate-x-1/2 border-8 border-transparent border-t-slate-800"></div>
                        </div>
                      </div>
                    </div>
                    <div className="text-[10px] text-slate-400">{t("Prevent further edits")}{passwordProtect && <span className="text-amber-600 ml-1">• Disabled (using Password Protect)</span>}</div>
                  </div>
                </label>
              </div>

              {/* Password Protection Section */}
              <div className="space-y-4">
                <label className={`flex items-center gap-3 p-3 bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-900/20 dark:to-orange-900/20 rounded-xl border-2 border-amber-200 dark:border-amber-800 cursor-pointer hover:from-amber-100 hover:to-orange-100 dark:hover:from-amber-900/30 dark:hover:to-orange-900/30 transition-all group relative ${removePermissions ? 'opacity-50 cursor-not-allowed' : ''}`}>
                  <input
                    type="checkbox"
                    checked={passwordProtect}
                    disabled={removePermissions}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setRemovePermissions(false); // Disable lock document when enabling password protect
                      }
                      setPasswordProtect(e.target.checked);
                      markSettingsChanged();
                    }}
                    className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500 border-amber-300 disabled:opacity-50 disabled:cursor-not-allowed"
                  />
                  <div className="flex-1">
                    <div className="flex items-center gap-1.5">
                      <Key size={14} className="text-amber-600 dark:text-amber-400" />
                      <div className="font-bold text-amber-900 dark:text-amber-200 text-xs">{t("Password Protect")}</div>
                      <div className="group/tip relative">
                        <Info size={12} className="text-amber-500 hover:text-amber-600 transition-colors" />
                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-56 p-2 bg-slate-800 text-white text-[10px] rounded-lg opacity-0 group-hover/tip:opacity-100 pointer-events-none transition-opacity z-50 shadow-xl">
                          {t("Secure your PDF with passwords and control who can view, edit, print, or copy the document. You can set a password to open the PDF and configure detailed permissions.")}
                          <div className="absolute top-full left-1/2 -translate-x-1/2 border-8 border-transparent border-t-slate-800"></div>
                        </div>
                      </div>
                    </div>
                    <div className="text-[10px] text-amber-700 dark:text-amber-400">{t("Secure with passwords & permissions")}{removePermissions && <span className="text-red-600 dark:text-red-400 ml-1">• Disabled (using Lock Document)</span>}</div>
                  </div>
                </label>

                {passwordProtect && (
                  <div className="space-y-4 animate-in fade-in slide-in-from-top-4 duration-300 bg-slate-50/50 dark:bg-slate-900/30 p-6 rounded-2xl border border-slate-200 dark:border-slate-700">
                    {/* Password Inputs */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <label className="flex items-center gap-2 text-[10px] font-black text-slate-600 dark:text-slate-400 uppercase tracking-widest">
                            <Lock size={12} className="text-indigo-500" />
                            {t("User Password")}
                          </label>
                          {userPassword.length > 0 && (
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${userPassword.length >= 8 ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'}`}>
                              {userPassword.length} chars
                            </span>
                          )}
                        </div>
                        <div className="relative">
                          <input
                            type={showUserPassword ? "text" : "password"}
                            value={userPassword}
                            onChange={(e) => { setUserPassword(e.target.value); markSettingsChanged(); }}
                            className="w-full p-3 pr-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-4 focus:ring-indigo-50 dark:focus:ring-indigo-900/30 outline-none font-medium text-sm transition-all"
                            placeholder={t("Password to open PDF")}
                          />
                          <button
                            type="button"
                            onClick={() => setShowUserPassword(!showUserPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-indigo-600 transition-colors"
                          >
                            {showUserPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                          </button>
                        </div>
                        <p className="text-[10px] text-slate-400 font-medium">{t("Required to open the document")} {userPassword.length < 8 && userPassword.length > 0 && <span className="text-amber-600">• Min 8 chars recommended</span>}</p>
                      </div>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <label className="flex items-center gap-2 text-[10px] font-black text-slate-600 dark:text-slate-400 uppercase tracking-widest">
                            <Shield size={12} className="text-emerald-500" />
                            {t("Owner Password")}
                          </label>
                          {ownerPassword.length > 0 && (
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${ownerPassword.length >= 10 ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'}`}>
                              {ownerPassword.length} chars
                            </span>
                          )}
                        </div>
                        <div className="relative">
                          <input
                            type={showOwnerPassword ? "text" : "password"}
                            value={ownerPassword}
                            onChange={(e) => { setOwnerPassword(e.target.value); markSettingsChanged(); }}
                            className="w-full p-3 pr-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-4 focus:ring-emerald-50 dark:focus:ring-emerald-900/30 outline-none font-medium text-sm transition-all"
                            placeholder={t("Full permissions password")}
                          />
                          <button
                            type="button"
                            onClick={() => setShowOwnerPassword(!showOwnerPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-emerald-600 transition-colors"
                          >
                            {showOwnerPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                          </button>
                        </div>
                        <p className="text-[10px] text-slate-400 font-medium">{t("Optional - for unrestricted access")} {ownerPassword.length > 0 && ownerPassword.length < 10 && <span className="text-amber-600">• Min 10 chars recommended</span>}</p>
                      </div>
                    </div>

                    {/* Permissions */}
                    <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-700">
                      <div className="flex items-center gap-2 mb-2">
                        <ShieldCheck size={14} className="text-indigo-500" />
                        <h4 className="text-[10px] font-black text-slate-600 dark:text-slate-400 uppercase tracking-widest">{t("Document Permissions")}</h4>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {/* Printing Permission */}
                        <div className="space-y-2">
                          <label className="text-[10px] font-bold text-slate-600 dark:text-slate-400">{t("Printing")}</label>
                          <select
                            value={allowPrinting === false ? 'none' : allowPrinting}
                            onChange={(e) => {
                              const val = e.target.value;
                              setAllowPrinting(val === 'none' ? false : val as 'highResolution' | 'lowResolution');
                              markSettingsChanged();
                            }}
                            className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-indigo-500 outline-none text-sm font-medium"
                          >
                            <option value="none">{t("Not Allowed")}</option>
                            <option value="lowResolution">{t("Low Resolution")}</option>
                            <option value="highResolution">{t("High Resolution")}</option>
                          </select>
                        </div>

                        {/* Modifying Permission */}
                        <label className="flex items-center gap-2 p-2.5 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                          <input
                            type="checkbox"
                            checked={allowModifying}
                            onChange={(e) => { setAllowModifying(e.target.checked); markSettingsChanged(); }}
                            className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                          />
                          <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t("Allow Modifying")}</span>
                        </label>

                        {/* Copying Permission */}
                        <label className="flex items-center gap-2 p-2.5 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                          <input
                            type="checkbox"
                            checked={allowCopying}
                            onChange={(e) => { setAllowCopying(e.target.checked); markSettingsChanged(); }}
                            className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                          />
                          <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t("Allow Copying")}</span>
                        </label>

                        {/* Annotating Permission */}
                        <label className="flex items-center gap-2 p-2.5 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                          <input
                            type="checkbox"
                            checked={allowAnnotating}
                            onChange={(e) => { setAllowAnnotating(e.target.checked); markSettingsChanged(); }}
                            className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                          />
                          <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t("Allow Annotating")}</span>
                        </label>

                        {/* Filling Forms Permission */}
                        <label className="flex items-center gap-2 p-2.5 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                          <input
                            type="checkbox"
                            checked={allowFillingForms}
                            onChange={(e) => { setAllowFillingForms(e.target.checked); markSettingsChanged(); }}
                            className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                          />
                          <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t("Allow Filling Forms")}</span>
                        </label>

                        {/* Document Assembly Permission */}
                        <label className="flex items-center gap-2 p-2.5 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                          <input
                            type="checkbox"
                            checked={allowAssembly}
                            onChange={(e) => { setAllowAssembly(e.target.checked); markSettingsChanged(); }}
                            className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                          />
                          <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t("Allow Assembly")}</span>
                        </label>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="h-px bg-slate-100 dark:bg-slate-800 w-full"></div>

              {/* Page Selection Section */}
              <div className="space-y-4">
                <div className="flex items-center justify-between ml-1">
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest">Page Selection</label>
                  {totalPages > 0 && (
                    <div className="flex items-center gap-1.5 px-2 py-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                      <FileText size={10} className="text-slate-400" />
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                        {totalPages} {totalPages === 1 ? t("Page") : t("Pages")} Total
                      </span>
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 bg-slate-50/50 dark:bg-slate-900/30 p-6 rounded-3xl border border-slate-100 dark:border-slate-800">
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 mb-1">
                      <div className="w-8 h-8 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-lg flex items-center justify-center">
                        <CheckCircle2 size={16} />
                      </div>
                      <span className="font-black text-xs text-slate-700 dark:text-slate-300">Include Pages</span>
                    </div>
                    <input
                      type="text"
                      value={includePages}
                      onChange={(e) => { setIncludePages(e.target.value); markSettingsChanged(); }}
                      className="w-full p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-4 focus:ring-emerald-50 outline-none font-bold text-sm transition-all"
                      placeholder="e.g. 1, 3-5, 8"
                    />
                    <p className="text-[10px] text-slate-400 font-medium">Leave empty for all pages.</p>
                  </div>
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 mb-1">
                      <div className="w-8 h-8 bg-rose-100 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400 rounded-lg flex items-center justify-center">
                        <Ban size={16} />
                      </div>
                      <span className="font-black text-xs text-slate-700 dark:text-slate-300">Exclude Pages</span>
                    </div>
                    <input
                      type="text"
                      value={excludePages}
                      onChange={(e) => { setExcludePages(e.target.value); markSettingsChanged(); }}
                      className="w-full p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-4 focus:ring-rose-50 outline-none font-bold text-sm transition-all"
                      placeholder="e.g. 2, 4"
                    />
                    <p className="text-[10px] text-slate-400 font-medium">Pages to skip.</p>
                  </div>
                </div>
              </div>

              <div className="h-px bg-slate-100 dark:bg-slate-800 w-full"></div>

              {/* Metadata Sanitization & Update Section */}
              <div className="space-y-4">
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Metadata Privacy & Updates</label>

                <div className="p-6 rounded-2xl bg-gradient-to-br from-purple-50/50 to-pink-50/50 dark:from-purple-900/10 dark:to-pink-900/10 border-2 border-purple-100 dark:border-purple-800/50">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 rounded-xl flex items-center justify-center shadow-sm">
                        <ShieldCheck size={20} />
                      </div>
                      <div>
                        <div className="font-black text-sm text-slate-800 dark:text-white">Sanitize Metadata (Privacy)</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">Remove Author, Creator, and Title info.</div>
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        const newValue = !sanitizeMetadata;
                        setSanitizeMetadata(newValue);
                        if (newValue) setUpdateMetadata(false);
                        markSettingsChanged();
                      }}
                      className={`w-14 h-7 rounded-full p-1 transition-all duration-300 ${sanitizeMetadata ? 'bg-purple-600' : 'bg-slate-300 dark:bg-slate-700'}`}
                    >
                      <div className={`w-5 h-5 bg-white rounded-full shadow-md transition-transform duration-300 ${sanitizeMetadata ? 'translate-x-7' : 'translate-x-0'}`} />
                    </button>
                  </div>

                  <div className="pt-4 border-t border-purple-100 dark:border-purple-800/50">
                    <div
                      onClick={() => { if (!sanitizeMetadata) { setUpdateMetadata(!updateMetadata); markSettingsChanged(); } }}
                      className={`flex items-center gap-2 group mb-4 transition-all ${sanitizeMetadata ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}>
                      <div className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-all ${updateMetadata
                        ? 'border-purple-500 bg-purple-500'
                        : 'border-slate-300 dark:border-slate-600'
                        }`}>
                        {updateMetadata && (
                          <CheckCircle2 size={14} className="text-white" />
                        )}
                      </div>
                      <div className="flex items-center gap-2 flex-1">
                        <FileText size={16} className="text-purple-600 dark:text-purple-400" />
                        <span className="font-bold text-sm text-slate-800 dark:text-white">Update Metadata</span>
                      </div>
                    </div>

                    {updateMetadata && (
                      <div className="space-y-4 animate-in fade-in slide-in-from-top-2 duration-300">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase text-purple-600 dark:text-purple-400 tracking-wider">Title</label>
                            <input
                              type="text"
                              value={metaTitle}
                              onChange={(e) => { setMetaTitle(e.target.value); markSettingsChanged(); }}
                              className="w-full p-3 rounded-xl border-2 border-purple-100 dark:border-purple-800 dark:bg-slate-900 focus:border-purple-500 outline-none font-bold text-sm transition-all"
                              placeholder="Title"
                            />
                          </div>
                          <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase text-purple-600 dark:text-purple-400 tracking-wider">Author</label>
                            <input
                              type="text"
                              value={metaAuthor}
                              onChange={(e) => { setMetaAuthor(e.target.value); markSettingsChanged(); }}
                              className="w-full p-3 rounded-xl border-2 border-purple-100 dark:border-purple-800 dark:bg-slate-900 focus:border-purple-500 outline-none font-bold text-sm transition-all"
                              placeholder="Author"
                            />
                          </div>
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-black uppercase text-purple-600 dark:text-purple-400 tracking-wider">Subject</label>
                          <input
                            type="text"
                            value={metaSubject}
                            onChange={(e) => { setMetaSubject(e.target.value); markSettingsChanged(); }}
                            className="w-full p-3 rounded-xl border-2 border-purple-100 dark:border-purple-800 dark:bg-slate-900 focus:border-purple-500 outline-none font-bold text-sm transition-all"
                            placeholder="Subject"
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-black uppercase text-purple-600 dark:text-purple-400 tracking-wider">Keywords (comma separated)</label>
                          <input
                            type="text"
                            value={metaKeywords}
                            onChange={(e) => { setMetaKeywords(e.target.value); markSettingsChanged(); }}
                            className="w-full p-3 rounded-xl border-2 border-purple-100 dark:border-purple-800 dark:bg-slate-900 focus:border-purple-500 outline-none font-bold text-sm transition-all"
                            placeholder="Keywords (comma separated)"
                          />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase text-purple-600 dark:text-purple-400 tracking-wider">Creator App</label>
                            <input
                              type="text"
                              value={metaCreator}
                              onChange={(e) => { setMetaCreator(e.target.value); markSettingsChanged(); }}
                              className="w-full p-3 rounded-xl border-2 border-purple-100 dark:border-purple-800 dark:bg-slate-900 focus:border-purple-500 outline-none font-bold text-sm transition-all"
                              placeholder="Creator Tool"
                            />
                          </div>
                          <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase text-purple-600 dark:text-purple-400 tracking-wider">Producer</label>
                            <input
                              type="text"
                              value={metaProducer}
                              onChange={(e) => { setMetaProducer(e.target.value); markSettingsChanged(); }}
                              className="w-full p-3 rounded-xl border-2 border-purple-100 dark:border-purple-800 dark:bg-slate-900 focus:border-purple-500 outline-none font-bold text-sm transition-all"
                              placeholder="PDF Producer"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

            </div>

            {/* Actions */}
            <div className="">
              {status === MergeStatus.SUCCESS ? (
                <div className="flex flex-col sm:flex-row gap-4">
                  {files.length === 1 && settingsChanged && processedPdfBytes ? (
                    <button
                      onClick={reapplyWatermark}
                      disabled={!text}
                      className="flex-1 flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-200 dark:disabled:bg-slate-700 disabled:cursor-not-allowed text-white px-8 py-4 rounded-xl font-bold shadow-lg shadow-indigo-600/20 transition-all hover:scale-[1.02] active:scale-95"
                    >
                      <Stamp size={20} />
                      {t("Reapply with New Settings")}
                    </button>
                  ) : (
                    <a
                      href={downloadUrl!}
                      download={downloadName}
                      className="flex-1 flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-8 py-4 rounded-xl font-bold shadow-lg shadow-emerald-600/20 transition-all hover:scale-[1.02] active:scale-95"
                    >
                      <Download size={20} />
                      {t("Download Result")}
                    </a>
                  )}
                  <button onClick={reset} className="px-8 py-4 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold transition-all hover:bg-slate-200">
                    <RefreshCw size={20} />
                  </button>
                </div>
              ) : (
                <button
                  onClick={handleProcess}
                  disabled={status === MergeStatus.PROCESSING || !text}
                  className="w-full flex items-center justify-center gap-3 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-200 dark:disabled:bg-slate-700 disabled:cursor-not-allowed text-white px-8 py-5 rounded-2xl font-bold text-lg shadow-xl shadow-indigo-600/20 transition-all hover:scale-[1.01] active:scale-95"
                >
                  {status === MergeStatus.PROCESSING ? (
                    <>
                      <Loader2 size={24} className="animate-spin" />
                      {t("Processing...")}
                    </>
                  ) : (
                    <>
                      <Stamp size={22} />
                      {t("Apply Watermark")}
                    </>
                  )}
                </button>
              )}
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
