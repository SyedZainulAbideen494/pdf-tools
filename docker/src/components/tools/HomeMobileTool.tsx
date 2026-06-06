import React, { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ToolType, UploadedFile } from '../../types';
import { isToolAccessible } from '../../config/menuVisibility';
import { useBranding } from '../../contexts/BrandingContext';
import {
    Eye, PenTool, Files, Split, Layout, RefreshCw,
    Minimize2, Wrench, Stamp, Hash, Info,
    ShieldCheck, Shield, ScanEye,
    Search, FileText, Image, Smartphone,
    Sparkles, ShieldAlert, Palette,
} from 'lucide-react';

interface HomeMobileToolProps {
    onSelectTool: (tool: ToolType, preserveFile?: boolean) => void;
    initialFile?: UploadedFile | null;
}

export const HomeMobileTool: React.FC<HomeMobileToolProps> = ({ onSelectTool, initialFile }) => {
    const { t } = useTranslation();
    const { branding } = useBranding();
    const [searchQuery, setSearchQuery] = useState('');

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

    const allTools = useMemo(() => [
        { id: ToolType.VIEW, label: t('Viewer'), icon: Eye, color: 'bg-blue-500' },
        { id: ToolType.ANNOTATE, label: t('Annotate'), icon: PenTool, color: 'bg-indigo-500' },
        { id: ToolType.SIGN, label: t('Sign'), icon: ShieldCheck, color: 'bg-emerald-500' },
        { id: ToolType.MERGE, label: t('Merge'), icon: Files, color: 'bg-orange-500' },
        { id: ToolType.SPLIT, label: t('Split'), icon: Split, color: 'bg-pink-500' },
        { id: ToolType.COMPRESS, label: t('Compress'), icon: Minimize2, color: 'bg-teal-500' },
        { id: ToolType.REORGANIZE, label: t('Organize'), icon: Layout, color: 'bg-cyan-500' },
        { id: ToolType.ROTATE, label: t('Rotate'), icon: RefreshCw, color: 'bg-blue-600' },
        { id: ToolType.CONVERT, label: t('Convert'), icon: FileText, color: 'bg-violet-500' },
        { id: ToolType.OCR, label: t('OCR'), icon: Sparkles, color: 'bg-amber-500' },
        { id: ToolType.ENCRYPT, label: t('Protect'), icon: Shield, color: 'bg-rose-500' },
        { id: ToolType.WATERMARK, label: t('Watermark'), icon: Stamp, color: 'bg-amber-600' },
        { id: ToolType.NUMBER_PAGES, label: t('Numbers'), icon: Hash, color: 'bg-teal-600' },
        { id: ToolType.METADATA, label: t('Metadata'), icon: Info, color: 'bg-lime-600' },
        { id: ToolType.IMAGE_CONVERTER, label: t('Images'), icon: Image, color: 'bg-indigo-600' },
        { id: ToolType.STEGANOGRAPHY, label: t('Hidden'), icon: ScanEye, color: 'bg-purple-600' },
        { id: ToolType.REPAIR, label: t('Repair'), icon: Wrench, color: 'bg-red-500' },
        { id: ToolType.HASH, label: t('Hash'), icon: ShieldAlert, color: 'bg-slate-600' },
    ], [t]);

    const filteredTools = useMemo(() => {
        const enabled = allTools.filter((tool) => isToolAccessible(branding, tool.id));
        if (!searchQuery.trim()) return enabled;
        return enabled.filter(tool =>
            tool.label.toLowerCase().includes(searchQuery.toLowerCase())
        );
    }, [searchQuery, allTools, branding]);

    const handleLaunch = (toolId: ToolType) => {
        const mobileId = mobileToolsMap[toolId];
        onSelectTool(mobileId || toolId, !!initialFile);
    };

    return (
        <div className="flex-1 flex flex-col bg-slate-50 dark:bg-slate-900 overflow-hidden h-full">
            <div className="shrink-0 px-4 pt-3 pb-2">
                <div className="relative group">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                        <Search className="h-4 w-4 text-slate-400" />
                    </div>
                    <input
                        type="text"
                        placeholder={t('Search tools...')}
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-10 pr-4 py-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-sm focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all text-sm"
                    />
                </div>
            </div>

            {/* Compact Grid */}
            <div className="flex-1 overflow-y-auto px-6 pb-24 custom-scrollbar">
                <div className="grid grid-cols-3 gap-4 py-4">
                    {filteredTools.map((tool) => (
                        <button
                            key={tool.id}
                            onClick={() => handleLaunch(tool.id)}
                            className="flex flex-col items-center gap-2.5 group active:scale-95 transition-all duration-200"
                        >
                            <div className={`
                                w-16 h-16 rounded-2xl flex items-center justify-center text-white relative
                                bg-gradient-to-br from-white/20 to-transparent
                                ${tool.color}
                                shadow-[0_5px_0_0_rgba(0,0,0,0.2),0_10px_15px_-3px_rgba(0,0,0,0.1)]
                                active:shadow-[0_2px_0_0_rgba(0,0,0,0.2),0_5px_10px_-3px_rgba(0,0,0,0.1)]
                                active:translate-y-1
                                transition-all duration-150
                                border-t border-white/30
                            `}>
                                <div className="drop-shadow-[0_2px_2px_rgba(0,0,0,0.3)]">
                                    <tool.icon size={26} />
                                </div>
                                {mobileToolsMap[tool.id] && (
                                    <div className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-white dark:bg-slate-800 rounded-full flex items-center justify-center shadow-lg border-2 border-slate-50 dark:border-slate-900 z-10">
                                        <Smartphone size={10} className="text-indigo-500" />
                                    </div>
                                )}
                            </div>
                            <span className="text-[10px] font-black text-slate-700 dark:text-slate-200 uppercase tracking-widest text-center px-1 drop-shadow-sm">
                                {tool.label}
                            </span>
                        </button>
                    ))}
                </div>

                {/* Info Links */}
                <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-700 flex flex-wrap justify-center gap-4 sm:gap-6">
                    <button onClick={() => onSelectTool(ToolType.HELP)} className="text-xs font-bold text-indigo-500 dark:text-indigo-400 uppercase tracking-widest">{t('Help')}</button>
                    <button onClick={() => onSelectTool(ToolType.ABOUT)} className="text-xs font-bold text-indigo-500 dark:text-indigo-400 uppercase tracking-widest">{t('About')}</button>
                    <button onClick={() => onSelectTool(ToolType.GUIDES)} className="text-xs font-bold text-indigo-500 dark:text-indigo-400 uppercase tracking-widest">{t('Guides')}</button>
                    <button onClick={() => onSelectTool(ToolType.BRANDING)} className="text-xs font-bold text-indigo-500 dark:text-indigo-400 uppercase tracking-widest flex items-center gap-1">
                        <Palette size={12} />
                        Branding
                    </button>
                </div>
            </div>
        </div>
    );
};
