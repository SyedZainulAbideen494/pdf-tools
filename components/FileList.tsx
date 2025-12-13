import React from 'react';
import { UploadedFile } from '../types';
import { FileText, Trash2, ArrowUp, ArrowDown } from 'lucide-react';

interface FileListProps {
  files: UploadedFile[];
  onRemove: (id: string) => void;
  onMoveUp: (index: number) => void;
  onMoveDown: (index: number) => void;
}

export const FileList: React.FC<FileListProps> = ({ files, onRemove, onMoveUp, onMoveDown }) => {
  if (files.length === 0) return null;

  return (
    <div className="w-full space-y-3">
      <div className="flex items-center justify-between px-2 pb-2 border-b border-slate-200">
        <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider">
          Merge Sequence ({files.length})
        </h3>
        <span className="text-xs text-slate-400">Files will be merged in this exact order</span>
      </div>
      
      <div className="flex flex-col gap-3">
        {files.map((file, index) => (
          <div
            key={file.id}
            className="group relative flex items-center justify-between p-3 sm:p-4 bg-white rounded-xl border border-slate-200 shadow-sm transition-all duration-200 hover:shadow-md hover:border-slate-300"
          >
            <div className="flex items-center gap-4 flex-1 min-w-0">
              {/* Sequence Number */}
              <div className="flex-shrink-0 w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 text-sm font-bold border border-slate-200">
                {index + 1}
              </div>
              
              <div className="flex-shrink-0 w-10 h-10 bg-indigo-50 rounded-lg flex items-center justify-center text-indigo-500 hidden sm:flex">
                <FileText size={20} />
              </div>
              
              <div className="flex flex-col min-w-0">
                <span className="text-sm font-medium text-slate-900 truncate" title={file.name}>
                  {file.name}
                </span>
                <span className="text-xs text-slate-500">{file.size}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 ml-4">
              <div className="flex items-center gap-1 bg-slate-50 rounded-lg p-1 border border-slate-100">
                <button
                  onClick={() => onMoveUp(index)}
                  disabled={index === 0}
                  className="p-1.5 rounded-md text-slate-500 hover:bg-white hover:text-slate-900 hover:shadow-sm disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:shadow-none transition-all"
                  aria-label="Move up"
                >
                  <ArrowUp size={16} />
                </button>
                <button
                  onClick={() => onMoveDown(index)}
                  disabled={index === files.length - 1}
                  className="p-1.5 rounded-md text-slate-500 hover:bg-white hover:text-slate-900 hover:shadow-sm disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:shadow-none transition-all"
                  aria-label="Move down"
                >
                  <ArrowDown size={16} />
                </button>
              </div>

              <button
                onClick={() => onRemove(file.id)}
                className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors ml-2"
                aria-label="Remove file"
              >
                <Trash2 size={18} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};