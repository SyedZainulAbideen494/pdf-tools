import React from 'react';
import { HelpCircle, Shield, Zap, FileText, Download, Upload, Lock, Smartphone, Monitor, DownloadCloud, Hash as HashIcon, ShieldCheck, Globe, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ToolType } from '../../types';
import { ShareButtons } from '../ShareButtons';
import { useBranding } from '../../contexts/BrandingContext';

interface HelpMobileToolProps {
    onSelectTool?: (tool: ToolType) => void;
}

export const HelpMobileTool: React.FC<HelpMobileToolProps> = ({ onSelectTool }) => {
    const { t } = useTranslation();
    const { logoUrl, branding } = useBranding();

    const faqs = [
        {
            question: t('help.faqs.data_safe.q'),
            answer: t('help.faqs.data_safe.a'),
            icon: Shield
        },
        {
            question: t('help.faqs.merge.q'),
            answer: t('help.faqs.merge.a'),
            icon: FileText
        },
        {
            question: t('help.faqs.compress.q'),
            answer: t('help.faqs.compress.a'),
            icon: Zap
        },
        {
            question: t('help.faqs.protect.q'),
            answer: t('help.faqs.protect.a'),
            icon: Lock
        },
        {
            question: t('help.faqs.formats.q'),
            answer: t('help.faqs.formats.a'),
            icon: Download
        },
        {
            question: t('help.faqs.limit.q'),
            answer: t('help.faqs.limit.a'),
            icon: Upload
        },
        {
            question: t('help.faqs.hash.q'),
            answer: t('help.faqs.hash.a'),
            icon: HashIcon
        },
        {
            question: t('help.faqs.cert.q'),
            answer: t('help.faqs.cert.a'),
            icon: ShieldCheck
        },
        {
            question: "Owner vs User Passwords?",
            answer: "Owner password provides full access. User password is for opening and triggers rasterization safely.",
            icon: Lock
        },
        {
            question: "How Steganography works?",
            answer: "Embed secret messages/files or detect them. All processing is 100% local in your browser.",
            icon: Shield
        }
    ];

    const features = [
        { name: t('Viewer'), id: ToolType.VIEW },
        { name: t('Merge'), id: ToolType.MERGE },
        { name: t('Compress'), id: ToolType.COMPRESS },
        { name: t('Split'), id: ToolType.SPLIT },
        { name: t('Rotate'), id: ToolType.ROTATE },
        { name: t('Watermark'), id: ToolType.WATERMARK },
        { name: t('Numbers'), id: ToolType.NUMBER_PAGES },
        { name: t('Protect'), id: ToolType.ENCRYPT },
        { name: t('Metadata'), id: ToolType.METADATA },
        { name: t('Annotate'), id: ToolType.ANNOTATE },
        { name: t('Convert'), id: ToolType.CONVERT },
        { name: t('OCR'), id: ToolType.OCR }
    ];

    return (
        <div className="flex-1 flex flex-col bg-slate-50 dark:bg-slate-900 overflow-y-auto pb-20 custom-scrollbar">
            {/* Minimal Header */}
            <div className="px-6 pt-8 pb-4">
                <div className="flex items-center justify-between mb-4">
                    <div>
                        <h1 className="text-2xl font-black text-slate-800 dark:text-white flex items-center gap-2">
                            <HelpCircle size={24} className="text-indigo-600" />
                            {t('help.title')}
                        </h1>
                        <p className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mt-1">
                            {t('help.subtitle')}
                        </p>
                    </div>
                    <div className="w-12 h-12 flex items-center justify-center drop-shadow-md">
                        <img src={logoUrl} alt={branding.shortName} className="w-full h-full object-contain" />
                    </div>
                </div>

                <div className="flex justify-center -mt-2 mb-2 px-6">
                    <ShareButtons title={`${t("Help & Support Title")} | ${branding.appName}`} />
                </div>
            </div>

            {/* Quick Start Guide - Compact */}
            <div className="mx-6 mb-6 bg-gradient-to-br from-indigo-500 to-blue-600 rounded-2xl p-5 text-white shadow-lg overflow-hidden relative">
                <div className="absolute -right-4 -top-4 opacity-10 rotate-12">
                    <Zap size={100} />
                </div>
                <h2 className="text-lg font-black mb-3 flex items-center gap-2">
                    <Zap size={20} />
                    {t('help.quick_start.title')}
                </h2>
                <div className="space-y-2.5">
                    {[1, 2, 3, 4, 5].map(i => (
                        <div key={i} className="flex gap-3 text-sm font-medium">
                            <span className="flex-shrink-0 w-5 h-5 bg-white/20 rounded-full flex items-center justify-center text-[10px] font-bold">{i}</span>
                            <span className="text-indigo-50">{t(`help.quick_start.step${i}`)}</span>
                        </div>
                    ))}
                </div>
            </div>

            {/* Feature Access - Chip Style */}
            <div className="px-6 mb-6">
                <h2 className="text-xs font-black text-slate-400 uppercase tracking-[0.2em] mb-4">{t('help.features.title')}</h2>
                <div className="flex flex-wrap gap-2">
                    {features.map((feature, index) => (
                        <button
                            key={index}
                            onClick={() => onSelectTool?.(feature.id)}
                            className="px-4 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-full text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-indigo-500 transition-all active:scale-95 shadow-sm"
                        >
                            {feature.name}
                        </button>
                    ))}
                </div>
            </div>

            {/* FAQs - Simple List */}
            <div className="px-6 mb-6">
                <h2 className="text-xs font-black text-slate-400 uppercase tracking-[0.2em] mb-4">{t('help.faqs.title')}</h2>
                <div className="space-y-3">
                    {faqs.map((faq, index) => (
                        <details key={index} className="group bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden shadow-sm">
                            <summary className="flex items-center justify-between p-4 cursor-pointer list-none">
                                <div className="flex items-center gap-3">
                                    <div className="p-1.5 bg-indigo-50 dark:bg-indigo-900/30 rounded-lg">
                                        <faq.icon size={16} className="text-indigo-600" />
                                    </div>
                                    <span className="text-sm font-bold text-slate-800 dark:text-slate-100">{faq.question}</span>
                                </div>
                                <ChevronRight size={16} className="text-slate-400 transition-transform group-open:rotate-90" />
                            </summary>
                            <div className="px-4 pb-4 pt-0 text-xs leading-relaxed text-slate-600 dark:text-slate-400 font-medium">
                                <div className="h-[1px] bg-slate-100 dark:bg-slate-700 mb-3" />
                                {faq.answer}
                            </div>
                        </details>
                    ))}
                </div>
            </div>

            {/* PWA & Deployment - Compact Cards */}
            <div className="px-6 space-y-4">
                <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
                    <h3 className="text-sm font-black text-slate-800 dark:text-white mb-3 flex items-center gap-2">
                        <Smartphone size={18} className="text-indigo-500" />
                        Install PDFZaf - PDF Tools
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-medium leading-relaxed mb-4">
                        Access all tools offline by installing the app on your home screen.
                    </p>
                    <div className="grid grid-cols-2 gap-3">
                        <div className="p-3 bg-slate-50 dark:bg-slate-900/50 rounded-xl border border-slate-100 dark:border-slate-700">
                            <div className="text-[10px] font-black text-indigo-500 uppercase mb-1">iOS</div>
                            <div className="text-[10px] text-slate-600 dark:text-slate-400 font-bold">Share → Add to Home</div>
                        </div>
                        <div className="p-3 bg-slate-50 dark:bg-slate-900/50 rounded-xl border border-slate-100 dark:border-slate-700">
                            <div className="text-[10px] font-black text-indigo-500 uppercase mb-1">Android</div>
                            <div className="text-[10px] text-slate-600 dark:text-slate-400 font-bold">Menu → Install App</div>
                        </div>
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
                    <h3 className="text-sm font-black text-slate-800 dark:text-white mb-2 flex items-center gap-2">
                        <Globe size={18} className="text-emerald-500" />
                        Self-Hosting
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-medium leading-relaxed">
                        Deploy on your own server using Docker for complete privacy.
                    </p>
                </div>
            </div>
        </div>
    );
};
