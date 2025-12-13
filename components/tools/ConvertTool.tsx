import React, { useState } from 'react';
import { FileUploader } from '../FileUploader';
import { UploadedFile, MergeStatus } from '../../types';
import { convertToHtml } from '../../services/pdfService';
import { Download, Loader2, AlertCircle, FileText, Trash2 } from 'lucide-react';

export const ConvertTool = () => {
  const [file, setFile] = useState<UploadedFile | null>(null);
  const [status, setStatus] = useState<MergeStatus>(MergeStatus.IDLE);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [format, setFormat] = useState<'html' | 'doc'>('doc');
  const [error, setError] = useState<string | null>(null);

  const handleFileSelected = (files: UploadedFile[]) => {
    if (files.length > 0) {
      setFile(files[0]);
      setStatus(MergeStatus.IDLE);
      setDownloadUrl(null);
      setError(null);
    }
  };

  const handleConvert = async () => {
    if (!file) return;
    setStatus(MergeStatus.PROCESSING);
    setError(null);

    try {
      const htmlContent = await convertToHtml(file.file);

      let blob: Blob;
      if (format === 'doc') {
        // Word hack: Wrap HTML with proper Word mimetypes
        const header = "<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>";
        const docContent = header + "<head><meta charset='utf-8'><title>Export HTML to Word Document with JavaScript</title></head><body>" + htmlContent + "</body></html>";
        blob = new Blob(['\ufeff', docContent], { type: 'application/msword' });
      } else {
        blob = new Blob([htmlContent], { type: 'text/html' });
      }

      const url = URL.createObjectURL(blob);
      setDownloadUrl(url);
      setStatus(MergeStatus.SUCCESS);
    } catch (err) {
      console.error(err);
      setError("Conversion failed. Please try a different file.");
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
        <h2 className="text-2xl font-bold text-slate-800">Convert PDF</h2>
        <p className="text-slate-500">Convert PDF text to Word or HTML format (Basic extraction).</p>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-6">
        {!file ? (
          <FileUploader
            onFilesSelected={handleFileSelected}
            title="Click or drop file to convert"
            subtitle="Transform PDFs to other formats or vice versa"
            allowMultiple={false}
          />
        ) : (
          <div className="space-y-6">
            <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center text-blue-500 shadow-sm">
                  <FileText size={20} />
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

            <div className="grid grid-cols-2 gap-4">
              <button
                onClick={() => setFormat('doc')}
                className={`p-4 rounded-xl border-2 text-center transition-all ${format === 'doc' ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-100 hover:border-slate-200 text-slate-600'}`}
              >
                <div className="font-bold">Word (.doc)</div>
                <div className="text-xs opacity-75">Best for editing</div>
              </button>
              <button
                onClick={() => setFormat('html')}
                className={`p-4 rounded-xl border-2 text-center transition-all ${format === 'html' ? 'border-orange-500 bg-orange-50 text-orange-700' : 'border-slate-100 hover:border-slate-200 text-slate-600'}`}
              >
                <div className="font-bold">HTML</div>
                <div className="text-xs opacity-75">Best for web</div>
              </button>
            </div>

            {status === MergeStatus.SUCCESS ? (
              <div className="animate-fade-in">
                <a
                  href={downloadUrl!}
                  download={`${file.name.replace('.pdf', '')}.${format}`}
                  className="w-full flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white px-6 py-4 rounded-xl font-semibold shadow-lg shadow-green-600/20 transition-all"
                >
                  <Download size={20} />
                  Download {format.toUpperCase()}
                </a>
              </div>
            ) : (
              <button
                onClick={handleConvert}
                disabled={status === MergeStatus.PROCESSING}
                className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 disabled:cursor-not-allowed text-white px-8 py-4 rounded-xl font-semibold shadow-lg shadow-indigo-600/20 transition-all"
              >
                {status === MergeStatus.PROCESSING ? (
                  <>
                    <Loader2 size={20} className="animate-spin" />
                    Converting...
                  </>
                ) : (
                  <>Convert to {format === 'doc' ? 'Word' : 'HTML'}</>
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