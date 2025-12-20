import React, { useState, useEffect } from 'react';
import { FileUploader } from '../FileUploader';
import { UploadedFile, MergeStatus, CompressionLevel, CompressionConfig, CompressionEstimate } from '../../types';
import { compressPdf, estimateCompressionSize, formatFileSize } from '../../services/pdfService';
import { Download, Loader2, AlertCircle, Minimize2, Trash2, Info, Settings, FileCheck, Image, Gauge, TrendingDown, RefreshCw } from 'lucide-react';
import { ShareButtons } from '../ShareButtons';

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
      const blob = new Blob([compressedBytes as any], { type: 'application/pdf' });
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

  if (!file) {
    return (
      <div className="flex-1 flex flex-col items-center justify-start p-6 sm:p-12 pt-20 overflow-y-auto bg-slate-50/30 dark:bg-transparent transition-colors">
        <div className="w-full max-w-4xl space-y-12">
          <div className="text-center space-y-3">
            <h1 className="text-4xl font-black text-slate-800 dark:text-slate-100 tracking-tight">Compress PDF</h1>
            <p className="text-slate-500 dark:text-slate-400 text-lg font-medium max-w-2xl mx-auto">
              Reduce the file size of your PDF while maintaining optimal quality for web or email.
            </p>
            <div className="flex justify-center mt-6">
              <ShareButtons title="Compress PDF Files Online - Secure & Fast" />
            </div>
          </div>

          <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] shadow-2xl shadow-indigo-100 dark:shadow-none border border-slate-100 dark:border-slate-700 p-8 sm:p-12 transition-all">
            <FileUploader
              onFilesSelected={handleFileSelected}
              title="Upload your PDF"
              subtitle="Select the document you want to compress"
              allowMultiple={false}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center mb-4"><FileCheck size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">Lossless</h4>
              <p className="text-xs text-slate-400">Structural cleanup without quality loss.</p>
            </div>
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-sky-50 text-sky-600 rounded-2xl flex items-center justify-center mb-4"><Image size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">Balanced</h4>
              <p className="text-xs text-slate-400">Great for scans and image heavy PDFs.</p>
            </div>
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mb-4"><Minimize2 size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">Strong</h4>
              <p className="text-xs text-slate-400">Maximum compression for small files.</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-8 space-y-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700">
          <div>
            <h1 className="text-2xl font-black text-slate-800 dark:text-slate-100">Compression Settings</h1>
            <p className="text-slate-500 text-sm font-medium">Fine-tune the size and quality of your document.</p>
          </div>
          <button onClick={reset} className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 transition-colors font-bold text-sm">
            Change File
          </button>
        </div>

        <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 p-8 space-y-8">
          <div className="flex items-center justify-between p-6 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-white dark:bg-slate-800 rounded-xl flex items-center justify-center text-indigo-500 shadow-sm border border-slate-100 dark:border-slate-700">
                <Minimize2 size={24} />
              </div>
              <div>
                <div className="font-bold text-slate-800 dark:text-white truncate max-w-sm">{file.name}</div>
                <div className="text-xs font-bold text-slate-400 uppercase tracking-widest">{file.size}</div>
              </div>
            </div>
            <button onClick={reset} className="p-2 text-slate-400 hover:text-rose-500 transition-colors">
              <Trash2 size={20} />
            </button>
          </div>

          {/* File Size Estimation or Results */}
          {status === MergeStatus.SUCCESS && actualCompressedSize ? (
            <div className="bg-emerald-50 dark:bg-emerald-900/20 p-6 rounded-2xl border border-emerald-100 dark:border-emerald-800/50">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-emerald-100 dark:border-emerald-800/30">
                  <div className="text-[10px] font-black uppercase text-slate-400 mb-1">Before</div>
                  <div className="text-xl font-black text-slate-800 dark:text-white">{file.size}</div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-emerald-100 dark:border-emerald-800/30">
                  <div className="text-[10px] font-black uppercase text-slate-400 mb-1">After</div>
                  <div className="text-xl font-black text-emerald-600">{formatFileSize(actualCompressedSize)}</div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-emerald-100 dark:border-emerald-800/30">
                  <div className="text-[10px] font-black uppercase text-slate-400 mb-1">Reduction</div>
                  <div className="text-xl font-black text-indigo-600 flex items-center gap-1">
                    <TrendingDown size={20} />
                    {Math.round((1 - actualCompressedSize / file.file.size) * 100)}%
                  </div>
                </div>
              </div>
            </div>
          ) : estimate && (
            <div className="bg-indigo-50/50 dark:bg-indigo-900/10 p-6 rounded-2xl border border-indigo-100 dark:border-indigo-900/30">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-indigo-100 dark:border-indigo-900/30">
                  <div className="text-[10px] font-black uppercase text-slate-400 mb-1">Input Size</div>
                  <div className="text-xl font-black text-slate-800 dark:text-white">{formatFileSize(estimate.originalSize)}</div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-indigo-100 dark:border-indigo-900/30">
                  <div className="text-[10px] font-black uppercase text-slate-400 mb-1">Est. Size</div>
                  <div className="text-xl font-black text-emerald-600">{formatFileSize(estimate.estimatedSize)}</div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-indigo-100 dark:border-indigo-900/30">
                  <div className="text-[10px] font-black uppercase text-slate-400 mb-1">Potential Reduction</div>
                  <div className="text-xl font-black text-indigo-600 flex items-center gap-1">
                    <TrendingDown size={20} />
                    {Math.round((1 - estimate.compressionRatio) * 100)}%
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Compression Options */}
          {status !== MergeStatus.SUCCESS && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 mb-2">
                <Settings size={18} className="text-indigo-500" />
                <h3 className="font-bold text-slate-800 dark:text-white">Select Method</h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { level: CompressionLevel.LOSSLESS, label: 'Lossless', icon: FileCheck, desc: 'Structural optimization. Perfect for text contents.' },
                  { level: CompressionLevel.MEDIUM, label: 'Balanced', icon: Image, desc: '150 DPI optimization. Best for general documents.' },
                  { level: CompressionLevel.HIGH, label: 'Strong', icon: Minimize2, icon2: Gauge, desc: '72 DPI optimization. Maximum size reduction.' },
                  { level: CompressionLevel.CUSTOM, label: 'Custom', icon: Settings, desc: 'Configure specific DPI and quality settings.' }
                ].map((opt) => (
                  <button
                    key={opt.level}
                    onClick={() => setCompression(opt.level)}
                    className={`flex flex-col items-start p-5 rounded-2xl border-2 transition-all text-left h-full gap-2 group ${compression === opt.level
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-xl shadow-indigo-600/20'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-100 dark:border-slate-700 hover:border-indigo-300'
                      }`}
                  >
                    <div className={`p-2 rounded-xl group-hover:scale-110 transition-transform ${compression === opt.level ? 'bg-white/20' : 'bg-slate-50 dark:bg-slate-900'}`}>
                      <opt.icon size={20} />
                    </div>
                    <div>
                      <span className="font-bold text-sm block mb-1">{opt.label}</span>
                      <p className={`text-[11px] leading-relaxed font-medium ${compression === opt.level ? 'text-indigo-100' : 'text-slate-500'}`}>
                        {opt.desc}
                      </p>
                    </div>
                  </button>
                ))}
              </div>

              {compression === CompressionLevel.CUSTOM && (
                <div className="bg-slate-50 dark:bg-slate-900/50 p-6 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-6 mt-4 animate-in slide-in-from-top-2">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <label className="text-sm font-bold text-slate-700 dark:text-slate-200">DPI (Dots Per Inch)</label>
                      <span className="bg-indigo-600 text-white px-3 py-1 rounded-lg text-xs font-black">{customDpi} DPI</span>
                    </div>
                    <input
                      type="range"
                      min="72"
                      max="300"
                      step="1"
                      value={customDpi}
                      onChange={(e) => setCustomDpi(parseInt(e.target.value))}
                      className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                    />
                    <div className="flex justify-between text-[10px] font-black text-slate-400 uppercase tracking-widest">
                      <span>Smallest (72)</span>
                      <span>High Quality (300)</span>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <label className="text-sm font-bold text-slate-700 dark:text-slate-200">JPEG Quality</label>
                      <span className="bg-indigo-600 text-white px-3 py-1 rounded-lg text-xs font-black">{Math.round(customQuality * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min="0.1"
                      max="1.0"
                      step="0.05"
                      value={customQuality}
                      onChange={(e) => setCustomQuality(parseFloat(e.target.value))}
                      className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                    />
                    <div className="flex justify-between text-[10px] font-black text-slate-400 uppercase tracking-widest">
                      <span>Low</span>
                      <span>High</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="pt-8 border-t border-slate-100 dark:border-slate-700">
            {status === MergeStatus.SUCCESS ? (
              <div className="flex flex-col sm:flex-row gap-4">
                <a
                  href={downloadUrl!}
                  download={`compressed_${file.name}`}
                  className="flex-1 flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-8 py-5 rounded-2xl font-black shadow-xl shadow-emerald-600/20 transition-all hover:scale-[1.02] active:scale-95 text-lg"
                >
                  <Download size={22} />
                  Download PDF
                </a>
                <button
                  onClick={reset}
                  className="px-8 py-5 rounded-2xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 px-8 py-4 rounded-xl font-bold transition-all hover:bg-slate-200"
                >
                  <RefreshCw size={22} className="mr-2 inline" />
                  Start Over
                </button>
              </div>
            ) : (
              <button
                onClick={handleCompress}
                disabled={status === MergeStatus.PROCESSING}
                className="w-full flex items-center justify-center gap-3 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-200 dark:disabled:bg-slate-700 disabled:cursor-not-allowed text-white px-8 py-5 rounded-2xl font-black text-xl shadow-2xl shadow-indigo-600/20 transition-all hover:scale-[1.01] active:scale-95 group"
              >
                {status === MergeStatus.PROCESSING ? (
                  <>
                    <Loader2 size={24} className="animate-spin" />
                    Compressing Document...
                  </>
                ) : (
                  <>
                    Compress PDF
                    <TrendingDown size={22} className="group-hover:translate-y-1 transition-transform" />
                  </>
                )}
              </button>
            )}

            {error && (
              <div className="mt-6 p-4 bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 rounded-2xl flex items-center gap-3 border border-rose-100 font-bold text-sm">
                <AlertCircle size={20} />
                {error}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};