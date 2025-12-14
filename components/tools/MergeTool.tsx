import React, { useState, useMemo } from 'react';
import { FileUploader } from '../FileUploader';
import { FileList } from '../FileList';
import { EmailGenerator } from '../EmailGenerator';
import { UploadedFile, MergeStatus, CompressionLevel } from '../../types';
import { mergePdfs, formatFileSize } from '../../services/pdfService';
import { Download, Loader2, AlertCircle, RefreshCw, Settings, Info, Gauge } from 'lucide-react';

export const MergeTool = () => {
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [status, setStatus] = useState<MergeStatus>(MergeStatus.IDLE);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [compression, setCompression] = useState<CompressionLevel>(CompressionLevel.NONE);
  const [finalSize, setFinalSize] = useState<string | null>(null);

  const totalInputSize = useMemo(() => files.reduce((acc, f) => acc + f.file.size, 0), [files]);

  const handleFilesSelected = (newFiles: UploadedFile[]) => {
    setFiles((prev) => [...prev, ...newFiles]);
    if (status === MergeStatus.SUCCESS) {
      resetMergeState();
    }
  };

  const resetMergeState = () => {
    setStatus(MergeStatus.IDLE);
    if (downloadUrl) {
      URL.revokeObjectURL(downloadUrl);
      setDownloadUrl(null);
    }
    setErrorMessage(null);
    setFinalSize(null);
  };

  const handleRemoveFile = (id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
    if (status === MergeStatus.SUCCESS) resetMergeState();
  };

  const handleMoveUp = (index: number) => {
    if (index === 0) return;
    setFiles((prev) => {
      const newFiles = [...prev];
      [newFiles[index - 1], newFiles[index]] = [newFiles[index], newFiles[index - 1]];
      return newFiles;
    });
    if (status === MergeStatus.SUCCESS) resetMergeState();
  };

  const handleMoveDown = (index: number) => {
    if (index === files.length - 1) return;
    setFiles((prev) => {
      const newFiles = [...prev];
      [newFiles[index + 1], newFiles[index]] = [newFiles[index], newFiles[index + 1]];
      return newFiles;
    });
    if (status === MergeStatus.SUCCESS) resetMergeState();
  };

  const handleMerge = async () => {
    if (files.length < 2) return;

    setStatus(MergeStatus.PROCESSING);
    setErrorMessage(null);
    setFinalSize(null);

    try {
      const rawFiles = files.map((f) => f.file);
      const mergedPdfBytes = await mergePdfs(rawFiles, compression);

      const blob = new Blob([mergedPdfBytes], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);

      setDownloadUrl(url);
      setFinalSize(formatFileSize(mergedPdfBytes.byteLength));
      setStatus(MergeStatus.SUCCESS);
    } catch (error) {
      console.error("Merge error:", error);
      setErrorMessage("An error occurred while merging.");
      setStatus(MergeStatus.ERROR);
    }
  };

  const handleReset = () => {
    if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    setFiles([]);
    setStatus(MergeStatus.IDLE);
    setDownloadUrl(null);
    setErrorMessage(null);
    setFinalSize(null);
    setCompression(CompressionLevel.NONE);
  };

  const getEstimatedSize = (level: CompressionLevel) => {
    let multiplier = 1;
    switch (level) {
      case CompressionLevel.LOSSLESS: multiplier = 0.9; break; // Structural cleanup
      case CompressionLevel.MEDIUM: multiplier = 0.5; break; // Approx 50%
      case CompressionLevel.HIGH: multiplier = 0.25; break; // Approx 25%
      default: multiplier = 1;
    }
    return formatFileSize(totalInputSize * multiplier);
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100">Merge PDFs</h2>
        <p className="text-slate-500 dark:text-slate-400">Combine multiple PDF files into a single document.</p>
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 space-y-6 transition-colors">
        {files.length === 0 ? (
          <FileUploader
            onFilesSelected={handleFilesSelected}
            title="Click or drop PDFs to merge"
            subtitle="Select multiple files to combine into one"
          />
        ) : (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-slate-700 dark:text-slate-200">Files ({files.length})</h3>
              <div className="flex gap-2">
                <button
                  onClick={() => document.getElementById('add-more-input-merge')?.click()}
                  className="text-xs sm:text-sm px-3 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 font-medium transition-colors"
                >
                  Add More
                </button>
                <input
                  type="file"
                  id="add-more-input-merge"
                  className="hidden"
                  multiple
                  accept="application/pdf"
                  onChange={(e) => {
                    if (e.target.files) {
                      const newFiles: UploadedFile[] = Array.from(e.target.files).map((file: File) => ({
                        id: Math.random().toString(36).substring(7),
                        file,
                        name: file.name,
                        size: formatFileSize(file.size)
                      }));
                      handleFilesSelected(newFiles);
                      e.target.value = '';
                    }
                  }}
                />
                <button
                  onClick={handleReset}
                  className="text-xs sm:text-sm px-3 py-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700 font-medium transition-colors"
                >
                  Clear All
                </button>
              </div>
            </div>

            <FileList
              files={files}
              onRemove={handleRemoveFile}
              onMoveUp={handleMoveUp}
              onMoveDown={handleMoveDown}
            />

            {files.length === 1 && (
              <div className="flex items-center gap-2 text-amber-600 dark:text-amber-500 bg-amber-50 dark:bg-amber-900/20 p-3 rounded-lg text-sm">
                <AlertCircle size={16} />
                <span>Add at least one more file to merge.</span>
              </div>
            )}
          </div>
        )}

        {files.length > 0 && (
          <div className="pt-6 border-t border-slate-100 dark:border-slate-700 space-y-6">
            {/* Compression Options */}
            {status !== MergeStatus.SUCCESS && (
              <div className="bg-slate-50 dark:bg-slate-900/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
                <div className="flex flex-col sm:flex-row items-start gap-4">
                  <div className="bg-white dark:bg-slate-800 p-2 rounded-lg text-slate-500 dark:text-slate-400 shadow-sm shrink-0 hidden sm:block">
                    <Settings size={20} />
                  </div>
                  <div className="flex-1 space-y-3 w-full">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">Compression Settings</h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">Reduce file size by optimizing resolution.</p>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs bg-slate-200/50 dark:bg-slate-700/50 px-2 py-1 rounded text-slate-600 dark:text-slate-300">
                        <Gauge size={14} />
                        <span>Est. Output: <strong>~{getEstimatedSize(compression)}</strong></span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {[
                        { level: CompressionLevel.NONE, label: 'None', desc: 'Original Quality' },
                        { level: CompressionLevel.LOSSLESS, label: 'Lossless', desc: 'Optimize Structure' },
                        { level: CompressionLevel.MEDIUM, label: 'Medium', desc: 'Balanced' },
                        { level: CompressionLevel.HIGH, label: 'High', desc: 'Smallest Size' }
                      ].map((opt) => (
                        <button
                          key={opt.level}
                          onClick={() => setCompression(opt.level)}
                          className={`
                                        flex flex-col items-start p-2.5 rounded-lg border transition-all text-left
                                        ${compression === opt.level
                              ? 'bg-indigo-600 text-white border-indigo-600 shadow-md ring-1 ring-indigo-600'
                              : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-600 hover:border-indigo-300 dark:hover:border-indigo-500 hover:bg-slate-50 dark:hover:bg-slate-700'
                            }`}
                        >
                          <span className="text-xs font-bold uppercase tracking-wider">{opt.label}</span>
                          <span className={`text-[10px] truncate w-full ${compression === opt.level ? 'text-indigo-200' : 'text-slate-400'}`}>
                            {opt.desc}
                          </span>
                        </button>
                      ))}
                    </div>

                    {(compression === CompressionLevel.MEDIUM || compression === CompressionLevel.HIGH) && (
                      <div className="flex items-start gap-2 text-xs text-amber-700 dark:text-amber-500 bg-amber-50 dark:bg-amber-900/20 p-2 rounded border border-amber-100 dark:border-amber-800">
                        <Info size={14} className="mt-0.5 shrink-0" />
                        <span><strong>Warning:</strong> Content will be rasterized to images. Text will not be selectable.</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-center gap-4">
              {status === MergeStatus.SUCCESS ? (
                <div className="w-full flex flex-col gap-4 animate-fade-in">
                  <div className="p-3 bg-green-50 dark:bg-green-900/20 border border-green-100 dark:border-green-800 text-green-700 dark:text-green-400 rounded-lg text-sm text-center flex items-center justify-center gap-2">
                    <div className="bg-green-100 dark:bg-green-800/50 p-1 rounded-full"><Gauge size={14} /></div>
                    <span>Merged Size: <strong>{finalSize}</strong> (Input: {formatFileSize(totalInputSize)})</span>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3 w-full">
                    <a
                      href={downloadUrl!}
                      download="merged_document.pdf"
                      className="flex-1 flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white px-6 py-4 rounded-xl font-semibold shadow-lg shadow-green-600/20 transition-all"
                    >
                      <Download size={20} />
                      Download Merged PDF
                    </a>
                    <button
                      onClick={handleReset}
                      className="flex-initial flex items-center justify-center gap-2 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 px-6 py-4 rounded-xl font-semibold transition-colors"
                    >
                      <RefreshCw size={20} />
                      Start Over
                    </button>
                  </div>
                  <EmailGenerator files={files} />
                </div>
              ) : (
                <button
                  onClick={handleMerge}
                  disabled={files.length < 2 || status === MergeStatus.PROCESSING}
                  className="w-full sm:w-auto flex-1 flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 disabled:cursor-not-allowed text-white px-8 py-4 rounded-xl font-semibold shadow-lg shadow-indigo-600/20 transition-all"
                >
                  {status === MergeStatus.PROCESSING ? (
                    <>
                      <Loader2 size={20} className="animate-spin" />
                      Processing...
                    </>
                  ) : (
                    <>Merge {files.length} Files</>
                  )}
                </button>
              )}
            </div>

            {errorMessage && (
              <div className="mt-4 p-4 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-xl flex items-center gap-2">
                <AlertCircle size={20} />
                {errorMessage}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};