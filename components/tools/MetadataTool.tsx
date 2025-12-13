import React, { useState, useEffect } from 'react';
import { FileUploader } from '../FileUploader';
import { UploadedFile, MergeStatus } from '../../types';
import { getPdfMetadata, setPdfMetadata, PdfMetadata } from '../../services/pdfService';
import { Download, Loader2, AlertCircle, Trash2, Info, Save } from 'lucide-react';

export const MetadataTool = () => {
  const [file, setFile] = useState<UploadedFile | null>(null);
  const [status, setStatus] = useState<MergeStatus>(MergeStatus.IDLE);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadingMetadata, setLoadingMetadata] = useState(false);

  // Form State
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [subject, setSubject] = useState('');
  const [keywords, setKeywords] = useState('');
  const [creator, setCreator] = useState('');
  const [producer, setProducer] = useState('');
  
  const [originalMeta, setOriginalMeta] = useState<PdfMetadata | null>(null);

  const handleFileSelected = async (files: UploadedFile[]) => {
    if (files.length > 0) {
      const selectedFile = files[0];
      setFile(selectedFile);
      setStatus(MergeStatus.IDLE);
      setDownloadUrl(null);
      setError(null);
      setLoadingMetadata(true);

      try {
        const meta = await getPdfMetadata(selectedFile.file);
        setOriginalMeta(meta);
        setTitle(meta.title || '');
        setAuthor(meta.author || '');
        setSubject(meta.subject || '');
        setKeywords(meta.keywords ? meta.keywords.join(', ') : '');
        setCreator(meta.creator || '');
        setProducer(meta.producer || '');
      } catch (err) {
        console.error("Error reading metadata:", err);
        setError("Could not read PDF metadata. The file might be corrupted or encrypted.");
      } finally {
        setLoadingMetadata(false);
      }
    }
  };

  const handleSave = async () => {
    if (!file) return;
    setStatus(MergeStatus.PROCESSING);
    setError(null);

    try {
      // Parse keywords
      const keywordList = keywords.split(',').map(k => k.trim()).filter(k => k.length > 0);

      const metadata: PdfMetadata = {
        title,
        author,
        subject,
        keywords: keywordList,
        creator,
        producer
      };

      const pdfBytes = await setPdfMetadata(file.file, metadata);
      const blob = new Blob([pdfBytes], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      setDownloadUrl(url);
      setStatus(MergeStatus.SUCCESS);
    } catch (err) {
      console.error(err);
      setError("Failed to save metadata.");
      setStatus(MergeStatus.ERROR);
    }
  };

  const reset = () => {
    setFile(null);
    setStatus(MergeStatus.IDLE);
    setDownloadUrl(null);
    setError(null);
    setOriginalMeta(null);
    setTitle('');
    setAuthor('');
    setSubject('');
    setKeywords('');
    setCreator('');
    setProducer('');
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-2xl font-bold text-slate-800">Edit Metadata</h2>
        <p className="text-slate-500">View and modify PDF properties like Title, Author, and Keywords.</p>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-6">
        {!file ? (
           <FileUploader onFilesSelected={handleFileSelected} />
        ) : (
          <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-100">
              <div className="flex items-center gap-3">
                 <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center text-cyan-500 shadow-sm">
                   <Info size={20} />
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

            {loadingMetadata ? (
                <div className="py-12 flex flex-col items-center justify-center text-slate-500 gap-3">
                    <Loader2 size={32} className="animate-spin text-cyan-500" />
                    <p>Reading metadata...</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-4">
                        <div className="space-y-1">
                            <label className="text-sm font-medium text-slate-700">Title</label>
                            <input 
                                type="text"
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                className="w-full p-2.5 rounded-lg border border-slate-200 focus:ring-2 focus:ring-cyan-500 outline-none"
                                placeholder="PDF Title"
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-sm font-medium text-slate-700">Author</label>
                            <input 
                                type="text"
                                value={author}
                                onChange={(e) => setAuthor(e.target.value)}
                                className="w-full p-2.5 rounded-lg border border-slate-200 focus:ring-2 focus:ring-cyan-500 outline-none"
                                placeholder="Author Name"
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-sm font-medium text-slate-700">Subject</label>
                            <textarea 
                                value={subject}
                                onChange={(e) => setSubject(e.target.value)}
                                className="w-full p-2.5 rounded-lg border border-slate-200 focus:ring-2 focus:ring-cyan-500 outline-none h-24 resize-none"
                                placeholder="Description or Subject"
                            />
                        </div>
                    </div>

                    <div className="space-y-4">
                        <div className="space-y-1">
                            <label className="text-sm font-medium text-slate-700">Keywords</label>
                            <input 
                                type="text"
                                value={keywords}
                                onChange={(e) => setKeywords(e.target.value)}
                                className="w-full p-2.5 rounded-lg border border-slate-200 focus:ring-2 focus:ring-cyan-500 outline-none"
                                placeholder="Comma, separated, keywords"
                            />
                            <p className="text-xs text-slate-400">Separate keywords with commas.</p>
                        </div>
                        <div className="space-y-1">
                            <label className="text-sm font-medium text-slate-700">Creator Application</label>
                            <input 
                                type="text"
                                value={creator}
                                onChange={(e) => setCreator(e.target.value)}
                                className="w-full p-2.5 rounded-lg border border-slate-200 focus:ring-2 focus:ring-cyan-500 outline-none"
                                placeholder="Software used to create"
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-sm font-medium text-slate-700">PDF Producer</label>
                            <input 
                                type="text"
                                value={producer}
                                onChange={(e) => setProducer(e.target.value)}
                                className="w-full p-2.5 rounded-lg border border-slate-200 focus:ring-2 focus:ring-cyan-500 outline-none"
                                placeholder="PDF Conversion Tool"
                            />
                        </div>
                         {originalMeta && (originalMeta.creationDate || originalMeta.modificationDate) && (
                            <div className="pt-2 text-xs text-slate-400 space-y-1">
                                {originalMeta.creationDate && <p>Created: {originalMeta.creationDate.toLocaleDateString()}</p>}
                                {originalMeta.modificationDate && <p>Modified: {originalMeta.modificationDate.toLocaleDateString()}</p>}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Actions */}
            {status === MergeStatus.SUCCESS ? (
                <div className="animate-fade-in pt-4">
                    <a
                        href={downloadUrl!}
                        download={`metadata_${file.name}`}
                        className="w-full flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white px-6 py-4 rounded-xl font-semibold shadow-lg shadow-green-600/20 transition-all"
                    >
                        <Download size={20} />
                        Download Updated PDF
                    </a>
                </div>
            ) : (
                <button
                  onClick={handleSave}
                  disabled={status === MergeStatus.PROCESSING || loadingMetadata}
                  className="w-full flex items-center justify-center gap-2 bg-cyan-600 hover:bg-cyan-700 disabled:bg-cyan-300 disabled:cursor-not-allowed text-white px-8 py-4 rounded-xl font-semibold shadow-lg shadow-cyan-600/20 transition-all mt-4"
                >
                  {status === MergeStatus.PROCESSING ? (
                    <>
                      <Loader2 size={20} className="animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                        <Save size={20} />
                        Update Metadata
                    </>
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