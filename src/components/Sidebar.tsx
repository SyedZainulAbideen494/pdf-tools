import React, { useState, useMemo, useEffect } from 'react';
import { ToolType } from '../types';
import { Files, Split, RefreshCw, FileText, Menu, X, Minimize2, Hash, Stamp, Lock, Info, Eye, HelpCircle, Sun, Moon, Layout, PenTool, ShieldCheck, MonitorDown, Shield, Search, Globe, ChevronDown, Heart, Wrench, ScanEye, Type, Minus, Plus, Star, Home, Palette } from 'lucide-react';
import { useTheme } from '../hooks/useTheme';
import { useTranslation } from 'react-i18next';
import { usePWA } from '../hooks/usePWA';
import { LanguageSwitcher } from './LanguageSwitcher';
import { AdSlot } from './AdSlot';
import { useBranding } from '../contexts/BrandingContext';
import { isToolAccessible } from '../config/menuVisibility';
interface SidebarProps {
  activeTool: ToolType;
  onSelectTool: (tool: ToolType) => void;
  isOpen: boolean;
  onClose: () => void;
  onToggle?: () => void;
  onResizingChange?: (isResizing: boolean) => void;
  /** Lifetime open counts per tool id (from api/menu_hits.php) */
  menuHitCounts?: Record<string, string>;
}

export const Sidebar: React.FC<SidebarProps> = ({ activeTool, onSelectTool, isOpen, onClose, onToggle, onResizingChange, menuHitCounts = {} }) => {
  const { theme, toggleTheme } = useTheme();
  const { isInstallable, installApp } = usePWA();
  const { t } = useTranslation();
  const { logoUrl, branding } = useBranding();
  const [searchQuery, setSearchQuery] = useState('');
  const [isFontControlHovered, setIsFontControlHovered] = useState(false);

  // Font size control (small, medium, large)
  const [fontSize, setFontSize] = useState<'small' | 'medium' | 'large'>(() => {
    const saved = localStorage.getItem('pdf-zaf-sidebar-font-size');
    return (saved as 'small' | 'medium' | 'large') || 'medium';
  });

  const handleFontSizeChange = (size: 'small' | 'medium' | 'large') => {
    setFontSize(size);
    localStorage.setItem('pdf-zaf-sidebar-font-size', size);
  };

  // Favorites - Load from localStorage
  const [favorites, setFavorites] = useState<ToolType[]>(() => {
    try {
      const saved = localStorage.getItem('pdf-zaf-favorites');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Toggle favorite
  const toggleFavorite = (toolId: ToolType) => {
    setFavorites(prev => {
      const newFavorites = prev.includes(toolId)
        ? prev.filter(id => id !== toolId)
        : [...prev, toolId];

      // Save to localStorage
      try {
        localStorage.setItem('pdf-zaf-favorites', JSON.stringify(newFavorites));
      } catch (error) {
        console.error('Failed to save favorites:', error);
      }

      return newFavorites;
    });
  };

  // Sidebar Resizing
  const MIN_WIDTH = 288; // w-72 equivalent
  const MAX_WIDTH = 480;
  const [sidebarWidth, setSidebarWidth] = useState(() => {
    const saved = localStorage.getItem('pdf-zaf-sidebar-width');
    return saved ? parseInt(saved) : MIN_WIDTH;
  });
  const [isResizing, setIsResizing] = useState(false);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing) return;

      let newWidth = e.clientX;
      if (newWidth < MIN_WIDTH) newWidth = MIN_WIDTH;
      if (newWidth > MAX_WIDTH) newWidth = MAX_WIDTH;

      setSidebarWidth(newWidth);
      localStorage.setItem('pdf-zaf-sidebar-width', newWidth.toString());
    };

    const handleMouseUp = () => {
      setIsResizing(false);
      document.body.style.cursor = 'default';
      document.body.classList.remove('select-none');
    };

    if (isResizing) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = 'col-resize';
      document.body.classList.add('select-none');
    }

    onResizingChange?.(isResizing);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizing]);

  // Font size classes
  const fontSizeClasses = {
    small: {
      title: 'text-xs',
      desc: 'text-[10px]',
      category: 'text-[9px]',
      search: 'text-xs',
      icon: 16,
      badge: 'text-[9px]'
    },
    medium: {
      title: 'text-sm',
      desc: 'text-[11px]',
      category: 'text-[10px]',
      search: 'text-sm',
      icon: 18,
      badge: 'text-[10px]'
    },
    large: {
      title: 'text-base',
      desc: 'text-xs',
      category: 'text-[11px]',
      search: 'text-base',
      icon: 20,
      badge: 'text-[11px]'
    }
  };

  const baseCategories = useMemo(() => [
    {
      title: t('Dashboard'),
      headerColor: 'bg-indigo-600',
      items: [
        { id: ToolType.LAUNCHER, label: t('Home'), icon: Home, desc: t('All tools overview'), color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-900/20' },
      ]
    },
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
        { id: ToolType.SPLIT, label: t('Split PDF'), icon: Split, desc: t('Extra pages or ranges'), color: 'text-pink-500 bg-pink-50 dark:bg-pink-900/20' },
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
        { id: ToolType.IMAGE_CONVERTER, label: t('Image Converter'), icon: Files, desc: t('Resize & Transform'), color: 'text-indigo-500 bg-indigo-50 dark:bg-indigo-900/20' },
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
        { id: ToolType.ABOUT, label: t('About'), icon: Info, desc: t('About PDFZaf - PDF Tools'), color: 'text-gray-500 bg-gray-50 dark:bg-gray-900/20' },
        { id: ToolType.GUIDES, label: t('Privacy Guides'), icon: ShieldCheck, desc: t('Secure usage tips'), color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-900/20' },
        { id: ToolType.BRANDING, label: 'Branding', icon: Palette, desc: 'Customize logo, footer, favicon, and menu (admin key required)', color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-900/20' },
      ]
    }
  ], [t]);

  const visibleCategories = useMemo(
    () =>
      baseCategories
        .map((cat) => ({
          ...cat,
          items: cat.items.filter((item) => isToolAccessible(branding, item.id)),
        }))
        .filter((cat) => cat.items.length > 0),
    [baseCategories, branding]
  );

  const allOriginalItems = useMemo(() => visibleCategories.flatMap((cat) => cat.items), [visibleCategories]);

  const menuCategories = useMemo(() => {
    if (favorites.length === 0) return visibleCategories;

    const favoriteItems = favorites
      .map((favId) => allOriginalItems.find((item) => item.id === favId))
      .filter((item): item is (typeof allOriginalItems)[0] => !!item);

    return [
      {
        title: t('Favorites'),
        headerColor: 'bg-amber-400',
        items: favoriteItems,
        isFavoriteCategory: true,
      },
      ...visibleCategories,
    ];
  }, [t, favorites, visibleCategories, allOriginalItems]);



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
          className="fixed inset-0 bg-slate-900/50 dark:bg-slate-950/70 z-[9999] lg:hidden backdrop-blur-sm transition-colors"
          onClick={onClose}
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`
          fixed top-0 left-0 z-[10000] h-screen bg-white dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 transition-[transform,width] duration-300 ease-in-out lg:static lg:h-full lg:min-h-0
          ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0 overflow-hidden border-none'}
          ${isResizing ? 'transition-none shadow-2xl ring-2 ring-indigo-500/20' : ''}
        `}
        style={{
          width: isOpen ? (window.innerWidth >= 1024 ? `${sidebarWidth}px` : '18rem') : '0px',
          minWidth: isOpen && window.innerWidth >= 1024 ? `${MIN_WIDTH}px` : 'auto'
        }}
      >
        {/* Resize Handle */}
        {isOpen && (
          <div
            onMouseDown={(e) => {
              e.preventDefault();
              setIsResizing(true);
            }}
            className={`
              hidden lg:block absolute top-0 right-0 w-1.5 h-full cursor-col-resize z-50 hover:bg-indigo-500/30 transition-colors
              ${isResizing ? 'bg-indigo-500/50' : 'bg-transparent'}
            `}
          />
        )}

        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="p-5 border-b border-slate-100 dark:border-slate-700 transition-colors">
            <div className="flex flex-col gap-4">
              {/* Brand Row */}
              <div className="flex flex-col items-center justify-center gap-1 px-1">
                <img
                  src={logoUrl}
                  alt={branding.shortName}
                  className={`h-16 sm:h-24 w-auto object-contain hover:scale-105 transition-transform logo-swipe-transition ${isOpen ? 'visible' : ''}`}
                />
                <p className="text-base sm:text-lg font-extrabold tracking-wide text-slate-800 dark:text-slate-100">
                  {branding.subtitle}
                </p>
              </div>

              {/* Controls Row */}
              <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-900/40 p-1 rounded-xl border border-slate-100 dark:border-slate-700/50">
                <div className="flex items-center gap-0.5">
                  {/* Home Button */}
                  <button
                    onClick={() => onSelectTool(ToolType.LAUNCHER)}
                    className={`p-2 hover:bg-white dark:hover:bg-slate-700 hover:shadow-sm rounded-lg transition-all duration-200 ${activeTool === ToolType.LAUNCHER
                      ? 'text-indigo-600 dark:text-indigo-400 bg-white dark:bg-slate-700 shadow-sm'
                      : 'text-slate-600 dark:text-slate-300'
                      }`}
                    aria-label="Home"
                    title={t('Home')}
                  >
                    <Home size={18} />
                  </button>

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


          {/* Search Box - Sticky */}
          <div className="px-5 pb-2 pt-2">
            <div className="relative group">
              <Search className={`absolute left-3 top-1/2 -translate-y-1/2 transition-colors ${searchQuery ? 'text-indigo-500' : 'text-slate-400'}`} size={16} />
              <input
                type="text"
                placeholder={t('Search tools...')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className={`w-full pl-10 pr-4 py-2 bg-slate-100 dark:bg-slate-700/50 border-2 border-transparent focus:border-indigo-500/50 rounded-xl ${fontSizeClasses[fontSize].search} focus:ring-4 focus:ring-indigo-500/10 transition-all outline-none text-slate-700 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500`}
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

          {/* Font Size Slider - Sleek 3-Point Control */}
          <div
            className="px-5 pb-3"
            onMouseEnter={() => setIsFontControlHovered(true)}
            onMouseLeave={() => setIsFontControlHovered(false)}
          >
            <div className="flex items-center justify-between gap-3 px-1">
              <div className="flex-1 flex items-center gap-2">
                <div className="relative flex-1">
                  {/* Slider Track */}
                  <div className="h-0.5 bg-slate-200 dark:bg-slate-700 rounded-full"></div>

                  {/* Active Track */}
                  <div
                    className="absolute top-0 left-0 h-0.5 bg-gradient-to-r from-indigo-500 to-purple-600 rounded-full transition-all duration-300"
                    style={{
                      width: fontSize === 'small' ? '0%' : fontSize === 'medium' ? '50%' : '100%'
                    }}
                  ></div>

                  {/* Slider Points with Fade Effect */}
                  <div
                    className="absolute top-1/2 -translate-y-1/2 w-full flex justify-between px-0 transition-opacity duration-300"
                    style={{ opacity: isFontControlHovered ? 1 : 0 }}
                  >
                    <button
                      onClick={() => handleFontSizeChange('small')}
                      className={`w-3 h-3 rounded-full transition-all duration-200 ${fontSize === 'small'
                        ? 'bg-gradient-to-br from-indigo-500 to-purple-600 shadow-md scale-125 ring-2 ring-indigo-200 dark:ring-indigo-900'
                        : 'bg-slate-300 dark:bg-slate-600 hover:bg-slate-400 dark:hover:bg-slate-500 hover:scale-110'
                        }`}
                      aria-label="Small font"
                      title="Small"
                    ></button>
                    <button
                      onClick={() => handleFontSizeChange('medium')}
                      className={`w-3 h-3 rounded-full transition-all duration-200 ${fontSize === 'medium'
                        ? 'bg-gradient-to-br from-indigo-500 to-purple-600 shadow-md scale-125 ring-2 ring-indigo-200 dark:ring-indigo-900'
                        : 'bg-slate-300 dark:bg-slate-600 hover:bg-slate-400 dark:hover:bg-slate-500 hover:scale-110'
                        }`}
                      aria-label="Medium font"
                      title="Medium"
                    ></button>
                    <button
                      onClick={() => handleFontSizeChange('large')}
                      className={`w-3 h-3 rounded-full transition-all duration-200 ${fontSize === 'large'
                        ? 'bg-gradient-to-br from-indigo-500 to-purple-600 shadow-md scale-125 ring-2 ring-indigo-200 dark:ring-indigo-900'
                        : 'bg-slate-300 dark:bg-slate-600 hover:bg-slate-400 dark:hover:bg-slate-500 hover:scale-110'
                        }`}
                      aria-label="Large font"
                      title="Large"
                    ></button>
                  </div>
                </div>
              </div>

              {/* Size Labels - Always Visible */}
              <div className="flex items-center gap-1">
                <span className={`text-[9px] font-medium transition-colors ${fontSize === 'small' ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400'}`}>A</span>
                <span className={`text-[11px] font-medium transition-colors ${fontSize === 'medium' ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400'}`}>A</span>
                <span className={`text-[13px] font-medium transition-colors ${fontSize === 'large' ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400'}`}>A</span>
              </div>
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex-1 px-4 pb-4 pt-2 space-y-4 sm:space-y-6 overflow-y-auto custom-scrollbar">
            {filteredCategories.length > 0 ? (
              filteredCategories.map((category) => (
                <div key={category.title} className="space-y-2">
                  <div className={`${fontSizeClasses[fontSize].category} font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest px-3 mb-3 flex items-center gap-2`}>
                    <span className={`w-1 h-1 rounded-full ${category.headerColor || 'bg-indigo-500'}`} />
                    {category.title}
                  </div>
                  <div className="space-y-1">
                    {category.items.map((item) => {
                      const globalIndex = allOriginalItems.findIndex(i => i.id === item.id) + 1;
                      return (
                        <div key={`${category.title}-${item.id}`} className="group relative">
                          <button
                            onClick={() => {
                              onSelectTool(item.id);
                            }}
                            className={`
                                w-full flex items-center gap-3 px-3 py-2 sm:py-2.5 rounded-xl transition-all duration-200 text-left
                                ${activeTool === item.id
                                ? 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 shadow-sm border border-indigo-100 dark:border-indigo-800/50'
                                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/30 hover:text-slate-900 dark:hover:text-slate-100 border border-transparent'
                              }
                              `}
                          >
                            <div className={`
                                relative flex-shrink-0 w-9 h-9 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center transition-all duration-200
                                ${activeTool === item.id
                                ? 'bg-white dark:bg-indigo-800/80 text-indigo-600 dark:text-indigo-400 shadow-sm'
                                : `${item.color} group-hover:scale-110`
                              }
                              `}>
                              <item.icon size={window.innerWidth < 1024 ? 16 : fontSizeClasses[fontSize].icon} className={activeTool === item.id ? '' : 'transition-transform group-hover:rotate-12'} />
                              <span className={`absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full flex items-center justify-center ${fontSizeClasses[fontSize].badge} font-bold border-2 border-white dark:border-slate-800 shadow-sm ${activeTool === item.id ? 'bg-indigo-600 text-white' : 'bg-slate-200 dark:bg-slate-600 text-slate-500 dark:text-slate-300'}`}>
                                {globalIndex}
                              </span>
                            </div>
                            <div className="flex-1 min-w-0 pr-6">
                              <div className={`font-semibold ${fontSizeClasses[fontSize].title} truncate leading-tight`}>
                                {item.label}
                              </div>
                              <div className={`${fontSizeClasses[fontSize].desc} truncate hidden sm:block ${activeTool === item.id ? 'text-indigo-500/80 dark:text-indigo-400/80' : 'text-slate-400'}`}>
                                {item.desc}
                              </div>
                              {menuHitCounts[item.id] != null && menuHitCounts[item.id] !== '' && (
                                <div
                                  className={`${fontSizeClasses[fontSize].desc} mt-0.5 font-medium text-slate-400 dark:text-slate-500 tabular-nums tracking-tight`}
                                  title={t('Menu opens (lifetime)', { defaultValue: 'Lifetime menu opens (all visitors)' })}
                                >
                                  {`${t('Menu hits prefix', { defaultValue: 'hits' })}: ${menuHitCounts[item.id]}`}
                                </div>
                              )}
                            </div>
                          </button>

                          {/* Favorite Toggle Star */}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleFavorite(item.id);
                            }}
                            className={`
                              absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-lg transition-all duration-200
                              ${category.isFavoriteCategory
                                ? 'text-slate-400 hover:text-rose-500 opacity-0 group-hover:opacity-100'
                                : favorites.includes(item.id)
                                  ? 'text-amber-400 opacity-100'
                                  : 'text-slate-300 dark:text-slate-600 opacity-0 group-hover:opacity-100 hover:bg-slate-100 dark:hover:bg-slate-700'
                              }
                            `}
                            title={category.isFavoriteCategory ? t('Remove from Favorites') : favorites.includes(item.id) ? t('Remove from Favorites') : t('Add to Favorites')}
                          >
                            {category.isFavoriteCategory ? (
                              <X size={14} strokeWidth={3} />
                            ) : (
                              <Star
                                size={16}
                                fill={favorites.includes(item.id) ? "currentColor" : "none"}
                                className={favorites.includes(item.id) ? "animate-wiggle" : ""}
                              />
                            )}
                          </button>
                        </div>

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
          <AdSlot placement="sidebar" format="auto" className="px-4 py-2 border-t border-slate-100 dark:border-slate-700" />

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
