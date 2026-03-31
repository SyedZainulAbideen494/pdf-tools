import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FileUploader } from '../FileUploader';
import { FileList } from '../FileList';
import { UploadedFile } from '../../types';
import { getPdfFormFields, fillPdfForm, formatFileSize, pdfToText, pdfPageToImage, fillPdfWithCoordinates, FieldCoordinate } from '../../services/pdfService';
import { analyzeFieldsWithAI, AIFieldMapping, RECOMMENDED_MODELS, detectFieldCoordinates, AICoordinateMapping, FieldCoordinateMapping } from '../../services/openRouterService';
import { Wand2, Key, Save, Play, Download, CheckCircle2, AlertCircle, Loader2, RefreshCw, Sparkles, FolderArchive, BrainCircuit, Zap, ShieldCheck, XCircle, Eye, EyeOff, Edit3, MapPin } from 'lucide-react';
import { ToolInitialHeader } from '../ToolInitialHeader';
import { ShareButtons } from '../ShareButtons';
import * as pdfjsLib from 'pdfjs-dist';
import { ProtectedDocumentModal } from '../ProtectedDocumentModal';

// Set up PDF.js worker - use local worker for PWA support
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

import JSZip from 'jszip';

export const AutomatedFormFiller = () => {
    const { t } = useTranslation();
    const [files, setFiles] = useState<UploadedFile[]>([]);
    const [apiKey, setApiKey] = useState(() => localStorage.getItem('openrouter_api_key') || '');
    const [showKeyInput, setShowKeyInput] = useState(!apiKey);
    const [status, setStatus] = useState<'idle' | 'analyzing' | 'filling' | 'ready' | 'success' | 'error'>('idle');
    const [selectedModel, setSelectedModel] = useState(() => localStorage.getItem('form_filler_model') || 'openai/gpt-4o');
    const [mapping, setMapping] = useState<AICoordinateMapping | null>(null);
    const [formData, setFormData] = useState<Record<string, string>>({});
    const [enabledFields, setEnabledFields] = useState<Record<string, boolean>>({});
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [showProtectedModal, setShowProtectedModal] = useState(false);
    const [downloadUrls, setDownloadUrls] = useState<{ name: string, url: string, blob: Blob }[]>([]);

    const handleFilesSelected = async (newFiles: UploadedFile[]) => {
        // Validate that files have form fields
        const validFiles: UploadedFile[] = [];
        const rejectedFiles: string[] = [];

        for (const file of newFiles) {
            try {
                // ENCRYPTION CHECK
                const buffer = await file.file.arrayBuffer();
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

                const fields = await getPdfFormFields(file.file);
                if (fields.length > 0) {
                    validFiles.push(file);
                } else {
                    rejectedFiles.push(file.name);
                }
            } catch (error: any) {
                console.error(`Error checking fields in ${file.name}:`, error);
                if (error.name === 'PasswordException' || error.message?.includes('password')) {
                    setShowProtectedModal(true);
                    return;
                }
                rejectedFiles.push(file.name);
            }
        }

        // Add valid files
        if (validFiles.length > 0) {
            setFiles(prev => [...prev, ...validFiles]);
            if (status === 'success') resetState();
        }

        // Show notification for rejected files
        if (rejectedFiles.length > 0) {
            const message = rejectedFiles.length === 1
                ? t(`"{{fileName}}" was skipped because it has no interactive form fields. This tool only works with PDFs that have fillable form fields.`, { fileName: rejectedFiles[0] })
                : t(`{{count}} file(s) were skipped because they have no interactive form fields: {{fileList}}. This tool only works with PDFs that have fillable form fields.`, {
                    count: rejectedFiles.length,
                    fileList: rejectedFiles.join(', ')
                });

            setErrorMessage(message);
            setTimeout(() => setErrorMessage(null), 8000); // Clear after 8 seconds
        }
    };

    const resetState = () => {
        setStatus('idle');
        setMapping(null);
        setFormData({});
        setErrorMessage(null);
        downloadUrls.forEach(d => URL.revokeObjectURL(d.url));
        setDownloadUrls([]);
    };

    const handleSaveApiKey = () => {
        localStorage.setItem('openrouter_api_key', apiKey);
        localStorage.setItem('form_filler_model', selectedModel);
        setShowKeyInput(false);
    };

    const handleRemoveApiKey = () => {
        localStorage.removeItem('openrouter_api_key');
        setApiKey('');
        setShowKeyInput(true);
    };

    const handleAnalyze = async () => {
        if (!apiKey) {
            setShowKeyInput(true);
            return;
        }
        if (files.length === 0) return;

        setStatus('analyzing');
        setErrorMessage(null);

        try {
            // All files are guaranteed to have fields at this point (validated on upload)
            const filesData = await Promise.all(files.map(async f => {
                const fields = await getPdfFormFields(f.file);
                return {
                    name: f.name,
                    fields,
                    textContent: '' // Not needed for interactive PDFs
                };
            }));

            // Simple text-based analysis (no vision needed)
            const result = await analyzeFieldsWithAI(filesData, apiKey, selectedModel);

            setMapping(result);

            // Initialize form data with empty strings and enable all fields by default
            const initialData: Record<string, string> = {};
            const initialEnabled: Record<string, boolean> = {};
            result.unifiedFields.forEach(f => {
                initialData[f.id] = '';
                initialEnabled[f.id] = true;
            });
            setFormData(initialData);
            setEnabledFields(initialEnabled);

            setStatus('ready');
        } catch (error) {
            console.error("Analysis error:", error);
            setErrorMessage(t("Failed to analyze forms. Please check your API key and try again."));
            setStatus('error');
        }
    };

    const handleFill = async () => {
        if (!mapping || files.length === 0) return;

        setStatus('filling');
        try {
            const filledFiles = await Promise.all(files.map(async f => {
                const docMapping = mapping.mapping[f.name];
                if (!docMapping) return { name: f.name, data: await f.file.arrayBuffer() };

                // Use form field filling (all files are guaranteed to be interactive)
                const docData: Record<string, string> = {};
                Object.entries(docMapping).forEach(([docFieldName, unifiedId]) => {
                    if (enabledFields[unifiedId] !== false) {
                        docData[docFieldName] = formData[unifiedId] || '';
                    }
                });

                const filledBytes = await fillPdfForm(f.file, docData);
                return { name: `filled_${f.name}`, data: filledBytes };
            }));

            const urls = filledFiles.map(ff => {
                const blob = new Blob([ff.data as any], { type: 'application/pdf' });
                return {
                    name: ff.name,
                    blob,
                    url: URL.createObjectURL(blob)
                };
            });

            setDownloadUrls(urls);
            setStatus('success');
        } catch (error) {
            console.error("Filling error:", error);
            setErrorMessage(t("Failed to populate PDFs."));
            setStatus('error');
        }
    };

    const handleUpdateCoordinate = (fileName: string, fieldIndex: number, field: string, value: number) => {
        if (!mapping || !mapping.coordinates) return;

        setMapping(prev => {
            if (!prev || !prev.coordinates) return prev;

            const updatedCoordinates = { ...prev.coordinates };
            const fileCoords = [...(updatedCoordinates[fileName] || [])];

            if (fileCoords[fieldIndex]) {
                fileCoords[fieldIndex] = {
                    ...fileCoords[fieldIndex],
                    [field]: value
                };
            }

            updatedCoordinates[fileName] = fileCoords;

            return {
                ...prev,
                coordinates: updatedCoordinates
            };
        });
    };

    const handleApproveCoordinates = () => {
        setStatus('ready');
    };

    const handleDownloadZip = async () => {
        const zip = new JSZip();
        downloadUrls.forEach(d => {
            zip.file(d.name, d.blob);
        });
        const content = await zip.generateAsync({ type: 'blob' });
        const url = URL.createObjectURL(content);
        const link = document.createElement('a');
        link.href = url;
        link.download = "filled_forms.zip";
        link.click();
        URL.revokeObjectURL(url);
    };

    if (files.length === 0) {
        return (
            <div className="flex-1 flex flex-col items-center justify-start p-6 sm:p-12 pt-20 overflow-y-auto bg-slate-50/30 dark:bg-transparent transition-colors">
                <div className="w-full max-w-4xl space-y-12">
                    <ToolInitialHeader
                        title={t("Automated Form Filler")}
                        subtitle={t("AI-powered batch filling for PDFs with interactive form fields. Fill once, update all.")}
                        icon={Sparkles}
                    />

                    <div className="flex justify-center -mt-6">
                        <ShareButtons title={t("AI Automated Form Filler - CraniumIT - PDF Tools")} />
                    </div>



                    {showKeyInput && (
                        <div className="bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-800/50 rounded-3xl p-8 mb-8">
                            <div className="flex items-center justify-between mb-4">
                                <div className="flex items-center gap-3">
                                    <div className="p-2 bg-amber-100 dark:bg-amber-800 text-amber-600 dark:text-amber-400 rounded-xl">
                                        <Key size={20} />
                                    </div>
                                    <h3 className="font-bold text-slate-800 dark:text-slate-100">{t("Open Router API Key Required")}</h3>
                                </div>
                                {apiKey && (
                                    <button
                                        onClick={handleRemoveApiKey}
                                        className="text-xs font-black text-rose-600 bg-rose-50 hover:bg-rose-100 px-3 py-1.5 rounded-lg transition-colors uppercase tracking-wider"
                                    >
                                        {t("Remove Saved Key")}
                                    </button>
                                )}
                            </div>
                            <p className="text-sm text-slate-600 dark:text-slate-400 mb-2">
                                {t("To analyze and merge form fields intelligently, we use Open Router API. Your key is stored securely in your browser's local storage and is never sent to our servers.")}
                            </p>
                            <div className="flex items-center gap-2 mb-6">
                                <span className="text-sm text-slate-600 dark:text-slate-400">{t("Don't have an API key?")}</span>
                                <a
                                    href="https://openrouter.ai/keys"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-sm font-bold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300 underline transition-colors"
                                >
                                    {t("Get one free at OpenRouter →")}
                                </a>
                            </div>
                            <div className="flex flex-col gap-6">
                                <div className="space-y-4">
                                    <label className="text-xs font-black text-slate-500 uppercase tracking-wider block ml-1">
                                        {t("Choose AI Intelligence")}
                                    </label>

                                    {/* Premium Tier */}
                                    <div className="space-y-2">
                                        <div className="flex items-center gap-2 px-2">
                                            <ShieldCheck size={14} className="text-amber-600" />
                                            <span className="text-[10px] font-black text-amber-600 uppercase tracking-wider">Premium - Best Results</span>
                                        </div>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                            {RECOMMENDED_MODELS.filter(m => m.tier === 'premium').map((model) => (
                                                <button
                                                    key={model.id}
                                                    onClick={() => setSelectedModel(model.id)}
                                                    className={`flex flex-col items-start p-4 rounded-2xl border-2 transition-all text-left group ${selectedModel === model.id
                                                        ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-900/20'
                                                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-indigo-300'
                                                        }`}
                                                >
                                                    <div className="flex items-center justify-between w-full mb-1">
                                                        <div className="flex items-center gap-2">
                                                            {model.isBest ? (
                                                                <Zap size={14} className="text-amber-500 fill-amber-500" />
                                                            ) : model.provider === 'Anthropic' ? (
                                                                <BrainCircuit size={14} className="text-orange-500" />
                                                            ) : (
                                                                <Sparkles size={14} className="text-indigo-500" />
                                                            )}
                                                            <span className={`font-bold text-sm ${selectedModel === model.id ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-800 dark:text-slate-200'}`}>
                                                                {model.name}
                                                            </span>
                                                        </div>
                                                        {model.isBest && (
                                                            <span className="text-[10px] bg-amber-100 dark:bg-amber-900 text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded-full font-black uppercase">
                                                                {t("Best")}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium mb-2">{model.provider}</span>
                                                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-snug">
                                                        {model.description}
                                                    </p>
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Mid Tier */}
                                    <div className="space-y-2">
                                        <div className="flex items-center gap-2 px-2">
                                            <Sparkles size={14} className="text-indigo-600" />
                                            <span className="text-[10px] font-black text-indigo-600 uppercase tracking-wider">Mid-Tier - Good Balance</span>
                                        </div>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                            {RECOMMENDED_MODELS.filter(m => m.tier === 'mid').map((model) => (
                                                <button
                                                    key={model.id}
                                                    onClick={() => setSelectedModel(model.id)}
                                                    className={`flex flex-col items-start p-4 rounded-2xl border-2 transition-all text-left group ${selectedModel === model.id
                                                        ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-900/20'
                                                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-indigo-300'
                                                        }`}
                                                >
                                                    <div className="flex items-center gap-2 mb-1">
                                                        <Sparkles size={14} className="text-indigo-500" />
                                                        <span className={`font-bold text-sm ${selectedModel === model.id ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-800 dark:text-slate-200'}`}>
                                                            {model.name}
                                                        </span>
                                                    </div>
                                                    <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium mb-2">{model.provider}</span>
                                                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-snug">
                                                        {model.description}
                                                    </p>
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Free Tier */}
                                    <div className="space-y-2">
                                        <div className="flex items-center gap-2 px-2">
                                            <span className="text-[10px] bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-full font-black uppercase">Free</span>
                                            <span className="text-[10px] font-black text-emerald-600 uppercase tracking-wider">Budget Friendly Options</span>
                                        </div>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                            {RECOMMENDED_MODELS.filter(m => m.tier === 'free').map((model) => (
                                                <button
                                                    key={model.id}
                                                    onClick={() => setSelectedModel(model.id)}
                                                    className={`flex flex-col items-start p-4 rounded-2xl border-2 transition-all text-left group ${selectedModel === model.id
                                                        ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-900/20'
                                                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-emerald-300'
                                                        }`}
                                                >
                                                    <div className="flex items-center justify-between w-full mb-1">
                                                        <div className="flex items-center gap-2">
                                                            <span className={`font-bold text-sm ${selectedModel === model.id ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-800 dark:text-slate-200'}`}>
                                                                {model.name}
                                                            </span>
                                                        </div>
                                                        <span className="text-[9px] bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-full font-black uppercase">
                                                            Free
                                                        </span>
                                                    </div>
                                                    <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium mb-2">{model.provider}</span>
                                                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-snug">
                                                        {model.description}
                                                    </p>
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-3">
                                    <label className="text-xs font-black text-slate-500 uppercase tracking-wider block ml-1">
                                        {t("API Key")}
                                    </label>
                                    <div className="flex flex-col sm:flex-row gap-3">
                                        <input
                                            type="password"
                                            value={apiKey}
                                            onChange={(e) => setApiKey(e.target.value)}
                                            placeholder={t("Enter your Open Router API key...")}
                                            className="flex-1 px-4 py-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                                        />
                                        <button
                                            onClick={handleSaveApiKey}
                                            className="flex items-center justify-center gap-2 px-6 py-3 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-all active:scale-95 shadow-lg shadow-indigo-600/20"
                                        >
                                            <Save size={18} />
                                            {t("Save Settings")}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Info Box */}
                    <div className="bg-blue-50 dark:bg-blue-900/10 border border-blue-200 dark:border-blue-800/50 rounded-3xl p-6">
                        <div className="flex items-start gap-4">
                            <div className="p-2 bg-blue-100 dark:bg-blue-800 text-blue-600 dark:text-blue-400 rounded-xl flex-shrink-0">
                                <AlertCircle size={20} />
                            </div>
                            <div className="flex-1">
                                <h3 className="font-bold text-blue-900 dark:text-blue-100 mb-2">{t("Interactive Form Fields Required")}</h3>
                                <p className="text-sm text-blue-800 dark:text-blue-200 mb-3">
                                    {t("This tool only works with PDFs that have fillable form fields (interactive fields). Files without form fields will be automatically rejected.")}
                                </p>
                                <details className="text-xs text-blue-700 dark:text-blue-300">
                                    <summary className="cursor-pointer font-bold hover:text-blue-900 dark:hover:text-blue-100 mb-2">
                                        {t("What are interactive form fields?")}
                                    </summary>
                                    <div className="pl-4 space-y-2 text-blue-600 dark:text-blue-400">
                                        <p>✓ {t("Fields you can click and type into")}</p>
                                        <p>✓ {t("Checkboxes and radio buttons")}</p>
                                        <p>✓ {t("Dropdown menus")}</p>
                                        <p>✗ {t("Blank lines or underscores (___)")}</p>
                                        <p>✗ {t("Scanned paper forms")}</p>
                                        <p className="mt-3 pt-3 border-t border-blue-200 dark:border-blue-700">
                                            💡 {t("For PDFs without fields, use the Viewer & Signer tool to manually add text.")}
                                        </p>
                                    </div>
                                </details>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] shadow-2xl shadow-indigo-100 dark:shadow-none border border-slate-100 dark:border-slate-700 p-8 sm:p-12 transition-all">
                        <FileUploader
                            onFilesSelected={handleFilesSelected}
                            title={t("Upload PDF Forms")}
                            subtitle={t("Only PDFs with interactive form fields will be accepted")}
                        />
                    </div>

                    {/* Feature Highlights */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                        {[
                            { icon: Wand2, title: t('form_filler_info.what_item1'), desc: t('form_filler_info.why_item1') },
                            { icon: BrainCircuit, title: t('form_filler_info.what_item2'), desc: t('form_filler_info.why_item2') },
                            { icon: CheckCircle2, title: t('form_filler_info.what_item3'), desc: t('form_filler_info.why_item3') }
                        ].map((feature, i) => (
                            <div key={i} className="flex flex-col items-center text-center p-4">
                                <div className="w-12 h-12 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 rounded-2xl flex items-center justify-center mb-4 transition-transform hover:scale-110">
                                    <feature.icon size={24} />
                                </div>
                                <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{feature.title}</h4>
                                <p className="text-xs text-slate-400">{feature.desc}</p>
                            </div>
                        ))}
                    </div>

                    {/* New Informational Verbiage Section */}
                    <div className="mt-12 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
                        <div className="relative p-8 rounded-[2.5rem] bg-gradient-to-br from-indigo-50/50 to-sky-50/50 dark:from-indigo-900/10 dark:to-sky-900/10 border border-indigo-100 dark:border-indigo-800 overflow-hidden shadow-sm">
                            <div className="absolute -right-8 -bottom-8 opacity-[0.03] dark:opacity-[0.05] pointer-events-none">
                                <Sparkles size={200} />
                            </div>

                            <div className="relative z-10 space-y-8">
                                <div className="flex items-center gap-4">
                                    <div className="w-14 h-14 bg-white dark:bg-slate-800 rounded-2xl flex items-center justify-center shadow-sm border border-slate-100 dark:border-slate-800">
                                        <Sparkles size={28} className="text-indigo-600 dark:text-indigo-400" />
                                    </div>
                                    <div>
                                        <h2 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">{t('form_filler_info.title')}</h2>
                                        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest leading-none mt-1">{t('form_filler_info.subtitle')}</p>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                                    <div className="space-y-5">
                                        <div className="flex items-center gap-2">
                                            <div className="w-10 h-10 bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 rounded-xl flex items-center justify-center shrink-0 shadow-sm">
                                                <RefreshCw size={20} />
                                            </div>
                                            <h3 className="font-black text-xl text-slate-800 dark:text-white">{t('form_filler_info.what_title')}</h3>
                                        </div>
                                        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed font-bold">
                                            {t('form_filler_info.what_desc')}
                                        </p>
                                        <ul className="space-y-3">
                                            {[1, 2, 3, 4].map((i) => (
                                                <li key={i} className="flex items-start gap-3 group">
                                                    <div className="mt-1.5 w-2 h-2 rounded-full bg-indigo-500 group-hover:scale-125 transition-transform shrink-0 shadow-sm shadow-indigo-500/20" />
                                                    <span className="text-sm text-slate-600 dark:text-slate-400 font-bold group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                                                        {t(`form_filler_info.what_item${i}`)}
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
                                            <h3 className="font-black text-xl text-slate-800 dark:text-white">{t('form_filler_info.why_title')}</h3>
                                        </div>
                                        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed font-bold">
                                            {t('form_filler_info.why_desc')}
                                        </p>
                                        <ul className="space-y-3">
                                            {[1, 2, 3, 4].map((i) => (
                                                <li key={i} className="flex items-start gap-3 group">
                                                    <div className="mt-1.5 w-2 h-2 rounded-full bg-emerald-500 group-hover:scale-125 transition-transform shrink-0 shadow-sm shadow-emerald-500/20" />
                                                    <span className="text-sm text-slate-600 dark:text-slate-400 font-bold group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                                                        {t(`form_filler_info.why_item${i}`)}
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
                                            <BrainCircuit size={20} />
                                        </div>
                                        <div>
                                            <h3 className="font-black text-xl text-slate-800 dark:text-white">{t('form_filler_info.tech_title')}</h3>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">{t('form_filler_info.tech_subtitle')}</p>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        {[1, 2, 3, 4].map((i) => (
                                            <div key={i} className="p-4 rounded-2xl bg-white/50 dark:bg-slate-800/50 border border-indigo-50 dark:border-indigo-900/20 hover:border-indigo-200 transition-colors">
                                                <h4 className="font-black text-sm text-indigo-600 dark:text-indigo-400 mb-1">{t(`form_filler_info.tech_item${i}`)}</h4>
                                                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{t(`form_filler_info.tech_item${i}_desc`)}</p>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                {showProtectedModal && <ProtectedDocumentModal onClose={() => setShowProtectedModal(false)} />}
            </div>
        );
    }

    return (
        <div className="flex-1 overflow-y-auto p-4 sm:p-8 space-y-6 bg-slate-50/30 dark:bg-transparent">
            <div className="max-w-5xl mx-auto space-y-6">
                {/* Header Section - Stacked Layout */}
                <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 space-y-4">
                    {/* Title */}
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-2xl">
                            <Sparkles size={24} />
                        </div>
                        <div>
                            <h1 className="text-xl font-black text-slate-800 dark:text-slate-100 tracking-tight">{t("Form Filler")}</h1>
                            <p className="text-slate-500 text-[10px] font-black uppercase tracking-widest">{t("AI-Powered Automation")}</p>
                        </div>
                    </div>

                    {/* Model and API Key Row */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="relative group">
                            <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                                <BrainCircuit size={16} />
                            </div>
                            <select
                                value={selectedModel}
                                onChange={(e) => {
                                    setSelectedModel(e.target.value);
                                    localStorage.setItem('form_filler_model', e.target.value);
                                }}
                                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all text-xs font-bold appearance-none cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                                {RECOMMENDED_MODELS.map(m => (
                                    <option key={m.id} value={m.id}>
                                        {m.tier === 'free' ? '🆓 ' : m.tier === 'premium' ? '⭐ ' : '💎 '}{m.name} ({m.provider})
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="relative group">
                            <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                                <Key size={16} />
                            </div>
                            <input
                                type="password"
                                value={apiKey}
                                onChange={(e) => {
                                    setApiKey(e.target.value);
                                    localStorage.setItem('openrouter_api_key', e.target.value);
                                }}
                                placeholder={t("OpenRouter API Key...")}
                                className="w-full pl-10 pr-10 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all text-xs font-bold"
                            />
                            {apiKey && (
                                <button
                                    onClick={handleRemoveApiKey}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-rose-500 transition-colors"
                                    title={t("Clear API Key")}
                                >
                                    <XCircle size={14} />
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Reset Row */}
                    <div className="flex items-center justify-end gap-3">
                        <button
                            onClick={resetState}
                            className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-900/20 transition-all"
                            title={t("Reset Everything")}
                        >
                            <RefreshCw size={20} />
                        </button>
                    </div>
                </div>

                {/* File Documents Section */}
                <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
                    <FileList
                        files={files}
                        onRemove={(id) => setFiles(f => f.filter(x => x.id !== id))}
                        title={t("Form Documents")}
                        subtitle={t("Each file will be analyzed and filled with the same data")}
                        onMoveUp={(i) => {
                            if (i === 0) return;
                            const next = [...files];
                            [next[i - 1], next[i]] = [next[i], next[i - 1]];
                            setFiles(next);
                        }}
                        onMoveDown={(i) => {
                            if (i === files.length - 1) return;
                            const next = [...files];
                            [next[i + 1], next[i]] = [next[i], next[i + 1]];
                            setFiles(next);
                        }}
                    />

                    <div className="mt-6 flex flex-col sm:flex-row gap-3">
                        <button
                            onClick={() => document.getElementById('add-more-form')?.click()}
                            className="flex-1 py-3 px-4 rounded-xl border-2 border-dashed border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 font-bold hover:border-indigo-500 hover:text-indigo-500 transition-all text-sm"
                        >
                            + {t("Add More Forms")}
                        </button>
                        <input
                            type="file"
                            id="add-more-form"
                            className="hidden"
                            multiple
                            accept="application/pdf"
                            onChange={(e) => {
                                if (e.target.files) {
                                    const newFiles: UploadedFile[] = Array.from(e.target.files).map((file: File) => ({
                                        id: Math.random().toString(36).substring(7),
                                        file,
                                        name: file.name,
                                        size: formatFileSize(file.size)
                                    }));
                                    handleFilesSelected(newFiles);
                                    e.target.value = '';
                                }
                            }}
                        />

                        {status === 'idle' || status === 'error' ? (
                            <button
                                onClick={handleAnalyze}
                                disabled={files.length === 0}
                                className="flex-1 flex items-center justify-center gap-2 py-4 px-6 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-2xl font-black shadow-xl shadow-indigo-600/20 hover:scale-[1.02] active:scale-95 transition-all text-lg disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                <Wand2 size={22} />
                                {t("Analyze with AI")}
                            </button>
                        ) : status === 'analyzing' ? (
                            <div className="flex-1 py-4 px-6 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 rounded-2xl font-bold flex items-center justify-center gap-3 border border-indigo-100 dark:border-indigo-800">
                                <Loader2 size={24} className="animate-spin" />
                                {t("AI Analysis...")}
                            </div>
                        ) : (
                            <div className="flex-1 py-4 px-6 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 rounded-2xl font-bold flex items-center justify-center gap-3 border border-emerald-100 dark:border-emerald-800">
                                <CheckCircle2 size={24} />
                                {t("Analysis Complete")}
                            </div>
                        )}
                    </div>

                    {errorMessage && (
                        <div className="mt-4 p-4 bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 rounded-2xl flex items-center gap-3 border border-rose-100 dark:border-rose-800 font-bold text-sm animate-shake">
                            <AlertCircle size={20} />
                            {errorMessage}
                        </div>
                    )}
                </div>

                {/* Main Content Area - Below Files */}
                {status === 'analyzing' && (
                    <div className="bg-white dark:bg-slate-800 rounded-3xl p-12 border border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center text-center space-y-6">
                        <div className="relative">
                            <div className="absolute inset-0 bg-indigo-500 blur-3xl opacity-20 animate-pulse"></div>
                            <BrainCircuit size={64} className="text-indigo-600 animate-pulse relative" />
                        </div>
                        <div className="space-y-2">
                            <h3 className="text-xl font-black text-slate-800 dark:text-slate-100">{t("Reasoning across Documents")}</h3>
                            <p className="text-slate-500 max-w-sm mx-auto">{t("The AI is analyzing text and structure to find all interactive and inferred fields.")}</p>
                        </div>
                        <div className="flex gap-2">
                            <div className="w-2 h-2 bg-indigo-600 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                            <div className="w-2 h-2 bg-indigo-600 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                            <div className="w-2 h-2 bg-indigo-600 rounded-full animate-bounce"></div>
                        </div>
                    </div>
                )}

                {/* Coordinate Review UI */}
                {status === 'reviewing-coordinates' && mapping && mapping.coordinates && (
                    <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                        <div className="p-6 border-b border-slate-100 dark:border-slate-700 bg-gradient-to-r from-indigo-50 to-violet-50 dark:from-indigo-900/20 dark:to-violet-900/20">
                            <div className="flex items-center gap-4 mb-3">
                                <div className="p-3 bg-indigo-600 text-white rounded-2xl">
                                    <MapPin size={24} />
                                </div>
                                <div>
                                    <h3 className="text-xl font-black text-slate-800 dark:text-slate-100">{t("Review Detected Coordinates")}</h3>
                                    <p className="text-xs text-slate-600 dark:text-slate-400 font-bold uppercase tracking-widest">{t("AI Vision Analysis Complete")}</p>
                                </div>
                            </div>
                            <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/50 rounded-xl p-4 flex items-start gap-3">
                                <AlertCircle size={20} className="text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                                <div className="text-sm text-amber-800 dark:text-amber-200">
                                    <p className="font-bold mb-1">{t("Verify Field Positions")}</p>
                                    <p className="text-xs opacity-90">{t("The AI has detected where fields should appear. Please review and adjust the coordinates (X, Y) if needed. X is horizontal distance from left, Y is vertical distance from top (in pixels).")}</p>
                                </div>
                            </div>
                        </div>

                        <div className="p-6 max-h-[60vh] overflow-y-auto scrollbar-indigo">
                            {Object.entries(mapping.coordinates).map(([fileName, coords]) => {
                                const typedCoords = coords as FieldCoordinateMapping[];
                                return (
                                    <div key={fileName} className="mb-8 last:mb-0">
                                        <div className="flex items-center gap-2 mb-4">
                                            <div className="px-3 py-1.5 bg-slate-100 dark:bg-slate-700 rounded-lg">
                                                <span className="text-sm font-black text-slate-700 dark:text-slate-200">{fileName}</span>
                                            </div>
                                            <span className="text-xs text-slate-500 font-bold">
                                                {typedCoords.length} {t("field(s) detected")}
                                            </span>
                                        </div>

                                        <div className="space-y-3">
                                            {typedCoords.map((coord, index) => (
                                                <div key={index} className="bg-slate-50 dark:bg-slate-900/50 rounded-2xl p-4 border border-slate-200 dark:border-slate-700">
                                                    <div className="flex items-center gap-2 mb-3">
                                                        <Edit3 size={14} className="text-indigo-600 dark:text-indigo-400" />
                                                        <span className="font-black text-sm text-slate-800 dark:text-slate-100">{coord.label}</span>
                                                        <span className="text-[10px] px-2 py-0.5 bg-indigo-100 dark:bg-indigo-900 text-indigo-700 dark:text-indigo-300 rounded-full font-black uppercase">
                                                            Page {coord.page + 1}
                                                        </span>
                                                    </div>

                                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                                        <div>
                                                            <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider block mb-1">
                                                                X {t("Position")}
                                                            </label>
                                                            <input
                                                                type="number"
                                                                value={coord.x}
                                                                onChange={(e) => handleUpdateCoordinate(fileName, index, 'x', parseFloat(e.target.value) || 0)}
                                                                className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-bold focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                                                            />
                                                        </div>

                                                        <div>
                                                            <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider block mb-1">
                                                                Y {t("Position")}
                                                            </label>
                                                            <input
                                                                type="number"
                                                                value={coord.y}
                                                                onChange={(e) => handleUpdateCoordinate(fileName, index, 'y', parseFloat(e.target.value) || 0)}
                                                                className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-bold focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                                                            />
                                                        </div>

                                                        <div>
                                                            <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider block mb-1">
                                                                {t("Font Size")}
                                                            </label>
                                                            <input
                                                                type="number"
                                                                value={coord.fontSize}
                                                                onChange={(e) => handleUpdateCoordinate(fileName, index, 'fontSize', parseFloat(e.target.value) || 12)}
                                                                min="8"
                                                                max="72"
                                                                className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-bold focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                                                            />
                                                        </div>

                                                        <div>
                                                            <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider block mb-1">
                                                                {t("Width")}
                                                            </label>
                                                            <input
                                                                type="number"
                                                                value={coord.width}
                                                                onChange={(e) => handleUpdateCoordinate(fileName, index, 'width', parseFloat(e.target.value) || 200)}
                                                                className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-bold focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                                                            />
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        <div className="p-6 bg-slate-50 dark:bg-slate-900/50 border-t border-slate-100 dark:border-slate-700 flex gap-3">
                            <button
                                onClick={() => setStatus('ready')}
                                className="flex-1 flex items-center justify-center gap-2 py-4 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-2xl font-bold hover:bg-slate-200 dark:hover:bg-slate-600 transition-all"
                            >
                                <XCircle size={20} />
                                {t("Skip Review")}
                            </button>
                            <button
                                onClick={handleApproveCoordinates}
                                className="flex-1 flex items-center justify-center gap-3 py-4 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-2xl font-black shadow-xl shadow-indigo-600/20 hover:scale-[1.01] active:scale-95 transition-all"
                            >
                                <CheckCircle2 size={22} />
                                {t("Approve & Continue")}
                            </button>
                        </div>
                    </div>
                )}

                {(status === 'ready' || status === 'filling') && mapping && (
                    <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col">
                        <div className="p-6 border-b border-slate-100 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/50 flex items-center justify-between">
                            <div>
                                <h3 className="text-lg font-black text-slate-800 dark:text-slate-100">{t("Unified Data Entry")}</h3>
                                <p className="text-xs text-slate-500 font-bold uppercase tracking-widest">{t("Fill once, update all")}</p>
                            </div>
                            <div className="px-3 py-1 bg-indigo-100 dark:bg-indigo-900 text-indigo-700 dark:text-indigo-300 rounded-full text-[10px] font-black uppercase">
                                {mapping.unifiedFields.length} {t("Unique Fields Found")}
                            </div>
                        </div>

                        <div className="p-8 grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-8 max-h-[60vh] overflow-y-scroll scrollbar-indigo">
                            {mapping.unifiedFields.map((field) => {
                                // Find which files this unified field maps to
                                const sourceFiles = Object.entries(mapping.mapping)
                                    .filter(([_, fields]) => Object.values(fields).includes(field.id))
                                    .map(([filename]) => filename);

                                return (
                                    <div key={field.id} className={`group space-y-2 relative transition-opacity ${enabledFields[field.id] === false ? 'opacity-40' : 'opacity-100'}`}>
                                        <div className="flex items-center justify-between mb-1">
                                            <div className="flex items-center gap-2">
                                                <input
                                                    type="checkbox"
                                                    checked={enabledFields[field.id] !== false}
                                                    onChange={(e) => setEnabledFields(prev => ({ ...prev, [field.id]: e.target.checked }))}
                                                    className="w-4 h-4 rounded border-2 border-indigo-300 dark:border-indigo-700 text-indigo-600 focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
                                                    title={enabledFields[field.id] === false ? t("Field disabled - will not be filled") : t("Field enabled - will be filled")}
                                                />
                                                <label className="text-xs font-black text-slate-500 uppercase tracking-wider block group-focus-within:text-indigo-600 transition-colors cursor-pointer">
                                                    {field.label}
                                                </label>
                                            </div>
                                            <div className="flex -space-x-2 overflow-hidden px-1">
                                                {sourceFiles.map((file, idx) => (
                                                    <div
                                                        key={idx}
                                                        title={`${t("Appears in")}: ${file}`}
                                                        className="w-5 h-5 rounded-full bg-slate-200 dark:bg-slate-700 border-2 border-white dark:border-slate-800 flex items-center justify-center text-[8px] font-black text-slate-500"
                                                    >
                                                        {idx + 1}
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                        <input
                                            type="text"
                                            value={formData[field.id] || ''}
                                            onChange={(e) => setFormData(prev => ({ ...prev, [field.id]: e.target.value }))}
                                            disabled={enabledFields[field.id] === false}
                                            className="w-full px-5 py-4 bg-indigo-50/50 dark:bg-indigo-950/30 border-2 border-indigo-200 dark:border-indigo-900/50 rounded-[1.25rem] focus:border-indigo-500 dark:focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/20 dark:focus:ring-indigo-500/30 focus:bg-white dark:focus:bg-indigo-950/50 outline-none transition-all font-medium text-slate-900 dark:text-indigo-50 placeholder:text-indigo-400/60 dark:placeholder:text-indigo-400/40 disabled:opacity-50 disabled:cursor-not-allowed"
                                            placeholder={`${t("Enter")} ${field.label.toLowerCase()}...`}
                                        />
                                        <div className="mt-1 flex flex-wrap gap-1 opacity-60 group-hover:opacity-100 transition-opacity">
                                            {sourceFiles.map((fileName, i) => {
                                                const originalName = Object.entries(mapping.mapping[fileName]).find(([_, unifiedId]) => unifiedId === field.id)?.[0];
                                                return (
                                                    <div key={i} className="flex items-center gap-1.5 text-[8px] px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 rounded-md font-bold border border-slate-200 dark:border-slate-700">
                                                        <span className="truncate max-w-[80px]">{fileName}</span>
                                                        <span className="w-1 h-1 bg-slate-300 dark:bg-slate-600 rounded-full"></span>
                                                        <span className="italic truncate max-w-[80px]">{originalName}</span>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        <div className="p-6 bg-slate-50 dark:bg-slate-900/50 border-t border-slate-100 dark:border-slate-700">
                            <button
                                onClick={handleFill}
                                disabled={status === 'filling'}
                                className="w-full flex items-center justify-center gap-3 py-5 px-8 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-black text-xl shadow-2xl shadow-indigo-600/30 transition-all hover:scale-[1.01] active:scale-95 group"
                            >
                                {status === 'filling' ? (
                                    <>
                                        <Loader2 size={24} className="animate-spin" />
                                        {t("Populating Forms...")}
                                    </>
                                ) : (
                                    <>
                                        <Play size={22} className="group-hover:translate-x-1 transition-transform" />
                                        {t("Populate and Download All")}
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                )}

                {status === 'success' && (
                    <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 p-8 space-y-8 animate-in zoom-in-95 duration-300">
                        <div className="text-center space-y-4">
                            <div className="w-20 h-20 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-full flex items-center justify-center mx-auto shadow-inner">
                                <CheckCircle2 size={40} className="animate-in fade-in scale-in duration-500" />
                            </div>
                            <div className="space-y-2">
                                <h2 className="text-3xl font-black text-slate-800 dark:text-slate-100">{t("Success!")}</h2>
                                <p className="text-slate-500 font-medium">{t("All your PDF forms have been intelligently populated and are ready for download.")}</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {downloadUrls.map((d, i) => (
                                <a
                                    key={i}
                                    href={d.url}
                                    download={d.name}
                                    className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-2xl hover:border-indigo-500 group transition-all"
                                >
                                    <div className="flex items-center gap-3">
                                        <div className="p-2.5 bg-white dark:bg-slate-800 rounded-xl group-hover:text-indigo-600 transition-colors shadow-sm">
                                            <Download size={18} />
                                        </div>
                                        <span className="text-sm font-bold text-slate-700 dark:text-slate-200 truncate max-w-[150px]">{d.name}</span>
                                    </div>
                                    <span className="text-[10px] font-black text-indigo-600 bg-indigo-50 dark:bg-indigo-900/30 px-2 py-1 rounded-md uppercase">
                                        {t("Ready")}
                                    </span>
                                </a>
                            ))}
                        </div>

                        <div className="pt-8 border-t border-slate-100 dark:border-slate-700 flex flex-col sm:flex-row gap-4">
                            <button
                                onClick={handleDownloadZip}
                                className="flex-1 flex items-center justify-center gap-2 py-4 bg-emerald-600 text-white rounded-2xl font-bold hover:bg-emerald-700 shadow-lg shadow-emerald-600/20 transition-all hover:scale-[1.02] active:scale-95"
                            >
                                <FolderArchive size={20} />
                                {t("Download All as ZIP")}
                            </button>
                            <button
                                onClick={resetState}
                                className="flex-1 flex items-center justify-center gap-2 py-4 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-2xl font-bold hover:bg-slate-200 transition-all"
                            >
                                <RefreshCw size={20} />
                                {t("Start New Batch")}
                            </button>
                        </div>
                    </div>
                )}

                {status === 'idle' && files.length > 0 && (
                    <div className="bg-white dark:bg-slate-800 rounded-3xl p-12 border border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center text-center space-y-6">
                        <div className="w-20 h-20 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 rounded-3xl flex items-center justify-center">
                            <Sparkles size={40} />
                        </div>
                        <div className="space-y-2">
                            <h3 className="text-xl font-black text-slate-800 dark:text-slate-100">{t("Ready for AI Analysis")}</h3>
                            <p className="text-slate-500 max-w-sm mx-auto">{t("Click the 'Analyze with AI' button to automatically extract and map fields from your documents.")}</p>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};
