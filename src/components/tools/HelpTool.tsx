import React from 'react';
import { HelpCircle, Shield, Zap, FileText, Download, Upload, Lock, Smartphone, Monitor, DownloadCloud, Hash as HashIcon, ShieldCheck, Globe } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ToolType } from '../../types';
import { ToolInitialHeader } from '../ToolInitialHeader';
import { useBranding } from '../../contexts/BrandingContext';

interface HelpToolProps {
    onSelectTool?: (tool: ToolType) => void;
}

export const HelpTool: React.FC<HelpToolProps> = ({ onSelectTool }) => {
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
            question: "What's the difference between Owner and User passwords?",
            answer: "Owner password provides full administrative access and preserves PDF quality when unlocking. User password is for opening the PDF and forces rasterization when unlocking to ensure all restrictions are removed. Use owner password for best quality.",
            icon: Lock
        },
        {
            question: "Can I protect multiple PDFs at once?",
            answer: "Yes! Batch mode allows you to protect or unlock multiple PDFs simultaneously. You can download them individually or as a single ZIP file for convenience.",
            icon: Download
        },
        {
            question: "How does Steganography work?",
            answer: "Our tool allows you to both EMBED secret messages/files using advanced methods (EOF Injection, Zero-width characters) and DETECT hidden content. All processing is done locally in your browser for maximum privacy.",
            icon: Shield
        }
    ];

    const features = [
        { name: t('PDF Viewer & Signer'), desc: t('View, zoom & print'), id: ToolType.VIEW },
        { name: t('Merge PDF'), desc: t('Combine multiple files'), id: ToolType.MERGE },
        { name: t('Compress PDF'), desc: t('Reduce file size'), id: ToolType.COMPRESS },
        { name: t('Split PDF'), desc: t('Extract specific pages'), id: ToolType.SPLIT },
        { name: t('Rotate PDF'), desc: t('Fix page orientation'), id: ToolType.ROTATE },
        { name: t('Watermark'), desc: t('Add stamps or text'), id: ToolType.WATERMARK },
        { name: t('Page Numbers'), desc: t('Add numbering'), id: ToolType.NUMBER_PAGES },
        { name: t('Protect & Unlock'), desc: t('Secure or unprotect'), id: ToolType.ENCRYPT },
        { name: t('Metadata & Info'), desc: t('Edit file properties'), id: ToolType.METADATA },
        { name: t('Annotate'), desc: t('Draw, Text & Shapes'), id: ToolType.ANNOTATE },
        { name: t('Cert Sign and Verify'), desc: t('Digital & e-Signatures'), id: ToolType.SIGN },
        { name: t('Generate Hash'), desc: t('Verify file integrity'), id: ToolType.HASH },
        { name: t('Convert'), desc: t('To/From PDF formats'), id: ToolType.CONVERT },
        { name: t('Automated Form Filler'), desc: t('AI-Powered Bulk Fill'), id: ToolType.FORM_FILLER },
        { name: t('Reorganize PDF'), desc: t('Rearrange page order'), id: ToolType.REORGANIZE },
        { name: t('Steganography Suite'), desc: t('Embed & Detect hidden data'), id: ToolType.STEGANOGRAPHY },
        { name: t('OCR PDF'), desc: t('To Text, Word & HTML'), id: ToolType.OCR },
        { name: t('Corrupt PDF'), desc: t('Damage for testing'), id: ToolType.REPAIR }
    ];

    return (
        <div className="max-w-4xl mx-auto py-16 px-6">
            {/* PDFZaf - PDF Tools logo */}
            <div className="flex justify-center mb-6">
                <img
                    src={logoUrl}
                    alt={`${branding.shortName} Logo`}
                    className="h-32 w-auto object-contain drop-shadow-xl"
                />
            </div>
            {/* Header */}
            <ToolInitialHeader
                title={t('help.title')}
                subtitle={t('help.subtitle')}
                icon={HelpCircle}
                shareTitle={`${t("Help & Support Title")} | ${branding.appName}`}
            />

            {/* Quick Start Guide */}
            <div className="mb-10 bg-gradient-to-br from-indigo-50 to-blue-50 dark:from-indigo-900/20 dark:to-blue-900/20 rounded-2xl p-6 border border-indigo-100 dark:border-indigo-800">
                <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 mb-4 flex items-center gap-2">
                    <Zap size={24} className="text-indigo-600 dark:text-indigo-400" />
                    {t('help.quick_start.title')}
                </h2>
                <ol className="space-y-3 text-slate-700 dark:text-slate-300">
                    <li className="flex gap-3">
                        <span className="font-bold text-indigo-600 dark:text-indigo-400 min-w-[24px]">1.</span>
                        <span>{t('help.quick_start.step1')}</span>
                    </li>
                    <li className="flex gap-3">
                        <span className="font-bold text-indigo-600 min-w-[24px]">2.</span>
                        <span>{t('help.quick_start.step2')}</span>
                    </li>
                    <li className="flex gap-3">
                        <span className="font-bold text-indigo-600 min-w-[24px]">3.</span>
                        <span>{t('help.quick_start.step3')}</span>
                    </li>
                    <li className="flex gap-3">
                        <span className="font-bold text-indigo-600 min-w-[24px]">4.</span>
                        <span>{t('help.quick_start.step4')}</span>
                    </li>
                    <li className="flex gap-3">
                        <span className="font-bold text-indigo-600 min-w-[24px]">5.</span>
                        <span>{t('help.quick_start.step5')}</span>
                    </li>
                </ol>
            </div>

            {/* PWA Section */}
            <div className="mb-10 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-8 overflow-hidden relative">
                <div className="absolute top-0 right-0 p-8 opacity-5">
                    <DownloadCloud size={160} />
                </div>
                <h2 className="text-2xl font-black text-slate-800 dark:text-slate-100 mb-6 flex items-center gap-3">
                    <Smartphone className="text-indigo-600" />
                    {t('help.pwa.title')}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 relative z-10">
                    <div className="space-y-4">
                        <div className="flex items-center gap-3">
                            <Monitor size={20} className="text-slate-400" />
                            <h3 className="font-bold text-slate-800 dark:text-white">{t('help.pwa.desktop.title')}</h3>
                        </div>
                        <ul className="text-sm text-slate-600 dark:text-slate-400 space-y-2 list-disc pl-5">
                            <li>{t('help.pwa.desktop.step1')}</li>
                            <li>{t('help.pwa.desktop.step2')}</li>
                            <li>{t('help.pwa.desktop.step3')}</li>
                        </ul>
                    </div>
                    <div className="space-y-4">
                        <div className="flex items-center gap-3">
                            <Smartphone size={20} className="text-slate-400" />
                            <h3 className="font-bold text-slate-800 dark:text-white">{t('help.pwa.mobile.title')}</h3>
                        </div>
                        <ul className="text-sm text-slate-600 dark:text-slate-400 space-y-2 list-disc pl-5">
                            <li>{t('help.pwa.mobile.step1')}</li>
                            <li>{t('help.pwa.mobile.step2')}</li>
                        </ul>
                    </div>
                    <div className="md:col-span-2 pt-4 border-t border-slate-100 dark:border-slate-700">
                        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                            <span className="text-emerald-500 font-bold">{t('help.pwa.why.title')}</span> {t('help.pwa.why.desc')}
                        </p>
                    </div>
                </div>
            </div>

            {/* Docker Deployment Section */}
            <div className="mb-10 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-8 overflow-hidden relative">
                <div className="absolute top-0 right-0 p-8 opacity-5">
                    <Globe size={160} />
                </div>
                <h2 className="text-2xl font-black text-slate-800 dark:text-slate-100 mb-6 flex items-center gap-3">
                    <Globe className="text-indigo-600" />
                    Docker Deployment (Self-Hosting)
                </h2>
                <div className="relative z-10 space-y-4">
                    <p className="text-slate-600 dark:text-slate-400">
                        Want to run PDFZaf - PDF Tools on your own server? Deploy it using Docker for a fully self-contained, production-ready installation.
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-3">
                            <h3 className="font-bold text-slate-800 dark:text-white">Quick Start</h3>
                            <ol className="text-sm text-slate-600 dark:text-slate-400 space-y-2 list-decimal pl-5">
                                <li>Navigate to the <code className="bg-slate-100 dark:bg-slate-700 px-2 py-1 rounded">docker/</code> folder</li>
                                <li>Run <code className="bg-slate-100 dark:bg-slate-700 px-2 py-1 rounded">deploy.sh</code> (Linux/Mac) or <code className="bg-slate-100 dark:bg-slate-700 px-2 py-1 rounded">deploy.bat</code> (Windows)</li>
                                <li>Access at <code className="bg-slate-100 dark:bg-slate-700 px-2 py-1 rounded">http://localhost:8080</code></li>
                            </ol>
                        </div>
                        <div className="space-y-3">
                            <h3 className="font-bold text-slate-800 dark:text-white">Key Features</h3>
                            <ul className="text-sm text-slate-600 dark:text-slate-400 space-y-2 list-disc pl-5">
                                <li>Self-contained deployment (all files in docker/ folder)</li>
                                <li>Production-ready with Nginx web server</li>
                                <li>~100-150 MB optimized image size</li>
                                <li>Auto-restart, health checks, security headers</li>
                                <li>Works on any Docker-enabled machine</li>
                            </ul>
                        </div>
                    </div>
                    <div className="pt-4 border-t border-slate-100 dark:border-slate-700">
                        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                            <span className="text-emerald-500 font-bold">Why Docker?</span> Perfect for organizations wanting complete control, air-gapped environments, or custom deployments on internal servers.
                        </p>
                    </div>
                </div>
            </div>

            {/* Available Features */}
            <div className="mb-10">
                <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100 mb-6">{t('help.features.title')}</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {features.map((feature, index) => (
                        <button
                            key={index}
                            onClick={() => onSelectTool?.(feature.id)}
                            className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-4 hover:shadow-md hover:border-indigo-300 dark:hover:border-indigo-700 transition-all text-left group"
                        >
                            <h3 className="font-semibold text-slate-800 dark:text-slate-100 mb-1 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 flex items-center justify-between">
                                {feature.name}
                                <span className="opacity-0 group-hover:opacity-100 transition-opacity"><Zap size={14} /></span>
                            </h3>
                            <p className="text-sm text-slate-600 dark:text-slate-400">{feature.desc}</p>
                        </button>
                    ))}
                </div>
            </div>

            {/* FAQs */}
            <div>
                <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100 mb-6">{t('help.faqs.title')}</h2>
                <div className="space-y-4">
                    {faqs.map((faq, index) => (
                        <div
                            key={index}
                            className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-5 hover:border-indigo-200 dark:hover:border-indigo-700 transition-colors"
                        >
                            <div className="flex items-start gap-4">
                                <div className="p-2 bg-indigo-50 dark:bg-indigo-900/30 rounded-lg flex-shrink-0">
                                    <faq.icon size={20} className="text-indigo-600 dark:text-indigo-400" />
                                </div>
                                <div className="flex-1">
                                    <h3 className="font-semibold text-slate-800 dark:text-slate-100 mb-2">{faq.question}</h3>
                                    <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">{faq.answer}</p>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>


        </div>
    );
};
