import React, { useState } from 'react';
import { FileUploader } from '../FileUploader';
import { UploadedFile, MergeStatus } from '../../types';
import { addPageNumbers, PageNumberPosition, PageNumberFormat } from '../../services/pdfService';
import { Download, Loader2, AlertCircle, Trash2, Hash, LayoutTemplate, RefreshCw } from 'lucide-react';

export const PageNumberTool = () => {
  const [file, setFile] = useState<UploadedFile | null>(null);
  const [status, setStatus] = useState<MergeStatus>(MergeStatus.IDLE);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Options
  const [startFrom, setStartFrom] = useState<number>(1);
  const [position, setPosition] = useState<PageNumberPosition>('bc'); // bottom-center
  const [format, setFormat] = useState<PageNumberFormat>('p-n-of-total');

  const handleFileSelected = (files: UploadedFile[]) => {
    if (files.length > 0) {
      setFile(files[0]);
      setStatus(MergeStatus.IDLE);
      setDownloadUrl(null);
      setError(null);
    }
  };

  const handleProcess = async () => {
    if (!file) return;
    setStatus(MergeStatus.PROCESSING);
    setError(null);

    try {
      const pdfBytes = await addPageNumbers(file.file, startFrom, position, format);
      const blob = new Blob([pdfBytes as any], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      setDownloadUrl(url);
      setStatus(MergeStatus.SUCCESS);
    } catch (err) {
      console.error(err);
      setError("Failed to add page numbers. The file might be corrupted.");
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
            <h1 className="text-4xl font-black text-slate-800 dark:text-slate-100 tracking-tight">Add Page Numbers</h1>
            <p className="text-slate-500 dark:text-slate-400 text-lg font-medium max-w-2xl mx-auto">
              Number your PDF pages automatically with customizable positions and formats for professional reports.
            </p>
          </div>

          <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] shadow-2xl shadow-indigo-100 dark:shadow-none border border-slate-100 dark:border-slate-700 p-8 sm:p-12 transition-all">
            <FileUploader
              onFilesSelected={handleFileSelected}
              title="Upload your PDF"
              subtitle="Select the document you want to number"
              allowMultiple={false}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center mb-4"><Hash size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">Total Control</h4>
              <p className="text-xs text-slate-400">Choose where the numbers appear on every page.</p>
            </div>
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-sky-50 text-sky-600 rounded-2xl flex items-center justify-center mb-4"><LayoutTemplate size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">Easy Format</h4>
              <p className="text-xs text-slate-400">Use "Page 1", "Page 1 of N", or just numbers.</p>
            </div>
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mb-4"><Download size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">Instant Save</h4>
              <p className="text-xs text-slate-400">Download your numbered document in seconds.</p>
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
            <h1 className="text-2xl font-black text-slate-800 dark:text-slate-100">Page Numbering</h1>
            <p className="text-slate-500 text-sm font-medium">Configure how and where numbering will be applied.</p>
          </div>
          <button onClick={reset} className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 transition-colors font-bold text-sm">
            Change File
          </button>
        </div>

        <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 p-8 space-y-8">
          <div className="flex items-center justify-between p-6 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-white dark:bg-slate-800 rounded-xl flex items-center justify-center text-indigo-500 shadow-sm border border-slate-100 dark:border-slate-700">
                <Hash size={24} />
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

          {status !== MergeStatus.SUCCESS && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
              <div className="space-y-6">
                <div>
                  <label className="block text-sm font-black text-slate-700 dark:text-slate-200 mb-4 uppercase tracking-widest text-[10px]">Basic Configuration</label>
                  <div className="bg-slate-50 dark:bg-slate-900/50 p-6 rounded-2xl border border-slate-100 dark:border-slate-800">
                    <label className="block text-sm font-bold text-slate-700 dark:text-slate-200 mb-2">Start Numbering From</label>
                    <input
                      type="number"
                      value={startFrom}
                      onChange={(e) => setStartFrom(parseInt(e.target.value) || 1)}
                      className="w-full p-4 rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-800 focus:ring-2 focus:ring-indigo-500 outline-none font-bold text-xl"
                      min="1"
                    />
                    <p className="text-[10px] font-bold text-slate-400 mt-2 uppercase">TIP: Useful for multi-part documents</p>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-black text-slate-700 dark:text-slate-200 mb-4 uppercase tracking-widest text-[10px]">Text Format</label>
                  <div className="grid grid-cols-1 gap-3">
                    {[
                      { id: 'n', label: 'Simple Number', example: '1, 2, 3...' },
                      { id: 'p-n', label: 'Page Tag', example: 'Page 1, Page 2...' },
                      { id: 'p-n-of-total', label: 'Progressive', example: `Page 1 of ${file.pageCount || 'N'}` }
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        onClick={() => setFormat(opt.id as PageNumberFormat)}
                        className={`flex items-center justify-between p-4 rounded-xl border-2 transition-all ${format === opt.id
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-lg shadow-indigo-600/20'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-100 dark:border-slate-800 hover:border-indigo-300'
                          }`}
                      >
                        <div className="text-left">
                          <div className="font-bold text-sm">{opt.label}</div>
                          <div className={`text-[10px] font-medium ${format === opt.id ? 'text-indigo-100' : 'text-slate-400'}`}>{opt.example}</div>
                        </div>
                        <LayoutTemplate size={20} className={format === opt.id ? 'opacity-100' : 'opacity-20'} />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-6">
                <label className="block text-sm font-black text-slate-700 dark:text-slate-200 mb-4 uppercase tracking-widest text-[10px]">Positioning</label>
                <div className="aspect-square bg-slate-50 dark:bg-slate-900 rounded-[2.5rem] border-2 border-dashed border-slate-200 dark:border-slate-800 p-8 flex flex-col items-center justify-center gap-8 group">
                  <div className="relative w-48 h-64 bg-white dark:bg-slate-800 rounded shadow-2xl border border-slate-200 dark:border-slate-700 flex flex-col justify-between p-4 transition-transform group-hover:scale-105 duration-500">
                    <div className="flex justify-between">
                      <button onClick={() => setPosition('tl')} className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${position === 'tl' ? 'bg-indigo-600 scale-125 shadow-lg' : 'bg-slate-100 dark:bg-slate-700 hover:bg-slate-200'}`}>
                        <div className={`w-1.5 h-1.5 rounded-full ${position === 'tl' ? 'bg-white' : 'bg-slate-300'}`}></div>
                      </button>
                      <button onClick={() => setPosition('tc')} className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${position === 'tc' ? 'bg-indigo-600 scale-125 shadow-lg' : 'bg-slate-100 dark:bg-slate-700 hover:bg-slate-200'}`}>
                        <div className={`w-4 h-1 rounded-full ${position === 'tc' ? 'bg-white' : 'bg-slate-300'}`}></div>
                      </button>
                      <button onClick={() => setPosition('tr')} className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${position === 'tr' ? 'bg-indigo-600 scale-125 shadow-lg' : 'bg-slate-100 dark:bg-slate-700 hover:bg-slate-200'}`}>
                        <div className={`w-1.5 h-1.5 rounded-full ${position === 'tr' ? 'bg-white' : 'bg-slate-300'}`}></div>
                      </button>
                    </div>

                    <div className="space-y-2 opacity-5">
                      <div className="h-1.5 bg-slate-900 dark:bg-white rounded w-full"></div>
                      <div className="h-1.5 bg-slate-900 dark:bg-white rounded w-5/6"></div>
                      <div className="h-1.5 bg-slate-900 dark:bg-white rounded w-full"></div>
                    </div>

                    <div className="flex justify-between">
                      <button onClick={() => setPosition('bl')} className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${position === 'bl' ? 'bg-indigo-600 scale-125 shadow-lg' : 'bg-slate-100 dark:bg-slate-700 hover:bg-slate-200'}`}>
                        <div className={`w-1.5 h-1.5 rounded-full ${position === 'bl' ? 'bg-white' : 'bg-slate-300'}`}></div>
                      </button>
                      <button onClick={() => setPosition('bc')} className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${position === 'bc' ? 'bg-indigo-600 scale-125 shadow-lg' : 'bg-slate-100 dark:bg-slate-700 hover:bg-slate-200'}`}>
                        <div className={`w-4 h-1 rounded-full ${position === 'bc' ? 'bg-white' : 'bg-slate-300'}`}></div>
                      </button>
                      <button onClick={() => setPosition('br')} className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${position === 'br' ? 'bg-indigo-600 scale-125 shadow-lg' : 'bg-slate-100 dark:bg-slate-700 hover:bg-slate-200'}`}>
                        <div className={`w-1.5 h-1.5 rounded-full ${position === 'br' ? 'bg-white' : 'bg-slate-300'}`}></div>
                      </button>
                    </div>
                  </div>
                  <div className="text-center">
                    <p className="text-xs font-black uppercase text-slate-400 tracking-widest">{position.replace('t', 'Top ').replace('b', 'Bottom ').replace('l', 'Left').replace('c', 'Center').replace('r', 'Right')}</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="pt-8 border-t border-slate-100 dark:border-slate-800">
            {status === MergeStatus.SUCCESS ? (
              <div className="flex flex-col sm:flex-row gap-4">
                <a
                  href={downloadUrl!}
                  download={`numbered_${file.name}`}
                  className="flex-1 flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-8 py-5 rounded-2xl font-black shadow-xl shadow-emerald-600/20 transition-all hover:scale-[1.02] active:scale-95 text-lg"
                >
                  <Download size={22} />
                  Download PDF
                </a>
                <button
                  onClick={reset}
                  className="px-8 py-5 rounded-2xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold transition-all hover:bg-slate-200"
                >
                  <RefreshCw size={22} className="mr-2 inline" />
                  Start Over
                </button>
              </div>
            ) : (
              <button
                onClick={handleProcess}
                disabled={status === MergeStatus.PROCESSING}
                className="w-full flex items-center justify-center gap-3 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-200 dark:disabled:bg-slate-700 disabled:cursor-not-allowed text-white px-8 py-5 rounded-2xl font-black text-xl shadow-2xl shadow-indigo-600/20 transition-all hover:scale-[1.01] active:scale-95 group"
              >
                {status === MergeStatus.PROCESSING ? (
                  <>
                    <Loader2 size={24} className="animate-spin" />
                    Processing PDF...
                  </>
                ) : (
                  <>
                    Add Page Numbers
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
    </div>
  );
};