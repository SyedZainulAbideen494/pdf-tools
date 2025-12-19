import React from 'react';
import { ToolType } from '../types';
import { Files, Split, RefreshCw, FileText, Menu, X, Minimize2, Hash, Stamp, Lock, Info, Eye, HelpCircle, Sun, Moon, Layout, PenTool, ShieldCheck } from 'lucide-react';
import { useTheme } from '../hooks/useTheme';
import adventHealthLogo from './AdventHealth.png';

interface SidebarProps {
  activeTool: ToolType;
  onSelectTool: (tool: ToolType) => void;
  isOpen: boolean;
  onClose: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ activeTool, onSelectTool, isOpen, onClose }) => {
  const { theme, toggleTheme } = useTheme();

  const menuItems = [
    { id: ToolType.VIEW, label: 'PDF Viewer', icon: Eye, desc: 'Read, zoom & print' },
    { id: ToolType.SIGN, label: 'Sign & Verify', icon: ShieldCheck, desc: 'Digital & e-Signatures' },
    { id: ToolType.ANNOTATE, label: 'Annotate', icon: PenTool, desc: 'Draw, shapes & notes' },
    { id: ToolType.MERGE, label: 'Merge PDF', icon: Files, desc: 'Combine files into one' },
    { id: ToolType.COMPRESS, label: 'Compress PDF', icon: Minimize2, desc: 'Reduce file size' },
    { id: ToolType.SPLIT, label: 'Split PDF', icon: Split, desc: 'Extract pages' },
    { id: ToolType.REORGANIZE, label: 'Reorganize PDF', icon: Layout, desc: 'Rearrange pages' },
    { id: ToolType.ROTATE, label: 'Rotate PDF', icon: RefreshCw, desc: 'Rotate pages' },
    { id: ToolType.WATERMARK, label: 'Watermark', icon: Stamp, desc: 'Add stamps/text' },
    { id: ToolType.NUMBER_PAGES, label: 'Page Numbers', icon: Hash, desc: 'Add page numbers' },
    { id: ToolType.ENCRYPT, label: 'Protect & Unlock', icon: Lock, desc: 'Secure or Unprotect PDF' },
    { id: ToolType.METADATA, label: 'Metadata & Info', icon: Info, desc: 'View & Edit Properties' },
    { id: ToolType.CONVERT, label: 'Convert', icon: FileText, desc: 'PDF, Word, Images' },
    { id: ToolType.HELP, label: 'Help', icon: HelpCircle, desc: 'FAQs & Guide' },
    { id: ToolType.ABOUT, label: 'About', icon: Info, desc: 'About PDF Gator' },
  ];

  return (
    <>
      {/* Mobile Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-slate-900/50 dark:bg-slate-950/70 z-40 lg:hidden backdrop-blur-sm transition-colors"
          onClick={onClose}
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`
          fixed top-0 left-0 z-50 h-screen w-72 bg-white dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 transition-all duration-300 ease-in-out lg:translate-x-0 lg:static lg:h-auto lg:min-h-screen
          ${isOpen ? 'translate-x-0' : '-translate-x-full'}
        `}
      >
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="p-6 border-b border-slate-100 dark:border-slate-700 transition-colors">
            <div className="flex justify-center mb-4">
              <img src={adventHealthLogo} alt="AdventHealth" className="h-10 w-auto" />
            </div>
            <hr className="mb-6 border-slate-100 dark:border-slate-700" />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-indigo-600 dark:bg-indigo-50 rounded-lg flex items-center justify-center text-white transition-colors">
                  <Files size={18} className="dark:text-indigo-600" />
                </div>
                <span className="font-bold text-xl text-slate-800 dark:text-slate-100">PDF Gator</span>
              </div>
              <div className="flex items-center gap-2">
                {/* Theme Toggle Button */}
                <button
                  onClick={toggleTheme}
                  className="p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-all duration-200"
                  aria-label="Toggle theme"
                  title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
                >
                  {theme === 'light' ? <Moon size={20} /> : <Sun size={20} />}
                </button>
                <button onClick={onClose} className="lg:hidden text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 transition-colors">
                  <X size={24} />
                </button>
              </div>
            </div>
          </div>


          {/* Navigation */}
          <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
            <div className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider px-3 mb-2">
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
                    ? 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/50 hover:text-slate-900 dark:hover:text-slate-100'
                  }
                `}
              >
                <div className={`
                  p-2 rounded-lg transition-colors
                  ${activeTool === item.id
                    ? 'bg-indigo-100 dark:bg-indigo-800/50 text-indigo-600 dark:text-indigo-400'
                    : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 group-hover:bg-slate-200 dark:group-hover:bg-slate-600'
                  }
                `}>
                  <item.icon size={20} />
                </div>
                <div>
                  <div className="font-medium text-sm">{item.label}</div>
                  <div className={`text-xs ${activeTool === item.id ? 'text-indigo-500 dark:text-indigo-400' : 'text-slate-400 dark:text-slate-500'}`}>
                    {item.desc}
                  </div>
                </div>
              </button>
            ))}
          </nav>

          {/* Footer */}
          <div className="p-4 border-t border-slate-100 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/50 transition-colors">
            <p className="text-xs text-slate-400 dark:text-slate-500 text-center">
              v1.3.0 • Client-side Only
            </p>
          </div>
        </div>
      </aside>
    </>
  );
};