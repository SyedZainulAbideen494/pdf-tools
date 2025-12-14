import React, { useCallback, useState } from 'react';
import { UploadCloud, FileUp } from 'lucide-react';
import { formatFileSize } from '../services/pdfService';
import { UploadedFile } from '../types';

interface FileUploaderProps {
  onFilesSelected: (files: UploadedFile[]) => void;
  title?: string; // Custom title text
  subtitle?: string; // Custom subtitle text
  allowMultiple?: boolean; // Whether to allow multiple file selection
}

export const FileUploader: React.FC<FileUploaderProps> = ({
  onFilesSelected,
  title = 'Click or drop PDFs here',
  subtitle = 'Select multiple files to merge into one',
  allowMultiple = true
}) => {
  const [isDragging, setIsDragging] = useState(false);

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
      .filter((file) => file.type === 'application/pdf')
      .map((file) => ({
        id: Math.random().toString(36).substring(7),
        file,
        name: file.name,
        size: formatFileSize(file.size),
      }));

    if (newFiles.length > 0) {
      onFilesSelected(newFiles);
    } else {
      alert("Please upload valid PDF files.");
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
    // Reset input so same files can be selected again if needed
    e.target.value = '';
  };

  return (
    <div
      className={`relative w-full h-48 sm:h-64 border-2 border-dashed rounded-2xl flex flex-col items-center justify-center text-center transition-all duration-300 ease-in-out cursor-pointer overflow-hidden ${isDragging
        ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 dark:border-blue-400'
        : 'border-slate-300 dark:border-slate-600 hover:border-slate-400 dark:hover:border-slate-500 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/50'
        }`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={() => document.getElementById('file-input')?.click()}
    >
      <input
        type="file"
        id="file-input"
        className="hidden"
        multiple={allowMultiple}
        accept="application/pdf"
        onChange={handleFileInput}
      />

      <div className="z-10 flex flex-col items-center p-6 space-y-4">
        <div className={`p-4 rounded-full transition-colors duration-300 ${isDragging ? 'bg-blue-100 dark:bg-blue-800/50 text-blue-600 dark:text-blue-400' : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400'}`}>
          {isDragging ? <FileUp size={32} /> : <UploadCloud size={32} />}
        </div>
        <div className="space-y-1">
          <p className="text-lg font-semibold text-slate-700 dark:text-slate-200">
            {isDragging ? 'Drop PDFs here' : title}
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {subtitle}
          </p>
        </div>
      </div>

      {/* Background decoration */}
      <div className="absolute inset-0 pointer-events-none opacity-[0.03] dark:opacity-[0.05] bg-[radial-gradient(#475569_1px,transparent_1px)] dark:bg-[radial-gradient(#94a3b8_1px,transparent_1px)] [background-size:16px_16px]"></div>
    </div>
  );
};