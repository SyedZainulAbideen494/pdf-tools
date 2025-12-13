import React, { useState } from 'react';
import { FileUploader } from '../FileUploader';
import { UploadedFile, MergeStatus } from '../../types';
import { splitPdf } from '../../services/pdfService';
import { Download, Loader2, AlertCircle, Scissors, Trash2 } from 'lucide-react';

export const SplitTool = () => {
  const [file, setFile] = useState<UploadedFile | null>(null);
  const [ranges, setRanges] = useState('');
  const [status, setStatus] = useState<MergeStatus>(MergeStatus.IDLE);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFileSelected = (files: UploadedFile[]) => {
    if (files.length > 0) {
      setFile(files[0]);
      // Reset state when new file is uploaded
      setRanges('');
      setStatus(MergeStatus.IDLE);
      setDownloadUrl(null);
      setError(null);
    }
  };

  const handleSplit = async () => {
    if (!file || !ranges) return;
    setStatus(MergeStatus.PROCESSING);
    setError(null);

    try {
      const splitBytes = await splitPdf(file.file, ranges);
      const blob = new Blob([splitBytes], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      setDownloadUrl(url);
      setStatus(MergeStatus.SUCCESS);
    } catch (err) {
      console.error(err);
      setError("Failed to split PDF. Please check your page ranges.");
      setStatus(MergeStatus.ERROR);
    }
  };

  const reset = () => {
    setFile(null);
    setRanges('');
    setStatus(MergeStatus.IDLE);
    setDownloadUrl(null);
    setError(null);
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-2xl font-bold text-slate-800">Split PDF</h2>
        <p className="text-slate-500">Extract pages or ranges from your PDF file.</p>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-6">
        {!file ? (
          <FileUploader
            onFilesSelected={handleFileSelected}
            title="Click or drop PDF to split"
            subtitle="Extract pages or split your document"
            allowMultiple={false}
          />
        ) : (
          <div className="space-y-6">
            <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center text-red-500 shadow-sm">
                  <Scissors size={20} />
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

            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">Page Ranges</label>
              <input
                type="text"
                placeholder="e.g. 1, 3-5, 8"
                value={ranges}
                onChange={(e) => setRanges(e.target.value)}
                className="w-full p-3 rounded-lg border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none"
              />
              <p className="text-xs text-slate-500">
                Enter page numbers separated by commas (e.g., 1, 3) or ranges (e.g., 4-8).
              </p>
            </div>

            {status === MergeStatus.SUCCESS ? (
              <div className="animate-fade-in">
                <a
                  href={downloadUrl!}
                  download={`split_${file.name}`}
                  className="w-full flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white px-6 py-4 rounded-xl font-semibold shadow-lg shadow-green-600/20 transition-all"
                >
                  <Download size={20} />
                  Download Split PDF
                </a>
              </div>
            ) : (
              <button
                onClick={handleSplit}
                disabled={!ranges || status === MergeStatus.PROCESSING}
                className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 disabled:cursor-not-allowed text-white px-8 py-4 rounded-xl font-semibold shadow-lg shadow-indigo-600/20 transition-all"
              >
                {status === MergeStatus.PROCESSING ? (
                  <>
                    <Loader2 size={20} className="animate-spin" />
                    Splitting...
                  </>
                ) : (
                  <>Split PDF</>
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