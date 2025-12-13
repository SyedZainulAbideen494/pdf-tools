import React, { useState } from 'react';
import { FileUploader } from '../FileUploader';
import { UploadedFile, MergeStatus, CompressionLevel } from '../../types';
import { compressPdf } from '../../services/pdfService';
import { Download, Loader2, AlertCircle, Minimize2, Trash2, Info, Settings, FileCheck, Image } from 'lucide-react';

export const CompressTool = () => {
  const [file, setFile] = useState<UploadedFile | null>(null);
  const [status, setStatus] = useState<MergeStatus>(MergeStatus.IDLE);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [compression, setCompression] = useState<CompressionLevel>(CompressionLevel.LOSSLESS);
  const [error, setError] = useState<string | null>(null);

  const handleFileSelected = (files: UploadedFile[]) => {
    if (files.length > 0) {
      setFile(files[0]);
      setStatus(MergeStatus.IDLE);
      setDownloadUrl(null);
      setError(null);
      // Default to Lossless when a new file is loaded
      setCompression(CompressionLevel.LOSSLESS);
    }
  };

  const handleCompress = async () => {
    if (!file) return;
    setStatus(MergeStatus.PROCESSING);
    setError(null);

    try {
      const compressedBytes = await compressPdf(file.file, compression);
      const blob = new Blob([compressedBytes], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      setDownloadUrl(url);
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
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-2xl font-bold text-slate-800">Compress PDF</h2>
        <p className="text-slate-500">Reduce file size by optimizing structure or compressing content.</p>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-6">
        {!file ? (
           <FileUploader onFilesSelected={handleFileSelected} />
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
                        
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <button
                                onClick={() => setCompression(CompressionLevel.LOSSLESS)}
                                className={`flex flex-col items-start p-3 rounded-xl border transition-all text-left h-full ${
                                    compression === CompressionLevel.LOSSLESS 
                                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-md' 
                                    : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                                }`}
                            >
                                <div className="flex items-center gap-2 mb-2">
                                    <FileCheck size={18} />
                                    <span className="font-semibold text-sm">Structural</span>
                                </div>
                                <p className={`text-xs leading-relaxed ${compression === CompressionLevel.LOSSLESS ? 'text-indigo-100' : 'text-slate-500'}`}>
                                    Removes unused data & metadata. Keeps text selectable. Best quality.
                                </p>
                            </button>

                            <button
                                onClick={() => setCompression(CompressionLevel.MEDIUM)}
                                className={`flex flex-col items-start p-3 rounded-xl border transition-all text-left h-full ${
                                    compression === CompressionLevel.MEDIUM 
                                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-md' 
                                    : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                                }`}
                            >
                                <div className="flex items-center gap-2 mb-2">
                                    <Image size={18} />
                                    <span className="font-semibold text-sm">Balanced</span>
                                </div>
                                <p className={`text-xs leading-relaxed ${compression === CompressionLevel.MEDIUM ? 'text-indigo-100' : 'text-slate-500'}`}>
                                    Converts pages to images (150 DPI). Good for scans. Text becomes image.
                                </p>
                            </button>

                            <button
                                onClick={() => setCompression(CompressionLevel.HIGH)}
                                className={`flex flex-col items-start p-3 rounded-xl border transition-all text-left h-full ${
                                    compression === CompressionLevel.HIGH 
                                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-md' 
                                    : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                                }`}
                            >
                                <div className="flex items-center gap-2 mb-2">
                                    <Minimize2 size={18} />
                                    <span className="font-semibold text-sm">Strong</span>
                                </div>
                                <p className={`text-xs leading-relaxed ${compression === CompressionLevel.HIGH ? 'text-indigo-100' : 'text-slate-500'}`}>
                                    Converts pages to images (72 DPI). Smallest size, lower quality.
                                </p>
                            </button>
                        </div>
                        
                        {compression !== CompressionLevel.LOSSLESS && (
                            <div className="flex items-start gap-2 text-xs text-amber-700 bg-amber-50 p-2 rounded border border-amber-100">
                                <Info size={14} className="mt-0.5 shrink-0" />
                                <span><strong>Warning:</strong> Balanced and Strong modes rasterize pages. Text will no longer be searchable or copyable.</span>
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