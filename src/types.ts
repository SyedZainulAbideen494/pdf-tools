export interface UploadedFile {
  id: string;
  file: File;
  name: string;
  size: string;
  pageCount?: number;
  technicalDpi?: number;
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
  rasterize?: boolean; // Whether to rasterize pages for maximum size reduction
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
  SPLIT_MOBILE = 'SPLIT_MOBILE',
  ROTATE = 'ROTATE',
  CONVERT = 'CONVERT',
  COMPRESS = 'COMPRESS',
  COMPRESS_MOBILE = 'COMPRESS_MOBILE',
  NUMBER_PAGES = 'NUMBER_PAGES',
  NUMBER_PAGES_MOBILE = 'NUMBER_PAGES_MOBILE',
  WATERMARK = 'WATERMARK',
  WATERMARK_MOBILE = 'WATERMARK_MOBILE',
  ENCRYPT = 'ENCRYPT',
  ENCRYPT_MOBILE = 'ENCRYPT_MOBILE',
  METADATA = 'METADATA',
  METADATA_MOBILE = 'METADATA_MOBILE',
  VIEW = 'VIEW',
  VIEW_MOBILE = 'VIEW_MOBILE',
  REORGANIZE = 'REORGANIZE',
  SIGN = 'SIGN',
  SIGN_MOBILE = 'SIGN_MOBILE',
  ANNOTATE = 'ANNOTATE',
  HASH = 'HASH',
  HASH_MOBILE = 'HASH_MOBILE',
  IMAGE_CONVERTER = 'IMAGE_CONVERTER',
  HELP = 'HELP',
  ABOUT = 'ABOUT',
  GUIDES = 'GUIDES',
  DONATE = 'DONATE',
  FORM_FILLER = 'FORM_FILLER',
  REPAIR = 'REPAIR',
  STEGANOGRAPHY = 'STEGANOGRAPHY',
  STEGANOGRAPHY_MOBILE = 'STEGANOGRAPHY_MOBILE',
  OCR = 'OCR',
  LAUNCHER = 'LAUNCHER',
  FLATTEN_PDF = 'FLATTEN_PDF',
  BRANDING = 'BRANDING',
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
