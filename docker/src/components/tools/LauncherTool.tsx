import React, { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { UploadedFile, ToolType } from '../../types';
import {
    FileText, Edit, PenTool, FileStack, Scissors,
    RotateCw, ArrowRightLeft, Minimize2, FileDigit,
    Stamp, Lock, Database, Code, ShieldCheck,
    Eye, MonitorPlay, Hammer, Image
} from 'lucide-react';

interface LauncherToolProps {
    initialFile: UploadedFile | null;
    onSelectTool: (tool: ToolType) => void;
}

export const LauncherTool: React.FC<LauncherToolProps> = ({ initialFile, onSelectTool }) => {
    const { t } = useTranslation();

    // If no file is loaded, redirect to home/view
    useEffect(() => {
        if (!initialFile) {
            onSelectTool(ToolType.VIEW);
        }
    }, [initialFile, onSelectTool]);

    if (!initialFile) return null;

    const tools = [
        { type: ToolType.VIEW, icon: FileText, label: t('View PDF'), desc: t('Read and print') },
        { type: ToolType.ANNOTATE, icon: Edit, label: t('Annotate'), desc: t('Draw and edit') },
        { type: ToolType.SIGN, icon: PenTool, label: t('Sign PDF'), desc: t('Add signatures') },
        { type: ToolType.MERGE, icon: FileStack, label: t('Merge'), desc: t('Combine files') },
        { type: ToolType.SPLIT, icon: Scissors, label: t('Split'), desc: t('Extract pages') },
        { type: ToolType.COMPRESS, icon: Minimize2, label: t('Compress'), desc: t('Reduce size') },
        { type: ToolType.CONVERT, icon: ArrowRightLeft, label: t('Convert'), desc: t('To/From PDF') },
        { type: ToolType.ENCRYPT, icon: Lock, label: t('Encrypt'), desc: t('Add password') },
        { type: ToolType.WATERMARK, icon: Stamp, label: t('Watermark'), desc: t('Add overlay') },
        { type: ToolType.NUMBER_PAGES, icon: FileDigit, label: t('Page Nos'), desc: t('Add numbering') },
        { type: ToolType.REORGANIZE, icon: MonitorPlay, label: t('Reorder'), desc: t('Move pages') },
        { type: ToolType.IMAGE_CONVERTER, icon: Image, label: t('Images'), desc: t('Convert images') },
        { type: ToolType.METADATA, icon: Database, label: t('Metadata'), desc: t('Edit properties') },
        { type: ToolType.REPAIR, icon: Hammer, label: t('Repair'), desc: t('Fix files') },
        { type: ToolType.HASH, icon: ShieldCheck, label: t('Verify'), desc: t('Check hash') },
        { type: ToolType.STEGANOGRAPHY, icon: Eye, label: t('Stegano'), desc: t('Find hidden data') },
    ];

    return (
        <div className="flex flex-col items-center justify-center min-h-screen p-6 bg-slate-50 dark:bg-slate-900 overflow-y-auto">
            <div className="w-full max-w-4xl bg-white dark:bg-slate-800 rounded-2xl shadow-xl p-8 border border-slate-200 dark:border-slate-700">
                <div className="text-center mb-10">
                    <div className="w-16 h-16 bg-indigo-100 dark:bg-indigo-900/50 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-indigo-200 dark:border-indigo-700/50">
                        <FileText className="w-8 h-8 text-indigo-600 dark:text-indigo-400" />
                    </div>
                    <h2 className="text-3xl font-bold text-slate-900 dark:text-white mb-2">
                        {initialFile.name}
                    </h2>
                    <p className="text-slate-500 dark:text-slate-400">
                        {initialFile.size} • {t('Select a tool to open this file with')}
                    </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                    {tools.map((tool) => (
                        <button
                            key={tool.type}
                            onClick={() => onSelectTool(tool.type)}
                            className="flex flex-col items-center justify-center p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 hover:bg-white dark:hover:bg-slate-700 hover:shadow-lg hover:border-indigo-300 dark:hover:border-indigo-500 transition-all duration-200 group h-32"
                        >
                            <div className="w-10 h-10 bg-white dark:bg-slate-700 rounded-lg flex items-center justify-center mb-3 shadow-sm group-hover:scale-110 group-hover:bg-indigo-50 dark:group-hover:bg-indigo-900/30 transition-all">
                                <tool.icon className="w-5 h-5 text-slate-600 dark:text-slate-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-400" />
                            </div>
                            <span className="font-semibold text-sm text-slate-800 dark:text-slate-200 group-hover:text-indigo-700 dark:group-hover:text-indigo-300">
                                {tool.label}
                            </span>
                            <span className="text-xs text-slate-500 dark:text-slate-500 mt-1">
                                {tool.desc}
                            </span>
                        </button>
                    ))}
                </div>

                <div className="mt-8 text-center">
                    <button
                        onClick={() => onSelectTool(ToolType.VIEW)}
                        className="text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 text-sm font-medium transition-colors"
                    >
                        {t('Cancel and just view')}
                    </button>
                </div>
            </div>
        </div>
    );
};
