import type { BrandingAssets } from './brandingService';
import { formatBannerFileSize } from './brandingService';

export type BrandingAssetKey = keyof BrandingAssets;

export interface BrandingAssetSpec {
  maxWidth: number;
  maxHeight: number;
  width: number;
  height: number;
  format: 'image/png';
  filename: string;
  fit: 'contain';
  square: boolean;
  maxBytes: number;
}

export const BRANDING_ASSET_SPEC: Record<BrandingAssetKey, BrandingAssetSpec> = {
  logo: {
    maxWidth: 512,
    maxHeight: 512,
    width: 512,
    height: 512,
    format: 'image/png',
    filename: 'logo.png',
    fit: 'contain',
    square: false,
    maxBytes: 524288,
  },
  favicon: {
    maxWidth: 32,
    maxHeight: 32,
    width: 32,
    height: 32,
    format: 'image/png',
    filename: 'favicon.ico',
    fit: 'contain',
    square: true,
    maxBytes: 262144,
  },
  pwa192: {
    maxWidth: 192,
    maxHeight: 192,
    width: 192,
    height: 192,
    format: 'image/png',
    filename: 'pwa192.png',
    fit: 'contain',
    square: true,
    maxBytes: 524288,
  },
  pwa512: {
    maxWidth: 512,
    maxHeight: 512,
    width: 512,
    height: 512,
    format: 'image/png',
    filename: 'pwa512.png',
    fit: 'contain',
    square: true,
    maxBytes: 1048576,
  },
};

export const BRANDING_ASSET_KEYS: BrandingAssetKey[] = ['logo', 'favicon', 'pwa192', 'pwa512'];

export const BRANDING_ASSET_LABELS: Record<BrandingAssetKey, string> = {
  logo: 'Logo',
  favicon: 'Favicon',
  pwa192: 'PWA icon 192×192',
  pwa512: 'PWA icon 512×512',
};

export function formatBrandingAssetTarget(asset: BrandingAssetKey): string {
  switch (asset) {
    case 'logo':
      return '512 px max PNG';
    case 'favicon':
      return '32×32 PNG (favicon)';
    case 'pwa192':
      return '192×192 PNG';
    case 'pwa512':
      return '512×512 PNG';
    default:
      return 'PNG';
  }
}

interface DrawLayout {
  canvasWidth: number;
  canvasHeight: number;
  drawWidth: number;
  drawHeight: number;
  offsetX: number;
  offsetY: number;
}

function computeDrawLayout(
  srcWidth: number,
  srcHeight: number,
  spec: BrandingAssetSpec,
  scaleMultiplier = 1
): DrawLayout {
  const maxWidth = spec.maxWidth * scaleMultiplier;
  const maxHeight = spec.maxHeight * scaleMultiplier;

  if (spec.square) {
    const scale = Math.min(maxWidth / srcWidth, maxHeight / srcHeight);
    const drawWidth = Math.max(1, Math.round(srcWidth * scale));
    const drawHeight = Math.max(1, Math.round(srcHeight * scale));
    const canvasWidth = Math.max(1, Math.round(spec.width * scaleMultiplier));
    const canvasHeight = Math.max(1, Math.round(spec.height * scaleMultiplier));
    return {
      canvasWidth,
      canvasHeight,
      drawWidth,
      drawHeight,
      offsetX: (canvasWidth - drawWidth) / 2,
      offsetY: (canvasHeight - drawHeight) / 2,
    };
  }

  const scale = Math.min(maxWidth / srcWidth, maxHeight / srcHeight, 1);
  const drawWidth = Math.max(1, Math.round(srcWidth * scale));
  const drawHeight = Math.max(1, Math.round(srcHeight * scale));
  return {
    canvasWidth: drawWidth,
    canvasHeight: drawHeight,
    drawWidth,
    drawHeight,
    offsetX: 0,
    offsetY: 0,
  };
}

async function loadImageFromFile(
  file: File
): Promise<{ source: CanvasImageSource; width: number; height: number; cleanup: () => void }> {
  const url = URL.createObjectURL(file);
  try {
    if (typeof createImageBitmap !== 'undefined') {
      const bitmap = await createImageBitmap(file).catch(() => {
        throw new Error('Could not read image file.');
      });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => {
          bitmap.close();
          URL.revokeObjectURL(url);
        },
      };
    }

    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read image file.'));
      el.src = url;
    });

    return {
      source: img,
      width: img.naturalWidth,
      height: img.naturalHeight,
      cleanup: () => URL.revokeObjectURL(url),
    };
  } catch (err) {
    URL.revokeObjectURL(url);
    if (err instanceof Error && err.message) {
      throw err;
    }
    throw new Error('Could not read image file.');
  }
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
        return;
      }
      reject(new Error('Image conversion failed.'));
    }, type);
  });
}

async function renderAssetBlob(
  source: CanvasImageSource,
  srcWidth: number,
  srcHeight: number,
  spec: BrandingAssetSpec,
  scaleMultiplier: number
): Promise<Blob> {
  const layout = computeDrawLayout(srcWidth, srcHeight, spec, scaleMultiplier);
  const canvas = document.createElement('canvas');
  canvas.width = layout.canvasWidth;
  canvas.height = layout.canvasHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Image conversion failed.');
  }
  ctx.clearRect(0, 0, layout.canvasWidth, layout.canvasHeight);
  ctx.drawImage(source, layout.offsetX, layout.offsetY, layout.drawWidth, layout.drawHeight);
  return canvasToBlob(canvas, spec.format);
}

interface LoadedImage {
  source: CanvasImageSource;
  width: number;
  height: number;
}

async function convertLoadedImageToAssetFile(
  loaded: LoadedImage,
  asset: BrandingAssetKey
): Promise<File> {
  const spec = BRANDING_ASSET_SPEC[asset];
  if (loaded.width < 1 || loaded.height < 1) {
    throw new Error('Could not read image file.');
  }

  let blob = await renderAssetBlob(loaded.source, loaded.width, loaded.height, spec, 1);

  if (blob.size > spec.maxBytes) {
    blob = await renderAssetBlob(loaded.source, loaded.width, loaded.height, spec, 0.85);
  }

  if (blob.size > spec.maxBytes) {
    throw new Error(
      `Converted file is still too large (${formatBannerFileSize(blob.size)}). Maximum is ${formatBannerFileSize(spec.maxBytes)}. Try a simpler image.`
    );
  }

  return new File([blob], spec.filename, { type: spec.format });
}

export async function processBrandingAssetFile(asset: BrandingAssetKey, file: File): Promise<File> {
  const loaded = await loadImageFromFile(file);

  try {
    return await convertLoadedImageToAssetFile(loaded, asset);
  } finally {
    loaded.cleanup();
  }
}

export async function processBrandingAssetsFromMasterFile(
  file: File
): Promise<Record<BrandingAssetKey, File>> {
  const loaded = await loadImageFromFile(file);

  try {
    const result = {} as Record<BrandingAssetKey, File>;
    for (const asset of BRANDING_ASSET_KEYS) {
      result[asset] = await convertLoadedImageToAssetFile(loaded, asset);
    }
    return result;
  } finally {
    loaded.cleanup();
  }
}
