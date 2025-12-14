import React, { useState, useEffect } from 'react';
import { FileUploader } from '../FileUploader';
import { UploadedFile, MergeStatus, CompressionLevel, CompressionConfig, CompressionEstimate } from '../../types';
import { compressPdf, estimateCompressionSize, formatFileSize } from '../../services/pdfService';
import { Download, Loader2, AlertCircle, Minimize2, Trash2, Info, Settings, FileCheck, Image, Gauge, TrendingDown } from 'lucide-react';

export const CompressTool = () => {
  const [file, setFile] = useState<UploadedFile | null>(null);
  const [status, setStatus] = useState<MergeStatus>(MergeStatus.IDLE);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [compression, setCompression] = useState<CompressionLevel>(CompressionLevel.LOSSLESS);
  const [customDpi, setCustomDpi] = useState<number>(150);
  const [customQuality, setCustomQuality] = useState<number>(0.7);
  const [error, setError] = useState<string | null>(null);
  const [estimate, setEstimate] = useState<CompressionEstimate | null>(null);
  const [actualCompressedSize, setActualCompressedSize] = useState<number | null>(null);

  // Update estimate when compression settings change
  const updateEstimate = React.useCallback(async () => {
    if (!file) return;

    const config: CompressionConfig = {
      level: compression,
      dpi: compression === CompressionLevel.CUSTOM ? customDpi : undefined,
      quality: compression === CompressionLevel.CUSTOM ? customQuality : undefined,
    };

    try {
      const est = await estimateCompressionSize(file.file, config);
      setEstimate(est);
    } catch (err) {
      console.error('Estimation error:', err);
    }
  }, [file, compression, customDpi, customQuality]);

  useEffect(() => {
    if (file) {
      updateEstimate();
    }
  }, [file, updateEstimate]);



  const handleFileSelected = (files: UploadedFile[]) => {
    if (files.length > 0) {
      setFile(files[0]);
      setStatus(MergeStatus.IDLE);
      setDownloadUrl(null);
      setError(null);
      setActualCompressedSize(null);
      // Default to Lossless when a new file is loaded
      setCompression(CompressionLevel.LOSSLESS);
    }
  };

  const handleCompress = async () => {
    if (!file) return;
    setStatus(MergeStatus.PROCESSING);
    setError(null);

    const config: CompressionConfig = {
      level: compression,
      dpi: compression === CompressionLevel.CUSTOM ? customDpi : undefined,
      quality: compression === CompressionLevel.CUSTOM ? customQuality : undefined,
    };

    try {
      const compressedBytes = await compressPdf(file.file, config);
      const blob = new Blob([compressedBytes], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      setDownloadUrl(url);
      setActualCompressedSize(blob.size);
      setStatus(MergeStatus.SUCCESS);
    } catch (err) {
      console.error(err);
      setError("Compression failed. The file might be encrypted or corrupted.");
      setStatus(MergeStatus.ERROR);
    }
  };

  const reset = () => {
    setFile(null);
    setStatus(MergeStatus.IDLE);
    setDownloadUrl(null);
    setError(null);
    setEstimate(null);
    setActualCompressedSize(null);
  };

  const getDpiForLevel = (level: CompressionLevel): number => {
    switch (level) {
      case CompressionLevel.HIGH: return 72;
      case CompressionLevel.MEDIUM: return 150;
      default: return 150;
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100">Compress PDF</h2>
        <p className="text-slate-500 dark:text-slate-400">Reduce file size by optimizing structure or compressing content.</p>
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 space-y-6 transition-colors">
        {!file ? (
          <FileUploader
            onFilesSelected={handleFileSelected}
            title="Click or drop PDF to compress"
            subtitle="Select files to reduce their file size"
            allowMultiple={false}
          />
        ) : (
          <div className="space-y-6">
            <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center text-teal-500 shadow-sm">
                  <Minimize2 size={20} />
                </div>
                <div>
                  <div className="font-medium text-slate-800">{file.name}</div>
                  <div className="text-xs text-slate-500">{file.size}</div>
                </div>
              </div>
              <button onClick={reset} className="text-slate-400 hover:text-red-500 p-2">
                <Trash2 size={20} />
              </button>
            </div>

            {/* File Size Estimation */}
            {estimate && status !== MergeStatus.SUCCESS && (
              <div className="bg-gradient-to-br from-blue-50 to-indigo-50 p-5 rounded-xl border border-blue-200">
                <div className="flex items-start gap-3">
                  <div className="bg-white p-2 rounded-lg text-blue-600 shadow-sm">
                    <Gauge size={20} />
                  </div>
                  <div className="flex-1 space-y-3">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-800">Estimated Compression</h3>
                      <p className="text-xs text-slate-600">Preview of expected file size reduction</p>
                    </div>

                    <div className="grid grid-cols-3 gap-4">
                      <div className="bg-white p-3 rounded-lg border border-blue-100">
                        <div className="text-xs text-slate-500 mb-1">Original Size</div>
                        <div className="text-lg font-bold text-slate-800">{formatFileSize(estimate.originalSize)}</div>
                      </div>
                      <div className="bg-white p-3 rounded-lg border border-blue-100">
                        <div className="text-xs text-slate-500 mb-1">Estimated Size</div>
                        <div className="text-lg font-bold text-green-600">{formatFileSize(estimate.estimatedSize)}</div>
                      </div>
                      <div className="bg-white p-3 rounded-lg border border-blue-100">
                        <div className="text-xs text-slate-500 mb-1">Reduction</div>
                        <div className="text-lg font-bold text-indigo-600 flex items-center gap-1">
                          <TrendingDown size={16} />
                          {Math.round((1 - estimate.compressionRatio) * 100)}%
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Actual Compression Result */}
            {actualCompressedSize && status === MergeStatus.SUCCESS && (
              <div className="bg-gradient-to-br from-green-50 to-emerald-50 p-5 rounded-xl border border-green-200">
                <div className="flex items-start gap-3">
                  <div className="bg-white p-2 rounded-lg text-green-600 shadow-sm">
                    <FileCheck size={20} />
                  </div>
                  <div className="flex-1 space-y-3">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-800">Compression Complete!</h3>
                      <p className="text-xs text-slate-600">Your PDF has been successfully compressed</p>
                    </div>

                    <div className="grid grid-cols-3 gap-4">
                      <div className="bg-white p-3 rounded-lg border border-green-100">
                        <div className="text-xs text-slate-500 mb-1">Original Size</div>
                        <div className="text-lg font-bold text-slate-800">{file.size}</div>
                      </div>
                      <div className="bg-white p-3 rounded-lg border border-green-100">
                        <div className="text-xs text-slate-500 mb-1">Compressed Size</div>
                        <div className="text-lg font-bold text-green-600">{formatFileSize(actualCompressedSize)}</div>
                      </div>
                      <div className="bg-white p-3 rounded-lg border border-green-100">
                        <div className="text-xs text-slate-500 mb-1">Saved</div>
                        <div className="text-lg font-bold text-emerald-600 flex items-center gap-1">
                          <TrendingDown size={16} />
                          {Math.round((1 - actualCompressedSize / file.file.size) * 100)}%
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Compression Options */}
            {status !== MergeStatus.SUCCESS && (
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div className="flex items-start gap-3">
                  <div className="bg-white p-2 rounded-lg text-slate-500 shadow-sm">
                    <Settings size={20} />
                  </div>
                  <div className="flex-1 space-y-3">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-800">Compression Method</h3>
                      <p className="text-xs text-slate-500">Choose a method that balances size reduction and quality.</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                      <button
                        onClick={() => setCompression(CompressionLevel.LOSSLESS)}
                        className={`flex flex-col items-start p-3 rounded-xl border transition-all text-left h-full ${compression === CompressionLevel.LOSSLESS
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-md'
                          : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                          }`}
                      >
                        <div className="flex items-center gap-2 mb-2">
                          <FileCheck size={18} />
                          <span className="font-semibold text-sm">Structural</span>
                        </div>
                        <p className={`text-xs leading-relaxed ${compression === CompressionLevel.LOSSLESS ? 'text-indigo-100' : 'text-slate-500'}`}>
                          Removes unused data. Keeps text selectable. ~25% reduction.
                        </p>
                      </button>

                      <button
                        onClick={() => setCompression(CompressionLevel.MEDIUM)}
                        className={`flex flex-col items-start p-3 rounded-xl border transition-all text-left h-full ${compression === CompressionLevel.MEDIUM
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-md'
                          : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                          }`}
                      >
                        <div className="flex items-center gap-2 mb-2">
                          <Image size={18} />
                          <span className="font-semibold text-sm">Balanced</span>
                        </div>
                        <p className={`text-xs leading-relaxed ${compression === CompressionLevel.MEDIUM ? 'text-indigo-100' : 'text-slate-500'}`}>
                          150 DPI images. Good for scans. ~50% reduction.
                        </p>
                      </button>

                      <button
                        onClick={() => setCompression(CompressionLevel.HIGH)}
                        className={`flex flex-col items-start p-3 rounded-xl border transition-all text-left h-full ${compression === CompressionLevel.HIGH
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-md'
                          : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                          }`}
                      >
                        <div className="flex items-center gap-2 mb-2">
                          <Minimize2 size={18} />
                          <span className="font-semibold text-sm">Strong</span>
                        </div>
                        <p className={`text-xs leading-relaxed ${compression === CompressionLevel.HIGH ? 'text-indigo-100' : 'text-slate-500'}`}>
                          72 DPI images. Smallest size. ~70% reduction.
                        </p>
                      </button>

                      <button
                        onClick={() => setCompression(CompressionLevel.CUSTOM)}
                        className={`flex flex-col items-start p-3 rounded-xl border transition-all text-left h-full ${compression === CompressionLevel.CUSTOM
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-md'
                          : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                          }`}
                      >
                        <div className="flex items-center gap-2 mb-2">
                          <Settings size={18} />
                          <span className="font-semibold text-sm">Custom</span>
                        </div>
                        <p className={`text-xs leading-relaxed ${compression === CompressionLevel.CUSTOM ? 'text-indigo-100' : 'text-slate-500'}`}>
                          Choose your own DPI and quality settings.
                        </p>
                      </button>
                    </div>

                    {/* Custom DPI Settings */}
                    {compression === CompressionLevel.CUSTOM && (
                      <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-4">
                        <div>
                          <label className="block text-sm font-medium text-slate-700 mb-2">
                            DPI (Dots Per Inch)
                          </label>
                          <div className="flex items-center gap-4">
                            <input
                              type="range"
                              min="72"
                              max="300"
                              step="1"
                              value={customDpi}
                              onChange={(e) => setCustomDpi(parseInt(e.target.value))}
                              className="flex-1"
                            />
                            <div className="bg-slate-100 px-3 py-1 rounded-lg font-semibold text-slate-700 min-w-[60px] text-center">
                              {customDpi}
                            </div>
                          </div>
                          <div className="flex justify-between text-xs text-slate-500 mt-1">
                            <span>72 (Smallest)</span>
                            <span>150 (Balanced)</span>
                            <span>300 (Best Quality)</span>
                          </div>
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-slate-700 mb-2">
                            JPEG Quality
                          </label>
                          <div className="flex items-center gap-4">
                            <input
                              type="range"
                              min="0.1"
                              max="1.0"
                              step="0.05"
                              value={customQuality}
                              onChange={(e) => setCustomQuality(parseFloat(e.target.value))}
                              className="flex-1"
                            />
                            <div className="bg-slate-100 px-3 py-1 rounded-lg font-semibold text-slate-700 min-w-[60px] text-center">
                              {Math.round(customQuality * 100)}%
                            </div>
                          </div>
                          <div className="flex justify-between text-xs text-slate-500 mt-1">
                            <span>10% (Lowest)</span>
                            <span>50%</span>
                            <span>100% (Highest)</span>
                          </div>
                        </div>
                      </div>
                    )}

                    {compression !== CompressionLevel.LOSSLESS && (
                      <div className="flex items-start gap-2 text-xs text-amber-700 bg-amber-50 p-2 rounded border border-amber-100">
                        <Info size={14} className="mt-0.5 shrink-0" />
                        <span><strong>Warning:</strong> Image-based compression rasterizes pages. Text will no longer be searchable or copyable.</span>
                      </div>
                    )}
                    {compression === CompressionLevel.LOSSLESS && (
                      <div className="flex items-start gap-2 text-xs text-blue-700 bg-blue-50 p-2 rounded border border-blue-100">
                        <Info size={14} className="mt-0.5 shrink-0" />
                        <span><strong>Note:</strong> Structural compression is lossless but may result in less size reduction for already optimized files.</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {status === MergeStatus.SUCCESS ? (
              <div className="animate-fade-in">
                <a
                  href={downloadUrl!}
                  download={`compressed_${file.name}`}
                  className="w-full flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white px-6 py-4 rounded-xl font-semibold shadow-lg shadow-green-600/20 transition-all"
                >
                  <Download size={20} />
                  Download Compressed PDF
                </a>
              </div>
            ) : (
              <button
                onClick={handleCompress}
                disabled={status === MergeStatus.PROCESSING}
                className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 disabled:cursor-not-allowed text-white px-8 py-4 rounded-xl font-semibold shadow-lg shadow-indigo-600/20 transition-all"
              >
                {status === MergeStatus.PROCESSING ? (
                  <>
                    <Loader2 size={20} className="animate-spin" />
                    Compressing...
                  </>
                ) : (
                  <>Compress PDF</>
                )}
              </button>
            )}

            {error && (
              <div className="p-4 bg-red-50 text-red-600 rounded-xl flex items-center gap-2">
                <AlertCircle size={20} />
                {error}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};