import React, { useState } from 'react';
import { FileUploader } from '../FileUploader';
import { UploadedFile, MergeStatus } from '../../types';
import { rotatePdf } from '../../services/pdfService';
import { Download, Loader2, AlertCircle, RefreshCw, Trash2, RotateCw } from 'lucide-react';

export const RotateTool = () => {
  const [file, setFile] = useState<UploadedFile | null>(null);
  const [rotation, setRotation] = useState(0);
  const [status, setStatus] = useState<MergeStatus>(MergeStatus.IDLE);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);

  const handleFileSelected = (files: UploadedFile[]) => {
    if (files.length > 0) {
      setFile(files[0]);
      setRotation(0);
      setStatus(MergeStatus.IDLE);
      setDownloadUrl(null);
    }
  };

  const handleRotateProcess = async () => {
    if (!file) return;
    setStatus(MergeStatus.PROCESSING);

    try {
      const pdfBytes = await rotatePdf(file.file, rotation);
      const blob = new Blob([pdfBytes], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      setDownloadUrl(url);
      setStatus(MergeStatus.SUCCESS);
    } catch (err) {
      console.error(err);
      setStatus(MergeStatus.ERROR);
    }
  };

  const addRotation = () => setRotation((prev) => (prev + 90) % 360);

  const reset = () => {
    setFile(null);
    setRotation(0);
    setStatus(MergeStatus.IDLE);
    setDownloadUrl(null);
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-2xl font-bold text-slate-800">Rotate PDF</h2>
        <p className="text-slate-500">Permanently rotate all pages in your PDF file.</p>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-6">
        {!file ? (
          <FileUploader
            onFilesSelected={handleFileSelected}
            title="Click or drop PDF to rotate"
            subtitle="Rotate pages in your PDF files"
            allowMultiple={false}
          />
        ) : (
          <div className="space-y-6">
            <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center text-indigo-500 shadow-sm">
                  <RotateCw size={20} />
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

            <div className="flex flex-col items-center justify-center py-8 gap-4 border-2 border-dashed border-slate-100 rounded-xl bg-slate-50/50">
              <div
                className="w-32 h-44 bg-white border border-slate-300 shadow-md flex items-center justify-center text-slate-300 transition-transform duration-500"
                style={{ transform: `rotate(${rotation}deg)` }}
              >
                <div className="flex flex-col items-center gap-2">
                  <span className="font-bold text-2xl">PDF</span>
                  <span className="text-xs text-slate-400">Preview</span>
                </div>
              </div>
              <button
                onClick={addRotation}
                className="flex items-center gap-2 text-indigo-600 hover:text-indigo-700 bg-white px-4 py-2 rounded-lg shadow-sm border border-slate-200 hover:border-indigo-200 transition-all"
              >
                <RotateCw size={16} />
                Rotate Right 90°
              </button>
            </div>

            {status === MergeStatus.SUCCESS ? (
              <div className="animate-fade-in">
                <a
                  href={downloadUrl!}
                  download={`rotated_${file.name}`}
                  className="w-full flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white px-6 py-4 rounded-xl font-semibold shadow-lg shadow-green-600/20 transition-all"
                >
                  <Download size={20} />
                  Download Rotated PDF
                </a>
              </div>
            ) : (
              <button
                onClick={handleRotateProcess}
                disabled={rotation === 0 || status === MergeStatus.PROCESSING}
                className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 disabled:cursor-not-allowed text-white px-8 py-4 rounded-xl font-semibold shadow-lg shadow-indigo-600/20 transition-all"
              >
                {status === MergeStatus.PROCESSING ? (
                  <>
                    <Loader2 size={20} className="animate-spin" />
                    Rotating...
                  </>
                ) : (
                  <>Apply Rotation</>
                )}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};