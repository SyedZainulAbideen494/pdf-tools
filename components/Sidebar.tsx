import React, { useState, useMemo } from 'react';
import { ToolType } from '../types';
import { Files, Split, RefreshCw, FileText, Menu, X, Minimize2, Hash, Stamp, Lock, Info, Eye, HelpCircle, Sun, Moon, Layout, PenTool, ShieldCheck, MonitorDown, Shield, Search } from 'lucide-react';
import { useTheme } from '../hooks/useTheme';
import { usePWA } from '../hooks/usePWA';
import { GoogleAd } from './GoogleAd';
import adventHealthLogo from './AdventHealth.png';

interface SidebarProps {
  activeTool: ToolType;
  onSelectTool: (tool: ToolType) => void;
  isOpen: boolean;
  onClose: () => void;
  onToggle?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ activeTool, onSelectTool, isOpen, onClose, onToggle }) => {
  const { theme, toggleTheme } = useTheme();
  const { isInstallable, installApp } = usePWA();
  const [searchQuery, setSearchQuery] = useState('');

  const menuCategories = useMemo(() => [
    {
      title: 'View & Edit',
      headerColor: 'bg-blue-500',
      items: [
        { id: ToolType.VIEW, label: 'PDF Viewer & Signer', icon: Eye, desc: 'View, zoom & print', color: 'text-blue-500 bg-blue-50 dark:bg-blue-900/20' },
        { id: ToolType.ANNOTATE, label: 'Annotate', icon: PenTool, desc: 'Draw, Text & Shapes', color: 'text-purple-500 bg-purple-50 dark:bg-purple-900/20' },
      ]
    },
    {
      title: 'Organize',
      headerColor: 'bg-orange-500',
      items: [
        { id: ToolType.MERGE, label: 'Merge PDF', icon: Files, desc: 'Combine multiple files', color: 'text-orange-500 bg-orange-50 dark:bg-orange-900/20' },
        { id: ToolType.SPLIT, label: 'Split PDF', icon: Split, desc: 'Extract specific pages', color: 'text-pink-500 bg-pink-50 dark:bg-pink-900/20' },
        { id: ToolType.REORGANIZE, label: 'Reorganize PDF', icon: Layout, desc: 'Rearrange page order', color: 'text-cyan-500 bg-cyan-50 dark:bg-cyan-900/20' },
        { id: ToolType.ROTATE, label: 'Rotate PDF', icon: RefreshCw, desc: 'Fix page orientation', color: 'text-indigo-500 bg-indigo-50 dark:bg-indigo-900/20' },
      ]
    },
    {
      title: 'Enhance',
      headerColor: 'bg-emerald-500',
      items: [
        { id: ToolType.COMPRESS, label: 'Compress PDF', icon: Minimize2, desc: 'Reduce file size', color: 'text-emerald-500 bg-emerald-50 dark:bg-emerald-900/20' },
        { id: ToolType.WATERMARK, label: 'Watermark', icon: Stamp, desc: 'Add stamps or text', color: 'text-amber-500 bg-amber-50 dark:bg-amber-900/20' },
        { id: ToolType.NUMBER_PAGES, label: 'Page Numbers', icon: Hash, desc: 'Add numbering', color: 'text-teal-500 bg-teal-50 dark:bg-teal-900/20' },
        { id: ToolType.METADATA, label: 'Metadata & Info', icon: Info, desc: 'Edit file properties', color: 'text-lime-600 bg-lime-50 dark:bg-lime-900/20' },
      ]
    },
    {
      title: 'Security & Conversion',
      headerColor: 'bg-rose-500',
      items: [
        { id: ToolType.SIGN, label: 'Cert Sign and Verify', icon: ShieldCheck, desc: 'Digital & e-Signatures', color: 'text-green-600 bg-green-50 dark:bg-green-900/20' },
        { id: ToolType.CONVERT, label: 'Convert', icon: FileText, desc: 'To/From PDF formats', color: 'text-violet-500 bg-violet-50 dark:bg-violet-900/20' },
        { id: ToolType.ENCRYPT, label: 'Protect & Unlock', icon: Lock, desc: 'Secure or unprotect', color: 'text-rose-500 bg-rose-50 dark:bg-rose-900/20' },
        { id: ToolType.HASH, label: 'Generate Hash', icon: Shield, desc: 'Verify file integrity', color: 'text-slate-500 bg-slate-50 dark:bg-slate-900/20' },
      ]
    },
    {
      title: 'Information',
      headerColor: 'bg-slate-500',
      items: [
        { id: ToolType.HELP, label: 'Help', icon: HelpCircle, desc: 'FAQs & User Guide', color: 'text-sky-500 bg-sky-50 dark:bg-sky-900/20' },
        { id: ToolType.ABOUT, label: 'About', icon: Info, desc: 'About PDF Gator', color: 'text-gray-500 bg-gray-50 dark:bg-gray-900/20' },
        { id: ToolType.GUIDES, label: 'Privacy Guides', icon: ShieldCheck, desc: 'Secure usage tips', color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-900/20' },
      ]
    }
  ], []);

  const allItems = useMemo(() => menuCategories.flatMap(cat => cat.items), [menuCategories]);

  const filteredCategories = useMemo(() => {
    if (!searchQuery.trim()) return menuCategories;

    return menuCategories.map(cat => ({
      ...cat,
      items: cat.items.filter(item =>
        item.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.desc.toLowerCase().includes(searchQuery.toLowerCase())
      )
    })).filter(cat => cat.items.length > 0);
  }, [searchQuery, menuCategories]);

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
          fixed top-0 left-0 z-50 h-screen bg-white dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 transition-all duration-300 ease-in-out lg:static lg:h-auto lg:min-h-screen
          ${isOpen ? 'translate-x-0 w-72' : '-translate-x-full lg:translate-x-0 lg:w-0 overflow-hidden border-none'}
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
                <button onClick={onToggle || onClose} className="text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 transition-colors">
                  <div className="lg:hidden">
                    <X size={24} />
                  </div>
                  <div className="hidden lg:block">
                    <Menu size={24} />
                  </div>
                </button>
              </div>
            </div>
          </div>


          {/* Navigation */}
          <nav className="flex-1 p-4 space-y-6 overflow-y-auto custom-scrollbar">
            {/* Search Box */}
            <div className="px-2 mb-4">
              <div className="relative group">
                <Search className={`absolute left-3 top-1/2 -translate-y-1/2 transition-colors ${searchQuery ? 'text-indigo-500' : 'text-slate-400'}`} size={16} />
                <input
                  type="text"
                  placeholder="Search tools..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 bg-slate-100 dark:bg-slate-700/50 border-2 border-transparent focus:border-indigo-500/50 rounded-xl text-sm focus:ring-4 focus:ring-indigo-500/10 transition-all outline-none text-slate-700 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            </div>

            {filteredCategories.length > 0 ? (
              filteredCategories.map((category) => (
                <div key={category.title} className="space-y-2">
                  <div className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest px-3 mb-3 flex items-center gap-2">
                    <span className={`w-1 h-1 rounded-full ${category.headerColor || 'bg-indigo-500'}`} />
                    {category.title}
                  </div>
                  <div className="space-y-1">
                    {category.items.map((item) => {
                      const globalIndex = allItems.findIndex(i => i.id === item.id) + 1;
                      return (
                        <button
                          key={item.id}
                          onClick={() => {
                            onSelectTool(item.id);
                          }}
                          className={`
                            w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 text-left group
                            ${activeTool === item.id
                              ? 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 shadow-sm border border-indigo-100 dark:border-indigo-800/50'
                              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/30 hover:text-slate-900 dark:hover:text-slate-100 border border-transparent'
                            }
                          `}
                        >
                          <div className={`
                            relative flex-shrink-0 w-10 h-10 rounded-lg flex items-center justify-center transition-all duration-200
                            ${activeTool === item.id
                              ? 'bg-white dark:bg-indigo-800/80 text-indigo-600 dark:text-indigo-400 shadow-sm'
                              : `${item.color} group-hover:scale-110`
                            }
                          `}>
                            <item.icon size={18} className={activeTool === item.id ? '' : 'transition-transform group-hover:rotate-12'} />
                            <span className={`absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold border-2 border-white dark:border-slate-800 shadow-sm ${activeTool === item.id ? 'bg-indigo-600 text-white' : 'bg-slate-200 dark:bg-slate-600 text-slate-500 dark:text-slate-300'}`}>
                              {globalIndex}
                            </span>
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-sm truncate leading-snug">
                              {item.label}
                            </div>
                            <div className={`text-[11px] truncate ${activeTool === item.id ? 'text-indigo-500/80 dark:text-indigo-400/80' : 'text-slate-400'}`}>
                              {item.desc}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            ) : (
              <div className="flex flex-col items-center justify-center py-10 px-4 text-center">
                <div className="w-12 h-12 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mb-3">
                  <Search size={20} className="text-slate-400" />
                </div>
                <p className="text-sm font-medium text-slate-600 dark:text-slate-400">No tools found</p>
                <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">Try a different search term</p>
              </div>
            )}
          </nav>

          {/* Install Section */}
          {isInstallable && (
            <div className="px-4 pb-2">
              <button
                onClick={installApp}
                className="w-full flex items-center gap-3 px-4 py-4 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-600/20 hover:shadow-indigo-600/40 hover:scale-[1.02] active:scale-95 transition-all duration-200 group"
              >
                <div className="p-2 bg-white/20 rounded-xl group-hover:bg-white/30 transition-colors">
                  <MonitorDown size={20} />
                </div>
                <div className="text-left">
                  <div className="font-bold text-sm leading-tight">Install App</div>
                  <div className="text-[10px] text-indigo-100 font-medium">Use offline anytime</div>
                </div>
              </button>
            </div>
          )}

          {/* Ad Slot - Sidebar */}
          {import.meta.env.VITE_GOOGLE_ADSENSE_SLOT_SIDEBAR && (
            <div className="px-4 py-2 border-t border-slate-100 dark:border-slate-700">
              <GoogleAd slot={import.meta.env.VITE_GOOGLE_ADSENSE_SLOT_SIDEBAR} format="auto" />
            </div>
          )}

          {/* Footer */}
          <div className="p-4 border-t border-slate-100 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/50 transition-colors">
            <p className="text-xs text-slate-400 dark:text-slate-500 text-center uppercase tracking-widest font-bold">
              v1.5.0 • Client-side Only
            </p>
          </div>
        </div>
      </aside>
    </>
  );
};