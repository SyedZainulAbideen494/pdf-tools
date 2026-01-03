export interface UploadedFile {
  id: string;
  file: File;
  name: string;
  size: string;
  pageCount?: number;
}

export enum MergeStatus {
  IDLE = 'IDLE',
  PROCESSING = 'PROCESSING',
  SUCCESS = 'SUCCESS',
  ERROR = 'ERROR',
}

export enum CompressionLevel {
  NONE = 'NONE',
  LOSSLESS = 'LOSSLESS',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  CUSTOM = 'CUSTOM',
}

export interface CompressionConfig {
  level: CompressionLevel;
  dpi?: number; // Custom DPI for image-based compression
  quality?: number; // JPEG quality (0.0 - 1.0)
}

export interface CompressionEstimate {
  originalSize: number;
  estimatedSize: number;
  compressionRatio: number;
}

export enum ToolType {
  MERGE = 'MERGE',
  MERGE_MOBILE = 'MERGE_MOBILE',
  SPLIT = 'SPLIT',
  ROTATE = 'ROTATE',
  CONVERT = 'CONVERT',
  COMPRESS = 'COMPRESS',
  NUMBER_PAGES = 'NUMBER_PAGES',
  WATERMARK = 'WATERMARK',
  ENCRYPT = 'ENCRYPT',
  METADATA = 'METADATA',
  VIEW = 'VIEW',
  REORGANIZE = 'REORGANIZE',
  SIGN = 'SIGN',
  ANNOTATE = 'ANNOTATE',
  HASH = 'HASH',
  IMAGE_CONVERTER = 'IMAGE_CONVERTER',
  HELP = 'HELP',
  ABOUT = 'ABOUT',
  GUIDES = 'GUIDES',
  DONATE = 'DONATE',
  FORM_FILLER = 'FORM_FILLER',
  REPAIR = 'REPAIR',
  STEGANOGRAPHY = 'STEGANOGRAPHY',
  OCR = 'OCR',
  LAUNCHER = 'LAUNCHER',
  FLATTEN_PDF = 'FLATTEN_PDF',
}

export interface EmailDraftRequest {
  fileNames: string[];
  recipient?: string;
  tone?: string;
  context?: string;
}

export interface EmailDraftResponse {
  subject: string;
  body: string;
}

export interface ImageConvertOptions {
  files: File[];
  targetFormat: 'png' | 'jpeg' | 'webp' | 'svg' | 'pdf' | 'ico';
  width?: number;
  height?: number;
  unit?: 'px' | 'in';
  maintainAspectRatio?: boolean;
  backgroundColor?: string;
  quality?: number;
  dpi?: number;
  filters?: {
    grayscale?: boolean;
    sepia?: boolean;
    invert?: boolean;
    blur?: boolean;
  };
  generateIcons?: boolean;
}
