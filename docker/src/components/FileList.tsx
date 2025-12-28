import React from 'react';
import { UploadedFile } from '../types';
import { FileText, Trash2, ArrowUp, ArrowDown } from 'lucide-react';

interface FileListProps {
  files: UploadedFile[];
  onRemove: (id: string) => void;
  onMoveUp: (index: number) => void;
  onMoveDown: (index: number) => void;
  title?: string;
  subtitle?: string;
}

export const FileList: React.FC<FileListProps> = ({ files, onRemove, onMoveUp, onMoveDown, title, subtitle }) => {
  if (files.length === 0) return null;

  return (
    <div className="w-full space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between px-2 pb-2 gap-2 border-b border-slate-200 dark:border-slate-700">
        <h3 className="text-sm font-black text-slate-500 uppercase tracking-widest flex items-center gap-2">
          {title || "Document Queue"}
          <span className="bg-slate-100 dark:bg-slate-800 text-slate-500 px-2 py-0.5 rounded-full text-[10px]">
            {files.length}
          </span>
        </h3>
        <span className="text-[10px] text-slate-400 font-bold uppercase tracking-tight">
          {subtitle || "Processing order"}
        </span>
      </div>

      <div className="flex flex-col gap-3">
        {files.map((file, index) => (
          <div
            key={file.id}
            className="group relative flex items-center justify-between p-4 bg-white dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-700 shadow-sm transition-all duration-200 hover:shadow-lg hover:border-indigo-400 dark:hover:border-indigo-500"
          >
            <div className="flex items-center gap-4 flex-1 min-w-0">
              {/* Sequence Number */}
              <div className="flex-shrink-0 w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 text-base font-black border-2 border-slate-200 dark:border-slate-600">
                {index + 1}
              </div>

              <div className="flex-shrink-0 w-12 h-12 bg-indigo-50 dark:bg-indigo-900/30 rounded-xl flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                <FileText size={24} />
              </div>

              <div className="flex flex-col min-w-0 flex-1 gap-1">
                <span className="text-base font-black text-slate-900 dark:text-slate-50 line-clamp-1 leading-tight transition-colors group-hover:text-indigo-600 dark:group-hover:text-indigo-400" title={file.name}>
                  {file.name}
                </span>
                <span className="text-sm font-bold text-slate-500 dark:text-slate-400">{file.size}</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 bg-slate-50 dark:bg-slate-900 rounded-lg p-1 border border-slate-200 dark:border-slate-700">
                <button
                  onClick={() => onMoveUp(index)}
                  disabled={index === 0}
                  className="p-1.5 rounded-md text-slate-500 dark:text-slate-400 hover:bg-white dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 hover:shadow-sm disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:shadow-none transition-all"
                  aria-label="Move up"
                  title="Move up"
                >
                  <ArrowUp size={14} />
                </button>
                <button
                  onClick={() => onMoveDown(index)}
                  disabled={index === files.length - 1}
                  className="p-1.5 rounded-md text-slate-500 dark:text-slate-400 hover:bg-white dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 hover:shadow-sm disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:shadow-none transition-all"
                  aria-label="Move down"
                  title="Move down"
                >
                  <ArrowDown size={14} />
                </button>
              </div>

              <button
                onClick={() => onRemove(file.id)}
                className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                aria-label="Remove file"
                title="Remove file"
              >
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
