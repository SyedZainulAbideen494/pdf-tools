import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { FileUploader } from '../FileUploader';
import { ToolType, UploadedFile } from '../../types';
import { generatePdfHash, HashResult } from '../../services/pdfService';
import { Shield, Download, Copy, Check, Loader2, FileCheck, Hash as HashIcon, AlertCircle, Trash2, Files, Upload, CheckCircle, XCircle, AlertTriangle, Sparkles, RefreshCw, CheckCircle2, Layout } from 'lucide-react';
import { GoogleAd } from '../GoogleAd';
import { ToolInitialHeader } from '../ToolInitialHeader';

interface VerificationResult {
    filename: string;
    status: 'match' | 'mismatch' | 'not-found' | 'error';
    expectedHashes?: { [algorithm: string]: string };
    actualHashes?: { [algorithm: string]: string };
    message?: string;
}

export const HashTool = ({ initialFile = null, onSelectTool }: { initialFile?: UploadedFile | null, onSelectTool?: (tool: ToolType) => void }) => {
    const { t } = useTranslation();
    const [mode, setMode] = useState<'generate' | 'verify'>('generate');
    const [files, setFiles] = useState<UploadedFile[]>([]);

    // Load initialFile when provided
    useEffect(() => {
        if (initialFile) {
            handleFileSelected([initialFile]);
        }
    }, [initialFile]);
    const [jsonFiles, setJsonFiles] = useState<UploadedFile[]>([]);
    const [hashResults, setHashResults] = useState<HashResult[]>([]);
    const [verificationResults, setVerificationResults] = useState<VerificationResult[]>([]);
    const [referenceData, setReferenceData] = useState<any>(null); // For legacy or single multi-file JSON
    const [loading, setLoading] = useState(false);
    const [copiedHash, setCopiedHash] = useState<string | null>(null);
    const [selectedAlgorithms, setSelectedAlgorithms] = useState<string[]>(['SHA-256']);
    const [processingProgress, setProcessingProgress] = useState({ current: 0, total: 0 });

    const algorithms = [
        { id: 'SHA-1', name: 'SHA-1', desc: t('hash_tool.sha1_desc') },
        { id: 'SHA-256', name: 'SHA-256', desc: t('hash_tool.sha256_desc') },
        { id: 'SHA-384', name: 'SHA-384', desc: t('hash_tool.sha384_desc') },
        { id: 'SHA-512', name: 'SHA-512', desc: t('hash_tool.sha512_desc') },
    ];

    const handleFileSelected = async (uploadedFiles: UploadedFile[]) => {
        if (uploadedFiles.length > 0) {
            setFiles(uploadedFiles);
            setHashResults([]);
            await generateHashes(uploadedFiles);
        }
    };

    const generateHashes = async (uploadedFiles: UploadedFile[]) => {
        setLoading(true);
        setProcessingProgress({ current: 0, total: uploadedFiles.length });
        const results: HashResult[] = [];

        try {
            for (let i = 0; i < uploadedFiles.length; i++) {
                setProcessingProgress({ current: i + 1, total: uploadedFiles.length });
                const result = await generatePdfHash(uploadedFiles[i].file, selectedAlgorithms);
                results.push(result);
            }
            setHashResults(results);
        } catch (error) {
            console.error('Hash generation error:', error);
            alert(t('hash_tool.error_generate'));
        } finally {
            setLoading(false);
            setProcessingProgress({ current: 0, total: 0 });
        }
    };

    const toggleAlgorithm = (algoId: string) => {
        setSelectedAlgorithms(prev => {
            if (prev.includes(algoId)) {
                // Don't allow deselecting all
                if (prev.length === 1) return prev;
                return prev.filter(id => id !== algoId);
            } else {
                return [...prev, algoId];
            }
        });
    };

    const copyToClipboard = async (text: string, hashId: string) => {
        try {
            await navigator.clipboard.writeText(text);
            setCopiedHash(hashId);
            setTimeout(() => setCopiedHash(null), 2000);
        } catch (err) {
            console.error('Failed to copy:', err);
        }
    };

    const downloadJSON = () => {
        if (hashResults.length === 0) return;

        const jsonData = hashResults.length === 1
            ? JSON.stringify(hashResults[0], null, 2)
            : JSON.stringify({ files: hashResults, generatedAt: new Date().toISOString() }, null, 2);

        const blob = new Blob([jsonData], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = hashResults.length === 1
            ? `${hashResults[0].filename}_hash.json`
            : `batch_hash_${hashResults.length}_files.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    const removeFile = (index: number) => {
        setFiles(prev => prev.filter((_, i) => i !== index));
        setHashResults(prev => prev.filter((_, i) => i !== index));
    };

    const handleVerifyUpload = async (uploadedFiles: UploadedFile[]) => {
        const pdfs = uploadedFiles.filter(f => f.file.name.toLowerCase().endsWith('.pdf'));
        const jsons = uploadedFiles.filter(f => f.file.name.toLowerCase().endsWith('.json'));

        if (pdfs.length > 0) {
            setFiles(prev => [...prev, ...pdfs]);
        }

        if (jsons.length > 0) {
            setJsonFiles(prev => [...prev, ...jsons]);
            // Process new JSON files to extract algorithms and potential reference data
            for (const jsonFile of jsons) {
                try {
                    const text = await jsonFile.file.text();
                    const data = JSON.parse(text);

                    // Basic validation and algorithm extraction
                    let algos: string[] = [];
                    if (data.files && data.files.length > 0) {
                        algos = Object.keys(data.files[0].hashes);
                    } else if (data.hashes) {
                        algos = Object.keys(data.hashes);
                    }

                    if (algos.length > 0) {
                        setSelectedAlgorithms(prev => Array.from(new Set([...prev, ...algos])));
                    }
                } catch (e) {
                    console.error('Invalid JSON file:', jsonFile.name);
                }
            }
        }
    };

    const removeJsonFile = (index: number) => {
        setJsonFiles(prev => prev.filter((_, i) => i !== index));
    };

    const removePdfFile = (index: number) => {
        setFiles(prev => prev.filter((_, i) => i !== index));
    };

    const handleVerifyAction = async () => {
        if (jsonFiles.length === 0) {
            alert(t('hash_tool.error_verify_json'));
            return;
        }
        if (files.length === 0) {
            alert(t('hash_tool.error_verify_pdf'));
            return;
        }

        setVerificationResults([]);
        await verifyHashes();
    };

    const verifyHashes = async () => {
        setLoading(true);
        setProcessingProgress({ current: 0, total: files.length });
        const results: VerificationResult[] = [];

        try {
            // 1. Load and parse all JSON files into a flat list of references
            const allReferences: any[] = [];
            for (const jsonFile of jsonFiles) {
                try {
                    const text = await jsonFile.file.text();
                    const data = JSON.parse(text);
                    if (data.files) {
                        allReferences.push(...data.files);
                    } else {
                        allReferences.push(data);
                    }
                } catch (e) {
                    console.error('Error parsing JSON reference:', jsonFile.name);
                }
            }

            // 2. Process each PDF
            for (let i = 0; i < files.length; i++) {
                setProcessingProgress({ current: i + 1, total: files.length });
                const pdfFile = files[i];

                // FIND MATCHING REFERENCE
                // Strategy A: Filename match
                let reference = allReferences.find((ref: any) => ref.filename === pdfFile.name);

                // Strategy B: Size match if exactly one reference file exists or name match failed
                if (!reference) {
                    const sizeMatches = allReferences.filter((ref: any) => ref.fileSize === pdfFile.file.size);
                    if (sizeMatches.length === 1) {
                        reference = sizeMatches[0];
                    }
                }

                // Strategy C: 1-to-1 fallback
                if (!reference && allReferences.length === 1 && files.length === 1) {
                    reference = allReferences[0];
                }

                if (!reference) {
                    results.push({
                        filename: pdfFile.name,
                        status: 'not-found',
                        message: t('hash_tool.status_not_found')
                    });
                    continue;
                }

                // Generate new hashes based on algorithms present in the reference
                const algosToCompute = Object.keys(reference.hashes);
                const actualHash = await generatePdfHash(pdfFile.file, algosToCompute);

                // Compare hashes (case-insensitive)
                let allMatch = true;
                for (const algo of algosToCompute) {
                    const expected = String(reference.hashes[algo]).toLowerCase();
                    const actual = String(actualHash.hashes[algo]).toLowerCase();

                    if (expected !== actual) {
                        allMatch = false;
                    }
                }

                results.push({
                    filename: pdfFile.name,
                    status: allMatch ? 'match' : 'mismatch',
                    expectedHashes: reference.hashes,
                    actualHashes: actualHash.hashes,
                    message: allMatch
                        ? t('hash_tool.status_match')
                        : t('hash_tool.status_mismatch')
                });
            }

            setVerificationResults(results);
        } catch (error) {
            console.error('Verification error:', error);
            alert(t('hash_tool.error_verify'));
        } finally {
            setLoading(false);
            setProcessingProgress({ current: 0, total: 0 });
        }
    };

    const resetAll = () => {
        setFiles([]);
        setJsonFiles([]);
        setHashResults([]);
        setVerificationResults([]);
        setReferenceData(null);
    };

    const formatFileSize = (bytes: number): string => {
        if (bytes < 1024) return bytes + ' B';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + ' KB';
        return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
    };

    return (
        <div className="max-w-5xl mx-auto p-4 sm:p-6 lg:p-8">
            {/* Header */}
            <ToolInitialHeader
                title={mode === 'generate' ? t('hash_tool.cryptographic_hash') : t('hash_tool.verify_integrity')}
                subtitle={mode === 'generate'
                    ? t('hash_tool.generate_desc')
                    : t('hash_tool.verify_desc')}
                icon={Shield}
                shareTitle={`${t("Generate PDF Hash Title")} | CraniumIT - PDF Tools`}
                afterHeader={onSelectTool ? (
                    <div className="flex justify-center mb-6 -mt-8">
                        <button
                            onClick={() => onSelectTool(ToolType.HASH_MOBILE)}
                            className="flex items-center gap-2 px-4 py-2 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-xl text-xs font-black uppercase tracking-widest border border-indigo-100 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-all shadow-sm"
                        >
                            <Layout size={16} />
                            {t("Switch to mobile version")}
                        </button>
                    </div>
                ) : undefined}
            />

            <div className="flex justify-center mt-4 mb-12">
                <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm">
                    <button
                        onClick={() => { setMode('generate'); resetAll(); }}
                        className={`flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold text-sm transition-all ${mode === 'generate'
                            ? 'bg-white dark:bg-slate-700 text-indigo-600 shadow-sm'
                            : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                            }`}
                    >
                        <HashIcon size={18} />
                        {t('hash_tool.generate_mode')}
                    </button>
                    <button
                        onClick={() => { setMode('verify'); resetAll(); }}
                        className={`flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold text-sm transition-all ${mode === 'verify'
                            ? 'bg-white dark:bg-slate-700 text-indigo-600 shadow-sm'
                            : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                            }`}
                    >
                        <CheckCircle size={18} />
                        {t('hash_tool.verify_mode')}
                    </button>
                </div>
            </div>

            {/* Algorithm Selection - Only in Generate Mode */}
            {mode === 'generate' && (
                <div className="mb-6 bg-white dark:bg-slate-800 rounded-2xl shadow-lg border border-slate-200 dark:border-slate-700 p-6">
                    <div className="flex items-center gap-2 mb-4">
                        <HashIcon className="text-emerald-600 dark:text-emerald-400" size={20} />
                        <h2 className="text-lg font-bold text-slate-800 dark:text-white">{t('hash_tool.select_algorithms')}</h2>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        {algorithms.map(algo => (
                            <button
                                key={algo.id}
                                onClick={() => toggleAlgorithm(algo.id)}
                                className={`p-4 rounded-xl border-2 transition-all ${selectedAlgorithms.includes(algo.id)
                                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300 shadow-sm'
                                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-600'
                                    }`}
                            >
                                <div className="font-bold text-sm mb-1">{algo.name}</div>
                                <div className="text-xs opacity-75">{algo.desc}</div>
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {/* File Upload - Generate Mode */}
            {mode === 'generate' && files.length === 0 && (
                <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-lg border border-slate-200 dark:border-slate-700 p-8">
                    <FileUploader
                        onFilesSelected={handleFileSelected}
                        accept=".pdf"
                        multiple={true}
                        maxFiles={50}
                    />
                </div>
            )}

            {/* Verification Mode UI */}
            {mode === 'verify' && verificationResults.length === 0 && !loading && (
                <div className="space-y-6">
                    {/* Integrated Uploader */}
                    <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-lg border border-slate-200 dark:border-slate-700 p-8">
                        <div className="text-center mb-6">
                            <div className="inline-flex items-center justify-center w-12 h-12 bg-emerald-100 dark:bg-emerald-900/30 rounded-xl mb-3">
                                <FileCheck className="text-emerald-600 dark:text-emerald-400" size={24} />
                            </div>
                            <h3 className="font-bold text-lg text-slate-800 dark:text-white mb-2">{t('hash_tool.upload_pdfs_json')}</h3>
                            <p className="text-sm text-slate-600 dark:text-slate-400">
                                {t('hash_tool.drag_drop_desc')}
                            </p>
                        </div>
                        <FileUploader
                            onFilesSelected={handleVerifyUpload}
                            accept=".pdf,.json"
                            multiple={true}
                            maxFiles={50}
                            title={t('hash_tool.drop_here')}
                            subtitle={t('hash_tool.match_automatically')}
                        />
                    </div>

                    {/* Pending Files List */}
                    {(files.length > 0 || jsonFiles.length > 0) && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {/* JSON References */}
                            <div className="bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
                                <div className="flex items-center justify-between mb-4">
                                    <h4 className="font-bold text-sm text-slate-700 dark:text-slate-300 flex items-center gap-2">
                                        <Upload className="text-blue-500" size={16} />
                                        {t('hash_tool.json_references', { count: jsonFiles.length })}
                                    </h4>
                                </div>
                                <div className="space-y-2 max-h-48 overflow-y-auto pr-2">
                                    {jsonFiles.length === 0 ? (
                                        <p className="text-xs text-slate-500 italic">{t('hash_tool.no_json_yet')}</p>
                                    ) : (
                                        jsonFiles.map((f, i) => (
                                            <div key={i} className="flex items-center justify-between bg-white dark:bg-slate-800 p-2 rounded-lg border border-slate-100 dark:border-slate-700">
                                                <span className="text-xs font-medium text-slate-600 dark:text-slate-400 truncate max-w-[200px]">{f.name}</span>
                                                <button onClick={() => removeJsonFile(i)} className="text-slate-400 hover:text-red-500 p-1"><Trash2 size={14} /></button>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>

                            {/* PDF Files to Verify */}
                            <div className="bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
                                <div className="flex items-center justify-between mb-4">
                                    <h4 className="font-bold text-sm text-slate-700 dark:text-slate-300 flex items-center gap-2">
                                        <Files className="text-emerald-500" size={16} />
                                        {t('hash_tool.pdfs_to_verify', { count: files.length })}
                                    </h4>
                                </div>
                                <div className="space-y-2 max-h-48 overflow-y-auto pr-2">
                                    {files.length === 0 ? (
                                        <p className="text-xs text-slate-500 italic">{t('hash_tool.no_pdfs_yet')}</p>
                                    ) : (
                                        files.map((f, i) => (
                                            <div key={i} className="flex items-center justify-between bg-white dark:bg-slate-800 p-2 rounded-lg border border-slate-100 dark:border-slate-700">
                                                <span className="text-xs font-medium text-slate-600 dark:text-slate-400 truncate max-w-[200px]">{f.name}</span>
                                                <button onClick={() => removePdfFile(i)} className="text-slate-400 hover:text-red-500 p-1"><Trash2 size={14} /></button>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Verify Button */}
                    <div className="flex justify-center">
                        <button
                            onClick={handleVerifyAction}
                            disabled={files.length === 0 || jsonFiles.length === 0}
                            className={`flex items-center gap-2 px-8 py-4 rounded-xl font-bold text-white shadow-lg transition-all ${files.length > 0 && jsonFiles.length > 0
                                ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:shadow-emerald-500/25 hover:-translate-y-0.5'
                                : 'bg-slate-400 cursor-not-allowed'
                                }`}
                        >
                            <Shield size={20} />
                            {t('hash_tool.verify_now')}
                        </button>
                    </div>
                </div>
            )}

            {/* Loading State */}
            {loading && (
                <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-lg border border-slate-200 dark:border-slate-700 p-12">
                    <div className="flex flex-col items-center justify-center">
                        <Loader2 className="animate-spin text-emerald-600 dark:text-emerald-400 mb-4" size={48} />
                        <p className="text-slate-600 dark:text-slate-400 font-medium mb-2">{t('hash_tool.generating_hashes')}</p>
                        <p className="text-sm text-slate-500 dark:text-slate-500">
                            {t('hash_tool.processing_progress', processingProgress)}
                        </p>
                        <div className="w-full max-w-md mt-4 bg-slate-200 dark:bg-slate-700 rounded-full h-2">
                            <div
                                className="bg-emerald-600 h-2 rounded-full transition-all duration-300"
                                style={{ width: `${(processingProgress.current / processingProgress.total) * 100}%` }}
                            />
                        </div>
                    </div>
                </div>
            )}

            {/* Hash Results */}
            {hashResults.length > 0 && !loading && (
                <div className="space-y-6">
                    {/* Summary Card */}
                    <div className="bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-900/20 dark:to-teal-900/20 rounded-2xl shadow-lg border border-emerald-200 dark:border-emerald-800 p-6">
                        <div className="flex items-start gap-4">
                            <div className="p-3 bg-emerald-600 dark:bg-emerald-500 rounded-xl">
                                <Files className="text-white" size={24} />
                            </div>
                            <div className="flex-1">
                                <h3 className="font-bold text-lg text-slate-800 dark:text-white mb-2">{t('hash_tool.batch_summary')}</h3>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                                    <div>
                                        <span className="text-slate-600 dark:text-slate-400">{t('hash_tool.total_files')}</span>
                                        <p className="font-medium text-slate-800 dark:text-white">{hashResults.length}</p>
                                    </div>
                                    <div>
                                        <span className="text-slate-600 dark:text-slate-400">{t('hash_tool.algorithms_used')}</span>
                                        <p className="font-medium text-slate-800 dark:text-white">{selectedAlgorithms.join(', ')}</p>
                                    </div>
                                    <div>
                                        <span className="text-slate-600 dark:text-slate-400">{t('hash_tool.generated')}</span>
                                        <p className="font-medium text-slate-800 dark:text-white">{new Date().toLocaleString()}</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Individual File Results */}
                    {hashResults.map((result, index) => (
                        <div key={index} className="bg-white dark:bg-slate-800 rounded-2xl shadow-lg border border-slate-200 dark:border-slate-700 p-6">
                            {/* File Header */}
                            <div className="flex items-start justify-between mb-4 pb-4 border-b border-slate-200 dark:border-slate-700">
                                <div className="flex items-start gap-3 flex-1">
                                    <div className="p-2 bg-emerald-100 dark:bg-emerald-900/30 rounded-lg">
                                        <FileCheck className="text-emerald-600 dark:text-emerald-400" size={20} />
                                    </div>
                                    <div className="flex-1">
                                        <h4 className="font-bold text-slate-800 dark:text-white break-all">{result.filename}</h4>
                                        <p className="text-sm text-slate-500 dark:text-slate-400">
                                            {formatFileSize(result.fileSize)} • {new Date(result.timestamp).toLocaleString()}
                                        </p>
                                    </div>
                                </div>
                                <button
                                    onClick={() => removeFile(index)}
                                    className="p-2 text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-all"
                                    title={t('hash_tool.remove_file')}
                                >
                                    <Trash2 size={18} />
                                </button>
                            </div>

                            {/* Hash Values */}
                            <div className="space-y-3">
                                {Object.entries(result.hashes).map(([algorithm, hash]: [string, string]) => {
                                    const hashId = `${index}-${algorithm}`;
                                    return (
                                        <div key={algorithm} className="bg-slate-50 dark:bg-slate-900 rounded-xl p-4 border border-slate-200 dark:border-slate-700">
                                            <div className="flex items-center justify-between mb-2">
                                                <span className="font-bold text-sm text-emerald-600 dark:text-emerald-400">{algorithm}</span>
                                                <button
                                                    onClick={() => copyToClipboard(hash, hashId)}
                                                    className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 rounded-lg transition-all"
                                                >
                                                    {copiedHash === hashId ? (
                                                        <>
                                                            <Check size={14} />
                                                            {t('hash_tool.copied')}
                                                        </>
                                                    ) : (
                                                        <>
                                                            <Copy size={14} />
                                                            {t('hash_tool.copy')}
                                                        </>
                                                    )}
                                                </button>
                                            </div>
                                            <code className="block text-xs text-slate-700 dark:text-slate-300 font-mono break-all bg-white dark:bg-slate-950 p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                                                {hash}
                                            </code>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    ))}

                    {/* Verification Info */}
                    <div className="bg-blue-50 dark:bg-blue-900/20 rounded-2xl shadow-lg border border-blue-200 dark:border-blue-800 p-6">
                        <div className="flex items-start gap-3">
                            <AlertCircle className="text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" size={20} />
                            <div>
                                <h4 className="font-bold text-blue-900 dark:text-blue-100 mb-2">{t('hash_tool.how_to_verify')}</h4>
                                <p className="text-sm text-blue-800 dark:text-blue-200 mb-2">
                                    {t('hash_tool.how_to_verify_desc')}
                                </p>
                                <ol className="text-sm text-blue-800 dark:text-blue-200 space-y-1 list-decimal list-inside">
                                    <li>{t('hash_tool.step_1')}</li>
                                    <li>{t('hash_tool.step_2')}</li>
                                    <li>{t('hash_tool.step_3')}</li>
                                    <li>{t('hash_tool.step_4')}</li>
                                </ol>
                            </div>
                        </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex flex-col sm:flex-row gap-3">
                        <button
                            onClick={downloadJSON}
                            className="flex-1 flex items-center justify-center gap-2 px-6 py-4 bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-bold rounded-xl shadow-lg shadow-emerald-500/25 hover:shadow-emerald-500/40 hover:-translate-y-0.5 transition-all"
                        >
                            <Download size={20} />
                            {hashResults.length > 1 ? t('hash_tool.download_all_hashes') : t('hash_tool.download_hash')}
                        </button>
                        <button
                            onClick={() => {
                                setFiles([]);
                                setHashResults([]);
                            }}
                            className="flex-1 flex items-center justify-center gap-2 px-6 py-4 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold rounded-xl hover:bg-slate-300 dark:hover:bg-slate-600 transition-all"
                        >
                            <HashIcon size={20} />
                            {hashResults.length > 1 ? t('hash_tool.hash_more') : t('hash_tool.hash_another')}
                        </button>
                    </div>
                </div>
            )}

            {/* Verification Results */}
            {verificationResults.length > 0 && !loading && (
                <div className="space-y-6">
                    {/* Summary Card */}
                    <div className="bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 rounded-2xl shadow-lg border border-blue-200 dark:border-blue-800 p-6">
                        <div className="flex items-start gap-4">
                            <div className="p-3 bg-blue-600 dark:bg-blue-500 rounded-xl">
                                <Shield className="text-white" size={24} />
                            </div>
                            <div className="flex-1">
                                <h3 className="font-bold text-lg text-slate-800 dark:text-white mb-2">{t('hash_tool.verification_results')}</h3>
                                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-sm">
                                    <div>
                                        <span className="text-slate-600 dark:text-slate-400">{t('hash_tool.total_files')}</span>
                                        <p className="font-medium text-slate-800 dark:text-white">{verificationResults.length}</p>
                                    </div>
                                    <div>
                                        <span className="text-green-600 dark:text-green-400">{t('hash_tool.verified')}</span>
                                        <p className="font-medium text-green-700 dark:text-green-300">
                                            {verificationResults.filter(r => r.status === 'match').length}
                                        </p>
                                    </div>
                                    <div>
                                        <span className="text-red-600 dark:text-red-400">{t('hash_tool.tampered')}</span>
                                        <p className="font-medium text-red-700 dark:text-red-300">
                                            {verificationResults.filter(r => r.status === 'mismatch').length}
                                        </p>
                                    </div>
                                    <div>
                                        <span className="text-yellow-600 dark:text-yellow-400">{t('hash_tool.not_found')}</span>
                                        <p className="font-medium text-yellow-700 dark:text-yellow-300">
                                            {verificationResults.filter(r => r.status === 'not-found').length}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Individual Verification Results */}
                    {verificationResults.map((result, index) => {
                        const statusConfig = {
                            match: {
                                bg: 'bg-green-50 dark:bg-green-900/20',
                                border: 'border-green-200 dark:border-green-800',
                                icon: CheckCircle,
                                iconColor: 'text-green-600 dark:text-green-400',
                                iconBg: 'bg-green-100 dark:bg-green-900/30'
                            },
                            mismatch: {
                                bg: 'bg-red-50 dark:bg-red-900/20',
                                border: 'border-red-200 dark:border-red-800',
                                icon: XCircle,
                                iconColor: 'text-red-600 dark:text-red-400',
                                iconBg: 'bg-red-100 dark:bg-red-900/30'
                            },
                            'not-found': {
                                bg: 'bg-yellow-50 dark:bg-yellow-900/20',
                                border: 'border-yellow-200 dark:border-yellow-800',
                                icon: AlertTriangle,
                                iconColor: 'text-yellow-600 dark:text-yellow-400',
                                iconBg: 'bg-yellow-100 dark:bg-yellow-900/30'
                            },
                            error: {
                                bg: 'bg-slate-50 dark:bg-slate-900/20',
                                border: 'border-slate-200 dark:border-slate-800',
                                icon: AlertCircle,
                                iconColor: 'text-slate-600 dark:text-slate-400',
                                iconBg: 'bg-slate-100 dark:bg-slate-900/30'
                            }
                        };

                        const config = statusConfig[result.status];
                        const StatusIcon = config.icon;

                        return (
                            <div key={index} className={`rounded-2xl shadow-lg border p-6 ${config.bg} ${config.border}`}>
                                {/* File Header */}
                                <div className="flex items-start gap-3 mb-4">
                                    <div className={`p-2 rounded-lg ${config.iconBg}`}>
                                        <StatusIcon className={config.iconColor} size={20} />
                                    </div>
                                    <div className="flex-1">
                                        <h4 className="font-bold text-slate-800 dark:text-white break-all">{result.filename}</h4>
                                        <p className={`text-sm font-medium mt-1 ${config.iconColor}`}>
                                            {result.message}
                                        </p>
                                    </div>
                                </div>

                                {/* Hash Comparison */}
                                {result.expectedHashes && result.actualHashes && (
                                    <div className="space-y-3 mt-4">
                                        {Object.keys(result.expectedHashes).map(algorithm => {
                                            const expected = result.expectedHashes![algorithm];
                                            const actual = result.actualHashes![algorithm];
                                            const matches = String(expected).toLowerCase() === String(actual).toLowerCase();

                                            return (
                                                <div key={algorithm} className="bg-white dark:bg-slate-950 rounded-xl p-4 border border-slate-200 dark:border-slate-800">
                                                    <div className="flex items-center justify-between mb-2">
                                                        <span className="font-bold text-sm text-slate-700 dark:text-slate-300">{algorithm}</span>
                                                        {matches ? (
                                                            <span className="flex items-center gap-1 text-xs font-medium text-green-600 dark:text-green-400">
                                                                <CheckCircle size={14} />
                                                                {t('hash_tool.match')}
                                                            </span>
                                                        ) : (
                                                            <span className="flex items-center gap-1 text-xs font-medium text-red-600 dark:text-red-400">
                                                                <XCircle size={14} />
                                                                {t('hash_tool.mismatch')}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="space-y-2">
                                                        <div>
                                                            <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">{t('hash_tool.expected')}</p>
                                                            <code className={`block text-xs font-mono break-all p-2 rounded ${matches ? 'bg-green-50 dark:bg-green-950 text-green-700 dark:text-green-300' : 'bg-red-50 dark:bg-red-950 text-red-700 dark:text-red-300'}`}>
                                                                {expected}
                                                            </code>
                                                        </div>
                                                        <div>
                                                            <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">{t('hash_tool.actual')}</p>
                                                            <code className={`block text-xs font-mono break-all p-2 rounded ${matches ? 'bg-green-50 dark:bg-green-950 text-green-700 dark:text-green-300' : 'bg-red-50 dark:bg-red-950 text-red-700 dark:text-red-300'}`}>
                                                                {actual}
                                                            </code>
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        );
                    })}

                    {/* Action Buttons */}
                    <div className="flex flex-col sm:flex-row gap-3">
                        <button
                            onClick={resetAll}
                            className="flex-1 flex items-center justify-center gap-2 px-6 py-4 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-bold rounded-xl shadow-lg shadow-blue-500/25 hover:shadow-blue-500/40 hover:-translate-y-0.5 transition-all"
                        >
                            <CheckCircle size={20} />
                            {t('hash_tool.verify_more')}
                        </button>
                    </div>
                </div>
            )}

            {/* TECHNOLOGY BEHIND THE MAGIC SECTION */}
            <div className="mt-12 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
                <div className="relative p-8 rounded-[2.5rem] bg-gradient-to-br from-indigo-50/50 to-sky-50/50 dark:from-indigo-900/10 dark:to-sky-900/10 border border-indigo-100 dark:border-indigo-800 overflow-hidden shadow-sm">
                    <div className="absolute -right-8 -bottom-8 opacity-[0.03] dark:opacity-[0.05] pointer-events-none">
                        <Shield size={200} />
                    </div>

                    <div className="relative z-10 space-y-8">
                        <div className="flex items-center gap-4">
                            <div className="w-14 h-14 bg-white dark:bg-slate-800 rounded-2xl flex items-center justify-center shadow-sm border border-slate-100 dark:border-slate-800">
                                <Shield size={28} className="text-indigo-600 dark:text-indigo-400" />
                            </div>
                            <div>
                                <h2 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">{t('hash_info.title')}</h2>
                                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest leading-none mt-1">{t('hash_info.subtitle')}</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                            <div className="space-y-5">
                                <div className="flex items-center gap-2">
                                    <div className="w-10 h-10 bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 rounded-xl flex items-center justify-center shrink-0 shadow-sm">
                                        <RefreshCw size={20} />
                                    </div>
                                    <h3 className="font-black text-xl text-slate-800 dark:text-white">{t('hash_info.what_title')}</h3>
                                </div>
                                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed font-bold">
                                    {t('hash_info.what_desc')}
                                </p>
                                <ul className="space-y-3">
                                    {[1, 2, 3, 4].map((i) => (
                                        <li key={i} className="flex items-start gap-3 group">
                                            <div className="mt-1.5 w-2 h-2 rounded-full bg-indigo-500 group-hover:scale-125 transition-transform shrink-0 shadow-sm shadow-indigo-500/20" />
                                            <span className="text-sm text-slate-600 dark:text-slate-400 font-bold group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                                                {t(`hash_info.what_item${i}`)}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            </div>

                            <div className="space-y-5">
                                <div className="flex items-center gap-2">
                                    <div className="w-10 h-10 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-xl flex items-center justify-center shrink-0 shadow-sm">
                                        <CheckCircle2 size={20} />
                                    </div>
                                    <h3 className="font-black text-xl text-slate-800 dark:text-white">{t('hash_info.why_title')}</h3>
                                </div>
                                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed font-bold">
                                    {t('hash_info.why_desc')}
                                </p>
                                <ul className="space-y-3">
                                    {[1, 2, 3, 4].map((i) => (
                                        <li key={i} className="flex items-start gap-3 group">
                                            <div className="mt-1.5 w-2 h-2 rounded-full bg-emerald-500 group-hover:scale-125 transition-transform shrink-0 shadow-sm shadow-emerald-500/20" />
                                            <span className="text-sm text-slate-600 dark:text-slate-400 font-bold group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                                                {t(`hash_info.why_item${i}`)}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </div>

                        {/* Tech Deep Dive Section */}
                        <div className="pt-8 border-t border-slate-100 dark:border-slate-800">
                            <div className="flex items-center gap-3 mb-6">
                                <div className="w-10 h-10 bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 rounded-xl flex items-center justify-center shrink-0 shadow-sm">
                                    <Sparkles size={20} />
                                </div>
                                <div>
                                    <h3 className="font-black text-xl text-slate-800 dark:text-white">{t('hash_info.tech_title')}</h3>
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">{t('hash_info.tech_subtitle')}</p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                {[1, 2, 3, 4].map((i) => (
                                    <div key={i} className="p-4 rounded-2xl bg-white/50 dark:bg-slate-800/50 border border-indigo-50 dark:border-indigo-900/20 hover:border-indigo-200 transition-colors">
                                        <h4 className="font-black text-sm text-indigo-600 dark:text-indigo-400 mb-1">{t(`hash_info.tech_item${i}`)}</h4>
                                        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{t(`hash_info.tech_item${i}_desc`)}</p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {import.meta.env.VITE_GOOGLE_ADSENSE_SLOT_FOOTER && (
                <div className="mt-12 pt-8 border-t border-slate-100 dark:border-slate-800">
                    <GoogleAd slot={import.meta.env.VITE_GOOGLE_ADSENSE_SLOT_FOOTER} format="horizontal" />
                </div>
            )}
        </div>
    );
};
