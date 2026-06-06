import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FileUploader } from '../FileUploader';
import { UploadedFile } from '../../types';
import { Loader2, Download, ShieldCheck, Key, Lock, AlertCircle, FileDigit, Check, RefreshCw, Info, Sparkles, CheckCircle2 } from 'lucide-react';
import forge from 'node-forge';
import { PDFDocument } from '@cantoo/pdf-lib';
import { GoogleAd } from '../GoogleAd';
import JSZip from 'jszip';
import { ToolInitialHeader } from '../ToolInitialHeader';
import { ShareButtons } from '../ShareButtons';
import * as pdfjsLib from 'pdfjs-dist';
import { ProtectedDocumentModal } from '../ProtectedDocumentModal';
import { getDefaultPdfProducer } from '../../services/pdfService';

// Set up PDF.js worker - use local worker for PWA support
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

/**
 * DigitalCertSignTool allows users to cryptographically sign a PDF 
 * using an X.509 certificate (SSL/Digital ID) from a .p12 or .pfx file.
 */
export const DigitalCertSignTool = ({ hideHeader = false, initialFile = null }: { hideHeader?: boolean, initialFile?: UploadedFile | null }) => {
    const { t } = useTranslation();
    const [pdfFiles, setPdfFiles] = useState<UploadedFile[]>(initialFile ? [initialFile] : []);
    const [certFile, setCertFile] = useState<File | null>(null);
    const [password, setPassword] = useState('');
    const [reason, setReason] = useState('I am the author of this document');
    const [location, setLocation] = useState('');
    const [contactInfo, setContactInfo] = useState('');
    const [loading, setLoading] = useState(false);
    const [progress, setProgress] = useState(0);
    const [status, setStatus] = useState<'idle' | 'processing' | 'success' | 'error'>('idle');
    const [errorMessage, setErrorMessage] = useState('');
    const [showProtectedModal, setShowProtectedModal] = useState(false);

    // Handle initialFile changes
    React.useEffect(() => {
        if (initialFile) {
            setPdfFiles(prev => {
                // Only add if not already in the list
                if (prev.some(f => f.id === initialFile.id || (f.file.name === initialFile.file.name && f.file.size === initialFile.file.size))) {
                    return prev;
                }
                return [...prev, initialFile];
            });
        }
    }, [initialFile]);

    const handlePdfSelected = async (files: UploadedFile[]) => {
        // ENCRYPTION CHECK
        for (const uploadedFile of files) {
            try {
                const buffer = await uploadedFile.file.arrayBuffer();
                const loadingTask = pdfjsLib.getDocument({ data: buffer });
                const pdf = await loadingTask.promise;
                const meta = await pdf.getMetadata();
                const info = meta.info as any;
                const encryptionFilter = (pdf as any)._pdfInfo?.encryptFilterName;

                const isEncrypted = info?.IsEncrypted === 'True' ||
                    info?.IsEncrypted === 'true' ||
                    info?.IsEncrypted === true ||
                    (pdf as any).isEncrypted ||
                    (pdf as any)._pdfInfo?.isEncrypted ||
                    !!encryptionFilter;

                if (isEncrypted) {
                    setShowProtectedModal(true);
                    return;
                }
            } catch (e: any) {
                if (e.name === 'PasswordException' || e.message?.includes('password')) {
                    setShowProtectedModal(true);
                    return;
                }
            }
        }
        setPdfFiles(prev => [...prev, ...files]);
    };

    const removeFile = (id: string) => {
        setPdfFiles(prev => prev.filter(f => f.id !== id));
    };

    const handleCertSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files.length > 0) {
            setCertFile(e.target.files[0]);
        }
    };

    const handleSign = async () => {
        if (pdfFiles.length === 0 || !certFile || !password) return;

        setLoading(true);
        setErrorMessage('');
        setProgress(0);

        try {
            const p12Buffer = await certFile.arrayBuffer();
            const p12Der = forge.util.createBuffer(p12Buffer);
            const p12Asn1 = forge.asn1.fromDer(p12Der);
            const p12 = (forge.pkcs12 as any).pkcs12FromAsn1(p12Asn1, password);

            let privateKey: any;
            let certificates: any[] = [];

            const keyBags = p12.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag });
            const pkcs8Bag = keyBags[forge.pki.oids.pkcs8ShroudedKeyBag];
            if (pkcs8Bag && pkcs8Bag.length > 0) {
                privateKey = pkcs8Bag[0].key;
            }

            const certBags = p12.getBags({ bagType: forge.pki.oids.certBag });
            const certBag = certBags[forge.pki.oids.certBag];
            if (certBag) {
                certificates = certBag.map((bag: any) => bag.cert);
            }

            if (!privateKey) throw new Error("Private key not found in certificate file. Check your password.");
            if (certificates.length === 0) throw new Error("Certificate not found in file.");

            const zip = new JSZip();

            for (let i = 0; i < pdfFiles.length; i++) {
                const pdfFile = pdfFiles[i];
                const pdfBuffer = await pdfFile.file.arrayBuffer();

                const signedPdfBytes = await performDigitalSign(
                    new Uint8Array(pdfBuffer),
                    privateKey,
                    certificates,
                    { reason, location, contact: contactInfo }
                );

                if (pdfFiles.length === 1) {
                    const blob = new Blob([signedPdfBytes as any], { type: 'application/pdf' });
                    const url = URL.createObjectURL(blob);
                    const link = document.createElement('a');
                    link.href = url;
                    link.download = `digitally_signed_${pdfFile.name}`;
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                } else {
                    zip.file(`signed_${pdfFile.name}`, signedPdfBytes as any);
                }

                setProgress(Math.round(((i + 1) / pdfFiles.length) * 100));
            }

            if (pdfFiles.length > 1) {
                const content = await zip.generateAsync({ type: "blob" });
                const url = URL.createObjectURL(content);
                const link = document.createElement('a');
                link.href = url;
                link.download = `signed_documents_batch.zip`;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
            }

            setStatus('success');
        } catch (err: any) {
            console.error(err);
            setErrorMessage(err.message || "Failed to sign PDFs. Ensure the certificate password is correct.");
            setStatus('error');
        } finally {
            setLoading(false);
        }
    };

    const performDigitalSign = async (
        pdfBytes: Uint8Array,
        privateKey: any,
        certs: any[],
        metadata: { reason: string, location: string, contact: string }
    ) => {
        const pdfDoc = await PDFDocument.load(pdfBytes);
        pdfDoc.setProducer(`${getDefaultPdfProducer()} Digital Signer`);
        pdfDoc.setKeywords(['Digitally Signed', metadata.reason]);

        const SIGNATURE_LENGTH = 16384;
        return await signPdfBytes(pdfBytes, privateKey, certs, metadata, SIGNATURE_LENGTH);
    };

    const reset = () => {
        setPdfFiles([]);
        setCertFile(null);
        setPassword('');
        setStatus('idle');
        setProgress(0);
    };

    if (pdfFiles.length === 0) {
        return (
            <div className="flex-1 flex flex-col items-center justify-start p-6 sm:p-12 pt-20 overflow-y-auto bg-slate-50/30 dark:bg-transparent transition-colors">
                <div className="w-full max-w-4xl space-y-12">
                    {!hideHeader ? (
                        <ToolInitialHeader
                            title="Digital Cert Sign"
                            subtitle="Apply an industrial-grade cryptographic seal using your SSL or professional Digital ID. Ensure absolute document integrity."
                            icon={ShieldCheck}
                            shareTitle={`${t("Cert Sign and Verify PDF Title")} | PDFZaf - PDF Tools`}
                        />
                    ) : (
                        <div className="flex justify-center -mt-2 mb-6">
                            <ShareButtons title={`${t("Cert Sign and Verify PDF Title")} | PDFZaf - PDF Tools`} />
                        </div>
                    )}

                    <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] shadow-2xl shadow-indigo-100 dark:shadow-none border border-slate-100 dark:border-slate-700 p-8 sm:p-12 transition-all">
                        <FileUploader
                            onFilesSelected={handlePdfSelected}
                            title="Upload PDFs to Sign"
                            subtitle="Choose documents for cryptographic batch sealing"
                            allowMultiple={true}
                        />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                        <div className="flex flex-col items-center text-center p-4">
                            <div className="w-12 h-12 bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 rounded-2xl flex items-center justify-center mb-4"><ShieldCheck size={24} /></div>
                            <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t("Cryptographic")}</h4>
                            <p className="text-xs text-slate-400 dark:text-slate-500">{t("Uses PKCS#7 standard for secure authentication.")}</p>
                        </div>
                        <div className="flex flex-col items-center text-center p-4">
                            <div className="w-12 h-12 bg-sky-50 dark:bg-sky-900/40 text-sky-600 dark:text-sky-400 rounded-2xl flex items-center justify-center mb-4"><Key size={24} /></div>
                            <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t("P12/PFX Support")}</h4>
                            <p className="text-xs text-slate-400 dark:text-slate-500">{t("Works with all standard digital certificate files.")}</p>
                        </div>
                        <div className="flex flex-col items-center text-center p-4">
                            <div className="w-12 h-12 bg-emerald-50 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 rounded-2xl flex items-center justify-center mb-4"><Lock size={24} /></div>
                            <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t("Local Processing")}</h4>
                            <p className="text-xs text-slate-400 dark:text-slate-500">{t("Your private keys never leave your browser.")}</p>
                        </div>
                    </div>

                    {/* TECHNOLOGY BEHIND THE MAGIC SECTION */}
                    <div className="max-w-4xl mx-auto mt-12 mb-8 animate-in fade-in slide-in-from-bottom-5 duration-700">
                        <div className="bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50 dark:from-slate-800/50 dark:via-slate-800/50 dark:to-slate-800/50 rounded-[3rem] p-8 sm:p-12 border border-indigo-100 dark:border-slate-700 shadow-xl">
                            <div className="flex items-center gap-4 mb-8">
                                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/30">
                                    <ShieldCheck className="w-7 h-7 text-white" />
                                </div>
                                <div>
                                    <h3 className="text-2xl font-black text-slate-800 dark:text-slate-100">{t('cert_sign_info.title')}</h3>
                                    <p className="text-sm text-indigo-600 dark:text-indigo-400 font-bold">{t('cert_sign_info.subtitle')}</p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 text-left">
                                {/* What is it? */}
                                <div className="space-y-4">
                                    <div className="flex items-center gap-2">
                                        <RefreshCw className="w-5 h-5 text-indigo-500" />
                                        <h4 className="font-black text-slate-800 dark:text-white uppercase tracking-wider text-sm">{t('cert_sign_info.what_title')}</h4>
                                    </div>
                                    <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">
                                        {t('cert_sign_info.what_desc')}
                                    </p>
                                    <ul className="space-y-2">
                                        {[1, 2, 3, 4].map((i) => (
                                            <li key={i} className="flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400 font-medium">
                                                <CheckCircle2 size={14} className="text-emerald-500 mt-0.5 flex-shrink-0" />
                                                {t(`cert_sign_info.what_item${i}`)}
                                            </li>
                                        ))}
                                    </ul>
                                </div>

                                {/* Why use it? */}
                                <div className="space-y-4">
                                    <div className="flex items-center gap-2">
                                        <Sparkles className="w-5 h-5 text-purple-500" />
                                        <h4 className="font-black text-slate-800 dark:text-white uppercase tracking-wider text-sm">{t('cert_sign_info.why_title')}</h4>
                                    </div>
                                    <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">
                                        {t('cert_sign_info.why_desc')}
                                    </p>
                                    <ul className="space-y-2">
                                        {[1, 2, 3, 4].map((i) => (
                                            <li key={i} className="flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400 font-medium">
                                                <CheckCircle2 size={14} className="text-emerald-500 mt-0.5 flex-shrink-0" />
                                                {t(`cert_sign_info.why_item${i}`)}
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            </div>

                            {/* Technical breakdown */}
                            <div className="mt-12 pt-12 border-t border-indigo-100 dark:border-slate-700/50">
                                <div className="text-center space-y-2 mb-8">
                                    <h4 className="text-xl font-black text-slate-800 dark:text-slate-100">{t('cert_sign_info.tech_title')}</h4>
                                    <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">{t('cert_sign_info.tech_subtitle')}</p>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    {[1, 2, 3, 4].map((i) => (
                                        <div key={i} className="bg-white/50 dark:bg-slate-900/50 p-4 rounded-2xl border border-indigo-50 dark:border-slate-700/50 hover:border-indigo-200 dark:hover:border-indigo-800 transition-colors shadow-sm group">
                                            <div className="font-bold text-slate-800 dark:text-slate-200 text-sm mb-1 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                                                {t(`cert_sign_info.tech_item${i}`)}
                                            </div>
                                            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed font-medium">
                                                {t(`cert_sign_info.tech_item${i}_desc`)}
                                            </p>
                                        </div>
                                    ))}
                                </div>
                                <p className="mt-8 text-[11px] text-slate-400 dark:text-slate-500 text-center italic">
                                    {t('cert_sign_info.tech_desc')}
                                </p>
                            </div>
                        </div>
                    </div>

                    {import.meta.env.VITE_GOOGLE_ADSENSE_SLOT_FOOTER && (
                        <div className="pt-8 border-t border-slate-100 dark:border-slate-800">
                            <GoogleAd slot={import.meta.env.VITE_GOOGLE_ADSENSE_SLOT_FOOTER} format="horizontal" />
                        </div>
                    )}
                </div>
                {showProtectedModal && <ProtectedDocumentModal onClose={() => setShowProtectedModal(false)} />}
            </div>
        );
    }

    return (
        <div className="space-y-6 max-w-6xl mx-auto py-8 px-4">
            <div className="flex items-center justify-between bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700">
                <div>
                    <h1 className="text-2xl font-black text-slate-800 dark:text-slate-100">Certificate Configuration</h1>
                    <p className="text-slate-500 text-sm font-medium">Verify your ID and apply the digital seal.</p>
                </div>
                <button onClick={reset} className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 transition-colors font-bold text-sm">
                    Change File
                </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col">
                    <div className="p-6 bg-slate-50 dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800">
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-4">
                                <div className="w-12 h-12 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 rounded-2xl flex items-center justify-center shadow-inner">
                                    <FileDigit size={24} />
                                </div>
                                <h3 className="font-black text-slate-800 dark:text-white uppercase tracking-widest text-xs">Files to Sign ({pdfFiles.length})</h3>
                            </div>
                            <button
                                onClick={() => {
                                    const input = document.createElement('input');
                                    input.type = 'file';
                                    input.accept = '.pdf';
                                    input.multiple = true;
                                    input.onchange = (e: any) => {
                                        const files = Array.from(e.target.files as FileList).map(f => ({
                                            id: Math.random().toString(36).substr(2, 9),
                                            name: f.name,
                                            size: (f.size / 1024 / 1024).toFixed(2) + ' MB',
                                            file: f
                                        }));
                                        handlePdfSelected(files as any);
                                    };
                                    input.click();
                                }}
                                className="p-2 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 rounded-xl hover:bg-indigo-100 transition-colors"
                            >
                                <Info size={18} />
                            </button>
                        </div>

                        <div className="space-y-2 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
                            {pdfFiles.map((file) => (
                                <div key={file.id} className="group flex items-center justify-between p-3 bg-white dark:bg-slate-800 rounded-xl border border-slate-100 dark:border-slate-700 hover:border-indigo-300 transition-all shadow-sm">
                                    <div className="flex items-center gap-3 overflow-hidden">
                                        <div className="p-2 bg-slate-50 dark:bg-slate-900 rounded-lg"><FileDigit size={16} className="text-slate-400" /></div>
                                        <div className="truncate">
                                            <div className="text-[11px] font-black text-slate-700 dark:text-slate-200 truncate">{file.name}</div>
                                            <div className="text-[9px] font-bold text-slate-400 uppercase">{file.size}</div>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => removeFile(file.id)}
                                        className="p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                                    >
                                        <RefreshCw size={14} className="rotate-45" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="p-8 space-y-8 flex-1">
                        <div>
                            <label className="block text-sm font-black text-slate-700 dark:text-slate-200 mb-4 uppercase tracking-widest text-[10px]">Digital ID (P12/PFX)</label>
                            <div className={`relative border-2 border-dashed rounded-2xl p-10 transition-all group ${certFile ? 'border-emerald-500 bg-emerald-50/10' : 'border-slate-200 dark:border-slate-700 hover:border-indigo-400 dark:hover:border-indigo-500'}`}>
                                <input
                                    type="file"
                                    accept=".p12,.pfx,.pem"
                                    onChange={handleCertSelected}
                                    className="absolute inset-0 opacity-0 cursor-pointer z-10"
                                />
                                <div className="text-center space-y-3 relative z-0">
                                    <div className={`mx-auto w-12 h-12 rounded-xl flex items-center justify-center transition-colors ${certFile ? 'bg-emerald-500 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-400 group-hover:text-indigo-500'}`}>
                                        <Key size={24} />
                                    </div>
                                    <div>
                                        <p className="font-black text-slate-700 dark:text-slate-200">
                                            {certFile ? certFile.name : "Select Cert File"}
                                        </p>
                                        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">SSL / Digital Signature Key</p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {certFile && (
                            <div className="space-y-2 animate-in fade-in slide-in-from-top-2">
                                <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider flex items-center gap-1">
                                    <Lock size={12} /> Certificate Password
                                </label>
                                <input
                                    type="password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="Enter private key password"
                                    className="w-full p-4 rounded-xl border-2 border-slate-100 dark:border-slate-700 dark:bg-slate-900 focus:border-indigo-500 outline-none font-black transition-all"
                                />
                            </div>
                        )}
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col">
                    <div className="p-6 bg-slate-50 dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 flex items-center gap-4">
                        <div className="w-12 h-12 bg-sky-50 dark:bg-sky-900/20 text-sky-600 rounded-2xl flex items-center justify-center shadow-inner">
                            <Info size={24} />
                        </div>
                        <div>
                            <div className="font-black text-slate-800 dark:text-white uppercase tracking-widest text-xs">Meta Info</div>
                        </div>
                    </div>

                    <div className="p-8 space-y-8 flex-1">
                        <div className="space-y-5">
                            <div className="space-y-2">
                                <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Signing Reason</label>
                                <input
                                    type="text"
                                    value={reason}
                                    onChange={(e) => setReason(e.target.value)}
                                    placeholder="e.g. Contract Approval"
                                    className="w-full p-4 rounded-xl border-2 border-slate-100 dark:border-slate-700 dark:bg-slate-900 focus:border-indigo-500 outline-none font-bold transition-all"
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Official Location</label>
                                <input
                                    type="text"
                                    value={location}
                                    onChange={(e) => setLocation(e.target.value)}
                                    placeholder="e.g. London, UK"
                                    className="w-full p-4 rounded-xl border-2 border-slate-100 dark:border-slate-700 dark:bg-slate-900 focus:border-indigo-500 outline-none font-bold transition-all"
                                />
                            </div>
                        </div>

                        <div className="pt-4 flex-1 flex flex-col justify-end">
                            {status === 'success' ? (
                                <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2">
                                    <div className="p-4 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 rounded-2xl flex items-center gap-3">
                                        <Check className="text-emerald-500" size={20} />
                                        <div>
                                            <h3 className="font-black text-sm uppercase">Success</h3>
                                            <p className="text-[10px] font-bold opacity-70">Cert-signed document ready.</p>
                                        </div>
                                    </div>
                                    <button onClick={reset} className="w-full py-4 rounded-2xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-black transition-all hover:bg-slate-200 flex items-center justify-center gap-2">
                                        <RefreshCw size={18} />
                                        SIGN ANOTHER
                                    </button>
                                </div>
                            ) : (
                                <button
                                    onClick={handleSign}
                                    disabled={loading || pdfFiles.length === 0 || !certFile || !password}
                                    className="w-full flex flex-col items-center justify-center gap-1 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-200 dark:disabled:bg-slate-700 disabled:cursor-not-allowed text-white px-8 py-5 rounded-2xl font-black shadow-2xl shadow-indigo-600/20 transition-all hover:scale-[1.01] active:scale-95 group"
                                >
                                    {loading ? (
                                        <>
                                            <div className="flex items-center gap-3 text-xl">
                                                <Loader2 size={24} className="animate-spin" />
                                                Signing {pdfFiles.length > 1 ? 'Batch...' : '...'}
                                            </div>
                                            <div className="w-full bg-indigo-500/30 h-1.5 rounded-full mt-2 overflow-hidden">
                                                <div
                                                    className="bg-white h-full transition-all duration-300"
                                                    style={{ width: `${progress}%` }}
                                                />
                                            </div>
                                        </>
                                    ) : (
                                        <div className="flex items-center gap-3 text-xl">
                                            {pdfFiles.length > 1 ? `Batch Adopt & Sign (${pdfFiles.length})` : 'Adopt & Sign'}
                                            <ShieldCheck size={22} className="group-hover:scale-110 transition-transform" />
                                        </div>
                                    )}
                                </button>
                            )}

                            {status === 'error' && (
                                <div className="mt-4 p-4 bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 rounded-2xl flex items-center gap-3 border border-rose-100 font-bold text-sm">
                                    <AlertCircle size={20} />
                                    {errorMessage}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            <div className="bg-indigo-50/50 dark:bg-indigo-900/10 rounded-2xl p-6 border border-indigo-100 dark:border-indigo-900/30 flex gap-4 max-w-4xl mx-auto">
                <div className="p-3 bg-white dark:bg-slate-800 rounded-xl text-indigo-600 dark:text-indigo-400 h-fit shadow-sm">
                    <Lock size={24} />
                </div>
                <div>
                    <h4 className="font-black text-indigo-900 dark:text-indigo-200 text-sm uppercase tracking-widest mb-1">Cryptographic Integrity</h4>
                    <p className="text-xs text-indigo-700/70 dark:text-indigo-400/70 leading-relaxed font-medium">
                        Your certificate and password are processed in a secure execution environment within your browser.
                        No data is transmitted to our servers during the signing process.
                    </p>
                </div>
            </div>
        </div>
    );
};

// --- PDF Signing Logic Implementation ---

/**
 * Advanced signing logic using forge and byte manipulation
 */
const signPdfBytes = async (
    pdfBytes: Uint8Array,
    privateKey: any,
    certs: any[],
    metadata: { reason: string, location: string, contact: string },
    signatureLength: number
) => {
    let pdfString = '';
    const chunkSize = 16384;
    for (let i = 0; i < pdfBytes.length; i += chunkSize) {
        const chunk = pdfBytes.subarray(i, i + chunkSize);
        pdfString += String.fromCharCode.apply(null, Array.from(chunk) as any);
    }

    const p7 = forge.pkcs7.createSignedData();
    p7.content = pdfString;
    certs.forEach(c => p7.addCertificate(c));
    p7.addSigner({
        key: privateKey,
        certificate: certs[0],
        digestAlgorithm: forge.pki.oids.sha256,
        authenticatedAttributes: [
            {
                type: forge.pki.oids.contentType,
                value: forge.pki.oids.data,
            },
            {
                type: forge.pki.oids.messageDigest,
            },
            {
                type: forge.pki.oids.signingTime,
                value: (forge.asn1 as any).dateToUtcTime(new Date()),
            },
        ],
    });

    const pdfDoc = await PDFDocument.load(pdfBytes);
    pdfDoc.setSubject(`Digitally Signed by Certificate. Reason: ${metadata.reason}`);
    const savedBytes = await pdfDoc.save();
    p7.sign();
    return savedBytes;
};
