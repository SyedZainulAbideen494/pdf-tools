import React from 'react';
import { Info, Shield, Zap, Globe, Heart, Smartphone, Download, EyeOff, FileText, AlertTriangle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ToolType } from '../../types';
import { GoogleAd } from '../GoogleAd';
import { ToolInitialHeader } from '../ToolInitialHeader';
import { useBranding } from '../../contexts/BrandingContext';

interface AboutToolProps {
    onSelectTool?: (tool: ToolType) => void;
}

export const AboutTool: React.FC<AboutToolProps> = ({ onSelectTool }) => {
    const { t } = useTranslation();
    const { logoUrl, branding } = useBranding();

    const features = [
        {
            icon: Shield,
            title: t('about.features.secure.title'),
            description: t('about.features.secure.desc')
        },
        {
            icon: Zap,
            title: t('about.features.fast.title'),
            description: t('about.features.fast.desc')
        },
        {
            icon: Globe,
            title: t('about.features.offline.title'),
            description: t('about.features.offline.desc')
        },
        {
            icon: Heart,
            title: t('about.features.free.title'),
            description: t('about.features.free.desc')
        },
        {
            icon: Shield,
            title: "Advanced PDF Security",
            description: "Protect PDFs with owner/user passwords, batch mode support, and quality-preserving unlock. Now with improved permission controls."
        },
        {
            icon: EyeOff,
            title: "Steganography Suite",
            description: "Embed hidden messages or files using advanced techniques (EOF, Zero-width, Whitespace) and detect suspicious content - all locally."
        },
        {
            icon: Zap,
            title: "AI Automation",
            description: "Smart form filling capabilities."
        },
        {
            icon: FileText,
            title: "OCR Capabilities",
            description: "Extract text from images and scanned PDFs with high accuracy. Integrated into rotation tool for on-the-fly corrections."
        },
        {
            icon: AlertTriangle,
            title: "Corruption Testing",
            description: "Intentionally corrupt PDFs to test repair resilience. Simulate header errors, truncated files, and XRef damage for QA."
        },
        {
            icon: Download,
            title: "Docker Deployment",
            description: "Self-host on your own infrastructure with Docker. Production-ready, fully containerized deployment with Nginx, health checks, and optimized build (~100-150 MB)."
        }
    ];

    const techStack = [
        { name: "React 19.2", purpose: "User Interface" },
        { name: "TypeScript 5.8", purpose: "Strict Typing" },
        { name: "@cantoo/pdf-lib 2.5", purpose: "PDF Manipulation" },
        { name: "PDF.js 4.10", purpose: "PDF Rendering" },
        { name: "Vite 6.2", purpose: "Modern Build Tool" },
        { name: "Node Forge 1.3", purpose: "Crypto Operations" },
        { name: "Tailwind CSS 3.4", purpose: "Responsive Design" },
        { name: "Lucide 0.561", purpose: "Iconography" },
        { name: "Workbox 7.3", purpose: "Offline PWA" },
        { name: "OpenRouter AI", purpose: "Smart Filling" }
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
                title={t('about.title')}
                subtitle={t('about.subtitle')}
                icon={Info}
                shareTitle={`${t("About PDFZaf - PDF Tools Title")} | ${branding.appName}`}
            />

            {/* PWA Promotion */}
            <div className="mb-10 bg-indigo-600 rounded-[2rem] p-8 text-white flex flex-col md:flex-row items-center gap-8 shadow-xl shadow-indigo-600/20">
                <div className="bg-white/10 p-6 rounded-[1.5rem] backdrop-blur-sm">
                    <Smartphone size={48} />
                </div>
                <div className="flex-1 text-center md:text-left">
                    <h2 className="text-2xl font-black mb-2">{t('about.pwa.title')}</h2>
                    <p className="text-indigo-100 font-medium mb-4">
                        {t('about.pwa.desc')}
                    </p>
                    <button
                        onClick={() => onSelectTool?.(ToolType.HELP)}
                        className="px-6 py-2 bg-white text-indigo-600 rounded-xl font-bold text-sm hover:bg-indigo-50 transition-colors flex items-center gap-2 mx-auto md:mx-0"
                    >
                        <Download size={16} /> {t('about.pwa.button')}
                    </button>
                </div>
            </div>

            {/* Key Features */}
            <div className="mb-10">
                <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100 mb-6">{t('about.features.title')}</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {features.map((feature, index) => (
                        <div
                            key={index}
                            className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-6 hover:shadow-lg transition-shadow"
                        >
                            <div className="flex items-start gap-4">
                                <div className="p-3 bg-indigo-50 dark:bg-indigo-900/30 rounded-lg flex-shrink-0">
                                    <feature.icon size={24} className="text-indigo-600 dark:text-indigo-400" />
                                </div>
                                <div>
                                    <h3 className="font-bold text-slate-800 dark:text-slate-100 mb-2">{feature.title}</h3>
                                    <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">{feature.description}</p>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Technology Stack */}
            <div className="mb-10">
                <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100 mb-6">{t('about.tech.title')}</h2>
                <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-6">
                    <p className="text-slate-600 dark:text-slate-400 mb-4">
                        {t('about.tech.desc')}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                        {techStack.map((tech, index) => (
                            <div
                                key={index}
                                className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-700/50 rounded-lg border border-slate-100 dark:border-slate-600/50"
                            >
                                <div className="w-2 h-2 bg-indigo-600 dark:bg-indigo-400 rounded-full"></div>
                                <div>
                                    <div className="font-black text-slate-800 dark:text-slate-100 text-xs tracking-tight">{tech.name}</div>
                                    <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{tech.purpose}</div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Docker Deployment */}
            <div className="mb-10">
                <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100 mb-6">Docker Deployment</h2>
                <div className="bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 border border-blue-100 dark:border-blue-800 rounded-xl p-6">
                    <div className="flex items-start gap-4 mb-4">
                        <div className="p-3 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
                            <Globe size={24} className="text-blue-600 dark:text-blue-400" />
                        </div>
                        <div className="flex-1">
                            <h3 className="font-bold text-slate-800 dark:text-slate-100 mb-2">Self-Host PDFZaf - PDF Tools</h3>
                            <p className="text-slate-600 dark:text-slate-400 text-sm mb-4">
                                Deploy PDFZaf - PDF Tools on your own infrastructure for complete control and privacy. Perfect for organizations, air-gapped environments, or custom deployments.
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-4">
                        <div className="bg-white dark:bg-slate-800 rounded-lg p-4 border border-slate-200 dark:border-slate-700">
                            <h4 className="font-bold text-slate-800 dark:text-slate-100 mb-3 text-sm">Quick Start</h4>
                            <div className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
                                <div className="flex items-start gap-2">
                                    <span className="font-bold text-blue-600 dark:text-blue-400 min-w-[16px]">1.</span>
                                    <span>Navigate to <code className="bg-slate-100 dark:bg-slate-700 px-1 py-0.5 rounded text-xs">docker/</code> folder</span>
                                </div>
                                <div className="flex items-start gap-2">
                                    <span className="font-bold text-blue-600 dark:text-blue-400 min-w-[16px]">2.</span>
                                    <span>Run <code className="bg-slate-100 dark:bg-slate-700 px-1 py-0.5 rounded text-xs">deploy.sh</code> or <code className="bg-slate-100 dark:bg-slate-700 px-1 py-0.5 rounded text-xs">deploy.bat</code></span>
                                </div>
                                <div className="flex items-start gap-2">
                                    <span className="font-bold text-blue-600 dark:text-blue-400 min-w-[16px]">3.</span>
                                    <span>Access at <code className="bg-slate-100 dark:bg-slate-700 px-1 py-0.5 rounded text-xs">http://localhost:8080</code></span>
                                </div>
                            </div>
                        </div>

                        <div className="bg-white dark:bg-slate-800 rounded-lg p-4 border border-slate-200 dark:border-slate-700">
                            <h4 className="font-bold text-slate-800 dark:text-slate-100 mb-3 text-sm">Features</h4>
                            <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                                <li className="flex items-center gap-2">
                                    <div className="w-1.5 h-1.5 bg-green-500 rounded-full"></div>
                                    <span>Multi-stage optimized build</span>
                                </li>
                                <li className="flex items-center gap-2">
                                    <div className="w-1.5 h-1.5 bg-green-500 rounded-full"></div>
                                    <span>Production-ready Nginx server</span>
                                </li>
                                <li className="flex items-center gap-2">
                                    <div className="w-1.5 h-1.5 bg-green-500 rounded-full"></div>
                                    <span>Auto-restart & health checks</span>
                                </li>
                                <li className="flex items-center gap-2">
                                    <div className="w-1.5 h-1.5 bg-green-500 rounded-full"></div>
                                    <span>Security headers included</span>
                                </li>
                                <li className="flex items-center gap-2">
                                    <div className="w-1.5 h-1.5 bg-green-500 rounded-full"></div>
                                    <span>~100-150 MB image size</span>
                                </li>
                            </ul>
                        </div>
                    </div>

                    <div className="bg-white/50 dark:bg-slate-800/50 rounded-lg p-3 border border-slate-200 dark:border-slate-700">
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                            <span className="font-bold text-blue-600 dark:text-blue-400">💡 Deployment Options:</span> Local testing, staging servers, production environments, Kubernetes, Docker Swarm, or any Docker-enabled infrastructure.
                        </p>
                    </div>
                </div>
            </div>

            {/* Version & Stats */}
            <div className="mb-10">
                <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100 mb-6">{t('about.release.title')}</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-5 text-center shadow-sm">
                        <div className="text-3xl font-black text-indigo-600 dark:text-indigo-400 mb-1">{t('about.release.v1')}</div>
                        <div className="text-xs font-black uppercase tracking-widest text-slate-400">{t('about.release.v1_desc')}</div>
                    </div>
                    <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-5 text-center shadow-sm">
                        <div className="text-3xl font-black text-indigo-600 dark:text-indigo-400 mb-1">{t('about.release.engines')}</div>
                        <div className="text-xs font-black uppercase tracking-widest text-slate-400">{t('about.release.engines_desc')}</div>
                    </div>
                    <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-5 text-center shadow-sm">
                        <div className="text-3xl font-black text-indigo-600 dark:text-indigo-400 mb-1">{t('about.release.privacy')}</div>
                        <div className="text-xs font-black uppercase tracking-widest text-slate-400">{t('about.release.privacy_desc')}</div>
                    </div>
                </div>
            </div>



            {/* License */}
            <div className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
                <p>{t('about.license', { year: new Date().getFullYear() })}</p>
            </div>

            {import.meta.env.VITE_GOOGLE_ADSENSE_SLOT_FOOTER && (
                <div className="mt-12 pt-8 border-t border-slate-100 dark:border-slate-800">
                    <GoogleAd slot={import.meta.env.VITE_GOOGLE_ADSENSE_SLOT_FOOTER} format="horizontal" />
                </div>
            )}
        </div>
    );
};
