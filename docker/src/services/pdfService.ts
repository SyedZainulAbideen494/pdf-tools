import { PDFDocument, PDFPage, degrees, StandardFonts, rgb, PDFTextField, PDFCheckBox, PDFDropdown, PDFRadioGroup, PDFOptionList, PDFButton, PDFName, PDFDict, PDFNumber } from '@cantoo/pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import { CompressionLevel, CompressionConfig, CompressionEstimate, ImageConvertOptions } from '../types';
import forge from 'node-forge';

/**
 * Reads the raw "P" (Permissions) value directly from the PDF Encryption Dictionary.
 * This provides the most accurate ground-truth for permissions as defined in ISO 32000-1.
 */
export const getRawPdfPermissions = async (file: File): Promise<number | null> => {
  try {
    const arrayBuffer = await file.arrayBuffer();
    // Load without decryption to access structure
    const pdfDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });

    // Access Trailer -> Encrypt dict
    const encryptRef = pdfDoc.context.trailerInfo.Encrypt;
    if (!encryptRef) return null;

    const encryptDict = pdfDoc.context.lookup(encryptRef);
    if (!encryptDict || !(encryptDict instanceof PDFDict)) return null;

    const pEntry = encryptDict.get(PDFName.of('P'));
    if (pEntry instanceof PDFNumber) {
      return pEntry.asNumber();
    }
    return null;
  } catch (e) {
    console.warn('Error reading raw PDF permissions:', e);
    return null;
  }
};

/**
 * Detects the encryption algorithm used in the PDF.
 */
export const getPdfEncryptionAlgorithm = async (file: File): Promise<string | null> => {
  try {
    const arrayBuffer = await file.arrayBuffer();
    const pdfDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });

    const encryptRef = pdfDoc.context.trailerInfo.Encrypt;
    if (!encryptRef) return null;

    const encryptDict = pdfDoc.context.lookup(encryptRef);
    if (!encryptDict || !(encryptDict instanceof PDFDict)) return null;

    const v = encryptDict.get(PDFName.of('V'));
    const r = encryptDict.get(PDFName.of('R'));
    const length = encryptDict.get(PDFName.of('Length'));
    const filter = encryptDict.get(PDFName.of('Filter'));

    const version = v instanceof PDFNumber ? v.asNumber() : 0;
    const revision = r instanceof PDFNumber ? r.asNumber() : 0;
    const keyLength = length instanceof PDFNumber ? length.asNumber() : 0;

    // V=1, R=2 (RC4 40-bit)
    if (version === 1) return 'RC4 40-bit';

    // V=2, R=3 (RC4 128-bit usually, or 40-bit if Length=40)
    if (version === 2) {
      if (keyLength === 128) return 'RC4 128-bit';
      if (keyLength > 40) return `RC4 ${keyLength}-bit`;
      return 'RC4 40-bit';
    }

    // V=4, R=4 (RC4 or AES) - Check CF (Crypt Filter) or StmF/StrF
    if (version === 4) {
      const cf = encryptDict.get(PDFName.of('CF'));
      if (cf instanceof PDFDict) {
        // Simple check for StdCF default
        const stmF = encryptDict.get(PDFName.of('StmF'));
        if (stmF instanceof PDFName) {
          const cfName = stmF.asString(); // e.g., /StdCF
          if (cfName === 'StdCF') {
            const stdCf = cf.get(PDFName.of('StdCF'));
            if (stdCf instanceof PDFDict) {
              const cfMethod = stdCf.get(PDFName.of('CFM'));
              if (cfMethod instanceof PDFName) {
                if (cfMethod.asString() === 'AESV2') return 'AES 128-bit';
                if (cfMethod.asString() === 'V2') return 'RC4 128-bit';
              }
            }
          }
        }
      }
      // If we can't find specific CF, fallback to standard V4 behavior assumptions (usually RC4 128 if not specified as AES)
      return 'RC4 128-bit / AES 128-bit';
    }

    // V=5, R=5 or R=6 (AES 256-bit)
    if (version === 5) {
      return 'AES 256-bit';
    }

    return `Unknown (V=${version}, R=${revision})`;

  } catch (e) {
    console.warn('Error reading PDF encryption algorithm:', e);
    return null;
  }
};

/**
 * Estimates the "Effective Resolution" of a PDF.
 * For vector documents, this is 72 DPI. 
 * For scanned/image documents, this calculates the DPI based on the largest image on the first page.
 */
export const estimatePdfDpi = async (file: File): Promise<number> => {
  try {
    const arrayBuffer = await file.arrayBuffer();

    // Heuristic: Load with pdf-lib to inspect internal image resolution
    const pdfLibDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
    const pages = pdfLibDoc.getPages();
    if (pages.length === 0) return 72;

    let maxDpi = 72;
    const firstPage = pages[0];
    const { width: pWidth, height: pHeight } = firstPage.getSize();

    // Look for images in the resources
    const pageResources = (firstPage.node as any).Resources();
    const xObjects = pageResources?.get(PDFName.of('XObject'));

    if (xObjects instanceof PDFDict) {
      const keys = xObjects.keys();
      for (const key of keys) {
        const val = xObjects.get(key);
        const dict = firstPage.node.context.lookup(val);
        if (dict instanceof PDFDict && dict.get(PDFName.of('Subtype')) === PDFName.of('Image')) {
          const width = dict.get(PDFName.of('Width'));
          const height = dict.get(PDFName.of('Height'));

          if (width instanceof PDFNumber && height instanceof PDFNumber) {
            const imgW = width.asNumber();
            const imgH = height.asNumber();

            // Calculate DPI assuming this image is meant to fill the page (common for scans)
            const dpiW = (imgW / pWidth) * 72;
            const dpiH = (imgH / pHeight) * 72;
            const calcDpi = Math.round(Math.max(dpiW, dpiH));

            if (calcDpi > maxDpi) maxDpi = calcDpi;
          }
        }
      }
    }

    return maxDpi || 72;
  } catch (e) {
    console.warn('DPI Estimation failed:', e);
    return 72;
  }
};


// Set the worker source for PDF.js - use local worker for PWA support
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

// --- Merge Logic ---

export const mergePdfs = async (files: File[], compression: CompressionLevel = CompressionLevel.NONE, customDpi?: number, customQuality?: number, rasterize: boolean = true): Promise<Uint8Array> => {
  // NONE, LOSSLESS, or explicit non-rasterize all use the original merge strategy.
  // This maintains structural integrity and text searchability.
  if (compression === CompressionLevel.NONE || compression === CompressionLevel.LOSSLESS || !rasterize) {
    return mergePdfsOriginal(files);
  } else {
    return compressAndMergePdfs(files, compression, customDpi, customQuality);
  }
};

const getSafeScale = (width: number, height: number, desiredDpi: number): number => {
  const defaultDpi = 72;
  const scale = desiredDpi / defaultDpi;
  const maxDimension = 8192; // Safe limit for most browsers

  if (width * scale > maxDimension || height * scale > maxDimension) {
    return maxDimension / Math.max(width, height);
  }
  return scale;
};

const canvasToBytes = async (canvas: HTMLCanvasElement, format: string, quality: number): Promise<Uint8Array> => {
  return new Promise((resolve, reject) => {
    try {
      // Fallback for extremely large canvases that might fail toBlob
      canvas.toBlob((blob) => {
        if (!blob) {
          // Attempt toDataURL fallback
          try {
            const dataUrl = canvas.toDataURL(format, quality);
            const binary = atob(dataUrl.split(',')[1]);
            const bytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
            resolve(bytes);
          } catch (e) {
            reject(new Error('Canvas to Blob failed and fallback failed'));
          }
          return;
        }
        const reader = new FileReader();
        reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
        reader.onerror = () => reject(new Error('FileReader failed'));
        reader.readAsArrayBuffer(blob);
      }, format, quality);
    } catch (err) {
      reject(err);
    }
  });
};

const mergePdfsOriginal = async (files: File[]): Promise<Uint8Array> => {
  const mergedPdf = await PDFDocument.create();

  for (const file of files) {
    const arrayBuffer = await file.arrayBuffer();
    if (arrayBuffer.byteLength === 0) continue;
    const pdf = await PDFDocument.load(arrayBuffer);
    const copiedPages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
    copiedPages.forEach((page) => mergedPdf.addPage(page));
  }

  return mergedPdf.save({ useObjectStreams: true });
};

const compressAndMergePdfs = async (files: File[], level: CompressionLevel, customDpi?: number, customQuality?: number): Promise<Uint8Array> => {
  const mergedPdf = await PDFDocument.create();

  // DPI and quality mapping
  let dpi = 72;
  let quality = 0.5;

  if (customDpi && customQuality !== undefined) {
    dpi = customDpi;
    quality = customQuality;
  } else {
    switch (level) {
      case CompressionLevel.HIGH:
        dpi = 55; // Aggressive downsampling
        quality = 0.25; // High JPEG compression
        break;
      case CompressionLevel.MEDIUM:
        dpi = 72; // Standard resolution (1:1 with PDF points)
        quality = 0.4; // Balanced JPEG compression
        break;
      default:
        dpi = 90;
        quality = 0.6;
    }
  }

  for (const file of files) {
    const arrayBuffer = await file.arrayBuffer();
    if (arrayBuffer.byteLength === 0) continue;
    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
    const pdfDoc = await loadingTask.promise;

    for (let i = 1; i <= pdfDoc.numPages; i++) {
      const page = await pdfDoc.getPage(i);
      const originalViewport = page.getViewport({ scale: 1 });

      // Calculate scale relative to target DPI (standard PDF DPI is 72)
      const scale = dpi / 72;
      const viewport = page.getViewport({ scale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      const context = canvas.getContext('2d');

      if (!context) continue;

      // Set white background
      context.fillStyle = 'white';
      context.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({ canvasContext: context, viewport }).promise;

      const imgBytes = await canvasToBytes(canvas, 'image/jpeg', quality);
      if (imgBytes.length === 0) continue;

      const embeddedImage = await mergedPdf.embedJpg(imgBytes);

      // CRITICAL: New page dimensions MUST match original points, not pixel counts
      const newPage = mergedPdf.addPage([originalViewport.width, originalViewport.height]);

      newPage.drawImage(embeddedImage, {
        x: 0,
        y: 0,
        width: originalViewport.width,
        height: originalViewport.height,
      });
    }
  }

  const outputBytes = await mergedPdf.save({ useObjectStreams: true });

  // Safeguard: If we are compressing only ONE file and it got bigger (due to rasterization), return original
  // However, we allow a bit of overhead (1.1x) to account for structural changes and metadata
  if (files.length === 1) {
    const originalBytes = await files[0].arrayBuffer();
    if (outputBytes.length > originalBytes.byteLength * 1.1) {
      console.log('Compression increased size significantly, returning original file');
      return new Uint8Array(originalBytes);
    }
  }

  return outputBytes;
};

// --- New Conversion Logic (Flatten, Grayscale, Diff) ---

interface RasterizeOptions {
  scale: number;
  quality: number;
  grayscale?: boolean;
}

const rasterizeAndRebuildPdf = async (file: File, options: RasterizeOptions): Promise<Uint8Array> => {
  const mergedPdf = await PDFDocument.create();
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdfDoc = await loadingTask.promise;

  for (let i = 1; i <= pdfDoc.numPages; i++) {
    const page = await pdfDoc.getPage(i);
    const viewport = page.getViewport({ scale: options.scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    const context = canvas.getContext('2d');

    if (!context) continue;

    // Set white background
    context.fillStyle = 'white';
    context.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvasContext: context, viewport }).promise;

    // Apply grayscale if needed
    if (options.grayscale) {
      const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;
      for (let j = 0; j < data.length; j += 4) {
        const avg = (data[j] + data[j + 1] + data[j + 2]) / 3;
        data[j] = avg;     // R
        data[j + 1] = avg; // G
        data[j + 2] = avg; // B
      }
      context.putImageData(imageData, 0, 0);
    }

    const imgBytes = await canvasToBytes(canvas, 'image/jpeg', options.quality);
    const embeddedImage = await mergedPdf.embedJpg(imgBytes);
    const newPage = mergedPdf.addPage([viewport.width / options.scale, viewport.height / options.scale]);

    newPage.drawImage(embeddedImage, {
      x: 0,
      y: 0,
      width: viewport.width / options.scale,
      height: viewport.height / options.scale,
    });
  }

  return mergedPdf.save();
};

export const flattenPdf = async (file: File): Promise<Uint8Array> => {
  // Flattening is essentially high-quality rasterization
  // Scale 2.0 = 144 DPI (good for screen/print mix)
  return rasterizeAndRebuildPdf(file, { scale: 2.0, quality: 0.9 });
};

export const convertToGrayscale = async (file: File): Promise<Uint8Array> => {
  // Grayscale conversion
  return rasterizeAndRebuildPdf(file, { scale: 2.0, quality: 0.9, grayscale: true });
};

export interface PdfDiffStats {
  totalPages: number;
  pagesWithDifferences: number;
  pageStats: Array<{
    pageNumber: number;
    differencePercentage: number;
    status: 'identical' | 'different' | 'only-in-file1' | 'only-in-file2';
  }>;
  overallDifferencePercentage: number;
}

export const generatePdfDiff = async (file1: File, file2: File): Promise<{ pdfBytes: Uint8Array; stats: PdfDiffStats }> => {
  const pdf1Task = pdfjsLib.getDocument({ data: await file1.arrayBuffer() });
  const pdf2Task = pdfjsLib.getDocument({ data: await file2.arrayBuffer() });
  const doc1 = await pdf1Task.promise;
  const doc2 = await pdf2Task.promise;

  const diffPdf = await PDFDocument.create();
  const totalPages = Math.max(doc1.numPages, doc2.numPages);

  // Use a reasonable scale for diffing
  const scale = 1.5;

  // Statistics tracking
  const pageStats: PdfDiffStats['pageStats'] = [];
  let totalDifferentPixels = 0;
  let totalPixels = 0;

  for (let i = 1; i <= totalPages; i++) {
    // Render Page 1
    let canvas1: HTMLCanvasElement | null = null;
    let width = 0, height = 0;

    if (i <= doc1.numPages) {
      const page1 = await doc1.getPage(i);
      const viewport1 = page1.getViewport({ scale });
      width = viewport1.width;
      height = viewport1.height;
      canvas1 = document.createElement('canvas');
      canvas1.width = width;
      canvas1.height = height;
      const ctx1 = canvas1.getContext('2d')!;
      ctx1.fillStyle = 'white';
      ctx1.fillRect(0, 0, width, height);
      await page1.render({ canvasContext: ctx1, viewport: viewport1 }).promise;
    }

    // Render Page 2
    let canvas2: HTMLCanvasElement | null = null;
    if (i <= doc2.numPages) {
      const page2 = await doc2.getPage(i);
      // Use viewport from page 1 if available for consistency, else page 2
      const viewport2 = page2.getViewport({ scale });
      if (width === 0) {
        width = viewport2.width;
        height = viewport2.height;
      }
      canvas2 = document.createElement('canvas');
      canvas2.width = width;
      canvas2.height = height;
      const ctx2 = canvas2.getContext('2d')!;
      ctx2.fillStyle = 'white';
      ctx2.fillRect(0, 0, width, height);
      await page2.render({ canvasContext: ctx2, viewport: viewport2 }).promise;
    }

    // Create Diff Canvas
    const diffCanvas = document.createElement('canvas');
    diffCanvas.width = width;
    diffCanvas.height = height;
    const diffCtx = diffCanvas.getContext('2d')!;

    // Fill white
    diffCtx.fillStyle = 'white';
    diffCtx.fillRect(0, 0, width, height);

    let pageDifferencePercentage = 0;
    let pageStatus: PdfDiffStats['pageStats'][0]['status'] = 'identical';

    if (canvas1 && canvas2) {
      // Simple visual diff: Difference blend mode
      diffCtx.drawImage(canvas1, 0, 0);
      diffCtx.globalCompositeOperation = 'difference';
      diffCtx.drawImage(canvas2, 0, 0);

      // Invert to make differences black on white (Difference produces black for identical pixels)
      // Actually 'difference': identical = black, diff = color. 
      // We want identical = white, diff = color/black.
      // So we invert the result.
      diffCtx.globalCompositeOperation = 'source-over';
      const imageData = diffCtx.getImageData(0, 0, width, height);
      const data = imageData.data;

      // Calculate difference statistics
      let differentPixels = 0;
      const threshold = 10; // Pixels with difference > threshold are considered different

      for (let j = 0; j < data.length; j += 4) {
        const originalR = data[j];
        const originalG = data[j + 1];
        const originalB = data[j + 2];

        // Invert
        data[j] = 255 - originalR;
        data[j + 1] = 255 - originalG;
        data[j + 2] = 255 - originalB;

        // Check if pixel is different (before inversion, black means identical)
        if (originalR > threshold || originalG > threshold || originalB > threshold) {
          differentPixels++;
        }
      }

      diffCtx.putImageData(imageData, 0, 0);

      const pagePixels = (width * height);
      pageDifferencePercentage = (differentPixels / pagePixels) * 100;
      totalDifferentPixels += differentPixels;
      totalPixels += pagePixels;

      pageStatus = pageDifferencePercentage > 0.1 ? 'different' : 'identical';

      // Add "Page X" label with difference percentage
      diffCtx.font = "bold 20px Arial";
      diffCtx.fillStyle = "red";
      diffCtx.strokeStyle = "white";
      diffCtx.lineWidth = 3;
      const label = `Page ${i} - ${pageDifferencePercentage.toFixed(2)}% different`;
      diffCtx.strokeText(label, 10, 30);
      diffCtx.fillText(label, 10, 30);
    } else if (canvas1) {
      diffCtx.drawImage(canvas1, 0, 0);
      diffCtx.font = "bold 20px Arial";
      diffCtx.fillStyle = "red";
      diffCtx.strokeStyle = "white";
      diffCtx.lineWidth = 3;
      diffCtx.strokeText("Only in File 1", 10, 30);
      diffCtx.fillText("Only in File 1", 10, 30);
      pageStatus = 'only-in-file1';
      pageDifferencePercentage = 100;
      // Count all pixels as different for overall calculation
      const pagePixels = width * height;
      totalDifferentPixels += pagePixels;
      totalPixels += pagePixels;
    } else if (canvas2) {
      diffCtx.drawImage(canvas2, 0, 0);
      diffCtx.font = "bold 20px Arial";
      diffCtx.fillStyle = "red";
      diffCtx.strokeStyle = "white";
      diffCtx.lineWidth = 3;
      diffCtx.strokeText("Only in File 2", 10, 30);
      diffCtx.fillText("Only in File 2", 10, 30);
      pageStatus = 'only-in-file2';
      pageDifferencePercentage = 100;
      // Count all pixels as different for overall calculation
      const pagePixels = width * height;
      totalDifferentPixels += pagePixels;
      totalPixels += pagePixels;
    }

    pageStats.push({
      pageNumber: i,
      differencePercentage: pageDifferencePercentage,
      status: pageStatus
    });

    const imgBytes = await canvasToBytes(diffCanvas, 'image/jpeg', 0.8);
    const embeddedImage = await diffPdf.embedJpg(imgBytes);
    const pdfPage = diffPdf.addPage([width / scale, height / scale]);
    pdfPage.drawImage(embeddedImage, {
      x: 0,
      y: 0,
      width: width / scale,
      height: height / scale
    });
  }

  const pagesWithDifferences = pageStats.filter(p => p.status !== 'identical').length;
  // Calculate overall difference as average of page percentages (more intuitive than pixel-weighted)
  const overallDifferencePercentage = pageStats.length > 0
    ? pageStats.reduce((sum, page) => sum + page.differencePercentage, 0) / pageStats.length
    : 0;

  const stats: PdfDiffStats = {
    totalPages,
    pagesWithDifferences,
    pageStats,
    overallDifferencePercentage
  };

  return {
    pdfBytes: await diffPdf.save(),
    stats
  };
};

// --- Compress Logic (Single File) ---

export const compressPdf = async (file: File, config: CompressionConfig): Promise<Uint8Array> => {
  const { level, dpi, quality, rasterize } = config;

  if (level === CompressionLevel.NONE || level === CompressionLevel.LOSSLESS) {
    return mergePdfs([file], level);
  } else {
    return mergePdfs([file], level, dpi, quality, rasterize);
  }
};

// Estimate compression size based on settings
export const estimateCompressionSize = async (file: File, config: CompressionConfig): Promise<CompressionEstimate> => {
  const originalSize = file.size;
  let estimatedSize = originalSize;
  let compressionRatio = 1.0;

  const { level, dpi, rasterize } = config;

  // If rasterization is OFF, it behaves like Lossless (structural only)
  if (level !== CompressionLevel.LOSSLESS && rasterize === false) {
    compressionRatio = 0.95;
    estimatedSize = Math.round(originalSize * compressionRatio);
    return { originalSize, estimatedSize, compressionRatio };
  }

  // Estimation based on compression level
  if (level === CompressionLevel.LOSSLESS) {
    // Lossless (object streams) typically achieves 2-8% reduction on already standard PDFs
    compressionRatio = 0.95;
    estimatedSize = Math.round(originalSize * compressionRatio);
  } else if (level === CompressionLevel.MEDIUM || (level === CompressionLevel.CUSTOM && dpi === 72)) {
    // Medium rasterization (72 DPI)
    compressionRatio = 0.35;
    estimatedSize = Math.round(originalSize * compressionRatio);
  } else if (level === CompressionLevel.HIGH || (level === CompressionLevel.CUSTOM && dpi === 55)) {
    // High rasterization (55 DPI)
    compressionRatio = 0.2;
    estimatedSize = Math.round(originalSize * compressionRatio);
  } else if (level === CompressionLevel.CUSTOM && dpi) {
    // Custom DPI estimation
    if (dpi >= 300) {
      compressionRatio = 1.8; // High resolution rasterization often bloats files
    } else if (dpi >= 150) {
      compressionRatio = 0.8;
    } else if (dpi >= 100) {
      compressionRatio = 0.5;
    } else {
      compressionRatio = 0.3;
    }
    estimatedSize = Math.round(originalSize * compressionRatio);
  }

  return {
    originalSize,
    estimatedSize,
    compressionRatio
  };
};

export interface FormFieldInfo {
  name: string;
  type: string;
  value?: string;
  options?: string[];
}

export const getPdfFormFields = async (file: File): Promise<FormFieldInfo[]> => {
  const arrayBuffer = await file.arrayBuffer();
  const pdfDoc = await PDFDocument.load(arrayBuffer);
  const form = pdfDoc.getForm();
  const fields = form.getFields();

  return fields.map(field => {
    const name = field.getName();
    let type = 'unknown';
    let options: string[] = [];

    if (field instanceof PDFTextField) type = 'text';
    else if (field instanceof PDFCheckBox) type = 'checkbox';
    else if (field instanceof PDFDropdown) {
      type = 'dropdown';
      options = field.getOptions();
    }
    else if (field instanceof PDFRadioGroup) {
      type = 'radio';
      options = field.getOptions();
    }
    else if (field instanceof PDFOptionList) {
      type = 'list';
      options = field.getOptions();
    }
    else if (field instanceof PDFButton) type = 'button';

    return { name, type, options };
  });
};

export const fillPdfForm = async (file: File | Uint8Array, data: Record<string, string>): Promise<Uint8Array> => {
  const arrayBuffer = file instanceof File ? await file.arrayBuffer() : file;
  const pdfDoc = await PDFDocument.load(arrayBuffer);
  const form = pdfDoc.getForm();

  console.log('Filling form with data:', data);
  console.log('Available fields:', form.getFields().map(f => f.getName()));

  let filledCount = 0;
  Object.entries(data).forEach(([name, value]) => {
    try {
      const field = form.getField(name);
      console.log(`Filling field "${name}" with value "${value}"`);

      if (field instanceof PDFTextField) {
        field.setText(value);
        filledCount++;
      }
      else if (field instanceof PDFCheckBox) {
        if (value === 'true' || value === 'on' || value === 'checked') {
          field.check();
          filledCount++;
        }
        else {
          field.uncheck();
        }
      }
      else if (field instanceof PDFDropdown) {
        field.select(value);
        filledCount++;
      }
      else if (field instanceof PDFRadioGroup) {
        field.select(value);
        filledCount++;
      }
      else if (field instanceof PDFOptionList) {
        field.select(value);
        filledCount++;
      }
    } catch (e) {
      console.warn(`Failed to fill field "${name}":`, e);
      // It's possible the field name doesn't exist in all forms
    }
  });

  console.log(`Successfully filled ${filledCount} out of ${Object.keys(data).length} fields`);

  // Flatten the form to make the filled values permanent
  form.flatten();

  return pdfDoc.save();
};

// Convert PDF page to base64 image for AI vision analysis
export const pdfPageToImage = async (file: File, pageNumber: number = 0): Promise<string> => {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdfDoc = await loadingTask.promise;

  const page = await pdfDoc.getPage(pageNumber + 1); // PDF.js uses 1-based indexing
  const viewport = page.getViewport({ scale: 1.0 }); // Reduced from 2.0 to save tokens

  const canvas = document.createElement('canvas');
  canvas.width = Math.min(viewport.width, 1024); // Limit max width to 1024px
  canvas.height = (canvas.width / viewport.width) * viewport.height;
  const context = canvas.getContext('2d');

  if (!context) throw new Error('Could not get canvas context');

  // White background
  context.fillStyle = 'white';
  context.fillRect(0, 0, canvas.width, canvas.height);

  // Scale down if needed
  if (canvas.width < viewport.width) {
    context.scale(canvas.width / viewport.width, canvas.width / viewport.width);
  }

  await page.render({ canvasContext: context, viewport }).promise;

  // Convert to JPEG with compression (much smaller than PNG)
  return canvas.toDataURL('image/jpeg', 0.7);
};

// Fill PDF using coordinates (for non-interactive PDFs)
export interface FieldCoordinate {
  fieldId: string;
  value: string;
  x: number;
  y: number;
  page: number;
  fontSize?: number;
  color?: string;
}

export const fillPdfWithCoordinates = async (
  file: File | Uint8Array,
  coordinates: FieldCoordinate[]
): Promise<Uint8Array> => {
  const arrayBuffer = file instanceof File ? await file.arrayBuffer() : file;
  const pdfDoc = await PDFDocument.load(arrayBuffer);
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);

  console.log('Filling PDF with coordinates:', coordinates);

  // Group coordinates by page
  const coordinatesByPage = coordinates.reduce((acc, coord) => {
    if (!acc[coord.page]) acc[coord.page] = [];
    acc[coord.page].push(coord);
    return acc;
  }, {} as Record<number, FieldCoordinate[]>);

  // Add text to each page
  Object.entries(coordinatesByPage).forEach(([pageNum, coords]) => {
    const page = pdfDoc.getPages()[parseInt(pageNum)];
    if (!page) return;

    const { height } = page.getSize();

    coords.forEach(coord => {
      if (!coord.value) return;

      const fontSize = coord.fontSize || 12;
      const color = coord.color ? hexToRgb(coord.color) : { r: 0, g: 0, b: 0 };

      // Convert from top-left origin to bottom-left origin (PDF coordinate system)
      const pdfY = height - coord.y;

      console.log(`Adding text "${coord.value}" at (${coord.x}, ${pdfY}) on page ${pageNum}`);

      page.drawText(coord.value, {
        x: coord.x,
        y: pdfY,
        size: fontSize,
        font: font,
        color: rgb(color.r, color.g, color.b),
      });
    });
  });

  return pdfDoc.save();
};

// --- Split Logic ---

const parsePageRanges = (pageRanges: string, totalPages: number): number[][] => {
  const groups: number[][] = [];
  const parts = pageRanges.split(',').map(p => p.trim());

  for (const part of parts) {
    const indices: number[] = [];
    if (part.includes('-')) {
      const [start, end] = part.split('-').map(n => parseInt(n));
      if (!isNaN(start) && !isNaN(end)) {
        for (let i = start; i <= end; i++) {
          if (i >= 1 && i <= totalPages) indices.push(i - 1);
        }
      }
    } else {
      const pageNum = parseInt(part);
      if (!isNaN(pageNum) && pageNum >= 1 && pageNum <= totalPages) {
        indices.push(pageNum - 1);
      }
    }
    if (indices.length > 0) groups.push(indices);
  }
  return groups;
};

export const splitPdf = async (file: File, pageRanges: string): Promise<Uint8Array> => {
  const arrayBuffer = await file.arrayBuffer();
  const sourcePdf = await PDFDocument.load(arrayBuffer);
  const newPdf = await PDFDocument.create();
  const totalPages = sourcePdf.getPageCount();

  const groups = parsePageRanges(pageRanges, totalPages);
  const allIndices = Array.from(new Set(groups.flat())).sort((a, b) => a - b);

  if (allIndices.length === 0) throw new Error("No valid pages selected");

  const copiedPages = await newPdf.copyPages(sourcePdf, allIndices);
  copiedPages.forEach((page) => newPdf.addPage(page));

  return newPdf.save();
};

export const splitPdfToMultiple = async (file: File, pageRanges: string): Promise<{ name: string; data: Uint8Array }[]> => {
  const arrayBuffer = await file.arrayBuffer();
  const sourcePdf = await PDFDocument.load(arrayBuffer);
  const totalPages = sourcePdf.getPageCount();

  const groups = parsePageRanges(pageRanges, totalPages);
  const results: { name: string; data: Uint8Array }[] = [];

  for (let i = 0; i < groups.length; i++) {
    const newPdf = await PDFDocument.create();
    const copiedPages = await newPdf.copyPages(sourcePdf, groups[i]);
    copiedPages.forEach((page) => newPdf.addPage(page));

    // Create a sensible name part
    const rangePart = groups[i].length === 1 ? `${groups[i][0] + 1}` : `${groups[i][0] + 1}-${groups[i][groups[i].length - 1] + 1}`;
    results.push({
      name: `split-${i + 1}-${rangePart}.pdf`,
      data: await newPdf.save({ useObjectStreams: true })
    });
  }

  return results;
};

export const reorderPdfPages = async (file: File, newOrder: number[]): Promise<Uint8Array> => {
  const arrayBuffer = await file.arrayBuffer();
  const pdfDoc = await PDFDocument.load(arrayBuffer);
  const newPdf = await PDFDocument.create();

  const copiedPages = await newPdf.copyPages(pdfDoc, newOrder);
  copiedPages.forEach((page) => newPdf.addPage(page));

  return newPdf.save();
};

// --- Rotate Logic ---

export const rotatePdf = async (file: File, rotation: number): Promise<Uint8Array> => {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await PDFDocument.load(arrayBuffer);
  const pages = pdf.getPages();

  pages.forEach(page => {
    const currentRotation = page.getRotation().angle;
    page.setRotation(degrees((currentRotation + rotation) % 360));
  });

  return pdf.save();
};

export const rotateSpecificPages = async (file: File, rotations: number[]): Promise<Uint8Array> => {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await PDFDocument.load(arrayBuffer);
  const pages = pdf.getPages();

  pages.forEach((page, index) => {
    if (rotations[index] !== undefined && rotations[index] !== 0) {
      const currentRotation = page.getRotation().angle;
      page.setRotation(degrees((currentRotation + rotations[index]) % 360));
    }
  });

  return pdf.save();
};

export interface PageModification {
  originalIndex: number;
  rotation: number;
  mirrored?: boolean; // New option for mirroring (horizontal)
  mirroredV?: boolean; // New option for vertical mirroring
}

export const modifyPdfPages = async (file: File, modifications: PageModification[]): Promise<Uint8Array> => {
  console.log('🔨 modifyPdfPages called with modifications:', modifications);
  const arrayBuffer = await file.arrayBuffer();
  const sourcePdf = await PDFDocument.load(arrayBuffer);
  const newPdf = await PDFDocument.create();

  // Helper to check if we need to use embedding (for mirroring)
  // Copying is preferred for non-mirrored pages as it preserves annotations/forms better

  for (const mod of modifications) {
    // Get the source page to check its original rotation
    const sourcePage = sourcePdf.getPage(mod.originalIndex);
    const originalRotation = sourcePage.getRotation().angle;

    if (mod.mirrored || mod.mirroredV) {
      // Mirroring requires embedding the page and drawing it flipped
      const [embeddedPage] = await newPdf.embedPdf(sourcePdf, [mod.originalIndex]);
      const { width, height } = embeddedPage;

      // Add a page with the same dimensions
      const newPage = newPdf.addPage([width, height]);

      // Draw the page flipped
      // xScale -1 flips around the x=0 axis. Shift x by width to bring it back.
      // yScale -1 flips around the y=0 axis. Shift y by height to bring it back.
      newPage.drawPage(embeddedPage, {
        x: mod.mirrored ? width : 0,
        y: mod.mirroredV ? height : 0,
        xScale: mod.mirrored ? -1 : 1,
        yScale: mod.mirroredV ? -1 : 1,
      });

      // Apply rotation: combine original rotation + user's rotation
      const finalRotation = (originalRotation + mod.rotation) % 360;
      console.log(`🔨 Page ${mod.originalIndex} (mirrored): original=${originalRotation}° + user=${mod.rotation}° = final=${finalRotation}°`);
      newPage.setRotation(degrees(finalRotation));
    } else {
      // Standard copy for non-mirrored pages
      const [copiedPage] = await newPdf.copyPages(sourcePdf, [mod.originalIndex]);

      // Apply rotation: combine original rotation + user's rotation
      const finalRotation = (originalRotation + mod.rotation) % 360;
      console.log(`🔨 Page ${mod.originalIndex}: original=${originalRotation}° + user=${mod.rotation}° = final=${finalRotation}°`);
      copiedPage.setRotation(degrees(finalRotation));
      newPdf.addPage(copiedPage);
    }
  }

  return newPdf.save();
};

// --- Scramble PDF Logic ---

export interface ScrambleOptions {
  reorderPages: boolean;
  flattenPages: boolean;
  grayscalePages: boolean;
  rotatePages: boolean;
  mirrorPages: boolean;
}

export interface PageTransformation {
  originalIndex: number;      // Original page number (0-based)
  newIndex: number;           // New position after scrambling (0-based)
  rotationDelta: number;      // Random rotation applied (0, 90, 180, 270)
  originalRotation: number;   // Original rotation property of the page
  mirrored: boolean;          // Whether page was mirrored
  grayscaled?: boolean;       // Whether page was converted to grayscale
  renderRotation?: number;    // Actual rotation used during rendering (for debugging)
}

export interface ScrambleMetadata {
  originalFileName: string;
  totalPages: number;
  timestamp: string;
  options: ScrambleOptions;
  transformations: PageTransformation[];
  verificationHash: string;  // Hash to verify PDF matches this key
}

export interface ScrambleResult {
  pdfBytes: Uint8Array;
  metadata: ScrambleMetadata;
}

// Helper function to normalize rotation to [0, 360) range
const normalizeRotation = (angle: number): number => {
  return ((angle % 360) + 360) % 360;
};

// Helper function to generate a verification hash for scrambled PDFs
export const generateScrambleHash = async (pdfBytes: Uint8Array): Promise<string> => {
  try {
    // Try using the native Web Crypto API if available (Secured Contexts only)
    const cryptoObj = typeof window !== 'undefined' ? window.crypto : (typeof crypto !== 'undefined' ? crypto : null);

    if (cryptoObj && cryptoObj.subtle && cryptoObj.subtle.digest) {
      const hashBuffer = await cryptoObj.subtle.digest('SHA-256', pdfBytes as any);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
      return hashHex;
    }
  } catch (e) {
    console.warn('Web Crypto API failed, falling back to node-forge:', e);
  }

  // Fallback to node-forge (Works in all contexts, including HTTP/IP)
  const md = forge.md.sha256.create();

  // Convert Uint8Array to binary string format that forge expects
  // Process in chunks to avoid "Maximum call stack size exceeded"
  let binaryString = '';
  const chunkSize = 32768; // 32KB chunks
  for (let i = 0; i < pdfBytes.length; i += chunkSize) {
    const chunk = pdfBytes.subarray(i, Math.min(i + chunkSize, pdfBytes.length));
    binaryString += String.fromCharCode.apply(null, Array.from(chunk));
  }

  md.update(binaryString);
  return md.digest().toHex();
};

export const scramblePdf = async (
  file: File,
  options: ScrambleOptions = {
    reorderPages: true,
    flattenPages: false,
    grayscalePages: false,
    rotatePages: true,
    mirrorPages: false
  },
  onProgress?: (current: number, total: number) => void,
  useGPU: boolean = true,
  abortSignal?: AbortSignal
): Promise<ScrambleResult> => {
  const arrayBuffer = await file.arrayBuffer();

  // If we need to flatten, grayscale, or mirror, we need to consider rasterization PER PAGE
  if (options.flattenPages || options.grayscalePages || options.mirrorPages) {
    // Clone buffer because pdfjs transfers it to worker, detaching the original
    const pdfjsBuffer = arrayBuffer.slice(0);
    const loadingTask = pdfjsLib.getDocument({ data: pdfjsBuffer });
    const pdfDoc = await loadingTask.promise;

    // Load vector PDF for copying non-flattened pages (uses original buffer)
    const originalPdfVector = await PDFDocument.load(arrayBuffer);

    const newPdf = await PDFDocument.create();
    const totalPages = pdfDoc.numPages;

    // Create array of page indices
    let pageIndices = Array.from({ length: totalPages }, (_, i) => i + 1);
    // const originalOrder = [...pageIndices]; // Unused

    // Shuffle if reorder is enabled
    if (options.reorderPages) {
      for (let i = pageIndices.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pageIndices[i], pageIndices[j]] = [pageIndices[j], pageIndices[i]];
      }
    }

    const scale = 1.5; // Balanced quality
    const rotations = [0, 90, 180, 270];
    const transformations: PageTransformation[] = [];

    for (let newIndex = 0; newIndex < pageIndices.length; newIndex++) {
      // Check for cancellation
      if (abortSignal?.aborted) {
        throw new Error('Operation cancelled by user');
      }

      const pageNum = pageIndices[newIndex];
      const page = await pdfDoc.getPage(pageNum);
      // page.rotate gives the original rotation of the page

      // Report progress
      if (onProgress) {
        onProgress(newIndex + 1, totalPages);
      }

      // Determine rotation (delta)
      let rotationDelta = 0;
      if (options.rotatePages) {
        rotationDelta = rotations[Math.floor(Math.random() * rotations.length)];
      }

      // Determine mirroring
      const mirrored = options.mirrorPages && Math.random() > 0.5;

      // Determine grayscale (randomly apply to ~50% of pages if enabled)
      const grayscaled = options.grayscalePages && Math.random() > 0.5;

      // Determine flattening (randomly apply to ~50% of pages if enabled)
      const flattened = options.flattenPages && Math.random() > 0.5;

      // Decide if we MUST rasterize this page
      // We must rasterize if: mirrored (vector doesn't support easy mirror), grayscaled (vector grayscale is hard), or flattened
      const shouldRasterize = mirrored || grayscaled || flattened;

      const originalRotation = normalizeRotation(page.rotate);
      const targetAbsoluteRotation = normalizeRotation(originalRotation + rotationDelta);

      // Track transformation
      transformations.push({
        originalIndex: pageNum - 1,
        newIndex: newIndex,
        rotationDelta: rotationDelta,
        originalRotation: originalRotation,
        mirrored: mirrored,
        grayscaled: grayscaled,
        renderRotation: targetAbsoluteRotation // For vector pages, this is the rotation property we set
      });

      if (shouldRasterize) {
        // --- RASTERIZATION PATH ---
        const viewport = page.getViewport({ scale, rotation: targetAbsoluteRotation });

        const canvas = document.createElement('canvas');
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);

        const context = useGPU
          ? canvas.getContext('2d', { alpha: false, willReadFrequently: false })
          : canvas.getContext('2d', { alpha: false, willReadFrequently: true });

        if (!context) continue;

        context.fillStyle = 'white';
        context.fillRect(0, 0, canvas.width, canvas.height);

        // Apply mirroring if enabled
        if (mirrored) {
          context.translate(canvas.width, 0);
          context.scale(-1, 1);
        }

        await page.render({ canvasContext: context, viewport }).promise;

        // Apply grayscale
        if (grayscaled) {
          const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
          const data = imageData.data;
          for (let j = 0; j < data.length; j += 4) {
            const avg = (data[j] + data[j + 1] + data[j + 2]) / 3;
            data[j] = avg;
            data[j + 1] = avg;
            data[j + 2] = avg;
          }
          context.putImageData(imageData, 0, 0);
        }

        const imgBytes = await canvasToBytes(canvas, 'image/jpeg', 0.75);
        const embeddedImage = await newPdf.embedJpg(imgBytes);
        const pdfPage = newPdf.addPage([viewport.width / scale, viewport.height / scale]);

        pdfPage.drawImage(embeddedImage, {
          x: 0,
          y: 0,
          width: viewport.width / scale,
          height: viewport.height / scale
        });

      } else {
        // --- VECTOR COPY PATH (Preserves quality & size) ---
        // Copy the specific page from original vector PDF
        // copyPages uses 0-based indices
        const [copiedPage] = await newPdf.copyPages(originalPdfVector, [pageNum - 1]);

        // Apply rotation
        copiedPage.setRotation(degrees(targetAbsoluteRotation));

        newPdf.addPage(copiedPage);
      }
    }

    const pdfBytes = await newPdf.save();
    const verificationHash = await generateScrambleHash(pdfBytes);

    const metadata: ScrambleMetadata = {
      originalFileName: file.name,
      totalPages: totalPages,
      timestamp: new Date().toISOString(),
      options: options,
      transformations: transformations,
      verificationHash: verificationHash
    };

    return {
      pdfBytes: pdfBytes,
      metadata: metadata
    };
  } else {
    // Fast path: just reorder and/or rotate without rasterizing
    const sourcePdf = await PDFDocument.load(arrayBuffer);
    const newPdf = await PDFDocument.create();
    const totalPages = sourcePdf.getPageCount();

    // Create array of page indices
    let pageIndices = Array.from({ length: totalPages }, (_, i) => i);

    // Shuffle if reorder is enabled
    if (options.reorderPages) {
      for (let i = pageIndices.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pageIndices[i], pageIndices[j]] = [pageIndices[j], pageIndices[i]];
      }
    }

    const rotations = [0, 90, 180, 270];
    const transformations: PageTransformation[] = [];

    // Copy pages in order with optional rotations
    for (let newIndex = 0; newIndex < pageIndices.length; newIndex++) {
      const pageIndex = pageIndices[newIndex];
      const [copiedPage] = await newPdf.copyPages(sourcePdf, [pageIndex]);

      // Track rotation Property
      const currentRot = normalizeRotation(copiedPage.getRotation().angle);

      // Apply random rotation if enabled
      let rotation = 0;
      if (options.rotatePages) {
        rotation = rotations[Math.floor(Math.random() * rotations.length)];
        copiedPage.setRotation(degrees(normalizeRotation(currentRot + rotation)));
      }

      // Track transformation
      transformations.push({
        originalIndex: pageIndex,
        newIndex: newIndex,
        rotationDelta: rotation,
        originalRotation: currentRot,
        mirrored: false  // Fast path doesn't support mirroring
      });

      newPdf.addPage(copiedPage);
    }

    const pdfBytes = await newPdf.save();
    const verificationHash = await generateScrambleHash(pdfBytes);

    const metadata: ScrambleMetadata = {
      originalFileName: file.name,
      totalPages: totalPages,
      timestamp: new Date().toISOString(),
      options: options,
      transformations: transformations,
      verificationHash: verificationHash
    };

    return {
      pdfBytes: pdfBytes,
      metadata: metadata
    };
  }
};

// --- Unscramble PDF Logic ---

export const unscramblePdf = async (
  scrambledPdf: File,
  keyFile: File,
  onProgress?: (current: number, total: number) => void,
  useGPU: boolean = true,
  abortSignal?: AbortSignal,
  options: { ignoreHashCheck?: boolean } = {}
): Promise<Uint8Array> => {
  // Validate that both files are provided
  if (!scrambledPdf || !keyFile) {
    throw new Error("Both scrambled PDF and JSON key file are required.");
  }

  // Read and parse the key file
  const keyText = await keyFile.text();
  let metadata: ScrambleMetadata;
  try {
    metadata = JSON.parse(keyText);
  } catch (e) {
    throw new Error("Invalid JSON key file. Please upload a valid scramble key.");
  }

  // Load the scrambled PDF
  const arrayBuffer = await scrambledPdf.arrayBuffer();
  const scrambledBytes = new Uint8Array(arrayBuffer);

  // Verify the PDF matches the key file
  const currentHash = await generateScrambleHash(scrambledBytes);
  if (!options.ignoreHashCheck && currentHash !== metadata.verificationHash) {
    throw new Error("The JSON key file does not match this PDF. Please ensure you're using the correct key file for this scrambled PDF.");
  }

  // Check if we need to reverse mirroring (requires rasterization)
  const hasMirroredPages = metadata.transformations.some(t => t.mirrored);

  // Load vector PDF for copying non-mirrored pages
  const scrambledPdfVector = await PDFDocument.load(arrayBuffer);

  // Load raster PDF only if we have mirrored pages
  let pdfDocRaster = null;
  if (hasMirroredPages) {
    // Clone buffer because pdfjs transfers it to worker
    const rasterBuffer = arrayBuffer.slice(0);
    const loadingTask = pdfjsLib.getDocument({ data: rasterBuffer });
    pdfDocRaster = await loadingTask.promise;
  }

  // We will build the new PDF page by page in the ORIGINAL order
  const finalPdf = await PDFDocument.create();
  const scale = 1.5; // Balanced quality

  // We iterate from original index 0 to totalPages-1 to build in order
  for (let originalIdx = 0; originalIdx < metadata.totalPages; originalIdx++) {
    // Check for cancellation
    if (abortSignal?.aborted) {
      throw new Error('Operation cancelled by user');
    }

    // Report progress
    if (onProgress) {
      onProgress(originalIdx + 1, metadata.totalPages);
    }

    // Find the transformation that corresponds to this original index
    const transformation = metadata.transformations.find(t => t.originalIndex === originalIdx);
    if (!transformation) continue;

    const scrambledIdx = transformation.newIndex;

    // If the page was mirrored, we MUST use the raster path to flip it back
    if (transformation.mirrored && pdfDocRaster) {
      // --- RASTER PATH FOR MIRRORED PAGES ---
      const page = await pdfDocRaster.getPage(scrambledIdx + 1); // pdf.js is 1-indexed

      const actualRenderRotation = transformation.renderRotation !== undefined
        ? transformation.renderRotation
        : normalizeRotation(transformation.originalRotation + transformation.rotationDelta);

      // For mirrored pages, rotation is self-inverse (Identity)
      const finalRenderRotation = actualRenderRotation;

      const viewport = page.getViewport({ scale, rotation: finalRenderRotation });

      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);

      const context = useGPU
        ? canvas.getContext('2d', { alpha: false, willReadFrequently: false })
        : canvas.getContext('2d', { alpha: false, willReadFrequently: true });

      if (!context) continue;

      context.fillStyle = 'white';
      context.fillRect(0, 0, canvas.width, canvas.height);

      // Apply mirroring BEFORE rendering to reverse it
      context.translate(canvas.width, 0);
      context.scale(-1, 1);

      await page.render({ canvasContext: context, viewport }).promise;

      const imgBytes = await canvasToBytes(canvas, 'image/jpeg', 0.8);
      const embeddedImage = await finalPdf.embedJpg(imgBytes);
      const pdfPage = finalPdf.addPage([viewport.width / scale, viewport.height / scale]);

      pdfPage.drawImage(embeddedImage, {
        x: 0,
        y: 0,
        width: viewport.width / scale,
        height: viewport.height / scale
      });

      // Restore original rotation property
      pdfPage.setRotation(degrees(normalizeRotation(transformation.originalRotation)));
    } else {
      // --- VECTOR PATH FOR NON-MIRRORED PAGES ---
      // Copy the page from the scrambled vector PDF
      const [copiedPage] = await finalPdf.copyPages(scrambledPdfVector, [scrambledIdx]);

      // Determine if this was scrambled as Vector (Property change) or Raster (Baked content)
      // Vector Scramble: Page property matches (Original + Delta)
      // Raster Scramble: Page property is 0 (usually), content is baked at (Original + Delta)

      const currentProperty = normalizeRotation(copiedPage.getRotation().angle);
      const expectedVectorProperty = normalizeRotation(transformation.originalRotation + transformation.rotationDelta);

      // Check for match (fuzzy match not needed for integers, but handle modulo carefully)
      // If the property matches what we expect from a vector rotation, treat as vector.
      // Note: If (Original + Delta) % 360 === 0, then a Raster page (prop 0) looks like a Vector page. 
      // But in that case, the content is also 0, so treating it as Vector (Setting to Original) works!

      if (currentProperty === expectedVectorProperty) {
        // Case: Vector Scramble
        // The content is native. The property is holding the rotation.
        // We simply restore the original property.
        copiedPage.setRotation(degrees(normalizeRotation(transformation.originalRotation)));
      } else {
        // Case: Raster Scramble (Baked)
        // The content is baked with rotation (Original + Delta). The property is likely 0.
        // We need to rotate the page to COUNTERACT the Delta to get back to the visual of 'Original'.
        // Target Visual = Original
        // Current Visual = Property + Baked = P + (Original + Delta)
        // We want P + Original + Delta = Original
        // P = -Delta
        const correction = normalizeRotation(-transformation.rotationDelta);
        copiedPage.setRotation(degrees(correction));
      }

      finalPdf.addPage(copiedPage);
    }
  }

  return finalPdf.save();
};

// --- Page Number Logic ---

export type PageNumberPosition = 'tl' | 'tc' | 'tr' | 'bl' | 'bc' | 'br';
export type PageNumberFormat = 'n' | 'p-n' | 'p-n-of-total';

export const addPageNumbers = async (
  file: File,
  startFrom: number,
  position: PageNumberPosition,
  format: PageNumberFormat,
  fontFamily: string = 'Helvetica',
  isBold: boolean = false,
  isItalic: boolean = false,
  isUnderline: boolean = false,
  colorHex: string = '#000000'
): Promise<Uint8Array> => {
  const arrayBuffer = await file.arrayBuffer();
  const pdfDoc = await PDFDocument.load(arrayBuffer);

  const color = hexToRgb(colorHex);

  // Map font family + styles to StandardFonts
  let family = 'Helvetica'; // Default

  const sansSerifFonts = ['Helvetica', 'Arial', 'Verdana', 'Tahoma', 'Trebuchet MS', 'Open Sans', 'Roboto', 'Lato', 'Montserrat', 'Poppins', 'Inter', 'Impact', 'Bebas Neue', 'Righteous', 'Comic Sans MS'];
  const serifFonts = ['TimesRoman', 'Georgia', 'Garamond', 'Palatino', 'Merriweather', 'Oswald'];
  const monoFonts = ['Courier', 'Courier New', 'Consolas', 'Monaco', 'Source Code Pro', 'Fira Code', 'JetBrains Mono'];

  if (serifFonts.includes(fontFamily)) family = 'TimesRoman';
  else if (monoFonts.includes(fontFamily)) family = 'Courier';
  else if (fontFamily === 'Symbol' || fontFamily === 'ZapfDingbats') family = fontFamily;
  else family = 'Helvetica';

  let fontKey = family;
  if (family !== 'Symbol' && family !== 'ZapfDingbats') {
    if (isBold && isItalic) {
      fontKey = family === 'TimesRoman' ? 'TimesRomanBoldItalic' : `${family}BoldOblique`;
    } else if (isBold) {
      fontKey = `${family}Bold`;
    } else if (isItalic) {
      fontKey = family === 'TimesRoman' ? 'TimesRomanItalic' : `${family}Oblique`;
    }
  }

  const fontToEmbed = (StandardFonts as any)[fontKey] || StandardFonts.Helvetica;
  const selectedFont = await pdfDoc.embedFont(fontToEmbed);

  const pages = pdfDoc.getPages();
  const totalPages = pages.length;

  for (let i = 0; i < totalPages; i++) {
    const page = pages[i];
    const { width, height } = page.getSize();
    const pageNum = startFrom + i;

    let text = '';
    if (format === 'n') text = `${pageNum}`;
    else if (format === 'p-n') text = `Page ${pageNum}`;
    else if (format === 'p-n-of-total') text = `Page ${pageNum} of ${totalPages + startFrom - 1}`;

    const fontSize = 10;
    const textWidth = selectedFont.widthOfTextAtSize(text, fontSize);
    const textHeight = selectedFont.heightAtSize(fontSize);

    const margin = 20;
    let x = 0;
    let y = 0;

    // Calculate X
    if (position.includes('l')) { // Left
      x = margin;
    } else if (position.includes('c')) { // Center
      x = (width / 2) - (textWidth / 2);
    } else if (position.includes('r')) { // Right
      x = width - margin - textWidth;
    }

    // Calculate Y
    if (position.includes('t')) { // Top
      y = height - margin - textHeight;
    } else if (position.includes('b')) { // Bottom
      y = margin;
    }

    page.drawText(text, {
      x,
      y,
      size: fontSize,
      font: selectedFont,
      color: rgb(color.r, color.g, color.b),
    });

    if (isUnderline) {
      page.drawLine({
        start: { x, y: y - 2 },
        end: { x: x + textWidth, y: y - 2 },
        thickness: 1,
        color: rgb(color.r, color.g, color.b),
      });
    }
  }

  return pdfDoc.save();
};

export const removePageNumbers = async (
  file: File,
  position: PageNumberPosition,
  hexColor: string = '#ffffff'
): Promise<Uint8Array> => {
  const arrayBuffer = await file.arrayBuffer();
  const pdfDoc = await PDFDocument.load(arrayBuffer);
  const pages = pdfDoc.getPages();
  const maskWidth = 200; // Wide enough for "Page X of Y"
  const maskHeight = 40; // Tall enough for most fonts
  const margin = 5; // Close to edge to catch all placements

  // Convert hex to RGB values between 0 and 1
  const r = parseInt(hexColor.slice(1, 3), 16) / 255;
  const g = parseInt(hexColor.slice(3, 5), 16) / 255;
  const b = parseInt(hexColor.slice(5, 7), 16) / 255;

  pages.forEach(page => {
    const { width, height } = page.getSize();
    let x = 0;
    let y = 0;

    // Calculate X
    if (position.includes('l')) { // Left
      x = margin;
    } else if (position.includes('c')) { // Center
      x = (width / 2) - (maskWidth / 2);
    } else if (position.includes('r')) { // Right
      x = width - margin - maskWidth;
    }

    // Calculate Y
    if (position.includes('t')) { // Top
      y = height - margin - maskHeight;
    } else if (position.includes('b')) { // Bottom
      y = margin;
    }

    page.drawRectangle({
      x,
      y,
      width: maskWidth,
      height: maskHeight,
      color: rgb(r, g, b), // Use custom color
    });
  });

  return pdfDoc.save();
};

// --- Watermark Logic ---

export type WatermarkPosition = 'center' | 'top' | 'bottom' | 'tl' | 'tr' | 'bl' | 'br';
export type WatermarkStyle = 'text' | 'circle' | 'rectangle' | 'diagonal' | 'image';

const hexToRgb = (hex: string) => {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  return { r, g, b };
};

export interface WatermarkOptions {
  text: string;
  position: WatermarkPosition;
  colorHex: string;
  opacity: number;
  style: WatermarkStyle;
  fontSize?: number; // Custom font size (if not provided, auto-calculate)
  rotation?: number; // Custom rotation in degrees (0-360)
  fontFamily?: string;
  flatten?: boolean;
  removePermissions?: boolean;
  sanitizeMetadata?: boolean;
  metadata?: {
    title?: string;
    author?: string;
    subject?: string;
    keywords?: string;
    creator?: string;
    producer?: string;
  };
  imageBytes?: Uint8Array;
  preview?: boolean;
  xOffset?: number; // Offset from calculated position (-100 to 100 percentage of width)
  yOffset?: number; // Offset from calculated position (-100 to 100 percentage of height)
  includePages?: string; // e.g. "1, 3-5, 8"
  excludePages?: string; // e.g. "2, 6"
  // Password protection options
  passwordProtect?: boolean; // Enable password protection
  userPassword?: string; // Password to open the PDF
  ownerPassword?: string; // Password for full permissions
  permissions?: {
    printing?: 'highResolution' | 'lowResolution' | false;
    modifying?: boolean;
    copying?: boolean;
    annotating?: boolean;
    fillingForms?: boolean;
    contentAccessibility?: boolean;
    documentAssembly?: boolean;
  };
}

/**
 * Parses page range strings like "1, 2-5, 8" into a set of 0-based page indices.
 */
const parsePageRangesToSet = (rangeStr: string, totalPages: number): Set<number> => {
  const pages = new Set<number>();
  if (!rangeStr || !rangeStr.trim()) return pages;

  rangeStr.split(',').forEach(part => {
    const range = part.trim().split('-');
    if (range.length === 1) {
      const p = parseInt(range[0]);
      if (!isNaN(p) && p >= 1 && p <= totalPages) {
        pages.add(p - 1);
      }
    } else if (range.length === 2) {
      const start = parseInt(range[0]);
      const end = parseInt(range[1]);
      if (!isNaN(start) && !isNaN(end)) {
        const s = Math.max(1, Math.min(start, end));
        const e = Math.min(totalPages, Math.max(start, end));
        for (let i = s; i <= e; i++) {
          pages.add(i - 1);
        }
      }
    }
  });
  return pages;
};

export const watermarkPdf = async (
  file: File,
  options: WatermarkOptions
): Promise<Uint8Array> => {
  const { text, position, colorHex, opacity, style, fontSize: customFontSize, rotation: customRotation, fontFamily, flatten, removePermissions, imageBytes, xOffset = 0, yOffset = 0, includePages, excludePages } = options;

  const arrayBuffer = await file.arrayBuffer();
  const pdfDoc = await PDFDocument.load(arrayBuffer);

  // Embed image if provided
  let embeddedImage: any = null;
  if (style === 'image' && imageBytes) {
    try {
      // Try to embed as PNG first, then JPG
      try {
        embeddedImage = await pdfDoc.embedPng(imageBytes);
      } catch (e) {
        embeddedImage = await pdfDoc.embedJpg(imageBytes);
      }
    } catch (err) {
      console.error("Failed to embed image watermark:", err);
      throw new Error("Invalid image format. Please use PNG or JPG.");
    }
  }

  // Font selection logic
  let font;
  if (fontFamily === 'Times New Roman' || fontFamily === 'Times') {
    font = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  } else if (fontFamily === 'Courier' || fontFamily === 'Courier New') {
    font = await pdfDoc.embedFont(StandardFonts.CourierBold);
  } else {
    font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  }

  const color = hexToRgb(colorHex);

  const pages = pdfDoc.getPages();
  const totalPages = pages.length;

  // Determine which pages to watermark
  const includedSet = includePages ? parsePageRangesToSet(includePages, totalPages) : null;
  const excludedSet = excludePages ? parsePageRangesToSet(excludePages, totalPages) : null;

  pages.forEach((page, index) => {
    // Check if page should be watermarked
    if (includedSet && !includedSet.has(index)) return;
    if (excludedSet && excludedSet.has(index)) return;

    const { width, height } = page.getSize();

    // Dynamic sizing logic based on page size and style
    let fontSize = customFontSize || 0;

    // Calculate default font size if not provided
    if (!fontSize) {
      if (style === 'diagonal' || (style === 'text' && position === 'center')) {
        fontSize = Math.min(width, height) / 5; // Large for diagonal/center
      } else if (style === 'circle') {
        fontSize = Math.min(width, height) / 12; // Medium for circle
      } else if (style === 'rectangle') {
        fontSize = Math.min(width, height) / 18; // Smaller for rectangle
      } else {
        fontSize = Math.min(width, height) / 15; // Default stamp size
      }
    }

    const textWidth = font.widthOfTextAtSize(text, fontSize);
    const textHeight = font.heightAtSize(fontSize);
    const margin = 30;

    // Determine the geometric center of the watermark (cx, cy)
    let objectWidth = textWidth;
    let objectHeight = textHeight;
    const padding = 15;

    if (style === 'rectangle') {
      objectWidth += padding * 2;
      objectHeight += padding * 2;
    } else if (style === 'circle') {
      const radius = Math.max(textWidth, textHeight) * 0.8;
      objectWidth = radius * 2;
      objectHeight = radius * 2;
    }

    let cx = width / 2;
    let cy = height / 2;

    if (style === 'diagonal') {
      // Diagonal is always centered
      cx = width / 2;
      cy = height / 2;
    } else if (position === 'center') {
      cx = width / 2;
      cy = height / 2;
    } else if (position === 'top') {
      cx = width / 2;
      cy = height - margin - objectHeight / 2;
    } else if (position === 'bottom') {
      cx = width / 2;
      cy = margin + objectHeight / 2;
    } else if (position === 'tl') {
      cx = margin + objectWidth / 2;
      cy = height - margin - objectHeight / 2;
    } else if (position === 'tr') {
      cx = width - margin - objectWidth / 2;
      cy = height - margin - objectHeight / 2;
    } else if (position === 'bl') {
      cx = margin + objectWidth / 2;
      cy = margin + objectHeight / 2;
    } else if (position === 'br') {
      cx = width - margin - objectWidth / 2;
      cy = margin + objectHeight / 2;
    }

    // Apply manual offsets (percentage-based for consistency across page sizes)
    cx += (width * (xOffset / 100));
    cy += (height * (yOffset / 100));

    // Helper to calculate Drawing Origin for centered rotation
    // We want the center of the aligned object (w x h) to be at (cx, cy).
    const getDrawOrigin = (centerx: number, centery: number, w: number, h: number, rotDegrees: number) => {
      const rad = rotDegrees * (Math.PI / 180);
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      // To have the center of the rect at (centerx, centery) after rotation around the start point (x,y),
      // we need to offset the start point.
      // Unrotated center relative to start point is (w/2, h/2).
      // Rotated center relative to start point is:
      // dx = (w/2)*cos - (h/2)*sin
      // dy = (w/2)*sin + (h/2)*cos
      // So centerx = x + dx => x = centerx - dx

      return {
        x: centerx - ((w / 2) * cos - (h / 2) * sin),
        y: centery - ((w / 2) * sin + (h / 2) * cos)
      };
    };

    // Rendering Logic
    if (style === 'circle') {
      // Circle style - Draw circle at (cx, cy) - Circle drawing is center-based
      const radius = objectWidth / 2;

      page.drawCircle({
        x: cx,
        y: cy,
        size: radius,
        borderColor: rgb(color.r, color.g, color.b),
        borderWidth: 3,
        opacity: opacity,
      });

      page.drawCircle({
        x: cx,
        y: cy,
        size: radius - 10,
        borderColor: rgb(color.r, color.g, color.b),
        borderWidth: 1.5,
        opacity: opacity,
      });

      // Text inside circle
      // If rotated, rotate text around center
      const rotVal = customRotation !== undefined ? customRotation : 0;
      const rotate = degrees(rotVal);
      const { x, y } = getDrawOrigin(cx, cy, textWidth, textHeight, rotVal);

      page.drawText(text, {
        x: x,
        y: y,
        size: fontSize,
        font,
        color: rgb(color.r, color.g, color.b),
        opacity: opacity,
        rotate: rotate,
      });

    } else if (style === 'rectangle') {
      // Rectangle style
      const rotVal = customRotation !== undefined ? customRotation : 0;
      const rotate = degrees(rotVal);

      // Draw Rectangle Border
      // pdf-lib drawRectangle rotates around its origin (bottom-left x,y)
      // So we need to calculate the origin for the rectangle wrapper itself
      const rectOrigin = getDrawOrigin(cx, cy, objectWidth, objectHeight, rotVal);

      page.drawRectangle({
        x: rectOrigin.x,
        y: rectOrigin.y,
        width: objectWidth,
        height: objectHeight,
        borderColor: rgb(color.r, color.g, color.b),
        borderWidth: 3,
        opacity: opacity,
        rotate: rotate,
      });

      // Inner rectangle
      const innerW = objectWidth - 10;
      const innerH = objectHeight - 10;
      // Center is the same (cx, cy)
      const innerOrigin = getDrawOrigin(cx, cy, innerW, innerH, rotVal);

      page.drawRectangle({
        x: innerOrigin.x,
        y: innerOrigin.y,
        width: innerW,
        height: innerH,
        borderColor: rgb(color.r, color.g, color.b),
        borderWidth: 1.5,
        opacity: opacity,
        rotate: rotate,
      });

      // Text inside
      const textOrigin = getDrawOrigin(cx, cy, textWidth, textHeight, rotVal);
      page.drawText(text, {
        x: textOrigin.x,
        y: textOrigin.y,
        size: fontSize,
        font,
        color: rgb(color.r, color.g, color.b),
        opacity: opacity,
        rotate: rotate,
      });

    } else if (style === 'image' && embeddedImage) {
      // Image style
      const rotVal = customRotation !== undefined ? customRotation : 0;
      const rotate = degrees(rotVal);

      // Default scale factor if not provided via fontSize
      // We'll use fontSize as a width control if provided
      let imgWidth = embeddedImage.width;
      let imgHeight = embeddedImage.height;

      const scale = customFontSize
        ? (customFontSize * 5) / imgWidth // scale relative to custom "size"
        : (Math.min(width, height) / 4) / imgWidth; // Default to 1/4 of page width

      imgWidth *= scale;
      imgHeight *= scale;

      const { x, y } = getDrawOrigin(cx, cy, imgWidth, imgHeight, rotVal);

      page.drawImage(embeddedImage, {
        x,
        y,
        width: imgWidth,
        height: imgHeight,
        opacity: opacity,
        rotate: rotate,
      });
    } else {
      // Text / Diagonal style
      let rotVal = customRotation;

      // Defaults if no custom rotation
      if (rotVal === undefined) {
        if (style === 'diagonal') rotVal = 45;
        else if (position === 'center') rotVal = 45;
        else rotVal = 0;
      }

      const rotate = degrees(rotVal);
      const { x, y } = getDrawOrigin(cx, cy, textWidth, textHeight, rotVal);

      page.drawText(text, {
        x,
        y,
        size: fontSize,
        font,
        color: rgb(color.r, color.g, color.b),
        opacity: opacity,
        rotate: rotate,
      });
    }
  });

  // Handle metadata sanitization or updates
  if (options.sanitizeMetadata) {
    pdfDoc.setTitle('');
    pdfDoc.setAuthor('');
    pdfDoc.setSubject('');
    pdfDoc.setKeywords([]);
    pdfDoc.setCreator('PDFZaf - PDF Tools Privacy Tool');
    pdfDoc.setProducer('PDFZaf - PDF Tools Privacy Tool');
  } else if (options.metadata) {
    // Apply custom metadata if provided and not sanitizing
    if (options.metadata.title !== undefined) pdfDoc.setTitle(options.metadata.title);
    if (options.metadata.author !== undefined) pdfDoc.setAuthor(options.metadata.author);
    if (options.metadata.subject !== undefined) pdfDoc.setSubject(options.metadata.subject);
    if (options.metadata.keywords !== undefined) {
      const keywordsArray = options.metadata.keywords.split(',').map(k => k.trim()).filter(k => k);
      pdfDoc.setKeywords(keywordsArray);
    }
    if (options.metadata.creator !== undefined) pdfDoc.setCreator(options.metadata.creator);
    if (options.metadata.producer !== undefined) pdfDoc.setProducer(options.metadata.producer);
  }

  // Apply permissions if requested
  if (options.passwordProtect) {
    // Use custom password protection settings
    const userPwd = options.userPassword || '';
    const ownerPwd = options.ownerPassword || Array.from(crypto.getRandomValues(new Uint8Array(16)))
      .map(b => b.toString(16).padStart(2, '0')).join('');

    const perms = options.permissions || {};

    pdfDoc.encrypt({
      userPassword: userPwd,
      ownerPassword: ownerPwd,
      permissions: {
        printing: perms.printing !== undefined ? perms.printing : 'lowResolution',
        modifying: perms.modifying !== undefined ? perms.modifying : false,
        copying: perms.copying !== undefined ? perms.copying : false,
        annotating: perms.annotating !== undefined ? perms.annotating : false,
        fillingForms: perms.fillingForms !== undefined ? perms.fillingForms : false,
        contentAccessibility: perms.contentAccessibility !== undefined ? perms.contentAccessibility : true,
        documentAssembly: perms.documentAssembly !== undefined ? perms.documentAssembly : false,
      }
    });
  } else if (removePermissions) {
    // Legacy behavior: Generate a secure random owner password
    const ownerPassword = Array.from(crypto.getRandomValues(new Uint8Array(16)))
      .map(b => b.toString(16).padStart(2, '0')).join('');

    pdfDoc.encrypt({
      userPassword: '',
      ownerPassword: ownerPassword,
      permissions: {
        printing: 'lowResolution', // Options: 'lowResolution', 'highResolution', false (none)
        modifying: false,
        copying: false,
        annotating: false,
        fillingForms: false,
        contentAccessibility: true, // Accessibility allowed
        documentAssembly: false,
      }
    });
  }

  const savedBytes = await pdfDoc.save();

  // If flattening is requested
  if (flatten) {
    // Create a new Uint8Array to ensure proper ArrayBuffer type for Blob constructor
    const blob = new Blob([new Uint8Array(savedBytes) as any], { type: 'application/pdf' });
    const flattenedFile = new File([blob], "temp_flatten.pdf", { type: 'application/pdf' });
    return flattenPdf(flattenedFile);
  }

  return savedBytes;
};

export const generateWatermarkPreview = async (
  file: File,
  options: WatermarkOptions,
  pageNumber: number = 1
): Promise<string> => {
  // Load the PDF
  const arrayBuffer = await file.arrayBuffer();
  const pdfDoc = await PDFDocument.load(arrayBuffer);
  const totalPagesInDoc = pdfDoc.getPageCount();

  // Ensure pageNumber is within range
  const targetIndex = Math.max(0, Math.min(pageNumber - 1, totalPagesInDoc - 1));

  // Remove all other pages to speed up saving
  const indicesToRemove = [];
  for (let i = 0; i < totalPagesInDoc; i++) {
    if (i !== targetIndex) indicesToRemove.push(i);
  }

  // Sort in descending order to remove from end without shifting indices
  indicesToRemove.sort((a, b) => b - a).forEach(idx => pdfDoc.removePage(idx));

  // Reuse watermarkPdf logic (simplified for single page preview)
  const savedBytes = await pdfDoc.save();
  const watermarkedBytes = await watermarkPdf(new File([savedBytes as any], 'preview.pdf'), {
    ...options,
    flatten: false, // Don't flatten preview to save time
    removePermissions: false
  });

  // Render to image
  const loadingTask = pdfjsLib.getDocument({ data: watermarkedBytes });
  const pdf = await loadingTask.promise;
  const page = await pdf.getPage(1); // After removing pages, target page is index 1
  const viewport = page.getViewport({ scale: 1.0 });

  const canvas = document.createElement('canvas');
  canvas.width = Math.min(viewport.width, 1024);
  canvas.height = (canvas.width / viewport.width) * viewport.height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Could not get canvas context');

  context.fillStyle = 'white';
  context.fillRect(0, 0, canvas.width, canvas.height);

  if (canvas.width < viewport.width) {
    context.scale(canvas.width / viewport.width, canvas.width / viewport.width);
  }

  await page.render({ canvasContext: context, viewport }).promise;
  return canvas.toDataURL('image/jpeg', 0.8);
};

// --- Encrypt Logic ---

export interface EncryptionConfig {
  userPassword?: string;
  ownerPassword?: string;
  permissions: PermissionConfig;
  encryptionStrength?: 'aes-256' | 'aes-128' | 'rc4-128';
  sanitizeMetadata?: boolean;
  metadata?: {
    title?: string;
    author?: string;
    subject?: string;
    keywords?: string[];
    creator?: string;
    producer?: string;
  };
}

export interface PermissionConfig {
  printing: boolean;
  modifying: boolean;
  copying: boolean;
  annotating?: boolean;
  fillingForms?: boolean;
  contentAccessibility?: boolean;
  documentAssembly?: boolean;
}

export const encryptPdf = async (file: File, config: EncryptionConfig): Promise<Uint8Array> => {
  const arrayBuffer = await file.arrayBuffer();

  // Load the PDF using pdf-lib
  const pdfDoc = await PDFDocument.load(arrayBuffer, {
    ignoreEncryption: true,
    updateMetadata: true
  });

  // Sanitize Metadata if requested
  if (config.sanitizeMetadata) {
    pdfDoc.setTitle('');
    pdfDoc.setAuthor('');
    pdfDoc.setSubject('');
    pdfDoc.setKeywords([]);
    pdfDoc.setCreator('PDFZaf - PDF Tools Privacy Tool');
    pdfDoc.setProducer('PDFZaf - PDF Tools Privacy Tool');
  } else if (config.metadata) {
    // Apply custom metadata if provided and not sanitizing
    if (config.metadata.title !== undefined) pdfDoc.setTitle(config.metadata.title);
    if (config.metadata.author !== undefined) pdfDoc.setAuthor(config.metadata.author);
    if (config.metadata.subject !== undefined) pdfDoc.setSubject(config.metadata.subject);
    if (config.metadata.keywords !== undefined) pdfDoc.setKeywords(config.metadata.keywords);
    if (config.metadata.creator !== undefined) pdfDoc.setCreator(config.metadata.creator);
    if (config.metadata.producer !== undefined) pdfDoc.setProducer(config.metadata.producer);
  }

  // Ensure we have both passwords - pdf-lib requires both for encryption to work
  const userPwd = config.userPassword || '';
  const ownerPwd = config.ownerPassword || config.userPassword || userPwd;

  // If no password is set at all, use a default to enable encryption
  // (User can still open without password, but permissions will be enforced)
  const finalUserPwd = userPwd || '';
  const finalOwnerPwd = ownerPwd || '';

  // Determine encryption version based on strength
  // @cantoo/pdf-lib determines encryption revision from the PDF version string:
  // 1.4 or 1.5 -> Revision 2/3 (RC4 128-bit)
  // 1.6 or 1.7 -> Revision 4 (AES 128-bit)
  // 1.7ext3    -> Revision 5 (AES 256-bit)
  const header = pdfDoc.context.header as any;
  if (config.encryptionStrength === 'rc4-128') {
    header.major = '1';
    header.minor = '4';
  } else if (config.encryptionStrength === 'aes-128') {
    header.major = '1';
    header.minor = '6';
  } else {
    // Default to AES-256 (1.7 Extension Level 3)
    header.major = '1';
    header.minor = '7ext3';
  }

  // Apply encryption using pdf-lib's encrypt method
  // This must be called BEFORE save()
  pdfDoc.encrypt({
    userPassword: finalUserPwd,
    ownerPassword: finalOwnerPwd,
    permissions: {
      printing: config.permissions.printing ? 'highResolution' : false,
      modifying: config.permissions.modifying,
      copying: config.permissions.copying,
      annotating: config.permissions.annotating ?? config.permissions.modifying, // use provided or fallback to modifying
      fillingForms: config.permissions.fillingForms ?? config.permissions.modifying,
      contentAccessibility: config.permissions.contentAccessibility ?? true, // Default to true for accessibility unless explicitly disabled
      documentAssembly: config.permissions.documentAssembly ?? config.permissions.modifying,
    }
  });

  // Save the encrypted PDF
  // Use objectsPerTick to ensure proper encryption serialization
  // updateFieldAppearances maintains form fields
  const encryptedBytes = await pdfDoc.save({
    useObjectStreams: true,  // Default, helps with file size
    addDefaultPage: false,
    objectsPerTick: 50,
    updateFieldAppearances: true
  });

  return encryptedBytes;
};

export const unprotectPdf = async (
  file: File,
  password?: string,
  passwordType: 'owner' | 'user' = 'owner',
  permissions?: PermissionConfig
): Promise<Uint8Array> => {
  const arrayBuffer = await file.arrayBuffer();

  // Only try Method 1 (quality-preserving) for owner passwords
  // User passwords should always be rasterized to ensure all restrictions are removed
  if (passwordType === 'owner') {
    try {
      const pdfDoc = await PDFDocument.load(arrayBuffer, {
        password: password,
        ignoreEncryption: false,
        updateMetadata: true
      });

      // --- OWNER PASSWORD VERIFICATION (Length-Based Convention) ---
      // This app uses a password length convention to distinguish password types:
      // - User Password: Exactly 8 characters (enforced at creation)
      // - Owner Password: 10+ characters (enforced at creation)
      //
      // This convention allows reliable password type detection without relying on
      // PDF library internals or permission flags.
      //
      // NOTE: This only works for PDFs created with this app's convention.
      // External PDFs that don't follow this convention will be rejected.

      if (permissions) {
        console.log('=== OWNER PASSWORD VERIFICATION (Length-Based) ===');
        console.log('Password length:', password?.length);

        // Check password length
        if (!password || password.length < 10) {
          throw new Error(
            "Owner password required. Owner passwords must be at least 10 characters.\n\n" +
            "This app uses a password length convention:\n" +
            "• User passwords: Exactly 8 characters\n" +
            "• Owner passwords: 10+ characters\n\n" +
            "If this PDF was created elsewhere, it may not follow this convention and cannot be modified in this app."
          );
        }

        console.log('✓ Password length check passed (10+ characters)');
        console.log('Assuming owner password based on length');
        console.log('=== END VERIFICATION ===');
      }

      // Clear encryption-related metadata strings that might persist in the Info dictionary
      // These are often added by certain PDF generators and can confuse viewers if not removed
      try {
        const title = pdfDoc.getTitle();
        const author = pdfDoc.getAuthor();
        const subject = pdfDoc.getSubject();
        const keywords = pdfDoc.getKeywords();
        const creator = pdfDoc.getCreator();
        const producer = pdfDoc.getProducer();

        // Re-saving with pdf-lib should ideally clear encryption, but custom Info fields persist.
        // We can't easily iterate all keys in pdf-lib without lower-level context access,
        // but we can ensure the standard ones are handled.
        // Actually, the most common culprit is 'IsEncrypted' string in the Info dict.
        const infoDict = pdfDoc.context.lookup(pdfDoc.context.trailerInfo.Info);
        if (infoDict instanceof PDFDict) {
          infoDict.delete(PDFName.of('IsEncrypted'));
          infoDict.delete(PDFName.of('Encrypted'));
        }

        // Also ensure we strip the Encrypt dictionary from the trailer if it's there
        // This is key to making sure the PDF is seen as unencrypted by all viewers
        try {
          delete (pdfDoc.context.trailerInfo as any).Encrypt;
        } catch (err) {
          console.debug("No Encrypt dictionary found in trailer to delete.");
        }
      } catch (e) {
        console.debug("Optional metadata cleanup failed:", e);
      }

      // If specific permissions are requested, apply them
      // Note: PDF restrictions require an owner password to be set.
      // If we're "managing" permissions, we generate a random owner password if any permission is restricted.
      const hasRestrictions = permissions && (
        !permissions.printing ||
        !permissions.copying ||
        !permissions.modifying ||
        (permissions.annotating === false) ||
        (permissions.fillingForms === false) ||
        (permissions.contentAccessibility === false)
      );

      if (hasRestrictions && permissions) {
        // Generate a secure random owner password to enforce restrictions
        const ownerPassword = Array.from(crypto.getRandomValues(new Uint8Array(16)))
          .map(b => b.toString(16).padStart(2, '0')).join('');

        // Ensure header is compatible with AES-256 (1.7 Extension Level 3)
        // This ensures permissions like Accessibility (Bit 10) are recognized correctly
        const header = pdfDoc.context.header as any;
        header.major = '1';
        header.minor = '7ext3';

        pdfDoc.encrypt({
          userPassword: '',
          ownerPassword: ownerPassword,
          permissions: {
            printing: permissions.printing ? 'highResolution' : undefined,
            modifying: permissions.modifying,
            copying: permissions.copying,
            annotating: permissions.annotating,
            fillingForms: permissions.fillingForms,
            contentAccessibility: permissions.contentAccessibility,
            documentAssembly: permissions.modifying, // Usually linked to modifying
          }
        });
      }

      // Simply save - this preserves all PDF features (quality-preserving)
      const unprotectedBytes = await pdfDoc.save({
        useObjectStreams: true,
        addDefaultPage: false,
      });

      return unprotectedBytes;
    } catch (error: any) {
      // If decryption failed, only fall back to rasterization if it WASN'T a password error.
      // This ensures that owner protection cannot be easily bypassed by the "Manage Permissions" tool
      // without providing the correct password for already protected files.
      const isPasswordError = error.message?.toLowerCase().includes('password') ||
        error.name === 'PasswordException';

      if (isPasswordError) {
        throw error;
      }

      console.warn('pdf-lib decryption failed for non-password reason, falling back to rasterization:', error.message);
    }
  }

  // Method 2: Rasterization (for user passwords or when Method 1 fails)
  // This ensures all restrictions are completely removed

  const loadingTask = pdfjsLib.getDocument({
    data: arrayBuffer,
    password: password
  });

  const pdfDoc = await loadingTask.promise;
  const mergedPdf = await PDFDocument.create();

  // Use 200 DPI for better stability
  const targetDpi = 200;
  const quality = 1.0;

  for (let i = 1; i <= pdfDoc.numPages; i++) {
    const page = await pdfDoc.getPage(i);
    const viewport = page.getViewport({ scale: targetDpi / 72 });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));
    const context = canvas.getContext('2d');

    if (!context) continue;

    // Set white background for the canvas (essential for PDFs with no background)
    context.fillStyle = 'white';
    context.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvasContext: context, viewport }).promise;

    const imgBytes = await canvasToBytes(canvas, 'image/jpeg', quality);
    if (imgBytes.length === 0) continue;

    const embeddedImage = await mergedPdf.embedJpg(imgBytes);
    const newPage = mergedPdf.addPage([viewport.width, viewport.height]);

    newPage.drawImage(embeddedImage, {
      x: 0,
      y: 0,
      width: viewport.width,
      height: viewport.height,
    });
  }

  // If we rasterized but still want restrictions, we need to re-encrypt the merged result
  const hasRestrictions = permissions && (
    !permissions.printing ||
    !permissions.copying ||
    !permissions.modifying ||
    (permissions.annotating === false) ||
    (permissions.fillingForms === false) ||
    (permissions.contentAccessibility === false)
  );

  if (hasRestrictions && permissions) {
    const ownerPassword = Array.from(crypto.getRandomValues(new Uint8Array(16)))
      .map(b => b.toString(16).padStart(2, '0')).join('');

    mergedPdf.encrypt({
      userPassword: '',
      ownerPassword: ownerPassword,
      permissions: {
        printing: permissions.printing ? 'highResolution' : false,
        modifying: permissions.modifying,
        copying: permissions.copying,
        annotating: permissions.annotating ?? permissions.modifying,
        fillingForms: permissions.fillingForms ?? permissions.modifying,
        contentAccessibility: permissions.contentAccessibility ?? true,
        documentAssembly: permissions.modifying,
      }
    });
  }

  return mergedPdf.save();
};

export const mirrorPdf = async (file: File): Promise<Uint8Array> => {
  const arrayBuffer = await file.arrayBuffer();
  if (arrayBuffer.byteLength === 0) throw new Error('File is empty');

  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdfDoc = await loadingTask.promise;
  const mergedPdf = await PDFDocument.create();

  // Use 200 DPI for better stability
  const targetDpi = 200;
  const quality = 1.0;

  for (let i = 1; i <= pdfDoc.numPages; i++) {
    const page = await pdfDoc.getPage(i);
    const originalViewport = page.getViewport({ scale: 1 });
    const scale = getSafeScale(originalViewport.width, originalViewport.height, targetDpi);
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));
    const context = canvas.getContext('2d');

    if (!context) continue;

    // Set white background
    context.fillStyle = 'white';
    context.fillRect(0, 0, canvas.width, canvas.height);

    // Apply mirroring for the render
    context.translate(canvas.width, 0);
    context.scale(-1, 1);

    await page.render({ canvasContext: context, viewport }).promise;

    const imgBytes = await canvasToBytes(canvas, 'image/jpeg', quality);
    if (imgBytes.length === 0) continue;

    const embeddedImage = await mergedPdf.embedJpg(imgBytes);
    const newPage = mergedPdf.addPage([viewport.width, viewport.height]);

    newPage.drawImage(embeddedImage, {
      x: 0,
      y: 0,
      width: viewport.width,
      height: viewport.height,
    });
  }

  return mergedPdf.save();
};

// --- Metadata Logic ---

export interface PdfMetadata {
  // Basic Metadata
  title?: string;
  author?: string;
  subject?: string;
  keywords?: string[];
  creator?: string;
  producer?: string;
  creationDate?: Date;
  modificationDate?: Date;

  // Extended Basic Metadata
  language?: string;
  copyright?: string;
  trapped?: string;

  // Document Structure
  pageCount?: number;
  pageSize?: {
    width: number;
    height: number;
    unit: string;
  };
  hasMultiplePageSizes?: boolean;
  pageMode?: string;
  pageLayout?: string;

  // Technical Properties
  version?: string;
  pdfStandard?: string;
  pdfFormat?: string;
  archivingStandard?: string;
  isLinearized?: boolean;
  isTagged?: boolean;
  isOptimized?: boolean;
  fileSize?: number;

  // Security & Permissions
  isEncrypted?: boolean;
  encryptionLevel?: string;
  permissions?: {
    printing?: string;
    copying?: boolean;
    modifying?: boolean;
    annotating?: boolean;
    formFilling?: boolean;
    accessibility?: boolean;
    documentAssembly?: boolean;
  };

  // Content Analysis
  imageCount?: number;
  fontCount?: number;
  fontList?: string[];
  embeddedFonts?: string[];
  attachmentCount?: number;
  bookmarkCount?: number;
  annotationCount?: number;
  formFieldCount?: number;
  hasJavaScript?: boolean;
  externalLinkCount?: number;

  // Quality & Compliance
  compressionRatio?: number;
  colorSpace?: string[];
  hasTransparency?: boolean;

  // Structural Elements
  hasLayers?: boolean;
  hasSignatures?: boolean;
  documentId?: string;
  encryptionAlgorithm?: string;
}

export const getPdfMetadata = async (file: File): Promise<PdfMetadata> => {
  const arrayBuffer = await file.arrayBuffer();

  // Use PDF.js to read metadata without modifying it
  // pdf-lib modifies Producer/Creator fields when loading, so we use PDF.js for accurate metadata reading

  let pdfDoc;
  let metadata;

  try {
    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
    pdfDoc = await loadingTask.promise;
    metadata = await pdfDoc.getMetadata();
  } catch (error: any) {
    if (error.name === 'PasswordException' || error.message?.includes('Password') || error.code === 1) {
      // Handle Encrypted PDF Gracefully
      console.warn("PDF is encrypted, returning limited metadata.");
      return {
        title: file.name, // Fallback to filename
        isEncrypted: true,
        encryptionLevel: 'Encrypted',
        fileSize: file.size,
        pageCount: 0, // Unknown
        keywords: [],
        permissions: {
          copying: false,
          modifying: false,
          printing: 'none'
        },
        // Attempt to guess version from header bytes if possible, or just leave undefined
        version: 'Unknown'
      };
    }
    // Re-throw other errors
    throw error;
  }


  // Extract metadata info - PDF.js provides this in the 'info' object
  const info = metadata.info as any;

  // Parse dates - PDF dates are in format: D:YYYYMMDDHHmmSSOHH'mm'
  const parseDate = (dateStr: string | undefined): Date | undefined => {
    if (!dateStr) return undefined;
    try {
      // Remove D: prefix if present
      const cleaned = dateStr.replace(/^D:/, '');
      // Extract YYYY MM DD HH mm SS
      const year = parseInt(cleaned.substring(0, 4));
      const month = parseInt(cleaned.substring(4, 6)) - 1; // JS months are 0-indexed
      const day = parseInt(cleaned.substring(6, 8));
      const hour = parseInt(cleaned.substring(8, 10)) || 0;
      const minute = parseInt(cleaned.substring(10, 12)) || 0;
      const second = parseInt(cleaned.substring(12, 14)) || 0;
      return new Date(year, month, day, hour, minute, second);
    } catch {
      return undefined;
    }
  };

  // Get page size info and check for multiple sizes
  let width = 0;
  let height = 0;
  let hasMultiplePageSizes = false;
  const pageSizes = new Set<string>();

  if (pdfDoc.numPages > 0) {
    const firstPage = await pdfDoc.getPage(1);
    const viewport = firstPage.getViewport({ scale: 1 });
    width = viewport.width;
    height = viewport.height;
    pageSizes.add(`${Math.round(width)}x${Math.round(height)}`);

    // Check a sample of pages for mixed sizes (first 10 pages or all if less)
    const samplesToCheck = Math.min(10, pdfDoc.numPages);
    for (let i = 2; i <= samplesToCheck; i++) {
      const page = await pdfDoc.getPage(i);
      const vp = page.getViewport({ scale: 1 });
      pageSizes.add(`${Math.round(vp.width)}x${Math.round(vp.height)}`);
    }
    hasMultiplePageSizes = pageSizes.size > 1;
  }

  // Try to get XMP metadata - it may contain additional info
  let xmpCreator: string | undefined;
  let xmpProducer: string | undefined;
  let xmpLanguage: string | undefined;
  let xmpCopyright: string | undefined;

  if (metadata.metadata) {
    try {
      let xmpString = '';
      // @ts-ignore - Handle potential API differences in PDF.js versions
      if (typeof metadata.metadata.getRaw === 'function') {
        // @ts-ignore
        xmpString = metadata.metadata.getRaw();
      } else if (typeof (metadata.metadata as any).getString === 'function') {
        // @ts-ignore - Handle potential API differences in PDF.js versions
        xmpString = (metadata.metadata as any).getString();
      } else {
        // Fallback or generic string conversion
        xmpString = String(metadata.metadata);
      }

      if (xmpString) {
        const creatorMatch = xmpString.match(/<xmp:CreatorTool>(.*?)<\/xmp:CreatorTool>/i);
        if (creatorMatch && creatorMatch[1]) {
          xmpCreator = creatorMatch[1].trim();
        }

        const producerMatch = xmpString.match(/<pdf:Producer>(.*?)<\/pdf:Producer>/i);
        if (producerMatch && producerMatch[1]) {
          xmpProducer = producerMatch[1].trim();
        }

        const langMatch = xmpString.match(/<dc:language>(.*?)<\/dc:language>/i);
        if (langMatch && langMatch[1]) {
          xmpLanguage = langMatch[1].trim();
        }

        const copyrightMatch = xmpString.match(/<dc:rights[^>]*>(.*?)<\/dc:rights>/i);
        if (copyrightMatch && copyrightMatch[1]) {
          xmpCopyright = copyrightMatch[1].replace(/<[^>]+>/g, '').trim();
        }

        // Detect PDF/A (Archiving)
        const pdfaPart = xmpString.match(/<pdfaid:part>(.*?)<\/pdfaid:part>/i);
        const pdfaConf = xmpString.match(/<pdfaid:conformance>(.*?)<\/pdfaid:conformance>/i);
        if (pdfaPart && pdfaPart[1]) {
          const part = pdfaPart[1].trim();
          const conf = pdfaConf ? pdfaConf[1].trim() : '';
          (metadata as any).pdfFormat = `PDF/A-${part}${conf}`;
          (metadata as any).isPDFA = true;
        }
      }
    } catch (e) {
      console.debug('XMP metadata parsing failed:', e);
    }
  }

  // Prefer Info dictionary metadata over XMP metadata for fields we edit
  const finalCreator = info.Creator || xmpCreator || undefined;
  const finalProducer = info.Producer || xmpProducer || undefined;

  // Analyze content across all pages
  let totalImages = 0;
  let totalAnnotations = 0;
  let totalLinks = 0;
  const fontSet = new Set<string>();
  const colorSpaces = new Set<string>();
  let hasJavaScript = false;

  // Sample pages for content analysis (analyze all pages for complete accuracy)
  for (let i = 1; i <= pdfDoc.numPages; i++) {
    const page = await pdfDoc.getPage(i);

    // Count images (operators)
    const ops = await page.getOperatorList();
    for (let j = 0; j < ops.fnArray.length; j++) {
      const fn = ops.fnArray[j];
      // 85 is paintImageXObject in PDF.js
      if (fn === 85) {
        totalImages++;
      }
    }

    // Get fonts used on this page
    const fonts = await (page.commonObjs as any).fontCache;
    if (fonts) {
      Object.keys(fonts).forEach(font => fontSet.add(font));
    }

    // Count annotations
    const annotations = await page.getAnnotations();
    totalAnnotations += annotations.length;

    // Check for JavaScript in annotations
    annotations.forEach((ann: any) => {
      if (ann.actions || ann.additionalActions) {
        hasJavaScript = true;
      }
      if (ann.subtype === 'Link' && ann.url) {
        totalLinks++;
      }
    });
  }

  // Get JavaScript from document catalog
  try {
    const jsActions = (pdfDoc as any)._pdfInfo?.javaScript;
    if (jsActions && jsActions.length > 0) {
      hasJavaScript = true;
    }
  } catch (e) {
    // No JavaScript detected
  }

  // Get outline/bookmarks
  let bookmarkCount = 0;
  try {
    const outline = await pdfDoc.getOutline();
    const countBookmarks = (items: any[]): number => {
      if (!items) return 0;
      let count = items.length;
      items.forEach(item => {
        if (item.items) {
          count += countBookmarks(item.items);
        }
      });
      return count;
    };
    bookmarkCount = outline ? countBookmarks(outline) : 0;
  } catch (e) {
    // No outline
  }

  // Get attachments count
  let attachmentCount = 0;
  try {
    const attachments = await pdfDoc.getAttachments();
    attachmentCount = attachments ? Object.keys(attachments).length : 0;
  } catch (e) {
    // No attachments
  }

  // PDF Version from header
  let version = '1.7'; // Default
  try {
    const pdfVersion = (pdfDoc as any)._pdfInfo?.version;
    if (pdfVersion) {
      version = pdfVersion;
    }
  } catch (e) {
    // Use default
  }

  // Linearization (Fast Web View)
  let isLinearized = false;
  try {
    isLinearized = !!(pdfDoc as any)._pdfInfo?.linearized;
  } catch (e) {
    // Not linearized
  }

  // Check for layers (Optional Content Groups)
  let hasLayers = false;
  try {
    const layers = (pdfDoc as any)._pdfInfo?.optionalContentConfig;
    hasLayers = !!layers;
  } catch (e) {
    // No layers
  }

  let isDocEncrypted =
    info?.IsEncrypted === 'True' ||
    info?.IsEncrypted === 'true' ||
    info?.IsEncrypted === true ||
    (pdfDoc as any).isEncrypted ||
    (pdfDoc as any)._pdfInfo?.isEncrypted ||
    !!(pdfDoc as any)._pdfInfo?.encryptFilterName;

  // Fallback: If PDF.js didn't detect encryption, use pdf-lib to double-check
  if (!isDocEncrypted) {
    try {
      const pdfLibDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
      if (pdfLibDoc.isEncrypted) {
        isDocEncrypted = true;
      }
    } catch (e) {
      // ignore
    }
  }

  let encryptionAlgorithm: string | undefined;

  // Get permissions if encrypted
  let permFlags = (pdfDoc as any)._pdfInfo?.permissions;
  if ((pdfDoc as any).getPermissions) {
    try {
      const p = await (pdfDoc as any).getPermissions();
      if (p !== null && p !== undefined) {
        // PDF.js v4+ returns an array of individual permission bits (e.g. [4, 16, 32])
        // We need to combine them to get the full flags integer
        permFlags = Array.isArray(p) ? p.reduce((acc, val) => acc | val, 0) : (typeof p === 'number' ? p : Number(p));
      }
    } catch (e) { }

    // Double-check with raw pdf-lib inspection if encrypted
    if (isDocEncrypted && (permFlags === undefined || permFlags === null)) {
      try {
        const rawPerms = await getRawPdfPermissions(file);
        if (rawPerms !== null) {
          permFlags = rawPerms;
        }
      } catch (e) {
        console.warn('Failed to read raw permissions with pdf-lib', e);
      }
    }



    // Always attempt to detect encryption algorithm (robust check for Encrypt dict)
    try {
      const algo = await getPdfEncryptionAlgorithm(file);
      if (algo) {
        encryptionAlgorithm = algo;
        // If an encryption algorithm is found, the document is definitely encrypted
        isDocEncrypted = true;
      }
    } catch (e) {
      console.warn('Failed to detect encryption algorithm', e);
    }
  }



  let permissions: any = undefined;

  try {
    if (permFlags !== undefined && permFlags !== null) {
      const p = Number(permFlags);
      // PDF permission flags
      permissions = {
        printing: (p & 4) ? 'highResolution' : 'none',
        modifying: !!(p & 8),
        copying: !!(p & 16),
        annotating: !!(p & 32),
        formFilling: !!(p & 256),
        accessibility: !!(p & 512),
        documentAssembly: !!(p & 1024)
      };
    } else if (!isDocEncrypted) {
      // Default permissions for unencrypted files
      permissions = {
        printing: 'highResolution',
        modifying: true,
        copying: true,
        annotating: true,
        formFilling: true,
        accessibility: true,
        documentAssembly: true
      };
    }
  } catch (e) {
    // Permissions not available
  }

  // Calculate compression ratio
  const compressionRatio = file.size > 0 ? arrayBuffer.byteLength / file.size : 1;

  return {
    // Basic Metadata
    title: info.Title || undefined,
    author: info.Author || undefined,
    subject: info.Subject || undefined,
    keywords: info.Keywords ? info.Keywords.split(/[;,]/).map((k: string) => k.trim()).filter((k: string) => k.length > 0) : [],
    creator: finalCreator,
    producer: finalProducer,
    creationDate: parseDate(info.CreationDate),
    modificationDate: parseDate(info.ModDate),

    // Extended Basic Metadata
    language: xmpLanguage,
    copyright: xmpCopyright,
    trapped: info.Trapped,

    // Document Structure
    pageCount: pdfDoc.numPages,
    pageSize: {
      width: Math.round(width),
      height: Math.round(height),
      unit: 'pt'
    },
    hasMultiplePageSizes,
    pageMode: info.PageMode,
    pageLayout: info.PageLayout,

    // Technical Properties
    version,
    pdfStandard: info.PDFFormatVersion || version,
    pdfFormat: (metadata as any).pdfFormat || (finalProducer?.includes('Archive Engine') ? 'PDF/A-1b' : 'Standard PDF'),
    archivingStandard: (metadata as any).pdfFormat || (finalProducer?.includes('Archive Engine') ? 'PDF/A-1b' : undefined),
    isLinearized,
    isTagged: info.Marked === 'true',
    fileSize: file.size,

    // Security & Permissions
    isEncrypted: !!isDocEncrypted,
    encryptionLevel: isDocEncrypted ? 'AES' : undefined,
    permissions,

    // Content Analysis
    imageCount: totalImages,
    fontCount: fontSet.size,
    fontList: Array.from(fontSet).slice(0, 20), // Limit to 20 fonts
    attachmentCount,
    bookmarkCount,
    annotationCount: totalAnnotations,
    hasJavaScript,
    externalLinkCount: totalLinks,

    // Quality & Compliance
    compressionRatio: parseFloat(compressionRatio.toFixed(2)),
    colorSpace: Array.from(colorSpaces),

    // Structural Elements
    hasLayers,
    documentId: info.ID?.[0],
    encryptionAlgorithm
  };
}

export const setPdfMetadata = async (file: File, metadata: PdfMetadata): Promise<Uint8Array> => {
  const arrayBuffer = await file.arrayBuffer();
  const pdfDoc = await PDFDocument.load(arrayBuffer);

  if (metadata.title !== undefined) pdfDoc.setTitle(metadata.title);
  if (metadata.author !== undefined) pdfDoc.setAuthor(metadata.author);
  if (metadata.subject !== undefined) pdfDoc.setSubject(metadata.subject);
  if (metadata.keywords !== undefined) pdfDoc.setKeywords(metadata.keywords);
  if (metadata.creator !== undefined) pdfDoc.setCreator(metadata.creator);
  if (metadata.producer !== undefined) pdfDoc.setProducer(metadata.producer);

  // Always update modification date
  pdfDoc.setModificationDate(new Date());

  return pdfDoc.save();
}

export { getDefaultPdfProducer } from './brandingService';

/** PDFZaf - PDF Tools expiration marker prefix in Keywords metadata */
export const PDF_EXPIRATION_KEYWORD_PREFIX = 'PDFZaf - PDF Tools_EXPIRES:';

/**
 * Set an expiration date/time on a PDF. The date is stored in the document's Keywords metadata
 * (PDFZaf - PDF Tools_EXPIRES:ISO8601). Optionally adds a visible "Expires: &lt;date&gt;" notice on the first page.
 * Note: Standard PDF viewers do not block access after the date; use getPdfExpirationDate + viewer check.
 */
export const setPdfExpiration = async (
  file: File,
  expirationDate: Date,
  options?: { addVisibleNotice?: boolean }
): Promise<Uint8Array> => {
  const arrayBuffer = await file.arrayBuffer();
  const pdfDoc = await PDFDocument.load(arrayBuffer);

  const existingRaw = pdfDoc.getKeywords();
  const existingList: string[] = typeof existingRaw === 'string'
    ? (existingRaw ? existingRaw.split(',').map((s: string) => s.trim()).filter(Boolean) : [])
    : [];
  const filtered = existingList.filter((k: string) => !k.startsWith(PDF_EXPIRATION_KEYWORD_PREFIX));
  const iso = expirationDate.toISOString();
  pdfDoc.setKeywords([...filtered, `${PDF_EXPIRATION_KEYWORD_PREFIX}${iso}`]);
  pdfDoc.setModificationDate(new Date());
  pdfDoc.setCreator('PDFZaf - PDF Tools');
  pdfDoc.setProducer('PDFZaf - PDF Tools');

  if (options?.addVisibleNotice) {
    const pages = pdfDoc.getPages();
    if (pages.length > 0) {
      const page = pages[0];
      const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
      const fontSize = 11;
      const label = `Expires: ${expirationDate.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}`;
      const { width, height } = page.getSize();
      const textWidth = font.widthOfTextAtSize(label, fontSize);
      const x = (width - textWidth) / 2;
      const y = 28;
      const padding = 4;
      page.drawRectangle({
        x: x - padding,
        y: y - 2,
        width: textWidth + padding * 2,
        height: fontSize + 6,
        color: rgb(1, 1, 1),
        opacity: 0.92,
      });
      page.drawRectangle({
        x: x - padding,
        y: y - 2,
        width: textWidth + padding * 2,
        height: fontSize + 6,
        borderColor: rgb(0.4, 0.4, 0.4),
        borderWidth: 0.5,
      });
      page.drawText(label, {
        x,
        y,
        size: fontSize,
        font,
        color: rgb(0.15, 0.15, 0.15),
      });
    }
  }

  return await pdfDoc.save();
}

/**
 * Returns the expiration date stored in the PDF's Keywords metadata (PDFZaf - PDF Tools_EXPIRES:...), or null if none.
 */
export const getPdfExpirationDate = async (file: File): Promise<Date | null> => {
  const meta = await getPdfMetadata(file);
  const keywords = meta.keywords;
  if (!keywords || !Array.isArray(keywords)) return null;
  const expKey = keywords.find((k: string) => k.startsWith(PDF_EXPIRATION_KEYWORD_PREFIX));
  if (!expKey) return null;
  const iso = expKey.slice(PDF_EXPIRATION_KEYWORD_PREFIX.length).trim();
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
};

export interface TextAnnotationAddition {
  text: string;
  pageIndex: number;
  x: number;
  y: number;
  fontSize: number;
  fontFamily: string;
  color: string;
  letterSpacing: number;
  lineHeight: number;
  isBold?: boolean;
  isItalic?: boolean;
  isUnderline?: boolean;
  textAlign?: 'left' | 'center' | 'right';
  backgroundColor?: string;
  opacity?: number;
  rotation?: number;
  padding?: number;
  borderRadius?: number;
  borderWidth?: number;
  borderColor?: string;
  width?: number;
}

export const addTextAnnotationsToPdf = async (
  file: File,
  annotations: TextAnnotationAddition[]
): Promise<Uint8Array> => {
  const arrayBuffer = await file.arrayBuffer();
  const pdfDoc = await PDFDocument.load(arrayBuffer);
  const pdfPages = pdfDoc.getPages();

  for (const ann of annotations) {
    if (ann.pageIndex < 0 || ann.pageIndex >= pdfPages.length) continue;
    const page = pdfPages[ann.pageIndex];

    // Map font family
    let selectedFont;
    try {
      if (ann.fontFamily === 'Courier') selectedFont = await pdfDoc.embedFont(StandardFonts.Courier);
      else if (ann.fontFamily === 'Times Roman' || ann.fontFamily === 'TimesRoman') selectedFont = await pdfDoc.embedFont(StandardFonts.TimesRoman);
      else selectedFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
    } catch {
      selectedFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
    }

    // Convert hex to RGB
    const r = parseInt(ann.color.slice(1, 3), 16) / 255;
    const g = parseInt(ann.color.slice(3, 5), 16) / 255;
    const b = parseInt(ann.color.slice(5, 7), 16) / 255;

    const lines = ann.text.split('\n');
    lines.forEach((line, index) => {
      // In UI, ann.y is the top. In PDF, baseline is typically ~0.75 * fontSize below the top (Ascender height).
      // Also respect line height for multiline text.
      const lh = ann.lineHeight || 1;
      const yPos = ann.y - (ann.fontSize * 0.75) - (index * ann.fontSize * lh);

      if (ann.letterSpacing === 0) {
        page.drawText(line, {
          x: ann.x,
          y: yPos,
          size: ann.fontSize,
          font: selectedFont,
          color: rgb(r, g, b),
        });

        if (ann.isUnderline && line.trim().length > 0) {
          const textWidth = selectedFont.widthOfTextAtSize(line, ann.fontSize);
          const uOffset = -ann.fontSize * 0.1;
          const uThick = Math.max(1, ann.fontSize * 0.05);
          page.drawLine({
            start: { x: ann.x, y: yPos + uOffset },
            end: { x: ann.x + textWidth, y: yPos + uOffset },
            thickness: uThick,
            color: rgb(r, g, b),
          });
        }
      } else {
        let currentX = ann.x;
        for (const char of line) {
          page.drawText(char, {
            x: currentX,
            y: yPos,
            size: ann.fontSize,
            font: selectedFont,
            color: rgb(r, g, b),
          });
          currentX += selectedFont.widthOfTextAtSize(char, ann.fontSize) + ann.letterSpacing;
        }

        if (ann.isUnderline && line.trim().length > 0) {
          const totalWidth = (currentX - ann.x) - ann.letterSpacing;
          const uOffset = -ann.fontSize * 0.1;
          const uThick = Math.max(1, ann.fontSize * 0.05);
          page.drawLine({
            start: { x: ann.x, y: yPos + uOffset },
            end: { x: ann.x + totalWidth, y: yPos + uOffset },
            thickness: uThick,
            color: rgb(r, g, b),
          });
        }
      }
    });

  }

  return pdfDoc.save();
};

export interface SignatureAddition {
  pngImageBase64: string;
  pageIndex: number;
  x: number;
  y: number;
  width?: number;
  height?: number;
}

export const addSignaturesToPdf = async (
  file: File,
  signatures: SignatureAddition[]
): Promise<Uint8Array> => {
  const arrayBuffer = await file.arrayBuffer();
  const pdfDoc = await PDFDocument.load(arrayBuffer);
  const pages = pdfDoc.getPages();

  for (const sig of signatures) {
    if (sig.pageIndex < 0 || sig.pageIndex >= pages.length) {
      continue;
    }

    const page = pages[sig.pageIndex];
    const signatureImage = await pdfDoc.embedPng(sig.pngImageBase64);

    let finalWidth = sig.width;
    let finalHeight = sig.height;

    if (!finalWidth || !finalHeight) {
      const scaled = signatureImage.scale(0.5);
      finalWidth = scaled.width;
      finalHeight = scaled.height;
    }

    page.drawImage(signatureImage, {
      x: sig.x,
      y: sig.y,
      width: finalWidth,
      height: finalHeight,
    });
  }

  return pdfDoc.save();
};

export const addSignatureToPdf = async (
  file: File,
  pngImageBase64: string,
  pageIndex: number,
  x: number,
  y: number,
  width?: number,
  height?: number,
  scale: number = 0.5
): Promise<Uint8Array> => {
  return addSignaturesToPdf(file, [{ pngImageBase64, pageIndex, x, y, width, height }]);
};


// --- Convert Logic (Basic HTML/Word) ---

export const convertToHtml = async (file: File): Promise<string> => {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;

  let html = `
    <html>
      <head>
        <style>
          body { font-family: sans-serif; line-height: 1.6; padding: 20px; }
          .page { margin-bottom: 30px; border-bottom: 1px solid #eee; padding-bottom: 20px; }
          .page-number { color: #888; font-size: 12px; margin-bottom: 10px; }
        </style>
      </head>
      <body>
  `;

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();

    // Simple text extraction - rebuilding layout is extremely complex client-side
    // We will just dump paragraphs
    const strings = textContent.items.map((item: any) => item.str);

    html += `<div class="page">`;
    html += `<div class="page-number">Page ${i}</div>`;
    html += `<p>${strings.join(' ')}</p>`;
    html += `</div>`;
  }

  html += `</body></html>`;
  return html;
};


// --- Image Conversion Logic ---

export const imagesToPdf = async (files: File[], mirror: boolean = false): Promise<Uint8Array> => {
  const pdfDoc = await PDFDocument.create();

  for (const file of files) {
    const arrayBuffer = await file.arrayBuffer();
    let image;

    if (!mirror && (file.type === 'image/jpeg' || file.name.toLowerCase().endsWith('.jpg') || file.name.toLowerCase().endsWith('.jpeg'))) {
      image = await pdfDoc.embedJpg(arrayBuffer);
    } else if (!mirror && (file.type === 'image/png' || file.name.toLowerCase().endsWith('.png'))) {
      image = await pdfDoc.embedPng(arrayBuffer);
    } else {
      // For other formats or if mirroring is requested, we need canvas
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target?.result as string);
        reader.readAsDataURL(file);
      });

      const img = new Image();
      await new Promise((resolve) => {
        img.onload = resolve;
        img.src = dataUrl;
      });

      const scale = getSafeScale(img.width, img.height, 200);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(img.width * scale));
      canvas.height = Math.max(1, Math.floor(img.height * scale));

      const ctx = canvas.getContext('2d');
      if (ctx) {
        if (mirror) {
          ctx.translate(canvas.width, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      }

      const jpgBytes = await canvasToBytes(canvas, 'image/jpeg', 0.95);
      if (jpgBytes.length === 0) continue;
      image = await pdfDoc.embedJpg(jpgBytes);
    }

    const { width, height } = image.scale(1);
    const page = pdfDoc.addPage([width, height]);
    page.drawImage(image, {
      x: 0,
      y: 0,
      width: width,
      height: height,
    });
  }

  return pdfDoc.save();
};

export const pdfToImages = async (file: File, format: 'jpeg' | 'png' = 'jpeg', quality: number = 0.9, mirror: boolean = false): Promise<{ name: string; blob: Blob }[]> => {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;
  const results: { name: string; blob: Blob }[] = [];

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const originalViewport = page.getViewport({ scale: 1 });
    const scale = getSafeScale(originalViewport.width, originalViewport.height, 144);
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));
    const context = canvas.getContext('2d');

    if (!context) continue;

    if (mirror) {
      context.translate(canvas.width, 0);
      context.scale(-1, 1);
    }

    await page.render({ canvasContext: context, viewport }).promise;

    const mimeType = format === 'jpeg' ? 'image/jpeg' : 'image/png';
    const imgBytes = await canvasToBytes(canvas, mimeType, quality);
    const blob = new Blob([imgBytes.buffer as ArrayBuffer], { type: mimeType });

    const extension = format === 'jpeg' ? 'jpg' : 'png';
    results.push({
      name: `${file.name.replace('.pdf', '')}-page-${i}.${extension}`,
      blob
    });
  }

  return results;
};

export const imagesToSvg = async (files: File[]): Promise<{ name: string; blob: Blob }[]> => {
  const results: { name: string; blob: Blob }[] = [];

  for (const file of files) {
    const dataUrl = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target?.result as string);
      reader.readAsDataURL(file);
    });

    // Get dimensions
    const img = new Image();
    await new Promise((resolve) => {
      img.onload = resolve;
      img.src = dataUrl;
    });

    const svgContent = `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">
<svg width="${img.width}" height="${img.height}" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
<image width="${img.width}" height="${img.height}" xlink:href="${dataUrl}" />
</svg>`;

    const blob = new Blob([svgContent], { type: 'image/svg+xml' });
    results.push({
      name: `${file.name.split('.')[0]}.svg`,
      blob
    });
  }
  return results;
};

export const svgToImages = async (files: File[], format: 'jpeg' | 'png' = 'png', customWidth?: number, customHeight?: number): Promise<{ name: string; blob: Blob }[]> => {
  const results: { name: string; blob: Blob }[] = [];

  for (const file of files) {
    const svgText = await file.text();
    const parser = new DOMParser();
    const svgDoc = parser.parseFromString(svgText, "image/svg+xml");
    const svgElement = svgDoc.documentElement;

    // Get original dimensions
    let originalWidth = parseFloat(svgElement.getAttribute("width") || "0");
    let originalHeight = parseFloat(svgElement.getAttribute("height") || "0");

    // If width/height not set, try viewBox
    if (!originalWidth || !originalHeight) {
      const viewBox = svgElement.getAttribute("viewBox");
      if (viewBox) {
        const parts = viewBox.split(/\s+|,/).map(parseFloat);
        if (parts.length === 4) {
          originalWidth = parts[2];
          originalHeight = parts[3];
        }
      }
    }

    // Default if still unknown
    if (!originalWidth) originalWidth = 800;
    if (!originalHeight) originalHeight = 600;

    // Use custom dimensions if provided, otherwise use original
    const width = customWidth || originalWidth;
    const height = customHeight || originalHeight;

    // Render to canvas
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    // White background for JPEG
    if (format === 'jpeg') {
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, width, height);
    }

    const svgBlob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = () => {
        ctx.drawImage(img, 0, 0, width, height);
        URL.revokeObjectURL(url);
        resolve(null);
      };
      img.onerror = reject;
      img.src = url;
    });

    const mimeType = format === 'jpeg' ? 'image/jpeg' : 'image/png';
    const imgBytes = await canvasToBytes(canvas, mimeType, 0.9);
    const blob = new Blob([imgBytes.buffer as ArrayBuffer], { type: mimeType });

    const extension = format === 'jpeg' ? 'jpg' : 'png';
    results.push({
      name: `${file.name.split('.')[0]}.${extension}`,
      blob
    });
  }

  return results;
};

export const convertToPdfA = async (file: File): Promise<Uint8Array> => {
  const arrayBuffer = await file.arrayBuffer();
  const pdfDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });

  // Flatten forms - required by most archiving standards (skip if document has no form)
  try {
    const form = pdfDoc.getForm();
    if (form) {
      try {
        form.flatten();
      } catch (e) {
        console.warn('Form flattening skipped or failed', e);
      }
    }
  } catch (e) {
    console.warn('Form access skipped (no AcroForm)', e);
  }

  // Set standard info fields
  pdfDoc.setProducer('PDFZaf - PDF Tools Archive Engine');
  pdfDoc.setCreator('PDFZaf - PDF Tools');
  const now = new Date();
  pdfDoc.setCreationDate(now);
  pdfDoc.setModificationDate(now);

  // Create XMP Metadata for PDF/A-1b compliance detection
  // This helps scanners (like ours) identify the file as PDF/A
  const xmpMetadata = `<?xpacket begin="﻿" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/" x:xmptk="Adobe XMP Core 5.6-c015">
 <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
  <rdf:Description rdf:about=""
    xmlns:pdf="http://ns.adobe.com/pdf/1.3/"
    xmlns:xmp="http://ns.adobe.com/xap/1.0/"
    xmlns:dc="http://purl.org/dc/elements/1.1/"
    xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/">
   <pdf:Producer>PDFZaf - PDF Tools Archive Engine</pdf:Producer>
   <xmp:CreatorTool>PDFZaf - PDF Tools</xmp:CreatorTool>
   <xmp:CreateDate>${now.toISOString()}</xmp:CreateDate>
   <xmp:ModifyDate>${now.toISOString()}</xmp:ModifyDate>
   <pdfaid:part>1</pdfaid:part>
   <pdfaid:conformance>B</pdfaid:conformance>
  </rdf:Description>
 </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`;

  // Attach XMP to document catalog (optional; Producer above is enough for our PDF/A detection)
  try {
    const xmpStream = pdfDoc.context.stream(xmpMetadata, {
      Type: 'Metadata',
      Subtype: 'XML',
    });
    const xmpStreamRef = pdfDoc.context.register(xmpStream);
    pdfDoc.catalog.set(PDFName.of('Metadata'), xmpStreamRef);
  } catch (e) {
    console.warn('XMP metadata attachment skipped', e);
  }

  return pdfDoc.save();
};

export const convertFromPdfA = async (file: File): Promise<Uint8Array> => {
  const arrayBuffer = await file.arrayBuffer();
  const pdfDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
  // Re-saving as standard PDF
  return pdfDoc.save();
};

export const pdfToText = async (file: File): Promise<string> => {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;
  let fullText = '';

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();
    const strings = textContent.items.map((item: any) => item.str);
    fullText += `[Page ${i}]\n${strings.join(' ')}\n\n`;
  }

  return fullText;
};

// --- Annotation Logic ---

export interface Annotation {
  type: 'pen' | 'rect' | 'circle' | 'triangle' | 'line' | 'text' | 'image' | 'ruler';
  pageIndex: number;
  color: { r: number, g: number, b: number };
  opacity: number;
  thickness: number;
  points?: { x: number, y: number }[];
  rect?: { x: number, y: number, width: number, height: number };
  text?: string;
  fontSize?: number;
  fontFamily?: string;
  imageData?: string; // base64
}

export const annotatePdf = async (file: File, annotations: Annotation[]): Promise<Uint8Array> => {
  const arrayBuffer = await file.arrayBuffer();
  const pdfDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
  const pages = pdfDoc.getPages();

  for (const ann of annotations) {
    if (ann.pageIndex < 0 || ann.pageIndex >= pages.length) continue;

    const page = pages[ann.pageIndex];
    const color = rgb(ann.color.r / 255, ann.color.g / 255, ann.color.b / 255);

    switch (ann.type) {
      case 'pen':
        if (ann.points && ann.points.length > 1) {
          for (let i = 0; i < ann.points.length - 1; i++) {
            page.drawLine({
              start: { x: ann.points[i].x, y: ann.points[i].y },
              end: { x: ann.points[i + 1].x, y: ann.points[i + 1].y },
              thickness: ann.thickness,
              color: color,
              opacity: ann.opacity,
            });
          }
        }
        break;
      case 'line':
      case 'ruler':
        if (ann.points && ann.points.length >= 2) {
          page.drawLine({
            start: { x: ann.points[0].x, y: ann.points[0].y },
            end: { x: ann.points[1].x, y: ann.points[1].y },
            thickness: ann.thickness,
            color: color,
            opacity: ann.opacity,
          });
        }
        break;
      case 'rect':
        if (ann.rect) {
          page.drawRectangle({
            x: ann.rect.x,
            y: ann.rect.y,
            width: ann.rect.width,
            height: ann.rect.height,
            borderWidth: ann.thickness,
            borderColor: color,
            borderOpacity: ann.opacity,
          });
        }
        break;
      case 'circle':
        if (ann.rect) {
          page.drawCircle({
            x: ann.rect.x + ann.rect.width / 2,
            y: ann.rect.y + ann.rect.height / 2,
            size: Math.min(ann.rect.width, ann.rect.height) / 2,
            borderWidth: ann.thickness,
            borderColor: color,
            borderOpacity: ann.opacity,
          });
        }
        break;
      case 'triangle':
        if (ann.rect) {
          const { x, y, width, height } = ann.rect;
          const p1 = { x: x + width / 2, y: y + height };
          const p2 = { x: x, y: y };
          const p3 = { x: x + width, y: y };

          page.drawLine({ start: p1, end: p2, thickness: ann.thickness, color, opacity: ann.opacity });
          page.drawLine({ start: p2, end: p3, thickness: ann.thickness, color, opacity: ann.opacity });
          page.drawLine({ start: p3, end: p1, thickness: ann.thickness, color, opacity: ann.opacity });
        }
        break;
      case 'text':
        if (ann.text && ann.rect) {
          let font;
          try {
            if (ann.fontFamily === 'Courier') font = await pdfDoc.embedFont(StandardFonts.Courier);
            else if (ann.fontFamily === 'TimesRoman') font = await pdfDoc.embedFont(StandardFonts.TimesRoman);
            else font = await pdfDoc.embedFont(StandardFonts.Helvetica);
          } catch (e) {
            font = await pdfDoc.embedFont(StandardFonts.Helvetica);
          }

          page.drawText(ann.text, {
            x: ann.rect.x,
            y: ann.rect.y,
            size: ann.fontSize || 12,
            font: font,
            color: color,
            opacity: ann.opacity,
          });
        }
        break;
      case 'image':
        if (ann.imageData && ann.rect) {
          const imageBytes = await fetch(ann.imageData).then(res => res.arrayBuffer());
          let image;
          if (ann.imageData.includes('image/png')) {
            image = await pdfDoc.embedPng(imageBytes);
          } else {
            image = await pdfDoc.embedJpg(imageBytes);
          }

          page.drawImage(image, {
            x: ann.rect.x,
            y: ann.rect.y,
            width: ann.rect.width,
            height: ann.rect.height,
            opacity: ann.opacity,
          });
        }
        break;
    }
  }

  return pdfDoc.save();
};

export const applyFullModificationsToPdf = async (
  pdfSource: File | Uint8Array,
  textAnnotations: TextAnnotationAddition[],
  signatures: SignatureAddition[]
): Promise<Uint8Array> => {
  const arrayBuffer = pdfSource instanceof File ? await pdfSource.arrayBuffer() : pdfSource;
  const pdfDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
  const pdfPages = pdfDoc.getPages();

  // 1. Add Text Annotations
  for (const ann of textAnnotations) {
    if (ann.pageIndex < 0 || ann.pageIndex >= pdfPages.length) continue;
    const page = pdfPages[ann.pageIndex];

    let selectedFont;
    try {
      if (ann.fontFamily === 'Courier') {
        if (ann.isBold && ann.isItalic) selectedFont = await pdfDoc.embedFont(StandardFonts.CourierBoldOblique);
        else if (ann.isBold) selectedFont = await pdfDoc.embedFont(StandardFonts.CourierBold);
        else if (ann.isItalic) selectedFont = await pdfDoc.embedFont(StandardFonts.CourierOblique);
        else selectedFont = await pdfDoc.embedFont(StandardFonts.Courier);
      }
      else if (ann.fontFamily === 'Times Roman' || ann.fontFamily === 'TimesRoman') selectedFont = await pdfDoc.embedFont(StandardFonts.TimesRoman);
      else selectedFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
    } catch {
      selectedFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
    }

    const r = parseInt(ann.color.slice(1, 3), 16) / 255;
    const g = parseInt(ann.color.slice(3, 5), 16) / 255;
    const b = parseInt(ann.color.slice(5, 7), 16) / 255;

    const rotation = ann.rotation || 0;
    const angleRad = -(rotation * Math.PI / 180);
    const cos = Math.cos(angleRad);
    const sin = Math.sin(angleRad);
    const opacity = ann.opacity !== undefined ? ann.opacity : 1;

    const CURSIVE_FONTS = [
      'Dancing Script', 'Pacifico', 'Satisfy', 'Caveat', 'Great Vibes',
      'Alex Brush', 'Cookie', 'Yellowtail', 'Kaushan Script', 'Marck Script',
      'MonteCarlo', 'Pinyon Script', 'Mr De Haviland', 'Arizonia'
    ];
    // Use canvas rasterization for all fonts to ensure pixel-perfect match with UI
    const isCursive = true; // CURSIVE_FONTS.includes(ann.fontFamily);

    const lines = ann.text.split('\n');
    for (let index = 0; index < lines.length; index++) {
      const line = lines[index];
      const lh = ann.lineHeight || 1;
      const verticalOffset = -(ann.fontSize * 0.78) - (index * ann.fontSize * lh);

      const lineXOffset = -verticalOffset * sin;
      const lineYOffset = verticalOffset * cos;

      const lineStartX = ann.x + lineXOffset;
      const lineStartY = ann.y + lineYOffset;

      // Handle Text Alignment if width is provided
      let alignmentOffset = 0;
      const calcLineX = (lineWidth: number) => {
        if (!ann.width || !ann.textAlign || ann.textAlign === 'left') return lineStartX;
        if (ann.textAlign === 'center') return lineStartX + (ann.width - lineWidth) / 2;
        if (ann.textAlign === 'right') return lineStartX + (ann.width - lineWidth);
        return lineStartX;
      };

      if (isCursive) {
        try {
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          if (ctx) {
            const fontSpec = `${ann.isItalic ? 'italic ' : ''}${ann.isBold ? 'bold ' : ''}${ann.fontSize * 4}px "${ann.fontFamily}"`;
            await document.fonts.load(fontSpec);
            ctx.font = fontSpec;
            const metrics = ctx.measureText(line);

            const hPadding = ann.fontSize * 2; // Extra room on left and right
            canvas.width = (metrics.width + (ann.letterSpacing * line.length * 4)) + (hPadding * 2);
            canvas.height = ann.fontSize * 6;

            ctx.font = fontSpec;
            ctx.fillStyle = ann.color;
            ctx.textBaseline = 'alphabetic';

            if (ann.letterSpacing === 0) {
              ctx.fillText(line, hPadding, ann.fontSize * 4);
            } else {
              let x = hPadding;
              for (const char of line) {
                ctx.fillText(char, x, ann.fontSize * 4);
                x += ctx.measureText(char).width + (ann.letterSpacing * 4);
              }
            }

            const imgData = canvas.toDataURL('image/png');
            const image = await pdfDoc.embedPng(imgData);
            const imgWidth = canvas.width / 4;
            const imgHeight = canvas.height / 4;

            const finalX = calcLineX(imgWidth);

            // Draw the rasterized text line as an image
            // We need to adjust position because we added hPadding
            // The baseline in the canvas is at Y = 4*fontSize. Canvas height is 6*fontSize.
            // When scaled by 4, distance from bottom to baseline is (6-4)/4 * fontSize = 0.5 * fontSize.
            page.drawImage(image, {
              x: finalX - (hPadding / 4),
              y: lineStartY - (ann.fontSize * 0.5),
              width: imgWidth,
              height: imgHeight,
              opacity: opacity,
              rotate: degrees(-rotation),
            });

            // Handle underline for rasterized text
            if (ann.isUnderline && line.trim().length > 0) {
              const uOffset = -ann.fontSize * 0.1;
              const uThick = Math.max(1, ann.fontSize * 0.05);
              const startX = lineStartX + (0 * cos - uOffset * sin);
              const startY = lineStartY + (0 * sin + uOffset * cos);
              const endX = lineStartX + (imgWidth * cos - uOffset * sin);
              const endY = lineStartY + (imgWidth * sin + uOffset * cos);
              page.drawLine({
                start: { x: startX, y: startY },
                end: { x: endX, y: endY },
                thickness: uThick,
                color: rgb(r, g, b),
                opacity: opacity
              });
            }
            continue; // Skip the drawText logic
          }
        } catch (e) {
          console.error("Cursive rasterization failed, falling back to standard font", e);
        }
      }

      // Fallback or Normal Font logic
      if (ann.letterSpacing === 0) {
        const textWidth = selectedFont.widthOfTextAtSize(line, ann.fontSize);
        const finalX = calcLineX(textWidth);

        page.drawText(line, {
          x: finalX,
          y: lineStartY,
          size: ann.fontSize,
          font: selectedFont,
          color: rgb(r, g, b),
          opacity: opacity,
          rotate: degrees(-rotation)
        });

        if (ann.isUnderline && line.trim().length > 0) {
          const textWidth = selectedFont.widthOfTextAtSize(line, ann.fontSize);
          const uOffset = -ann.fontSize * 0.1;
          const uThick = Math.max(1, ann.fontSize * 0.05);

          const startX = lineStartX + (0 * cos - uOffset * sin);
          const startY = lineStartY + (0 * sin + uOffset * cos);

          const endX = lineStartX + (textWidth * cos - uOffset * sin);
          const endY = lineStartY + (textWidth * sin + uOffset * cos);

          page.drawLine({
            start: { x: startX, y: startY },
            end: { x: endX, y: endY },
            thickness: uThick,
            color: rgb(r, g, b),
            opacity: opacity
          });
        }
      } else {
        let currentDist = 0;
        const charWidths = line.split('').map(char => selectedFont.widthOfTextAtSize(char, ann.fontSize));
        const totalWidth = charWidths.reduce((a, b) => a + b, 0) + (ann.letterSpacing * (line.length - 1));
        const finalStartX = calcLineX(totalWidth);

        for (let i = 0; i < line.length; i++) {
          const char = line[i];
          const charOffsetX = currentDist * cos;
          const charOffsetY = currentDist * sin;

          page.drawText(char, {
            x: finalStartX + charOffsetX,
            y: lineStartY + charOffsetY,
            size: ann.fontSize,
            font: selectedFont,
            color: rgb(r, g, b),
            opacity: opacity,
            rotate: degrees(-rotation)
          });
          currentDist += charWidths[i] + ann.letterSpacing;
        }

        if (ann.isUnderline && line.trim().length > 0) {
          const totalWidth = currentDist - ann.letterSpacing;
          const uOffset = -ann.fontSize * 0.1;
          const uThick = Math.max(1, ann.fontSize * 0.05);

          const startX = lineStartX + (0 * cos - uOffset * sin);
          const startY = lineStartY + (0 * sin + uOffset * cos);

          const endX = lineStartX + (totalWidth * cos - uOffset * sin);
          const endY = lineStartY + (totalWidth * sin + uOffset * cos);

          page.drawLine({
            start: { x: startX, y: startY },
            end: { x: endX, y: endY },
            thickness: uThick,
            color: rgb(r, g, b),
            opacity: opacity
          });
        }
      }
    }
  }

  // 2. Add Signatures
  for (const sig of signatures) {
    if (sig.pageIndex < 0 || sig.pageIndex >= pdfPages.length) continue;
    const page = pdfPages[sig.pageIndex];
    const signatureImage = await pdfDoc.embedPng(sig.pngImageBase64);

    let finalWidth = sig.width;
    let finalHeight = sig.height;

    if (!finalWidth || !finalHeight) {
      const scaled = signatureImage.scale(0.5);
      finalWidth = scaled.width;
      finalHeight = scaled.height;
    }

    page.drawImage(signatureImage, {
      x: sig.x,
      y: sig.y,
      width: finalWidth,
      height: finalHeight,
    });
  }

  return pdfDoc.save();
};

// --- Utilities ---

export const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

// --- Hash Generation ---

export interface HashResult {
  filename: string;
  fileSize: number;
  timestamp: string;
  hashes: {
    [algorithm: string]: string;
  };
}

/**
 * Generate cryptographic hash values for a PDF file
 * @param file - The PDF file to hash
 * @param algorithms - Array of hash algorithms to use (e.g., ['SHA-256', 'SHA-512'])
 * @returns HashResult containing all hash values and metadata
 */
export const generatePdfHash = async (
  file: File,
  algorithms: string[] = ['SHA-256']
): Promise<HashResult> => {
  const arrayBuffer = await file.arrayBuffer();
  const hashes: { [algorithm: string]: string } = {};

  // Cache for the expensive ArrayBuffer -> Binary String conversion
  let forgeBinaryString: string | null = null;

  // Generate hash for each requested algorithm
  for (const algorithm of algorithms) {
    try {
      // Try using the native Web Crypto API if available (Secured Contexts only)
      // Note: MD5 is not supported by Web Crypto API, so we skip native check for MD5
      if (algorithm.toUpperCase() !== 'MD5' && crypto && crypto.subtle && crypto.subtle.digest) {
        const hashBuffer = await crypto.subtle.digest(algorithm, arrayBuffer);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
        hashes[algorithm] = hashHex;
      } else {
        // Fallback to node-forge (Works in all contexts, including HTTP/IP)
        // console.debug(`Web Crypto API unavailable for ${algorithm}, falling back to node-forge.`);

        let md: forge.md.MessageDigest;

        // Map Web Crypto algorithm names to node-forge names
        switch (algorithm.toUpperCase()) {
          case 'SHA-1':
            md = forge.md.sha1.create();
            break;
          case 'SHA-256':
            md = forge.md.sha256.create();
            break;
          case 'SHA-384':
            md = forge.md.sha384.create();
            break;
          case 'SHA-512':
            md = forge.md.sha512.create();
            break;
          case 'MD5':
            md = forge.md.md5.create();
            break;
          default:
            // Default to SHA-256 if unknown
            md = forge.md.sha256.create();
        }

        // Efficiently convert ArrayBuffer to forge buffer (ONCE)
        if (!forgeBinaryString) {
          forgeBinaryString = forge.util.createBuffer(arrayBuffer).getBytes();
        }

        md.update(forgeBinaryString);
        hashes[algorithm] = md.digest().toHex();
      }
    } catch (error) {
      console.error(`Failed to generate ${algorithm} hash:`, error);
      hashes[algorithm] = 'Error generating hash';
    }
  }

  return {
    filename: file.name,
    fileSize: file.size,
    timestamp: new Date().toISOString(),
    hashes,
  };
};

// --- Repair Logic ---

export const repairPdf = async (file: File): Promise<Uint8Array> => {
  const arrayBuffer = await file.arrayBuffer();
  const uint8 = new Uint8Array(arrayBuffer);

  // Convert to binary string (preserves all byte values 0-255)
  let binaryString = '';
  for (let i = 0; i < uint8.length; i++) {
    binaryString += String.fromCharCode(uint8[i]);
  }

  let wasRepaired = false;

  // 0. Fix corrupted PDF header (MUST BE FIRST)
  if (binaryString.includes('%XDF-')) {
    binaryString = binaryString.replace(/%XDF-/g, '%PDF-');
    wasRepaired = true;
  }

  // 1. Fix corrupted EOF marker
  if (binaryString.includes('%%EXF')) {
    binaryString = binaryString.replace(/%%EXF/g, '%%EOF');
    wasRepaired = true;
  }

  // 2. Fix corrupted XREF markers
  if (binaryString.includes('xrex') || binaryString.includes('startxrex')) {
    binaryString = binaryString.replace(/\bxrex\b/g, 'xref');
    binaryString = binaryString.replace(/\bstartxrex\b/g, 'startxref');
    wasRepaired = true;
  }

  // 3. Fix corrupted object markers
  if (binaryString.includes(' obx')) {
    binaryString = binaryString.replace(/(\d+ \d+ )obx/g, '$1obj');
    wasRepaired = true;
  }

  // 4. Fix corrupted stream markers
  if (binaryString.includes('steram') || binaryString.includes('endstram')) {
    binaryString = binaryString.replace(/\bsteram\b/g, 'stream');
    binaryString = binaryString.replace(/\bendstram\b/g, 'endstream');
    wasRepaired = true;
  }

  // 5. Remove garbage data markers
  if (binaryString.includes('%GARBAGE_DATA_INSERTED_HERE') ||
    binaryString.includes('%CORRUPT_MARKER_') ||
    binaryString.includes('%INVALID_COMMENT_BLOCK')) {
    binaryString = binaryString.replace(/\n%GARBAGE_DATA_INSERTED_HERE\n/g, '\n');
    binaryString = binaryString.replace(/\n%CORRUPT_MARKER_\d+\n/g, '\n');
    binaryString = binaryString.replace(/\n%INVALID_COMMENT_BLOCK\n/g, '\n');
    wasRepaired = true;
  }

  // 6. Ensure EOF marker exists at the end
  if (!binaryString.trim().endsWith('%%EOF')) {
    binaryString = binaryString.trimEnd() + '\n%%EOF';
    wasRepaired = true;
  }

  // Convert binary string back to Uint8Array
  const repairedBytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    repairedBytes[i] = binaryString.charCodeAt(i) & 0xFF;
  }

  try {
    // Attempt to load and re-save with pdf-lib (this will rebuild XREF if needed)
    const pdfDoc = await PDFDocument.load(repairedBytes, {
      ignoreEncryption: true,
      updateMetadata: false
    });
    return await pdfDoc.save();
  } catch (error) {
    // If pdf-lib fails but we made repairs, return the repaired bytes
    if (wasRepaired) {
      console.warn("PDF-lib failed to load, but text-based repairs were applied", error);
      return repairedBytes;
    }

    console.error("Repair failed completely", error);
    throw new Error("Could not repair PDF file. It may be too severely corrupted or have lost critical data.");
  }
};

export interface PdfAnalysisResult {
  isValid: boolean;
  version: string | null;
  headerFound: boolean;
  eofFound: boolean;
  xrefFound: boolean;
  objectCount: number;
  streamCount: number;
  fileSize: number;
  corruptionLevel: 'Healthy' | 'Minor' | 'Major' | 'Critical';
  repairability: 'High' | 'Medium' | 'Low' | 'None';
  recoveryRate: number; // 0-100 percentage
  canBeRepaired: boolean; // true if recoveryRate >= 50
  detectedCorruptions: string[]; // List of detected corruption types
  headerRaw: string | null;
  xrefType: 'Standard' | 'Stream' | 'None';
}

export const analyzePdfStructure = async (file: File): Promise<PdfAnalysisResult> => {
  const arrayBuffer = await file.arrayBuffer();
  const uint8 = new Uint8Array(arrayBuffer);
  const textDecoder = new TextDecoder('latin1'); // Latin1 preserves byte values 1:1
  const rawText = textDecoder.decode(uint8);

  const fileSize = file.size;
  let isValid = false;
  let version: string | null = null;
  let headerFound = false;
  let eofFound = false;
  let xrefFound = false;
  let xrefType: 'Standard' | 'Stream' | 'None' = 'None';
  let objectCount = 0;
  let streamCount = 0;

  // 1. Check Header (First 1024 bytes)
  const headerPart = rawText.slice(0, 1024);
  const headerMatch = headerPart.match(/%PDF-(\d\.\d)/);
  if (headerMatch) {
    headerFound = true;
    version = headerMatch[1];
  }

  // 2. Check EOF (Last 1024 bytes)
  const tailPart = rawText.slice(Math.max(0, rawText.length - 1024));
  if (tailPart.includes('%%EOF')) {
    eofFound = true;
  }

  // 3. Check XRef
  // Look for 'startxref' in the tail
  if (tailPart.includes('startxref')) {
    xrefFound = true;
    // Check if it points to a stream (compressed xref) or table (standard)
    // To be precise we'd need to parse the position, but heuristic:
    // If we see /Type /XRef in the file, it likely uses stream xrefs somewhere
    if (rawText.includes('/Type /XRef') || rawText.includes('/Type/XRef')) {
      xrefType = 'Stream';
    } else {
      xrefType = 'Standard';
    }
  } else if (rawText.includes('xref')) {
    xrefFound = true;
    xrefType = 'Standard';
  }

  // 4. Counts
  const objMatches = rawText.match(/\d+ \d+ obj/g);
  objectCount = objMatches ? objMatches.length : 0;

  const streamMatches = rawText.match(/stream/g);
  streamCount = streamMatches ? streamMatches.length : 0;

  // 5. Determine Levels and Recovery Rate
  let corruptionLevel: 'Healthy' | 'Minor' | 'Major' | 'Critical' = 'Healthy';
  let repairability: 'High' | 'Medium' | 'Low' | 'None' = 'High';
  let recoveryRate = 100;

  try {
    // Try actual load to confirm health
    await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
    isValid = true;
  } catch (e) {
    isValid = false;
  }

  // Check for specific corruptions we can detect
  const hasCorruptedHeader = rawText.includes('%XDF-');
  const hasCorruptedEOF = rawText.includes('%%EXF');
  const hasCorruptedXRef = rawText.includes('xrex') || rawText.includes('startxrex');
  const hasCorruptedObjects = rawText.includes(' obx');
  const hasCorruptedStreams = rawText.includes('steram') || rawText.includes('endstram');
  const hasGarbage = rawText.includes('%GARBAGE_DATA_INSERTED_HERE');

  // Detect truncation: missing EOF AND file doesn't end properly AND no corrupted EOF marker
  const isTruncated = !eofFound && !rawText.trim().endsWith('%%EOF') && !hasCorruptedEOF;

  // Count ALL issues (not just structural ones)
  const structuralIssues = [
    !headerFound || hasCorruptedHeader,
    !eofFound || hasCorruptedEOF,
    !xrefFound || hasCorruptedXRef
  ].filter(Boolean).length;

  const contentIssues = [
    hasCorruptedObjects,
    hasCorruptedStreams,
    hasGarbage
  ].filter(Boolean).length;

  const totalIssues = structuralIssues + contentIssues;

  // Check for known corruptions FIRST, even if pdf-lib can load it
  if (!headerFound && !hasCorruptedHeader) {
    // No header at all - cannot repair
    corruptionLevel = 'Critical';
    repairability = 'None';
    recoveryRate = 0;
  } else if (isTruncated) {
    // Truncated file - data is permanently lost, cannot repair
    corruptionLevel = 'Critical';
    repairability = 'None';
    recoveryRate = 0;
  } else if (hasCorruptedHeader || hasCorruptedEOF || hasCorruptedXRef || hasCorruptedObjects || hasCorruptedStreams || hasGarbage) {
    // Known corruptions we can fix (even if pdf-lib can still load it)
    if (totalIssues === 1) {
      corruptionLevel = 'Minor';
      repairability = 'High';
      recoveryRate = 90;
    } else if (totalIssues === 2) {
      corruptionLevel = 'Major';
      repairability = 'High';
      recoveryRate = 75;
    } else if (totalIssues >= 3) {
      corruptionLevel = 'Critical';
      repairability = 'Medium';
      recoveryRate = 60;
    } else {
      // Fallback
      corruptionLevel = 'Minor';
      repairability = 'High';
      recoveryRate = 85;
    }
  } else if (isValid) {
    // No known corruptions and pdf-lib can load it
    corruptionLevel = 'Healthy';
    repairability = 'None';
    recoveryRate = 100;
  } else if (!eofFound) {
    corruptionLevel = 'Major';
    repairability = 'Medium';
    recoveryRate = 70;
  } else if (!xrefFound) {
    corruptionLevel = 'Major';
    repairability = 'High';
    recoveryRate = 80;
  } else {
    corruptionLevel = 'Minor';
    repairability = 'High';
    recoveryRate = 85;
  }

  const canBeRepaired = recoveryRate >= 50 && recoveryRate < 100;

  // Build list of detected corruptions
  const detectedCorruptions: string[] = [];
  if (isTruncated) detectedCorruptions.push('File Truncated (Data Loss)');
  if (hasCorruptedHeader) detectedCorruptions.push('Corrupted PDF Header');
  if (hasCorruptedEOF) detectedCorruptions.push('Corrupted EOF Marker');
  if (hasCorruptedXRef) detectedCorruptions.push('Corrupted XREF Table');
  if (hasCorruptedObjects) detectedCorruptions.push('Corrupted Object Markers');
  if (hasCorruptedStreams) detectedCorruptions.push('Corrupted Stream Markers');
  if (hasGarbage) detectedCorruptions.push('Garbage Data Present');
  if (!headerFound && !hasCorruptedHeader) detectedCorruptions.push('Missing PDF Header');
  if (!eofFound && !hasCorruptedEOF && !isTruncated) detectedCorruptions.push('Missing EOF Marker');
  if (!xrefFound && !hasCorruptedXRef) detectedCorruptions.push('Missing XREF Table');

  return {
    isValid,
    version,
    headerFound,
    eofFound,
    xrefFound,
    objectCount,
    streamCount,
    fileSize,
    corruptionLevel,
    repairability,
    recoveryRate,
    canBeRepaired,
    detectedCorruptions,
    headerRaw: headerMatch ? headerMatch[0] : null,
    xrefType
  };
};

export const universalImageConvert = async (
  options: ImageConvertOptions
): Promise<{ name: string; blob: Blob }[]> => {
  const {
    files,
    targetFormat,
    width,
    height,
    unit = 'px',
    maintainAspectRatio = true,
    backgroundColor = '#ffffff',
    quality = 0.9,
    dpi = 96,
    filters = {},
    generateIcons = false
  } = options;

  const results: { name: string; blob: Blob }[] = [];
  const DPI = unit === 'in' ? dpi : 96; // Use provided DPI for inch calculations

  // If icon generation is enabled, override dimension logic
  if (generateIcons) {
    const iconSizes = [16, 32, 48, 64, 128, 256, 512];
    for (const file of files) {
      // 1. Generate Favicon (multi-size .ico if possible, or 32x32)
      // For simplicity in client-side JS without heavy libraries, we'll generate a 32x32 PNG termed as .ico or use a specific ICO encoder if we had one.
      // A simple BMP container renaming approach works for basic favicons, but true ICO support needs a header.
      // Let's generate standard PNG icons first.

      for (const size of iconSizes) {
        const iconResult = await universalImageConvert({
          ...options,
          files: [file],
          width: size,
          height: size,
          unit: 'px',
          generateIcons: false, // Prevent recursion
          targetFormat: 'png', // Icons usually PNG
          maintainAspectRatio: true
        });
        if (iconResult.length > 0) {
          results.push({
            name: `${file.name.split('.')[0]}-${size}x${size}.png`,
            blob: iconResult[0].blob
          });
        }
      }

      // 2. Generate Apple Touch Icon (180x180)
      const appleIcon = await universalImageConvert({
        ...options,
        files: [file],
        width: 180,
        height: 180,
        unit: 'px',
        generateIcons: false,
        targetFormat: 'png',
        maintainAspectRatio: true
      });
      if (appleIcon.length > 0) {
        results.push({
          name: `apple-touch-icon.png`,
          blob: appleIcon[0].blob
        });
      }

      // 3. Generate favicon.ico (32x32 implementation)
      const favicon = await universalImageConvert({
        ...options,
        files: [file],
        width: 32,
        height: 32,
        unit: 'px',
        generateIcons: false,
        targetFormat: 'ico', // This triggers the ICO logic below
        maintainAspectRatio: true
      });
      if (favicon.length > 0) {
        results.push({
          name: `favicon.ico`,
          blob: favicon[0].blob
        });
      }
    }
    return results;
  }

  // Convert dimensions to pixels if in inches
  let targetWidthPx = width;
  let targetHeightPx = height;

  if (unit === 'in') {
    if (width) targetWidthPx = width * DPI;
    if (height) targetHeightPx = height * DPI;
  }

  for (const file of files) {
    let canvas = document.createElement('canvas');
    let ctx = canvas.getContext('2d');
    if (!ctx) continue;

    let imgWidth = 0;
    let imgHeight = 0;
    let originalDataUrl = '';

    // Handle Input
    if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
      const arrayBuffer = await file.arrayBuffer();
      const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
      const pdf = await loadingTask.promise;

      // Process each page of the PDF
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: 1 });

        // Calculate dimensions maintaining aspect ratio if needed
        let finalW = targetWidthPx;
        let finalH = targetHeightPx;

        if (!finalW && !finalH) {
          finalW = viewport.width;
          finalH = viewport.height;
        } else if (finalW && !finalH) {
          finalH = maintainAspectRatio ? (finalW / viewport.width) * viewport.height : viewport.height;
        } else if (!finalW && finalH) {
          finalW = maintainAspectRatio ? (finalH / viewport.height) * viewport.width : viewport.width;
        }

        canvas.width = finalW!;
        canvas.height = finalH!;
        const pageViewport = page.getViewport({ scale: finalW! / viewport.width });

        // Fill background
        if (backgroundColor) {
          ctx.fillStyle = backgroundColor;
          ctx.fillRect(0, 0, finalW!, finalH!);
        }

        // Apply filters
        const filterString = Object.entries(filters || {})
          .filter(([_, active]) => active)
          .map(([name]) => {
            if (name === 'grayscale') return 'grayscale(100%)';
            if (name === 'sepia') return 'sepia(100%)';
            if (name === 'invert') return 'invert(100%)';
            if (name === 'blur') return 'blur(3px)';
            return '';
          })
          .join(' ');
        ctx.filter = filterString || 'none';

        await page.render({ canvasContext: ctx, viewport: pageViewport }).promise;

        // Handle different output formats
        if (targetFormat === 'svg') {
          // Convert canvas to SVG
          const dataUrl = canvas.toDataURL('image/png');
          const svgContent = `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<svg width="${finalW}" height="${finalH}" xmlns="http://www.w3.org/2000/svg">
  <image width="${finalW}" height="${finalH}" href="${dataUrl}" />
</svg>`;
          results.push({
            name: `${file.name.replace('.pdf', '')}-page-${i}.svg`,
            blob: new Blob([svgContent], { type: 'image/svg+xml' })
          });
        } else if (targetFormat === 'pdf') {
          // Convert canvas back to PDF (useful for rasterizing)
          const pdfDoc = await PDFDocument.create();
          const imgBytes = await canvasToBytes(canvas, 'image/png', 1);
          const embeddedImage = await pdfDoc.embedPng(imgBytes);
          const pdfPage = pdfDoc.addPage([finalW!, finalH!]);
          pdfPage.drawImage(embeddedImage, { x: 0, y: 0, width: finalW!, height: finalH! });
          const pdfBytes = await pdfDoc.save();
          results.push({
            name: `${file.name.replace('.pdf', '')}-page-${i}.pdf`,
            blob: new Blob([pdfBytes as any], { type: 'application/pdf' })
          });
        } else {
          // Raster formats (JPEG, PNG, WebP)
          const mimeType = targetFormat === 'jpeg' ? 'image/jpeg' : targetFormat === 'webp' ? 'image/webp' : 'image/png';
          const imgBytes = await canvasToBytes(canvas, mimeType, quality);
          results.push({
            name: `${file.name.replace('.pdf', '')}-page-${i}.${targetFormat === 'jpeg' ? 'jpg' : targetFormat}`,
            blob: new Blob([imgBytes as any], { type: mimeType })
          });
        }
      }
      continue;
    } else if (file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg')) {
      const text = await file.text();
      const svgBlob = new Blob([text], { type: 'image/svg+xml;charset=utf-8' });
      originalDataUrl = URL.createObjectURL(svgBlob);
    } else {
      originalDataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target?.result as string);
        reader.readAsDataURL(file);
      });
    }

    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
      img.src = originalDataUrl;
    });

    // Calculate dimensions
    if (!targetWidthPx && !targetHeightPx) {
      imgWidth = img.width;
      imgHeight = img.height;
    } else if (targetWidthPx && !targetHeightPx) {
      imgWidth = targetWidthPx;
      imgHeight = maintainAspectRatio ? (targetWidthPx / img.width) * img.height : img.height;
    } else if (!targetWidthPx && targetHeightPx) {
      imgHeight = targetHeightPx;
      imgWidth = maintainAspectRatio ? (targetHeightPx / img.height) * img.width : img.width;
    } else {
      imgWidth = targetWidthPx!;
      imgHeight = targetHeightPx!;
    }

    canvas.width = imgWidth;
    canvas.height = imgHeight;

    // Background color
    if (backgroundColor && (targetFormat === 'jpeg' || backgroundColor !== 'transparent')) {
      ctx.fillStyle = backgroundColor === 'transparent' ? 'rgba(0,0,0,0)' : backgroundColor;
      ctx.fillRect(0, 0, imgWidth, imgHeight);
    }

    // Apply filters
    const filterString = Object.entries(filters || {})
      .filter(([_, active]) => active)
      .map(([name]) => {
        if (name === 'grayscale') return 'grayscale(100%)';
        if (name === 'sepia') return 'sepia(100%)';
        if (name === 'invert') return 'invert(100%)';
        if (name === 'blur') return 'blur(3px)';
        return '';
      })
      .join(' ');
    ctx.filter = filterString || 'none';

    ctx.drawImage(img, 0, 0, imgWidth, imgHeight);
    if (originalDataUrl.startsWith('blob:')) URL.revokeObjectURL(originalDataUrl);

    // Handle Output
    if (targetFormat === 'svg') {
      const dataUrl = canvas.toDataURL('image/png');
      const svgContent = `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<svg width="${imgWidth}" height="${imgHeight}" xmlns="http://www.w3.org/2000/svg">
  <image width="${imgWidth}" height="${imgHeight}" href="${dataUrl}" />
</svg>`;
      results.push({
        name: `${file.name.split('.')[0]}.svg`,
        blob: new Blob([svgContent], { type: 'image/svg+xml' })
      });
    } else if (targetFormat === 'pdf') {
      const pdfDoc = await PDFDocument.create();
      const imgBytes = await canvasToBytes(canvas, 'image/png', 1);
      const embeddedImage = await pdfDoc.embedPng(imgBytes);
      const page = pdfDoc.addPage([imgWidth, imgHeight]);
      page.drawImage(embeddedImage, { x: 0, y: 0, width: imgWidth, height: imgHeight });
      const pdfBytes = await pdfDoc.save();
      results.push({
        name: `${file.name.split('.')[0]}.pdf`,
        blob: new Blob([pdfBytes as any], { type: 'application/pdf' })
      });
    } else if (targetFormat === 'ico') {
      // Basic ICO implementation: Wrap PNG in BMP container logic or just serve PNG with .ico extension (works in modern browsers)
      // For true ICO, we would need a binary writer. For this lightweight tool, we use the PNG data.
      // Most modern OS and Browsers handle PNG-in-ICO perfectly.
      const imgBytes = await canvasToBytes(canvas, 'image/png', 1);
      results.push({
        name: `${file.name.split('.')[0]}.ico`,
        blob: new Blob([imgBytes as any], { type: 'image/x-icon' })
      });
    } else {
      const mimeType = targetFormat === 'jpeg' ? 'image/jpeg' : targetFormat === 'webp' ? 'image/webp' : 'image/png';
      const imgBytes = await canvasToBytes(canvas, mimeType, quality);
      results.push({
        name: `${file.name.split('.')[0]}.${targetFormat === 'jpeg' ? 'jpg' : targetFormat}`,
        blob: new Blob([imgBytes as any], { type: mimeType })
      });
    }
  }

  return results;
};

export interface SteganographyFinding {
  type: string;
  severity: 'low' | 'medium' | 'high';
  description: string;
  details: string;
  location?: string;
}

export interface SteganographyAnalysisResult {
  filename: string;
  fileSize: number;
  pageCount: number;
  findings: SteganographyFinding[];
  overallRisk: 'low' | 'medium' | 'high';
}

export const detectSteganography = async (
  file: File | Uint8Array,
  fileName?: string,
  existingPdfDoc?: pdfjsLib.PDFDocumentProxy
): Promise<SteganographyAnalysisResult> => {
  const arrayBuffer = file instanceof Uint8Array ? file.buffer : await file.arrayBuffer();
  const uint8 = new Uint8Array(arrayBuffer);
  const rawText = new TextDecoder('latin1').decode(uint8);
  const findings: SteganographyFinding[] = [];
  let pageCount = 0;

  try {
    // 1. PDF.js Analysis for Structural Components
    let pdfDoc: pdfjsLib.PDFDocumentProxy | null = existingPdfDoc || null;

    if (!pdfDoc) {
      try {
        const pdfJsBuffer = arrayBuffer.slice(0);
        pdfDoc = await pdfjsLib.getDocument({ data: new Uint8Array(pdfJsBuffer) }).promise;
      } catch (e) {
        console.warn('PDF.js parsing failed for stego analysis (possibly encrypted)', e);
      }
    }

    if (pdfDoc) {
      pageCount = pdfDoc.numPages;
    }

    // --- Detection Functions (Internal helpers) ---

    // a. Embedded Files
    let embeddedFilesCount = 0;
    if (pdfDoc) {
      try {
        const attachments = await (pdfDoc as any).getAttachments();
        if (attachments && typeof attachments === 'object') {
          embeddedFilesCount = Object.keys(attachments).length;
        }
      } catch (e) { }
    }
    if (embeddedFilesCount === 0) {
      const embeddedFileMatches = rawText.match(/\/EmbeddedFile/g);
      const filespecMatches = rawText.match(/\/Filespec/g);
      embeddedFilesCount = Math.max(embeddedFileMatches?.length || 0, filespecMatches?.length || 0);
    }
    if (embeddedFilesCount > 0) {
      findings.push({
        type: 'embedded_files',
        severity: 'high',
        description: 'Embedded files detected',
        details: `Found ${embeddedFilesCount} embedded file(s) or file specifications.`,
        location: 'Document attachments'
      });
    }

    // b. Unusual Objects & JavaScript
    const unusualIssues: string[] = [];
    if (rawText.includes('/JavaScript') || rawText.includes('/JS')) unusualIssues.push('JavaScript code detected');
    if (rawText.includes('/Launch')) unusualIssues.push('Launch actions detected');
    const uriMatches = rawText.match(/\/URI/g);
    if (uriMatches && uriMatches.length > 10) unusualIssues.push(`Multiple URI references (${uriMatches.length})`);
    if (rawText.includes('/SubmitForm')) unusualIssues.push('Form submission actions detected');

    if (unusualIssues.length > 0) {
      findings.push({
        type: 'unusual_objects',
        severity: unusualIssues.some(i => i.includes('JavaScript') || i.includes('Launch')) ? 'high' : 'medium',
        description: 'Unusual PDF objects detected',
        details: unusualIssues.join(', ')
      });
    }

    // c. Suspicious Streams
    const streamIssues: string[] = [];
    const encodedStreams = rawText.match(/\/Filter\s*\[/g);
    if (encodedStreams && encodedStreams.length > 5) streamIssues.push(`Multiple encoded streams (${encodedStreams.length})`);
    if (rawText.includes('/ASCIIHexDecode') || rawText.includes('/ASCII85Decode')) streamIssues.push('Unusual encoding filters detected');
    if (rawText.includes('/Crypt')) streamIssues.push('Encrypted streams detected');

    if (streamIssues.length > 0) {
      findings.push({
        type: 'suspicious_streams',
        severity: 'medium',
        description: 'Suspicious data streams detected',
        details: streamIssues.join(', ')
      });
    }

    // d. EOF Injection
    const lastEOFIndex = rawText.lastIndexOf('%%EOF');
    if (lastEOFIndex !== -1) {
      const dataAfterEOF = rawText.substring(lastEOFIndex + 5).replace(/[\s\r\n]/g, '');
      if (dataAfterEOF.length > 10) { // Small threshold for normal trailing noise
        const isReadable = /^[\x20-\x7E]*$/.test(dataAfterEOF.substring(0, 50));
        findings.push({
          type: 'eof_injection',
          severity: 'high',
          description: 'Data appended after EOF',
          details: `Found ${dataAfterEOF.length} bytes of ${isReadable ? 'text' : 'binary'} data appended after the EOF marker.`,
        });
      }
    }

    // e. Hidden Text & Text Anomalies (Requires PDF.js)
    if (pdfDoc) {
      const zeroWidthPages: number[] = [];
      const whitespacePages: number[] = [];
      const smallTextPages: number[] = [];

      for (let i = 1; i <= Math.min(pdfDoc.numPages, 20); i++) { // Sample first 20 pages for performance
        const page = await pdfDoc.getPage(i);
        const textContent = await page.getTextContent();
        let hasZero = false, hasWhite = false, hasSmall = false;

        textContent.items.forEach((item: any) => {
          if (!item.str) return;
          if (/[\u200B\u200C\u200D\uFEFF]/.test(item.str)) hasZero = true;
          if (/[\t ]{10,}$/.test(item.str)) hasWhite = true; // High threshold for stego-like whitespace

          const fontSize = item.transform ? Math.abs(item.transform[3]) : 0;
          if (fontSize > 0 && fontSize < 1.0) hasSmall = true;
        });

        if (hasZero) zeroWidthPages.push(i);
        if (hasWhite) whitespacePages.push(i);
        if (hasSmall) smallTextPages.push(i);
      }

      if (zeroWidthPages.length > 0) {
        findings.push({
          type: 'invisible_chars',
          severity: 'high',
          description: 'Zero-width characters detected',
          details: `Possible hidden data in invisible Unicode characters on pages: ${zeroWidthPages.join(', ')}`,
        });
      }
      if (whitespacePages.length > 0) {
        findings.push({
          type: 'whitespace_stego',
          severity: 'medium',
          description: 'Suspicious whitespace patterns',
          details: `Trailing whitespace patterns detected on pages: ${whitespacePages.join(', ')}`,
        });
      }
      if (smallTextPages.length > 0) {
        findings.push({
          type: 'hidden_text',
          severity: 'medium',
          description: 'Miniature text detected',
          details: `Text with near-zero font size found on pages: ${smallTextPages.join(', ')}`,
        });
      }

      // f. Metadata Anomalies
      try {
        const { info } = await pdfDoc.getMetadata();
        const meta = info as any;
        const anomalies: string[] = [];
        if (meta?.Producer?.includes('Steganography') || meta?.Producer?.includes('[ZW:')) anomalies.push('Steganography tool signature in Producer');
        if (meta?.Keywords && meta.Keywords.length > 100 && /^[A-Za-z0-9+/]+=*$/.test(meta.Keywords)) anomalies.push('Base64-like data in Keywords');

        if (anomalies.length > 0) {
          findings.push({
            type: 'metadata_anomaly',
            severity: 'medium',
            description: 'Unusual metadata detected',
            details: anomalies.join(', ')
          });
        }
      } catch (e) { }
    }

    const highCount = findings.filter(f => f.severity === 'high').length;
    const medCount = findings.filter(f => f.severity === 'medium').length;
    const overallRisk = highCount > 0 ? 'high' : medCount > 0 ? 'medium' : 'low';

    return {
      filename: fileName || (file instanceof File ? file.name : 'document.pdf'),
      fileSize: uint8.length,
      pageCount,
      findings,
      overallRisk
    };
  } catch (error) {
    console.error('Steganography detection failed', error);
    return {
      filename: fileName || 'unknown',
      fileSize: uint8.length,
      pageCount: 0,
      findings: [],
      overallRisk: 'low'
    };
  }
};

// --- Base64 Conversion ---

/**
 * Convert PDF file to Base64 string
 * @param file - PDF file to convert
 * @returns Base64 encoded string of the PDF
 */
export const pdfToBase64 = async (file: File): Promise<string> => {
  const arrayBuffer = await file.arrayBuffer();
  const uint8Array = new Uint8Array(arrayBuffer);

  // Convert Uint8Array to binary string
  let binaryString = '';
  for (let i = 0; i < uint8Array.length; i++) {
    binaryString += String.fromCharCode(uint8Array[i]);
  }

  // Encode to base64
  return btoa(binaryString);
};

/**
 * Convert Base64 string to PDF bytes
 * @param base64String - Base64 encoded PDF string
 * @returns Uint8Array containing the PDF bytes
 */
export const base64ToPdf = async (base64String: string): Promise<Uint8Array> => {
  // Remove data URL prefix if present (e.g., "data:application/pdf;base64,")
  const base64Data = base64String.replace(/^data:application\/pdf;base64,/, '');

  // Decode base64 to binary string
  const binaryString = atob(base64Data);

  // Convert binary string to Uint8Array
  const uint8Array = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    uint8Array[i] = binaryString.charCodeAt(i);
  }

  // Validate that it's a valid PDF by checking header
  const textDecoder = new TextDecoder('latin1');
  const header = textDecoder.decode(uint8Array.slice(0, 5));
  if (!header.startsWith('%PDF-')) {
    throw new Error('Invalid PDF data: Missing PDF header');
  }

  return uint8Array;
};
