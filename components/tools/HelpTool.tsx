import React from 'react';
import { HelpCircle, Shield, Zap, FileText, Download, Upload, Lock, Info } from 'lucide-react';

export const HelpTool: React.FC = () => {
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
        }
    ];

    const features = [
        { name: "PDF Viewer", desc: "Read, zoom, and print PDFs with a clean interface" },
        { name: "Merge PDF", desc: "Combine multiple PDFs into one document" },
        { name: "Compress PDF", desc: "Reduce file size while maintaining quality" },
        { name: "Split PDF", desc: "Extract specific pages or split into multiple files" },
        { name: "Rotate PDF", desc: "Rotate pages to the correct orientation" },
        { name: "Watermark", desc: "Add text or image watermarks to your PDFs" },
        { name: "Page Numbers", desc: "Add custom page numbers to your documents" },
        { name: "Protect PDF", desc: "Encrypt and set permissions for your PDFs" },
        { name: "Edit Metadata", desc: "Update title, author, subject, and keywords" },
        { name: "PDF to Word/HTML", desc: "Convert PDFs to editable formats" }
    ];

    return (
        <div className="max-w-4xl mx-auto">
            {/* Header */}
            <div className="mb-8">
                <div className="flex items-center gap-3 mb-2">
                    <div className="p-3 bg-indigo-100 dark:bg-indigo-900/30 rounded-xl">
                        <HelpCircle size={28} className="text-indigo-600 dark:text-indigo-400" />
                    </div>
                    <h1 className="text-3xl font-bold text-slate-800 dark:text-slate-100">Help Center</h1>
                </div>
                <p className="text-slate-600 dark:text-slate-400 text-lg">
                    Everything you need to know about using PDF Gator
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

            {/* Available Features */}
            <div className="mb-10">
                <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100 mb-6">Available Features</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {features.map((feature, index) => (
                        <div
                            key={index}
                            className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-4 hover:shadow-md transition-shadow"
                        >
                            <h3 className="font-semibold text-slate-800 dark:text-slate-100 mb-1">{feature.name}</h3>
                            <p className="text-sm text-slate-600 dark:text-slate-400">{feature.desc}</p>
                        </div>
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

            {/* Support Section */}
            <div className="mt-10 bg-slate-50 dark:bg-slate-800/50 rounded-2xl p-6 border border-slate-200 dark:border-slate-700">
                <div className="flex items-start gap-4">
                    <div className="p-3 bg-indigo-100 dark:bg-indigo-900/30 rounded-xl">
                        <Info size={24} className="text-indigo-600 dark:text-indigo-400" />
                    </div>
                    <div>
                        <h3 className="font-bold text-slate-800 dark:text-slate-100 mb-2">Need More Help?</h3>
                        <p className="text-slate-600 dark:text-slate-400 mb-4">
                            If you have questions that aren't answered here, feel free to reach out to our support team or check our documentation.
                        </p>
                        <div className="flex gap-3">
                            <a
                                href="mailto:support@pdfgator.com"
                                className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors text-sm font-medium"
                            >
                                Contact Support
                            </a>
                            <a
                                href="https://github.com"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-4 py-2 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-600 transition-colors text-sm font-medium"
                            >
                                View Documentation
                            </a>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
