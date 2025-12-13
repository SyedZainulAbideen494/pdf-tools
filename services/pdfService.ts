// @ts-ignore
import { PDFDocument, degrees, StandardFonts, rgb } from 'https://esm.sh/pdf-lib@1.17.1?bundle';
import * as pdfjsLib from 'pdfjs-dist';
import { CompressionLevel } from '../types';

// Set the worker source for PDF.js
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://esm.sh/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';

// --- Merge Logic ---

export const mergePdfs = async (files: File[], compression: CompressionLevel = CompressionLevel.NONE): Promise<Uint8Array> => {
  // NONE and LOSSLESS both use the original merge strategy, which creates a new clean PDF structure.
  // This effectively performs "garbage collection" on the file structure without rasterizing content.
  if (compression === CompressionLevel.NONE || compression === CompressionLevel.LOSSLESS) {
    return mergePdfsOriginal(files);
  } else {
    return compressAndMergePdfs(files, compression);
  }
};

const mergePdfsOriginal = async (files: File[]): Promise<Uint8Array> => {
  const mergedPdf = await PDFDocument.create();

  for (const file of files) {
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await PDFDocument.load(arrayBuffer);
    const copiedPages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
    copiedPages.forEach((page) => mergedPdf.addPage(page));
  }

  return mergedPdf.save();
};

const compressAndMergePdfs = async (files: File[], level: CompressionLevel): Promise<Uint8Array> => {
  const mergedPdf = await PDFDocument.create();

  const scale = level === CompressionLevel.HIGH ? 1.0 : 1.5;
  const quality = level === CompressionLevel.HIGH ? 0.5 : 0.7;

  for (const file of files) {
    const arrayBuffer = await file.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
    const pdfDoc = await loadingTask.promise;

    for (let i = 1; i <= pdfDoc.numPages; i++) {
      const page = await pdfDoc.getPage(i);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const context = canvas.getContext('2d');

      if (!context) continue;
      await page.render({ canvasContext: context, viewport }).promise;

      const imgDataUrl = canvas.toDataURL('image/jpeg', quality);
      const res = await fetch(imgDataUrl);
      const imgBytes = await res.arrayBuffer();

      const embeddedImage = await mergedPdf.embedJpg(imgBytes);
      const newPage = mergedPdf.addPage([viewport.width, viewport.height]);

      newPage.drawImage(embeddedImage, {
        x: 0,
        y: 0,
        width: viewport.width,
        height: viewport.height,
      });
    }
  }

  return mergedPdf.save();
};

// --- Compress Logic (Single File) ---

export const compressPdf = async (file: File, level: CompressionLevel): Promise<Uint8Array> => {
  // Reuse existing logic
  return mergePdfs([file], level);
};

// --- Split Logic ---

export const splitPdf = async (file: File, pageRanges: string): Promise<Uint8Array> => {
  const arrayBuffer = await file.arrayBuffer();
  const sourcePdf = await PDFDocument.load(arrayBuffer);
  const newPdf = await PDFDocument.create();
  const totalPages = sourcePdf.getPageCount();

  // Parse ranges "1, 3-5, 7" -> 0-based indices [0, 2, 3, 4, 6]
  const indices = new Set<number>();
  const parts = pageRanges.split(',').map(p => p.trim());

  for (const part of parts) {
    if (part.includes('-')) {
      const [start, end] = part.split('-').map(n => parseInt(n));
      if (!isNaN(start) && !isNaN(end)) {
        for (let i = start; i <= end; i++) {
          if (i >= 1 && i <= totalPages) indices.add(i - 1);
        }
      }
    } else {
      const pageNum = parseInt(part);
      if (!isNaN(pageNum) && pageNum >= 1 && pageNum <= totalPages) {
        indices.add(pageNum - 1);
      }
    }
  }

  const sortedIndices = Array.from(indices).sort((a, b) => a - b);
  if (sortedIndices.length === 0) throw new Error("No valid pages selected");

  const copiedPages = await newPdf.copyPages(sourcePdf, sortedIndices);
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

// --- Page Number Logic ---

export type PageNumberPosition = 'tl' | 'tc' | 'tr' | 'bl' | 'bc' | 'br';
export type PageNumberFormat = 'n' | 'p-n' | 'p-n-of-total';

export const addPageNumbers = async (
  file: File,
  startFrom: number,
  position: PageNumberPosition,
  format: PageNumberFormat
): Promise<Uint8Array> => {
  const arrayBuffer = await file.arrayBuffer();
  const pdfDoc = await PDFDocument.load(arrayBuffer);
  const helveticaFont = await pdfDoc.embedFont(StandardFonts.Helvetica);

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
    const textWidth = helveticaFont.widthOfTextAtSize(text, fontSize);
    const textHeight = helveticaFont.heightAtSize(fontSize);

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
      font: helveticaFont,
      color: rgb(0, 0, 0),
    });
  }

  return pdfDoc.save();
};

// --- Watermark Logic ---

export type WatermarkPosition = 'center' | 'top' | 'bottom' | 'tl' | 'tr' | 'bl' | 'br';

const hexToRgb = (hex: string) => {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  return { r, g, b };
};

export const watermarkPdf = async (
  file: File,
  text: string,
  position: WatermarkPosition,
  colorHex: string,
  opacity: number
): Promise<Uint8Array> => {
  const arrayBuffer = await file.arrayBuffer();
  const pdfDoc = await PDFDocument.load(arrayBuffer);
  // Use Bold font for watermarks as they need to stand out
  const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const color = hexToRgb(colorHex);

  const pages = pdfDoc.getPages();

  pages.forEach((page) => {
    const { width, height } = page.getSize();

    // Dynamic sizing logic based on page size
    let fontSize = 0;
    let x = 0;
    let y = 0;
    let rotate = degrees(0);

    if (position === 'center') {
      // Large, rotated 45 degrees
      fontSize = Math.min(width, height) / 5; // Responsive size
      const textWidth = font.widthOfTextAtSize(text, fontSize);
      const textHeight = font.heightAtSize(fontSize);

      x = (width / 2) - (textWidth / 2) * 0.707; // Approx for 45deg
      y = (height / 2) - (textHeight / 2);
      rotate = degrees(45);

      // Re-center for rotation
      // Center of page
      const cx = width / 2;
      const cy = height / 2;
      // We rely on drawText centering behavior roughly or calculate offset manually
      // For simplicity in PDF-lib, simpler to just calculate center
      x = cx - (textWidth / 2) * Math.cos(Math.PI / 4);
      y = cy - (textWidth / 2) * Math.sin(Math.PI / 4);

    } else {
      // Non-rotated stamps
      fontSize = Math.min(width, height) / 15; // Smaller stamp size
      const textWidth = font.widthOfTextAtSize(text, fontSize);
      const textHeight = font.heightAtSize(fontSize);
      const margin = 30;

      if (position === 'top') {
        x = (width / 2) - (textWidth / 2);
        y = height - margin - textHeight;
      } else if (position === 'bottom') {
        x = (width / 2) - (textWidth / 2);
        y = margin;
      } else if (position === 'tl') {
        x = margin;
        y = height - margin - textHeight;
      } else if (position === 'tr') {
        x = width - margin - textWidth;
        y = height - margin - textHeight;
      } else if (position === 'bl') {
        x = margin;
        y = margin;
      } else if (position === 'br') {
        x = width - margin - textWidth;
        y = margin;
      }
    }

    page.drawText(text, {
      x,
      y,
      size: fontSize,
      font,
      color: rgb(color.r, color.g, color.b),
      opacity: opacity,
      rotate: rotate,
    });
  });

  return pdfDoc.save();
};

// --- Encrypt Logic ---

export interface EncryptionConfig {
  userPassword?: string;
  ownerPassword?: string;
  permissions: {
    printing: boolean;
    modifying: boolean;
    copying: boolean;
  };
}

export const encryptPdf = async (file: File, config: EncryptionConfig): Promise<Uint8Array> => {
  const arrayBuffer = await file.arrayBuffer();
  const pdfDoc = await PDFDocument.load(arrayBuffer);


  // Check if encrypt method exists (requires Secure Context generally)
  // @ts-ignore
  if (typeof pdfDoc.encrypt !== 'function') {
    if (!window.isSecureContext) {
      throw new Error("Encryption requires a secure context (HTTPS).");
    }
    throw new Error("Encryption module missing. Please reload or check connection.");
  }

  // @ts-ignore
  pdfDoc.encrypt({
    userPassword: config.userPassword || '',
    ownerPassword: config.ownerPassword || config.userPassword || '',
    permissions: {
      printing: config.permissions.printing ? 'highResolution' : undefined,
      modifying: config.permissions.modifying,
      copying: config.permissions.copying,
      annotating: config.permissions.modifying,
      fillingForms: config.permissions.modifying,
      contentAccessibility: true, // Keep accessible for screen readers by default
    },
  });

  return pdfDoc.save();
};

// --- Metadata Logic ---

export interface PdfMetadata {
  title?: string;
  author?: string;
  subject?: string;
  keywords?: string[];
  creator?: string;
  producer?: string;
  creationDate?: Date;
  modificationDate?: Date;
}

export const getPdfMetadata = async (file: File): Promise<PdfMetadata> => {
  const arrayBuffer = await file.arrayBuffer();
  const pdfDoc = await PDFDocument.load(arrayBuffer);

  return {
    title: pdfDoc.getTitle(),
    author: pdfDoc.getAuthor(),
    subject: pdfDoc.getSubject(),
    // pdf-lib returns string for keywords, but we want to handle array for the UI usually
    // Note: getKeywords returns a string, setKeywords takes string[]
    keywords: pdfDoc.getKeywords() ? pdfDoc.getKeywords()?.split(/[;,]/).map(k => k.trim()).filter(k => k.length > 0) : [],
    creator: pdfDoc.getCreator(),
    producer: pdfDoc.getProducer(),
    creationDate: pdfDoc.getCreationDate(),
    modificationDate: pdfDoc.getModificationDate()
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

// --- Signature Logic ---

export const addSignatureToPdf = async (
  file: File,
  pngImageBase64: string,
  pageIndex: number,
  x: number,
  y: number,
  scale: number = 0.5
): Promise<Uint8Array> => {
  const arrayBuffer = await file.arrayBuffer();
  const pdfDoc = await PDFDocument.load(arrayBuffer);
  const pages = pdfDoc.getPages();

  if (pageIndex < 0 || pageIndex >= pages.length) {
    throw new Error('Invalid page index');
  }

  const page = pages[pageIndex];

  // Embed the signature image
  const signatureImage = await pdfDoc.embedPng(pngImageBase64);
  const { width, height } = signatureImage.scale(scale);

  // Note: PDF coordinates start from bottom-left
  // The UI gives us top-left coordinates relative to the viewport. 
  // We need to assume the caller handles the conversion or we handle it if we knew page height.
  // In this implementation, we assume X and Y are already in PDF coordinate space (Bottom-Left origin)
  // OR we assume they are top-left and convert them if we have the height.
  // Let's assume the View passes standardized Top-Left coordinates relative to the page dimensions
  // and we convert to Bottom-Left here.

  // Actually, standard usage in this app will be simpler if we let the component calculate the exact PDF x/y
  // But let's handle the inversion here for convenience if we pass height:
  // page.drawImage(signatureImage, { x, y: page.getHeight() - y - height, width, height });

  // For this generic service, let's assume `x` and `y` are the Bottom-Left coordinates where the image should start.
  page.drawImage(signatureImage, {
    x: x,
    y: y,
    width: width,
    height: height,
  });

  return pdfDoc.save();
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


// --- Utilities ---

export const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};