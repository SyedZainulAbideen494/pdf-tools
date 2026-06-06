import React from 'react';
import { Shield, Lock, EyeOff, ServerOff, Zap, CheckCircle, ArrowRight, FileText, Share2, ShieldCheck, HelpCircle, Smartphone, Globe, Hash, Layout, Brain, AlertTriangle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ShareButtons } from '../ShareButtons';
import { ToolType } from '../../types';
import { useBranding } from '../../contexts/BrandingContext';

interface PrivacyMobileGuidesProps {
    onSelectTool?: (tool: ToolType) => void;
}

export const PrivacyMobileGuides: React.FC<PrivacyMobileGuidesProps> = ({ onSelectTool }) => {
    const { t } = useTranslation();
    const { logoUrl, branding } = useBranding();

    const guides = [
        { id: 'merge', toolId: ToolType.MERGE, title: t('Merge PDF'), icon: FileText, color: "text-indigo-600", bgColor: "bg-indigo-50" },
        { id: 'security', toolId: ToolType.ENCRYPT, title: t('Protect & Unlock'), icon: Lock, color: "text-emerald-600", bgColor: "bg-emerald-50" },
        { id: 'sign', toolId: ToolType.SIGN, title: t('Digital Signing'), icon: ShieldCheck, color: "text-sky-600", bgColor: "bg-sky-50" },
        { id: 'annotate', toolId: ToolType.ANNOTATE, title: t('Edit & Mark'), icon: Zap, color: "text-orange-600", bgColor: "bg-orange-50" },
        { id: 'hash', toolId: ToolType.HASH, title: t('Verify Integrity'), icon: Hash, color: "text-emerald-500", bgColor: "bg-emerald-50/50" },
        { id: 'steg', toolId: ToolType.STEGANOGRAPHY, title: t('Hidden Data'), icon: EyeOff, color: "text-purple-600", bgColor: "bg-purple-50" }
    ];

    const principles = [
        { title: t('Zero Server'), icon: ServerOff },
        { title: t('Isolation'), icon: EyeOff },
        { title: t('Offline'), icon: Globe },
        { title: t('Self-Host'), icon: Smartphone }
    ];

    return (
        <div className="flex-1 flex flex-col bg-slate-50 dark:bg-slate-900 overflow-y-auto pb-20 custom-scrollbar">
            {/* Minimal Header */}
            <div className="px-6 pt-8 pb-4">
                <div className="flex items-center justify-between mb-4">
                    <div>
                        <h1 className="text-2xl font-black text-slate-800 dark:text-white flex items-center gap-2">
                            <Shield size={24} className="text-indigo-600" />
                            {t('privacy.title')}
                        </h1>
                        <p className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mt-1">
                            {t('privacy.subtitle')}
                        </p>
                    </div>
                    <div className="w-12 h-12 flex items-center justify-center drop-shadow-md">
                        <img src={logoUrl} alt={branding.shortName} className="w-full h-full object-contain" />
                    </div>
                </div>

                <div className="flex justify-center -mt-2 mb-2 px-6">
                    <ShareButtons title={`${branding.appName} - Privacy First PDF Tools`} />
                </div>
            </div>

            {/* Privacy Hero - Compact */}
            <div className="mx-6 mb-8 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-3xl p-6 text-white shadow-xl shadow-indigo-600/20 relative overflow-hidden">
                <div className="absolute -right-4 -top-4 opacity-10 rotate-12">
                    <Shield size={120} />
                </div>
                <div className="relative z-10">
                    <h2 className="text-xl font-black mb-2 leading-tight">{t('privacy.pwa.title')}</h2>
                    <p className="text-xs text-indigo-100 font-medium mb-5 leading-relaxed">
                        {t('privacy.pwa.desc')}
                    </p>
                </div>
            </div>

            {/* Core Principles - Horizontal Scroll */}
            <div className="mb-8">
                <h2 className="px-6 text-xs font-black text-slate-400 uppercase tracking-[0.2em] mb-4">{t('privacy.guides.step_by_step')}</h2>
                <div className="flex gap-4 overflow-x-auto px-6 pb-4 custom-scrollbar snap-x">
                    {principles.map((p, i) => (
                        <div key={i} className="flex-shrink-0 w-32 bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm snap-start">
                            <div className="w-8 h-8 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 rounded-lg flex items-center justify-center mb-3">
                                <p.icon size={16} />
                            </div>
                            <h3 className="text-[10px] font-black text-slate-800 dark:text-white uppercase leading-tight">{p.title}</h3>
                        </div>
                    ))}
                </div>
            </div>

            {/* Step-by-Step Guides Grid */}
            <div className="px-6 mb-8">
                <h2 className="text-xs font-black text-slate-400 uppercase tracking-[0.2em] mb-4">{t('Tool Guides')}</h2>
                <div className="grid grid-cols-1 gap-4">
                    {guides.map((guide) => (
                        <button
                            key={guide.id}
                            onClick={() => onSelectTool?.(guide.toolId)}
                            className="flex items-center gap-4 bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm text-left active:scale-[0.98] transition-all"
                        >
                            <div className={`w-12 h-12 ${guide.bgColor} rounded-xl flex items-center justify-center shrink-0`}>
                                <guide.icon size={20} className={guide.color} />
                            </div>
                            <div className="flex-1">
                                <h3 className="text-sm font-black text-slate-800 dark:text-white mb-0.5">{guide.title}</h3>
                                <p className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">{t('Step-by-step Guide')}</p>
                            </div>
                            <ArrowRight size={16} className="text-slate-300" />
                        </button>
                    ))}
                </div>
            </div>

            {/* Self-Host - Compact */}
            <div className="mx-6 mb-8 bg-white dark:bg-slate-800 p-6 rounded-3xl border-2 border-dashed border-slate-200 dark:border-slate-700">
                <h3 className="text-sm font-black text-slate-800 dark:text-white mb-2 flex items-center gap-2">
                    <ServerOff size={18} className="text-blue-500" />
                    {t('Air-Gapped Ready')}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium leading-relaxed mb-4">
                    Deploy on your internal network for 100% data sovereignty.
                </p>
                <button
                    onClick={() => onSelectTool?.(ToolType.HELP)}
                    className="w-full py-2.5 bg-slate-100 dark:bg-slate-700 rounded-xl text-slate-700 dark:text-slate-200 font-black text-[10px] uppercase tracking-widest active:scale-95 transition-all"
                >
                    {t('View Docker Guide')}
                </button>
            </div>

            <div className="flex justify-center mb-10 opacity-50 grayscale">
                <img src={logoUrl} alt={branding.shortName} className="h-8 w-auto" />
            </div>
        </div>
    );
};
