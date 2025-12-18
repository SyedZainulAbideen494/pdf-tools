import React, { useState } from 'react';
import { FileUploader } from '../FileUploader';
import { UploadedFile, MergeStatus } from '../../types';
import { convertToHtml } from '../../services/pdfService';
import { Download, Loader2, AlertCircle, FileText, Trash2, RefreshCw, Globe, FileCode } from 'lucide-react';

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

  if (!file) {
    return (
      <div className="flex-1 flex flex-col items-center justify-start p-6 sm:p-12 pt-20 overflow-y-auto bg-slate-50/30 dark:bg-transparent transition-colors">
        <div className="w-full max-w-4xl space-y-12">
          <div className="text-center space-y-3">
            <h2 className="text-4xl font-black text-slate-800 dark:text-slate-100 tracking-tight">Convert PDF</h2>
            <p className="text-slate-500 dark:text-slate-400 text-lg font-medium max-w-2xl mx-auto">
              Transform your PDF documents into editable Word files or clean HTML. Fast, private, and powered by advanced text extraction.
            </p>
          </div>

          <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] shadow-2xl shadow-indigo-100 dark:shadow-none border border-slate-100 dark:border-slate-700 p-8 sm:p-12 transition-all">
            <FileUploader
              onFilesSelected={handleFileSelected}
              title="Upload your PDF"
              subtitle="Select the document you want to convert"
              allowMultiple={false}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mb-4"><FileText size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">To Word</h4>
              <p className="text-xs text-slate-400">Unlock your PDFs for full editing in Microsoft Word.</p>
            </div>
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-orange-50 text-orange-600 rounded-2xl flex items-center justify-center mb-4"><FileCode size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">To HTML</h4>
              <p className="text-xs text-slate-400">Export clean semantic code for web publishing.</p>
            </div>
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mb-4"><Download size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">Fast Results</h4>
              <p className="text-xs text-slate-400">Get your converted files in a matter of seconds.</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto py-8 px-4">
      <div className="flex items-center justify-between bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700">
        <div>
          <h2 className="text-2xl font-black text-slate-800 dark:text-slate-100">Conversion Options</h2>
          <p className="text-slate-500 text-sm font-medium">Select your target format and begin the transformation.</p>
        </div>
        <button onClick={reset} className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 transition-colors font-bold text-sm">
          Change File
        </button>
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden p-8 space-y-8">
        <div className="flex items-center justify-between p-6 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-white dark:bg-slate-800 rounded-xl flex items-center justify-center text-indigo-500 shadow-sm border border-slate-100 dark:border-slate-700">
              <FileText size={24} />
            </div>
            <div>
              <div className="font-bold text-slate-800 dark:text-white truncate max-w-sm">{file.name}</div>
              <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{file.size}</div>
            </div>
          </div>
          <button onClick={reset} className="p-2 text-slate-400 hover:text-rose-500 transition-colors">
            <Trash2 size={20} />
          </button>
        </div>

        <div className="space-y-4">
          <label className="block text-sm font-black text-slate-700 dark:text-slate-200 uppercase tracking-widest text-[10px]">Target Format</label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              onClick={() => setFormat('doc')}
              className={`p-6 rounded-2xl border-2 transition-all flex items-center justify-between group ${format === 'doc'
                ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-900/10 text-blue-700'
                : 'border-slate-100 dark:border-slate-800 hover:border-blue-200 text-slate-600 dark:text-slate-400 hover:bg-blue-50/30'}`}
            >
              <div className="text-left">
                <div className="font-black text-lg">Word Document</div>
                <div className="text-xs font-bold opacity-60">Microsoft Word (.doc)</div>
              </div>
              <FileText size={32} className={`transition-transform group-hover:scale-110 ${format === 'doc' ? 'text-blue-500' : 'text-slate-300'}`} />
            </button>
            <button
              onClick={() => setFormat('html')}
              className={`p-6 rounded-2xl border-2 transition-all flex items-center justify-between group ${format === 'html'
                ? 'border-orange-500 bg-orange-50/50 dark:bg-orange-900/10 text-orange-700'
                : 'border-slate-100 dark:border-slate-800 hover:border-orange-200 text-slate-600 dark:text-slate-400 hover:bg-orange-50/30'}`}
            >
              <div className="text-left">
                <div className="font-black text-lg">Web Page</div>
                <div className="text-xs font-bold opacity-60">Standard HTML (.html)</div>
              </div>
              <Globe size={32} className={`transition-transform group-hover:scale-110 ${format === 'html' ? 'text-orange-500' : 'text-slate-300'}`} />
            </button>
          </div>
        </div>

        <div className="pt-4">
          {status === MergeStatus.SUCCESS ? (
            <div className="flex flex-col sm:flex-row gap-4 animate-in fade-in slide-in-from-bottom-2">
              <a
                href={downloadUrl!}
                download={`${file.name.replace('.pdf', '')}.${format}`}
                className="flex-1 flex items-center justify-center gap-3 bg-emerald-600 hover:bg-emerald-700 text-white px-8 py-5 rounded-2xl font-black shadow-xl shadow-emerald-600/20 transition-all hover:scale-[1.02] active:scale-95 text-lg"
              >
                <Download size={22} />
                Download {format.toUpperCase()}
              </a>
              <button onClick={reset} className="px-8 py-5 rounded-2xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold transition-all hover:bg-slate-200">
                <RefreshCw size={22} className="mr-2 inline" />
                Start Over
              </button>
            </div>
          ) : (
            <button
              onClick={handleConvert}
              disabled={status === MergeStatus.PROCESSING}
              className={`w-full flex items-center justify-center gap-3 px-8 py-5 rounded-2xl font-black text-xl shadow-2xl transition-all hover:scale-[1.01] active:scale-95 group ${format === 'doc'
                ? 'bg-blue-600 hover:bg-blue-700 shadow-blue-600/20 text-white'
                : 'bg-orange-600 hover:bg-orange-700 shadow-orange-600/20 text-white'
                } disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              {status === MergeStatus.PROCESSING ? (
                <>
                  <Loader2 size={24} className="animate-spin" />
                  Processing Conversion...
                </>
              ) : (
                <>
                  Convert to {format === 'doc' ? 'Word' : 'HTML'}
                  <Download size={22} className="group-hover:translate-y-1 transition-transform" />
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
  );
};