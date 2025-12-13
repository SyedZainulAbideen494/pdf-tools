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
}

export enum ToolType {
  MERGE = 'MERGE',
  SPLIT = 'SPLIT',
  ROTATE = 'ROTATE',
  CONVERT = 'CONVERT',
  COMPRESS = 'COMPRESS',
  NUMBER_PAGES = 'NUMBER_PAGES',
  WATERMARK = 'WATERMARK',
  ENCRYPT = 'ENCRYPT',
  METADATA = 'METADATA',
  VIEW = 'VIEW',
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