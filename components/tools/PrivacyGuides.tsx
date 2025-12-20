import React from 'react';
import { Shield, Lock, EyeOff, ServerOff, Zap, CheckCircle, ArrowRight, FileText, Share2, ShieldCheck, HelpCircle } from 'lucide-react';
import { ShareButtons } from '../ShareButtons';

export const PrivacyGuides: React.FC = () => {
    const guides = [
        {
            id: 'merge-guide',
            title: "How to Merge PDFs Privately",
            description: "Traditional online tools upload your sensitive documents to their servers. Learn how PDF Gator keeps your files local.",
            steps: [
                "Select 'Merge PDF' from the sidebar.",
                "Drag and drop your PDF files. Processing starts immediately.",
                "Rearrange pages as needed—all data stays in your RAM.",
                "Click 'Merge' and download your new file instantly.",
                "Close the tab: all temporary data is wiped from your browser memory."
            ],
            icon: FileText,
            color: "text-indigo-600",
            bgColor: "bg-indigo-50"
        },
        {
            id: 'security-guide',
            title: "Securing Documents without Server Risk",
            description: "Adding passwords often means sharing that password with a web service. With us, encryption happens on your CPU.",
            steps: [
                "Navigate to 'PDF Security'.",
                "Set your master password for encryption.",
                "Choose restrictions (Printing, Copying, Editing).",
                "Apply the lock—the encrypted PDF is generated in-browser.",
                "Your password never touches a network cable."
            ],
            icon: Lock,
            color: "text-emerald-600",
            bgColor: "bg-emerald-50"
        },
        {
            id: 'signing-guide',
            title: "Private Digital Signatures",
            description: "Signing contracts shouldn't involve uploading them to a third-party cloud. Keep your identity and documents local.",
            steps: [
                "Use the 'Sign & Verify' tool.",
                "Draw or upload your signature.",
                "Place it on the document using our offline viewer.",
                "The signature is embedded into the PDF structure locally.",
                "Download the signed copy—integrity guaranteed without cloud storage."
            ],
            icon: ShieldCheck,
            color: "text-sky-600",
            bgColor: "bg-sky-50"
        }
    ];

    const principles = [
        {
            title: "Zero-Server Policy",
            desc: "Files are never uploaded. We use WebAssembly to process PDFs locally.",
            icon: ServerOff
        },
        {
            title: "Browser Isolation",
            desc: "Each session is isolated. Once you refresh or close, all data is gone.",
            icon: EyeOff
        },
        {
            title: "Speed via Locality",
            desc: "No upload/download lag. Processing speed depends on your device, not your internet.",
            icon: Zap
        }
    ];

    return (
        <div className="max-w-6xl mx-auto py-16 px-6 space-y-20">
            {/* Hero Section */}
            <div className="text-center space-y-6">
                <div className="flex justify-center">
                    <div className="p-4 bg-emerald-100 dark:bg-emerald-900/30 rounded-3xl text-emerald-600 dark:text-emerald-400 shadow-inner">
                        <Shield size={48} />
                    </div>
                </div>
                <h1 className="text-5xl font-black text-slate-800 dark:text-slate-100 tracking-tight">100% Private PDF Guides</h1>
                <p className="text-slate-500 dark:text-slate-400 text-xl font-medium max-w-3xl mx-auto">
                    Stop compromising your privacy. Learn how to manage your most sensitive
                    documents without ever sending them to a server.
                </p>
                <div className="flex justify-center pt-4">
                    <ShareButtons title="PDF Gator - Privacy First PDF Tools" />
                </div>
            </div>

            {/* Core Principles */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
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

            {/* In-Depth Guides */}
            <div className="space-y-12">
                <div className="flex items-center gap-4">
                    <div className="h-0.5 flex-1 bg-slate-100 dark:bg-slate-800" />
                    <h2 className="text-2xl font-black text-slate-400 uppercase tracking-[0.2em] text-sm">Step-by-Step Security</h2>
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
                                <button className="mt-10 px-6 py-3 bg-slate-50 dark:bg-slate-900 rounded-2xl text-slate-700 dark:text-slate-200 font-black text-sm flex items-center justify-center gap-2 group-hover:bg-indigo-600 group-hover:text-white transition-all">
                                    Try this Tool <ArrowRight size={16} />
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Trust Footer */}
            <div className="bg-indigo-600 rounded-[3rem] p-12 text-center text-white space-y-6 shadow-2xl shadow-indigo-600/20">
                <div className="flex justify-center">
                    <HelpCircle size={48} className="opacity-50" />
                </div>
                <h2 className="text-3xl font-black tracking-tight">Need a custom private solution?</h2>
                <p className="text-indigo-100 text-lg font-medium max-w-2xl mx-auto">
                    PDF Gator is open-source. For enterprise deployments or high-sensitivity
                    environments, you can host your own instance within your own intranet.
                </p>
                <div className="flex justify-center gap-4 pt-4">
                    <button className="px-8 py-4 bg-white text-indigo-600 rounded-2xl font-black shadow-lg hover:scale-105 transition-all">
                        View source on GitHub
                    </button>
                </div>
            </div>
        </div>
    );
};
