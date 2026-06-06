import React from 'react';
import { Info, Shield, Zap, Globe, Heart, Smartphone, Download, EyeOff, FileText, AlertTriangle, ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ToolType } from '../../types';
import { ShareButtons } from '../ShareButtons';
import { useBranding } from '../../contexts/BrandingContext';

interface AboutMobileToolProps {
    onSelectTool?: (tool: ToolType) => void;
}

export const AboutMobileTool: React.FC<AboutMobileToolProps> = ({ onSelectTool }) => {
    const { t } = useTranslation();
    const { logoUrl, branding } = useBranding();

    const features = [
        { icon: Shield, title: t('Secure'), desc: t('100% Client-side processing') },
        { icon: Zap, title: t('Fast'), desc: t('No uploads or downloads') },
        { icon: Globe, title: t('Offline'), desc: t('Works without internet') },
        { icon: Heart, title: t('Free'), desc: t('No limits, no signups') },
        { icon: EyeOff, title: t('Hidden'), desc: t('Steganography suite') },
        { icon: FileText, title: t('OCR'), desc: t('Extract scanned text') }
    ];

    const techStack = [
        "React 19", "TS 5.8", "pdf-lib", "PDF.js", "Vite 6", "Nginx"
    ];

    return (
        <div className="flex-1 flex flex-col bg-slate-50 dark:bg-slate-900 overflow-y-auto pb-20 custom-scrollbar">
            {/* Minimal Header */}
            <div className="px-6 pt-8 pb-4">
                <div className="flex items-center justify-between mb-4">
                    <div>
                        <h1 className="text-2xl font-black text-slate-800 dark:text-white flex items-center gap-2">
                            <Info size={24} className="text-indigo-600" />
                            {t('about.title')}
                        </h1>
                        <p className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mt-1">
                            {t('about.subtitle')}
                        </p>
                    </div>
                    <div className="w-12 h-12 flex items-center justify-center drop-shadow-md">
                        <img src={logoUrl} alt={branding.shortName} className="w-full h-full object-contain" />
                    </div>
                </div>

                <div className="flex justify-center -mt-2 mb-2 px-6">
                    <ShareButtons title={`${t("About PDFZaf - PDF Tools Title")} | ${branding.appName}`} />
                </div>
            </div>

            {/* PWA Promotion - Compact */}
            <div className="mx-6 mb-6 bg-indigo-600 rounded-3xl p-6 text-white shadow-xl shadow-indigo-600/20 relative overflow-hidden">
                <div className="absolute -right-4 -bottom-4 opacity-10">
                    <Smartphone size={100} />
                </div>
                <h2 className="text-lg font-black mb-1">{t('about.pwa.title')}</h2>
                <p className="text-xs text-indigo-100 font-medium mb-4 leading-relaxed">
                    {t('about.pwa.desc')}
                </p>
                <button
                    onClick={() => onSelectTool?.(ToolType.HELP)}
                    className="px-5 py-2.5 bg-white text-indigo-600 rounded-xl font-black text-xs shadow-lg flex items-center gap-2 active:scale-95 transition-all"
                >
                    <Download size={14} /> {t('about.pwa.button')}
                </button>
            </div>

            {/* Core Features - Grid */}
            <div className="px-6 mb-8">
                <h2 className="text-xs font-black text-slate-400 uppercase tracking-[0.2em] mb-4">{t('about.features.title')}</h2>
                <div className="grid grid-cols-2 gap-4">
                    {features.map((f, i) => (
                        <div key={i} className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
                            <div className="w-8 h-8 bg-indigo-50 dark:bg-indigo-900/30 rounded-lg flex items-center justify-center mb-2.5">
                                <f.icon size={16} className="text-indigo-600" />
                            </div>
                            <h3 className="text-xs font-black text-slate-800 dark:text-white mb-0.5">{f.title}</h3>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400 font-bold">{f.desc}</p>
                        </div>
                    ))}
                </div>
            </div>

            {/* Tech Stack - Chips */}
            <div className="px-6 mb-8">
                <h2 className="text-xs font-black text-slate-400 uppercase tracking-[0.2em] mb-4">{t('about.tech.title')}</h2>
                <div className="flex flex-wrap gap-2">
                    {techStack.map((tech, i) => (
                        <div key={i} className="px-3 py-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg text-[10px] font-black text-slate-600 dark:text-slate-300 uppercase">
                            {tech}
                        </div>
                    ))}
                </div>
            </div>

            {/* Self-Hosting - Compact */}
            <div className="mx-6 mb-8 bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm">
                <div className="flex items-center gap-3 mb-3">
                    <div className="p-2 bg-emerald-50 dark:bg-emerald-900/30 rounded-xl">
                        <Globe size={20} className="text-emerald-600" />
                    </div>
                    <h2 className="text-sm font-black text-slate-800 dark:text-white uppercase tracking-tight">{t('Self-Hosting')}</h2>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 font-medium leading-relaxed mb-4">
                    PDFZaf - PDF Tools is fully Docker-ready. Organizations can deploy it internally for total data sovereignty.
                </p>
                <div className="flex items-center justify-between text-[10px] font-black text-indigo-500 uppercase">
                    <span>100MB Optimized</span>
                    <span className="flex items-center gap-1">Docs <ArrowRight size={10} /></span>
                </div>
            </div>

            {/* Version & Stats - Compact */}
            <div className="px-6 mb-8 grid grid-cols-3 gap-3">
                <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 text-center shadow-sm">
                    <div className="text-lg font-black text-indigo-600">v1.0</div>
                    <div className="text-[8px] font-black text-slate-400 uppercase">Latest</div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 text-center shadow-sm">
                    <div className="text-lg font-black text-indigo-600">35+</div>
                    <div className="text-[8px] font-black text-slate-400 uppercase">Tools</div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 text-center shadow-sm">
                    <div className="text-lg font-black text-indigo-600">0%</div>
                    <div className="text-[8px] font-black text-slate-400 uppercase">Server</div>
                </div>
            </div>

            <div className="text-center px-6 text-[10px] font-bold text-slate-400 mb-6">
                © {new Date().getFullYear()} PDFZaf - PDF Tools. Local-first PDF Suite.
            </div>
        </div>
    );
};
