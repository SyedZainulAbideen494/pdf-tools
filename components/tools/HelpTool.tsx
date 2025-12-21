import React from 'react';
import { HelpCircle, Shield, Zap, FileText, Download, Upload, Lock, Smartphone, Monitor, DownloadCloud, Hash as HashIcon, ShieldCheck } from 'lucide-react';
import { ToolType } from '../../types';

interface HelpToolProps {
    onSelectTool?: (tool: ToolType) => void;
}

export const HelpTool: React.FC<HelpToolProps> = ({ onSelectTool }) => {
    const faqs = [
        {
            question: "Is my data safe?",
            answer: "Absolutely! All PDF processing happens entirely in your browser. Your files never leave your device and are not uploaded to any server.",
            icon: Shield
        },
        {
            question: "How do I merge PDFs?",
            answer: "Select 'Merge PDF' from the sidebar, upload multiple PDF files, arrange them in your desired order by dragging, and click 'Merge PDFs' to combine them into a single file.",
            icon: FileText
        },
        {
            question: "Can I compress large PDFs?",
            answer: "Yes! Use the 'Compress PDF' tool to reduce file size. Choose from different compression levels (Lossless, Medium, High) based on your quality requirements.",
            icon: Zap
        },
        {
            question: "How do I protect my PDF?",
            answer: "Use the 'Protect PDF' tool to add password encryption and set permissions like printing, copying, or editing restrictions.",
            icon: Lock
        },
        {
            question: "What file formats are supported?",
            answer: "PDF Gator works exclusively with PDF files. You can convert PDFs to Word or HTML using the 'PDF to Word/HTML' tool.",
            icon: Download
        },
        {
            question: "Is there a file size limit?",
            answer: "Since processing happens in your browser, the limit depends on your device's available memory. Most modern devices can handle PDFs up to several hundred megabytes.",
            icon: Upload
        },
        {
            question: "How does PDF Hash work?",
            answer: "The 'PDF Hash' tool generates a unique SHA-256 fingerprint for your file. You can download this hash as a JSON file and use it later in 'Verify' mode to ensure the file hasn't been modified.",
            icon: HashIcon
        },
        {
            question: "What is Cert Sign & Verify?",
            answer: "This tool applies industrial-grade cryptographic seals using professional Digital IDs (P12/PFX files). It proves document authorship and ensures the PDF remains unchanged. Use verify to inspect the certificate details of a signed document.",
            icon: ShieldCheck
        }
    ];

    const features = [
        { name: "PDF Viewer & Signer", desc: "Read, zoom, and print PDFs with a clean interface", id: ToolType.VIEW },
        { name: "Merge PDF", desc: "Combine multiple PDFs into one document", id: ToolType.MERGE },
        { name: "Compress PDF", desc: "Reduce file size while maintaining quality", id: ToolType.COMPRESS },
        { name: "Split PDF", desc: "Extract specific pages or split into multiple files", id: ToolType.SPLIT },
        { name: "Rotate PDF", desc: "Rotate pages to the correct orientation", id: ToolType.ROTATE },
        { name: "Watermark", desc: "Add text or image watermarks to your PDFs", id: ToolType.WATERMARK },
        { name: "Page Numbers", desc: "Add custom page numbers to your documents", id: ToolType.NUMBER_PAGES },
        { name: "Protect PDF", desc: "Encrypt and set permissions for your PDFs", id: ToolType.ENCRYPT },
        { name: "Edit Metadata", desc: "Update title, author, subject, and keywords", id: ToolType.METADATA },
        { name: "Annotate PDF", desc: "Add text, emojis, and shapes to your documents", id: ToolType.ANNOTATE },
        { name: "Cert Sign & Verify", desc: "Apply and audit cryptographic digital signatures", id: ToolType.SIGN },
        { name: "PDF Hash & Verify", desc: "Generate SHA-256 fingerprints to verify integrity", id: ToolType.HASH },
        { name: "PDF to Word/HTML", desc: "Convert PDFs to editable formats", id: ToolType.CONVERT }
    ];

    return (
        <div className="max-w-4xl mx-auto py-16 px-6">
            {/* Header */}
            <div className="text-center space-y-4 mb-16">
                <div className="flex justify-center">
                    <div className="p-4 bg-indigo-100 dark:bg-indigo-900/30 rounded-2xl text-indigo-600 dark:text-indigo-400 shadow-inner">
                        <HelpCircle size={40} />
                    </div>
                </div>
                <h1 className="text-4xl font-black text-slate-800 dark:text-slate-100 tracking-tight">Help Center</h1>
                <p className="text-slate-500 dark:text-slate-400 text-lg font-medium max-w-2xl mx-auto">
                    Everything you need to know about using PDF Gator's privacy-first tools.
                </p>
            </div>

            {/* Quick Start Guide */}
            <div className="mb-10 bg-gradient-to-br from-indigo-50 to-blue-50 dark:from-indigo-900/20 dark:to-blue-900/20 rounded-2xl p-6 border border-indigo-100 dark:border-indigo-800">
                <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 mb-4 flex items-center gap-2">
                    <Zap size={24} className="text-indigo-600 dark:text-indigo-400" />
                    Quick Start Guide
                </h2>
                <ol className="space-y-3 text-slate-700 dark:text-slate-300">
                    <li className="flex gap-3">
                        <span className="font-bold text-indigo-600 dark:text-indigo-400 min-w-[24px]">1.</span>
                        <span>Select a tool from the sidebar based on what you want to do</span>
                    </li>
                    <li className="flex gap-3">
                        <span className="font-bold text-indigo-600 min-w-[24px]">2.</span>
                        <span>Upload your PDF file(s) by clicking or dragging them into the upload area</span>
                    </li>
                    <li className="flex gap-3">
                        <span className="font-bold text-indigo-600 min-w-[24px]">3.</span>
                        <span>Configure any options (if applicable) for your selected tool</span>
                    </li>
                    <li className="flex gap-3">
                        <span className="font-bold text-indigo-600 min-w-[24px]">4.</span>
                        <span>Click the action button to process your PDF</span>
                    </li>
                    <li className="flex gap-3">
                        <span className="font-bold text-indigo-600 min-w-[24px]">5.</span>
                        <span>Download your processed PDF file</span>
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
                    Install as an App (PWA)
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 relative z-10">
                    <div className="space-y-4">
                        <div className="flex items-center gap-3">
                            <Monitor size={20} className="text-slate-400" />
                            <h3 className="font-bold text-slate-800 dark:text-white">Desktop (Chrome/Edge)</h3>
                        </div>
                        <ul className="text-sm text-slate-600 dark:text-slate-400 space-y-2 list-disc pl-5">
                            <li>Look for the <span className="p-1 bg-slate-100 dark:bg-slate-700 rounded text-xs font-mono">Install</span> icon in the address bar.</li>
                            <li>Or click the three-dot menu and select <span className="font-bold italic">"Install PDF Gator"</span>.</li>
                            <li>The app will launch in its own window without browser toolbars.</li>
                        </ul>
                    </div>
                    <div className="space-y-4">
                        <div className="flex items-center gap-3">
                            <Smartphone size={20} className="text-slate-400" />
                            <h3 className="font-bold text-slate-800 dark:text-white">Mobile (iOS/Android)</h3>
                        </div>
                        <ul className="text-sm text-slate-600 dark:text-slate-400 space-y-2 list-disc pl-5">
                            <li>On iOS Safari: Tap the <span className="font-bold text-blue-500 italic">Share</span> button and select <span className="font-bold italic">"Add to Home Screen"</span>.</li>
                            <li>On Android Chrome: Tap the three dots and select <span className="font-bold italic">"Install App"</span>.</li>
                        </ul>
                    </div>
                    <div className="md:col-span-2 pt-4 border-t border-slate-100 dark:border-slate-700">
                        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                            <span className="text-emerald-500 font-bold">Why install?</span> Once installed, PDF Gator works offline, loads instantly, and provides a native app experience on all your devices.
                        </p>
                    </div>
                </div>
            </div>

            {/* Available Features */}
            <div className="mb-10">
                <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100 mb-6">Available Features</h2>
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
                <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100 mb-6">Frequently Asked Questions</h2>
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
