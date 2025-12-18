import React from 'react';
import { Info, Shield, Zap, Globe, Heart } from 'lucide-react';

export const AboutTool: React.FC = () => {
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
        { name: "React", purpose: "User Interface" },
        { name: "TypeScript", purpose: "Type Safety" },
        { name: "PDF-lib", purpose: "PDF Manipulation" },
        { name: "Tailwind CSS", purpose: "Styling" },
        { name: "Vite", purpose: "Build Tool" }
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
                        PDF Gator is built using cutting-edge web technologies to deliver a fast, reliable, and secure experience:
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                        {techStack.map((tech, index) => (
                            <div
                                key={index}
                                className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-700/50 rounded-lg"
                            >
                                <div className="w-2 h-2 bg-indigo-600 dark:bg-indigo-400 rounded-full"></div>
                                <div>
                                    <div className="font-semibold text-slate-800 dark:text-slate-100 text-sm">{tech.name}</div>
                                    <div className="text-xs text-slate-500 dark:text-slate-400">{tech.purpose}</div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Version & Stats */}
            <div className="mb-10">
                <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100 mb-6">Version Information</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-5 text-center">
                        <div className="text-3xl font-bold text-indigo-600 dark:text-indigo-400 mb-1">v1.3.0</div>
                        <div className="text-sm text-slate-600 dark:text-slate-400">Current Version</div>
                    </div>
                    <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-5 text-center">
                        <div className="text-3xl font-bold text-indigo-600 dark:text-indigo-400 mb-1">10+</div>
                        <div className="text-sm text-slate-600 dark:text-slate-400">PDF Tools</div>
                    </div>
                    <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-5 text-center">
                        <div className="text-3xl font-bold text-indigo-600 dark:text-indigo-400 mb-1">100%</div>
                        <div className="text-sm text-slate-600 dark:text-slate-400">Client-Side</div>
                    </div>
                </div>
            </div>



            {/* License */}
            <div className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
                <p>© {new Date().getFullYear()} PDF Gator. Released under the MIT License.</p>
            </div>
        </div>
    );
};
