import React from 'react';
import { ToolType } from '../types';
import { Files, Split, RefreshCw, FileText, Menu, X, Minimize2, Hash, Stamp, Lock, Info, Eye, HelpCircle } from 'lucide-react';

interface SidebarProps {
  activeTool: ToolType;
  onSelectTool: (tool: ToolType) => void;
  isOpen: boolean;
  onClose: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ activeTool, onSelectTool, isOpen, onClose }) => {
  const menuItems = [
    { id: ToolType.VIEW, label: 'PDF Viewer', icon: Eye, desc: 'Read, zoom & print' },
    { id: ToolType.MERGE, label: 'Merge PDF', icon: Files, desc: 'Combine files into one' },
    { id: ToolType.COMPRESS, label: 'Compress PDF', icon: Minimize2, desc: 'Reduce file size' },
    { id: ToolType.SPLIT, label: 'Split PDF', icon: Split, desc: 'Extract pages' },
    { id: ToolType.ROTATE, label: 'Rotate PDF', icon: RefreshCw, desc: 'Rotate pages' },
    { id: ToolType.WATERMARK, label: 'Watermark', icon: Stamp, desc: 'Add stamps/text' },
    { id: ToolType.NUMBER_PAGES, label: 'Page Numbers', icon: Hash, desc: 'Add page numbers' },
    { id: ToolType.ENCRYPT, label: 'Protect PDF', icon: Lock, desc: 'Encrypt & Permissions' },
    { id: ToolType.METADATA, label: 'Edit Metadata', icon: Info, desc: 'Title, Author, etc.' },
    { id: ToolType.CONVERT, label: 'PDF to Word/HTML', icon: FileText, desc: 'Convert format' },
    { id: ToolType.HELP, label: 'Help', icon: HelpCircle, desc: 'FAQs & Guide' },
    { id: ToolType.ABOUT, label: 'About', icon: Info, desc: 'About PDF Gator' },
  ];

  return (
    <>
      {/* Mobile Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-slate-900/50 z-40 lg:hidden backdrop-blur-sm"
          onClick={onClose}
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`
          fixed top-0 left-0 z-50 h-screen w-72 bg-white border-r border-slate-200 transition-transform duration-300 ease-in-out lg:translate-x-0 lg:static lg:h-auto lg:min-h-screen
          ${isOpen ? 'translate-x-0' : '-translate-x-full'}
        `}
      >
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="p-6 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white">
                <Files size={18} />
              </div>
              <span className="font-bold text-xl text-slate-800">PDF Gator</span>
            </div>
            <button onClick={onClose} className="lg:hidden text-slate-400 hover:text-slate-600">
              <X size={24} />
            </button>
          </div>


          {/* Navigation */}
          <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
            <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider px-3 mb-2">
              Tools
            </div>
            {menuItems.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  onSelectTool(item.id);
                  onClose();
                }}
                className={`
                  w-full flex items-center gap-3 px-3 py-3 rounded-xl transition-all duration-200 text-left group
                  ${activeTool === item.id
                    ? 'bg-indigo-50 text-indigo-700 shadow-sm'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }
                `}
              >
                <div className={`
                  p-2 rounded-lg transition-colors
                  ${activeTool === item.id ? 'bg-indigo-100 text-indigo-600' : 'bg-slate-100 text-slate-500 group-hover:bg-slate-200'}
                `}>
                  <item.icon size={20} />
                </div>
                <div>
                  <div className="font-medium text-sm">{item.label}</div>
                  <div className={`text-xs ${activeTool === item.id ? 'text-indigo-500' : 'text-slate-400'}`}>
                    {item.desc}
                  </div>
                </div>
              </button>
            ))}
          </nav>

          {/* Footer */}
          <div className="p-4 border-t border-slate-100 bg-slate-50/50">
            <p className="text-xs text-slate-400 text-center">
              v1.3.0 • Client-side Only
            </p>
          </div>
        </div>
      </aside>
    </>
  );
};