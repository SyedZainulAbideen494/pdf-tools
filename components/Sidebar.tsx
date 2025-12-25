import React, { useState, useMemo } from 'react';
import { ToolType } from '../types';
import { Files, Split, RefreshCw, FileText, Menu, X, Minimize2, Hash, Stamp, Lock, Info, Eye, HelpCircle, Sun, Moon, Layout, PenTool, ShieldCheck, MonitorDown, Shield, Search, Globe, ChevronDown, Heart, Wrench, ScanEye } from 'lucide-react';
import { useTheme } from '../hooks/useTheme';
import { useTranslation } from 'react-i18next';
import { usePWA } from '../hooks/usePWA';
import { LanguageSwitcher } from './LanguageSwitcher';
import { GoogleAd } from './GoogleAd';
import gatorLogo from '../gator.svg';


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
  const { t } = useTranslation();
  const [searchQuery, setSearchQuery] = useState('');

  const menuCategories = useMemo(() => [
    {
      title: t('View & Edit'),
      headerColor: 'bg-blue-500',
      items: [
        { id: ToolType.VIEW, label: t('PDF Viewer & Signer'), icon: Eye, desc: t('View, zoom & print'), color: 'text-blue-500 bg-blue-50 dark:bg-blue-900/20' },
        { id: ToolType.ANNOTATE, label: t('Annotate'), icon: PenTool, desc: t('Draw, Text & Shapes'), color: 'text-purple-500 bg-purple-50 dark:bg-purple-900/20' },
      ]
    },
    {
      title: t('Organize'),
      headerColor: 'bg-orange-500',
      items: [
        { id: ToolType.MERGE, label: t('Merge PDF'), icon: Files, desc: t('Combine multiple files'), color: 'text-orange-500 bg-orange-50 dark:bg-orange-900/20' },
        { id: ToolType.SPLIT, label: t('Split PDF'), icon: Split, desc: t('Extract specific pages'), color: 'text-pink-500 bg-pink-50 dark:bg-pink-900/20' },
        { id: ToolType.REORGANIZE, label: t('Reorganize PDF'), icon: Layout, desc: t('Rearrange page order'), color: 'text-cyan-500 bg-cyan-50 dark:bg-cyan-900/20' },
        { id: ToolType.ROTATE, label: t('Rotate PDF'), icon: RefreshCw, desc: t('Fix page orientation'), color: 'text-indigo-500 bg-indigo-50 dark:bg-indigo-900/20' },
      ]
    },
    {
      title: t('Enhance'),
      headerColor: 'bg-emerald-500',
      items: [
        { id: ToolType.COMPRESS, label: t('Compress PDF'), icon: Minimize2, desc: t('Reduce file size'), color: 'text-emerald-500 bg-emerald-50 dark:bg-emerald-900/20' },
        { id: ToolType.REPAIR, label: t('Repair PDF'), icon: Wrench, desc: t('Fix corrupted files'), color: 'text-indigo-500 bg-indigo-50 dark:bg-indigo-900/20' },
        { id: ToolType.WATERMARK, label: t('Watermark'), icon: Stamp, desc: t('Add stamps or text'), color: 'text-amber-500 bg-amber-50 dark:bg-amber-900/20' },
        { id: ToolType.NUMBER_PAGES, label: t('Page Numbers'), icon: Hash, desc: t('Add numbering'), color: 'text-teal-500 bg-teal-50 dark:bg-teal-900/20' },
        { id: ToolType.METADATA, label: t('Metadata & Info'), icon: Info, desc: t('Edit file properties'), color: 'text-lime-600 bg-lime-50 dark:bg-lime-900/20' },
      ]
    },
    {
      title: t('Security & Conversion'),
      headerColor: 'bg-rose-500',
      items: [
        { id: ToolType.SIGN, label: t('Cert Sign and Verify'), icon: ShieldCheck, desc: t('Digital & e-Signatures'), color: 'text-green-600 bg-green-50 dark:bg-green-900/20' },
        { id: ToolType.CONVERT, label: t('Convert'), icon: FileText, desc: t('To/From PDF formats'), color: 'text-violet-500 bg-violet-50 dark:bg-violet-900/20' },
        { id: ToolType.FORM_FILLER, label: t('Automated Form Filler'), icon: RefreshCw, desc: t('AI-Powered Bulk Fill'), color: 'text-pink-600 bg-pink-50 dark:bg-pink-900/20' },
        { id: ToolType.ENCRYPT, label: t('Protect & Unlock'), icon: Lock, desc: t('Secure or unprotect'), color: 'text-rose-500 bg-rose-50 dark:bg-rose-900/20' },
        { id: ToolType.HASH, label: t('Generate Hash'), icon: Shield, desc: t('Verify file integrity'), color: 'text-slate-500 bg-slate-50 dark:bg-slate-900/20' },
        { id: ToolType.STEGANOGRAPHY, label: t('Detect Steganography'), icon: ScanEye, desc: t('Find hidden data'), color: 'text-purple-600 bg-purple-50 dark:bg-purple-900/20' },
        { id: ToolType.OCR, label: t('OCR PDF'), icon: FileText, desc: t('To Text, Word & HTML'), color: 'text-orange-600 bg-orange-50 dark:bg-orange-900/20' },
      ]
    },
    {
      title: t('Information'),
      headerColor: 'bg-slate-500',
      items: [
        { id: ToolType.HELP, label: t('Help'), icon: HelpCircle, desc: t('FAQs & User Guide'), color: 'text-sky-500 bg-sky-50 dark:bg-sky-900/20' },
        { id: ToolType.ABOUT, label: t('About'), icon: Info, desc: t('About PDF Gator'), color: 'text-gray-500 bg-gray-50 dark:bg-gray-900/20' },
        { id: ToolType.GUIDES, label: t('Privacy Guides'), icon: ShieldCheck, desc: t('Secure usage tips'), color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-900/20' },
        // { id: ToolType.DONATE, label: t('Support Us'), icon: Heart, desc: t('Help keep PDF Gator free'), color: 'text-rose-500 bg-rose-50 dark:bg-rose-900/20' },
      ]
    }
  ], [t]);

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
          fixed top-0 left-0 z-50 h-screen bg-white dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 transition-all duration-300 ease-in-out lg:static lg:h-full lg:min-h-0
          ${isOpen ? 'translate-x-0 w-72' : '-translate-x-full lg:translate-x-0 lg:w-0 overflow-hidden border-none'}
        `}
      >
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="p-5 border-b border-slate-100 dark:border-slate-700 transition-colors">
            <div className="flex flex-col gap-4">
              {/* Brand Row */}
              <div className="flex items-center gap-3 px-1">
                <div className="w-10 h-10 bg-indigo-600 dark:bg-indigo-50 rounded-xl flex items-center justify-center text-white shadow-lg shadow-indigo-200 dark:shadow-none transition-all overflow-hidden group">
                  <img src={gatorLogo} alt="PDF Gator" className="w-7 h-7 object-contain group-hover:scale-110 transition-transform" />
                </div>
                <h1 className="font-extrabold text-xl text-slate-800 dark:text-slate-100 tracking-tight">
                  {t('PDF Gator')}
                </h1>
              </div>

              {/* Controls Row */}
              <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-900/40 p-1 rounded-xl border border-slate-100 dark:border-slate-700/50">
                <div className="flex items-center gap-0.5">
                  {/* Theme Toggle Button */}
                  <button
                    onClick={toggleTheme}
                    className="p-2 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 hover:shadow-sm rounded-lg transition-all duration-200"
                    aria-label="Toggle theme"
                    title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
                  >
                    {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
                  </button>

                  {/* Language Switcher */}
                  <LanguageSwitcher align="left" />
                </div>

                <button
                  onClick={onToggle || onClose}
                  className="p-2 text-slate-400 dark:text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-white dark:hover:bg-slate-700 hover:shadow-sm rounded-lg transition-all duration-200"
                  title="Toggle Sidebar"
                >
                  <div className="lg:hidden">
                    <X size={22} />
                  </div>
                  <div className="hidden lg:block">
                    <Menu size={22} />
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
                  placeholder={t('Search tools...')}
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
                <p className="text-sm font-medium text-slate-600 dark:text-slate-400">{t('No tools found')}</p>
                <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">{t('Try a different search term')}</p>
              </div>
            )}
          </nav>

          {/* Install Section */}
          {isInstallable && (
            <div className="px-4 pb-3">
              <button
                onClick={installApp}
                className="w-full flex items-center gap-3 px-4 py-4 rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-600 to-purple-600 text-white shadow-xl shadow-indigo-500/30 hover:shadow-2xl hover:shadow-indigo-500/50 hover:scale-[1.03] active:scale-95 transition-all duration-300 group relative overflow-hidden"
              >
                {/* Animated background shimmer */}
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000" />

                <div className="relative p-2.5 bg-white/20 rounded-xl group-hover:bg-white/30 group-hover:rotate-12 transition-all duration-300 shadow-lg">
                  <MonitorDown size={22} className="drop-shadow-sm" />
                </div>
                <div className="relative text-left flex-1">
                  <div className="font-extrabold text-sm leading-tight mb-0.5 flex items-center gap-1.5">
                    {t('Install App')}
                    <span className="inline-block w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse shadow-lg shadow-green-400/50" />
                  </div>
                  <div className="text-[11px] text-indigo-100 font-semibold">{t('Use offline anytime')}</div>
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
              v1.6.0 • Client-side Only
            </p>
          </div>
        </div>
      </aside >
    </>
  );
};