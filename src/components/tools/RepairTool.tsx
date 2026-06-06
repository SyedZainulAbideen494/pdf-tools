import React, { useState, useEffect } from 'react';
import { FileUploader } from '../FileUploader';
import { UploadedFile, MergeStatus } from '../../types';
import { repairPdf, formatFileSize, analyzePdfStructure, PdfAnalysisResult, setPdfMetadata, getDefaultPdfProducer } from '../../services/pdfService';
import { corruptPdf, CorruptionOptions, getCorruptionDescription, getCorruptionSeverity, getCorruptionRepairability } from '../../services/pdfCorruptionService';
import { Download, Loader2, AlertCircle, Wrench, Trash2, CheckCircle2, File as FileIcon, RefreshCw, Activity, Search, FileCode, ChevronRight, AlertTriangle, Sparkles } from 'lucide-react';
import { GoogleAd } from '../GoogleAd';
import { ToolInitialHeader } from '../ToolInitialHeader';
import { EthicalGuidelinesWarning } from '../EthicalGuidelinesWarning';
import { useTranslation } from 'react-i18next';
import JSZip from 'jszip';
import * as pdfjsLib from 'pdfjs-dist';
import { ProtectedDocumentModal } from '../ProtectedDocumentModal';
import { EncryptionWarningModal } from '../EncryptionWarningModal';
import { PDFDocument } from 'pdf-lib';

// Set worker
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

type Tab = 'repair' | 'analyze' | 'corrupt';

export const RepairTool = ({ initialFile = null }: { initialFile?: UploadedFile | null }) => {
    const { t } = useTranslation();
    const [activeTab, setActiveTab] = useState<Tab>('repair');
    const [showProtectedModal, setShowProtectedModal] = useState(false);
    const [showEncryptedModal, setShowEncryptedModal] = useState(false);
    const [encryptedFileName, setEncryptedFileName] = useState('');
    const [encryptedFileType, setEncryptedFileType] = useState('');
    const [files, setFiles] = useState<UploadedFile[]>([]);

    // Load initialFile when provided
    useEffect(() => {
        if (initialFile) {
            handleFilesSelected([initialFile]);
        }
    }, [initialFile]);

    // Repair State
    const [status, setStatus] = useState<MergeStatus>(MergeStatus.IDLE);
    const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [progress, setProgress] = useState<number>(0);
    const [repairedSize, setRepairedSize] = useState<number | null>(null);

    // Analysis State
    const [analysisResults, setAnalysisResults] = useState<Record<string, PdfAnalysisResult>>({});
    const [analyzingFiles, setAnalyzingFiles] = useState<Record<string, boolean>>({});
    const [selectedAnalysisId, setSelectedAnalysisId] = useState<string | null>(null);

    // Corruption State
    const [corruptionOptions, setCorruptionOptions] = useState<CorruptionOptions>({
        corruptHeader: false,
        corruptEOF: false,
        corruptXRef: false,
        truncateFile: false,
        corruptObjects: false,
        corruptStreams: false,
        addGarbage: false,
        removeTrailer: false,
    });
    const [corruptingFiles, setCorruptingFiles] = useState<boolean>(false);
    const [corruptedDownloadUrl, setCorruptedDownloadUrl] = useState<string | null>(null);

    // Effect to select the first file when files are added and none is selected
    useEffect(() => {
        if (activeTab === 'analyze' && files.length > 0 && !selectedAnalysisId) {
            setSelectedAnalysisId(files[0].id);
        }
    }, [files, activeTab, selectedAnalysisId]);

    // Effect to analyze files when switching to analyze tab or adding files
    useEffect(() => {
        if (activeTab === 'analyze') {
            files.forEach(file => {
                if (!analysisResults[file.id] && !analyzingFiles[file.id]) {
                    analyzeFile(file);
                }
            });
        }
    }, [activeTab, files]);

    const handleFilesSelected = async (selectedFiles: UploadedFile[]) => {
        const safeFiles: UploadedFile[] = [];

        // Check for encryption
        for (const uploadedFile of selectedFiles) {
            console.log("Checking encryption for repair:", uploadedFile.name);
            try {
                const buffer = await uploadedFile.file.arrayBuffer();

                // 1. Structural encryption check (pdf-lib) - DO THIS FIRST
                let isEncrypted = false;
                let encryptionMethod = 'Unknown';

                try {
                    const pdfLibDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
                    if (pdfLibDoc.isEncrypted || !!pdfLibDoc.context.trailerInfo.Encrypt) {
                        isEncrypted = true;
                        encryptionMethod = 'Restricted Permissions';
                    }
                } catch (libErr) {
                    console.warn("Structural check failed/skipped:", libErr);
                }

                // 2. Browser-level check (PDF.js)
                const bufferForPdfJs = buffer.slice(0);
                const loadingTask = pdfjsLib.getDocument({ data: bufferForPdfJs });
                const pdf = await loadingTask.promise;

                if (!isEncrypted) {
                    try {
                        const meta = await pdf.getMetadata().catch(() => ({ info: {} }));
                        const info = meta.info as any;

                        if (info?.IsEncrypted === 'True' || info?.IsEncrypted === 'true' || info?.IsEncrypted === true ||
                            (pdf as any).isEncrypted || (pdf as any)._pdfInfo?.isEncrypted || !!(pdf as any)._pdfInfo?.encryptFilterName) {
                            isEncrypted = true;
                            encryptionMethod = (pdf as any)._pdfInfo?.encryptFilterName || 'Standard Encryption';
                        }
                    } catch (e) {
                        console.warn("PDF.js metadata check warning:", e);
                    }
                }

                if (isEncrypted) {
                    console.log("Blocking encrypted file for repair:", uploadedFile.name, { encryptionMethod });
                    setEncryptedFileName(uploadedFile.name);
                    setEncryptedFileType(encryptionMethod);
                    setShowEncryptedModal(true);
                } else {
                    safeFiles.push(uploadedFile);
                }
            } catch (error: any) {
                console.error("Error checking PDF security:", error);
                if (error.name === 'PasswordException' || error.message?.includes('password')) {
                    setEncryptedFileName(uploadedFile.name);
                    setEncryptedFileType('Password Protected');
                    setShowEncryptedModal(true);
                } else {
                    // If it's not a password error, it might be corrupted, which is fine for RepairTool
                    safeFiles.push(uploadedFile);
                }
            }
        }

        if (safeFiles.length === 0) return;

        setFiles(prev => [...prev, ...safeFiles]);

        if (activeTab === 'analyze') {
            selectedFiles.forEach(file => analyzeFile(file));
        } else {
            // Repair mode reset logic
            setStatus(MergeStatus.IDLE);
            setDownloadUrl(null);
            setError(null);
            setRepairedSize(null);
        }
    };

    const analyzeFile = async (uploadedFile: UploadedFile) => {
        setAnalyzingFiles(prev => ({ ...prev, [uploadedFile.id]: true }));
        try {
            const result = await analyzePdfStructure(uploadedFile.file);
            setAnalysisResults(prev => ({ ...prev, [uploadedFile.id]: result }));
        } catch (e) {
            console.error(e);
            // Optionally set an error result
        } finally {
            setAnalyzingFiles(prev => ({ ...prev, [uploadedFile.id]: false }));
        }
    };

    const removeFile = (id: string, e?: React.MouseEvent) => {
        if (e) e.stopPropagation();

        setFiles(prev => prev.filter(f => f.id !== id));
        if (activeTab === 'analyze') {
            const newResults = { ...analysisResults };
            delete newResults[id];
            setAnalysisResults(newResults);

            if (selectedAnalysisId === id) {
                // Select previous or next file if available
                const remaining = files.filter(f => f.id !== id);
                setSelectedAnalysisId(remaining.length > 0 ? remaining[0].id : null);
            }
        }
    };

    const reset = () => {
        setFiles([]);
        setStatus(MergeStatus.IDLE);
        setDownloadUrl(null);
        setError(null);
        setRepairedSize(null);
        setAnalysisResults({});
        setAnalyzingFiles({});
        setSelectedAnalysisId(null);
        setCorruptedDownloadUrl(null);
        setCorruptionOptions({
            corruptHeader: false,
            corruptEOF: false,
            corruptXRef: false,
            truncateFile: false,
            corruptObjects: false,
            corruptStreams: false,
            addGarbage: false,
            removeTrailer: false,
        });
    };

    const handleRepair = async () => {
        if (files.length === 0) return;
        setStatus(MergeStatus.PROCESSING);
        setProgress(0);
        setError(null);

        try {
            if (files.length === 1) {
                const repairedBytes = await repairPdf(files[0].file);
                const tempFile = new File([repairedBytes as any], 'temp.pdf', { type: 'application/pdf' });
                const bytesWithProducer = await setPdfMetadata(tempFile, { producer: getDefaultPdfProducer(), creator: getDefaultPdfProducer() });
                const blob = new Blob([bytesWithProducer], { type: 'application/pdf' });
                const url = URL.createObjectURL(blob);
                setDownloadUrl(url);
                setRepairedSize(blob.size);
            } else {
                const zip = new JSZip();
                let processed = 0;

                for (const fileItem of files) {
                    try {
                        const repairedBytes = await repairPdf(fileItem.file);
                        const tempFile = new File([repairedBytes as any], 'temp.pdf', { type: 'application/pdf' });
                        const bytesWithProducer = await setPdfMetadata(tempFile, { producer: getDefaultPdfProducer(), creator: getDefaultPdfProducer() });
                        zip.file(`repaired_${fileItem.name}`, bytesWithProducer);
                    } catch (e) {
                        console.error(`Failed to repair ${fileItem.name}`, e);
                        zip.file(`error_${fileItem.name}.txt`, `Failed to repair file: ${e instanceof Error ? e.message : 'Unknown error'}`);
                    }
                    processed++;
                    setProgress(Math.round((processed / files.length) * 100));
                }

                const zipBlob = await zip.generateAsync({ type: 'blob' });
                const url = URL.createObjectURL(zipBlob);
                setDownloadUrl(url);
                setRepairedSize(zipBlob.size);
            }
            setStatus(MergeStatus.SUCCESS);
        } catch (err) {
            console.error(err);
            setError("Repair failed. The file structure might be too damaged.");
            setStatus(MergeStatus.ERROR);
        }
    };

    const handleCorrupt = async () => {
        if (files.length === 0) return;

        // Check if at least one corruption option is selected
        const hasSelectedOption = Object.values(corruptionOptions).some(v => v === true);
        if (!hasSelectedOption) {
            setError("Please select at least one corruption option.");
            return;
        }

        setCorruptingFiles(true);
        setError(null);

        try {
            if (files.length === 1) {
                const corruptedBytes = await corruptPdf(files[0].file, corruptionOptions);
                const blob = new Blob([corruptedBytes as any], { type: 'application/pdf' });
                const url = URL.createObjectURL(blob);
                setCorruptedDownloadUrl(url);
            } else {
                const zip = new JSZip();

                for (const fileItem of files) {
                    try {
                        const corruptedBytes = await corruptPdf(fileItem.file, corruptionOptions);
                        zip.file(`corrupted_${fileItem.name}`, corruptedBytes);
                    } catch (e) {
                        console.error(`Failed to corrupt ${fileItem.name}`, e);
                        zip.file(`error_${fileItem.name}.txt`, `Failed to corrupt file: ${e instanceof Error ? e.message : 'Unknown error'}`);
                    }
                }

                const zipBlob = await zip.generateAsync({ type: 'blob' });
                const url = URL.createObjectURL(zipBlob);
                setCorruptedDownloadUrl(url);
            }
        } catch (err) {
            console.error(err);
            setError("Corruption failed. Please try again.");
        } finally {
            setCorruptingFiles(false);
        }
    };


    const renderAnalysisDetail = (fileId: string) => {
        const result = analysisResults[fileId];
        const isAnalyzing = analyzingFiles[fileId];
        const file = files.find(f => f.id === fileId);

        if (!file) return null;

        if (isAnalyzing) {
            return (
                <div className="flex flex-col items-center justify-center h-64 bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700">
                    <Loader2 size={48} className="text-indigo-500 animate-spin mb-4" />
                    <h3 className="text-xl font-bold text-slate-800 dark:text-white">Analyzing {file.name}...</h3>
                    <p className="text-slate-500">Scanning for headers, markers, and objects.</p>
                </div>
            );
        }

        if (!result) return null;

        return (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                {/* Top Status Card */}
                <div className="bg-white dark:bg-slate-800 rounded-3xl p-8 border border-slate-200 dark:border-slate-700 shadow-sm relative overflow-hidden">
                    <div className={`absolute top-0 right-0 p-8 opacity-10 ${result.corruptionLevel === 'Healthy' ? 'text-emerald-500' :
                        result.corruptionLevel === 'Minor' ? 'text-amber-500' :
                            'text-rose-500'
                        }`}>
                        <Activity size={120} />
                    </div>

                    <div className="relative z-10">
                        <div className="flex items-center gap-3 mb-2">
                            <span className="text-xs font-bold uppercase tracking-widest text-slate-400">Diagnosis Report</span>
                            <span className="text-xs text-slate-400">• {file.name}</span>
                        </div>
                        <div className="flex items-center gap-4 mb-6">
                            <h2 className="text-4xl font-black text-slate-800 dark:text-white">
                                {result.corruptionLevel}
                            </h2>
                            <div className={`px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider ${result.corruptionLevel === 'Healthy' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' :
                                result.corruptionLevel === 'Minor' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' :
                                    'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400'
                                }`}>
                                {result.isValid ? 'Valid PDF' : 'Corrupted / Invalid'}
                            </div>
                        </div>

                        <p className="text-slate-600 dark:text-slate-300 max-w-2xl text-lg leading-relaxed">
                            {result.corruptionLevel === 'Healthy' && "No structural issues detected. The PDF has a valid header, end-of-file marker, and readable XREF table."}
                            {result.corruptionLevel === 'Minor' && result.detectedCorruptions && result.detectedCorruptions.length > 0 &&
                                `${result.detectedCorruptions.length} corruption${result.detectedCorruptions.length > 1 ? 's' : ''} detected. The file structure is damaged but can be repaired. Some viewers may still be able to open it.`}
                            {result.corruptionLevel === 'Minor' && (!result.detectedCorruptions || result.detectedCorruptions.length === 0) &&
                                "Some minor irregularities found, but the file is likely readable by most viewers. Repair is recommended for long-term archiving."}
                            {result.corruptionLevel === 'Major' && "Significant structural damage detected (e.g., missing EOF or broken cross-reference table). This file may not open in some viewers."}
                            {result.corruptionLevel === 'Critical' && "Severe corruption. The file header is missing or unreadable. Recovery chance is low."}
                        </p>

                        {/* Recovery Rate Display */}
                        {!result.isValid && (
                            <div className="mt-6 p-4 bg-slate-50 dark:bg-slate-900/50 rounded-xl border border-slate-200 dark:border-slate-700">
                                <div className="flex items-center justify-between mb-2">
                                    <span className="text-sm font-bold text-slate-700 dark:text-slate-300">Recovery Rate</span>
                                    <span className={`text-2xl font-black ${result.recoveryRate >= 80 ? 'text-emerald-600 dark:text-emerald-400' :
                                        result.recoveryRate >= 50 ? 'text-amber-600 dark:text-amber-400' :
                                            'text-rose-600 dark:text-rose-400'
                                        }`}>
                                        {result.recoveryRate}%
                                    </span>
                                </div>
                                <div className="w-full h-3 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                                    <div
                                        className={`h-full transition-all duration-500 ${result.recoveryRate >= 80 ? 'bg-emerald-500' :
                                            result.recoveryRate >= 50 ? 'bg-amber-500' :
                                                'bg-rose-500'
                                            }`}
                                        style={{ width: `${result.recoveryRate}%` }}
                                    />
                                </div>
                                {result.canBeRepaired && (
                                    <p className="mt-3 text-xs text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-2">
                                        <CheckCircle2 size={14} />
                                        This PDF can be repaired. Switch to the Repair tab to fix it.
                                    </p>
                                )}
                                {!result.canBeRepaired && result.recoveryRate > 0 && (
                                    <p className="mt-3 text-xs text-amber-600 dark:text-amber-400 font-medium flex items-center gap-2">
                                        <AlertCircle size={14} />
                                        Low recovery rate. Repair may not fully restore the file.
                                    </p>
                                )}
                                {result.recoveryRate === 0 && (
                                    <p className="mt-3 text-xs text-rose-600 dark:text-rose-400 font-medium flex items-center gap-2">
                                        <AlertCircle size={14} />
                                        Cannot be repaired. Critical data is missing or corrupted.
                                    </p>
                                )}
                            </div>
                        )}

                        {/* Detected Corruptions */}
                        {result.detectedCorruptions && result.detectedCorruptions.length > 0 && (
                            <div className="mt-6 p-4 bg-rose-50 dark:bg-rose-900/10 rounded-xl border border-rose-200 dark:border-rose-800">
                                <h3 className="text-sm font-bold text-rose-800 dark:text-rose-300 mb-3 flex items-center gap-2">
                                    <AlertCircle size={16} />
                                    Detected Issues ({result.detectedCorruptions.length})
                                </h3>
                                <ul className="space-y-2">
                                    {result.detectedCorruptions.map((corruption, index) => (
                                        <li key={index} className="flex items-start gap-2 text-xs text-rose-700 dark:text-rose-400">
                                            <span className="text-rose-500 mt-0.5">•</span>
                                            <span className="font-medium">{corruption}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    {/* Stats Cards */}
                    <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700">
                        <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">PDF Version</div>
                        <div className="text-2xl font-black text-slate-800 dark:text-white font-mono">{result.version || 'Unknown'}</div>
                        <div className="text-xs text-slate-400 mt-1">{result.headerRaw || 'Header Missing'}</div>
                    </div>

                    <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700">
                        <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Object Count</div>
                        <div className="text-2xl font-black text-slate-800 dark:text-white font-mono">{result.objectCount}</div>
                        <div className="text-xs text-slate-400 mt-1">{result.streamCount} Streams detected</div>
                    </div>

                    <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700">
                        <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Repairability</div>
                        <div className={`text-2xl font-black ${result.repairability === 'High' ? 'text-emerald-500' :
                            result.repairability === 'Medium' ? 'text-amber-500' :
                                result.repairability === 'Low' ? 'text-rose-500' : 'text-slate-400'
                            }`}>{result.repairability}</div>
                        <div className="text-xs text-slate-400 mt-1">Based on damage type</div>
                    </div>

                    <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700">
                        <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">File Size</div>
                        <div className="text-2xl font-black text-slate-800 dark:text-white">{formatFileSize(result.fileSize)}</div>
                        <div className="text-xs text-slate-400 mt-1">Raw bytes</div>
                    </div>
                </div>

                {/* Structural Details */}
                <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                    <div className="p-6 border-b border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50">
                        <h3 className="font-bold text-lg text-slate-800 dark:text-white">Internal Structure Map</h3>
                    </div>
                    <div className="divide-y divide-slate-100 dark:divide-slate-700">
                        <div className="flex items-center justify-between p-4 px-6 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                            <div className="flex items-center gap-4">
                                <div className={`w-3 h-3 rounded-full ${result.headerFound ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                                <div>
                                    <div className="font-bold text-slate-700 dark:text-slate-200">PDF Header</div>
                                    <div className="text-xs text-slate-500">Must start with %PDF-x.y</div>
                                </div>
                            </div>
                            <div className="font-mono text-sm text-slate-600 dark:text-slate-400">
                                {result.headerFound ? 'DETECTED' : 'MISSING'}
                            </div>
                        </div>

                        <div className="flex items-center justify-between p-4 px-6 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                            <div className="flex items-center gap-4">
                                <div className={`w-3 h-3 rounded-full ${result.xrefFound ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                                <div>
                                    <div className="font-bold text-slate-700 dark:text-slate-200">XREF Table</div>
                                    <div className="text-xs text-slate-500">Cross-reference table for object lookup</div>
                                </div>
                            </div>
                            <div className="text-right">
                                <div className="font-mono text-sm text-slate-600 dark:text-slate-400">
                                    {result.xrefFound ? 'DETECTED' : 'MISSING'}
                                </div>
                                <div className="text-[10px] text-slate-400 uppercase tracking-wider">{result.xrefType}</div>
                            </div>
                        </div>

                        <div className="flex items-center justify-between p-4 px-6 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                            <div className="flex items-center gap-4">
                                <div className={`w-3 h-3 rounded-full ${result.eofFound ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                                <div>
                                    <div className="font-bold text-slate-700 dark:text-slate-200">EOF Marker</div>
                                    <div className="text-xs text-slate-500">%%EOF at end of file</div>
                                </div>
                            </div>
                            <div className="font-mono text-sm text-slate-600 dark:text-slate-400">
                                {result.eofFound ? 'DETECTED' : 'MISSING / TRUNCATED'}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Educational Section */}
                <div className="bg-indigo-50 dark:bg-indigo-900/10 rounded-3xl border border-indigo-100 dark:border-indigo-900/20 p-8 space-y-6">
                    <h3 className="font-bold text-lg text-indigo-900 dark:text-indigo-200 flex items-center gap-2">
                        <FileCode size={20} />
                        {t("Understanding PDF Structure")}
                    </h3>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        <div className="space-y-4">
                            <div>
                                <h4 className="font-bold text-indigo-800 dark:text-indigo-300 text-sm mb-1">{t("PDF Header")}</h4>
                                <p className="text-sm text-indigo-700/80 dark:text-indigo-300/70 leading-relaxed">
                                    {t("Every valid PDF must start with a header (e.g., %PDF-1.7). This tells the reader what version of the PDF specification is used. If this is missing or corrupted, most viewers will fail to open the file.")}
                                </p>
                            </div>

                            <div>
                                <h4 className="font-bold text-indigo-800 dark:text-indigo-300 text-sm mb-1">{t("End of File (EOF) Marker")}</h4>
                                <p className="text-sm text-indigo-700/80 dark:text-indigo-300/70 leading-relaxed">
                                    {t("The %%EOF tag marks the official end of the document. If a file transfer is interrupted, this marker might be missing, telling the reader the file is incomplete (truncated).")}
                                </p>
                            </div>
                        </div>

                        <div className="space-y-4">
                            <div>
                                <h4 className="font-bold text-indigo-800 dark:text-indigo-300 text-sm mb-1">{t("Cross-Reference (XREF) Table")}</h4>
                                <p className="text-sm text-indigo-700/80 dark:text-indigo-300/70 leading-relaxed mb-3">
                                    {t("This is the map of a PDF. It tells the reader exactly where every object (image, text block, font) is located.")}
                                </p>
                                <ul className="space-y-2">
                                    <li className="text-xs flex gap-2">
                                        <span className="font-bold bg-white dark:bg-indigo-900/50 px-1.5 py-0.5 rounded text-indigo-600 dark:text-indigo-300">{t("Standard")}</span>
                                        <span className="text-indigo-700/70 dark:text-indigo-300/60">{t("Older, text-based format. Easier to repair.")}</span>
                                    </li>
                                    <li className="text-xs flex gap-2">
                                        <span className="font-bold bg-white dark:bg-indigo-900/50 px-1.5 py-0.5 rounded text-indigo-600 dark:text-indigo-300">{t("Stream")}</span>
                                        <span className="text-indigo-700/70 dark:text-indigo-300/60">{t("Newer, compressed format. More efficient.")}</span>
                                    </li>
                                </ul>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    if (files.length === 0) {
        return (
            <div className="flex-1 flex flex-col items-center justify-start p-6 sm:p-12 pt-20 overflow-y-auto bg-slate-50/30 dark:bg-transparent transition-colors">
                <div className="w-full max-w-4xl space-y-12">
                    <ToolInitialHeader
                        title={activeTab === 'repair' ? t("Repair PDF") : activeTab === 'analyze' ? t("Analyze PDF Structure") : t("Corrupt PDF")}
                        subtitle={activeTab === 'repair'
                            ? t("Recover data from corrupted or damaged PDF files. Restores headers and cross-reference tables.")
                            : activeTab === 'analyze'
                                ? t("Deep scan your PDF to check for corruption, missing XREF tables, and structural integrity.")
                                : t("Intentionally corrupt PDF files for testing repair tools and understanding PDF structure.")
                        }
                        icon={activeTab === 'repair' ? Wrench : activeTab === 'analyze' ? Activity : AlertTriangle}
                        shareTitle={t("Repair PDF Online - Free Tool")}
                        afterHeader={
                            <>
                                <EthicalGuidelinesWarning toolId="repair" />

                                <div className="flex justify-center">
                                    <div className="bg-slate-100 dark:bg-slate-800 p-1 rounded-xl flex gap-1 border border-slate-200 dark:border-slate-700">
                                        <button
                                            onClick={() => setActiveTab('repair')}
                                            className={`px-6 py-2 rounded-lg text-sm font-bold transition-all ${activeTab === 'repair' ? 'bg-white dark:bg-slate-700 shadow-sm text-indigo-600 dark:text-indigo-400' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
                                        >
                                            {t("Repair Tool")}
                                        </button>
                                        <button
                                            onClick={() => setActiveTab('analyze')}
                                            className={`px-6 py-2 rounded-lg text-sm font-bold transition-all ${activeTab === 'analyze' ? 'bg-white dark:bg-slate-700 shadow-sm text-indigo-600 dark:text-indigo-400' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
                                        >
                                            {t("Structure Analysis")}
                                        </button>
                                        <button
                                            onClick={() => setActiveTab('corrupt')}
                                            className={`px-6 py-2 rounded-lg text-sm font-bold transition-all ${activeTab === 'corrupt' ? 'bg-white dark:bg-slate-700 shadow-sm text-rose-600 dark:text-rose-400' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
                                        >
                                            {t("Corrupt Tool")}
                                        </button>
                                    </div>
                                </div>
                            </>
                        }
                    />

                    <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] shadow-2xl shadow-indigo-100 dark:shadow-none border border-slate-100 dark:border-slate-700 p-8 sm:p-12 transition-all">
                        <FileUploader
                            onFilesSelected={handleFilesSelected}
                            title={activeTab === 'repair' ? t("Upload Corrupted PDF") : t("Upload PDF for Analysis")}
                            subtitle={t("Select the document you want to process")}
                            allowMultiple={true}
                        />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                        <div className="flex flex-col items-center text-center p-4">
                            <div className="w-12 h-12 bg-amber-50 dark:bg-amber-900/40 text-amber-600 dark:text-amber-400 rounded-2xl flex items-center justify-center mb-4"><Wrench size={24} /></div>
                            <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t("Structure Repair")}</h4>
                            <p className="text-xs text-slate-400 dark:text-slate-500">{t("Fixes broken headers and XREF tables.")}</p>
                        </div>
                        <div className="flex flex-col items-center text-center p-4">
                            <div className="w-12 h-12 bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 rounded-2xl flex items-center justify-center mb-4"><Activity size={24} /></div>
                            <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t("Health Check")}</h4>
                            <p className="text-xs text-slate-400 dark:text-slate-500">{t("Detailed corruption analysis report.")}</p>
                        </div>
                        <div className="flex flex-col items-center text-center p-4">
                            <div className="w-12 h-12 bg-emerald-50 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 rounded-2xl flex items-center justify-center mb-4"><FileCode size={24} /></div>
                            <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t("Standardization")}</h4>
                            <p className="text-xs text-slate-400 dark:text-slate-500">{t("Rebuilds file to PDF specification.")}</p>
                        </div>
                    </div>

                    {/* TECHNOLOGY BEHIND THE MAGIC SECTION */}
                    <div className="mt-12 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
                        <div className="relative p-8 rounded-[2.5rem] bg-gradient-to-br from-indigo-50/50 to-sky-50/50 dark:from-indigo-900/10 dark:to-sky-900/10 border border-indigo-100 dark:border-indigo-800 overflow-hidden shadow-sm">
                            <div className="absolute -right-8 -bottom-8 opacity-[0.03] dark:opacity-[0.05] pointer-events-none">
                                <Wrench size={200} />
                            </div>

                            <div className="relative z-10 space-y-8">
                                <div className="flex items-center gap-4">
                                    <div className="w-14 h-14 bg-white dark:bg-slate-800 rounded-2xl flex items-center justify-center shadow-sm border border-slate-100 dark:border-slate-800">
                                        <Wrench size={28} className="text-indigo-600 dark:text-indigo-400" />
                                    </div>
                                    <div>
                                        <h2 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">{t('repair_info.title')}</h2>
                                        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest leading-none mt-1">{t('repair_info.subtitle')}</p>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                                    <div className="space-y-5">
                                        <div className="flex items-center gap-2">
                                            <div className="w-10 h-10 bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 rounded-xl flex items-center justify-center shrink-0 shadow-sm">
                                                <RefreshCw size={20} />
                                            </div>
                                            <h3 className="font-black text-xl text-slate-800 dark:text-white">{t('repair_info.what_title')}</h3>
                                        </div>
                                        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed font-bold">
                                            {t('repair_info.what_desc')}
                                        </p>
                                        <ul className="space-y-3">
                                            {[1, 2, 3, 4].map((i) => (
                                                <li key={i} className="flex items-start gap-3 group">
                                                    <div className="mt-1.5 w-2 h-2 rounded-full bg-indigo-500 group-hover:scale-125 transition-transform shrink-0 shadow-sm shadow-indigo-500/20" />
                                                    <span className="text-sm text-slate-600 dark:text-slate-400 font-bold group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                                                        {t(`repair_info.what_item${i}`)}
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
                                            <h3 className="font-black text-xl text-slate-800 dark:text-white">{t('repair_info.why_title')}</h3>
                                        </div>
                                        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed font-bold">
                                            {t('repair_info.why_desc')}
                                        </p>
                                        <ul className="space-y-3">
                                            {[1, 2, 3, 4].map((i) => (
                                                <li key={i} className="flex items-start gap-3 group">
                                                    <div className="mt-1.5 w-2 h-2 rounded-full bg-emerald-500 group-hover:scale-125 transition-transform shrink-0 shadow-sm shadow-emerald-500/20" />
                                                    <span className="text-sm text-slate-600 dark:text-slate-400 font-bold group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                                                        {t(`repair_info.why_item${i}`)}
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
                                            <h3 className="font-black text-xl text-slate-800 dark:text-white">{t('repair_info.tech_title')}</h3>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">{t('repair_info.tech_subtitle')}</p>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        {[1, 2, 3, 4].map((i) => (
                                            <div key={i} className="p-4 rounded-2xl bg-white/50 dark:bg-slate-800/50 border border-indigo-50 dark:border-indigo-900/20 hover:border-indigo-200 transition-colors">
                                                <h4 className="font-black text-sm text-indigo-600 dark:text-indigo-400 mb-1">{t(`repair_info.tech_item${i}`)}</h4>
                                                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{t(`repair_info.tech_item${i}_desc`)}</p>
                                            </div>
                                        ))}
                                    </div>
                                </div>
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
                <EncryptionWarningModal
                    isOpen={showEncryptedModal}
                    onClose={() => setShowEncryptedModal(false)}
                    fileName={encryptedFileName}
                    encryptionType={encryptedFileType}
                />
            </div>
        );
    }

    return (
        <div className="flex-1 overflow-y-auto p-4 sm:p-8">
            <div className={`max-w-[1400px] mx-auto space-y-6`}>
                {/* Header */}
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between bg-white dark:bg-slate-800 p-6 rounded-[2rem] shadow-sm border border-slate-200 dark:border-slate-700 gap-4">
                    <div className="flex items-center gap-4">
                        <div className={`w-12 h-12 ${activeTab === 'corrupt' ? 'bg-rose-50 dark:bg-rose-900/30 text-rose-600' : 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600'} rounded-2xl flex items-center justify-center`}>
                            {activeTab === 'repair' ? <Wrench size={24} /> : activeTab === 'analyze' ? <Activity size={24} /> : <AlertTriangle size={24} />}
                        </div>
                        <div>
                            <h1 className="text-2xl font-black text-slate-800 dark:text-slate-100">
                                {activeTab === 'repair' ? t("Repair PDF") : activeTab === 'analyze' ? t("PDF Analysis") : t("Corrupt PDF")}
                            </h1>
                            <p className="text-slate-500 text-sm font-medium">
                                {activeTab === 'repair'
                                    ? `${files.length} ${files.length === 1 ? 'document' : 'documents'} ready for repair`
                                    : activeTab === 'analyze'
                                        ? `${files.length} ${files.length === 1 ? 'document' : 'documents'} analyzed`
                                        : `${files.length} ${files.length === 1 ? 'document' : 'documents'} ready to corrupt`
                                }
                            </p>
                        </div>
                    </div>
                    <div className="flex gap-2">
                        {/* Tab Switcher in Header */}
                        <div className="bg-slate-100 dark:bg-slate-700/50 p-1 rounded-xl flex gap-1 border border-slate-200 dark:border-slate-600/50 mr-2">
                            <button
                                onClick={() => setActiveTab('repair')}
                                className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${activeTab === 'repair' ? 'bg-white dark:bg-slate-600 shadow-sm text-indigo-600 dark:text-indigo-400' : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300'}`}
                            >
                                {t("Repair")}
                            </button>
                            <button
                                onClick={() => setActiveTab('analyze')}
                                className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${activeTab === 'analyze' ? 'bg-white dark:bg-slate-600 shadow-sm text-indigo-600 dark:text-indigo-400' : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300'}`}
                            >
                                {t("Analyze")}
                            </button>
                            <button
                                onClick={() => setActiveTab('corrupt')}
                                className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${activeTab === 'corrupt' ? 'bg-white dark:bg-slate-600 shadow-sm text-rose-600 dark:text-rose-400' : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300'}`}
                            >
                                {t("Corrupt")}
                            </button>
                        </div>

                        <button onClick={reset} className="px-6 py-3 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors font-bold text-sm">
                            {t("Reset")}
                        </button>
                    </div>
                </div>

                <EthicalGuidelinesWarning toolId="repair" />

                <div className="flex flex-col lg:flex-row gap-8 items-start">
                    {/* File List - Shared between both modes now */}
                    <div className="flex-1 w-full lg:max-w-[400px] bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col h-[650px]">
                        <div className="p-5 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between bg-slate-50/50 dark:bg-slate-900/20">
                            <h3 className="font-bold text-slate-800 dark:text-white flex items-center gap-2 text-sm uppercase tracking-wider">
                                <FileIcon size={16} className="text-indigo-500" />
                                Files ({files.length})
                            </h3>
                            {/* Header Uploader Button */}
                            {(status !== MergeStatus.SUCCESS || activeTab === 'analyze') && (
                                <FileUploader
                                    onFilesSelected={handleFilesSelected}
                                    title="Add Files"
                                    mini
                                    allowMultiple={true}
                                />
                            )}
                        </div>

                        <div className="flex-1 overflow-y-auto p-4 space-y-2">
                            {files.map((file) => (
                                <div
                                    key={file.id}
                                    onClick={() => activeTab === 'analyze' ? setSelectedAnalysisId(file.id) : null}
                                    className={`relative flex items-center justify-between p-3 rounded-xl border transition-all shadow-sm cursor-pointer group
                                        ${activeTab === 'analyze' && selectedAnalysisId === file.id
                                            ? 'bg-indigo-50 dark:bg-indigo-900/20 border-indigo-200 dark:border-indigo-800'
                                            : 'bg-white dark:bg-slate-800/40 border-slate-100 dark:border-slate-700 hover:border-indigo-200 dark:hover:border-indigo-900/50'
                                        }
                                    `}
                                >
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="w-8 h-8 bg-indigo-50 dark:bg-indigo-900/30 rounded-lg flex items-center justify-center text-indigo-500 shrink-0">
                                            {activeTab === 'analyze' && analyzingFiles[file.id]
                                                ? <Loader2 size={16} className="animate-spin" />
                                                : <FileIcon size={16} />
                                            }
                                        </div>
                                        <div className="min-w-0">
                                            <div className="font-bold text-slate-700 dark:text-slate-200 text-sm truncate" title={file.name}>{file.name}</div>
                                            <div className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{file.size}</div>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-2">
                                        {activeTab === 'analyze' && analysisResults[file.id] && (
                                            <div className={`h-2 w-2 rounded-full ${analysisResults[file.id].corruptionLevel === 'Healthy' ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                                        )}

                                        {(status !== MergeStatus.SUCCESS || activeTab === 'analyze') && (
                                            <button onClick={(e) => removeFile(file.id, e)} className="shrink-0 p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-lg transition-all">
                                                <Trash2 size={16} />
                                            </button>
                                        )}

                                        {activeTab === 'analyze' && (
                                            <ChevronRight size={16} className={`text-slate-300 transition-transform ${selectedAnalysisId === file.id ? 'rotate-90' : ''}`} />
                                        )}
                                    </div>

                                    {status === MergeStatus.SUCCESS && activeTab === 'repair' && (
                                        <div className="absolute right-3 top-1/2 -translate-y-1/2 text-emerald-500">
                                            <CheckCircle2 size={18} />
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>

                        {status === MergeStatus.SUCCESS && activeTab === 'repair' && (
                            <div className="p-4 bg-emerald-50 dark:bg-emerald-900/10 border-t border-emerald-100 dark:border-emerald-900/20">
                                <p className="text-[10px] font-black text-emerald-600 dark:text-emerald-400 uppercase tracking-[0.2em] text-center italic">
                                    Repair Complete
                                </p>
                            </div>
                        )}
                    </div>

                    {/* Right Pane: Controls or Analysis Details or Corruption Options */}
                    <div className="flex-1 w-full min-w-0">
                        {activeTab === 'repair' ? (
                            <div className="sticky top-8">
                                <div className="bg-white dark:bg-slate-800 rounded-3xl p-8 shadow-sm border border-slate-200 dark:border-slate-700 space-y-6">
                                    <div className="space-y-4">
                                        <h3 className="font-bold text-lg text-slate-800 dark:text-slate-100">Repair Options</h3>
                                        <div className="p-4 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-700">
                                            <p className="text-sm text-slate-600 dark:text-slate-300">
                                                The default repair process attempts to reconstruct the PDF header and XREF table, which fixes 90% of file loading errors.
                                            </p>
                                        </div>
                                    </div>

                                    <div className="pt-2">
                                        {status === MergeStatus.SUCCESS ? (
                                            <div className="flex flex-col gap-2">
                                                <a
                                                    href={downloadUrl!}
                                                    download={files.length === 1 ? `repaired_${files[0].name}` : `repaired_files.zip`}
                                                    className="w-full h-14 flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-black shadow-lg shadow-emerald-500/20 transition-all hover:scale-[1.02]"
                                                >
                                                    <Download size={20} />
                                                    Download PDF
                                                </a>
                                                <button onClick={reset} className="w-full py-3 h-12 flex items-center justify-center gap-2 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl font-bold hover:bg-slate-200 transition-colors">
                                                    <RefreshCw size={16} /> New Session
                                                </button>
                                            </div>
                                        ) : (
                                            <button
                                                onClick={handleRepair}
                                                disabled={status === MergeStatus.PROCESSING || files.length === 0}
                                                className="w-full h-16 relative overflow-hidden flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-100 dark:disabled:bg-slate-800 disabled:text-slate-400 text-white rounded-2xl font-black text-lg transition-all hover:scale-[1.01] active:translate-y-0.5 group shadow-xl shadow-indigo-500/20"
                                            >
                                                {status === MergeStatus.PROCESSING ? (
                                                    <div className="flex items-center gap-2">
                                                        <Loader2 size={18} className="animate-spin" />
                                                        <span className="text-sm uppercase tracking-widest">Repairing... {progress}%</span>
                                                    </div>
                                                ) : (
                                                    <>
                                                        REPAIR PDF
                                                        <Wrench size={18} className="group-hover:rotate-12 transition-transform" />
                                                    </>
                                                )}
                                            </button>
                                        )}

                                        {error && <div className="mt-4 p-3 bg-rose-50 text-rose-600 rounded-xl flex items-center gap-2 border border-rose-100 font-bold text-[10px] uppercase tracking-wider"><AlertCircle size={14} /> {error} </div>}
                                    </div>
                                </div>
                            </div>
                        ) : activeTab === 'analyze' ? (
                            // Analysis Detail View
                            <div className="space-y-6">
                                {selectedAnalysisId ? (
                                    renderAnalysisDetail(selectedAnalysisId)
                                ) : (
                                    <div className="flex flex-col items-center justify-center h-64 bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700">
                                        <Search size={48} className="text-slate-200 dark:text-slate-700 mb-4" />
                                        <p className="text-slate-500 font-medium">Select a file from the list to view analysis details.</p>
                                    </div>
                                )}
                            </div>
                        ) : (
                            // Corruption Options View
                            <div className="sticky top-8">
                                <div className="bg-white dark:bg-slate-800 rounded-3xl p-8 shadow-sm border border-slate-200 dark:border-slate-700 space-y-6">
                                    <div className="space-y-4">
                                        <div className="flex items-center gap-3">
                                            <AlertTriangle size={24} className="text-rose-500" />
                                            <h3 className="font-bold text-lg text-slate-800 dark:text-slate-100">Corruption Options</h3>
                                        </div>
                                        <div className="p-4 bg-rose-50 dark:bg-rose-900/10 rounded-xl border border-rose-100 dark:border-rose-900/20">
                                            <p className="text-sm text-rose-700 dark:text-rose-300 font-medium">
                                                ⚠️ Warning: This will intentionally damage your PDF files. Use only for testing repair tools.
                                            </p>
                                        </div>
                                    </div>

                                    {/* Corruption Toggle Buttons */}
                                    <div className="space-y-3">
                                        {(Object.keys(corruptionOptions) as Array<keyof CorruptionOptions>).map((option) => {
                                            const severity = getCorruptionSeverity(option);
                                            const repairability = getCorruptionRepairability(option);
                                            const isEnabled = corruptionOptions[option];
                                            const severityColors = {
                                                Critical: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400',
                                                Major: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
                                                Minor: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
                                            };

                                            return (
                                                <div key={option} className={`p-4 rounded-xl border transition-all ${isEnabled ? 'bg-rose-50 dark:bg-rose-900/10 border-rose-200 dark:border-rose-800' : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700'}`}>
                                                    <div className="flex items-start justify-between gap-4">
                                                        <div className="flex-1 min-w-0">
                                                            <div className="flex items-center gap-2 mb-2 flex-wrap">
                                                                <h4 className="font-bold text-sm text-slate-800 dark:text-slate-100">
                                                                    {option.replace(/([A-Z])/g, ' $1').trim()}
                                                                </h4>
                                                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${severityColors[severity]}`}>
                                                                    {severity}
                                                                </span>
                                                                <span
                                                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${repairability.repairable
                                                                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
                                                                        : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
                                                                        }`}
                                                                    title={repairability.reason}
                                                                >
                                                                    {repairability.repairable ? '✓ Repairable' : '✗ Not Repairable'}
                                                                </span>
                                                            </div>
                                                            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed mb-2">
                                                                {getCorruptionDescription(option)}
                                                            </p>
                                                            <p className="text-[11px] text-slate-500 dark:text-slate-500 italic">
                                                                💡 {repairability.reason}
                                                            </p>
                                                        </div>
                                                        <button
                                                            onClick={() => setCorruptionOptions(prev => ({ ...prev, [option]: !prev[option] }))}
                                                            className={`shrink-0 w-12 h-6 rounded-full transition-all ${isEnabled ? 'bg-rose-500' : 'bg-slate-300 dark:bg-slate-600'}`}
                                                        >
                                                            <div className={`w-5 h-5 bg-white rounded-full shadow-md transition-transform ${isEnabled ? 'translate-x-6' : 'translate-x-0.5'}`} />
                                                        </button>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>

                                    {/* Action Buttons */}
                                    <div className="pt-2 space-y-3">
                                        {corruptedDownloadUrl ? (
                                            <div className="flex flex-col gap-2">
                                                <a
                                                    href={corruptedDownloadUrl}
                                                    download={files.length === 1 ? `corrupted_${files[0].name}` : `corrupted_files.zip`}
                                                    className="w-full h-14 flex items-center justify-center gap-2 bg-rose-600 hover:bg-rose-700 text-white rounded-2xl font-black shadow-lg shadow-rose-500/20 transition-all hover:scale-[1.02]"
                                                >
                                                    <Download size={20} />
                                                    Download Corrupted PDF
                                                </a>
                                                <button onClick={reset} className="w-full py-3 h-12 flex items-center justify-center gap-2 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl font-bold hover:bg-slate-200 transition-colors">
                                                    <RefreshCw size={16} /> New Session
                                                </button>
                                            </div>
                                        ) : (
                                            <button
                                                onClick={handleCorrupt}
                                                disabled={corruptingFiles || files.length === 0}
                                                className="w-full h-16 relative overflow-hidden flex items-center justify-center gap-2 bg-rose-600 hover:bg-rose-700 disabled:bg-slate-100 dark:disabled:bg-slate-800 disabled:text-slate-400 text-white rounded-2xl font-black text-lg transition-all hover:scale-[1.01] active:translate-y-0.5 group shadow-xl shadow-rose-500/20"
                                            >
                                                {corruptingFiles ? (
                                                    <div className="flex items-center gap-2">
                                                        <Loader2 size={18} className="animate-spin" />
                                                        <span className="text-sm uppercase tracking-widest">Corrupting...</span>
                                                    </div>
                                                ) : (
                                                    <>
                                                        CORRUPT PDF
                                                        <AlertTriangle size={18} className="group-hover:rotate-12 transition-transform" />
                                                    </>
                                                )}
                                            </button>
                                        )}

                                        {error && <div className="mt-4 p-3 bg-rose-50 text-rose-600 rounded-xl flex items-center gap-2 border border-rose-100 font-bold text-[10px] uppercase tracking-wider"><AlertCircle size={14} /> {error} </div>}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
            {showProtectedModal && <ProtectedDocumentModal onClose={() => setShowProtectedModal(false)} />}
            <EncryptionWarningModal
                isOpen={showEncryptedModal}
                onClose={() => setShowEncryptedModal(false)}
                fileName={encryptedFileName}
                encryptionType={encryptedFileType}
            />
        </div>
    );
};
