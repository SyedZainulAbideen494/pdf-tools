import React, { useState } from 'react';
import { FileUploader } from '../FileUploader';
import { UploadedFile, MergeStatus } from '../../types';
import {
  convertToHtml,
  imagesToPdf,
  pdfToImages,
  convertToPdfA,
  convertFromPdfA,
  pdfToText,
  mirrorPdf
} from '../../services/pdfService';
import {
  Download,
  Loader2,
  AlertCircle,
  FileText,
  Trash2,
  RefreshCw,
  Globe,
  FileCode,
  Image as ImageIcon,
  Images,
  FileStack,
  ArrowRightLeft,
  CheckCircle2,
  Archive,
  AlignLeft,
  ShieldCheck,
  Zap,
  Lock,
  RectangleHorizontal,
  FlipHorizontal
} from 'lucide-react';
import JSZip from 'jszip';

type ConvertTab = 'pdf-to-office' | 'img-to-pdf' | 'pdf-to-img' | 'pdfa-archive' | 'text-extract' | 'mirror-pdf';

export const ConvertTool = () => {
  const [activeTab, setActiveTab] = useState<ConvertTab>('img-to-pdf');
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [status, setStatus] = useState<MergeStatus>(MergeStatus.IDLE);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [downloadName, setDownloadName] = useState<string>('');
  const [format, setFormat] = useState<string>('doc');
  const [mirror, setMirror] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const handleFilesSelected = (selectedFiles: UploadedFile[]) => {
    if (selectedFiles.length > 0) {
      if (activeTab === 'img-to-pdf') {
        setFiles(prev => [...prev, ...selectedFiles]);
      } else {
        setFiles([selectedFiles[0]]);
      }
      setStatus(MergeStatus.IDLE);
      setDownloadUrl(null);
      setError(null);
    }
  };

  const removeFile = (id: string) => {
    setFiles(prev => prev.filter(f => f.id !== id));
    if (files.length <= 1) {
      setDownloadUrl(null);
      setStatus(MergeStatus.IDLE);
    }
  };

  const handleConvert = async () => {
    if (files.length === 0) return;
    setStatus(MergeStatus.PROCESSING);
    setError(null);

    try {
      if (activeTab === 'pdf-to-office') {
        const file = files[0];
        const htmlContent = await convertToHtml(file.file);

        let blob: Blob;
        if (format === 'doc') {
          const header = "<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>";
          const docContent = header + "<head><meta charset='utf-8'><title>Export PDF to Word</title></head><body>" + htmlContent + "</body></html>";
          blob = new Blob(['\ufeff', docContent], { type: 'application/msword' });
          setDownloadName(`${file.name.replace('.pdf', '')}.doc`);
        } else {
          blob = new Blob([htmlContent], { type: 'text/html' });
          setDownloadName(`${file.name.replace('.pdf', '')}.html`);
        }
        setDownloadUrl(URL.createObjectURL(blob));
      }
      else if (activeTab === 'img-to-pdf') {
        const pdfBytes = await imagesToPdf(files.map(f => f.file), mirror);
        const blob = new Blob([pdfBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
        setDownloadName(files.length === 1 ? `${files[0].name.split('.')[0]}.pdf` : 'converted_images.pdf');
        setDownloadUrl(URL.createObjectURL(blob));
      }
      else if (activeTab === 'pdf-to-img') {
        const file = files[0];
        const images = await pdfToImages(file.file, format as 'jpeg' | 'png', 0.9, mirror);

        if (images.length === 1) {
          setDownloadUrl(URL.createObjectURL(images[0].blob));
          setDownloadName(images[0].name);
        } else {
          const zip = new JSZip();
          images.forEach(img => {
            zip.file(img.name, img.blob);
          });
          const zipBlob = await zip.generateAsync({ type: 'blob' });
          setDownloadUrl(URL.createObjectURL(zipBlob));
          setDownloadName(`${file.name.replace('.pdf', '')}_images.zip`);
        }
      }
      else if (activeTab === 'pdfa-archive') {
        const file = files[0];
        let bytes: Uint8Array;
        if (format === 'pdfa') {
          bytes = await convertToPdfA(file.file);
          setDownloadName(`${file.name.replace('.pdf', '')}_archive.pdf`);
        } else {
          bytes = await convertFromPdfA(file.file);
          setDownloadName(`${file.name.replace('.pdf', '')}_standard.pdf`);
        }
        setDownloadUrl(URL.createObjectURL(new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' })));
      }
      else if (activeTab === 'text-extract') {
        const file = files[0];
        const text = await pdfToText(file.file);
        const blob = new Blob([text], { type: 'text/plain' });
        setDownloadName(`${file.name.replace('.pdf', '')}.txt`);
        setDownloadUrl(URL.createObjectURL(blob));
      }
      else if (activeTab === 'mirror-pdf') {
        const file = files[0];
        const bytes = await mirrorPdf(file.file);
        setDownloadName(`${file.name.replace('.pdf', '')}_mirrored.pdf`);
        setDownloadUrl(URL.createObjectURL(new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' })));
      }

      setStatus(MergeStatus.SUCCESS);
    } catch (err) {
      console.error(err);
      setError("Conversion failed. Please try again with different settings.");
      setStatus(MergeStatus.ERROR);
    }
  };

  const reset = () => {
    setFiles([]);
    setStatus(MergeStatus.IDLE);
    setDownloadUrl(null);
    setError(null);
  };

  const switchTab = (tab: ConvertTab) => {
    setActiveTab(tab);
    reset();
    if (tab === 'pdf-to-office') setFormat('doc');
    else if (tab === 'pdf-to-img') setFormat('jpeg');
    else if (tab === 'pdfa-archive') setFormat('pdfa');
    else if (tab === 'text-extract') setFormat('txt');
  };

  return (
    <div className="w-full h-full flex flex-col bg-slate-50/30 dark:bg-transparent transition-colors">
      <div className="bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 px-8 py-6 flex flex-col xl:flex-row items-center justify-between gap-6 shrink-0 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 rounded-2xl flex items-center justify-center shadow-inner">
            <ArrowRightLeft size={28} />
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">Convert Files</h1>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Transform documents & images</p>
          </div>
        </div>

        <div className="flex flex-wrap justify-center bg-slate-100 dark:bg-slate-900 p-1 rounded-2xl border border-slate-200 dark:border-slate-800">
          {[
            { id: 'img-to-pdf', icon: ImageIcon, label: 'Image to PDF' },
            { id: 'pdf-to-img', icon: Images, label: 'PDF to Image' },
            { id: 'mirror-pdf', icon: FlipHorizontal, label: 'Mirror PDF' },
            { id: 'pdfa-archive', icon: Archive, label: 'PDF/A Archiving' },
            { id: 'pdf-to-office', icon: FileText, label: 'PDF to Word' },
            { id: 'text-extract', icon: AlignLeft, label: 'Text Extract' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => switchTab(tab.id as ConvertTab)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-black transition-all ${activeTab === tab.id
                ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
            >
              <tab.icon size={18} />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-8">
        <div className="max-w-5xl mx-auto space-y-8 animate-in fade-in duration-500">
          {files.length === 0 ? (
            <div className="space-y-10">
              <div className="text-center space-y-4 max-w-2xl mx-auto">
                <div className="w-16 h-16 bg-white dark:bg-slate-800 text-indigo-600 rounded-2xl flex items-center justify-center mx-auto shadow-xl border border-slate-100 dark:border-slate-700">
                  {activeTab === 'img-to-pdf' ? <ImageIcon size={32} /> :
                    activeTab === 'pdf-to-img' ? <Images size={32} /> :
                      activeTab === 'pdfa-archive' ? <Archive size={32} /> :
                        activeTab === 'text-extract' ? <AlignLeft size={32} /> :
                          activeTab === 'mirror-pdf' ? <FlipHorizontal size={32} /> :
                            <FileText size={32} />}
                </div>
                <h3 className="text-3xl font-black text-slate-800 dark:text-white">
                  {activeTab === 'img-to-pdf' ? 'Images to PDF' :
                    activeTab === 'pdf-to-img' ? 'PDF to Images' :
                      activeTab === 'pdfa-archive' ? 'PDF Archiving (PDF/A)' :
                        activeTab === 'text-extract' ? 'Text Extraction' :
                          activeTab === 'mirror-pdf' ? 'Mirror PDF Document' :
                            'PDF to Office'}
                </h3>
                <p className="text-slate-500 dark:text-slate-400 font-medium">
                  {activeTab === 'img-to-pdf'
                    ? 'Convert JPG, PNG, WebP and other image formats into a single, high-quality PDF document.'
                    : activeTab === 'pdf-to-img'
                      ? 'Extract individual pages from your PDF and save them as crisp JPG or PNG images.'
                      : activeTab === 'pdfa-archive'
                        ? 'Standardize your PDFs for long-term preservation by converting to PDF/A or back to standard PDF.'
                        : activeTab === 'text-extract'
                          ? 'Extract raw text from your PDF documents for easy copying and analysis.'
                          : activeTab === 'mirror-pdf'
                            ? 'Create a horizontally flipped version of your entire PDF document. Useful for correct mirror-reading or printing.'
                            : 'Transform your PDF into editable Microsoft Word documents or clean semantic HTML code.'}
                </p>
              </div>

              <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] shadow-2xl shadow-indigo-100 dark:shadow-none border border-slate-100 dark:border-slate-700 p-12">
                <FileUploader
                  onFilesSelected={handleFilesSelected}
                  title={activeTab === 'img-to-pdf' ? "Drop images here" : "Drop PDF here"}
                  subtitle={activeTab === 'img-to-pdf' ? "Supports JPG, PNG, WebP, GIF" : "Supports standard PDF documents"}
                  allowMultiple={activeTab === 'img-to-pdf'}
                  accept={activeTab === 'img-to-pdf' ? "image/*" : "application/pdf"}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm flex items-start gap-4">
                  <div className="w-10 h-10 bg-blue-50 dark:bg-blue-900/20 text-blue-600 rounded-xl flex items-center justify-center shrink-0"><CheckCircle2 size={20} /></div>
                  <div>
                    <h4 className="font-bold text-slate-800 dark:text-white mb-1 whitespace-nowrap">High Quality</h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">Preserves resolution and layout integrity during conversion.</p>
                  </div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm flex items-start gap-4">
                  <div className="w-10 h-10 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 rounded-xl flex items-center justify-center shrink-0"><Lock size={20} /></div>
                  <div>
                    <h4 className="font-bold text-slate-800 dark:text-white mb-1 whitespace-nowrap">Privacy First</h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">All processing is done in your browser. No files are uploaded.</p>
                  </div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm flex items-start gap-4">
                  <div className="w-10 h-10 bg-amber-50 dark:bg-amber-900/20 text-amber-600 rounded-xl flex items-center justify-center shrink-0"><FlipHorizontal size={20} /></div>
                  <div>
                    <h4 className="font-bold text-slate-800 dark:text-white mb-1 whitespace-nowrap">Instant Mirror</h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">Horizontally flip entire documents in seconds, locally.</p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex items-center justify-between bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 rounded-2xl flex items-center justify-center shadow-inner">
                    <FileStack size={24} />
                  </div>
                  <div>
                    <h3 className="text-xl font-black text-slate-800 dark:text-white">
                      {status === MergeStatus.SUCCESS ? 'Ready to Download' : 'Conversion Settings'}
                    </h3>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">
                      {files.length} {files.length === 1 ? 'file' : 'files'} selected
                    </p>
                  </div>
                </div>
                <button onClick={reset} className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 transition-colors font-bold text-sm">
                  Change {files.length > 1 ? 'Files' : 'File'}
                </button>
              </div>

              <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] shadow-xl border border-slate-100 dark:border-slate-700 overflow-hidden">
                <div className="p-8 space-y-8">
                  <div className="space-y-3">
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Input {files.length > 1 ? 'Files' : 'File'}</label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {files.map((file) => (
                        <div key={file.id} className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-800 group">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 bg-white dark:bg-slate-800 rounded-xl flex items-center justify-center text-indigo-500 shadow-sm border border-slate-100 dark:border-slate-700 shrink-0">
                              {activeTab === 'img-to-pdf' ? <ImageIcon size={20} /> : <FileText size={20} />}
                            </div>
                            <div className="min-w-0">
                              <div className="font-bold text-sm text-slate-800 dark:text-white truncate">{file.name}</div>
                              <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{file.size}</div>
                            </div>
                          </div>
                          {files.length > 1 && (
                            <button onClick={() => removeFile(file.id)} className="p-2 text-slate-400 hover:text-rose-500 opacity-0 group-hover:opacity-100 transition-all">
                              <Trash2 size={18} />
                            </button>
                          )}
                        </div>
                      ))}
                      {activeTab === 'img-to-pdf' && (
                        <div className="relative cursor-pointer group">
                          <FileUploader
                            onFilesSelected={handleFilesSelected}
                            title=""
                            subtitle=""
                            allowMultiple={true}
                            mini={true}
                            accept="image/*"
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  {status !== MergeStatus.SUCCESS && (
                    <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Target Format</label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {activeTab === 'img-to-pdf' ? (
                          <div className="p-6 rounded-2xl border-2 border-indigo-500 bg-indigo-50/50 dark:bg-indigo-900/10 text-indigo-700 flex items-center justify-between col-span-2">
                            <div className="text-left">
                              <div className="font-black text-lg">PDF Document</div>
                              <div className="text-xs font-bold opacity-60">High-quality portable document (.pdf)</div>
                            </div>
                            <FileText size={32} className="text-indigo-500" />
                          </div>
                        ) : activeTab === 'pdf-to-img' ? (
                          <>
                            <button
                              onClick={() => setFormat('jpeg')}
                              className={`p-6 rounded-2xl border-2 transition-all flex items-center justify-between group ${format === 'jpeg'
                                ? 'border-amber-500 bg-amber-50/50 dark:bg-amber-900/10 text-amber-700'
                                : 'border-slate-100 dark:border-slate-800 hover:border-amber-200 text-slate-600 dark:text-slate-400 hover:bg-amber-50/30'}`}
                            >
                              <div className="text-left">
                                <div className="font-black text-lg">JPG Image</div>
                                <div className="text-xs font-bold opacity-60">Compressed Photo Format</div>
                              </div>
                              <ImageIcon size={32} className={`transition-transform group-hover:scale-110 ${format === 'jpeg' ? 'text-amber-500' : 'text-slate-300'}`} />
                            </button>
                            <button
                              onClick={() => setFormat('png')}
                              className={`p-6 rounded-2xl border-2 transition-all flex items-center justify-between group ${format === 'png'
                                ? 'border-sky-500 bg-sky-50/50 dark:bg-sky-900/10 text-sky-700'
                                : 'border-slate-100 dark:border-slate-800 hover:border-sky-200 text-slate-600 dark:text-slate-400 hover:bg-sky-50/30'}`}
                            >
                              <div className="text-left">
                                <div className="font-black text-lg">PNG Image</div>
                                <div className="text-xs font-bold opacity-60">Lossless Transparent Format</div>
                              </div>
                              <ImageIcon size={32} className={`transition-transform group-hover:scale-110 ${format === 'png' ? 'text-sky-500' : 'text-slate-300'}`} />
                            </button>
                          </>
                        ) : activeTab === 'pdfa-archive' ? (
                          <>
                            <button
                              onClick={() => setFormat('pdfa')}
                              className={`p-6 rounded-2xl border-2 transition-all flex items-center justify-between group ${format === 'pdfa'
                                ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-900/10 text-indigo-700'
                                : 'border-slate-100 dark:border-slate-800 hover:border-indigo-200 text-slate-600 dark:text-slate-400 hover:bg-indigo-50/30'}`}
                            >
                              <div className="text-left">
                                <div className="font-black text-lg">Convert to PDF/A</div>
                                <div className="text-xs font-bold opacity-60">Standard for Archiving</div>
                              </div>
                              <ShieldCheck size={32} className={`transition-transform group-hover:scale-110 ${format === 'pdfa' ? 'text-indigo-500' : 'text-slate-300'}`} />
                            </button>
                            <button
                              onClick={() => setFormat('standard')}
                              className={`p-6 rounded-2xl border-2 transition-all flex items-center justify-between group ${format === 'standard'
                                ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-900/10 text-indigo-700'
                                : 'border-slate-100 dark:border-slate-800 hover:border-indigo-200 text-slate-600 dark:text-slate-400 hover:bg-indigo-50/30'}`}
                            >
                              <div className="text-left">
                                <div className="font-black text-lg">Standard PDF</div>
                                <div className="text-xs font-bold opacity-60">Regular Portable Document</div>
                              </div>
                              <Zap size={32} className={`transition-transform group-hover:scale-110 ${format === 'standard' ? 'text-indigo-500' : 'text-slate-300'}`} />
                            </button>
                          </>
                        ) : activeTab === 'text-extract' ? (
                          <div className="p-6 rounded-2xl border-2 border-emerald-500 bg-emerald-50/50 dark:bg-emerald-900/10 text-emerald-700 flex items-center justify-between col-span-2">
                            <div className="text-left">
                              <div className="font-black text-lg">Plain Text (.txt)</div>
                              <div className="text-xs font-bold opacity-60">Raw text extraction from all pages</div>
                            </div>
                            <AlignLeft size={32} className="text-emerald-500" />
                          </div>
                        ) : activeTab === 'mirror-pdf' ? (
                          <div className="p-6 rounded-2xl border-2 border-indigo-500 bg-indigo-50/50 dark:bg-indigo-900/10 text-indigo-700 flex items-center justify-between col-span-2">
                            <div className="text-left">
                              <div className="font-black text-lg">Mirrored PDF Document</div>
                              <div className="text-xs font-bold opacity-60">Horizontally flipped output</div>
                            </div>
                            <FlipHorizontal size={32} className="text-indigo-500" />
                          </div>
                        ) : (
                          <>
                            <button
                              onClick={() => setFormat('doc')}
                              className={`p-6 rounded-2xl border-2 transition-all flex items-center justify-between group ${format === 'doc'
                                ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-900/10 text-blue-700'
                                : 'border-slate-100 dark:border-slate-800 hover:border-blue-200 text-slate-600 dark:text-slate-400 hover:bg-blue-50/30'}`}
                            >
                              <div className="text-left">
                                <div className="font-black text-lg">Word Document</div>
                                <div className="text-xs font-bold opacity-60">Editable Doc (.doc)</div>
                              </div>
                              <FileText size={32} className={`transition-transform group-hover:scale-110 ${format === 'doc' ? 'text-blue-500' : 'text-slate-300'}`} />
                            </button>
                            <button
                              onClick={() => setFormat('html')}
                              className={`p-6 rounded-2xl border-2 transition-all flex items-center justify-between group ${format === 'html'
                                ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-900/10 text-emerald-700'
                                : 'border-slate-100 dark:border-slate-800 hover:border-emerald-200 text-slate-600 dark:text-slate-400 hover:bg-emerald-50/30'}`}
                            >
                              <div className="text-left">
                                <div className="font-black text-lg">Web Page</div>
                                <div className="text-xs font-bold opacity-60">Structured HTML (.html)</div>
                              </div>
                              <Globe size={32} className={`transition-transform group-hover:scale-110 ${format === 'html' ? 'text-emerald-500' : 'text-slate-300'}`} />
                            </button>
                          </>
                        )}
                      </div>

                      {(activeTab === 'img-to-pdf' || activeTab === 'pdf-to-img') && (
                        <div className="mt-6 p-6 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 bg-white dark:bg-slate-800 rounded-xl flex items-center justify-center text-indigo-600 shadow-sm border border-slate-100 dark:border-slate-700">
                                <ArrowRightLeft size={20} className={mirror ? 'rotate-180 transition-transform' : ''} />
                              </div>
                              <div>
                                <div className="font-black text-sm text-slate-800 dark:text-white">Mirror Image</div>
                                <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none">Flip horizontal horizontally</div>
                              </div>
                            </div>
                            <button
                              onClick={() => setMirror(!mirror)}
                              className={`w-14 h-7 rounded-full p-1 transition-all duration-300 ${mirror ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'}`}
                            >
                              <div className={`w-5 h-5 bg-white rounded-full shadow-md transition-transform duration-300 ${mirror ? 'translate-x-7' : 'translate-x-0'}`} />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="pt-4">
                    {status === MergeStatus.SUCCESS ? (
                      <div className="flex flex-col sm:flex-row gap-4 animate-in fade-in slide-in-from-bottom-2">
                        <a
                          href={downloadUrl!}
                          download={downloadName}
                          className="flex-1 flex items-center justify-center gap-3 bg-emerald-600 hover:bg-emerald-700 text-white px-8 py-5 rounded-3xl font-black shadow-xl shadow-emerald-600/20 transition-all hover:scale-[1.02] active:scale-95 text-lg"
                        >
                          <Download size={22} />
                          Download {downloadName.split('.').pop()?.toUpperCase()}
                        </a>
                        <button onClick={reset} className="px-8 py-5 rounded-3xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-black transition-all hover:bg-slate-200">
                          <RefreshCw size={22} className="mr-2 inline" />
                          Start Over
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={handleConvert}
                        disabled={status === MergeStatus.PROCESSING || files.length === 0}
                        className={`w-full flex items-center justify-center gap-3 px-8 py-6 rounded-3xl font-black text-xl shadow-2xl transition-all hover:scale-[1.01] active:scale-95 group disabled:opacity-50 disabled:cursor-not-allowed ${activeTab === 'img-to-pdf' ? 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-600/20 text-white' :
                          activeTab === 'pdf-to-img' ? 'bg-amber-600 hover:bg-amber-700 shadow-amber-600/20 text-white' :
                            activeTab === 'pdfa-archive' ? 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-600/20 text-white' :
                              activeTab === 'text-extract' ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20 text-white' :
                                'bg-blue-600 hover:bg-blue-700 shadow-blue-600/20 text-white'
                          }`}
                      >
                        {status === MergeStatus.PROCESSING ? (
                          <>
                            <Loader2 size={24} className="animate-spin" />
                            Processing...
                          </>
                        ) : (
                          <>
                            {activeTab === 'img-to-pdf' ? 'Generate PDF' :
                              activeTab === 'pdf-to-img' ? 'Export Images' :
                                activeTab === 'pdfa-archive' ? (format === 'pdfa' ? 'Convert to PDF/A' : 'Standardize PDF') :
                                  activeTab === 'text-extract' ? 'Extract Text' :
                                    activeTab === 'mirror-pdf' ? 'Mirror PDF' :
                                      `Convert to ${format.toUpperCase()}`}
                            <ArrowRightLeft size={22} className="group-hover:translate-x-1 transition-transform" />
                          </>
                        )}
                      </button>
                    )}

                    {error && (
                      <div className="mt-6 p-4 bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 rounded-2xl flex items-center gap-3 border border-rose-100 font-bold text-sm italic">
                        <AlertCircle size={20} />
                        {error}
                      </div>
                    )}
                  </div>
                </div>

                <div className="bg-slate-50 dark:bg-slate-900/50 p-6 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] font-black uppercase tracking-widest text-slate-400">
                  <div className="flex items-center gap-4">
                    <span className="flex items-center gap-1.5"><Lock size={14} className="text-indigo-500" /> Private Session</span>
                    <span className="hidden sm:inline w-1 h-1 bg-slate-200 dark:bg-slate-700 rounded-full"></span>
                    <span className="flex items-center gap-1.5"><ImageIcon size={14} className="text-emerald-500" /> High Res</span>
                  </div>
                  <span>v1.3.0</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};