import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ToolType, UploadedFile } from '../../types';
import {
    Eye, PenTool, Files, Split, Layout, RefreshCw,
    Minimize2, Wrench, Stamp, Hash, Info,
    ShieldCheck, Shield, ScanEye, HelpCircle,
    Search, Star, ArrowRight, Zap, Ghost,
    Lock, FileText, Image, Images, Terminal, Layers, Smartphone, Monitor,
    LayoutGrid, List, Form, FileCode, FlipHorizontal, Diff, Palette,
    Shuffle, Unlock, Archive, AlignLeft, Code, Clock
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { ShareButtons } from '../ShareButtons';
import { useBranding } from '../../contexts/BrandingContext';
import { isHomeConvertItemVisible, isToolAccessible } from '../../config/menuVisibility';

const CONVERT_TAB_KEY = 'pdf-zaf-convert-tab';

/** Item is either a main app tool (ToolType) or a Convert sub-tool (opens Convert with that tab). */
type HomeToolItem =
    | { id: ToolType; label: string; icon: LucideIcon; desc: string; color: string }
    | { convertTabId: string; label: string; icon: LucideIcon; desc: string; color: string };

function isConvertSubTool(item: HomeToolItem): item is { convertTabId: string; label: string; icon: LucideIcon; desc: string; color: string } {
    return 'convertTabId' in item;
}

function getItemKey(item: HomeToolItem): string {
    return isConvertSubTool(item) ? `convert-${item.convertTabId}` : item.id;
}

interface HomeToolProps {
    onSelectTool: (tool: ToolType, preserveFile?: boolean) => void;
    initialFile?: UploadedFile | null;
}

const HOME_VIEW_KEY = 'pdf-zaf-home-view';
type HomeViewMode = 'cards' | 'compact';

function getStoredHomeView(): HomeViewMode {
    try {
        const stored = localStorage.getItem(HOME_VIEW_KEY);
        if (stored === 'compact' || stored === 'cards') return stored;
    } catch { /* ignore */ }
    return 'cards';
}

export const HomeTool: React.FC<HomeToolProps> = ({ onSelectTool, initialFile }) => {
    const { t } = useTranslation();
    const { logoUrl, branding } = useBranding();
    const [searchQuery, setSearchQuery] = useState('');
    const [showRouterDialog, setShowRouterDialog] = useState(false);
    const [homeView, setHomeView] = useState<HomeViewMode>(getStoredHomeView);

    const setHomeViewPersisted = (mode: HomeViewMode) => {
        setHomeView(mode);
        try {
            localStorage.setItem(HOME_VIEW_KEY, mode);
        } catch { /* ignore */ }
    };

    // Show router dialog when a file is opened
    React.useEffect(() => {
        if (initialFile) {
            setShowRouterDialog(true);
        }
    }, [initialFile]);

    // Categories and tools data
    const categories = useMemo(() => [
        {
            title: t('View & Edit'),
            description: t('Read, sign and mark up your documents'),
            color: 'blue',
            items: [
                { id: ToolType.VIEW, label: t('PDF Viewer & Signer'), icon: Eye, desc: t('View, zoom & print documents securely'), color: 'text-blue-500 bg-blue-50 dark:bg-blue-900/20' },
                { id: ToolType.ANNOTATE, label: t('Annotate'), icon: PenTool, desc: t('Draw, add text, and shapes to PDF'), color: 'text-purple-500 bg-purple-50 dark:bg-purple-900/20' },
            ]
        },
        {
            title: t('Organize'),
            description: t('Merge, split, and reorder pages'),
            color: 'orange',
            items: [
                { id: ToolType.MERGE, label: t('Merge PDF'), icon: Files, desc: t('Combine multiple PDF files into one'), color: 'text-orange-500 bg-orange-50 dark:bg-orange-900/20' },
                { id: ToolType.SPLIT, label: t('Split PDF'), icon: Split, desc: t('Extract specific pages or ranges'), color: 'text-pink-500 bg-pink-50 dark:bg-pink-900/20' },
                { id: ToolType.REORGANIZE, label: t('Reorganize PDF'), icon: Layout, desc: t('Rearrange or delete pages intuitively'), color: 'text-cyan-500 bg-cyan-50 dark:bg-cyan-900/20' },
                { id: ToolType.ROTATE, label: t('Rotate PDF'), icon: RefreshCw, desc: t('Fix page orientation for any page'), color: 'text-indigo-500 bg-indigo-50 dark:bg-indigo-900/20' },
            ]
        },
        {
            title: t('Enhance'),
            description: t('Optimize and improve your files'),
            color: 'emerald',
            items: [
                { id: ToolType.COMPRESS, label: t('Compress PDF'), icon: Minimize2, desc: t('Reduce file size while keeping quality'), color: 'text-emerald-500 bg-emerald-50 dark:bg-emerald-900/20' },
                { id: ToolType.REPAIR, label: t('Repair PDF'), icon: Wrench, desc: t('Recover data from corrupted files'), color: 'text-indigo-500 bg-indigo-50 dark:bg-indigo-900/20' },
                { id: ToolType.WATERMARK, label: t('Watermark'), icon: Stamp, desc: t('Add stamps or text overlays'), color: 'text-amber-500 bg-amber-50 dark:bg-amber-900/20' },
                { id: ToolType.NUMBER_PAGES, label: t('Page Numbers'), icon: Hash, desc: t('Add custom numbering to pages'), color: 'text-teal-500 bg-teal-50 dark:bg-teal-900/20' },
                { id: ToolType.METADATA, label: t('Metadata & Info'), icon: Info, desc: t('Edit title, author, and properties'), color: 'text-lime-600 bg-lime-50 dark:bg-lime-900/20' },
            ]
        },
        {
            title: t('Convert & transform'),
            description: t('Convert PDFs, images, OCR, and forms'),
            color: 'violet',
            items: [
                { convertTabId: 'image-converter', label: t('Image Converter'), icon: Zap, desc: t('Resize & transform image formats'), color: 'text-indigo-500 bg-indigo-50 dark:bg-indigo-900/20' },
                { convertTabId: 'img-to-pdf', label: t('Image to PDF'), icon: Image, desc: t('Combine images into a PDF'), color: 'text-violet-500 bg-violet-50 dark:bg-violet-900/20' },
                { convertTabId: 'pdf-to-img', label: t('PDF to Image'), icon: Images, desc: t('Export PDF pages as images'), color: 'text-amber-500 bg-amber-50 dark:bg-amber-900/20' },
                { convertTabId: 'img-to-svg', label: t('Image to SVG'), icon: FileCode, desc: t('Convert raster images to SVG'), color: 'text-sky-500 bg-sky-50 dark:bg-sky-900/20' },
                { convertTabId: 'svg-to-img', label: t('SVG to Image'), icon: Image, desc: t('Render SVG to PNG/JPG'), color: 'text-cyan-500 bg-cyan-50 dark:bg-cyan-900/20' },
                { convertTabId: 'mirror-pdf', label: t('Mirror PDF'), icon: FlipHorizontal, desc: t('Flip PDF pages horizontally'), color: 'text-slate-500 bg-slate-50 dark:bg-slate-900/20' },
                { convertTabId: 'pdf-diff', label: t('Compare PDF'), icon: Diff, desc: t('Compare two PDFs visually'), color: 'text-rose-500 bg-rose-50 dark:bg-rose-900/20' },
                { convertTabId: 'flatten-pdf', label: t('Flatten PDF'), icon: Layers, desc: t('Remove layers and annotations'), color: 'text-teal-500 bg-teal-50 dark:bg-teal-900/20' },
                { convertTabId: 'grayscale-pdf', label: t('Grayscale'), icon: Palette, desc: t('Convert PDF to grayscale'), color: 'text-gray-500 bg-gray-50 dark:bg-gray-900/20' },
                { convertTabId: 'scramble-pdf', label: t('Scramble PDF'), icon: Shuffle, desc: t('Shuffle and obfuscate pages'), color: 'text-fuchsia-500 bg-fuchsia-50 dark:bg-fuchsia-900/20' },
                { convertTabId: 'unscramble-pdf', label: t('Unscramble PDF'), icon: Unlock, desc: t('Restore scrambled PDF with key'), color: 'text-emerald-500 bg-emerald-50 dark:bg-emerald-900/20' },
                { convertTabId: 'pdfa-archive', label: t('PDF/A'), icon: Archive, desc: t('Archive as PDF/A'), color: 'text-blue-500 bg-blue-50 dark:bg-blue-900/20' },
                { convertTabId: 'pdf-to-office', label: t('To Word'), icon: FileText, desc: t('To/From Word, Excel, and more'), color: 'text-violet-500 bg-violet-50 dark:bg-violet-900/20' },
                { convertTabId: 'text-extract', label: t('Extract Text'), icon: AlignLeft, desc: t('Extract text from PDF'), color: 'text-orange-500 bg-orange-50 dark:bg-orange-900/20' },
                { convertTabId: 'pdf-to-base64', label: t('PDF to Base64'), icon: Code, desc: t('Encode PDF as Base64'), color: 'text-indigo-500 bg-indigo-50 dark:bg-indigo-900/20' },
                { convertTabId: 'base64-to-pdf', label: t('Base64 to PDF'), icon: Code, desc: t('Decode Base64 to PDF'), color: 'text-indigo-500 bg-indigo-50 dark:bg-indigo-900/20' },
                { convertTabId: 'expire-pdf', label: t('Expire PDF'), icon: Clock, desc: t('Set expiration date on PDF'), color: 'text-amber-600 bg-amber-50 dark:bg-amber-900/20' },
                { id: ToolType.OCR, label: t('OCR PDF'), icon: FileText, desc: t('Convert scans to editable text'), color: 'text-orange-600 bg-orange-50 dark:bg-orange-900/20' },
                { id: ToolType.FORM_FILLER, label: t('Automated Form Filler'), icon: Form, desc: t('AI-Powered Bulk Fill'), color: 'text-pink-600 bg-pink-50 dark:bg-pink-900/20' },
            ]
        },
        {
            title: t('Security & Advanced'),
            description: t('Protect and advanced analysis'),
            color: 'rose',
            items: [
                { id: ToolType.SIGN, label: t('Cert Sign & Verify'), icon: ShieldCheck, desc: t('Add digital signatures and verify authenticity'), color: 'text-green-600 bg-green-50 dark:bg-green-900/20' },
                { id: ToolType.ENCRYPT, label: t('Protect & Unlock'), icon: Lock, desc: t('Secure documents with passwords'), color: 'text-rose-500 bg-rose-50 dark:bg-rose-900/20' },
                { id: ToolType.STEGANOGRAPHY, label: t('Steganography'), icon: ScanEye, desc: t('Find hidden data in PDF files'), color: 'text-purple-600 bg-purple-50 dark:bg-purple-900/20' },
                { id: ToolType.HASH, label: t('Generate Hash'), icon: Shield, desc: t('Verify file integrity with SHA-256'), color: 'text-slate-500 bg-slate-50 dark:bg-slate-900/20' },
            ]
        },
        {
            title: t('Information'),
            description: t('Learn more about PDFZaf - PDF Tools and get support'),
            color: 'slate',
            items: [
                { id: ToolType.HELP, label: t('Help'), icon: HelpCircle, desc: t('FAQs and user guides for all tools'), color: 'text-sky-500 bg-sky-50 dark:bg-sky-900/20' },
                { id: ToolType.ABOUT, label: t('About'), icon: Info, desc: t('Our mission and security principles'), color: 'text-gray-500 bg-gray-50 dark:bg-gray-900/20' },
                { id: ToolType.GUIDES, label: t('Privacy Guides'), icon: ShieldCheck, desc: t('Best practices for secure PDF handling'), color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-900/20' },
                { id: ToolType.BRANDING, label: 'Branding', icon: Palette, desc: 'Customize logo, footer, favicon, and app name (admin key required)', color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-900/20' },
            ]
        }
    ], [t]);

    const visibleCategories = useMemo(
        () =>
            categories
                .map((cat) => ({
                    ...cat,
                    items: cat.items.filter((item) => {
                        if (isConvertSubTool(item)) {
                            return isHomeConvertItemVisible(branding, item.convertTabId);
                        }
                        return isToolAccessible(branding, item.id);
                    }),
                }))
                .filter((cat) => cat.items.length > 0),
        [categories, branding]
    );

    // Mapping for mobile tools
    const mobileToolsMap = useMemo(() => ({
        [ToolType.MERGE]: ToolType.MERGE_MOBILE,
        [ToolType.VIEW]: ToolType.VIEW_MOBILE,
        [ToolType.SPLIT]: ToolType.SPLIT_MOBILE,
        [ToolType.COMPRESS]: ToolType.COMPRESS_MOBILE,
        [ToolType.NUMBER_PAGES]: ToolType.NUMBER_PAGES_MOBILE,
        [ToolType.WATERMARK]: ToolType.WATERMARK_MOBILE,
        [ToolType.ENCRYPT]: ToolType.ENCRYPT_MOBILE,
        [ToolType.METADATA]: ToolType.METADATA_MOBILE,
        [ToolType.SIGN]: ToolType.SIGN_MOBILE,
        [ToolType.HASH]: ToolType.HASH_MOBILE,
        [ToolType.STEGANOGRAPHY]: ToolType.STEGANOGRAPHY_MOBILE,
    } as Partial<Record<ToolType, ToolType>>), []);

    const favorites = useMemo(() => {
        try {
            const saved = localStorage.getItem('pdf-zaf-favorites');
            return saved ? JSON.parse(saved) : [];
        } catch {
            return [];
        }
    }, []);

    const filteredCategories = useMemo(() => {
        if (!searchQuery.trim()) return visibleCategories;
        return visibleCategories.map(cat => ({
            ...cat,
            items: cat.items.filter(item =>
                item.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
                item.desc.toLowerCase().includes(searchQuery.toLowerCase())
            )
        })).filter(cat => cat.items.length > 0);
    }, [searchQuery, visibleCategories]);

    const allToolsFlat = useMemo(() =>
        visibleCategories.flatMap(cat => cat.items), [visibleCategories]);
    const filteredToolsFlat = useMemo(() => {
        if (!searchQuery.trim()) return allToolsFlat;
        return allToolsFlat.filter(item =>
            item.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
            item.desc.toLowerCase().includes(searchQuery.toLowerCase())
        );
    }, [searchQuery, allToolsFlat]);

    return (
        <div className="flex-1 overflow-y-auto bg-slate-50 dark:bg-slate-900 transition-colors duration-200 custom-scrollbar">
            {/* Hero Section - compact so tools are visible sooner */}
            <section className="relative overflow-hidden pt-6 pb-6 px-6 sm:px-10">
                {/* Abstract Background Shapes */}
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-full -z-10 opacity-20 dark:opacity-10 pointer-events-none">
                    <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-indigo-400 rounded-full blur-[120px] -mr-40 -mt-20 anim-pulse-slow" />
                    <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-purple-400 rounded-full blur-[100px] -ml-40 -mb-20 anim-pulse-slow delay-700" />
                </div>

                <div className="max-w-6xl mx-auto flex flex-col items-center text-center">
                    <div className="w-36 h-16 sm:w-48 sm:h-20 bg-white dark:bg-slate-800 rounded-xl shadow-lg flex items-center justify-center p-2 mb-2 border border-slate-100 dark:border-slate-700 transform hover:scale-105 transition-transform duration-300">
                        <img src={logoUrl} alt={branding.shortName} className="w-full h-full object-contain" />
                    </div>
                    <p className="text-xs sm:text-sm font-semibold tracking-wide text-slate-700 dark:text-slate-200 mb-2">
                        {branding.subtitle}
                    </p>

                    <h1 className="text-xl sm:text-2xl md:text-3xl font-black text-slate-900 dark:text-white mb-2 tracking-tight leading-tight">
                        {initialFile ? (
                            <>
                                {t('Open File with')} <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-purple-600">{initialFile.name}</span>
                            </>
                        ) : (
                            <>
                                {t('All-in-One')} <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-purple-600">{t('PDF Power Tools')}</span>
                            </>
                        )}
                    </h1>

                    <p className="text-sm md:text-base text-slate-500 dark:text-slate-400 max-w-2xl font-medium mb-4">
                        {initialFile
                            ? t('Select a tool below to process your file. Everything happens securely on your device.')
                            : t('The fastest, most secure way to manage your PDF files. No uploads, no servers, just pure privacy.')
                        }
                    </p>

                    <div className="flex justify-center -mt-2 mb-4 w-full">
                        <ShareButtons title={`${t("Tool Launcher")} | ${branding.appName}`} />
                    </div>

                    {/* Search Bar */}
                    <div className="w-full max-w-xl relative group">
                        <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                            <Search className="h-4 w-4 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                        </div>
                        <input
                            type="text"
                            placeholder={t('Search for a tool (e.g. merge, compress, protect)...')}
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="block w-full pl-11 pr-14 py-2.5 bg-white dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 rounded-xl shadow-md focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500/50 outline-none transition-all text-base"
                        />
                        {searchQuery && (
                            <button
                                onClick={() => setSearchQuery('')}
                                className="absolute inset-y-0 right-0 pr-5 flex items-center text-slate-400 hover:text-slate-600"
                            >
                                <ArrowRight className="h-5 w-5 rotate-180" />
                            </button>
                        )}
                        <div className="absolute inset-y-0 right-3 flex items-center pointer-events-none px-2 bg-slate-50 dark:bg-slate-700 rounded-lg my-1.5 text-[9px] font-bold text-slate-400 uppercase tracking-widest hidden sm:flex">
                            {t('Search')}
                        </div>
                    </div>

                    {/* View toggle: Cards / Compact (desktop) */}
                    <div className="flex items-center justify-center gap-1 mt-3 p-1 bg-white dark:bg-slate-800 rounded-lg border border-slate-100 dark:border-slate-700 shadow-sm">
                        <button
                            type="button"
                            onClick={() => setHomeViewPersisted('cards')}
                            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                                homeView === 'cards'
                                    ? 'bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300'
                                    : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700'
                            }`}
                            aria-pressed={homeView === 'cards'}
                            title={t('Show tools as large cards with categories')}
                        >
                            <LayoutGrid size={18} />
                            {t('Cards')}
                        </button>
                        <button
                            type="button"
                            onClick={() => setHomeViewPersisted('compact')}
                            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                                homeView === 'compact'
                                    ? 'bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300'
                                    : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700'
                            }`}
                            aria-pressed={homeView === 'compact'}
                            title={t('Show all tools in a compact list')}
                        >
                            <List size={18} />
                            {t('Compact')}
                        </button>
                    </div>
                </div>
            </section>

            {/* Tools Grid */}
            <section className="max-w-7xl mx-auto px-6 sm:px-10 pb-20">
                {homeView === 'compact' ? (
                    /* Compact view: all tools, icon + label only */
                    filteredToolsFlat.length > 0 ? (
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 animate-fade-in-up">
                            {filteredToolsFlat.map((tool) => (
                                <button
                                    key={getItemKey(tool)}
                                    type="button"
                                    onClick={() => {
                                        if (isConvertSubTool(tool)) {
                                            try { localStorage.setItem(CONVERT_TAB_KEY, tool.convertTabId); } catch { /* ignore */ }
                                            onSelectTool(ToolType.CONVERT);
                                        } else {
                                            onSelectTool(tool.id);
                                        }
                                    }}
                                    className="group flex flex-col items-center gap-2 p-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 hover:border-indigo-500/50 hover:shadow-lg hover:shadow-indigo-500/10 transition-all duration-200 text-center cursor-pointer"
                                >
                                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-sm transition-transform duration-200 group-hover:scale-110 ${tool.color}`}>
                                        <tool.icon size={20} />
                                    </div>
                                    <span className="text-xs font-semibold text-slate-800 dark:text-white leading-tight line-clamp-2">
                                        {tool.label}
                                    </span>
                                </button>
                            ))}
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center py-20 text-center">
                            <div className="w-20 h-20 bg-slate-100 dark:bg-slate-800 rounded-3xl flex items-center justify-center mb-6 text-slate-400">
                                <Ghost size={40} />
                            </div>
                            <h3 className="text-xl font-bold text-slate-800 dark:text-white mb-2">{t('No tools matched your search')}</h3>
                            <p className="text-slate-500 dark:text-slate-400">{t('Try searching for something else or browse categories.')}</p>
                            <button
                                onClick={() => setSearchQuery('')}
                                className="mt-6 px-6 py-2 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-colors"
                            >
                                {t('Clear Search')}
                            </button>
                        </div>
                    )
                ) : filteredCategories.length > 0 ? (
                    <div className="space-y-8">
                        {filteredCategories.map((category) => (
                            <div key={category.title} className="animate-fade-in-up">
                                <div className="mb-3 border-b border-slate-100 dark:border-slate-800 pb-2 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                                    <div>
                                        <h2 className="text-sm font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider flex items-center gap-2">
                                            <span className={`w-1.5 h-5 rounded-full bg-${category.color}-500`} />
                                            {category.title}
                                        </h2>
                                        <p className="text-xs text-slate-500 dark:text-slate-400 font-medium ml-3.5">{category.description}</p>
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                                    {category.items.map((tool) => {
                                        const isConvert = isConvertSubTool(tool);
                                        const isFavorite = !isConvert && favorites.includes(tool.id);
                                        const mobileToolId = !isConvert ? mobileToolsMap[tool.id as ToolType] : undefined;
                                        const handleClick = () => {
                                            if (isConvert) {
                                                try { localStorage.setItem(CONVERT_TAB_KEY, tool.convertTabId); } catch { /* ignore */ }
                                                onSelectTool(ToolType.CONVERT);
                                            } else {
                                                onSelectTool(tool.id);
                                            }
                                        };
                                        return (
                                            <div
                                                key={getItemKey(tool)}
                                                onClick={handleClick}
                                                className="group relative flex flex-col items-center p-4 rounded-2xl bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 hover:border-indigo-500/50 hover:shadow-xl hover:shadow-indigo-500/10 hover:-translate-y-0.5 transition-all duration-300 text-center h-full cursor-pointer"
                                            >
                                                {/* Favorite Badge */}
                                                {isFavorite && (
                                                    <div className="absolute top-2 right-2 text-amber-400">
                                                        <Star size={12} fill="currentColor" />
                                                    </div>
                                                )}

                                                <div className={`w-11 h-11 rounded-xl flex items-center justify-center mb-3 shadow-sm transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3 ${tool.color} relative`}>
                                                    <tool.icon size={22} />
                                                    {!isConvert && (
                                                        <div className={`absolute -bottom-1 -right-1 w-5 h-5 bg-white dark:bg-slate-800 rounded-md shadow border ${mobileToolId ? 'border-indigo-100 dark:border-indigo-900/50 text-indigo-500' : 'border-slate-100 dark:border-slate-700 text-slate-400'} flex items-center justify-center`}>
                                                            {mobileToolId ? <Smartphone size={10} /> : <Monitor size={10} />}
                                                        </div>
                                                    )}
                                                </div>

                                                <div className="flex-1 w-full min-h-0">
                                                    <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1 flex items-center justify-center gap-1 line-clamp-2">
                                                        {tool.label}
                                                        <ArrowRight size={12} className="opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all text-indigo-500 shrink-0" />
                                                    </h3>
                                                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-snug px-1 line-clamp-2">
                                                        {tool.desc}
                                                    </p>
                                                </div>

                                                <div className="mt-auto pt-3 w-full flex flex-col items-center gap-2">
                                                    {!isConvert && (mobileToolId ? (
                                                        <button
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                onSelectTool(mobileToolId);
                                                            }}
                                                            className="flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-indigo-50/50 dark:bg-indigo-900/10 border border-indigo-100/50 dark:border-indigo-800/30 hover:border-indigo-400 dark:hover:border-indigo-500 hover:bg-indigo-600 hover:text-white dark:hover:text-white text-[9px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 transition-all w-full group/mobile"
                                                        >
                                                            <Smartphone size={10} className="group-hover/mobile:scale-110 transition-transform" />
                                                            {t('Mobile')}
                                                        </button>
                                                    ) : (
                                                        <div className="flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-slate-100/30 dark:bg-slate-800/20 border border-slate-100 dark:border-slate-700/50 text-[9px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 w-full cursor-default">
                                                            <Monitor size={10} />
                                                            {t('Desktop')}
                                                        </div>
                                                    ))}

                                                    <div className="flex items-center justify-center text-[10px] font-bold text-indigo-500 dark:text-indigo-400 uppercase tracking-wider opacity-0 group-hover:opacity-100 transition-opacity">
                                                        {t('Launch Tool')} <Zap size={8} className="ml-0.5 fill-current" />
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="flex flex-col items-center justify-center py-20 text-center">
                        <div className="w-20 h-20 bg-slate-100 dark:bg-slate-800 rounded-3xl flex items-center justify-center mb-6 text-slate-400">
                            <Ghost size={40} />
                        </div>
                        <h3 className="text-xl font-bold text-slate-800 dark:text-white mb-2">{t('No tools matched your search')}</h3>
                        <p className="text-slate-500 dark:text-slate-400">{t('Try searching for something else or browse categories.')}</p>
                        <button
                            onClick={() => setSearchQuery('')}
                            className="mt-6 px-6 py-2 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-colors"
                        >
                            {t('Clear Search')}
                        </button>
                    </div>
                )}
            </section>

            {/* Security Features Banner */}
            <section className="bg-white dark:bg-slate-800 border-y border-slate-100 dark:border-slate-700 py-12 px-6">
                <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-8 text-center">
                    <div className="flex flex-col items-center">
                        <div className="w-12 h-12 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 rounded-xl flex items-center justify-center mb-4">
                            <Shield size={24} />
                        </div>
                        <h4 className="font-bold text-slate-900 dark:text-white mb-2">{t('100% Client-Side')}</h4>
                        <p className="text-sm text-slate-500 dark:text-slate-400">{t('Your files never leave your computer. Processing happens entirely in your browser.')}</p>
                    </div>
                    <div className="flex flex-col items-center">
                        <div className="w-12 h-12 bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 rounded-xl flex items-center justify-center mb-4">
                            <Lock size={24} />
                        </div>
                        <h4 className="font-bold text-slate-900 dark:text-white mb-2">{t('No Account Needed')}</h4>
                        <p className="text-sm text-slate-500 dark:text-slate-400">{t('Start using any tool instantly. No registration, no tracking, no subscriptions.')}</p>
                    </div>
                    <div className="flex flex-col items-center">
                        <div className="w-12 h-12 bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400 rounded-xl flex items-center justify-center mb-4">
                            <Terminal size={24} />
                        </div>
                        <h4 className="font-bold text-slate-900 dark:text-white mb-2">{t('Open Source')}</h4>
                        <p className="text-sm text-slate-500 dark:text-slate-400">{t('Transparent and verifiable technology. Check our code on GitHub anytime.')}</p>
                    </div>
                </div>
            </section>

            {/* Spacer for Footer */}
            <div className="h-20" />

            {/* Router Dialog - Choose Tool */}
            {showRouterDialog && initialFile && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/80 backdrop-blur-md p-4 animate-in fade-in duration-300">
                    <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-5xl overflow-hidden border-2 border-indigo-500/20 animate-in zoom-in-95 duration-300">
                        {/* Header */}
                        <div className="p-8 bg-gradient-to-br from-indigo-50 to-purple-50 dark:from-indigo-900/20 dark:to-purple-900/20 border-b border-indigo-100 dark:border-indigo-800">
                            <div className="flex items-center gap-4 mb-4">
                                <div className="w-16 h-16 bg-white dark:bg-slate-800 rounded-2xl shadow-lg flex items-center justify-center border border-indigo-100 dark:border-indigo-800">
                                    <FileText size={32} className="text-indigo-600 dark:text-indigo-400" />
                                </div>
                                <div className="flex-1">
                                    <h2 className="text-2xl font-black text-slate-900 dark:text-white mb-1">
                                        {t('Open File with')}
                                    </h2>
                                    <p className="text-sm font-medium text-slate-600 dark:text-slate-400 truncate">
                                        {initialFile.name}
                                    </p>
                                </div>
                            </div>
                            <p className="text-sm text-slate-600 dark:text-slate-400 font-medium">
                                {t('Select a tool below to process your file. Everything happens securely on your device.')}
                            </p>
                        </div>

                        {/* Tool Options */}
                        <div className="p-8 space-y-4 max-h-[60vh] overflow-y-auto custom-scrollbar">
                            <h3 className="text-sm font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-4">
                                {t('Choose a Tool')}
                            </h3>

                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                                {/* View Option */}
                                <button
                                    onClick={() => {
                                        setShowRouterDialog(false);
                                        onSelectTool(ToolType.VIEW, true);
                                    }}
                                    className="group flex flex-col items-center gap-3 p-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 hover:border-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-all text-center"
                                >
                                    <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 flex items-center justify-center group-hover:scale-110 transition-transform relative">
                                        <Eye size={24} />
                                        <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-white dark:bg-slate-800 rounded-lg shadow-md border border-slate-100 dark:border-slate-700 flex items-center justify-center text-slate-400">
                                            <Monitor size={10} />
                                        </div>
                                    </div>
                                    <div className="flex-1">
                                        <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-1">
                                            {t('PDF Viewer')}
                                        </h4>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">
                                            {t('View & print')}
                                        </p>
                                    </div>
                                </button>

                                {/* Annotate Option */}
                                <button
                                    onClick={() => {
                                        setShowRouterDialog(false);
                                        onSelectTool(ToolType.ANNOTATE, true);
                                    }}
                                    className="group flex flex-col items-center gap-3 p-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 hover:border-purple-500 hover:bg-purple-50 dark:hover:bg-purple-900/20 transition-all text-center"
                                >
                                    <div className="w-12 h-12 rounded-xl bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400 flex items-center justify-center group-hover:scale-110 transition-transform relative">
                                        <PenTool size={24} />
                                        <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-white dark:bg-slate-800 rounded-lg shadow-md border border-slate-100 dark:border-slate-700 flex items-center justify-center text-slate-400">
                                            <Monitor size={10} />
                                        </div>
                                    </div>
                                    <div className="flex-1">
                                        <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-1">
                                            {t('Annotate')}
                                        </h4>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">
                                            {t('Draw & markup')}
                                        </p>
                                    </div>
                                </button>

                                {/* Merge Option */}
                                <button
                                    onClick={() => {
                                        setShowRouterDialog(false);
                                        onSelectTool(ToolType.MERGE, true);
                                    }}
                                    className="group flex flex-col items-center gap-3 p-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 hover:border-orange-500 hover:bg-orange-50 dark:hover:bg-orange-900/20 transition-all text-center"
                                >
                                    <div className="w-12 h-12 rounded-xl bg-orange-50 dark:bg-orange-900/20 text-orange-600 dark:text-orange-400 flex items-center justify-center group-hover:scale-110 transition-transform relative">
                                        <Files size={24} />
                                        <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-white dark:bg-slate-800 rounded-lg shadow-md border border-slate-100 dark:border-slate-700 flex items-center justify-center text-slate-400">
                                            <Monitor size={10} />
                                        </div>
                                    </div>
                                    <div className="flex-1">
                                        <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-1">
                                            {t('Merge PDF')}
                                        </h4>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">
                                            {t('Combine files')}
                                        </p>
                                    </div>
                                </button>

                                {/* Split Option */}
                                <button
                                    onClick={() => {
                                        setShowRouterDialog(false);
                                        onSelectTool(ToolType.SPLIT, true);
                                    }}
                                    className="group flex flex-col items-center gap-3 p-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 hover:border-pink-500 hover:bg-pink-50 dark:hover:bg-pink-900/20 transition-all text-center"
                                >
                                    <div className="w-12 h-12 rounded-xl bg-pink-50 dark:bg-pink-900/20 text-pink-600 dark:text-pink-400 flex items-center justify-center group-hover:scale-110 transition-transform relative">
                                        <Split size={24} />
                                        <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-white dark:bg-slate-800 rounded-lg shadow-md border border-slate-100 dark:border-slate-700 flex items-center justify-center text-slate-400">
                                            <Monitor size={10} />
                                        </div>
                                    </div>
                                    <div className="flex-1">
                                        <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-1">
                                            {t('Split PDF')}
                                        </h4>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">
                                            {t('Extract pages')}
                                        </p>
                                    </div>
                                </button>

                                {/* Split Mobile Option */}
                                <button
                                    onClick={() => {
                                        setShowRouterDialog(false);
                                        onSelectTool(ToolType.SPLIT_MOBILE, true);
                                    }}
                                    className="group flex flex-col items-center gap-3 p-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 hover:border-pink-600 hover:bg-pink-50 dark:hover:bg-pink-900/20 transition-all text-center"
                                >
                                    <div className="w-12 h-12 rounded-xl bg-pink-50 dark:bg-pink-900/20 text-pink-600 dark:text-pink-400 flex items-center justify-center group-hover:scale-110 transition-transform shadow-sm group-hover:shadow-pink-500/20 relative">
                                        <Smartphone size={24} />
                                        <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-white dark:bg-slate-800 rounded-lg shadow-md border border-indigo-100 dark:border-indigo-900/50 flex items-center justify-center text-indigo-500">
                                            <Smartphone size={10} />
                                        </div>
                                    </div>
                                    <div className="flex-1">
                                        <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-1">
                                            {t('Split PDF Mobile')}
                                        </h4>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">
                                            {t('Mobile Optimized')}
                                        </p>
                                    </div>
                                </button>

                                {/* Rotate Option */}
                                <button
                                    onClick={() => {
                                        setShowRouterDialog(false);
                                        onSelectTool(ToolType.ROTATE, true);
                                    }}
                                    className="group flex flex-col items-center gap-3 p-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 hover:border-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition-all text-center"
                                >
                                    <div className="w-12 h-12 rounded-xl bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center group-hover:scale-110 transition-transform relative">
                                        <RefreshCw size={24} />
                                        <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-white dark:bg-slate-800 rounded-lg shadow-md border border-slate-100 dark:border-slate-700 flex items-center justify-center text-slate-400">
                                            <Monitor size={10} />
                                        </div>
                                    </div>
                                    <div className="flex-1">
                                        <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-1">
                                            {t('Rotate PDF')}
                                        </h4>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">
                                            {t('Fix orientation')}
                                        </p>
                                    </div>
                                </button>

                                {/* Compress Option */}
                                <button
                                    onClick={() => {
                                        setShowRouterDialog(false);
                                        onSelectTool(ToolType.COMPRESS, true);
                                    }}
                                    className="group flex flex-col items-center gap-3 p-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 hover:border-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 transition-all text-center"
                                >
                                    <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center group-hover:scale-110 transition-transform relative">
                                        <Minimize2 size={24} />
                                        <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-white dark:bg-slate-800 rounded-lg shadow-md border border-slate-100 dark:border-slate-700 flex items-center justify-center text-slate-400">
                                            <Monitor size={10} />
                                        </div>
                                    </div>
                                    <div className="flex-1">
                                        <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-1">
                                            {t('Compress PDF')}
                                        </h4>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">
                                            {t('Reduce size')}
                                        </p>
                                    </div>
                                </button>

                                {/* Compress Mobile Option */}
                                <button
                                    onClick={() => {
                                        setShowRouterDialog(false);
                                        onSelectTool(ToolType.COMPRESS_MOBILE, true);
                                    }}
                                    className="group flex flex-col items-center gap-3 p-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 hover:border-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 transition-all text-center"
                                >
                                    <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center group-hover:scale-110 transition-transform shadow-sm group-hover:shadow-emerald-500/20 relative">
                                        <Smartphone size={24} />
                                        <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-white dark:bg-slate-800 rounded-lg shadow-md border border-indigo-100 dark:border-indigo-900/50 flex items-center justify-center text-indigo-500">
                                            <Smartphone size={10} />
                                        </div>
                                    </div>
                                    <div className="flex-1">
                                        <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-1">
                                            {t('Compress PDF Mobile')}
                                        </h4>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">
                                            {t('Mobile Optimized')}
                                        </p>
                                    </div>
                                </button>

                                {/* Watermark Option */}
                                <button
                                    onClick={() => {
                                        setShowRouterDialog(false);
                                        onSelectTool(ToolType.WATERMARK, true);
                                    }}
                                    className="group flex flex-col items-center gap-3 p-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 hover:border-amber-500 hover:bg-amber-50 dark:hover:bg-amber-900/20 transition-all text-center"
                                >
                                    <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 flex items-center justify-center group-hover:scale-110 transition-transform relative">
                                        <Stamp size={24} />
                                        <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-white dark:bg-slate-800 rounded-lg shadow-md border border-slate-100 dark:border-slate-700 flex items-center justify-center text-slate-400">
                                            <Monitor size={10} />
                                        </div>
                                    </div>
                                    <div className="flex-1">
                                        <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-1">
                                            {t('Watermark')}
                                        </h4>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">
                                            {t('Add stamps')}
                                        </p>
                                    </div>
                                </button>

                                {/* Watermark Mobile Option */}
                                <button
                                    onClick={() => {
                                        setShowRouterDialog(false);
                                        onSelectTool(ToolType.WATERMARK_MOBILE, true);
                                    }}
                                    className="group flex flex-col items-center gap-3 p-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 hover:border-amber-600 hover:bg-amber-50 dark:hover:bg-amber-900/20 transition-all text-center"
                                >
                                    <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 flex items-center justify-center group-hover:scale-110 transition-transform shadow-sm group-hover:shadow-amber-500/20 relative">
                                        <Smartphone size={24} />
                                        <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-white dark:bg-slate-800 rounded-lg shadow-md border border-indigo-100 dark:border-indigo-900/50 flex items-center justify-center text-indigo-500">
                                            <Smartphone size={10} />
                                        </div>
                                    </div>
                                    <div className="flex-1">
                                        <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-1">
                                            {t('Watermark Mobile')}
                                        </h4>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">
                                            {t('Mobile Optimized')}
                                        </p>
                                    </div>
                                </button>

                                {/* Page Number Option */}
                                <button
                                    onClick={() => {
                                        setShowRouterDialog(false);
                                        onSelectTool(ToolType.NUMBER_PAGES, true);
                                    }}
                                    className="group flex flex-col items-center gap-3 p-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 hover:border-teal-500 hover:bg-teal-50 dark:hover:bg-teal-900/20 transition-all text-center"
                                >
                                    <div className="w-12 h-12 rounded-xl bg-teal-50 dark:bg-teal-900/20 text-teal-600 dark:text-teal-400 flex items-center justify-center group-hover:scale-110 transition-transform relative">
                                        <Hash size={24} />
                                        <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-white dark:bg-slate-800 rounded-lg shadow-md border border-slate-100 dark:border-slate-700 flex items-center justify-center text-slate-400">
                                            <Monitor size={10} />
                                        </div>
                                    </div>
                                    <div className="flex-1">
                                        <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-1">
                                            {t('Page Numbers')}
                                        </h4>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">
                                            {t('Add numbering')}
                                        </p>
                                    </div>
                                </button>

                                {/* Page Number Mobile Option */}
                                <button
                                    onClick={() => {
                                        setShowRouterDialog(false);
                                        onSelectTool(ToolType.NUMBER_PAGES_MOBILE, true);
                                    }}
                                    className="group flex flex-col items-center gap-3 p-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 hover:border-teal-600 hover:bg-teal-50 dark:hover:bg-teal-900/20 transition-all text-center"
                                >
                                    <div className="w-12 h-12 rounded-xl bg-teal-50 dark:bg-teal-900/20 text-teal-600 dark:text-teal-400 flex items-center justify-center group-hover:scale-110 transition-transform shadow-sm group-hover:shadow-teal-500/20 relative">
                                        <Smartphone size={24} />
                                        <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-white dark:bg-slate-800 rounded-lg shadow-md border border-indigo-100 dark:border-indigo-900/50 flex items-center justify-center text-indigo-500">
                                            <Smartphone size={10} />
                                        </div>
                                    </div>
                                    <div className="flex-1">
                                        <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-1">
                                            {t('Page Numbers Mobile')}
                                        </h4>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">
                                            {t('Mobile Optimized')}
                                        </p>
                                    </div>
                                </button>

                                {/* Metadata Option */}
                                <button
                                    onClick={() => {
                                        setShowRouterDialog(false);
                                        onSelectTool(ToolType.METADATA, true);
                                    }}
                                    className="group flex flex-col items-center gap-3 p-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 hover:border-lime-500 hover:bg-lime-50 dark:hover:bg-lime-900/20 transition-all text-center"
                                >
                                    <div className="w-12 h-12 rounded-xl bg-lime-50 dark:bg-lime-900/20 text-lime-600 dark:text-lime-600 flex items-center justify-center group-hover:scale-110 transition-transform relative">
                                        <Info size={24} />
                                        <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-white dark:bg-slate-800 rounded-lg shadow-md border border-slate-100 dark:border-slate-700 flex items-center justify-center text-slate-400">
                                            <Monitor size={10} />
                                        </div>
                                    </div>
                                    <div className="flex-1">
                                        <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-1">
                                            {t('Metadata & Info')}
                                        </h4>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">
                                            {t('Edit properties')}
                                        </p>
                                    </div>
                                </button>

                                {/* Protect & Unlock Option */}
                                <button
                                    onClick={() => {
                                        setShowRouterDialog(false);
                                        onSelectTool(ToolType.ENCRYPT, true);
                                    }}
                                    className="group flex flex-col items-center gap-3 p-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 hover:border-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20 transition-all text-center"
                                >
                                    <div className="w-12 h-12 rounded-xl bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 flex items-center justify-center group-hover:scale-110 transition-transform relative">
                                        <Lock size={24} />
                                        <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-white dark:bg-slate-800 rounded-lg shadow-md border border-slate-100 dark:border-slate-700 flex items-center justify-center text-slate-400">
                                            <Monitor size={10} />
                                        </div>
                                    </div>
                                    <div className="flex-1">
                                        <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-1">
                                            {t('Protect & Unlock')}
                                        </h4>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">
                                            {t('Add/remove password')}
                                        </p>
                                    </div>
                                </button>

                                {/* Generate Hash Option */}
                                <button
                                    onClick={() => {
                                        setShowRouterDialog(false);
                                        onSelectTool(ToolType.HASH, true);
                                    }}
                                    className="group flex flex-col items-center gap-3 p-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 hover:border-slate-500 hover:bg-slate-50 dark:hover:bg-slate-900/20 transition-all text-center"
                                >
                                    <div className="w-12 h-12 rounded-xl bg-slate-50 dark:bg-slate-900/20 text-slate-600 dark:text-slate-400 flex items-center justify-center group-hover:scale-110 transition-transform relative">
                                        <Shield size={24} />
                                        <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-white dark:bg-slate-800 rounded-lg shadow-md border border-slate-100 dark:border-slate-700 flex items-center justify-center text-slate-400">
                                            <Monitor size={10} />
                                        </div>
                                    </div>
                                    <div className="flex-1">
                                        <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-1">
                                            {t('Generate Hash')}
                                        </h4>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">
                                            {t('Verify integrity')}
                                        </p>
                                    </div>
                                </button>

                                {/* Detect Steganography Option */}
                                <button
                                    onClick={() => {
                                        setShowRouterDialog(false);
                                        onSelectTool(ToolType.STEGANOGRAPHY, true);
                                    }}
                                    className="group flex flex-col items-center gap-3 p-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 hover:border-purple-500 hover:bg-purple-50 dark:hover:bg-purple-900/20 transition-all text-center"
                                >
                                    <div className="w-12 h-12 rounded-xl bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400 flex items-center justify-center group-hover:scale-110 transition-transform relative">
                                        <ScanEye size={24} />
                                        <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-white dark:bg-slate-800 rounded-lg shadow-md border border-slate-100 dark:border-slate-700 flex items-center justify-center text-slate-400">
                                            <Monitor size={10} />
                                        </div>
                                    </div>
                                    <div className="flex-1">
                                        <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-1">
                                            {t('Steganography')}
                                        </h4>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">
                                            {t('Detect hidden data')}
                                        </p>
                                    </div>
                                </button>

                                {/* OCR Option */}
                                <button
                                    onClick={() => {
                                        setShowRouterDialog(false);
                                        onSelectTool(ToolType.OCR, true);
                                    }}
                                    className="group flex flex-col items-center gap-3 p-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 hover:border-orange-500 hover:bg-orange-50 dark:hover:bg-orange-900/20 transition-all text-center"
                                >
                                    <div className="w-12 h-12 rounded-xl bg-orange-50 dark:bg-orange-900/20 text-orange-600 dark:text-orange-400 flex items-center justify-center group-hover:scale-110 transition-transform relative">
                                        <FileText size={24} />
                                        <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-white dark:bg-slate-800 rounded-lg shadow-md border border-slate-100 dark:border-slate-700 flex items-center justify-center text-slate-400">
                                            <Monitor size={10} />
                                        </div>
                                    </div>
                                    <div className="flex-1">
                                        <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-1">
                                            {t('OCR')}
                                        </h4>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">
                                            {t('Extract text')}
                                        </p>
                                    </div>
                                </button>

                                {/* Convert Option */}
                                <button
                                    onClick={() => {
                                        setShowRouterDialog(false);
                                        onSelectTool(ToolType.CONVERT, true);
                                    }}
                                    className="group flex flex-col items-center gap-3 p-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 hover:border-violet-500 hover:bg-violet-50 dark:hover:bg-violet-900/20 transition-all text-center"
                                >
                                    <div className="w-12 h-12 rounded-xl bg-violet-50 dark:bg-violet-900/20 text-violet-600 dark:text-violet-400 flex items-center justify-center group-hover:scale-110 transition-transform relative">
                                        <FileText size={24} />
                                        <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-white dark:bg-slate-800 rounded-lg shadow-md border border-slate-100 dark:border-slate-700 flex items-center justify-center text-slate-400">
                                            <Monitor size={10} />
                                        </div>
                                    </div>
                                    <div className="flex-1">
                                        <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-1">
                                            {t('Convert')}
                                        </h4>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">
                                            {t('To/From formats')}
                                        </p>
                                    </div>
                                </button>

                                {/* Flatten PDF Option */}
                                <button
                                    onClick={() => {
                                        setShowRouterDialog(false);
                                        onSelectTool(ToolType.FLATTEN_PDF, true);
                                    }}
                                    className="group flex flex-col items-center gap-3 p-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 hover:border-teal-500 hover:bg-teal-50 dark:hover:bg-teal-900/20 transition-all text-center"
                                >
                                    <div className="w-12 h-12 rounded-xl bg-teal-50 dark:bg-teal-900/20 text-teal-600 dark:text-teal-400 flex items-center justify-center group-hover:scale-110 transition-transform relative">
                                        <Layers size={24} />
                                        <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-white dark:bg-slate-800 rounded-lg shadow-md border border-slate-100 dark:border-slate-700 flex items-center justify-center text-slate-400">
                                            <Monitor size={10} />
                                        </div>
                                    </div>
                                    <div className="flex-1">
                                        <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-1">
                                            {t('Flatten PDF')}
                                        </h4>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">
                                            {t('Remove layers')}
                                        </p>
                                    </div>
                                </button>
                            </div>
                        </div>

                        {/* Footer */}
                        <div className="p-6 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center">
                            <button
                                onClick={() => setShowRouterDialog(false)}
                                className="text-sm font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
                            >
                                {t('Browse All Tools')}
                            </button>
                            <div className="text-xs text-slate-400 dark:text-slate-500">
                                {t('Your file stays on your device')} 🔒
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
