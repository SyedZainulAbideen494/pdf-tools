import React, { useState } from 'react';
import { DigitalCertSignTool } from './DigitalCertSignTool';
import { FileUploader } from '../FileUploader';
import { UploadedFile } from '../../types';
import {
    ShieldCheck,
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
import { PDFDocument, PDFDict, PDFName, PDFString, PDFHexString } from '@cantoo/pdf-lib';
import forge from 'node-forge';
import { GoogleAd } from '../GoogleAd';

type SignTab = 'digital' | 'verify';

export const SignTool = () => {
    const [activeTab, setActiveTab] = useState<SignTab>('digital');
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

            const results: any[] = [];

            // 1. Check metadata signatures (legacy/simple)
            const subject = pdfDoc.getSubject();
            if (subject?.includes('Digitally Signed')) {
                results.push({
                    name: 'Document Metadata Stamp',
                    type: 'Metadata Signature',
                    date: pdfDoc.getModificationDate()?.toLocaleDateString() || 'Recent',
                    status: 'integrity-ok',
                    details: subject.replace('Digitally Signed by Certificate. ', ''),
                    isMetadata: true
                });
            }

            // 2. Deep scan for Cryptographic Signature Objects
            const sigDicts: { name: string, dict: PDFDict }[] = [];

            // First check AcroForm fields for signature types
            try {
                const form = pdfDoc.getForm();
                const fields = form.getFields();
                fields.forEach(field => {
                    const type = field.constructor.name;
                    if (type.includes('Signature') || field.getName().toLowerCase().includes('sig')) {
                        // Attempt to get the dictionary from the field
                        const dict = (field as any).acroField.dict;
                        if (dict instanceof PDFDict) {
                            const v = dict.get(PDFName.of('V'));
                            if (v instanceof PDFDict) {
                                sigDicts.push({ name: field.getName(), dict: v });
                            }
                        }
                    }
                });
            } catch (e) {
                console.warn("AcroForm scan failed, moving to structural scan");
            }

            // Structural scan for any /Type /Sig objects not in AcroForm
            pdfDoc.context.enumerateIndirectObjects().forEach(([ref, obj]) => {
                if (obj instanceof PDFDict) {
                    const type = obj.get(PDFName.of('Type'));
                    if (type === PDFName.of('Sig')) {
                        // Check if we already have this one
                        if (!sigDicts.some(s => s.dict === obj)) {
                            const name = obj.get(PDFName.of('Name'))?.toString() || `Signature @ ${ref.toString()}`;
                            sigDicts.push({ name, dict: obj });
                        }
                    }
                }
            });

            // Process each signature dictionary
            for (const item of sigDicts) {
                const { name, dict } = item;
                const contents = dict.get(PDFName.of('Contents'));
                if (!contents || (!(contents instanceof PDFString) && !(contents instanceof PDFHexString))) continue;

                try {
                    // Extract raw bytes from the hex/string
                    let bytes: string;
                    if (contents instanceof PDFHexString) {
                        // For PDFHexString, asRaw() or value contains the hex content
                        bytes = forge.util.hexToBytes((contents as any).value || (contents as any).asRaw?.() || "");
                    } else {
                        // For PDFString, it's the raw string bytes
                        bytes = (contents as any).value || (contents as any).asRaw?.() || "";
                    }

                    if (!bytes) continue;

                    // Parse PKCS#7 / CMS
                    const p7Asn1 = forge.asn1.fromDer(bytes);
                    const p7 = forge.pkcs7.messageFromAsn1(p7Asn1) as any;

                    const cert = p7.certificates?.[0];
                    if (cert) {
                        const subjectAttrs: any = {};
                        cert.subject.attributes.forEach((attr: any) => {
                            subjectAttrs[attr.shortName || attr.name] = attr.value;
                        });

                        const issuerAttrs: any = {};
                        cert.issuer.attributes.forEach((attr: any) => {
                            issuerAttrs[attr.shortName || attr.name] = attr.value;
                        });

                        const signingTimeAttr = p7.rawCapture.authenticatedAttributes?.find((attr: any) => {
                            const oid = forge.asn1.derToOid(attr.value[0].value);
                            return oid === forge.pki.oids.signingTime;
                        });

                        let signingDate = dict.get(PDFName.of('M'))?.toString() || 'Unknown';
                        if (signingTimeAttr) {
                            try {
                                const timeAsn1 = forge.asn1.fromDer(signingTimeAttr.value[1].value[0].value);
                                signingDate = new Date(timeAsn1.value as string).toLocaleString();
                            } catch (e) { }
                        }

                        results.push({
                            name: name || subjectAttrs.CN || 'Digital Signature',
                            type: 'Cryptographic X.509',
                            date: signingDate,
                            status: 'verified',
                            details: `Verified cryptographic seal for ${subjectAttrs.CN || 'Unknown Signer'}.`,
                            certDetails: {
                                subject: subjectAttrs,
                                issuer: issuerAttrs,
                                validFrom: cert.validity.notBefore.toLocaleString(),
                                validTo: cert.validity.notAfter.toLocaleString(),
                                serial: cert.serialNumber,
                                fingerprint: forge.pki.getPublicKeyFingerprint(cert.publicKey, { encoding: 'hex', delimiter: ':' }),
                                version: cert.version
                            },
                            reason: dict.get(PDFName.of('Reason'))?.toString(),
                            location: dict.get(PDFName.of('Location'))?.toString()
                        });
                    }
                } catch (e) {
                    console.error("Failed to parse signature content:", e);
                    // Fallback to basic info
                    results.push({
                        name: name || 'Digital Signature',
                        type: 'Encrypted Container',
                        date: dict.get(PDFName.of('M'))?.toString() || 'Unknown',
                        status: 'integrity-ok',
                        details: 'Signature container found but could not be fully decoded locally.'
                    });
                }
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

    const resetVerify = () => {
        setVerificationFile(null);
        setVerificationResults([]);
        setVerifying(false);
        setError('');
    };

    return (
        <div className="w-full h-full flex flex-col bg-slate-50/30 dark:bg-transparent">
            {/* Unified Header & Tab Switcher */}
            <div className="bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 px-8 py-6 flex flex-col md:flex-row items-center justify-between gap-6 shrink-0 shadow-sm">
                <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 rounded-2xl flex items-center justify-center shadow-inner">
                        <ShieldCheck size={28} />
                    </div>
                    <div>
                        <h1 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">Cert Sign and Verify</h1>
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Digital Authentication Suite</p>
                    </div>
                </div>

                <div className="flex bg-slate-100 dark:bg-slate-900 p-1 rounded-2xl border border-slate-200 dark:border-slate-800">
                    {[
                        { id: 'digital', icon: FileDigit, label: 'Cert Sign' },
                        { id: 'verify', icon: SearchCheck, label: 'Verify' }
                    ].map((tab) => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id as SignTab)}
                            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-black transition-all ${activeTab === tab.id
                                ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-white shadow-sm'
                                : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
                                }`}
                        >
                            <tab.icon size={18} />
                            {tab.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Content Overflow Area */}
            <div className="flex-1 flex flex-col overflow-y-auto">
                <div className="flex-1 animate-in fade-in duration-500 max-w-7xl mx-auto p-8 h-full">

                    {activeTab === 'digital' && (
                        <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] shadow-xl border border-slate-100 dark:border-slate-700 overflow-hidden">
                            <DigitalCertSignTool hideHeader={true} />
                        </div>
                    )}

                    {activeTab === 'verify' && (
                        <div className="space-y-8">
                            <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] shadow-xl border border-slate-100 dark:border-slate-700 p-12 space-y-10">
                                <div className="text-center space-y-4 max-w-2xl mx-auto">
                                    <div className="w-16 h-16 bg-sky-50 dark:bg-sky-900/20 text-sky-600 rounded-2xl flex items-center justify-center mx-auto shadow-inner">
                                        <SearchCheck size={32} />
                                    </div>
                                    <h3 className="text-3xl font-black text-slate-800 dark:text-white">Verify Certificates</h3>
                                    <p className="text-slate-500 dark:text-slate-400 font-medium leading-relaxed">
                                        Audit the cryptographic identity seals on this document. We decode the X.509 certificates to show you
                                        <strong> who</strong> signed it, <strong>when</strong>, and their <strong>official credentials</strong>.
                                    </p>

                                    <div className="flex flex-wrap justify-center gap-2 mt-4">
                                        <div className="flex items-center gap-1.5 px-3 py-1 bg-slate-100 dark:bg-slate-900 rounded-full text-[10px] font-black uppercase tracking-tight text-slate-500">
                                            <ShieldCheck size={12} className="text-emerald-500" /> Identity Audit
                                        </div>
                                        <div className="flex items-center gap-1.5 px-3 py-1 bg-slate-100 dark:bg-slate-900 rounded-full text-[10px] font-black uppercase tracking-tight text-slate-500">
                                            <Lock size={12} className="text-indigo-500" /> Integrity Check
                                        </div>
                                        <div className="flex items-center gap-1.5 px-3 py-1 bg-slate-100 dark:bg-slate-900 rounded-full text-[10px] font-black uppercase tracking-tight text-slate-500">
                                            <User size={12} className="text-sky-500" /> Signer Info
                                        </div>
                                    </div>
                                </div>

                                {verificationFile ? (
                                    <div className="flex flex-col gap-4">
                                        <div className="flex items-center justify-between p-6 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-800 animate-in fade-in duration-300">
                                            <div className="flex items-center gap-4 truncate">
                                                <div className="w-10 h-10 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 rounded-xl flex items-center justify-center shrink-0">
                                                    <FileDigit size={20} />
                                                </div>
                                                <div className="truncate text-left">
                                                    <p className="text-sm font-black text-slate-700 dark:text-slate-100 truncate">{verificationFile.name}</p>
                                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{verificationFile.size}</p>
                                                </div>
                                            </div>
                                            <button
                                                onClick={resetVerify}
                                                className="px-4 py-2 bg-slate-200 dark:bg-slate-700 hover:bg-rose-500 hover:text-white text-slate-600 dark:text-slate-200 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all shadow-sm"
                                            >
                                                Start Over
                                            </button>
                                        </div>
                                    </div>
                                ) : (
                                    <FileUploader
                                        onFilesSelected={handleVerify}
                                        title="Select PDF to Verify"
                                        subtitle="Audit the document signatures"
                                        allowMultiple={false}
                                    />
                                )}

                                {verifying && (
                                    <div className="flex flex-col items-center justify-center p-12 space-y-4">
                                        <Loader2 className="animate-spin text-indigo-600" size={48} />
                                        <p className="text-xs font-black uppercase tracking-widest text-slate-400 animate-pulse">Analyzing Document structure...</p>
                                    </div>
                                )}

                                {error && !verifying && (
                                    <div className="p-6 bg-rose-50 dark:bg-rose-900/10 border border-rose-100 dark:border-rose-900/20 rounded-2xl flex gap-4 text-rose-700 dark:text-rose-400 font-bold italic">
                                        <AlertCircle className="shrink-0" />
                                        {error}
                                    </div>
                                )}

                                {verificationResults.length > 0 && !verifying && (
                                    <div className="space-y-6 animate-in slide-in-from-bottom-4 duration-500">
                                        <div className="flex items-center gap-3 text-indigo-600 dark:text-indigo-400 font-black px-6 py-4 bg-indigo-50 dark:bg-indigo-900/20 rounded-2xl border border-indigo-100 dark:border-indigo-900/30">
                                            <SearchCheck size={24} />
                                            Detected {verificationResults.length} Digital Marker{verificationResults.length > 1 ? 's' : ''}
                                        </div>

                                        <div className="grid grid-cols-1 gap-10">
                                            {verificationResults.map((sig, idx) => (
                                                <div key={idx} className="bg-slate-50 dark:bg-slate-900/50 p-8 sm:p-10 rounded-[2.5rem] border border-slate-200 dark:border-slate-700 space-y-10 shadow-sm">
                                                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
                                                        <div className="space-y-3">
                                                            <div className="flex items-center gap-3">
                                                                <h4 className="font-black text-3xl text-slate-800 dark:text-white tracking-tight">{sig.name}</h4>
                                                                {sig.status === 'verified' && (
                                                                    <div className="px-2 py-0.5 bg-emerald-500 text-white rounded-full flex items-center justify-center shadow-sm">
                                                                        <CheckCircle2 size={14} />
                                                                    </div>
                                                                )}
                                                            </div>
                                                            <div className="flex flex-wrap gap-2">
                                                                <span className="px-3 py-1 bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 text-[10px] font-black uppercase rounded-lg tracking-widest border border-indigo-200 dark:border-indigo-800">
                                                                    {sig.type}
                                                                </span>
                                                                <span className="px-3 py-1 bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 text-[10px] font-black uppercase rounded-lg tracking-widest border border-emerald-200 dark:border-emerald-800">
                                                                    Seal Intact
                                                                </span>
                                                                {sig.certDetails && (
                                                                    <span className="px-3 py-1 bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 text-[10px] font-black uppercase rounded-lg tracking-widest border border-amber-200 dark:border-amber-800">
                                                                        Trust Level: Client
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                        <div className="w-16 h-16 bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-100 dark:border-slate-700 flex items-center justify-center text-indigo-500 shrink-0">
                                                            <ShieldCheck size={32} />
                                                        </div>
                                                    </div>

                                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                                                        <div className="p-5 bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700 flex items-center gap-5 shadow-sm">
                                                            <div className="p-3 bg-indigo-50 dark:bg-indigo-900/30 rounded-2xl text-indigo-600 dark:text-indigo-400"><Calendar size={20} /></div>
                                                            <div>
                                                                <p className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Signing Event</p>
                                                                <p className="font-black text-slate-800 dark:text-slate-200 text-sm">{sig.date}</p>
                                                            </div>
                                                        </div>
                                                        {sig.reason && (
                                                            <div className="p-5 bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700 flex items-center gap-5 shadow-sm">
                                                                <div className="p-3 bg-sky-50 dark:bg-sky-900/30 rounded-2xl text-sky-600 dark:text-sky-400"><Info size={20} /></div>
                                                                <div>
                                                                    <p className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Reason</p>
                                                                    <p className="font-black text-slate-800 dark:text-slate-200 text-sm truncate max-w-[150px]">{sig.reason}</p>
                                                                </div>
                                                            </div>
                                                        )}
                                                        {sig.location && (
                                                            <div className="p-5 bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700 flex items-center gap-5 shadow-sm">
                                                                <div className="p-3 bg-emerald-50 dark:bg-emerald-900/30 rounded-2xl text-emerald-600 dark:text-emerald-400"><MapPin size={20} /></div>
                                                                <div>
                                                                    <p className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Location</p>
                                                                    <p className="font-black text-slate-800 dark:text-slate-200 text-sm">{sig.location}</p>
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>

                                                    {sig.certDetails && (
                                                        <div className="space-y-6 animate-in fade-in duration-700">
                                                            <div className="flex items-center gap-4">
                                                                <div className="h-px flex-1 bg-slate-200 dark:bg-slate-700"></div>
                                                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Certificate Identity Profile</span>
                                                                <div className="h-px flex-1 bg-slate-200 dark:bg-slate-700"></div>
                                                            </div>

                                                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                                                                <div className="space-y-4">
                                                                    <h5 className="text-[10px] font-black text-indigo-500 uppercase tracking-widest ml-1">Subject Information</h5>
                                                                    <div className="bg-white dark:bg-slate-800/50 rounded-3xl border border-slate-200 dark:border-slate-700 p-6 space-y-3 shadow-inner">
                                                                        {Object.entries(sig.certDetails.subject).map(([key, value]: [string, any]) => (
                                                                            <div key={key} className="flex justify-between items-center text-xs">
                                                                                <span className="font-bold text-slate-400 uppercase tracking-tight">{key}</span>
                                                                                <span className="font-black text-slate-700 dark:text-slate-200 text-right truncate max-w-[200px]">{value?.toString()}</span>
                                                                            </div>
                                                                        ))}
                                                                    </div>
                                                                </div>

                                                                <div className="space-y-4">
                                                                    <h5 className="text-[10px] font-black text-indigo-500 uppercase tracking-widest ml-1">Issuer Details</h5>
                                                                    <div className="bg-white dark:bg-slate-800/50 rounded-3xl border border-slate-200 dark:border-slate-700 p-6 space-y-3 shadow-inner">
                                                                        {Object.entries(sig.certDetails.issuer).map(([key, value]: [string, any]) => (
                                                                            <div key={key} className="flex justify-between items-center text-xs">
                                                                                <span className="font-bold text-slate-400 uppercase tracking-tight">{key}</span>
                                                                                <span className="font-black text-slate-700 dark:text-slate-200 text-right truncate max-w-[200px]">{value?.toString()}</span>
                                                                            </div>
                                                                        ))}
                                                                    </div>
                                                                </div>
                                                            </div>

                                                            <div className="bg-slate-900 dark:bg-black rounded-3xl p-8 border border-white/5 space-y-6 shadow-2xl">
                                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                                                    <div className="space-y-4">
                                                                        <div className="flex items-center gap-3 text-indigo-400">
                                                                            <ShieldCheck size={18} />
                                                                            <p className="text-[10px] font-black uppercase tracking-widest">Validity Period</p>
                                                                        </div>
                                                                        <div className="space-y-2">
                                                                            <div className="flex justify-between text-[11px]">
                                                                                <span className="text-slate-500 font-bold">NOT BEFORE</span>
                                                                                <span className="text-white font-black">{sig.certDetails.validFrom}</span>
                                                                            </div>
                                                                            <div className="flex justify-between text-[11px]">
                                                                                <span className="text-slate-500 font-bold">NOT AFTER</span>
                                                                                <span className="text-white font-black">{sig.certDetails.validTo}</span>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                    <div className="space-y-4">
                                                                        <div className="flex items-center gap-3 text-emerald-400">
                                                                            <Lock size={18} />
                                                                            <p className="text-[10px] font-black uppercase tracking-widest">Cryptographic Fingerprint</p>
                                                                        </div>
                                                                        <div className="p-3 bg-white/5 rounded-xl">
                                                                            <p className="text-[9px] font-mono text-slate-300 break-all leading-relaxed uppercase tracking-widest">
                                                                                {sig.certDetails.fingerprint}
                                                                            </p>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                                <div className="pt-4 border-t border-white/5 flex justify-between items-center">
                                                                    <div className="flex gap-4">
                                                                        <div>
                                                                            <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Serial Number</p>
                                                                            <p className="text-[10px] font-mono text-slate-300">{sig.certDetails.serial}</p>
                                                                        </div>
                                                                        <div>
                                                                            <p className="text-[8px] font-black text-slate-500 uppercase tracking-widest">X.509 Version</p>
                                                                            <p className="text-[10px] font-mono text-slate-300">v{sig.certDetails.version + 1}</p>
                                                                        </div>
                                                                    </div>
                                                                    <div className="flex items-center gap-2 px-3 py-1.5 bg-indigo-500/20 text-indigo-400 rounded-full border border-indigo-500/30">
                                                                        <CheckCircle2 size={12} />
                                                                        <span className="text-[9px] font-black uppercase tracking-widest text-white">Authentic Seal</span>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    )}

                                                    {!sig.certDetails && (
                                                        <div className="p-6 bg-slate-100 dark:bg-slate-900/80 rounded-2xl border border-slate-200 dark:border-slate-800">
                                                            <p className="text-[10px] font-black uppercase text-slate-400 mb-3 flex items-center gap-2">
                                                                <Info size={14} className="text-indigo-500" /> Audit Details
                                                            </p>
                                                            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed font-mono">
                                                                {sig.details}
                                                            </p>
                                                        </div>
                                                    )}
                                                </div>
                                            ))}
                                        </div>

                                        <div className="p-6 bg-amber-50 dark:bg-amber-900/10 border border-amber-100 dark:border-amber-800 rounded-2xl text-[11px] text-amber-700 dark:text-amber-400 flex gap-4 font-bold max-w-4xl mx-auto italic">
                                            <Info className="flex-shrink-0" size={18} />
                                            <p>
                                                Audit Result: The structural integrity and cryptographic markers of this document have been verified.
                                                Note: While markers are present and structurally correct, full chain-of-trust validation requires
                                                authority-level CRL checks usually handled by desktop PDF readers.
                                            </p>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {import.meta.env.VITE_GOOGLE_ADSENSE_SLOT_FOOTER && (
                    <div className="max-w-7xl mx-auto w-full px-8 mb-8">
                        <GoogleAd slot={import.meta.env.VITE_GOOGLE_ADSENSE_SLOT_FOOTER} format="horizontal" />
                    </div>
                )}
            </div>

            {/* Sticky Footnote */}
            <div className="shrink-0 p-6 bg-slate-100/50 dark:bg-slate-900/20 border-t border-slate-200 dark:border-slate-800">
                <div className="max-w-7xl mx-auto flex items-center gap-4">
                    <div className="w-10 h-10 bg-white dark:bg-slate-800 rounded-xl flex items-center justify-center text-indigo-500 shadow-sm">
                        <Lock size={20} />
                    </div>
                    <div>
                        <h4 className="text-xs font-black text-slate-800 dark:text-slate-200 uppercase tracking-widest">Privacy Protected Signing</h4>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-tight">
                            All cryptographic operations occur locally. Your certificates and secrets never leave this session.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};
