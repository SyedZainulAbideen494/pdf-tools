import React from 'react';
import { LucideIcon, Shield } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ShareButtons } from './ShareButtons';

interface ToolInitialHeaderProps {
    title: string;
    subtitle: string;
    icon?: LucideIcon;
    onMenuClick?: () => void;
    /** Shown after the hero block and before the share row (e.g. “Switch to mobile version” or tab switchers). */
    afterHeader?: React.ReactNode;
    /** If set, renders the same centered share strip as the Merge tool landing page. */
    shareTitle?: string;
}

export const ToolInitialHeader: React.FC<ToolInitialHeaderProps> = ({
    title,
    subtitle,
    icon: Icon,
    onMenuClick,
    afterHeader,
    shareTitle,
}) => {
    const { t } = useTranslation();

    return (
        <>
            <div className="w-full mb-12 animate-in fade-in slide-in-from-top-4 duration-700">
                <div className="flex flex-col items-center text-center space-y-4">
                    {/* Tool Icon with decorative glow */}
                    {Icon && (
                        <div className="relative mb-2">
                            <div className="absolute inset-0 bg-indigo-500/20 blur-2xl rounded-full" />
                            <div className="relative w-20 h-20 bg-white dark:bg-slate-800 rounded-[2rem] shadow-2xl shadow-indigo-100 dark:shadow-none border border-slate-100 dark:border-slate-700 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                                <Icon size={40} strokeWidth={1.5} />
                            </div>
                        </div>
                    )}

                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 text-[10px] font-black uppercase tracking-[0.2em] border border-indigo-100 dark:border-indigo-800">
                        <Shield size={12} />
                        <span>{t('Private & Local')}</span>
                    </div>

                    <div className="space-y-3">
                        <h1 className="text-4xl sm:text-5xl font-black text-slate-800 dark:text-slate-100 tracking-tight leading-tight">
                            {title}
                        </h1>
                        <p className="text-slate-500 dark:text-slate-400 text-lg font-medium max-w-2xl mx-auto leading-relaxed">
                            {subtitle}
                        </p>
                    </div>

                    {/* Decorative Element */}
                    <div className="w-20 h-1.5 bg-gradient-to-r from-indigo-500 to-violet-500 rounded-full opacity-20" />
                </div>
            </div>
            {afterHeader}
            {shareTitle && (
                <div className="flex justify-center -mt-6">
                    <ShareButtons title={shareTitle} />
                </div>
            )}
        </>
    );
};
