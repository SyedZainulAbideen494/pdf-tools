import React, { useState } from 'react';
import { FileUploader } from '../FileUploader';
import { UploadedFile, MergeStatus } from '../../types';
import { addPageNumbers, PageNumberPosition, PageNumberFormat } from '../../services/pdfService';
import { Download, Loader2, AlertCircle, Trash2, Hash, LayoutTemplate } from 'lucide-react';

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
      const blob = new Blob([pdfBytes], { type: 'application/pdf' });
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

  // Position Grid Helper
  const PositionGrid = () => {
    const positions: PageNumberPosition[] = ['tl', 'tc', 'tr', 'bl', 'bc', 'br'];
    return (
      <div className="grid grid-cols-3 gap-2 w-32 h-24 bg-slate-100 p-2 rounded-lg border border-slate-200">
        <div className="col-span-3 h-full grid grid-cols-3 grid-rows-2 gap-1">
             {/* Top Row */}
             <button onClick={() => setPosition('tl')} className={`rounded border transition-all ${position === 'tl' ? 'bg-indigo-600 border-indigo-600' : 'bg-white border-slate-300 hover:border-indigo-300'}`} title="Top Left"></button>
             <button onClick={() => setPosition('tc')} className={`rounded border transition-all ${position === 'tc' ? 'bg-indigo-600 border-indigo-600' : 'bg-white border-slate-300 hover:border-indigo-300'}`} title="Top Center"></button>
             <button onClick={() => setPosition('tr')} className={`rounded border transition-all ${position === 'tr' ? 'bg-indigo-600 border-indigo-600' : 'bg-white border-slate-300 hover:border-indigo-300'}`} title="Top Right"></button>
             
             {/* Bottom Row */}
             <button onClick={() => setPosition('bl')} className={`rounded border transition-all ${position === 'bl' ? 'bg-indigo-600 border-indigo-600' : 'bg-white border-slate-300 hover:border-indigo-300'}`} title="Bottom Left"></button>
             <button onClick={() => setPosition('bc')} className={`rounded border transition-all ${position === 'bc' ? 'bg-indigo-600 border-indigo-600' : 'bg-white border-slate-300 hover:border-indigo-300'}`} title="Bottom Center"></button>
             <button onClick={() => setPosition('br')} className={`rounded border transition-all ${position === 'br' ? 'bg-indigo-600 border-indigo-600' : 'bg-white border-slate-300 hover:border-indigo-300'}`} title="Bottom Right"></button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-2xl font-bold text-slate-800">Page Numbers</h2>
        <p className="text-slate-500">Add page numbers to your PDF document.</p>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-6">
        {!file ? (
           <FileUploader onFilesSelected={handleFileSelected} />
        ) : (
          <div className="space-y-6">
            {/* File Header */}
            <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-100">
              <div className="flex items-center gap-3">
                 <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center text-indigo-500 shadow-sm">
                   <Hash size={20} />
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

            {/* Config Area */}
            {status !== MergeStatus.SUCCESS && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-4 border border-slate-100 rounded-xl">
                  {/* Left Column: Input and Format */}
                  <div className="space-y-4">
                      <div>
                          <label className="block text-sm font-medium text-slate-700 mb-1">Start Number</label>
                          <input 
                              type="number" 
                              value={startFrom}
                              onChange={(e) => setStartFrom(parseInt(e.target.value) || 1)}
                              className="w-full p-2.5 rounded-lg border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none"
                              min="1"
                          />
                      </div>
                      
                      <div>
                          <label className="block text-sm font-medium text-slate-700 mb-2">Format</label>
                          <div className="flex flex-col gap-2">
                              <label className="flex items-center gap-2 p-2 rounded-lg border border-slate-100 hover:bg-slate-50 cursor-pointer">
                                  <input 
                                      type="radio" 
                                      name="format" 
                                      checked={format === 'n'} 
                                      onChange={() => setFormat('n')}
                                      className="text-indigo-600 focus:ring-indigo-500"
                                  />
                                  <span className="text-sm">1</span>
                              </label>
                              <label className="flex items-center gap-2 p-2 rounded-lg border border-slate-100 hover:bg-slate-50 cursor-pointer">
                                  <input 
                                      type="radio" 
                                      name="format" 
                                      checked={format === 'p-n'} 
                                      onChange={() => setFormat('p-n')}
                                      className="text-indigo-600 focus:ring-indigo-500"
                                  />
                                  <span className="text-sm">Page 1</span>
                              </label>
                              <label className="flex items-center gap-2 p-2 rounded-lg border border-slate-100 hover:bg-slate-50 cursor-pointer">
                                  <input 
                                      type="radio" 
                                      name="format" 
                                      checked={format === 'p-n-of-total'} 
                                      onChange={() => setFormat('p-n-of-total')}
                                      className="text-indigo-600 focus:ring-indigo-500"
                                  />
                                  <span className="text-sm">Page 1 of {file.pageCount || 'N'}</span>
                              </label>
                          </div>
                      </div>
                  </div>

                  {/* Right Column: Position Visualization */}
                  <div className="space-y-4">
                      <label className="block text-sm font-medium text-slate-700">Position</label>
                      <div className="flex items-start gap-4">
                          <PositionGrid />
                          <div className="text-xs text-slate-500 max-w-[150px]">
                              Select where on the page you want the number to appear.
                          </div>
                      </div>
                  </div>
              </div>
            )}

            {/* Action Buttons */}
            {status === MergeStatus.SUCCESS ? (
                <div className="animate-fade-in">
                    <a
                        href={downloadUrl!}
                        download={`numbered_${file.name}`}
                        className="w-full flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white px-6 py-4 rounded-xl font-semibold shadow-lg shadow-green-600/20 transition-all"
                    >
                        <Download size={20} />
                        Download Numbered PDF
                    </a>
                </div>
            ) : (
                <button
                  onClick={handleProcess}
                  disabled={status === MergeStatus.PROCESSING}
                  className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 disabled:cursor-not-allowed text-white px-8 py-4 rounded-xl font-semibold shadow-lg shadow-indigo-600/20 transition-all"
                >
                  {status === MergeStatus.PROCESSING ? (
                    <>
                      <Loader2 size={20} className="animate-spin" />
                      Processing...
                    </>
                  ) : (
                    <>Add Page Numbers</>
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