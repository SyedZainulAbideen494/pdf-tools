import { PDFDocument, degrees, StandardFonts, rgb, PDFTextField, PDFCheckBox, PDFDropdown, PDFRadioGroup, PDFOptionList, PDFButton } from '@cantoo/pdf-lib';
import { encryptPDF } from '@pdfsmaller/pdf-encrypt-lite';
import * as pdfjsLib from 'pdfjs-dist';
import { CompressionLevel, CompressionConfig, CompressionEstimate } from '../types';

// Set the worker source for PDF.js
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://esm.sh/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';

// --- Merge Logic ---

export const mergePdfs = async (files: File[], compression: CompressionLevel = CompressionLevel.NONE, customDpi?: number, customQuality?: number): Promise<Uint8Array> => {
  // NONE and LOSSLESS both use the original merge strategy, which creates a new clean PDF structure.
  // This effectively performs "garbage collection" on the file structure without rasterizing content.
  if (compression === CompressionLevel.NONE || compression === CompressionLevel.LOSSLESS) {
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

  return mergedPdf.save();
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
        dpi = 96; // Standard low-res for screen
        quality = 0.4; // Aggressive JPEG compression
        break;
      case CompressionLevel.MEDIUM:
        dpi = 120; // Improved "Balanced"
        quality = 0.55; // Better savings than 0.7
        break;
      default:
        dpi = 120;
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
      const scale = getSafeScale(originalViewport.width, originalViewport.height, dpi);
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
      const newPage = mergedPdf.addPage([viewport.width, viewport.height]);

      newPage.drawImage(embeddedImage, {
        x: 0,
        y: 0,
        width: viewport.width,
        height: viewport.height,
      });
    }
  }

  const outputBytes = await mergedPdf.save();

  // Safeguard: If we are compressing only ONE file and it got bigger (due to rasterization), return original
  if (files.length === 1) {
    const originalBytes = await files[0].arrayBuffer();
    if (outputBytes.length > originalBytes.byteLength) {
      console.log('Compression increased size, returning original file');
      return new Uint8Array(originalBytes);
    }
  }

  return outputBytes;
};

// --- Compress Logic (Single File) ---

export const compressPdf = async (file: File, config: CompressionConfig): Promise<Uint8Array> => {
  const { level, dpi, quality } = config;

  if (level === CompressionLevel.NONE || level === CompressionLevel.LOSSLESS) {
    return mergePdfs([file], level);
  } else {
    return mergePdfs([file], level, dpi, quality);
  }
};

// Estimate compression size based on settings
export const estimateCompressionSize = async (file: File, config: CompressionConfig): Promise<CompressionEstimate> => {
  const originalSize = file.size;
  let estimatedSize = originalSize;
  let compressionRatio = 1.0;

  const { level, dpi } = config;

  // Estimation based on compression level
  if (level === CompressionLevel.LOSSLESS) {
    // Lossless typically achieves 5-15% reduction
    compressionRatio = 0.9;
    estimatedSize = Math.round(originalSize * compressionRatio);
  } else if (level === CompressionLevel.MEDIUM || (level === CompressionLevel.CUSTOM && dpi === 120)) {
    // Medium rasterization is hit or miss on text PDFs
    compressionRatio = 0.7;
    estimatedSize = Math.round(originalSize * compressionRatio);
  } else if (level === CompressionLevel.HIGH || (level === CompressionLevel.CUSTOM && dpi === 96)) {
    // High rasterization (96 DPI)
    compressionRatio = 0.45;
    estimatedSize = Math.round(originalSize * compressionRatio);
  } else if (level === CompressionLevel.CUSTOM && dpi) {
    // Custom DPI estimation
    if (dpi >= 300) {
      compressionRatio = 1.2; // Likely expands for text-heavy PDFs
    } else if (dpi >= 150) {
      compressionRatio = 0.9;
    } else if (dpi >= 100) {
      compressionRatio = 0.7;
    } else {
      compressionRatio = 0.5;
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
      data: await newPdf.save()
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
}

export const modifyPdfPages = async (file: File, modifications: PageModification[]): Promise<Uint8Array> => {
  const arrayBuffer = await file.arrayBuffer();
  const sourcePdf = await PDFDocument.load(arrayBuffer);
  const newPdf = await PDFDocument.create();

  for (const mod of modifications) {
    const [copiedPage] = await newPdf.copyPages(sourcePdf, [mod.originalIndex]);
    if (mod.rotation !== 0) {
      const currentRot = copiedPage.getRotation().angle;
      copiedPage.setRotation(degrees((currentRot + mod.rotation) % 360));
    }
    newPdf.addPage(copiedPage);
  }

  return newPdf.save();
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
export type WatermarkStyle = 'text' | 'circle' | 'rectangle' | 'diagonal';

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
}

export const watermarkPdf = async (
  file: File,
  options: WatermarkOptions
): Promise<Uint8Array> => {
  const { text, position, colorHex, opacity, style, fontSize: customFontSize, rotation: customRotation } = options;

  const arrayBuffer = await file.arrayBuffer();
  const pdfDoc = await PDFDocument.load(arrayBuffer);
  // Use Bold font for watermarks as they need to stand out
  const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const color = hexToRgb(colorHex);

  const pages = pdfDoc.getPages();

  pages.forEach((page) => {
    const { width, height } = page.getSize();

    // Dynamic sizing logic based on page size and style
    let fontSize = customFontSize || 0;
    let x = 0;
    let y = 0;
    let rotate = degrees(customRotation !== undefined ? customRotation : 0);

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

    // Style-specific rendering
    if (style === 'circle') {
      // Circle seal style - draw circle with text in center
      const radius = Math.max(textWidth, textHeight) * 0.8;
      const cx = position === 'center' ? width / 2 :
        position.includes('l') ? margin + radius :
          position.includes('r') ? width - margin - radius :
            width / 2;
      const cy = position.includes('t') ? height - margin - radius :
        position.includes('b') ? margin + radius :
          height / 2;

      // Draw circle border
      page.drawCircle({
        x: cx,
        y: cy,
        size: radius,
        borderColor: rgb(color.r, color.g, color.b),
        borderWidth: 3,
        opacity: opacity,
      });

      // Draw inner circle
      page.drawCircle({
        x: cx,
        y: cy,
        size: radius - 10,
        borderColor: rgb(color.r, color.g, color.b),
        borderWidth: 1.5,
        opacity: opacity,
      });

      // Draw text in center
      x = cx - (textWidth / 2);
      y = cy - (textHeight / 2);

    } else if (style === 'rectangle') {
      // Rectangular stamp style
      const padding = 15;
      const rectWidth = textWidth + padding * 2;
      const rectHeight = textHeight + padding * 2;

      // Calculate rectangle position
      const rx = position === 'center' ? (width / 2) - (rectWidth / 2) :
        position.includes('l') ? margin :
          position.includes('r') ? width - margin - rectWidth :
            (width / 2) - (rectWidth / 2);
      const ry = position.includes('t') ? height - margin - rectHeight :
        position.includes('b') ? margin :
          (height / 2) - (rectHeight / 2);

      // Draw rectangle border
      page.drawRectangle({
        x: rx,
        y: ry,
        width: rectWidth,
        height: rectHeight,
        borderColor: rgb(color.r, color.g, color.b),
        borderWidth: 3,
        opacity: opacity,
      });

      // Draw inner rectangle
      page.drawRectangle({
        x: rx + 5,
        y: ry + 5,
        width: rectWidth - 10,
        height: rectHeight - 10,
        borderColor: rgb(color.r, color.g, color.b),
        borderWidth: 1.5,
        opacity: opacity,
      });

      // Draw text in center
      x = rx + padding;
      y = ry + padding;

    } else if (style === 'diagonal') {
      // Diagonal banner style - always centered and rotated
      const cx = width / 2;
      const cy = height / 2;

      // Use custom rotation or default to 45 degrees
      rotate = degrees(customRotation !== undefined ? customRotation : 45);

      x = cx - (textWidth / 2) * Math.cos(rotate.angle * Math.PI / 180);
      y = cy - (textWidth / 2) * Math.sin(rotate.angle * Math.PI / 180);

    } else {
      // Text style (simple text placement)
      if (position === 'center') {
        x = (width / 2) - (textWidth / 2);
        y = (height / 2) - (textHeight / 2);
        if (customRotation === undefined) {
          rotate = degrees(45); // Default diagonal for center text
        }
      } else if (position === 'top') {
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

    // Draw the text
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
  const pdfBytes = new Uint8Array(arrayBuffer);

  // Use the encryptPDF function from @pdfsmaller/pdf-encrypt-lite
  // This library provides real RC4 128-bit encryption
  const encryptedPdfBytes = await encryptPDF(
    pdfBytes,
    config.userPassword || '',
    config.ownerPassword || config.userPassword || ''
  );

  return encryptedPdfBytes;
};

export const unprotectPdf = async (file: File, password?: string): Promise<Uint8Array> => {
  const arrayBuffer = await file.arrayBuffer();

  // Set the worker source for PDF.js (redundant but safe)
  pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://esm.sh/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';

  const loadingTask = pdfjsLib.getDocument({
    data: arrayBuffer,
    password: password
  });

  const pdfDoc = await loadingTask.promise;
  const mergedPdf = await PDFDocument.create();

  // Use 200 DPI for better stability while maintaining good quality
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

  return mergedPdf.save();
};

export const mirrorPdf = async (file: File): Promise<Uint8Array> => {
  const arrayBuffer = await file.arrayBuffer();
  if (arrayBuffer.byteLength === 0) throw new Error('File is empty');

  // Set the worker source for PDF.js (redundant but safe)
  pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://esm.sh/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';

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
  title?: string;
  author?: string;
  subject?: string;
  keywords?: string[];
  creator?: string;
  producer?: string;
  creationDate?: Date;
  modificationDate?: Date;
  pageCount?: number;
  version?: string;
  isEncrypted?: boolean;
  isOptimized?: boolean;
  pageSize?: {
    width: number;
    height: number;
    unit: string;
  };
}

export const getPdfMetadata = async (file: File): Promise<PdfMetadata> => {
  const arrayBuffer = await file.arrayBuffer();
  const pdfDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });

  const firstPage = pdfDoc.getPageCount() > 0 ? pdfDoc.getPage(0) : null;
  const { width, height } = firstPage ? firstPage.getSize() : { width: 0, height: 0 };

  // Note: pdf-lib doesn't easily expose the PDF version string in the same way pdf.js does, 
  // but it usually saves as 1.7. We'll try to get it from the header if possible or default.

  return {
    title: pdfDoc.getTitle(),
    author: pdfDoc.getAuthor(),
    subject: pdfDoc.getSubject(),
    keywords: pdfDoc.getKeywords() ? pdfDoc.getKeywords()?.split(/[;,]/).map(k => k.trim()).filter(k => k.length > 0) : [],
    creator: pdfDoc.getCreator(),
    producer: pdfDoc.getProducer(),
    creationDate: pdfDoc.getCreationDate(),
    modificationDate: pdfDoc.getModificationDate(),
    pageCount: pdfDoc.getPageCount(),
    isEncrypted: pdfDoc.isEncrypted,
    pageSize: {
      width: Math.round(width),
      height: Math.round(height),
      unit: 'pt'
    }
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

export const convertToPdfA = async (file: File): Promise<Uint8Array> => {
  const arrayBuffer = await file.arrayBuffer();
  const pdfDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });

  // Flatten forms - required by most archiving standards
  const form = pdfDoc.getForm();
  if (form) {
    try {
      form.flatten();
    } catch (e) {
      console.warn('Form flattening skipped or failed', e);
    }
  }

  pdfDoc.setProducer('PDF Gator Archive Engine');
  pdfDoc.setCreator('PDF Gator');

  return pdfDoc.save();
};

export const convertFromPdfA = async (file: File): Promise<Uint8Array> => {
  const arrayBuffer = await file.arrayBuffer();
  const pdfDoc = await PDFDocument.load(arrayBuffer);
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
  const pdfDoc = await PDFDocument.load(arrayBuffer);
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
  const pdfDoc = await PDFDocument.load(arrayBuffer);
  const pdfPages = pdfDoc.getPages();

  // 1. Add Text Annotations
  for (const ann of textAnnotations) {
    if (ann.pageIndex < 0 || ann.pageIndex >= pdfPages.length) continue;
    const page = pdfPages[ann.pageIndex];

    let selectedFont;
    try {
      if (ann.fontFamily === 'Courier') selectedFont = await pdfDoc.embedFont(StandardFonts.Courier);
      else if (ann.fontFamily === 'Times Roman' || ann.fontFamily === 'TimesRoman') selectedFont = await pdfDoc.embedFont(StandardFonts.TimesRoman);
      else selectedFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
    } catch {
      selectedFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
    }

    const r = parseInt(ann.color.slice(1, 3), 16) / 255;
    const g = parseInt(ann.color.slice(3, 5), 16) / 255;
    const b = parseInt(ann.color.slice(5, 7), 16) / 255;

    const lines = ann.text.split('\n');
    lines.forEach((line, index) => {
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
      }
    });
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

  // Generate hash for each requested algorithm
  for (const algorithm of algorithms) {
    try {
      const hashBuffer = await crypto.subtle.digest(algorithm, arrayBuffer);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
      hashes[algorithm] = hashHex;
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
  try {
    // Attempt standard load first
    const pdfDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
    return await pdfDoc.save();
  } catch (error) {
    console.warn("Standard repair failed, trying with lenient parser if available or throwing", error);
    throw new Error("Could not repair PDF file. It may be too severely corrupted.");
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

  // 5. Determine Levels
  let corruptionLevel: 'Healthy' | 'Minor' | 'Major' | 'Critical' = 'Healthy';
  let repairability: 'High' | 'Medium' | 'Low' | 'None' = 'High';

  try {
    // Try actual load to confirm health
    await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
    isValid = true;
  } catch (e) {
    isValid = false;
  }

  if (isValid) {
    corruptionLevel = 'Healthy';
    repairability = 'None'; // No repair needed
  } else {
    if (!headerFound) {
      corruptionLevel = 'Critical';
      repairability = 'None'; // If no header, it's virtually impossible to recover as PDF
    } else if (!eofFound) {
      corruptionLevel = 'Major';
      repairability = 'Medium'; // Truncated file, might be recoverable if objects are intact
    } else if (!xrefFound) {
      corruptionLevel = 'Major';
      repairability = 'High'; // Missing XRef can often be rebuilt by scanning objects
    } else {
      corruptionLevel = 'Minor';
      repairability = 'High'; // Other structural errors logic can fix
    }
  }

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
    headerRaw: headerMatch ? headerMatch[0] : null,
    xrefType
  };
};