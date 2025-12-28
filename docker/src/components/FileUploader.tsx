import React, { useCallback, useState } from 'react';
import { UploadCloud, FileUp } from 'lucide-react';
import { formatFileSize } from '../services/pdfService';
import { UploadedFile } from '../types';

interface FileUploaderProps {
  onFilesSelected: (files: UploadedFile[]) => void;
  title?: string;
  subtitle?: string;
  allowMultiple?: boolean;
  accept?: string;
  mini?: boolean;
}

export const FileUploader: React.FC<FileUploaderProps> = ({
  onFilesSelected,
  title = 'Click or drop files here',
  subtitle = 'Select files to process',
  allowMultiple = true,
  accept = 'application/pdf',
  mini = false
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const inputId = React.useMemo(() => `file-input-${Math.random().toString(36).substring(7)}`, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const processFiles = (fileList: FileList | null) => {
    if (!fileList) return;

    const newFiles: UploadedFile[] = Array.from(fileList)
      .map((file) => ({
        id: Math.random().toString(36).substring(7),
        file,
        name: file.name,
        size: formatFileSize(file.size),
      }));

    if (newFiles.length > 0) {
      onFilesSelected(newFiles);
    }
  };

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      processFiles(e.dataTransfer.files);
    },
    [onFilesSelected]
  );

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    processFiles(e.target.files);
    e.target.value = '';
  };

  if (mini) {
    return (
      <div
        onClick={() => document.getElementById(inputId)?.click()}
        className="h-full min-h-[100px] border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-2xl flex flex-col items-center justify-center gap-2 hover:border-indigo-400 dark:hover:border-indigo-600 hover:bg-indigo-50/30 transition-all cursor-pointer group"
      >
        <input
          type="file"
          id={inputId}
          className="hidden"
          multiple={allowMultiple}
          accept={accept}
          onChange={handleFileInput}
        />
        <div className="w-8 h-8 bg-slate-100 dark:bg-slate-800 text-slate-400 group-hover:bg-indigo-100 dark:group-hover:bg-indigo-900/40 group-hover:text-indigo-600 rounded-lg flex items-center justify-center transition-colors">
          <FileUp size={18} />
        </div>
        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest group-hover:text-indigo-500 transition-colors">Add More</span>
      </div>
    );
  }

  return (
    <div
      className={`relative w-full h-48 sm:h-64 border-2 border-dashed rounded-2xl flex flex-col items-center justify-center text-center transition-all duration-300 ease-in-out cursor-pointer overflow-hidden ${isDragging
        ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20 dark:border-indigo-400 shadow-lg shadow-indigo-100 dark:shadow-none'
        : 'border-slate-300 dark:border-slate-600 hover:border-indigo-400 dark:hover:border-indigo-500 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/50'
        }`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={() => document.getElementById(inputId)?.click()}
    >
      <input
        type="file"
        id={inputId}
        className="hidden"
        multiple={allowMultiple}
        accept={accept}
        onChange={handleFileInput}
      />

      <div className="z-10 flex flex-col items-center p-6 space-y-4">
        <div className={`p-4 rounded-full transition-colors duration-300 ${isDragging ? 'bg-indigo-100 dark:bg-indigo-800/50 text-indigo-600 dark:text-indigo-400' : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400'}`}>
          {isDragging ? <FileUp size={32} /> : <UploadCloud size={32} />}
        </div>
        <div className="space-y-1">
          <p className="text-lg font-semibold text-slate-700 dark:text-slate-200">
            {isDragging ? 'Drop files here' : title}
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {subtitle}
          </p>
        </div>
      </div>

      <div className="absolute inset-0 pointer-events-none opacity-[0.03] dark:opacity-[0.05] bg-[radial-gradient(#475569_1px,transparent_1px)] dark:bg-[radial-gradient(#94a3b8_1px,transparent_1px)] [background-size:16px_16px]"></div>
    </div>
  );
};
