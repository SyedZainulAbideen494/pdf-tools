import React from 'react';
import { Shield, Lock, EyeOff, ServerOff, Zap, CheckCircle, ArrowRight, FileText, Share2, ShieldCheck, HelpCircle, Smartphone, Globe, Hash, Layout, Brain, AlertTriangle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ShareButtons } from '../ShareButtons';
import { ToolType } from '../../types';
import { ToolInitialHeader } from '../ToolInitialHeader';
import craniumLogo from '../../assets/CraniumIT.png';

interface PrivacyGuidesProps {
    onSelectTool?: (tool: ToolType) => void;
}

export const PrivacyGuides: React.FC<PrivacyGuidesProps> = ({ onSelectTool }) => {
    const { t } = useTranslation();

    const guides = [
        {
            id: 'merge-guide',
            toolId: ToolType.MERGE,
            title: t('privacy.guides.merge.title'),
            description: t('privacy.guides.merge.desc'),
            steps: [
                t('privacy.guides.merge.step1'),
                t('privacy.guides.merge.step2'),
                t('privacy.guides.merge.step3'),
                t('privacy.guides.merge.step4'),
                t('privacy.guides.merge.step5')
            ],
            icon: FileText,
            color: "text-indigo-600",
            bgColor: "bg-indigo-50"
        },
        {
            id: 'security-guide',
            toolId: ToolType.ENCRYPT,
            title: t('privacy.guides.security.title'),
            description: 'Protect multiple PDFs with passwords and permissions, or unlock them while preserving quality - all locally processed.',
            steps: [
                'Upload single or multiple PDF files (batch mode supported)',
                'Set user password (for opening) and owner password (for admin access)',
                'Configure permissions: printing, copying, modifying',
                'Owner password preserves quality when unlocking, user password ensures complete restriction removal',
                'Download protected/unlocked files individually or as ZIP'
            ],
            icon: Lock,
            color: "text-emerald-600",
            bgColor: "bg-emerald-50"
        },
        {
            id: 'signing-guide',
            toolId: ToolType.SIGN,
            title: t('privacy.guides.signing.title'),
            description: t('privacy.guides.signing.desc'),
            steps: [
                t('privacy.guides.signing.step1'),
                t('privacy.guides.signing.step2'),
                t('privacy.guides.signing.step3'),
                t('privacy.guides.signing.step4'),
                t('privacy.guides.signing.step5')
            ],
            icon: ShieldCheck,
            color: "text-sky-600",
            bgColor: "bg-sky-50"
        },
        {
            id: 'annotate-guide',
            toolId: ToolType.ANNOTATE,
            title: t('privacy.guides.annotate.title'),
            description: t('privacy.guides.annotate.desc'),
            steps: [
                t('privacy.guides.annotate.step1'),
                t('privacy.guides.annotate.step2'),
                t('privacy.guides.annotate.step3'),
                t('privacy.guides.annotate.step4'),
                t('privacy.guides.annotate.step5')
            ],
            icon: Zap,
            color: "text-orange-600",
            bgColor: "bg-orange-50"
        },
        {
            id: 'hash-guide',
            toolId: ToolType.HASH,
            title: t('privacy.guides.hash.title'),
            description: t('privacy.guides.hash.desc'),
            steps: [
                t('privacy.guides.hash.step1'),
                t('privacy.guides.hash.step2'),
                t('privacy.guides.hash.step3'),
                t('privacy.guides.hash.step4'),
                t('privacy.guides.hash.step5')
            ],
            icon: Hash,
            color: "text-emerald-500",
            bgColor: "bg-emerald-50/50"
        },
        {
            id: 'form-filler-guide',
            toolId: ToolType.FORM_FILLER,
            title: t('privacy.guides.form_filler.title'),
            description: t('privacy.guides.form_filler.desc'),
            steps: [
                t('privacy.guides.form_filler.step1'),
                t('privacy.guides.form_filler.step2'),
                t('privacy.guides.form_filler.step3'),
                t('privacy.guides.form_filler.step4'),
                t('privacy.guides.form_filler.step5')
            ],
            icon: Brain,
            color: "text-purple-600",
            bgColor: "bg-purple-50"
        },
        {
            id: 'steganography-guide',
            toolId: ToolType.STEGANOGRAPHY,
            title: 'Embed & Detect Hidden Data',
            description: 'Securely bury secret messages or analyze PDFs for hidden content. Both embedding and detection happen entirely in your browser.',
            steps: [
                'Select "Create" to embed data using EOF, Zero-width, or Whitespace methods',
                'Select "Extract" to analyze files for hidden content',
                'All processing (embedding & detection) occurs in browser memory',
                'No data ever leaves your device',
                'Perfect for secure communication channels'
            ],
            icon: EyeOff,
            color: "text-purple-600",
            bgColor: "bg-purple-50"
        },
        {
            id: 'reorganize-guide',
            toolId: ToolType.REORGANIZE,
            title: t('privacy.guides.reorganize.title'),
            description: t('privacy.guides.reorganize.desc'),
            steps: [
                t('privacy.guides.reorganize.step1'),
                t('privacy.guides.reorganize.step2'),
                t('privacy.guides.reorganize.step3'),
                t('privacy.guides.reorganize.step4'),
                t('privacy.guides.reorganize.step5')
            ],
            icon: Layout,
            color: "text-cyan-600",
            bgColor: "bg-cyan-50"
        },
        {
            id: 'ocr-guide',
            toolId: ToolType.OCR,
            title: t('OCR Text Extraction'),
            description: t('Extract text from scanned PDFs and images using advanced OCR technology. Supports multiple languages and formats.'),
            steps: [
                t('Upload scanned PDF or Image'),
                t('Select language and output format (Text, Word, HTML)'),
                t('Adjust engine settings for optimal accuracy'),
                t('Process securely in your browser'),
                t('Download extracted text')
            ],
            icon: FileText,
            color: "text-orange-600",
            bgColor: "bg-orange-50"
        },
        {
            id: 'corrupt-guide',
            toolId: ToolType.REPAIR,
            title: t('PDF Corruption Testing'),
            description: t('Intentionally damage PDFs to test repair tools and error handling capabilities. For development and QA purposes.'),
            steps: [
                t('Upload valid PDF files'),
                t('Select specific corruption types (Header, EOF, XRef, Streams)'),
                t('View predicted repairability and severity impact'),
                t('Generate damaged files locally'),
                t('Use to verify robustness of PDF viewers and repair tools')
            ],
            icon: AlertTriangle,
            color: "text-rose-600",
            bgColor: "bg-rose-50"
        }
    ];

    const principles = [
        {
            title: t('privacy.principles.zero_server.title'),
            desc: t('privacy.principles.zero_server.desc'),
            icon: ServerOff
        },
        {
            title: t('privacy.principles.isolation.title'),
            desc: t('privacy.principles.isolation.desc'),
            icon: EyeOff
        },
        {
            title: t('privacy.principles.offline.title'),
            desc: t('privacy.principles.offline.desc'),
            icon: Globe
        },
        {
            title: 'Docker Self-Hosting',
            desc: 'Deploy CraniumIT - PDF Tools on your own infrastructure using Docker. Complete control, air-gapped environments, and production-ready deployment in minutes.',
            icon: ServerOff
        }
    ];

    return (
        <div className="max-w-6xl mx-auto py-16 px-6 space-y-20">
            {/* Hero Section */}
            <div className="space-y-6">
                {/* CraniumIT - PDF Tools logo */}
                <div className="flex justify-center mb-6">
                    <img
                        src={craniumLogo}
                        alt="CraniumIT Logo"
                        className="h-32 w-auto object-contain drop-shadow-xl"
                    />
                </div>
                <ToolInitialHeader
                    title={t('privacy.title')}
                    subtitle={t('privacy.subtitle')}
                    icon={Shield}
                />
                <div className="flex justify-center -mt-8">
                    <ShareButtons title="CraniumIT - PDF Tools - Privacy First PDF Tools" />
                </div>
            </div>

            {/* Core Principles */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {principles.map((p, i) => (
                    <div key={i} className="bg-white dark:bg-slate-800 p-8 rounded-[2rem] border border-slate-100 dark:border-slate-700 shadow-sm hover:shadow-md transition-all">
                        <div className="w-12 h-12 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 rounded-2xl flex items-center justify-center mb-6">
                            <p.icon size={24} />
                        </div>
                        <h3 className="text-xl font-black text-slate-800 dark:text-white mb-3 tracking-tight">{p.title}</h3>
                        <p className="text-slate-500 dark:text-slate-400 font-medium leading-relaxed">{p.desc}</p>
                    </div>
                ))}
            </div>

            {/* PWA Highlighting Section */}
            <div className="bg-gradient-to-br from-indigo-500 to-purple-600 rounded-[3rem] p-1 2 text-white relative overflow-hidden">
                <div className="absolute top-0 right-0 p-12 opacity-10 rotate-12">
                    <Smartphone size={240} />
                </div>
                <div className="relative z-10 p-12 space-y-6 max-w-2xl">
                    <div className="px-4 py-1 bg-white/20 backdrop-blur-md rounded-full text-xs font-black uppercase tracking-widest inline-block mb-4">
                        {t('privacy.pwa.badge')}
                    </div>
                    <h2 className="text-4xl font-black tracking-tight leading-tight">{t('privacy.pwa.title')}</h2>
                    <p className="text-indigo-50 text-xl font-medium">
                        {t('privacy.pwa.desc')}
                    </p>
                    <div className="flex flex-wrap gap-4 pt-4">
                        <button
                            onClick={() => onSelectTool?.(ToolType.HELP)}
                            className="px-8 py-4 bg-white text-indigo-600 rounded-2xl font-black shadow-lg hover:scale-105 transition-all flex items-center gap-2"
                        >
                            <Zap size={20} /> {t('privacy.pwa.button')}
                        </button>
                    </div>
                </div>
            </div>

            {/* Docker Self-Hosting Section */}
            <div className="bg-white dark:bg-slate-800 rounded-[3rem] p-12 border border-slate-200 dark:border-slate-700 shadow-lg">
                <div className="flex items-start gap-6 mb-6">
                    <div className="p-4 bg-blue-50 dark:bg-blue-900/30 rounded-2xl">
                        <ServerOff size={32} className="text-blue-600 dark:text-blue-400" />
                    </div>
                    <div className="flex-1">
                        <div className="px-4 py-1 bg-blue-100 dark:bg-blue-900/30 rounded-full text-xs font-black uppercase tracking-widest inline-block mb-3 text-blue-600 dark:text-blue-400">
                            Ultimate Privacy
                        </div>
                        <h2 className="text-3xl font-black text-slate-800 dark:text-white mb-3 tracking-tight">
                            Deploy on Your Own Infrastructure
                        </h2>
                        <p className="text-slate-600 dark:text-slate-400 text-lg font-medium mb-6">
                            For organizations requiring maximum control and privacy, self-host CraniumIT - PDF Tools using Docker. Your data never leaves your network.
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                    <div className="bg-slate-50 dark:bg-slate-900 rounded-xl p-6 border border-slate-100 dark:border-slate-700">
                        <div className="text-2xl font-black text-blue-600 dark:text-blue-400 mb-2">100%</div>
                        <div className="text-sm font-bold text-slate-800 dark:text-white mb-1">Complete Control</div>
                        <div className="text-xs text-slate-600 dark:text-slate-400">Full ownership of your installation and data</div>
                    </div>
                    <div className="bg-slate-50 dark:bg-slate-900 rounded-xl p-6 border border-slate-100 dark:border-slate-700">
                        <div className="text-2xl font-black text-blue-600 dark:text-blue-400 mb-2">Air-Gapped</div>
                        <div className="text-sm font-bold text-slate-800 dark:text-white mb-1">Network Isolation</div>
                        <div className="text-xs text-slate-600 dark:text-slate-400">Works in completely isolated environments</div>
                    </div>
                    <div className="bg-slate-50 dark:bg-slate-900 rounded-xl p-6 border border-slate-100 dark:border-slate-700">
                        <div className="text-2xl font-black text-blue-600 dark:text-blue-400 mb-2">5 min</div>
                        <div className="text-sm font-bold text-slate-800 dark:text-white mb-1">Quick Setup</div>
                        <div className="text-xs text-slate-600 dark:text-slate-400">Production-ready in minutes</div>
                    </div>
                </div>

                <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 rounded-2xl p-6 border border-blue-100 dark:border-blue-800">
                    <h3 className="font-bold text-slate-800 dark:text-white mb-3 text-sm">Quick Start Guide</h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                        <div className="flex gap-3">
                            <div className="flex-shrink-0 w-6 h-6 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold">1</div>
                            <div>
                                <div className="font-bold text-slate-800 dark:text-white mb-1">Navigate to docker/</div>
                                <div className="text-slate-600 dark:text-slate-400">All files self-contained</div>
                            </div>
                        </div>
                        <div className="flex gap-3">
                            <div className="flex-shrink-0 w-6 h-6 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold">2</div>
                            <div>
                                <div className="font-bold text-slate-800 dark:text-white mb-1">Run deploy script</div>
                                <div className="text-slate-600 dark:text-slate-400">deploy.sh or deploy.bat</div>
                            </div>
                        </div>
                        <div className="flex gap-3">
                            <div className="flex-shrink-0 w-6 h-6 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold">3</div>
                            <div>
                                <div className="font-bold text-slate-800 dark:text-white mb-1">Access locally</div>
                                <div className="text-slate-600 dark:text-slate-400">localhost:8080</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* In-Depth Guides */}
            <div className="space-y-12">
                <div className="flex items-center gap-4">
                    <div className="h-0.5 flex-1 bg-slate-100 dark:bg-slate-800" />
                    <h2 className="text-2xl font-black text-slate-400 uppercase tracking-[0.2em] text-sm">{t('privacy.guides.step_by_step')}</h2>
                    <div className="h-0.5 flex-1 bg-slate-100 dark:bg-slate-800" />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {guides.map((guide) => (
                        <div key={guide.id} className="group bg-white dark:bg-slate-800 rounded-[2.5rem] border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col shadow-sm hover:shadow-2xl transition-all duration-500">
                            <div className={`p-8 ${guide.bgColor} border-b border-slate-100 dark:border-slate-700`}>
                                <div className={`w-14 h-14 bg-white dark:bg-slate-900 rounded-2xl flex items-center justify-center mb-6 shadow-sm group-hover:scale-110 transition-transform duration-300 ${guide.color}`}>
                                    <guide.icon size={28} />
                                </div>
                                <h3 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight leading-tight mb-3">
                                    {guide.title}
                                </h3>
                                <p className="text-slate-600 dark:text-slate-400 text-sm font-medium leading-relaxed">
                                    {guide.description}
                                </p>
                            </div>
                            <div className="p-8 flex-1 flex flex-col justify-between">
                                <ul className="space-y-4">
                                    {guide.steps.map((step, si) => (
                                        <li key={si} className="flex gap-3 text-sm font-bold text-slate-500 dark:text-slate-400">
                                            <CheckCircle size={16} className="text-emerald-500 shrink-0 mt-0.5" />
                                            <span>{step}</span>
                                        </li>
                                    ))}
                                </ul>
                                <button
                                    onClick={() => onSelectTool?.(guide.toolId)}
                                    className="mt-10 px-6 py-3 bg-slate-50 dark:bg-slate-900 rounded-2xl text-slate-700 dark:text-slate-200 font-black text-sm flex items-center justify-center gap-2 group-hover:bg-indigo-600 group-hover:text-white transition-all"
                                >
                                    {t('privacy.guides.try_tool')} <ArrowRight size={16} />
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Trust Footer */}
            <div className="bg-indigo-600 rounded-[3rem] p-12 text-center text-white space-y-6 shadow-2xl shadow-indigo-600/20 relative overflow-hidden">
                <div className="absolute -bottom-12 -left-12 opacity-10">
                    <HelpCircle size={240} />
                </div>
                <div className="relative z-10">
                    <div className="flex justify-center mb-6">
                        <HelpCircle size={48} className="opacity-50" />
                    </div>
                    <h2 className="text-3xl font-black tracking-tight">{t('privacy.trust.title')}</h2>
                    <p className="text-indigo-100 text-lg font-medium max-w-2xl mx-auto">
                        {t('privacy.trust.desc')}
                    </p>
                    <div className="flex justify-center gap-4 pt-8">
                        <a
                            href="https://github.com/zafrullakhan001/pdf-tools"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-8 py-4 bg-white text-indigo-600 rounded-2xl font-black shadow-lg hover:scale-105 transition-all flex items-center gap-2"
                        >
                            {t('privacy.trust.button')}
                        </a>
                    </div>
                </div>
            </div>
        </div>
    );
};
