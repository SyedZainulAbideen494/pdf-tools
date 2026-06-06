/**
 * Centralized PDF.js document lifecycle manager.
 *
 * Goals:
 * - Ensure the PDF.js worker is initialized once (avoids churn).
 * - Bound concurrent documents (prevents runaway memory/CPU on large files).
 * - Provide a single place to destroy/cleanup PDFs.
 */
import { GlobalWorkerOptions, getDocument, type PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import workerSrc from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';

type CreateOptions = {
  disableAutoFetch?: boolean;
  disableStream?: boolean;
  stopAtErrors?: boolean;
  verbosity?: number;
  password?: string;
};

class PDFWorkerManager {
  private static instance: PDFWorkerManager | null = null;
  private isInitialized = false;
  private activeDocuments = new Set<PDFDocumentProxy>();
  private maxDocuments = 6;

  static getInstance(): PDFWorkerManager {
    if (!PDFWorkerManager.instance) {
      PDFWorkerManager.instance = new PDFWorkerManager();
    }
    return PDFWorkerManager.instance;
  }

  private constructor() {
    this.ensureInitialized();
  }

  private ensureInitialized() {
    if (this.isInitialized) return;
    GlobalWorkerOptions.workerSrc = workerSrc;
    this.isInitialized = true;
  }

  async createDocument(
    data: ArrayBuffer | Uint8Array | string | { data: ArrayBuffer | Uint8Array },
    options: CreateOptions = {}
  ): Promise<PDFDocumentProxy> {
    this.ensureInitialized();

    if (this.activeDocuments.size >= this.maxDocuments) {
      await this.waitForSlot();
    }

    const loadingTask = getDocument(
      typeof data === 'string'
        ? {
            url: data,
            disableAutoFetch: options.disableAutoFetch ?? true,
            disableStream: options.disableStream ?? true,
            stopAtErrors: options.stopAtErrors ?? false,
            verbosity: options.verbosity ?? 0,
            password: options.password,
          }
        : {
            ...(typeof data === 'object' && data && 'data' in data ? data : { data }),
            disableAutoFetch: options.disableAutoFetch ?? true,
            disableStream: options.disableStream ?? true,
            stopAtErrors: options.stopAtErrors ?? false,
            verbosity: options.verbosity ?? 0,
            password: options.password,
          }
    );

    try {
      const pdf = await loadingTask.promise;
      this.activeDocuments.add(pdf);
      return pdf;
    } catch (e) {
      try {
        loadingTask.destroy();
      } catch {
        // ignore
      }
      throw e;
    }
  }

  destroyDocument(pdf: PDFDocumentProxy | null | undefined) {
    if (!pdf) return;
    if (!this.activeDocuments.has(pdf)) {
      try {
        pdf.destroy();
      } catch {
        // ignore
      }
      return;
    }

    try {
      pdf.destroy();
    } catch {
      // ignore
    } finally {
      this.activeDocuments.delete(pdf);
    }
  }

  setMaxDocuments(max: number) {
    this.maxDocuments = Math.max(1, Math.min(12, Math.floor(max)));
  }

  getStats() {
    return {
      active: this.activeDocuments.size,
      max: this.maxDocuments,
    };
  }

  private async waitForSlot(): Promise<void> {
    // Wait up to a short bound; if still saturated, we allow creation anyway.
    // This avoids deadlocks if a caller forgets to destroy.
    const start = performance.now();
    while (this.activeDocuments.size >= this.maxDocuments) {
      if (performance.now() - start > 1500) return;
      await new Promise((r) => setTimeout(r, 50));
    }
  }
}

export const pdfWorkerManager = PDFWorkerManager.getInstance();

