import React from 'react';
import { Info, Shield, Zap, Globe, Heart, Smartphone, Download } from 'lucide-react';
import { ToolType } from '../../types';
import { GoogleAd } from '../GoogleAd';

interface AboutToolProps {
    onSelectTool?: (tool: ToolType) => void;
}

export const AboutTool: React.FC<AboutToolProps> = ({ onSelectTool }) => {
    const features = [
        {
            icon: Shield,
            title: "100% Private & Secure",
            description: "All PDF processing happens locally in your browser. Your files never leave your device, ensuring complete privacy and security."
        },
        {
            icon: Zap,
            title: "Lightning Fast",
            description: "No server uploads or downloads means instant processing. Work with your PDFs at the speed of your device."
        },
        {
            icon: Globe,
            title: "Works Offline",
            description: "Once loaded, PDF Gator works completely offline. No internet connection required for processing your documents."
        },
        {
            icon: Heart,
            title: "Free & Open Source",
            description: "PDF Gator is completely free to use with no hidden costs, ads, or premium features. Built with love for the community."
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
        { name: "Workbox 7.3", purpose: "Offline PWA" }
    ];

    return (
        <div className="max-w-4xl mx-auto py-16 px-6">
            {/* Header */}
            <div className="text-center space-y-4 mb-16">
                <div className="flex justify-center">
                    <div className="p-4 bg-indigo-100 dark:bg-indigo-900/30 rounded-2xl text-indigo-600 dark:text-indigo-400 shadow-inner">
                        <Info size={40} />
                    </div>
                </div>
                <h1 className="text-4xl font-black text-slate-800 dark:text-slate-100 tracking-tight">About PDF Gator</h1>
                <p className="text-slate-500 dark:text-slate-400 text-lg font-medium max-w-2xl mx-auto">
                    A powerful, privacy-first PDF toolkit that runs entirely in your browser.
                </p>
            </div>

            {/* PWA Promotion */}
            <div className="mb-10 bg-indigo-600 rounded-[2rem] p-8 text-white flex flex-col md:flex-row items-center gap-8 shadow-xl shadow-indigo-600/20">
                <div className="bg-white/10 p-6 rounded-[1.5rem] backdrop-blur-sm">
                    <Smartphone size={48} />
                </div>
                <div className="flex-1 text-center md:text-left">
                    <h2 className="text-2xl font-black mb-2">Install PDF Gator as an App</h2>
                    <p className="text-indigo-100 font-medium mb-4">
                        Enjoy a faster, standalone experience with offline access by installing our Progressive Web App.
                    </p>
                    <button
                        onClick={() => onSelectTool?.(ToolType.HELP)}
                        className="px-6 py-2 bg-white text-indigo-600 rounded-xl font-bold text-sm hover:bg-indigo-50 transition-colors flex items-center gap-2 mx-auto md:mx-0"
                    >
                        <Download size={16} /> Learn How to Install
                    </button>
                </div>
            </div>

            {/* Key Features */}
            <div className="mb-10">
                <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100 mb-6">Why PDF Gator?</h2>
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
                <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100 mb-6">Built With Modern Technology</h2>
                <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-6">
                    <p className="text-slate-600 dark:text-slate-400 mb-4">
                        PDF Gator is built using cutting-edge, enterprise-grade web technologies:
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

            {/* Version & Stats */}
            <div className="mb-10">
                <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100 mb-6">Release Information</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-5 text-center shadow-sm">
                        <div className="text-3xl font-black text-indigo-600 dark:text-indigo-400 mb-1">v1.2.0</div>
                        <div className="text-xs font-black uppercase tracking-widest text-slate-400">PWA Build</div>
                    </div>
                    <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-5 text-center shadow-sm">
                        <div className="text-3xl font-black text-indigo-600 dark:text-indigo-400 mb-1">20+</div>
                        <div className="text-xs font-black uppercase tracking-widest text-slate-400">PDF Engines</div>
                    </div>
                    <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-5 text-center shadow-sm">
                        <div className="text-3xl font-black text-indigo-600 dark:text-indigo-400 mb-1">100%</div>
                        <div className="text-xs font-black uppercase tracking-widest text-slate-400">Privacy Kept</div>
                    </div>
                </div>
            </div>



            {/* License */}
            <div className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
                <p>© {new Date().getFullYear()} PDF Gator. Released under the MIT License.</p>
            </div>

            {import.meta.env.VITE_GOOGLE_ADSENSE_SLOT_FOOTER && (
                <div className="mt-12 pt-8 border-t border-slate-100 dark:border-slate-800">
                    <GoogleAd slot={import.meta.env.VITE_GOOGLE_ADSENSE_SLOT_FOOTER} format="horizontal" />
                </div>
            )}
        </div>
    );
};
