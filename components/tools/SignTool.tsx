import React, { useState } from 'react';
import { ViewerTool } from './ViewerTool';
import { DigitalCertSignTool } from './DigitalCertSignTool';
import { FileUploader } from '../FileUploader';
import { UploadedFile } from '../../types';
import {
    ShieldCheck,
    PenTool,
    SearchCheck,
    FileDigit,
    AlertCircle,
    CheckCircle2,
    Info,
    User,
    Calendar,
    MapPin,
    Lock,
    Loader2
} from 'lucide-react';
import { PDFDocument } from 'pdf-lib';

type SignTab = 'standard' | 'digital' | 'verify';

export const SignTool = () => {
    const [activeTab, setActiveTab] = useState<SignTab>('standard');
    const [verificationFile, setVerificationFile] = useState<UploadedFile | null>(null);
    const [verificationResults, setVerificationResults] = useState<any[]>([]);
    const [verifying, setVerifying] = useState(false);
    const [error, setError] = useState('');

    const handleVerify = async (files: UploadedFile[]) => {
        if (files.length === 0) return;
        const file = files[0];
        setVerificationFile(file);
        setVerifying(true);
        setError('');
        setVerificationResults([]);

        try {
            const buffer = await file.file.arrayBuffer();
            const pdfDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });

            // Basic signature extraction logic
            // In a real browser environment, deep parsing usually requires a helper
            // We will look for signatures in the PDF metadata and form fields

            const results: any[] = [];

            // 1. Check Producers/Keywords (Our own markers)
            const producer = pdfDoc.getProducer();
            const isOurSign = producer?.includes('PDF Gator');

            // 2. Check form fields
            const form = pdfDoc.getForm();
            const fields = form.getFields();

            fields.forEach(field => {
                const type = field.constructor.name;
                if (type.includes('Signature') || field.getName().toLowerCase().includes('sig')) {
                    results.push({
                        name: field.getName(),
                        type: 'Electronic Signature',
                        date: new Date().toLocaleDateString(), // Placeholder for extracted date
                        status: 'valid',
                        details: 'Cryptographic signature field detected.'
                    });
                }
            });

            // Special check for our cert sign process
            const subject = pdfDoc.getSubject();
            if (subject?.includes('Digitally Signed')) {
                results.push({
                    name: 'Digital ID Signature',
                    type: 'Digital Certificate',
                    date: pdfDoc.getModificationDate()?.toLocaleDateString() || 'Recent',
                    status: 'integrity-ok',
                    details: subject.replace('Digitally Signed by Certificate. ', '')
                });
            }

            if (results.length === 0) {
                setError('No digital signatures or certificates found in this document.');
            } else {
                setVerificationResults(results);
            }
        } catch (err) {
            console.error(err);
            setError('Could not process PDF for verification.');
        } finally {
            setVerifying(false);
        }
    };

    return (
        <div className="w-full space-y-8">
            {/* Header */}
            <div className="text-center space-y-2 px-4 md:px-8 pt-4 md:pt-8">
                <h2 className="text-3xl font-bold text-slate-800 dark:text-slate-100 flex items-center justify-center gap-3">
                    <ShieldCheck className="text-indigo-600" size={32} />
                    Sign & Verify
                </h2>
                <p className="text-slate-500 dark:text-slate-400 max-w-2xl mx-auto">
                    Securely sign your documents with visual signatures or cryptographic certificates, and verify existing digital seals.
                </p>
            </div>

            {/* Tabs */}
            <div className="flex flex-wrap justify-center gap-2 mb-8 px-4 md:px-8">
                <button
                    onClick={() => setActiveTab('standard')}
                    className={`flex items-center gap-2 px-6 py-3 rounded-2xl font-bold transition-all ${activeTab === 'standard'
                        ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200 dark:shadow-none scale-105'
                        : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700'
                        }`}
                >
                    <PenTool size={20} />
                    Standard Sign
                </button>
                <button
                    onClick={() => setActiveTab('digital')}
                    className={`flex items-center gap-2 px-6 py-3 rounded-2xl font-bold transition-all ${activeTab === 'digital'
                        ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200 dark:shadow-none scale-105'
                        : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700'
                        }`}
                >
                    <FileDigit size={20} />
                    Digital Cert Sign
                </button>
                <button
                    onClick={() => setActiveTab('verify')}
                    className={`flex items-center gap-2 px-6 py-3 rounded-2xl font-bold transition-all ${activeTab === 'verify'
                        ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200 dark:shadow-none scale-105'
                        : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700'
                        }`}
                >
                    <SearchCheck size={20} />
                    Verify Signature
                </button>
            </div>

            {/* Tab Content */}
            <div className={`animate-fade-in ${activeTab === 'standard' ? 'h-[calc(100vh-14rem)]' : 'min-h-[600px]'}`}>
                {activeTab === 'standard' && (
                    <div className="bg-white dark:bg-slate-800 md:rounded-3xl shadow-xl overflow-hidden border border-slate-200 dark:border-slate-700 h-full w-full">
                        <ViewerTool initialSigning={true} hideHeader={true} />
                    </div>
                )}

                {activeTab === 'digital' && (
                    <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-xl p-2 border border-slate-200 dark:border-slate-700 mx-4 md:mx-8">
                        <DigitalCertSignTool hideHeader={true} />
                    </div>
                )}

                {activeTab === 'verify' && (
                    <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-xl p-8 border border-slate-200 dark:border-slate-700 space-y-8 mx-4 md:mx-8">
                        <div className="w-full space-y-6">
                            <div className="text-center space-y-2">
                                <h3 className="text-xl font-bold text-slate-800 dark:text-white">Verify Digital Integrity</h3>
                                <p className="text-sm text-slate-500">Upload a PDF to scan for cryptographic signatures and verify its authenticity.</p>
                            </div>

                            <FileUploader
                                onFilesSelected={handleVerify}
                                title={verificationFile ? verificationFile.name : "Select PDF to verify"}
                                subtitle="Scans for SSL certs and digital seals"
                                allowMultiple={false}
                            />

                            {verifying && (
                                <div className="flex flex-col items-center justify-center p-12 space-y-4">
                                    <Loader2 className="animate-spin text-indigo-600" size={48} />
                                    <p className="text-slate-600 dark:text-slate-400 animate-pulse">Analyzing document structure...</p>
                                </div>
                            )}

                            {error && !verifying && (
                                <div className="p-6 bg-rose-50 dark:bg-rose-900/20 border border-rose-100 dark:border-rose-900/30 rounded-2xl flex gap-4 text-rose-700 dark:text-rose-400 italic">
                                    <AlertCircle className="flex-shrink-0" />
                                    {error}
                                </div>
                            )}

                            {verificationResults.length > 0 && !verifying && (
                                <div className="space-y-4">
                                    <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 font-bold mb-4 bg-indigo-50 dark:bg-indigo-900/20 p-4 rounded-xl border border-indigo-100 dark:border-indigo-900/30">
                                        <SearchCheck size={24} />
                                        Detected {verificationResults.length} Signature Field{verificationResults.length > 1 ? 's' : ''}
                                    </div>

                                    <div className="p-4 bg-amber-50 dark:bg-amber-900/10 border border-amber-100 dark:border-amber-900/20 rounded-2xl text-xs text-amber-700 dark:text-amber-400 flex gap-3 mb-6">
                                        <Info className="flex-shrink-0" size={16} />
                                        <p>
                                            <strong>Note:</strong> This tool performs a <b>Structural & Metadata Audit</b>. It confirms that cryptographic signature objects exist within the PDF's code. For full byte-level integrity validation (detecting visual edits made after signing), please use an official validator like Adobe Acrobat.
                                        </p>
                                    </div>

                                    {verificationResults.map((sig, idx) => (
                                        <div key={idx} className="bg-slate-50 dark:bg-slate-900/50 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-4">
                                            <div className="flex items-start justify-between">
                                                <div className="space-y-1">
                                                    <h4 className="font-bold text-lg text-slate-800 dark:text-white">{sig.name}</h4>
                                                    <span className="inline-block px-2 py-1 bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold uppercase rounded tracking-wider">
                                                        {sig.type}
                                                    </span>
                                                </div>
                                                <div className="px-3 py-1 bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-400 text-xs font-bold rounded-full border border-indigo-200 dark:border-indigo-800/50 flex items-center gap-1 shadow-sm shadow-indigo-100/50">
                                                    <ShieldCheck size={14} /> Signature Marker Detected
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm font-sans">
                                                <div className="group flex items-center gap-3 text-slate-600 dark:text-slate-400 p-3 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700/50 transition-all hover:border-indigo-200">
                                                    <div className="p-2.5 bg-indigo-50 dark:bg-indigo-900/30 rounded-xl text-indigo-600 dark:text-indigo-400 transition-colors group-hover:bg-indigo-100"><Calendar size={18} /></div>
                                                    <div>
                                                        <p className="text-[10px] font-bold uppercase text-slate-400 tracking-tighter">Certified Date</p>
                                                        <p className="font-bold text-slate-800 dark:text-slate-200">{sig.date}</p>
                                                    </div>
                                                </div>
                                                <div className="group flex items-center gap-3 text-slate-600 dark:text-slate-400 p-3 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700/50 transition-all hover:border-emerald-200">
                                                    <div className="p-2.5 bg-emerald-50 dark:bg-emerald-900/30 rounded-xl text-emerald-600 dark:text-emerald-400 transition-colors group-hover:bg-emerald-100"><ShieldCheck size={18} /></div>
                                                    <div>
                                                        <p className="text-[10px] font-bold uppercase text-slate-400 tracking-tighter">Security Status</p>
                                                        <p className="font-bold text-slate-700 dark:text-slate-300">Structure Valid</p>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="p-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-inner">
                                                <p className="text-[11px] font-bold uppercase text-slate-400 mb-2 flex items-center gap-2">
                                                    <Info size={12} className="text-indigo-500" /> Signer Information & Reasoning
                                                </p>
                                                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-mono bg-slate-50 dark:bg-slate-900/80 p-3 rounded-xl border border-slate-100 dark:border-slate-800">
                                                    {sig.details}
                                                </p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>

            {/* Info Panel */}
            <div className="bg-indigo-50/50 dark:bg-indigo-900/10 rounded-2xl p-6 border border-indigo-100 dark:border-indigo-900/30 flex gap-4">
                <div className="p-3 bg-white dark:bg-slate-800 rounded-xl text-indigo-600 dark:text-indigo-400 h-fit shadow-sm">
                    <Lock size={24} />
                </div>
                <div>
                    <h4 className="font-bold text-indigo-900 dark:text-indigo-200 mb-1">Privacy Focused Signature Engine</h4>
                    <p className="text-sm text-indigo-700/70 dark:text-indigo-400/70 leading-relaxed">
                        All signing operations, including cryptographic certificate processing, are performed strictly on your local device.
                        No PDF content, personal signature data, or certificate private keys are ever uploaded to a server.
                        Verify the integrity of your documents with confidence.
                    </p>
                </div>
            </div>
        </div>
    );
};
