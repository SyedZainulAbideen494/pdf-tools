import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { FileUploader } from '../FileUploader';
import { UploadedFile, MergeStatus } from '../../types';
import {
  convertToHtml,
  imagesToPdf,
  pdfToImages,
  convertToPdfA,
  convertFromPdfA,
  pdfToText,
  mirrorPdf,
  flattenPdf,
  convertToGrayscale,
  generatePdfDiff,
  PdfDiffStats,
  scramblePdf,
  ScrambleOptions,
  unscramblePdf,
  imagesToSvg,
  svgToImages,
  setPdfMetadata,
  getDefaultPdfProducer,
  PdfMetadata,
  setPdfExpiration,
  universalImageConvert,
  generateScrambleHash,
  pdfToBase64,
  base64ToPdf
} from '../../services/pdfService';
import {
  Download,
  Loader2,
  AlertCircle,
  FileText,
  Trash2,
  RefreshCw,
  Globe,
  FileCode,
  Image as ImageIcon,
  Images,
  FileStack,
  ArrowRightLeft,
  CheckCircle2,
  Archive,
  AlignLeft,
  ShieldCheck,
  Zap,
  Lock,
  RectangleHorizontal,
  FlipHorizontal,
  Split,
  Layers,
  Palette,
  Diff,
  Shuffle,
  Unlock,
  Code,
  Key,
  Type,
  Shield,
  FileEdit,
  Info,
  HelpCircle,
  X,
  Copy,
  Upload,
  Clock
} from 'lucide-react';
import JSZip from 'jszip';
import { ToolInitialHeader } from '../ToolInitialHeader';
import * as pdfjsLib from 'pdfjs-dist';
import { ProtectedDocumentModal } from '../ProtectedDocumentModal';
import { useBranding } from '../../contexts/BrandingContext';
import {
  CONVERT_TAB_DEFINITIONS,
  getFirstEnabledConvertTab,
  isConvertTabEnabled,
} from '../../config/menuVisibility';

// Set up PDF.js worker - use local worker for PWA support
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

type ConvertTab = 'pdf-to-office' | 'img-to-pdf' | 'pdf-to-img' | 'pdfa-archive' | 'text-extract' | 'mirror-pdf' | 'pdf-diff' | 'flatten-pdf' | 'grayscale-pdf' | 'scramble-pdf' | 'unscramble-pdf' | 'img-to-svg' | 'svg-to-img' | 'image-converter' | 'pdf-to-base64' | 'base64-to-pdf' | 'expire-pdf';

const VALID_CONVERT_TABS: ConvertTab[] = [
  'pdf-to-office', 'img-to-pdf', 'pdf-to-img', 'pdfa-archive', 'text-extract',
  'mirror-pdf', 'pdf-diff', 'flatten-pdf', 'grayscale-pdf', 'scramble-pdf',
  'unscramble-pdf', 'img-to-svg', 'svg-to-img', 'image-converter', 'pdf-to-base64', 'base64-to-pdf', 'expire-pdf'
];

interface ConvertToolProps {
  initialTab?: ConvertTab;
  initialFile?: UploadedFile | null;
}

export const ConvertTool: React.FC<ConvertToolProps> = ({ initialTab, initialFile = null }) => {
  const { t } = useTranslation();
  const { branding } = useBranding();

  const visibleTabs = useMemo(
    () => CONVERT_TAB_DEFINITIONS.filter((tab) => isConvertTabEnabled(branding, tab.id)),
    [branding]
  );

  // Tab state with persistence
  const [activeTab, setActiveTabInternal] = useState<ConvertTab>(() => {
    // 1. If strictly provided via prop, use it
    if (initialTab) return initialTab;

    // 2. Otherwise check session persistence
    const saved = localStorage.getItem('pdf-zaf-convert-tab');
    if (saved && (VALID_CONVERT_TABS as string[]).includes(saved)) {
      return saved as ConvertTab;
    }

    // 3. Default
    return 'image-converter';
  });



  // Load initialFile when provided
  useEffect(() => {
    if (initialFile) {
      handleFilesSelected([initialFile]);
    }
  }, [initialFile]);

  const setActiveTab = (tab: ConvertTab) => {
    if (!isConvertTabEnabled(branding, tab)) {
      return;
    }
    setActiveTabInternal(tab);
  };

  useEffect(() => {
    if (!isConvertTabEnabled(branding, activeTab)) {
      setActiveTabInternal(getFirstEnabledConvertTab(branding));
    }
  }, [branding, activeTab]);
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [showProtectedModal, setShowProtectedModal] = useState(false);
  const [status, setStatus] = useState<MergeStatus>(MergeStatus.IDLE);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [downloadName, setDownloadName] = useState<string>('');
  const [format, setFormat] = useState<string>('doc');
  const [mirror, setMirror] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [diffStats, setDiffStats] = useState<PdfDiffStats | null>(null);
  const [scrambleOptions, setScrambleOptions] = useState<ScrambleOptions>({
    reorderPages: true,
    flattenPages: false,
    grayscalePages: false,
    rotatePages: true,
    mirrorPages: false
  });
  const [keyFile, setKeyFile] = useState<UploadedFile | null>(null);
  const [ignoreHashCheck, setIgnoreHashCheck] = useState<boolean>(false);
  const [pdfHash, setPdfHash] = useState<string | null>(null);
  const [jsonHash, setJsonHash] = useState<string | null>(null);
  const [generateKeyFile, setGenerateKeyFile] = useState<boolean>(true);
  const [svgWidth, setSvgWidth] = useState<string>('');
  const [svgHeight, setSvgHeight] = useState<string>('');
  const [generatePwaSet, setGeneratePwaSet] = useState<boolean>(false);
  const [convWidth, setConvWidth] = useState<string>('');
  const [convHeight, setConvHeight] = useState<string>('');
  const [convUnit, setConvUnit] = useState<'px' | 'in'>('px');
  const [convFormat, setConvFormat] = useState<'png' | 'jpeg' | 'webp' | 'svg' | 'pdf' | 'ico'>('png');
  // Enhanced Image Converter Settings
  const [maintainAspect, setMaintainAspect] = useState(true);
  const [backgroundColor, setBackgroundColor] = useState('#ffffff');
  const [quality, setQuality] = useState(0.9);
  const [targetDpi, setTargetDpi] = useState(96);
  const [activeFilters, setActiveFilters] = useState({
    grayscale: false,
    sepia: false,
    invert: false,
    blur: false
  });
  const [generateIcons, setGenerateIcons] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewSize, setPreviewSize] = useState<number | null>(null);
  const [originalAspectRatio, setOriginalAspectRatio] = useState<number | null>(null);
  const [sourceImageUrl, setSourceImageUrl] = useState<string | null>(null);
  const [sourceDimensions, setSourceDimensions] = useState<{ width: number; height: number } | null>(null);
  const [targetDimensions, setTargetDimensions] = useState<{ width: number; height: number } | null>(null);

  // Metadata sanitization state
  const [sanitizeMetadata, setSanitizeMetadata] = useState<boolean>(false);
  const [updateMetadata, setUpdateMetadata] = useState<boolean>(false);
  const [metaTitle, setMetaTitle] = useState<string>('');
  const [metaAuthor, setMetaAuthor] = useState<string>('');
  const [metaSubject, setMetaSubject] = useState<string>('');
  const [metaKeywords, setMetaKeywords] = useState<string>('');
  const [metaCreator, setMetaCreator] = useState<string>('');
  const [metaProducer, setMetaProducer] = useState<string>('');

  // Progress tracking for scramble operations
  const [processingProgress, setProcessingProgress] = useState<{ current: number; total: number } | null>(null);
  const [useGPU, setUseGPU] = useState<boolean>(true);
  const [cancelRequested, setCancelRequested] = useState<boolean>(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const [startTime, setStartTime] = useState<number | null>(null);
  const [completionTime, setCompletionTime] = useState<number | null>(null);

  // Base64 conversion state
  const [base64Output, setBase64Output] = useState<string>('');
  const [base64Input, setBase64Input] = useState<string>('');
  const base64FileInputRef = useRef<HTMLInputElement | null>(null);
  const [isUploadingBase64, setIsUploadingBase64] = useState<boolean>(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);

  // Expire PDF state
  const [expirationDateTime, setExpirationDateTime] = useState<string>('');
  const [addExpirationNotice, setAddExpirationNotice] = useState<boolean>(true);

  // Persist tab and sync dependent state
  useEffect(() => {
    localStorage.setItem('pdf-zaf-convert-tab', activeTab);

    // Reset specific formats when switching tabs to ensure 
    // the tool starts with its expected default format
    if (activeTab === 'pdf-to-office') setFormat('doc');
    else if (activeTab === 'pdf-to-img') setFormat('jpeg');
    else if (activeTab === 'pdfa-archive') setFormat('pdfa');
    else if (activeTab === 'text-extract') setFormat('txt');
    else if (activeTab === 'svg-to-img') setFormat('png');
    else if (activeTab === 'image-converter') setConvFormat('png');
    else if (activeTab === 'expire-pdf') {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(23, 59, 0, 0);
      setExpirationDateTime(tomorrow.toISOString().slice(0, 16));
    }
  }, [activeTab]);

  // Sync tab if prop changes
  useEffect(() => {
    if (initialTab) {
      setActiveTabInternal(initialTab);
    }
  }, [initialTab]);

  const handleFilesSelected = async (selectedFiles: UploadedFile[]) => {
    if (selectedFiles.length > 0) {
      // ENCRYPTION CHECK for PDF inputs
      for (const uploadedFile of selectedFiles) {
        if (uploadedFile.name.toLowerCase().endsWith('.pdf')) {
          try {
            const buffer = await uploadedFile.file.arrayBuffer();
            const loadingTask = pdfjsLib.getDocument({ data: buffer });
            const pdf = await loadingTask.promise;
            const meta = await pdf.getMetadata();
            const info = meta.info as any;
            const encryptionFilter = (pdf as any)._pdfInfo?.encryptFilterName;

            const isEncrypted = info?.IsEncrypted === 'True' ||
              info?.IsEncrypted === 'true' ||
              info?.IsEncrypted === true ||
              (pdf as any).isEncrypted ||
              (pdf as any)._pdfInfo?.isEncrypted ||
              !!encryptionFilter;

            if (isEncrypted) {
              setShowProtectedModal(true);
              return;
            }
          } catch (e: any) {
            if (e.name === 'PasswordException' || e.message?.includes('password')) {
              setShowProtectedModal(true);
              return;
            }
          }
        }
      }

      if (activeTab === 'img-to-pdf' || activeTab === 'scramble-pdf' || activeTab === 'flatten-pdf' || activeTab === 'grayscale-pdf' || activeTab === 'img-to-svg' || activeTab === 'svg-to-img' || activeTab === 'image-converter') {
        // Batch mode: allow multiple files
        setFiles(prev => [...prev, ...selectedFiles]);
      } else if (activeTab === 'pdf-diff') {
        // For diff we need exactly two or we add to the list but cap at 2
        setFiles(prev => {
          const newFiles = [...prev, ...selectedFiles];
          return newFiles.slice(0, 2);
        });
      } else if (activeTab === 'unscramble-pdf') {
        // For unscramble, we need exactly one PDF and exactly one JSON key file
        const pdfFiles = selectedFiles.filter(f => f.name.toLowerCase().endsWith('.pdf'));
        const jsonFiles = selectedFiles.filter(f => f.name.toLowerCase().endsWith('.json'));

        if (pdfFiles.length > 0) {
          const pdfFile = pdfFiles[0];
          setFiles([pdfFile]);

          // Calculate hash for display
          try {
            const buffer = await pdfFile.file.arrayBuffer();
            const hash = await generateScrambleHash(new Uint8Array(buffer));
            setPdfHash(hash);
          } catch (err) {
            console.error("Failed to calculate PDF hash", err);
          }
        }
        if (jsonFiles.length > 0) {
          const jsonFile = jsonFiles[0];
          setKeyFile(jsonFile);

          // Extract hash from key file for matching
          try {
            const text = await jsonFile.file.text();
            const meta = JSON.parse(text);
            if (meta.verificationHash) {
              setJsonHash(meta.verificationHash);
            }
          } catch (err) {
            console.error("Failed to parse key file for hash", err);
          }
        }
      } else if (activeTab === 'expire-pdf') {
        setFiles([selectedFiles[0]]);
      } else {
        setFiles([selectedFiles[0]]);
      }
      setStatus(MergeStatus.IDLE);
      setDownloadUrl(null);
      setError(null);
    }
  };

  const removeFile = (id: string) => {
    setFiles(prev => prev.filter(f => f.id !== id));
    if (files.length <= 1) {
      setDownloadUrl(null);
      setStatus(MergeStatus.IDLE);
    }

    // Capture aspect ratio of first image for converter
    if (activeTab === 'image-converter' && files.length > 0) {
      const img = new Image();
      img.onload = () => {
        setOriginalAspectRatio(img.width / img.height);
        // If width/height inputs are empty, initialize them? No, keep empty for "Original".
        // But if one is set, we might want to set the other.
      };
      img.src = URL.createObjectURL(files[0].file);
    }
  };

  // Live Preview Effect
  useEffect(() => {
    if (activeTab !== 'image-converter' || files.length === 0) {
      setPreviewUrl(null);
      setPreviewSize(null);
      setSourceImageUrl(null);
      setSourceDimensions(null);
      setTargetDimensions(null);
      return;
    }

    let sourceUrl: string | null = null;
    let isCancelled = false;

    // Handle source preview - check if it's a PDF or regular image
    const loadSourcePreview = async () => {
      const file = files[0].file;
      const isPdf = file.name.toLowerCase().endsWith('.pdf');

      if (isPdf) {
        // For PDF files, render first page to canvas
        try {
          const arrayBuffer = await file.arrayBuffer();
          const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
          const pdf = await loadingTask.promise;
          const page = await pdf.getPage(1);

          const viewport = page.getViewport({ scale: 2 }); // 2x for better quality
          const canvas = document.createElement('canvas');
          const context = canvas.getContext('2d');

          if (!context) return;

          canvas.width = viewport.width;
          canvas.height = viewport.height;

          await page.render({
            canvasContext: context,
            viewport: viewport
          }).promise;

          if (isCancelled) return;

          // Convert canvas to blob URL
          canvas.toBlob((blob) => {
            if (blob && !isCancelled) {
              sourceUrl = URL.createObjectURL(blob);
              setSourceImageUrl(sourceUrl);
              setSourceDimensions({ width: viewport.width / 2, height: viewport.height / 2 }); // Actual dimensions
              setOriginalAspectRatio(viewport.width / viewport.height);
            }
          }, 'image/png');
        } catch (err) {
          console.error("Failed to render PDF preview", err);
        }
      } else {
        // For regular images, use direct URL
        sourceUrl = URL.createObjectURL(file);
        setSourceImageUrl(sourceUrl);

        const sourceImg = new Image();
        sourceImg.onload = () => {
          if (!isCancelled) {
            setSourceDimensions({ width: sourceImg.width, height: sourceImg.height });
            setOriginalAspectRatio(sourceImg.width / sourceImg.height);
          }
        };
        sourceImg.src = sourceUrl;
      }
    };

    loadSourcePreview();

    const timer = setTimeout(async () => {
      try {
        const results = await universalImageConvert({
          files: [files[0].file],
          targetFormat: convFormat,
          width: convWidth ? parseFloat(convWidth) : undefined,
          height: convHeight ? parseFloat(convHeight) : undefined,
          unit: convUnit,
          maintainAspectRatio: maintainAspect,
          backgroundColor,
          quality,
          dpi: targetDpi,
          filters: activeFilters,
          generateIcons
        });
        if (results.length > 0 && !isCancelled) {
          const url = URL.createObjectURL(results[0].blob);
          setPreviewSize(results[0].blob.size);

          // Handle PDF output format differently
          if (convFormat === 'pdf') {
            try {
              const arrayBuffer = await results[0].blob.arrayBuffer();
              const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
              const pdf = await loadingTask.promise;
              const page = await pdf.getPage(1);

              const viewport = page.getViewport({ scale: 2 });
              const canvas = document.createElement('canvas');
              const context = canvas.getContext('2d');

              if (!context) return;

              canvas.width = viewport.width;
              canvas.height = viewport.height;

              await page.render({
                canvasContext: context,
                viewport: viewport
              }).promise;

              if (isCancelled) return;

              canvas.toBlob((blob) => {
                if (blob && !isCancelled) {
                  const previewBlobUrl = URL.createObjectURL(blob);
                  setPreviewUrl(previewBlobUrl);
                  setTargetDimensions({ width: viewport.width / 2, height: viewport.height / 2 });
                }
              }, 'image/png');
            } catch (err) {
              console.error("Failed to render PDF output preview", err);
            }
          } else {
            // For image formats, load as Image
            setPreviewUrl(url);
            const targetImg = new Image();
            targetImg.onload = () => {
              if (!isCancelled) {
                setTargetDimensions({ width: targetImg.width, height: targetImg.height });
              }
            };
            targetImg.src = url;
          }
        }
      } catch (err) {
        console.error("Preview generation failed", err);
      }
    }, 500); // Debounce

    return () => {
      isCancelled = true;
      clearTimeout(timer);
      if (sourceUrl) {
        URL.revokeObjectURL(sourceUrl);
      }
    };
  }, [activeTab, files, convFormat, convWidth, convHeight, convUnit, maintainAspect, backgroundColor, quality, targetDpi, activeFilters, generateIcons]);

  // Force re-render every second during processing to update elapsed time
  useEffect(() => {
    if (startTime && status === MergeStatus.PROCESSING) {
      const interval = setInterval(() => {
        // Force re-render by updating a dummy state
        setStartTime(prev => prev);
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [startTime, status]);

  // Helper function to apply metadata changes to PDF bytes
  const applyMetadataChanges = async (pdfBytes: Uint8Array): Promise<Uint8Array> => {
    if (!sanitizeMetadata && !updateMetadata) {
      return pdfBytes;
    }

    const pdfFile = new File([pdfBytes as any], 'temp.pdf', { type: 'application/pdf' });

    let metadata: PdfMetadata = {};

    if (sanitizeMetadata) {
      // Clear all metadata fields
      metadata = {
        title: '',
        author: '',
        subject: '',
        keywords: [],
        creator: '',
        producer: ''
      };
    }

    if (updateMetadata) {
      // Apply user-provided metadata (overrides sanitization if both are enabled)
      if (metaTitle) metadata.title = metaTitle;
      if (metaAuthor) metadata.author = metaAuthor;
      if (metaSubject) metadata.subject = metaSubject;
      if (metaKeywords) metadata.keywords = metaKeywords.split(',').map(k => k.trim()).filter(k => k.length > 0);
      if (metaCreator) metadata.creator = metaCreator;
      if (metaProducer) metadata.producer = metaProducer;
    }

    return await setPdfMetadata(pdfFile, metadata);
  };

  const withPDFZafPdfToolsProducer = async (pdfBytes: Uint8Array): Promise<Uint8Array> => {
    const pdfFile = new File([pdfBytes as any], 'temp.pdf', { type: 'application/pdf' });
    return await setPdfMetadata(pdfFile, { producer: getDefaultPdfProducer(), creator: getDefaultPdfProducer() });
  };

  const handleConvert = async () => {
    // Allow base64-to-pdf to proceed without files
    if (activeTab !== 'base64-to-pdf' && files.length === 0) return;

    setStatus(MergeStatus.PROCESSING);
    setError(null);
    setStartTime(Date.now());
    setCompletionTime(null);

    try {
      if (activeTab === 'pdf-to-office') {
        const file = files[0];
        const htmlContent = await convertToHtml(file.file);

        let blob: Blob;
        if (format === 'doc') {
          const header = "<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>";
          const docContent = header + "<head><meta charset='utf-8'><title>Export PDF to Word</title></head><body>" + htmlContent + "</body></html>";
          blob = new Blob(['\ufeff', docContent], { type: 'application/msword' });
          setDownloadName(`${file.name.replace('.pdf', '')}.doc`);
        } else {
          blob = new Blob([htmlContent], { type: 'text/html' });
          setDownloadName(`${file.name.replace('.pdf', '')}.html`);
        }
        setDownloadUrl(URL.createObjectURL(blob));
      }
      else if (activeTab === 'img-to-pdf') {
        let pdfBytes = await imagesToPdf(files.map(f => f.file), mirror);
        pdfBytes = await applyMetadataChanges(pdfBytes);
        const blob = new Blob([pdfBytes as any], { type: 'application/pdf' });
        setDownloadName(files.length === 1 ? `${files[0].name.split('.')[0]}.pdf` : 'converted_images.pdf');
        setDownloadUrl(URL.createObjectURL(blob));
      }
      else if (activeTab === 'pdf-to-img') {
        const file = files[0];
        const images = await pdfToImages(file.file, format as 'jpeg' | 'png', 0.9, mirror);

        if (images.length === 1) {
          setDownloadUrl(URL.createObjectURL(images[0].blob));
          setDownloadName(images[0].name);
        } else {
          const zip = new JSZip();
          images.forEach(img => {
            zip.file(img.name, img.blob);
          });
          const zipBlob = await zip.generateAsync({ type: 'blob' });
          setDownloadUrl(URL.createObjectURL(zipBlob));
          setDownloadName(`${file.name.replace('.pdf', '')}_images.zip`);
        }
      }
      else if (activeTab === 'pdfa-archive') {
        const file = files[0];
        let bytes: Uint8Array;
        if (format === 'pdfa') {
          bytes = await convertToPdfA(file.file);
          setDownloadName(`${file.name.replace('.pdf', '')}_archive.pdf`);
          // Do not call withPDFZafPdfToolsProducer for PDF/A — it would overwrite "PDFZaf - PDF Tools Archive Engine" and break PDF/A detection
          bytes = await applyMetadataChanges(bytes);
        } else {
          bytes = await convertFromPdfA(file.file);
          setDownloadName(`${file.name.replace('.pdf', '')}_standard.pdf`);
          bytes = await withPDFZafPdfToolsProducer(bytes);
          bytes = await applyMetadataChanges(bytes);
        }
        setDownloadUrl(URL.createObjectURL(new Blob([bytes as any], { type: 'application/pdf' })));
      }
      else if (activeTab === 'text-extract') {
        const file = files[0];
        const text = await pdfToText(file.file);
        const blob = new Blob([text], { type: 'text/plain' });
        setDownloadName(`${file.name.replace('.pdf', '')}.txt`);
        setDownloadUrl(URL.createObjectURL(blob));
      }
      else if (activeTab === 'mirror-pdf') {
        const file = files[0];
        let bytes = await mirrorPdf(file.file);
        bytes = await applyMetadataChanges(bytes);
        setDownloadName(`${file.name.replace('.pdf', '')}_mirrored.pdf`);
        setDownloadUrl(URL.createObjectURL(new Blob([bytes as any], { type: 'application/pdf' })));
      }
      else if (activeTab === 'flatten-pdf') {
        if (files.length === 1) {
          // Single file mode
          const file = files[0];
          let bytes = await flattenPdf(file.file);
          bytes = await withPDFZafPdfToolsProducer(bytes);
          bytes = await applyMetadataChanges(bytes);
          setDownloadName(`${file.name.replace('.pdf', '')}_flattened.pdf`);
          setDownloadUrl(URL.createObjectURL(new Blob([bytes as any], { type: 'application/pdf' })));
        } else {
          // Batch mode - flatten multiple files and create ZIP
          const zip = new JSZip();
          for (const file of files) {
            let bytes = await flattenPdf(file.file);
            bytes = await withPDFZafPdfToolsProducer(bytes);
            bytes = await applyMetadataChanges(bytes);
            zip.file(`${file.name.replace('.pdf', '')}_flattened.pdf`, bytes);
          }
          const zipBlob = await zip.generateAsync({ type: 'blob' });
          setDownloadName('flattened_pdfs.zip');
          setDownloadUrl(URL.createObjectURL(zipBlob));
        }
      }
      else if (activeTab === 'grayscale-pdf') {
        if (files.length === 1) {
          // Single file mode
          const file = files[0];
          let bytes = await convertToGrayscale(file.file);
          bytes = await withPDFZafPdfToolsProducer(bytes);
          bytes = await applyMetadataChanges(bytes);
          setDownloadName(`${file.name.replace('.pdf', '')}_grayscale.pdf`);
          setDownloadUrl(URL.createObjectURL(new Blob([bytes as any], { type: 'application/pdf' })));
        } else {
          // Batch mode - convert multiple files and create ZIP
          const zip = new JSZip();
          for (const file of files) {
            let bytes = await convertToGrayscale(file.file);
            bytes = await withPDFZafPdfToolsProducer(bytes);
            bytes = await applyMetadataChanges(bytes);
            zip.file(`${file.name.replace('.pdf', '')}_grayscale.pdf`, bytes);
          }
          const zipBlob = await zip.generateAsync({ type: 'blob' });
          setDownloadName('grayscale_pdfs.zip');
          setDownloadUrl(URL.createObjectURL(zipBlob));
        }
      }
      else if (activeTab === 'pdf-diff') {
        if (files.length < 2) throw new Error("Please upload two PDF files to compare.");
        const result = await generatePdfDiff(files[0].file, files[1].file);
        setDiffStats(result.stats);
        setDownloadName(`comparison_${files[0].name.replace('.pdf', '')}_vs_${files[1].name.replace('.pdf', '')}.pdf`);
        setDownloadUrl(URL.createObjectURL(new Blob([result.pdfBytes as any], { type: 'application/pdf' })));
      }
      else if (activeTab === 'scramble-pdf') {
        // Create abort controller for cancellation
        abortControllerRef.current = new AbortController();
        setCancelRequested(false);

        try {
          if (files.length === 1) {
            // Single file mode
            const file = files[0];
            const result = await scramblePdf(
              file.file,
              scrambleOptions,
              (current, total) => {
                setProcessingProgress({ current, total });
              },
              useGPU,
              abortControllerRef.current.signal
            );
            setProcessingProgress(null); // Clear progress when done
            let pdfBytes = await withPDFZafPdfToolsProducer(result.pdfBytes);
            pdfBytes = await applyMetadataChanges(pdfBytes);

            // Recalculate hash because metadata changes modified the file
            const newHash = await generateScrambleHash(pdfBytes);
            result.metadata.verificationHash = newHash;

            const baseName = file.name.replace('.pdf', '');

            if (generateKeyFile) {
              // Create ZIP with PDF and key
              const zip = new JSZip();
              zip.file(`${baseName}_scrambled.pdf`, pdfBytes);
              zip.file(`${baseName}_scramble_key.json`, JSON.stringify(result.metadata, null, 2));

              const zipBlob = await zip.generateAsync({ type: 'blob' });
              setDownloadName(`${baseName}_scrambled.zip`);
              setDownloadUrl(URL.createObjectURL(zipBlob));
            } else {
              // Just download the scrambled PDF without key
              setDownloadName(`${baseName}_scrambled.pdf`);
              setDownloadUrl(URL.createObjectURL(new Blob([pdfBytes as any], { type: 'application/pdf' })));
            }
          } else {
            // Batch mode - scramble multiple files and create ZIP
            const zip = new JSZip();
            for (const file of files) {
              const result = await scramblePdf(
                file.file,
                scrambleOptions,
                (current, total) => {
                  setProcessingProgress({ current, total });
                },
                useGPU,
                abortControllerRef.current.signal
              );
              setProcessingProgress(null); // Clear progress after each file
              let pdfBytes = await withPDFZafPdfToolsProducer(result.pdfBytes);
              pdfBytes = await applyMetadataChanges(pdfBytes);

              // Recalculate hash because metadata changes modified the file
              const newHash = await generateScrambleHash(pdfBytes);
              result.metadata.verificationHash = newHash;

              const baseName = file.name.replace('.pdf', '');
              zip.file(`${baseName}_scrambled.pdf`, pdfBytes);
              if (generateKeyFile) {
                zip.file(`${baseName}_scramble_key.json`, JSON.stringify(result.metadata, null, 2));
              }
            }
            const zipBlob = await zip.generateAsync({ type: 'blob' });
            setDownloadName('scrambled_pdfs.zip');
            setDownloadUrl(URL.createObjectURL(zipBlob));
          }
        } catch (err: any) {
          if (err.message === 'Operation cancelled by user') {
            setError('Operation cancelled');
            setStatus(MergeStatus.IDLE);
            setProcessingProgress(null);
            return;
          }
          throw err;
        } finally {
          abortControllerRef.current = null;
        }
      }
      else if (activeTab === 'unscramble-pdf') {
        if (!keyFile) {
          throw new Error("Please upload both the scrambled PDF and its JSON key file.");
        }

        // Create abort controller for cancellation
        abortControllerRef.current = new AbortController();
        setCancelRequested(false);

        try {
          const file = files[0];
          let bytes = await unscramblePdf(
            file.file,
            keyFile.file,
            (current, total) => {
              setProcessingProgress({ current, total });
            },
            useGPU,
            abortControllerRef.current.signal,
            { ignoreHashCheck }
          );
          setProcessingProgress(null);
          bytes = await withPDFZafPdfToolsProducer(bytes);
          const baseName = file.name.replace('_scrambled.pdf', '').replace('.pdf', '');
          setDownloadName(`${baseName}_unscrambled.pdf`);
          setDownloadUrl(URL.createObjectURL(new Blob([bytes as any], { type: 'application/pdf' })));
        } catch (err: any) {
          if (err.message === 'Operation cancelled by user') {
            setError('Operation cancelled');
            setStatus(MergeStatus.IDLE);
            setProcessingProgress(null);
            return;
          }
          throw err;
        } finally {
          abortControllerRef.current = null;
        }
      }
      else if (activeTab === 'img-to-svg') {
        const results = await imagesToSvg(files.map(f => f.file));
        if (results.length === 1) {
          setDownloadUrl(URL.createObjectURL(results[0].blob));
          setDownloadName(results[0].name);
        } else {
          const zip = new JSZip();
          results.forEach(res => {
            zip.file(res.name, res.blob);
          });
          const zipBlob = await zip.generateAsync({ type: 'blob' });
          setDownloadUrl(URL.createObjectURL(zipBlob));
          setDownloadName('images_to_svg.zip');
        }
      }
      else if (activeTab === 'svg-to-img') {
        if (generatePwaSet) {
          const zip = new JSZip();
          const pwaSizes = [32, 192, 512];
          const fileToConvert = files[0]; // For PWA set we usually just need one base SVG

          for (const size of pwaSizes) {
            const results = await svgToImages(
              [fileToConvert.file],
              'png',
              size,
              size
            );
            if (results.length > 0) {
              zip.file(`${fileToConvert.name.split('.')[0]}_${size}x${size}.png`, results[0].blob);
            }
          }

          const zipBlob = await zip.generateAsync({ type: 'blob' });
          setDownloadUrl(URL.createObjectURL(zipBlob));
          setDownloadName(`${fileToConvert.name.split('.')[0]}_pwa_icons.zip`);
        } else {
          const results = await svgToImages(
            files.map(f => f.file),
            format as 'jpeg' | 'png',
            svgWidth ? parseInt(svgWidth) : undefined,
            svgHeight ? parseInt(svgHeight) : undefined
          );
          if (results.length === 1) {
            setDownloadUrl(URL.createObjectURL(results[0].blob));
            setDownloadName(results[0].name);
          } else {
            const zip = new JSZip();
            results.forEach(res => {
              zip.file(res.name, res.blob);
            });
            const zipBlob = await zip.generateAsync({ type: 'blob' });
            setDownloadUrl(URL.createObjectURL(zipBlob));
            setDownloadName('svg_to_images.zip');
          }
        }
      }
      else if (activeTab === 'image-converter') {
        const results = await universalImageConvert({
          files: files.map(f => f.file),
          targetFormat: convFormat,
          width: convWidth ? parseFloat(convWidth) : undefined,
          height: convHeight ? parseFloat(convHeight) : undefined,
          unit: convUnit,
          maintainAspectRatio: maintainAspect,
          backgroundColor,
          quality,
          dpi: targetDpi,
          filters: activeFilters,
          generateIcons
        });

        if (results.length === 1) {
          setDownloadUrl(URL.createObjectURL(results[0].blob));
          setDownloadName(results[0].name);
        } else {
          const zip = new JSZip();
          results.forEach(res => {
            zip.file(res.name, res.blob);
          });
          const zipBlob = await zip.generateAsync({ type: 'blob' });
          setDownloadUrl(URL.createObjectURL(zipBlob));
          setDownloadName('converted_images.zip');
        }
      }
      else if (activeTab === 'pdf-to-base64') {
        const file = files[0];
        const base64String = await pdfToBase64(file.file);
        setBase64Output(base64String);

        // Create a downloadable text file with the base64 string
        const blob = new Blob([base64String], { type: 'text/plain' });
        setDownloadName(`${file.name.replace('.pdf', '')}_base64.txt`);
        setDownloadUrl(URL.createObjectURL(blob));
      }
      else if (activeTab === 'base64-to-pdf') {
        if (!base64Input.trim()) {
          throw new Error('Please paste a base64 string to convert.');
        }

        console.log('Starting base64 to PDF conversion...');
        console.log('Base64 input length:', base64Input.length);

        let pdfBytes = await base64ToPdf(base64Input.trim());
        console.log('PDF bytes generated:', pdfBytes.length);

        pdfBytes = await withPDFZafPdfToolsProducer(pdfBytes);

        const blob = new Blob([pdfBytes as any], { type: 'application/pdf' });
        console.log('Blob created:', blob.size);

        const url = URL.createObjectURL(blob);
        setDownloadName('converted_from_base64.pdf');
        setDownloadUrl(url);

        // Trigger automatic download
        const a = document.createElement('a');
        a.href = url;
        a.download = 'converted_from_base64.pdf';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);

        console.log('Download triggered successfully');
      }
      else if (activeTab === 'expire-pdf') {
        if (!expirationDateTime.trim()) {
          throw new Error('Please set an expiration date and time.');
        }
        const file = files[0];
        const expirationDate = new Date(expirationDateTime);
        if (Number.isNaN(expirationDate.getTime())) {
          throw new Error('Invalid expiration date/time.');
        }
        const bytes = await setPdfExpiration(file.file, expirationDate, { addVisibleNotice: addExpirationNotice });
        setDownloadName(`${file.name.replace('.pdf', '')}_expires.pdf`);
        setDownloadUrl(URL.createObjectURL(new Blob([bytes as any], { type: 'application/pdf' })));
      }

      setStatus(MergeStatus.SUCCESS);
      if (startTime) {
        setCompletionTime(Date.now() - startTime);
      }
    } catch (err: any) {
      console.error('Conversion error:', err);
      const errorMessage = err?.message || 'Conversion failed. Please try again with different settings.';
      setError(errorMessage);
      setStatus(MergeStatus.ERROR);
      setStartTime(null);
    }
  };

  const reset = () => {
    setFiles([]);
    setStatus(MergeStatus.IDLE);
    setDownloadUrl(null);
    setError(null);
    setSvgHeight('');
    setGeneratePwaSet(false);
    setConvWidth('');
    setConvHeight('');
    setConvUnit('px');
    setPreviewUrl(null);
    setPreviewSize(null);
    setMaintainAspect(true);
    setGenerateIcons(false);
    setActiveFilters({ grayscale: false, sepia: false, invert: false, blur: false });
    setSourceImageUrl(null);
    setSourceDimensions(null);
    setTargetDimensions(null);
    setProcessingProgress(null);
    setCancelRequested(false);
    setStartTime(null);
    setCompletionTime(null);
    setKeyFile(null);
    setIgnoreHashCheck(false);
    setPdfHash(null);
    setJsonHash(null);
    setExpirationDateTime('');
    setAddExpirationNotice(true);
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  };

  const switchTab = (tab: ConvertTab) => {
    if (!isConvertTabEnabled(branding, tab)) {
      return;
    }
    setActiveTab(tab);
    reset();
  };

  if (visibleTabs.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 text-center">
        <p className="text-slate-500 dark:text-slate-400 font-medium">
          {t('No convert tools are currently available.')}
        </p>
      </div>
    );
  }

  return (
    <div className="w-full h-full flex flex-col bg-slate-50/30 dark:bg-transparent transition-colors">
      <div className="bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 px-8 py-6 flex flex-col xl:flex-row items-center justify-between gap-6 shrink-0 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 rounded-2xl flex items-center justify-center shadow-inner">
            <ArrowRightLeft size={28} />
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">{t('Convert Files')}</h1>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Transform documents & images</p>
          </div>
        </div>

        <div className="flex flex-wrap justify-center bg-slate-100 dark:bg-slate-900 p-1 rounded-2xl border border-slate-200 dark:border-slate-800">
          {visibleTabs.map((tab) => {
            const icons: Record<string, React.ComponentType<{ size?: number }>> = {
              'image-converter': Zap,
              'img-to-pdf': ImageIcon,
              'pdf-to-img': Images,
              'img-to-svg': FileCode,
              'svg-to-img': ImageIcon,
              'mirror-pdf': FlipHorizontal,
              'pdf-diff': Diff,
              'flatten-pdf': Layers,
              'grayscale-pdf': Palette,
              'scramble-pdf': Shuffle,
              'unscramble-pdf': Unlock,
              'pdfa-archive': Archive,
              'pdf-to-office': FileText,
              'text-extract': AlignLeft,
              'pdf-to-base64': Code,
              'base64-to-pdf': Code,
              'expire-pdf': Clock,
            };
            const TabIcon = icons[tab.id] ?? FileText;
            return (
            <button
              key={tab.id}
              onClick={() => switchTab(tab.id as ConvertTab)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-black transition-all ${activeTab === tab.id
                ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
            >
              <TabIcon size={18} />
              {t(tab.label)}
            </button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-8">
        <div className="max-w-5xl mx-auto space-y-8 animate-in fade-in duration-500">
          {(files.length === 0 && !(activeTab === 'base64-to-pdf' && downloadUrl)) ? (
            <div className="space-y-10">
              <ToolInitialHeader
                title={activeTab === 'img-to-pdf' ? t('Images to PDF') :
                  activeTab === 'pdf-to-img' ? t('PDF to Images') :
                    activeTab === 'pdfa-archive' ? t('PDF Archiving (PDF/A)') :
                      activeTab === 'text-extract' ? t('Text Extraction') :
                        activeTab === 'mirror-pdf' ? t('Mirror PDF') :
                          activeTab === 'pdf-diff' ? t('Compare PDF Files') :
                            activeTab === 'flatten-pdf' ? t('Flatten PDF') :
                              activeTab === 'grayscale-pdf' ? t('Convert to Grayscale') :
                                activeTab === 'scramble-pdf' ? t('Scramble PDF') :
                                  activeTab === 'unscramble-pdf' ? t('Unscramble PDF') :
                                    activeTab === 'img-to-svg' ? 'Convert Image to SVG' :
                                      activeTab === 'svg-to-img' ? 'Convert SVG to Image' :
                                        activeTab === 'image-converter' ? t('Universal Image Converter') :
                                          activeTab === 'pdf-to-base64' ? t('PDF to Base64') :
                                            activeTab === 'base64-to-pdf' ? t('Base64 to PDF') :
                                              activeTab === 'expire-pdf' ? t('Expire PDF') :
                                                t('PDF to Office')}
                subtitle={activeTab === 'img-to-pdf'
                  ? t('convert_tool.subtitle_img_to_pdf')
                  : activeTab === 'pdf-to-img'
                    ? t('convert_tool.subtitle_pdf_to_img')
                    : activeTab === 'pdfa-archive'
                      ? t('convert_tool.subtitle_pdfa')
                      : activeTab === 'text-extract'
                        ? t('convert_tool.subtitle_text')
                        : activeTab === 'mirror-pdf'
                          ? t('convert_tool.subtitle_mirror')
                          : activeTab === 'pdf-diff'
                            ? t('Compare two documents visually and highlight differences.')
                            : activeTab === 'flatten-pdf'
                              ? t('Convert forms and overlapping layers into a single static image layer.')
                              : activeTab === 'grayscale-pdf'
                                ? t('Remove color from your PDF to save on printing costs.')
                                : activeTab === 'scramble-pdf'
                                  ? t('Randomly shuffle pages and rotate them to make the document unreadable. Supports batch processing.')
                                  : activeTab === 'unscramble-pdf'
                                    ? t('Restore a scrambled PDF using its JSON key file. Reverses page order and rotations.')
                                    : activeTab === 'img-to-svg'
                                      ? 'Convert raster images (JPG, PNG) into Scalable Vector Graphics (SVG).'
                                      : activeTab === 'svg-to-img'
                                        ? 'Render SVG files into raster images (PNG, JPG) for universal compatibility.'
                                        : activeTab === 'image-converter'
                                          ? t('convert_tool.subtitle_image_converter')
                                          : activeTab === 'pdf-to-base64'
                                            ? t('convert_tool.subtitle_pdf_to_base64')
                                            : activeTab === 'base64-to-pdf'
                                              ? t('convert_tool.subtitle_base64_to_pdf')
                                              : activeTab === 'expire-pdf'
                                                ? t('convert_tool.subtitle_expire_pdf')
                                                : t('convert_tool.subtitle_office')}
                icon={activeTab === 'img-to-pdf' ? ImageIcon :
                  activeTab === 'pdf-to-img' ? Images :
                    activeTab === 'pdfa-archive' ? Archive :
                      activeTab === 'text-extract' ? AlignLeft :
                        activeTab === 'mirror-pdf' ? FlipHorizontal :
                          activeTab === 'pdf-diff' ? Diff :
                            activeTab === 'flatten-pdf' ? Layers :
                              activeTab === 'grayscale-pdf' ? Palette :
                                activeTab === 'scramble-pdf' ? Shuffle :
                                  activeTab === 'unscramble-pdf' ? Unlock :
                                    activeTab === 'img-to-svg' ? FileCode :
                                      activeTab === 'svg-to-img' ? ImageIcon :
                                        activeTab === 'image-converter' ? Zap :
                                          activeTab === 'pdf-to-base64' ? Code :
                                            activeTab === 'base64-to-pdf' ? Code :
                                              activeTab === 'expire-pdf' ? Clock :
                                                FileText}
                shareTitle={activeTab === 'image-converter'
                  ? `${t("Universal Image Converter")} | PDFZaf - PDF Tools`
                  : activeTab === 'flatten-pdf'
                    ? `${t("Flatten PDF Title")} | PDFZaf - PDF Tools`
                    : `${t("Convert to/from PDF Title")} | PDFZaf - PDF Tools`}
              />

              <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] shadow-2xl shadow-indigo-100 dark:shadow-none border border-slate-100 dark:border-slate-700 p-12">
                {activeTab === 'base64-to-pdf' ? (
                  <div className="space-y-6">
                    {/* File Upload Option */}
                    <div className="space-y-3">
                      <label className="block text-sm font-bold text-slate-700 dark:text-slate-300">
                        Option 1: Upload Base64 Text File
                      </label>
                      <div className="relative">
                        <input
                          ref={base64FileInputRef}
                          type="file"
                          accept=".txt"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              try {
                                setIsUploadingBase64(true);
                                setUploadProgress(0);

                                // Simulate progress for file reading
                                const progressInterval = setInterval(() => {
                                  setUploadProgress(prev => Math.min(prev + 10, 90));
                                }, 100);

                                const text = await file.text();

                                clearInterval(progressInterval);
                                setUploadProgress(100);

                                setBase64Input(text.trim());

                                setTimeout(() => {
                                  setIsUploadingBase64(false);
                                  setUploadProgress(0);
                                }, 500);
                              } catch (err) {
                                console.error('Failed to read file:', err);
                                setError('Failed to read the text file. Please try again.');
                                setIsUploadingBase64(false);
                                setUploadProgress(0);
                              }
                            }
                          }}
                          className="hidden"
                          id="base64-file-input"
                        />
                        <label
                          htmlFor="base64-file-input"
                          className="flex items-center justify-center gap-3 w-full px-6 py-4 border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-xl hover:border-indigo-500 dark:hover:border-indigo-500 transition-colors cursor-pointer bg-slate-50 dark:bg-slate-900/50"
                        >
                          <Upload size={20} className="text-slate-500 dark:text-slate-400" />
                          <span className="font-bold text-slate-700 dark:text-slate-300">
                            {isUploadingBase64 ? 'Uploading...' : 'Click to upload .txt file'}
                          </span>
                        </label>

                        {/* Upload Progress */}
                        {isUploadingBase64 && (
                          <div className="mt-3 space-y-2">
                            <div className="flex items-center justify-between text-xs font-bold text-indigo-600 dark:text-indigo-400">
                              <span>Reading file...</span>
                              <span>{uploadProgress}%</span>
                            </div>
                            <div className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-300 ease-out"
                                style={{ width: `${uploadProgress}%` }}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Divider */}
                    <div className="relative">
                      <div className="absolute inset-0 flex items-center">
                        <div className="w-full border-t border-slate-200 dark:border-slate-700"></div>
                      </div>
                      <div className="relative flex justify-center text-xs">
                        <span className="px-4 bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
                          OR
                        </span>
                      </div>
                    </div>

                    {/* Paste Option */}
                    <div className="space-y-3">
                      <label className="block text-sm font-bold text-slate-700 dark:text-slate-300">
                        Option 2: Paste Base64 String
                      </label>
                      <textarea
                        value={base64Input}
                        onChange={(e) => setBase64Input(e.target.value)}
                        placeholder="Paste your base64 encoded PDF string here..."
                        className="w-full h-48 px-4 py-3 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-white font-mono text-xs resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                      />
                      {base64Input && (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Length: {base64Input.length.toLocaleString()} characters
                        </p>
                      )}
                    </div>

                    {/* Convert and Clear Buttons */}
                    <div className="flex gap-3">
                      <button
                        onClick={handleConvert}
                        disabled={!base64Input.trim() || status === MergeStatus.PROCESSING}
                        className="flex-1 px-6 py-4 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white font-black rounded-xl transition-all shadow-lg hover:shadow-xl disabled:cursor-not-allowed"
                      >
                        {status === MergeStatus.PROCESSING ? (
                          <span className="flex items-center justify-center gap-2">
                            <Loader2 size={20} className="animate-spin" />
                            Converting...
                          </span>
                        ) : (
                          'Convert to PDF'
                        )}
                      </button>

                      {base64Input && (
                        <button
                          onClick={() => {
                            setBase64Input('');
                            if (base64FileInputRef.current) {
                              base64FileInputRef.current.value = '';
                            }
                          }}
                          className="px-6 py-4 bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 font-black rounded-xl transition-all"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <FileUploader
                    onFilesSelected={handleFilesSelected}
                    title={activeTab === 'img-to-pdf' ? t('convert_tool.drop_images') : activeTab === 'unscramble-pdf' ? 'Drop scrambled PDF and key file' : activeTab === 'img-to-svg' ? 'Drop images to convert to SVG' : activeTab === 'svg-to-img' ? 'Drop SVG files' : activeTab === 'image-converter' ? 'Drop images or PDF pages' : activeTab === 'pdf-to-base64' ? 'Drop PDF file' : activeTab === 'expire-pdf' ? t('convert_tool.drop_pdf') : t('convert_tool.drop_pdf')}
                    subtitle={activeTab === 'img-to-pdf' ? t('convert_tool.supports_images') : activeTab === 'unscramble-pdf' ? 'Upload both .pdf and .json files' : activeTab === 'img-to-svg' ? 'Supports JPG, PNG' : activeTab === 'svg-to-img' ? 'Supports .svg files' : activeTab === 'image-converter' ? 'Supports all image formats & PDF' : activeTab === 'pdf-to-base64' ? 'Supports PDF files' : activeTab === 'expire-pdf' ? t('convert_tool.supports_pdf') : t('convert_tool.supports_pdf')}
                    allowMultiple={activeTab === 'img-to-pdf' || activeTab === 'pdf-diff' || activeTab === 'scramble-pdf' || activeTab === 'flatten-pdf' || activeTab === 'grayscale-pdf' || activeTab === 'unscramble-pdf' || activeTab === 'img-to-svg' || activeTab === 'svg-to-img' || activeTab === 'image-converter'}
                    accept={activeTab === 'img-to-pdf' || activeTab === 'img-to-svg' || activeTab === 'image-converter' ? "image/*,application/pdf" : activeTab === 'unscramble-pdf' ? "application/pdf,.json" : activeTab === 'svg-to-img' ? "image/svg+xml" : "application/pdf"}
                  />
                )}
              </div>

              {/* Dynamic Informational Section */}
              {(() => {
                const infoMap: Record<string, string> = {
                  'flatten-pdf': 'convert_tool.flatten_info',
                  'mirror-pdf': 'convert_tool.mirror_info',
                  'grayscale-pdf': 'convert_tool.grayscale_info',
                  'scramble-pdf': 'convert_tool.scramble_info',
                  'unscramble-pdf': 'convert_tool.unscramble_info',
                  'pdfa-archive': 'convert_tool.pdfa_info',
                  'pdf-diff': 'convert_tool.diff_info',
                  'img-to-pdf': 'convert_tool.img_to_pdf_info',
                  'pdf-to-img': 'convert_tool.pdf_to_img_info',
                  'img-to-svg': 'convert_tool.img_to_svg_info',
                  'svg-to-img': 'convert_tool.svg_to_img_info',
                  'pdf-to-office': 'convert_tool.to_word_info',
                  'text-extract': 'convert_tool.extract_text_info',
                  'image-converter': 'image_converter_info',
                  'pdf-to-base64': 'convert_tool.pdf_to_base64_info',
                  'base64-to-pdf': 'convert_tool.base64_to_pdf_info',
                  'expire-pdf': 'convert_tool.expire_pdf_info'
                };
                const rootKey = infoMap[activeTab] || 'convert_info';

                return (
                  <div className="mt-12 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
                    <div className="relative p-8 rounded-[2.5rem] bg-gradient-to-br from-indigo-50/50 to-sky-50/50 dark:from-indigo-900/10 dark:to-sky-900/10 border border-indigo-100 dark:border-indigo-800 overflow-hidden shadow-sm">
                      <div className="absolute -right-8 -bottom-8 opacity-[0.03] dark:opacity-[0.05] pointer-events-none">
                        <Zap size={200} />
                      </div>

                      <div className="relative z-10 space-y-8">
                        <div className="flex items-center gap-4">
                          <div className="w-14 h-14 bg-white dark:bg-slate-800 rounded-2xl flex items-center justify-center shadow-sm border border-slate-100 dark:border-slate-800">
                            <Zap size={28} className="text-indigo-600 dark:text-indigo-400" />
                          </div>
                          <div>
                            <h2 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">{t(`${rootKey}.title`)}</h2>
                            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest leading-none mt-1">{t(`${rootKey}.subtitle`)}</p>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                          <div className="space-y-5">
                            <div className="flex items-center gap-2">
                              <div className="w-10 h-10 bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 rounded-xl flex items-center justify-center shrink-0 shadow-sm">
                                <RefreshCw size={20} />
                              </div>
                              <h3 className="font-black text-xl text-slate-800 dark:text-white">{t(`${rootKey}.what_title`)}</h3>
                            </div>
                            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed font-bold">
                              {t(`${rootKey}.what_desc`)}
                            </p>
                            <ul className="space-y-3">
                              {[1, 2, 3, 4].map((i) => (
                                <li key={i} className="flex items-start gap-3 group">
                                  <div className="mt-1.5 w-2 h-2 rounded-full bg-indigo-500 group-hover:scale-125 transition-transform shrink-0 shadow-sm shadow-indigo-500/20" />
                                  <span className="text-sm text-slate-600 dark:text-slate-400 font-bold group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                                    {t(`${rootKey}.what_item${i}`)}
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
                              <h3 className="font-black text-xl text-slate-800 dark:text-white">{t(`${rootKey}.why_title`)}</h3>
                            </div>
                            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed font-bold">
                              {t(`${rootKey}.why_desc`)}
                            </p>
                            <ul className="space-y-3">
                              {[1, 2, 3, 4].map((i) => (
                                <li key={i} className="flex items-start gap-3 group">
                                  <div className="mt-1.5 w-2 h-2 rounded-full bg-emerald-500 group-hover:scale-125 transition-transform shrink-0 shadow-sm shadow-emerald-500/20" />
                                  <span className="text-sm text-slate-600 dark:text-slate-400 font-bold group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                                    {t(`${rootKey}.why_item${i}`)}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>

                        {/* Tech Deep Dive Section - Check if tech keys exist for this tool, otherwise fallback or hide */}
                        {/* Note: Not all convert tools might have tech keys in the JSON yet, but based on the previous turn, the 'convert_info' (generic) does. 
                            The specific ones I added like 'convert_tool.flatten_info' do NOT have tech keys in the JSON I saw above. 
                            However, the 'viewer_info', 'annotate_info', etc. do. 
                            I will check if 'tech_title' exists by using a simple check or just render it and if it's missing it returns key. 
                            Better: Only render if it's the generic one OR if I add tech keys. 
                            The user asked to Restore keys. I added them. The keys for convert sub-tools I saw in the JSON snippet (lines 1667+) DO NOT have tech_title/desc. 
                            So I should probably hide the tech section for those sub-tools to avoid empty/key-only text.
                            Or I can use the generic 'convert_info' tech section as a fallback? 
                            The instructions say "comprehensive descriptive content... including 'Technology Behind the Magic'".
                            If the keys are missing for sub-tools, I should perhaps use the generic one or omit it. 
                            I'll use the generic 'convert_info' tech section for all of them as a baseline since the underlying engine is likely shared or at least it fills the space nicely. 
                            Actually, looking at the JSON, 'convert_info' (lines 1505) has tech keys. 
                            'encrypt_info', 'hash_info', etc usually do. 
                            'convert_tool.flatten_info' does NOT.
                            So I will use 'convert_info' for the tech section if the specific one doesn't have it.
                         */}
                        <div className="pt-8 border-t border-slate-100 dark:border-slate-800">
                          <div className="flex items-center gap-3 mb-6">
                            <div className="w-10 h-10 bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 rounded-xl flex items-center justify-center shrink-0 shadow-sm">
                              <Zap size={20} />
                            </div>
                            <div>
                              <h3 className="font-black text-xl text-slate-800 dark:text-white">{t('convert_info.tech_title')}</h3>
                              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">{t('convert_info.tech_subtitle')}</p>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {[1, 2, 3, 4].map((i) => (
                              <div key={i} className="p-4 rounded-2xl bg-white/50 dark:bg-slate-800/50 border border-indigo-50 dark:border-indigo-900/20 hover:border-indigo-200 transition-colors">
                                <h4 className="font-black text-sm text-indigo-600 dark:text-indigo-400 mb-1">{t(`convert_info.tech_item${i}`)}</h4>
                                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{t(`convert_info.tech_item${i}_desc`)}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex items-center justify-between bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 rounded-2xl flex items-center justify-center shadow-inner">
                    <FileStack size={24} />
                  </div>
                  <div>
                    <h3 className="text-xl font-black text-slate-800 dark:text-white">
                      {status === MergeStatus.SUCCESS
                        ? t('Ready to Download')
                        : activeTab === 'unscramble-pdf'
                          ? 'Unscramble Settings'
                          : t('convert_tool.settings')}
                    </h3>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">
                      {activeTab === 'unscramble-pdf'
                        ? `${files.length > 0 ? '1 PDF' : 'No PDF'} & ${keyFile ? '1 Key' : 'No Key'} selected`
                        : activeTab === 'expire-pdf'
                          ? (files.length > 0 ? '1 PDF selected' : '1 file')
                          : `${files.length} ${files.length === 1 ? 'file' : 'files'} selected`}
                    </p>
                  </div>
                </div>
                <button onClick={reset} className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 transition-colors font-bold text-sm">
                  {t('Change File')}
                </button>
              </div>

              <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] shadow-xl border border-slate-100 dark:border-slate-700 overflow-hidden">
                <div className="p-8 space-y-8">
                  <div className="space-y-3">
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('convert_tool.input_files')}</label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {activeTab === 'unscramble-pdf' ? (
                        <>
                          {/* Scrambled PDF slot */}
                          <div className={`flex items-center justify-between p-4 rounded-2xl border transition-all ${files.length > 0 ? 'bg-indigo-50/30 dark:bg-indigo-900/10 border-indigo-100 dark:border-indigo-800' : 'bg-slate-50 dark:bg-slate-900/20 border-slate-100 dark:border-slate-800 border-dashed opacity-70'}`}>
                            <div className="flex items-center gap-3 min-w-0">
                              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-sm border ${files.length > 0 ? 'bg-white dark:bg-slate-800 text-indigo-500 border-indigo-100 dark:border-indigo-800' : 'bg-slate-100 dark:bg-slate-800 text-slate-400 border-slate-200 dark:border-slate-700'}`}>
                                <FileText size={20} />
                              </div>
                              <div className="min-w-0">
                                <div className={`font-bold text-sm truncate ${files.length > 0 ? 'text-slate-800 dark:text-white' : 'text-slate-400'}`}>
                                  {files.length > 0 ? files[0].name : 'Scrambled PDF Missing'}
                                </div>
                                <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                  {files.length > 0 ? files[0].size : 'Action: Upload .pdf'}
                                </div>
                              </div>
                            </div>
                            {files.length > 0 && (
                              <button onClick={() => { setFiles([]); setPdfHash(null); }} className="p-2 text-slate-400 hover:text-rose-500 transition-colors">
                                <Trash2 size={18} />
                              </button>
                            )}
                          </div>

                          {/* Key File slot */}
                          <div className={`flex items-center justify-between p-4 rounded-2xl border transition-all ${keyFile ? 'bg-emerald-50/30 dark:bg-emerald-900/10 border-emerald-100 dark:border-emerald-800' : 'bg-slate-50 dark:bg-slate-900/20 border-slate-100 dark:border-slate-800 border-dashed opacity-70'}`}>
                            <div className="flex items-center gap-3 min-w-0">
                              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-sm border ${keyFile ? 'bg-white dark:bg-slate-800 text-emerald-500 border-emerald-100 dark:border-emerald-800' : 'bg-slate-100 dark:bg-slate-800 text-slate-400 border-slate-200 dark:border-slate-700'}`}>
                                <Code size={20} />
                              </div>
                              <div className="min-w-0">
                                <div className={`font-bold text-sm truncate ${keyFile ? 'text-slate-800 dark:text-white' : 'text-slate-400'}`}>
                                  {keyFile ? keyFile.name : 'JSON Key Missing'}
                                </div>
                                <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                  {keyFile ? keyFile.size : 'Action: Upload .json'}
                                </div>
                              </div>
                            </div>
                            {keyFile && (
                              <button onClick={() => { setKeyFile(null); setJsonHash(null); }} className="p-2 text-slate-400 hover:text-rose-500 transition-colors">
                                <Trash2 size={18} />
                              </button>
                            )}
                          </div>
                        </>
                      ) : (
                        files.map((file) => (
                          <div key={file.id} className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-800 group">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-10 h-10 bg-white dark:bg-slate-800 rounded-xl flex items-center justify-center text-indigo-500 shadow-sm border border-slate-100 dark:border-slate-700 shrink-0">
                                {activeTab === 'img-to-pdf' || activeTab === 'svg-to-img' ? <ImageIcon size={20} /> : activeTab === 'img-to-svg' ? <FileCode size={20} /> : <FileText size={20} />}
                              </div>
                              <div className="min-w-0">
                                <div className="font-bold text-sm text-slate-800 dark:text-white truncate">{file.name}</div>
                                <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{file.size}</div>
                              </div>
                            </div>
                            {files.length > 1 && (
                              <button onClick={() => removeFile(file.id)} className="p-2 text-slate-400 hover:text-rose-500 opacity-0 group-hover:opacity-100 transition-all">
                                <Trash2 size={18} />
                              </button>
                            )}
                          </div>
                        ))
                      )}
                      {(activeTab === 'img-to-pdf' || activeTab === 'image-converter' || (activeTab === 'unscramble-pdf' && (files.length === 0 || !keyFile))) && (
                        <div className="relative cursor-pointer group">
                          <FileUploader
                            onFilesSelected={handleFilesSelected}
                            title=""
                            subtitle=""
                            allowMultiple={activeTab !== 'unscramble-pdf'}
                            mini={true}
                            accept={activeTab === 'unscramble-pdf' ? (files.length === 0 ? '.pdf' : '.json') : "image/*,application/pdf"}
                          />
                        </div>
                      )}
                    </div>
                  </div>


                  {/* Target Format - Moved before Settings for image-converter */}
                  {status !== MergeStatus.SUCCESS && activeTab === 'image-converter' && (
                    <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('convert_tool.target_format')}</label>
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 overflow-visible">
                        {(() => {
                          const formatInfo: Record<string, { description: string; properties: string[]; bestFor: string }> = {
                            png: {
                              description: 'Portable Network Graphics - Lossless compression with transparency support.',
                              properties: ['Lossless quality', 'Transparency (alpha channel)', 'Large file sizes', 'No compression artifacts'],
                              bestFor: 'Screenshots, logos, graphics with transparency, web images requiring crisp quality'
                            },
                            jpeg: {
                              description: 'Joint Photographic Experts Group - Lossy compression optimized for photographs.',
                              properties: ['Lossy compression', 'Small file sizes', 'No transparency', 'Best for photos'],
                              bestFor: 'Photographs, web images, social media, email attachments, camera exports'
                            },
                            webp: {
                              description: 'Modern web format with superior compression and quality balance.',
                              properties: ['Lossy & lossless modes', 'Transparency support', '30% smaller than JPEG', 'Animation support'],
                              bestFor: 'Modern websites, web apps, mobile apps, next-gen image optimization'
                            },
                            svg: {
                              description: 'Scalable Vector Graphics - Mathematical shapes that scale infinitely.',
                              properties: ['Infinitely scalable', 'Tiny file sizes', 'Editable as code', 'Perfect at any size'],
                              bestFor: 'Logos, icons, illustrations, diagrams, charts, responsive web design'
                            },
                            pdf: {
                              description: 'Portable Document Format - Universal document standard with embedded images.',
                              properties: ['Universal compatibility', 'Preserves layout', 'Printable', 'Multi-page support'],
                              bestFor: 'Documents, presentations, forms, printable files, archiving, sharing'
                            },
                            ico: {
                              description: 'Icon format for Windows favicons and application icons.',
                              properties: ['Multiple sizes in one', 'Windows native', 'Browser favicons', 'Small dimensions'],
                              bestFor: 'Website favicons, Windows app icons, browser bookmarks, desktop shortcuts'
                            }
                          };

                          return [
                            { id: 'png', label: 'PNG', icon: ImageIcon, color: 'sky' },
                            { id: 'jpeg', label: 'JPEG', icon: ImageIcon, color: 'amber' },
                            { id: 'webp', label: 'WebP', icon: Zap, color: 'indigo' },
                            { id: 'svg', label: 'SVG', icon: FileCode, color: 'purple' },
                            { id: 'pdf', label: 'PDF', icon: FileText, color: 'rose' },
                            { id: 'ico', label: 'ICO', icon: Images, color: 'emerald' },
                          ].map((fmt, index) => {
                            const info = formatInfo[fmt.id];
                            // Use left-aligned tooltips for all formats to prevent overflow
                            const tooltipPositionClass = 'left-0';


                            return (
                              <div key={fmt.id} className="group/format relative">
                                <button
                                  onClick={() => setConvFormat(fmt.id as any)}
                                  className={`w-full p-4 rounded-2xl border-2 transition-all flex flex-col items-center gap-2 ${convFormat === fmt.id
                                    ? `border-${fmt.color}-500 bg-${fmt.color}-50/50 dark:bg-${fmt.color}-900/10 text-${fmt.color}-700`
                                    : `border-slate-100 dark:border-slate-800 hover:border-${fmt.color}-200 text-slate-600 dark:text-slate-400 hover:bg-${fmt.color}-50/30`}`}
                                >
                                  <fmt.icon size={24} className={`transition-transform group-hover/format:scale-110 ${convFormat === fmt.id ? `text-${fmt.color}-500` : 'text-slate-300'}`} />
                                  <div className="font-black text-sm">{fmt.label}</div>
                                  <Info size={10} className="opacity-50" />
                                </button>

                                {/* Format Tooltip */}
                                <div className={`absolute ${tooltipPositionClass} top-full mt-2 min-w-64 max-w-xs p-4 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-xl shadow-2xl opacity-0 invisible group-hover/format:opacity-100 group-hover/format:visible transition-all duration-200 z-[9999] pointer-events-none`}>
                                  <div className={`font-black text-xs mb-2 text-${fmt.color}-400 dark:text-${fmt.color}-600`}>{fmt.label}</div>
                                  <p className="text-[11px] leading-relaxed mb-3">{info.description}</p>

                                  <div className="pt-2 border-t border-slate-700 dark:border-slate-300 space-y-2">
                                    <div>
                                      <div className="text-[10px] font-bold text-indigo-400 dark:text-indigo-600 mb-1">Properties:</div>
                                      <ul className="text-[10px] leading-relaxed opacity-90 space-y-0.5">
                                        {info.properties.map((prop, idx) => (
                                          <li key={idx}>• {prop}</li>
                                        ))}
                                      </ul>
                                    </div>

                                    <div className="pt-2 border-t border-slate-700 dark:border-slate-300">
                                      <div className="text-[10px] font-bold text-emerald-400 dark:text-emerald-600 mb-1">Best For:</div>
                                      <p className="text-[10px] leading-relaxed opacity-90">{info.bestFor}</p>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          });
                        })()}
                      </div>
                    </div>
                  )}

                  {status !== MergeStatus.SUCCESS && activeTab === 'expire-pdf' && (
                    <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('Expiration date & time')}</label>
                      <input
                        type="datetime-local"
                        value={expirationDateTime}
                        onChange={(e) => setExpirationDateTime(e.target.value)}
                        min={new Date().toISOString().slice(0, 16)}
                        className="w-full max-w-xs px-4 py-3 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-white font-bold focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                      />
                      <label className="flex items-center gap-3 cursor-pointer group">
                        <input
                          type="checkbox"
                          checked={addExpirationNotice}
                          onChange={(e) => setAddExpirationNotice(e.target.checked)}
                          className="w-5 h-5 rounded border-2 border-slate-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-500"
                        />
                        <span className="text-sm font-bold text-slate-700 dark:text-slate-300 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">{t('Add visible "Expires" notice on first page')}</span>
                      </label>
                    </div>
                  )}

                  {status !== MergeStatus.SUCCESS && activeTab === 'image-converter' && (
                    <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                      <div className="flex items-center justify-between">
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Settings</label>
                        <div className="flex items-center gap-2 group/pwa relative">
                          <input
                            type="checkbox"
                            checked={generateIcons}
                            onChange={e => setGenerateIcons(e.target.checked)}
                            className="rounded text-indigo-600 focus:ring-indigo-500"
                          />
                          <span className="text-xs font-bold text-slate-600 dark:text-slate-300">Generate PWA Icons</span>
                          <HelpCircle size={14} className="text-slate-400 hover:text-indigo-500 transition-colors cursor-help" />

                          {/* PWA Icons Tooltip */}
                          <div className="absolute right-0 top-full mt-2 w-80 p-5 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-xl shadow-2xl opacity-0 invisible group-hover/pwa:opacity-100 group-hover/pwa:visible transition-all duration-200 z-[100] pointer-events-none">
                            <div className="flex items-center gap-2 mb-3">
                              <Zap size={16} className="text-indigo-400 dark:text-indigo-600" />
                              <div className="font-black text-sm text-indigo-400 dark:text-indigo-600">PWA Icon Set</div>
                            </div>

                            <p className="text-[11px] leading-relaxed mb-3">
                              Progressive Web App (PWA) icons are required for installable web applications. This generates a complete icon set optimized for all devices and platforms.
                            </p>

                            <div className="pt-3 border-t border-slate-700 dark:border-slate-300 space-y-3">
                              <div>
                                <div className="text-[10px] font-bold text-emerald-400 dark:text-emerald-600 mb-2">Generated Files:</div>
                                <div className="space-y-1.5">
                                  <div className="flex items-start gap-2">
                                    <div className="w-16 h-6 bg-indigo-500/20 rounded flex items-center justify-center shrink-0">
                                      <span className="text-[9px] font-black text-indigo-400 dark:text-indigo-600">32×32</span>
                                    </div>
                                    <span className="text-[10px] opacity-90 leading-tight">Favicon & browser tabs</span>
                                  </div>
                                  <div className="flex items-start gap-2">
                                    <div className="w-16 h-6 bg-indigo-500/20 rounded flex items-center justify-center shrink-0">
                                      <span className="text-[9px] font-black text-indigo-400 dark:text-indigo-600">192×192</span>
                                    </div>
                                    <span className="text-[10px] opacity-90 leading-tight">Android home screen & splash</span>
                                  </div>
                                  <div className="flex items-start gap-2">
                                    <div className="w-16 h-6 bg-indigo-500/20 rounded flex items-center justify-center shrink-0">
                                      <span className="text-[9px] font-black text-indigo-400 dark:text-indigo-600">512×512</span>
                                    </div>
                                    <span className="text-[10px] opacity-90 leading-tight">iOS & high-res displays</span>
                                  </div>
                                </div>
                              </div>

                              <div className="pt-2 border-t border-slate-700 dark:border-slate-300">
                                <div className="text-[10px] font-bold text-amber-400 dark:text-amber-600 mb-1">Output:</div>
                                <p className="text-[10px] opacity-90 leading-relaxed">
                                  All 3 icons will be packaged in a ZIP file ready for your web manifest.
                                </p>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                        {/* Left Column: Dimensions & Quality */}
                        <div className="space-y-6">
                          <div className="p-6 rounded-2xl bg-indigo-50/30 dark:bg-indigo-900/10 border-2 border-indigo-100 dark:border-indigo-800/50 space-y-4">
                            <div className="flex items-center justify-between mb-2">
                              <label className="text-xs font-black text-indigo-900 dark:text-indigo-100 uppercase">Dimensions</label>
                              <button
                                onClick={() => setMaintainAspect(!maintainAspect)}
                                className={`p-1.5 rounded-lg border transition-all ${maintainAspect ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white dark:bg-slate-800 text-slate-400 border-slate-200 dark:border-slate-700'}`}
                                title="Lock Aspect Ratio"
                              >
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></svg>
                              </button>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                              <div className="space-y-1">
                                <label className="text-[9px] font-bold uppercase text-indigo-400 tracking-wider">Width</label>
                                <input
                                  type="number"
                                  value={convWidth}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setConvWidth(val);
                                    if (maintainAspect && originalAspectRatio && val) {
                                      setConvHeight((parseFloat(val) / originalAspectRatio).toFixed(0));
                                    }
                                  }}
                                  className="w-full p-2.5 rounded-xl border border-indigo-100 dark:border-indigo-800 dark:bg-slate-900 focus:border-indigo-500 outline-none font-bold text-sm"
                                  placeholder="Auto"
                                  disabled={generateIcons}
                                />
                              </div>
                              <div className="space-y-1">
                                <label className="text-[9px] font-bold uppercase text-indigo-400 tracking-wider">Height</label>
                                <input
                                  type="number"
                                  value={convHeight}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setConvHeight(val);
                                    if (maintainAspect && originalAspectRatio && val) {
                                      setConvWidth((parseFloat(val) * originalAspectRatio).toFixed(0));
                                    }
                                  }}
                                  className="w-full p-2.5 rounded-xl border border-indigo-100 dark:border-indigo-800 dark:bg-slate-900 focus:border-indigo-500 outline-none font-bold text-sm"
                                  placeholder="Auto"
                                  disabled={generateIcons}
                                />
                              </div>
                              <div className="space-y-1">
                                <label className="text-[9px] font-bold uppercase text-indigo-400 tracking-wider">Unit</label>
                                <div className="flex bg-white dark:bg-slate-900 rounded-xl border border-indigo-100 dark:border-indigo-800 p-1">
                                  {['px', 'in'].map((u) => (
                                    <button
                                      key={u}
                                      onClick={() => setConvUnit(u as 'px' | 'in')}
                                      className={`flex-1 py-1 rounded-lg text-[10px] font-black uppercase transition-all ${convUnit === u
                                        ? 'bg-indigo-500 text-white shadow-sm'
                                        : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
                                        }`}
                                    >
                                      {u}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            </div>

                            {convUnit === 'in' && (
                              <div className="pt-2 border-t border-indigo-100 dark:border-indigo-800/50">
                                <div className="flex items-center justify-between">
                                  <label className="text-xs font-bold text-indigo-800 dark:text-indigo-200">Target DPI</label>
                                  <input
                                    type="number"
                                    value={targetDpi}
                                    onChange={(e) => setTargetDpi(parseInt(e.target.value) || 96)}
                                    className="w-20 p-1.5 text-right rounded-lg border border-indigo-100 dark:border-indigo-800 text-sm font-bold bg-white dark:bg-slate-900"
                                  />
                                </div>
                              </div>
                            )}
                          </div>

                          <div className="p-6 rounded-2xl bg-white dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 space-y-4">
                            <div className="flex items-center justify-between">
                              <label className="text-xs font-black text-slate-700 dark:text-slate-200 uppercase">Quality (JPEG/WebP)</label>
                              <span className="text-xs font-bold text-slate-400">{Math.round(quality * 100)}%</span>
                            </div>
                            <input
                              type="range"
                              min="0.1"
                              max="1"
                              step="0.05"
                              value={quality}
                              onChange={(e) => setQuality(parseFloat(e.target.value))}
                              className="w-full accent-indigo-600 h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer"
                            />

                            <div className="pt-4 border-t border-slate-100 dark:border-slate-700">
                              <div className="flex items-center justify-between mb-2">
                                <label className="text-xs font-black text-slate-700 dark:text-slate-200 uppercase">Background</label>
                                <div className="flex items-center gap-2">
                                  <input
                                    type="color"
                                    value={backgroundColor === 'transparent' ? '#ffffff' : backgroundColor}
                                    onChange={(e) => setBackgroundColor(e.target.value)}
                                    className="w-8 h-8 rounded-lg border-2 border-slate-200 cursor-pointer p-0.5 bg-white"
                                    disabled={backgroundColor === 'transparent'}
                                  />
                                  <label className="flex items-center gap-1.5 text-xs font-bold text-slate-500 cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={backgroundColor === 'transparent'}
                                      onChange={(e) => setBackgroundColor(e.target.checked ? 'transparent' : '#ffffff')}
                                      className="rounded text-indigo-600"
                                    />
                                    Transparent
                                  </label>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Right Column: Filters & Preview */}
                        <div className="space-y-6">
                          <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border-2 border-slate-100 dark:border-slate-800 space-y-4">
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex-1">
                                <label className="text-xs font-black text-slate-700 dark:text-slate-200 uppercase block">Visual Filters</label>
                                <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                                  Apply artistic effects or optimize for specific use cases like printing, accessibility, or web performance.
                                </p>
                              </div>
                              <div className="group relative">
                                <HelpCircle size={16} className="text-slate-400 hover:text-indigo-500 transition-colors cursor-help" />
                                <div className="absolute right-0 top-6 w-72 p-4 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-xl shadow-2xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-[100] text-xs leading-relaxed">
                                  <div className="font-bold mb-2">Why Use Filters?</div>
                                  <ul className="space-y-1 text-[11px]">
                                    <li>• Reduce file size for faster loading</li>
                                    <li>• Improve accessibility (high contrast)</li>
                                    <li>• Create artistic effects</li>
                                    <li>• Optimize for print (B&W saves ink)</li>
                                  </ul>
                                </div>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                              {(() => {
                                const filterInfo: Record<string, { label: string; description: string; useCase: string }> = {
                                  grayscale: {
                                    label: 'Grayscale',
                                    description: 'Removes all color, converting the image to shades of gray (black & white).',
                                    useCase: 'Perfect for: Printing (saves colored ink), professional documents, reducing file size, or creating a classic monochrome aesthetic.'
                                  },
                                  sepia: {
                                    label: 'Sepia',
                                    description: 'Applies a warm, brownish tone reminiscent of vintage photographs.',
                                    useCase: 'Perfect for: Creating nostalgic or antique effects, wedding photos, historical documents, or artistic projects.'
                                  },
                                  invert: {
                                    label: 'Invert',
                                    description: 'Reverses all colors to their opposites (like a photo negative).',
                                    useCase: 'Perfect for: High-contrast viewing, accessibility (dark mode images), creating unique artistic effects, or analyzing images.'
                                  },
                                  blur: {
                                    label: 'Blur',
                                    description: 'Softens the image by reducing sharp edges and fine details.',
                                    useCase: 'Perfect for: Privacy (obscuring sensitive info), creating depth-of-field effects, reducing noise, or artistic backgrounds.'
                                  }
                                };

                                return Object.keys(activeFilters).map(filter => {
                                  const info = filterInfo[filter];
                                  return (
                                    <div key={filter} className="group/filter relative">
                                      <button
                                        onClick={() => setActiveFilters(prev => ({ ...prev, [filter]: !prev[filter as keyof typeof activeFilters] }))}
                                        className={`w-full p-3 rounded-xl border text-xs font-bold uppercase transition-all ${activeFilters[filter as keyof typeof activeFilters]
                                          ? 'bg-slate-800 text-white border-slate-800 dark:bg-slate-100 dark:text-slate-900'
                                          : 'bg-white dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700 hover:border-slate-400'
                                          }`}
                                      >
                                        <div className="flex items-center justify-between gap-2">
                                          <span>{info?.label || filter}</span>
                                          <Info size={12} className="opacity-50" />
                                        </div>
                                      </button>

                                      {/* Tooltip */}
                                      <div className="absolute left-0 top-full mt-2 w-64 p-4 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-xl shadow-2xl opacity-0 invisible group-hover/filter:opacity-100 group-hover/filter:visible transition-all duration-200 z-[100] pointer-events-none">
                                        <div className="font-black text-xs mb-2 text-indigo-400 dark:text-indigo-600">{info?.label}</div>
                                        <p className="text-[11px] leading-relaxed mb-3">{info?.description}</p>
                                        <div className="pt-2 border-t border-slate-700 dark:border-slate-300">
                                          <div className="text-[10px] font-bold text-emerald-400 dark:text-emerald-600 mb-1">Use Cases:</div>
                                          <p className="text-[10px] leading-relaxed opacity-90">{info?.useCase}</p>
                                        </div>
                                      </div>
                                    </div>
                                  );
                                });
                              })()}
                            </div>
                          </div>

                          {/* Preview Area - Dual Preview */}
                          <div className="p-6 rounded-2xl bg-slate-100 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 space-y-4">
                            <label className="text-xs font-black text-slate-400 uppercase tracking-widest block">Live Preview Comparison</label>
                            <div className="grid grid-cols-2 gap-4">
                              {/* Source Preview */}
                              <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2">
                                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider">Source</span>
                                    {(() => {
                                      const sourceFile = files[0];
                                      const isVector = sourceFile && (
                                        sourceFile.name.toLowerCase().endsWith('.svg') ||
                                        sourceFile.name.toLowerCase().endsWith('.pdf')
                                      );

                                      if (isVector) {
                                        return (
                                          <div className="group/vector relative">
                                            <div className="px-2 py-0.5 rounded-md bg-purple-100 dark:bg-purple-900/30 border border-purple-300 dark:border-purple-700 flex items-center gap-1 cursor-help">
                                              <Zap size={10} className="text-purple-600 dark:text-purple-400" />
                                              <span className="text-[8px] font-black text-purple-600 dark:text-purple-400 uppercase">Vector</span>
                                            </div>

                                            {/* Vector Explanation Tooltip */}
                                            <div className="absolute left-0 top-full mt-2 w-72 p-4 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-xl shadow-2xl opacity-0 invisible group-hover/vector:opacity-100 group-hover/vector:visible transition-all duration-200 z-[100] pointer-events-none">
                                              <div className="flex items-center gap-2 mb-2">
                                                <Zap size={14} className="text-purple-400 dark:text-purple-600" />
                                                <div className="font-black text-xs text-purple-400 dark:text-purple-600">Vector Image</div>
                                              </div>
                                              <p className="text-[11px] leading-relaxed mb-3">
                                                Vector images use mathematical equations to define shapes, lines, and colors instead of pixels. This means they can be scaled to any size without losing quality.
                                              </p>
                                              <div className="pt-2 border-t border-slate-700 dark:border-slate-300">
                                                <div className="text-[10px] font-bold text-emerald-400 dark:text-emerald-600 mb-1">Benefits:</div>
                                                <ul className="text-[10px] leading-relaxed opacity-90 space-y-0.5">
                                                  <li>• Infinitely scalable (no quality loss)</li>
                                                  <li>• Small file sizes for simple graphics</li>
                                                  <li>• Perfect for logos, icons, and illustrations</li>
                                                  <li>• Editable in design software</li>
                                                </ul>
                                              </div>
                                            </div>
                                          </div>
                                        );
                                      }
                                      return null;
                                    })()}
                                  </div>
                                  {sourceDimensions && (
                                    <span className="text-[9px] font-bold text-indigo-500 dark:text-indigo-400">
                                      {sourceDimensions.width} × {sourceDimensions.height}
                                    </span>
                                  )}
                                </div>
                                <div className="aspect-square rounded-xl border border-slate-300 dark:border-slate-600 overflow-hidden flex items-center justify-center relative shadow-inner" style={{
                                  backgroundImage: `
                                    linear-gradient(45deg, #e5e7eb 25%, transparent 25%),
                                    linear-gradient(-45deg, #e5e7eb 25%, transparent 25%),
                                    linear-gradient(45deg, transparent 75%, #e5e7eb 75%),
                                    linear-gradient(-45deg, transparent 75%, #e5e7eb 75%)
                                  `,
                                  backgroundSize: '20px 20px',
                                  backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
                                  backgroundColor: '#f9fafb'
                                }}>
                                  {sourceImageUrl ? (
                                    <img src={sourceImageUrl} className="max-w-full max-h-full object-contain shadow-lg" alt="Source" />
                                  ) : (
                                    <div className="text-center text-slate-400">
                                      <ImageIcon size={24} className="mx-auto mb-1 opacity-50" />
                                      <span className="text-[10px] font-bold">Original</span>
                                    </div>
                                  )}
                                </div>
                              </div>

                              {/* Target Preview */}
                              <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2">
                                    <span className="text-[10px] font-black text-emerald-500 uppercase tracking-wider">Output</span>
                                    {(() => {
                                      const isVector = convFormat === 'svg' || convFormat === 'pdf';

                                      if (isVector) {
                                        return (
                                          <div className="group/vector relative">
                                            <div className="px-2 py-0.5 rounded-md bg-purple-100 dark:bg-purple-900/30 border border-purple-300 dark:border-purple-700 flex items-center gap-1 cursor-help">
                                              <Zap size={10} className="text-purple-600 dark:text-purple-400" />
                                              <span className="text-[8px] font-black text-purple-600 dark:text-purple-400 uppercase">Vector</span>
                                            </div>

                                            {/* Vector Explanation Tooltip */}
                                            <div className="absolute right-0 top-full mt-2 w-72 p-4 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-xl shadow-2xl opacity-0 invisible group-hover/vector:opacity-100 group-hover/vector:visible transition-all duration-200 z-[100] pointer-events-none">
                                              <div className="flex items-center gap-2 mb-2">
                                                <Zap size={14} className="text-purple-400 dark:text-purple-600" />
                                                <div className="font-black text-xs text-purple-400 dark:text-purple-600">Vector Image</div>
                                              </div>
                                              <p className="text-[11px] leading-relaxed mb-3">
                                                Vector images use mathematical equations to define shapes, lines, and colors instead of pixels. This means they can be scaled to any size without losing quality.
                                              </p>
                                              <div className="pt-2 border-t border-slate-700 dark:border-slate-300">
                                                <div className="text-[10px] font-bold text-emerald-400 dark:text-emerald-600 mb-1">Benefits:</div>
                                                <ul className="text-[10px] leading-relaxed opacity-90 space-y-0.5">
                                                  <li>• Infinitely scalable (no quality loss)</li>
                                                  <li>• Small file sizes for simple graphics</li>
                                                  <li>• Perfect for logos, icons, and illustrations</li>
                                                  <li>• Editable in design software</li>
                                                </ul>
                                              </div>
                                            </div>
                                          </div>
                                        );
                                      }
                                      return null;
                                    })()}
                                  </div>
                                  {targetDimensions && (
                                    <span className="text-[9px] font-bold text-emerald-500 dark:text-emerald-400">
                                      {targetDimensions.width} × {targetDimensions.height}
                                    </span>
                                  )}
                                </div>
                                <div className="aspect-square rounded-xl border border-emerald-300 dark:border-emerald-600 overflow-hidden flex items-center justify-center relative shadow-inner" style={{
                                  backgroundImage: `
                                    linear-gradient(45deg, #e5e7eb 25%, transparent 25%),
                                    linear-gradient(-45deg, #e5e7eb 25%, transparent 25%),
                                    linear-gradient(45deg, transparent 75%, #e5e7eb 75%),
                                    linear-gradient(-45deg, transparent 75%, #e5e7eb 75%)
                                  `,
                                  backgroundSize: '20px 20px',
                                  backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
                                  backgroundColor: '#f9fafb'
                                }}>
                                  {previewUrl ? (
                                    <img src={previewUrl} className="max-w-full max-h-full object-contain shadow-lg" alt="Preview" />
                                  ) : (
                                    <div className="text-center text-slate-400">
                                      <Zap size={24} className="mx-auto mb-1 opacity-50" />
                                      <span className="text-[10px] font-bold">Converting...</span>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>

                            {previewSize && files.length > 0 && (() => {
                              // Safe input size extraction
                              let rawInputSize = files[0].file.size;
                              // Handle edge case where file object might be missing
                              if (!rawInputSize) return null;

                              const sizeDiff = previewSize - rawInputSize;
                              const diffPercent = ((sizeDiff / rawInputSize) * 100).toFixed(1);
                              const isSmaller = sizeDiff < 0;

                              // Performance Logic
                              let score = 100;
                              let fit = 'Perfect for Web';
                              let color = 'emerald';

                              if (previewSize > 2 * 1024 * 1024) { score = 20; fit = 'Critical (Too Heavy)'; color = 'rose'; }
                              else if (previewSize > 500 * 1024) { score = 50; fit = 'Heavy (Desktop High-Res)'; color = 'amber'; }
                              else if (previewSize > 200 * 1024) { score = 75; fit = 'Good (Desktop)'; color = 'blue'; }
                              else if (previewSize > 100 * 1024) { score = 90; fit = 'Great (Web & Mobile)'; color = 'emerald'; }
                              else { score = 99; fit = 'Excellent (Instant Load)'; color = 'emerald'; }

                              // Download Estimates (in seconds)
                              const speed4G = 15 * 1024 * 1024 / 8; // 15 Mbps
                              const time4G = (previewSize / speed4G).toFixed(2);

                              const formatSize = (bytes: number) => {
                                if (bytes === 0) return '0 B';
                                const k = 1024;
                                const sizes = ['B', 'KB', 'MB'];
                                const i = Math.floor(Math.log(bytes) / Math.log(k));
                                return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
                              };

                              return (
                                <div className="mt-4 space-y-4 animate-in fade-in duration-500">
                                  <div className="grid grid-cols-2 gap-3">
                                    <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm">
                                      <div className="text-[10px] uppercase font-black text-slate-400 tracking-wider">Original</div>
                                      <div className="font-bold text-slate-700 dark:text-slate-200">{formatSize(rawInputSize)}</div>
                                    </div>
                                    <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm text-right">
                                      <div className="text-[10px] uppercase font-black text-indigo-400 tracking-wider">Output</div>
                                      <div className="flex flex-col items-end">
                                        <div className={`font-black ${isSmaller ? 'text-emerald-500' : 'text-rose-500'}`}>
                                          {formatSize(previewSize)}
                                        </div>
                                        <div className={`text-[9px] font-bold ${isSmaller ? 'text-emerald-600' : 'text-rose-400'}`}>
                                          {isSmaller ? '↓' : '↑'} {Math.abs(parseFloat(diffPercent))}%
                                        </div>
                                      </div>
                                    </div>
                                  </div>

                                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700">
                                    <div className="flex items-center justify-between mb-3">
                                      <div className="text-xs font-black uppercase text-slate-500 tracking-widest">Web Score</div>
                                      <div className={`px-2 py-0.5 rounded text-[10px] font-black uppercase bg-${color}-100 text-${color}-600 dark:bg-${color}-900/30 dark:text-${color}-400`}>{fit}</div>
                                    </div>

                                    <div className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden mb-3">
                                      <div className={`h-full bg-${color}-500 transition-all duration-1000`} style={{ width: `${score}%` }}></div>
                                    </div>

                                    <div className="flex items-center justify-between text-[10px] font-bold text-slate-400">
                                      <span>Est. Load Time (4G):</span>
                                      <span className={`text-${color}-500 dark:text-${color}-400`}>{time4G}s</span>
                                    </div>
                                  </div>
                                </div>
                              );
                            })()}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Scramble Options Panel */}
                  {status !== MergeStatus.SUCCESS && activeTab === 'scramble-pdf' && (
                    <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Randomness Options</label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {/* Page Reorder Option */}
                        <div
                          onClick={() => setScrambleOptions(prev => ({ ...prev, reorderPages: !prev.reorderPages }))}
                          className={`p-4 rounded-xl border-2 transition-all cursor-pointer ${scrambleOptions.reorderPages
                            ? 'border-orange-500 bg-orange-50/50 dark:bg-orange-900/10'
                            : 'border-slate-200 dark:border-slate-700 hover:border-orange-300'
                            }`}
                        >
                          <div className="flex items-center gap-3">
                            <div className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-all ${scrambleOptions.reorderPages
                              ? 'border-orange-500 bg-orange-500'
                              : 'border-slate-300 dark:border-slate-600'
                              }`}>
                              {scrambleOptions.reorderPages && (
                                <CheckCircle2 size={14} className="text-white" />
                              )}
                            </div>
                            <div className="flex-1">
                              <div className="font-bold text-sm text-slate-800 dark:text-white">Shuffle Pages</div>
                              <div className="text-xs text-slate-500 dark:text-slate-400">Randomly reorder pages</div>
                            </div>
                          </div>
                        </div>

                        {/* Flatten Pages Option */}
                        <div
                          onClick={() => setScrambleOptions(prev => ({ ...prev, flattenPages: !prev.flattenPages }))}
                          className={`p-4 rounded-xl border-2 transition-all cursor-pointer ${scrambleOptions.flattenPages
                            ? 'border-orange-500 bg-orange-50/50 dark:bg-orange-900/10'
                            : 'border-slate-200 dark:border-slate-700 hover:border-orange-300'
                            }`}
                        >
                          <div className="flex items-center gap-3">
                            <div className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-all ${scrambleOptions.flattenPages
                              ? 'border-orange-500 bg-orange-500'
                              : 'border-slate-300 dark:border-slate-600'
                              }`}>
                              {scrambleOptions.flattenPages && (
                                <CheckCircle2 size={14} className="text-white" />
                              )}
                            </div>
                            <div className="flex-1">
                              <div className="font-bold text-sm text-slate-800 dark:text-white">Flatten Pages</div>
                              <div className="text-xs text-slate-500 dark:text-slate-400">Convert to static images</div>
                              {scrambleOptions.flattenPages && (
                                <div className="mt-1 space-y-1">
                                  <div className="flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400">
                                    <AlertCircle size={12} />
                                    <span className="font-semibold">Permanent - Not reversible</span>
                                  </div>
                                  <div className="flex items-center gap-1 text-xs text-rose-600 dark:text-rose-400">
                                    <AlertCircle size={12} />
                                    <span className="font-semibold">File size will increase 2-3x</span>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Grayscale Option */}
                        <div
                          onClick={() => setScrambleOptions(prev => ({ ...prev, grayscalePages: !prev.grayscalePages }))}
                          className={`p-4 rounded-xl border-2 transition-all cursor-pointer ${scrambleOptions.grayscalePages
                            ? 'border-orange-500 bg-orange-50/50 dark:bg-orange-900/10'
                            : 'border-slate-200 dark:border-slate-700 hover:border-orange-300'
                            }`}
                        >
                          <div className="flex items-center gap-3">
                            <div className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-all ${scrambleOptions.grayscalePages
                              ? 'border-orange-500 bg-orange-500'
                              : 'border-slate-300 dark:border-slate-600'
                              }`}>
                              {scrambleOptions.grayscalePages && (
                                <CheckCircle2 size={14} className="text-white" />
                              )}
                            </div>
                            <div className="flex-1">
                              <div className="font-bold text-sm text-slate-800 dark:text-white">Grayscale</div>
                              <div className="text-xs text-slate-500 dark:text-slate-400">Remove all colors (B&W)</div>
                              {scrambleOptions.grayscalePages && (
                                <div className="mt-1 space-y-1">
                                  <div className="flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400">
                                    <AlertCircle size={12} />
                                    <span className="font-semibold">Grayscale pages will be flattened</span>
                                  </div>
                                  <div className="flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400">
                                    <AlertCircle size={12} />
                                    <span className="font-semibold">~50% of pages affected randomly</span>
                                  </div>
                                  <div className="flex items-center gap-1 text-xs text-rose-600 dark:text-rose-400">
                                    <AlertCircle size={12} />
                                    <span className="font-semibold">File size will increase 2-3x</span>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Rotation Option */}
                        <div
                          onClick={() => setScrambleOptions(prev => ({ ...prev, rotatePages: !prev.rotatePages }))}
                          className={`p-4 rounded-xl border-2 transition-all cursor-pointer ${scrambleOptions.rotatePages
                            ? 'border-orange-500 bg-orange-50/50 dark:bg-orange-900/10'
                            : 'border-slate-200 dark:border-slate-700 hover:border-orange-300'
                            }`}
                        >
                          <div className="flex items-center gap-3">
                            <div className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-all ${scrambleOptions.rotatePages
                              ? 'border-orange-500 bg-orange-500'
                              : 'border-slate-300 dark:border-slate-600'
                              }`}>
                              {scrambleOptions.rotatePages && (
                                <CheckCircle2 size={14} className="text-white" />
                              )}
                            </div>
                            <div className="flex-1">
                              <div className="font-bold text-sm text-slate-800 dark:text-white">Random Rotation</div>
                              <div className="text-xs text-slate-500 dark:text-slate-400">Rotate pages randomly</div>
                            </div>
                          </div>
                        </div>

                        {/* Mirror Pages Option */}
                        <div
                          onClick={() => setScrambleOptions(prev => ({ ...prev, mirrorPages: !prev.mirrorPages }))}
                          className={`p-4 rounded-xl border-2 transition-all cursor-pointer ${scrambleOptions.mirrorPages
                            ? 'border-orange-500 bg-orange-50/50 dark:bg-orange-900/10'
                            : 'border-slate-200 dark:border-slate-700 hover:border-orange-300'
                            }`}
                        >
                          <div className="flex items-center gap-3">
                            <div className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-all ${scrambleOptions.mirrorPages
                              ? 'border-orange-500 bg-orange-500'
                              : 'border-slate-300 dark:border-slate-600'
                              }`}>
                              {scrambleOptions.mirrorPages && (
                                <CheckCircle2 size={14} className="text-white" />
                              )}
                            </div>
                            <div className="flex-1">
                              <div className="font-bold text-sm text-slate-800 dark:text-white">Mirror Pages</div>
                              <div className="text-xs text-slate-500 dark:text-slate-400">Randomly flip horizontally</div>
                              {scrambleOptions.mirrorPages && (
                                <div className="mt-1 space-y-1">
                                  <div className="flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400">
                                    <AlertCircle size={12} />
                                    <span className="font-semibold">Mirrored pages will be flattened</span>
                                  </div>
                                  <div className="flex items-center gap-1 text-xs text-rose-600 dark:text-rose-400">
                                    <AlertCircle size={12} />
                                    <span className="font-semibold">~50% of pages affected randomly</span>
                                  </div>
                                  <div className="flex items-center gap-1 text-xs text-rose-600 dark:text-rose-400">
                                    <AlertCircle size={12} />
                                    <span className="font-semibold">File size will increase 2-3x</span>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Generate Key File Option */}
                      <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                        <div
                          onClick={() => setGenerateKeyFile(!generateKeyFile)}
                          className={`p-4 rounded-xl border-2 transition-all cursor-pointer ${generateKeyFile
                            ? 'border-green-500 bg-green-50/50 dark:bg-green-900/10'
                            : 'border-slate-200 dark:border-slate-700 hover:border-green-300'
                            }`}
                        >
                          <div className="flex items-center gap-3">
                            <div className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-all ${generateKeyFile
                              ? 'border-green-500 bg-green-500'
                              : 'border-slate-300 dark:border-slate-600'
                              }`}>
                              {generateKeyFile && (
                                <CheckCircle2 size={14} className="text-white" />
                              )}
                            </div>
                            <div className="flex-1">
                              <div className="font-bold text-sm text-slate-800 dark:text-white">Generate Key File</div>
                              <div className="text-xs text-slate-500 dark:text-slate-400">Create JSON key to unscramble later</div>
                            </div>
                          </div>
                        </div>

                        {/* GPU Acceleration Toggle */}
                        <div
                          onClick={() => status !== MergeStatus.PROCESSING && setUseGPU(!useGPU)}
                          className={`p-4 rounded-xl border-2 transition-all ${status === MergeStatus.PROCESSING ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'} ${useGPU
                            ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-900/10'
                            : 'border-slate-200 dark:border-slate-700 hover:border-indigo-300'
                            }`}
                        >
                          <div className="flex items-center gap-3">
                            <div className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-all ${useGPU
                              ? 'border-indigo-500 bg-indigo-500'
                              : 'border-slate-300 dark:border-slate-600'
                              }`}>
                              {useGPU && (
                                <CheckCircle2 size={14} className="text-white" />
                              )}
                            </div>
                            <div className="flex-1">
                              <div className="font-bold text-sm text-slate-800 dark:text-white">Use GPU Acceleration</div>
                              <div className="text-xs text-slate-500 dark:text-slate-400">
                                {status === MergeStatus.PROCESSING
                                  ? 'Cannot change during processing'
                                  : 'Faster processing (disable if no GPU)'}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Unscramble PDF Options & Status */}
                  {activeTab === 'unscramble-pdf' && files.length > 0 && status !== MergeStatus.SUCCESS && (
                    <div className="space-y-6">
                      {/* PDF Hash Display */}
                      {pdfHash && (
                        <div className="space-y-2">
                          <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">PDF Verification Hash</label>
                          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border-2 border-slate-100 dark:border-slate-800 flex items-center justify-between group">
                            <div className="flex items-center gap-3 overflow-hidden">
                              <div className="w-8 h-8 rounded-lg bg-white dark:bg-slate-800 flex items-center justify-center text-slate-400 shadow-sm border border-slate-100 dark:border-slate-700 shrink-0">
                                <Key size={14} />
                              </div>
                              <div className="overflow-hidden">
                                <div className="text-[10px] font-black text-slate-400 uppercase tracking-tight mb-0.5 leading-none">SHA-256 Hash</div>
                                <code className="text-xs font-mono font-bold text-slate-600 dark:text-slate-300 truncate block">
                                  {pdfHash}
                                </code>
                              </div>
                            </div>
                            <button
                              onClick={() => {
                                navigator.clipboard.writeText(pdfHash);
                              }}
                              className="p-2 rounded-lg hover:bg-white dark:hover:bg-slate-800 text-slate-400 hover:text-indigo-600 transition-all border border-transparent hover:border-slate-200 dark:hover:border-slate-700 shadow-sm hover:shadow-md"
                              title="Copy Hash"
                            >
                              <Copy size={16} />
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Key Match Status Indicator */}
                      {pdfHash && jsonHash && (
                        <div className="space-y-2 animate-in fade-in slide-in-from-top-2 duration-500">
                          <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Key Match Status</label>
                          <div className={`p-4 rounded-2xl border-2 transition-all flex items-center gap-4 ${pdfHash === jsonHash
                            ? 'bg-emerald-50/50 dark:bg-emerald-900/10 border-emerald-200 dark:border-emerald-800'
                            : 'bg-rose-50/50 dark:bg-rose-900/10 border-rose-200 dark:border-rose-800'}`}>
                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-sm ${pdfHash === jsonHash
                              ? 'bg-emerald-500 text-white'
                              : 'bg-rose-500 text-white'}`}>
                              {pdfHash === jsonHash ? <ShieldCheck size={20} /> : <AlertCircle size={20} />}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className={`font-black text-sm mb-0.5 ${pdfHash === jsonHash ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}>
                                {pdfHash === jsonHash ? 'Valid Key Pair' : 'Invalid Key Match'}
                              </div>
                              <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 truncate">
                                {pdfHash === jsonHash
                                  ? 'This JSON key matches the scrambled PDF and is safe to use.'
                                  : 'Warning: This key does not appear to belong to this PDF file.'}
                              </div>
                            </div>
                            {pdfHash === jsonHash && (
                              <div className="px-2 py-1 rounded-md bg-emerald-500 text-[10px] font-black text-white uppercase tracking-wider shrink-0 shadow-sm">
                                Verified
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Performance & Verification Options */}
                      <div className="space-y-4">
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Verification & Performance</label>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          {/* GPU Option */}
                          <div
                            onClick={() => status !== MergeStatus.PROCESSING && setUseGPU(!useGPU)}
                            className={`p-4 rounded-xl border-2 transition-all ${status === MergeStatus.PROCESSING ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'} ${useGPU
                              ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-900/10'
                              : 'border-slate-200 dark:border-slate-700 hover:border-indigo-300'
                              }`}
                          >
                            <div className="flex items-center gap-3">
                              <div className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-all ${useGPU
                                ? 'border-indigo-500 bg-indigo-500'
                                : 'border-slate-300 dark:border-slate-600'
                                }`}>
                                {useGPU && <CheckCircle2 size={14} className="text-white" />}
                              </div>
                              <div className="flex-1">
                                <div className="font-bold text-sm text-slate-800 dark:text-white">GPU Acceleration</div>
                                <div className="text-[10px] text-slate-500 dark:text-slate-400">Faster with high-end PC</div>
                              </div>
                            </div>
                          </div>

                          {/* Ignore Hash Check Option */}
                          <div
                            onClick={() => status !== MergeStatus.PROCESSING && setIgnoreHashCheck(!ignoreHashCheck)}
                            className={`p-4 rounded-xl border-2 transition-all ${status === MergeStatus.PROCESSING ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'} ${ignoreHashCheck
                              ? 'border-amber-500 bg-amber-50/50 dark:bg-amber-900/10'
                              : 'border-slate-200 dark:border-slate-700 hover:border-amber-300'
                              }`}
                          >
                            <div className="flex items-center gap-3">
                              <div className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-all ${ignoreHashCheck
                                ? 'border-amber-500 bg-amber-500'
                                : 'border-slate-300 dark:border-slate-600'
                                }`}>
                                {ignoreHashCheck && <CheckCircle2 size={14} className="text-white" />}
                              </div>
                              <div className="flex-1">
                                <div className="font-bold text-sm text-slate-800 dark:text-white">Ignore Hash Check</div>
                                <div className="text-[10px] text-slate-500 dark:text-slate-400">Process even if key mismatch</div>
                              </div>
                            </div>
                          </div>
                        </div>

                        {ignoreHashCheck && (
                          <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-100 dark:border-amber-800/50 flex items-start gap-2 animate-in fade-in slide-in-from-top-1">
                            <AlertCircle size={14} className="text-amber-600 shrink-0 mt-0.5" />
                            <p className="text-[10px] font-bold text-amber-700 dark:text-amber-400 leading-tight">
                              Warning: Ignoring hash check may result in a corrupted or incorrectly unscrambled file if the key is not for this specific PDF.
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}


                  {/* Metadata Sanitization & Update Section */}
                  {['flatten-pdf', 'grayscale-pdf', 'scramble-pdf', 'pdfa-archive', 'mirror-pdf', 'img-to-pdf'].includes(activeTab) && status !== MergeStatus.SUCCESS && (
                    <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Metadata Privacy & Updates</label>

                      <div className="p-6 rounded-2xl bg-gradient-to-br from-purple-50/50 to-pink-50/50 dark:from-purple-900/10 dark:to-pink-900/10 border-2 border-purple-100 dark:border-purple-800/50">
                        <div className="flex items-center justify-between mb-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 rounded-xl flex items-center justify-center shadow-sm">
                              <Shield size={20} />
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
                            }}
                            className={`w-14 h-7 rounded-full p-1 transition-all duration-300 ${sanitizeMetadata ? 'bg-purple-600' : 'bg-slate-300 dark:bg-slate-700'}`}
                          >
                            <div className={`w-5 h-5 bg-white rounded-full shadow-md transition-transform duration-300 ${sanitizeMetadata ? 'translate-x-7' : 'translate-x-0'}`} />
                          </button>
                        </div>

                        <div className="pt-4 border-t border-purple-100 dark:border-purple-800/50">
                          <div
                            onClick={() => !sanitizeMetadata && setUpdateMetadata(!updateMetadata)}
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
                              <FileEdit size={16} className="text-purple-600 dark:text-purple-400" />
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
                                    onChange={(e) => setMetaTitle(e.target.value)}
                                    className="w-full p-3 rounded-xl border-2 border-purple-100 dark:border-purple-800 dark:bg-slate-900 focus:border-purple-500 outline-none font-bold text-sm transition-all"
                                    placeholder="Title"
                                  />
                                </div>
                                <div className="space-y-2">
                                  <label className="text-[10px] font-black uppercase text-purple-600 dark:text-purple-400 tracking-wider">Author</label>
                                  <input
                                    type="text"
                                    value={metaAuthor}
                                    onChange={(e) => setMetaAuthor(e.target.value)}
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
                                  onChange={(e) => setMetaSubject(e.target.value)}
                                  className="w-full p-3 rounded-xl border-2 border-purple-100 dark:border-purple-800 dark:bg-slate-900 focus:border-purple-500 outline-none font-bold text-sm transition-all"
                                  placeholder="Subject"
                                />
                              </div>
                              <div className="space-y-2">
                                <label className="text-[10px] font-black uppercase text-purple-600 dark:text-purple-400 tracking-wider">Keywords (comma separated)</label>
                                <input
                                  type="text"
                                  value={metaKeywords}
                                  onChange={(e) => setMetaKeywords(e.target.value)}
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
                                    onChange={(e) => setMetaCreator(e.target.value)}
                                    className="w-full p-3 rounded-xl border-2 border-purple-100 dark:border-purple-800 dark:bg-slate-900 focus:border-purple-500 outline-none font-bold text-sm transition-all"
                                    placeholder="Creator Tool"
                                  />
                                </div>
                                <div className="space-y-2">
                                  <label className="text-[10px] font-black uppercase text-purple-600 dark:text-purple-400 tracking-wider">Producer</label>
                                  <input
                                    type="text"
                                    value={metaProducer}
                                    onChange={(e) => setMetaProducer(e.target.value)}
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
                  )}
                  {/* Format Selection - Only show for actual format conversion tools */}
                  {[
                    'pdf-to-office',
                    'img-to-pdf',
                    'pdf-to-img',
                    'pdfa-archive',
                    'pdf-to-img',
                    'pdfa-archive',
                    'text-extract',
                    'svg-to-img'
                  ].includes(activeTab) && status !== MergeStatus.SUCCESS && (
                      <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('convert_tool.target_format')}</label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          {activeTab === 'image-converter' ? (
                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 col-span-2">
                              {[
                                { id: 'png', label: 'PNG', icon: ImageIcon, color: 'sky' },
                                { id: 'jpeg', label: 'JPEG', icon: ImageIcon, color: 'amber' },
                                { id: 'webp', label: 'WebP', icon: Zap, color: 'indigo' },
                                { id: 'svg', label: 'SVG', icon: FileCode, color: 'purple' },
                                { id: 'pdf', label: 'PDF', icon: FileText, color: 'rose' },
                                { id: 'ico', label: 'ICO', icon: Images, color: 'emerald' },
                              ].map((fmt) => (
                                <button
                                  key={fmt.id}
                                  onClick={() => setConvFormat(fmt.id as any)}
                                  className={`p-4 rounded-2xl border-2 transition-all flex flex-col items-center gap-2 group ${convFormat === fmt.id
                                    ? `border-${fmt.color}-500 bg-${fmt.color}-50/50 dark:bg-${fmt.color}-900/10 text-${fmt.color}-700`
                                    : `border-slate-100 dark:border-slate-800 hover:border-${fmt.color}-200 text-slate-600 dark:text-slate-400 hover:bg-${fmt.color}-50/30`}`}
                                >
                                  <fmt.icon size={24} className={`transition-transform group-hover:scale-110 ${convFormat === fmt.id ? `text-${fmt.color}-500` : 'text-slate-300'}`} />
                                  <div className="font-black text-sm">{fmt.label}</div>
                                </button>
                              ))}
                            </div>
                          ) : activeTab === 'img-to-pdf' ? (
                            <div className="p-6 rounded-2xl border-2 border-rose-500 bg-rose-50/50 dark:bg-rose-900/10 text-rose-700 flex items-center justify-between col-span-2">
                              <div className="text-left">
                                <div className="font-black text-lg">PDF Document</div>
                                <div className="text-xs font-bold opacity-60">Portable Document Format - Universal standard for documents</div>
                              </div>
                              <FileText size={32} className="text-rose-500" />
                            </div>
                          ) : activeTab === 'pdfa-archive' ? (
                            <>
                              <button
                                onClick={() => setFormat('pdfa')}
                                className={`p-6 rounded-2xl border-2 transition-all flex items-center justify-between group ${format === 'pdfa'
                                  ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-900/10 text-indigo-700'
                                  : 'border-slate-100 dark:border-slate-800 hover:border-indigo-200 text-slate-600 dark:text-slate-400 hover:bg-indigo-50/30'}`}
                              >
                                <div className="text-left">
                                  <div className="font-black text-lg">{t('convert_tool.fmt_pdfa')}</div>
                                  <div className="text-xs font-bold opacity-60">{t('convert_tool.fmt_pdfa_desc')}</div>
                                </div>
                                <Archive size={32} className={`transition-transform group-hover:scale-110 ${format === 'pdfa' ? 'text-indigo-500' : 'text-slate-300'}`} />
                              </button>
                              <button
                                onClick={() => setFormat('standard')}
                                className={`p-6 rounded-2xl border-2 transition-all flex items-center justify-between group ${format === 'standard'
                                  ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-900/10 text-indigo-700'
                                  : 'border-slate-100 dark:border-slate-800 hover:border-indigo-200 text-slate-600 dark:text-slate-400 hover:bg-indigo-50/30'}`}
                              >
                                <div className="text-left">
                                  <div className="font-black text-lg">{t('convert_tool.fmt_standard')}</div>
                                  <div className="text-xs font-bold opacity-60">{t('convert_tool.fmt_standard_desc')}</div>
                                </div>
                                <Zap size={32} className={`transition-transform group-hover:scale-110 ${format === 'standard' ? 'text-indigo-500' : 'text-slate-300'}`} />
                              </button>
                            </>
                          ) : activeTab === 'text-extract' ? (
                            <div className="p-6 rounded-2xl border-2 border-emerald-500 bg-emerald-50/50 dark:bg-emerald-900/10 text-emerald-700 flex items-center justify-between col-span-2">
                              <div className="text-left">
                                <div className="font-black text-lg">{t('convert_tool.fmt_txt')}</div>
                                <div className="text-xs font-bold opacity-60">{t('convert_tool.fmt_txt_desc')}</div>
                              </div>
                              <AlignLeft size={32} className="text-emerald-500" />
                            </div>
                          ) : activeTab === 'svg-to-img' ? (
                            <>
                              <button
                                onClick={() => setFormat('jpeg')}
                                className={`p-6 rounded-2xl border-2 transition-all flex items-center justify-between group ${format === 'jpeg'
                                  ? 'border-amber-500 bg-amber-50/50 dark:bg-amber-900/10 text-amber-700'
                                  : 'border-slate-100 dark:border-slate-800 hover:border-amber-200 text-slate-600 dark:text-slate-400 hover:bg-amber-50/30'}`}
                              >
                                <div className="text-left">
                                  <div className="font-black text-lg">{t('convert_tool.fmt_jpg')}</div>
                                  <div className="text-xs font-bold opacity-60">{t('convert_tool.fmt_jpg_desc')}</div>
                                </div>
                                <ImageIcon size={32} className={`transition-transform group-hover:scale-110 ${format === 'jpeg' ? 'text-amber-500' : 'text-slate-300'}`} />
                              </button>
                              <button
                                onClick={() => setFormat('png')}
                                className={`p-6 rounded-2xl border-2 transition-all flex items-center justify-between group ${format === 'png'
                                  ? 'border-sky-500 bg-sky-50/50 dark:bg-sky-900/10 text-sky-700'
                                  : 'border-slate-100 dark:border-slate-800 hover:border-sky-200 text-slate-600 dark:text-slate-400 hover:bg-sky-50/30'}`}
                              >
                                <div className="text-left">
                                  <div className="font-black text-lg">{t('convert_tool.fmt_png')}</div>
                                  <div className="text-xs font-bold opacity-60">{t('convert_tool.fmt_png_desc')}</div>
                                </div>
                                <ImageIcon size={32} className={`transition-transform group-hover:scale-110 ${format === 'png' ? 'text-sky-500' : 'text-slate-300'}`} />
                              </button>
                            </>
                          ) : activeTab === 'pdf-to-img' ? (
                            <>
                              <button
                                onClick={() => setFormat('jpeg')}
                                className={`p-6 rounded-2xl border-2 transition-all flex items-center justify-between group ${format === 'jpeg'
                                  ? 'border-amber-500 bg-amber-50/50 dark:bg-amber-900/10 text-amber-700'
                                  : 'border-slate-100 dark:border-slate-800 hover:border-amber-200 text-slate-600 dark:text-slate-400 hover:bg-amber-50/30'}`}
                              >
                                <div className="text-left">
                                  <div className="font-black text-lg">{t('convert_tool.fmt_jpg')}</div>
                                  <div className="text-xs font-bold opacity-60">{t('convert_tool.fmt_jpg_desc')}</div>
                                </div>
                                <ImageIcon size={32} className={`transition-transform group-hover:scale-110 ${format === 'jpeg' ? 'text-amber-500' : 'text-slate-300'}`} />
                              </button>
                              <button
                                onClick={() => setFormat('png')}
                                className={`p-6 rounded-2xl border-2 transition-all flex items-center justify-between group ${format === 'png'
                                  ? 'border-sky-500 bg-sky-50/50 dark:bg-sky-900/10 text-sky-700'
                                  : 'border-slate-100 dark:border-slate-800 hover:border-sky-200 text-slate-600 dark:text-slate-400 hover:bg-sky-50/30'}`}
                              >
                                <div className="text-left">
                                  <div className="font-black text-lg">{t('convert_tool.fmt_png')}</div>
                                  <div className="text-xs font-bold opacity-60">{t('convert_tool.fmt_png_desc')}</div>
                                </div>
                                <ImageIcon size={32} className={`transition-transform group-hover:scale-110 ${format === 'png' ? 'text-sky-500' : 'text-slate-300'}`} />
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                onClick={() => setFormat('doc')}
                                className={`p-6 rounded-2xl border-2 transition-all flex items-center justify-between group ${format === 'doc'
                                  ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-900/10 text-blue-700'
                                  : 'border-slate-100 dark:border-slate-800 hover:border-blue-200 text-slate-600 dark:text-slate-400 hover:bg-blue-50/30'}`}
                              >
                                <div className="text-left">
                                  <div className="font-black text-lg">{t('convert_tool.fmt_word')}</div>
                                  <div className="text-xs font-bold opacity-60">{t('convert_tool.fmt_word_desc')}</div>
                                </div>
                                <FileText size={32} className={`transition-transform group-hover:scale-110 ${format === 'doc' ? 'text-blue-500' : 'text-slate-300'}`} />
                              </button>
                              <button
                                onClick={() => setFormat('html')}
                                className={`p-6 rounded-2xl border-2 transition-all flex items-center justify-between group ${format === 'html'
                                  ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-900/10 text-emerald-700'
                                  : 'border-slate-100 dark:border-slate-800 hover:border-emerald-200 text-slate-600 dark:text-slate-400 hover:bg-emerald-50/30'}`}
                              >
                                <div className="text-left">
                                  <div className="font-black text-lg">{t('convert_tool.fmt_html')}</div>
                                  <div className="text-xs font-bold opacity-60">{t('convert_tool.fmt_html_desc')}</div>
                                </div>
                                <Globe size={32} className={`transition-transform group-hover:scale-110 ${format === 'html' ? 'text-emerald-500' : 'text-slate-300'}`} />
                              </button>
                            </>
                          )}
                        </div>

                        {activeTab === 'svg-to-img' && (
                          <div className="mt-6 p-6 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800">
                            <div className="flex flex-col gap-6">
                              <div className="flex items-center gap-3">
                                <div className="w-10 h-10 bg-white dark:bg-slate-800 rounded-xl flex items-center justify-center text-indigo-600 shadow-sm border border-slate-100 dark:border-slate-700">
                                  <RectangleHorizontal size={20} />
                                </div>
                                <div>
                                  <div className="font-black text-sm text-slate-800 dark:text-white">Output Dimensions (Optional)</div>
                                  <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none">Specify width and height for the output image</div>
                                </div>
                              </div>

                              <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                  <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider ml-1">Width (px)</label>
                                  <input
                                    type="number"
                                    value={svgWidth}
                                    onChange={(e) => setSvgWidth(e.target.value)}
                                    className="w-full p-3 rounded-xl border-2 border-slate-100 dark:border-slate-800 dark:bg-slate-900 focus:border-indigo-500 outline-none font-bold text-sm transition-all"
                                    placeholder="Auto"
                                  />
                                </div>
                                <div className="space-y-2">
                                  <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider ml-1">Height (px)</label>
                                  <input
                                    type="number"
                                    value={svgHeight}
                                    onChange={(e) => setSvgHeight(e.target.value)}
                                    className="w-full p-3 rounded-xl border-2 border-slate-100 dark:border-slate-800 dark:bg-slate-900 focus:border-indigo-500 outline-none font-bold text-sm transition-all"
                                    placeholder="Auto"
                                  />
                                </div>
                              </div>

                              <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                                <button
                                  onClick={() => setGeneratePwaSet(!generatePwaSet)}
                                  className={`flex items-center gap-3 w-full p-4 rounded-2xl border-2 transition-all ${generatePwaSet
                                    ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-900/10 text-indigo-700 dark:text-indigo-400'
                                    : 'border-slate-100 dark:border-slate-800 hover:border-indigo-200 text-slate-600 dark:text-slate-400'}`}
                                >
                                  <div className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all ${generatePwaSet ? 'bg-indigo-600 border-indigo-600 shadow-sm shadow-indigo-200' : 'border-slate-300 dark:border-slate-600'}`}>
                                    {generatePwaSet && <CheckCircle2 size={14} className="text-white" />}
                                  </div>
                                  <div className="flex-1 text-left">
                                    <div className="font-black text-sm">Generate PWA Icon Set</div>
                                    <div className="text-[10px] font-bold opacity-70">Batch export 32x32, 192x192, and 512x512 PNGs</div>
                                  </div>
                                  <Zap size={20} className={generatePwaSet ? 'text-indigo-500 animate-pulse' : 'text-slate-300'} />
                                </button>
                              </div>

                              <p className="text-[10px] font-bold text-amber-600 dark:text-amber-400 leading-relaxed italic">
                                * Leave blank to use the original SVG dimensions. If only one value is provided, it will override that dimension while maintaining original SVG aspect ratio (if supported by the SVG).
                              </p>
                            </div>
                          </div>
                        )}

                        {(activeTab === 'img-to-pdf' || activeTab === 'pdf-to-img') && (
                          <div className="mt-6 p-6 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <div className="w-10 h-10 bg-white dark:bg-slate-800 rounded-xl flex items-center justify-center text-indigo-600 shadow-sm border border-slate-100 dark:border-slate-700">
                                  <ArrowRightLeft size={20} className={mirror ? 'rotate-180 transition-transform' : ''} />
                                </div>
                                <div>
                                  <div className="font-black text-sm text-slate-800 dark:text-white">{t('convert_tool.mirror_image')}</div>
                                  <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none">{t('convert_tool.mirror_image_desc')}</div>
                                </div>
                              </div>
                              <button
                                onClick={() => setMirror(!mirror)}
                                className={`w-14 h-7 rounded-full p-1 transition-all duration-300 ${mirror ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'}`}
                              >
                                <div className={`w-5 h-5 bg-white rounded-full shadow-md transition-transform duration-300 ${mirror ? 'translate-x-7' : 'translate-x-0'}`} />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                  <div className="pt-4">
                    {status === MergeStatus.SUCCESS ? (
                      <>
                        {/* Statistics Panel for PDF Diff */}
                        {diffStats && activeTab === 'pdf-diff' && (
                          <div className="mb-6 p-6 rounded-2xl bg-gradient-to-br from-indigo-50 to-purple-50 dark:from-indigo-900/20 dark:to-purple-900/20 border-2 border-indigo-200 dark:border-indigo-800 animate-in fade-in slide-in-from-bottom-2">
                            <div className="flex items-center gap-3 mb-4">
                              <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center">
                                <Diff size={20} className="text-white" />
                              </div>
                              <h3 className="text-xl font-black text-slate-800 dark:text-white">Comparison Statistics</h3>
                            </div>

                            {/* Overall Stats */}
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                              <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
                                <div className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Total Pages</div>
                                <div className="text-3xl font-black text-slate-800 dark:text-white">{diffStats.totalPages}</div>
                              </div>
                              <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
                                <div className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Pages with Differences</div>
                                <div className="text-3xl font-black text-orange-600 dark:text-orange-400">{diffStats.pagesWithDifferences}</div>
                              </div>
                              <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
                                <div className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Overall Difference</div>
                                <div className="text-3xl font-black text-indigo-600 dark:text-indigo-400">{diffStats.overallDifferencePercentage.toFixed(2)}%</div>
                              </div>
                            </div>

                            {/* Calculation Note */}
                            <div className="mb-4 p-3 rounded-lg bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800">
                              <div className="flex items-start gap-2">
                                <AlertCircle size={16} className="text-blue-600 dark:text-blue-400 mt-0.5 flex-shrink-0" />
                                <p className="text-xs text-blue-700 dark:text-blue-300 leading-relaxed">
                                  <span className="font-bold">How we calculate:</span> Overall difference is the average of all page percentages.
                                  Example: If you have 4 pages with differences of 20%, 100%, 100%, 100%, the overall is (20+100+100+100)/4 = 80%.
                                </p>
                              </div>
                            </div>

                            {/* Per-Page Breakdown */}
                            <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
                              <h4 className="text-sm font-black text-slate-700 dark:text-slate-300 mb-3 uppercase tracking-wider">Per-Page Breakdown</h4>
                              <div className="max-h-64 overflow-y-auto space-y-2">
                                {diffStats.pageStats.map((page) => (
                                  <div
                                    key={page.pageNumber}
                                    className={`flex items-center justify-between p-3 rounded-lg ${page.status === 'identical'
                                      ? 'bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800'
                                      : page.status === 'different'
                                        ? 'bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800'
                                        : 'bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800'
                                      }`}
                                  >
                                    <div className="flex items-center gap-3">
                                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-black text-sm ${page.status === 'identical'
                                        ? 'bg-emerald-600 text-white'
                                        : page.status === 'different'
                                          ? 'bg-orange-600 text-white'
                                          : 'bg-red-600 text-white'
                                        }`}>
                                        {page.pageNumber}
                                      </div>
                                      <span className="text-sm font-bold text-slate-700 dark:text-slate-300">
                                        {page.status === 'identical' ? '✓ Identical' :
                                          page.status === 'different' ? '⚠ Different' :
                                            page.status === 'only-in-file1' ? '📄 Only in File 1' :
                                              '📄 Only in File 2'}
                                      </span>
                                    </div>
                                    <div className={`text-sm font-black ${page.status === 'identical'
                                      ? 'text-emerald-700 dark:text-emerald-400'
                                      : page.status === 'different'
                                        ? 'text-orange-700 dark:text-orange-400'
                                        : 'text-red-700 dark:text-red-400'
                                      }`}>
                                      {page.differencePercentage.toFixed(2)}%
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Completion Time Display */}
                        {completionTime && (activeTab === 'scramble-pdf' || activeTab === 'unscramble-pdf') && (() => {
                          const formatTime = (ms: number) => {
                            const seconds = Math.floor(ms / 1000);
                            const minutes = Math.floor(seconds / 60);
                            const hours = Math.floor(minutes / 60);

                            if (hours > 0) {
                              return `${hours}h ${minutes % 60}m ${seconds % 60}s`;
                            } else if (minutes > 0) {
                              return `${minutes}m ${seconds % 60}s`;
                            } else {
                              return `${seconds}s`;
                            }
                          };

                          return (
                            <div className="mb-4 p-4 rounded-2xl bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-900/20 dark:to-teal-900/20 border-2 border-emerald-200 dark:border-emerald-800">
                              <div className="flex items-center justify-center gap-2 text-emerald-700 dark:text-emerald-400 font-bold">
                                <CheckCircle2 size={20} />
                                <span>Completed in {formatTime(completionTime)}</span>
                              </div>
                            </div>
                          );
                        })()}

                        <div className="flex flex-col sm:flex-row gap-4 animate-in fade-in slide-in-from-bottom-2">
                          <button
                            onClick={() => {
                              const a = document.createElement('a');
                              a.href = downloadUrl!;
                              a.download = downloadName;
                              document.body.appendChild(a);
                              a.click();
                              document.body.removeChild(a);
                            }}
                            className="flex-1 flex items-center justify-center gap-3 bg-emerald-600 hover:bg-emerald-700 text-white px-8 py-5 rounded-3xl font-black shadow-xl shadow-emerald-600/20 transition-all hover:scale-[1.02] active:scale-95 text-lg"
                          >
                            <Download size={22} />
                            Download {downloadName.split('.').pop()?.toUpperCase()}
                          </button>

                          {/* View PDF button for base64-to-pdf */}
                          {activeTab === 'base64-to-pdf' && (
                            <button
                              onClick={() => {
                                window.open(downloadUrl!, '_blank');
                              }}
                              className="flex-1 flex items-center justify-center gap-3 bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-5 rounded-3xl font-black shadow-xl shadow-indigo-600/20 transition-all hover:scale-[1.02] active:scale-95 text-lg"
                            >
                              <FileText size={22} />
                              View PDF
                            </button>
                          )}

                          <button onClick={reset} className="px-8 py-5 rounded-3xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-black transition-all hover:bg-slate-200">
                            <RefreshCw size={22} className="mr-2 inline" />
                            {t('Start Over')}
                          </button>
                        </div>

                        {/* Base64 Output Display */}
                        {activeTab === 'pdf-to-base64' && base64Output && (
                          <div className="mt-6 space-y-3">
                            <div className="flex items-center justify-between">
                              <label className="block text-sm font-bold text-slate-700 dark:text-slate-300">
                                Base64 Output
                              </label>
                              <button
                                onClick={() => {
                                  navigator.clipboard.writeText(base64Output);
                                  // You could add a toast notification here
                                }}
                                className="px-4 py-2 bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-lg font-bold text-sm hover:bg-indigo-200 dark:hover:bg-indigo-900/50 transition-colors flex items-center gap-2"
                              >
                                <Copy size={16} />
                                Copy to Clipboard
                              </button>
                            </div>
                            <textarea
                              value={base64Output}
                              readOnly
                              className="w-full h-48 px-4 py-3 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-white font-mono text-xs resize-none focus:outline-none"
                            />
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              Length: {base64Output.length.toLocaleString()} characters
                            </p>
                          </div>
                        )}
                      </>
                    ) : (
                      <button
                        onClick={handleConvert}
                        disabled={
                          status === MergeStatus.PROCESSING ||
                          (activeTab === 'base64-to-pdf'
                            ? !base64Input.trim()
                            : activeTab === 'unscramble-pdf'
                              ? (files.length === 0 || !keyFile)
                              : activeTab === 'expire-pdf'
                                ? (files.length === 0 || !expirationDateTime.trim())
                                : files.length === 0)
                        }
                        className={`w-full flex items-center justify-center gap-3 px-8 py-6 rounded-3xl font-black text-xl shadow-2xl transition-all hover:scale-[1.01] active:scale-95 group disabled:opacity-50 disabled:cursor-not-allowed ${activeTab === 'img-to-pdf' || activeTab === 'pdfa-archive' || activeTab === 'mirror-pdf' || activeTab === 'flatten-pdf' || activeTab === 'pdf-diff' || activeTab === 'unscramble-pdf'                         ? 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-600/20 text-white' :
                          activeTab === 'pdf-to-img' ? 'bg-amber-600 hover:bg-amber-700 shadow-amber-600/20 text-white' :
                            activeTab === 'grayscale-pdf' ? 'bg-slate-700 hover:bg-slate-800 shadow-slate-600/20 text-white' :
                              activeTab === 'scramble-pdf' ? 'bg-orange-600 hover:bg-orange-700 shadow-orange-600/20 text-white' :
                                activeTab === 'text-extract' ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20 text-white' :
                                  activeTab === 'image-converter' ? 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-600/20 text-white' :
                                    activeTab === 'expire-pdf' ? 'bg-violet-600 hover:bg-violet-700 shadow-violet-600/20 text-white' :
                                      'bg-blue-600 hover:bg-blue-700 shadow-blue-600/20 text-white'
                          }`}
                      >
                        {status === MergeStatus.PROCESSING ? (
                          <>
                            <Loader2 size={24} className="animate-spin" />
                            {processingProgress ? (
                              <span>Processing page {processingProgress.current} of {processingProgress.total}...</span>
                            ) : (
                              <span>Processing...</span>
                            )}
                          </>
                        ) : (
                          <>
                            {activeTab === 'image-converter' ? 'Convert Image(s)' :
                              activeTab === 'img-to-pdf' ? t('convert_tool.btn_generate_pdf') :
                                activeTab === 'pdf-to-img' ? t('convert_tool.btn_export_images') :
                                  activeTab === 'img-to-svg' ? 'Convert to SVG' :
                                    activeTab === 'svg-to-img' ? (format === 'png' ? 'Convert to PNG' : 'Convert to JPEG') :
                                      activeTab === 'pdfa-archive' ? (format === 'pdfa' ? t('convert_tool.btn_convert_pdfa') : t('convert_tool.btn_standardize')) :
                                        activeTab === 'text-extract' ? t('convert_tool.btn_extract_text') :
                                          activeTab === 'mirror-pdf' ? t('convert_tool.btn_mirror_pdf') :
                                            activeTab === 'pdf-diff' ? t('convert_tool.btn_compare_pdf') :
                                              activeTab === 'flatten-pdf' ? t('convert_tool.btn_flatten_pdf') :
                                                activeTab === 'grayscale-pdf' ? t('convert_tool.btn_grayscale_pdf') :
                                                  activeTab === 'scramble-pdf' ? (files.length > 1 ? `Scramble ${files.length} PDFs` : 'Scramble PDF') :
                                                    activeTab === 'unscramble-pdf' ? 'Restore Original PDF' :
                                                      activeTab === 'pdf-to-base64' ? 'Convert to Base64' :
                                                        activeTab === 'base64-to-pdf' ? 'Convert to PDF' :
                                                          activeTab === 'expire-pdf' ? t('Set expiration') :
                                                            t('convert_tool.btn_convert_to', { format: format.toUpperCase() })}
                            <ArrowRightLeft size={22} className="group-hover:translate-x-1 transition-transform" />
                          </>
                        )}
                      </button>
                    )}

                    {/* Progress Bar for Scramble/Unscramble Operations */}
                    {processingProgress && status === MergeStatus.PROCESSING && (activeTab === 'scramble-pdf' || activeTab === 'unscramble-pdf') && (() => {
                      const elapsed = startTime ? Date.now() - startTime : 0;
                      const progress = processingProgress.current / processingProgress.total;
                      const estimatedTotal = progress > 0 ? elapsed / progress : 0;
                      const remaining = estimatedTotal - elapsed;

                      const formatTime = (ms: number) => {
                        const seconds = Math.floor(ms / 1000);
                        const minutes = Math.floor(seconds / 60);
                        const hours = Math.floor(minutes / 60);

                        if (hours > 0) {
                          return `${hours}h ${minutes % 60}m ${seconds % 60}s`;
                        } else if (minutes > 0) {
                          return `${minutes}m ${seconds % 60}s`;
                        } else {
                          return `${seconds}s`;
                        }
                      };

                      return (
                        <div className="mt-4 space-y-3">
                          <div className="flex items-center justify-between text-sm font-bold text-slate-600 dark:text-slate-400">
                            <span>Processing pages...</span>
                            <span>{Math.round(progress * 100)}%</span>
                          </div>
                          <div className="w-full h-3 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-orange-500 to-amber-500 transition-all duration-300 ease-out rounded-full"
                              style={{ width: `${progress * 100}%` }}
                            />
                          </div>
                          {/* Timing Information */}
                          <div className="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-500">
                            <span>⏱️ Elapsed: {formatTime(elapsed)}</span>
                            {remaining > 0 && progress > 0.05 && (
                              <span>⏳ Remaining: ~{formatTime(remaining)}</span>
                            )}
                          </div>
                          {/* Cancel Button */}
                          <button
                            onClick={() => {
                              if (abortControllerRef.current) {
                                abortControllerRef.current.abort();
                                setCancelRequested(true);
                              }
                            }}
                            className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 border-2 border-rose-200 dark:border-rose-800 hover:bg-rose-100 dark:hover:bg-rose-900/30 transition-all font-bold text-sm"
                          >
                            <X size={18} />
                            Cancel Operation
                          </button>
                        </div>
                      );
                    })()}

                    {error && (
                      <div className="mt-6 p-4 bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 rounded-2xl flex items-center gap-3 border border-rose-100 font-bold text-sm italic">
                        <AlertCircle size={20} />
                        {error}
                      </div>
                    )}
                  </div>
                </div>

                <div className="bg-slate-50 dark:bg-slate-900/50 p-6 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] font-black uppercase tracking-widest text-slate-400">
                  <div className="flex items-center gap-4">
                    <span className="flex items-center gap-1.5"><Lock size={14} className="text-indigo-500" /> Private Session</span>
                    <span className="hidden sm:inline w-1 h-1 bg-slate-200 dark:bg-slate-700 rounded-full"></span>
                    <span className="flex items-center gap-1.5"><ImageIcon size={14} className="text-emerald-500" /> High Res</span>
                  </div>
                  <span>v1.6.0</span>
                </div>
              </div>
            </div>
          )}


        </div>
      </div >
      {showProtectedModal && (
        <ProtectedDocumentModal
          onClose={() => setShowProtectedModal(false)}
        />
      )}
    </div >
  );
};

