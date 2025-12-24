import React, { useState } from 'react';
import { FileUploader } from '../FileUploader';
import { UploadedFile, MergeStatus } from '../../types';
import { watermarkPdf, WatermarkPosition, WatermarkStyle, WatermarkOptions } from '../../services/pdfService';
import { Download, Loader2, AlertCircle, Trash2, Stamp, CheckCircle2, Ban, ShieldCheck, Eye, Circle, Square, Slash, Type, RefreshCw, Lock, Zap, FileText, Sheet, AlertTriangle, Layers, Printer } from 'lucide-react';
import { ToolInitialHeader } from '../ToolInitialHeader';
import { useTranslation } from 'react-i18next';
import JSZip from 'jszip';

export const WatermarkTool = () => {
  const { t } = useTranslation();
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [status, setStatus] = useState<MergeStatus>(MergeStatus.IDLE);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [downloadName, setDownloadName] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  // Configuration
  const [text, setText] = useState('CONFIDENTIAL');
  const [position, setPosition] = useState<WatermarkPosition>('center');
  const [color, setColor] = useState('#94a3b8'); // Default gray
  const [opacity, setOpacity] = useState(0.3);
  const [style, setStyle] = useState<WatermarkStyle>('text');
  const [fontSize, setFontSize] = useState<number>(0); // 0 = auto
  const [rotation, setRotation] = useState<number>(45); // Default 45 degrees
  const [fontFamily, setFontFamily] = useState<string>('Helvetica');
  const [flatten, setFlatten] = useState<boolean>(false);
  const [removePermissions, setRemovePermissions] = useState<boolean>(false);

  const presets = [
    { label: 'CONFIDENTIAL', color: '#94a3b8', icon: Eye },
    { label: 'APPROVED', color: '#16a34a', icon: CheckCircle2 },
    { label: 'REJECTED', color: '#dc2626', icon: Ban },
    { label: 'AUTHORIZED', color: '#2563eb', icon: ShieldCheck },
    { label: 'DRAFT', color: '#d97706', icon: Stamp },
    { label: 'COPY', color: '#64748b', icon: Sheet },
    { label: 'ORIGINAL', color: '#0f172a', icon: Zap },
    { label: 'TOP SECRET', color: '#ef4444', icon: Lock },
    { label: 'URGENT', color: '#dc2626', icon: AlertTriangle },
  ];

  const styleOptions = [
    { value: 'text' as WatermarkStyle, label: t('Text'), icon: Type, desc: t('Simple text overlay') },
    { value: 'circle' as WatermarkStyle, label: t('Seal'), icon: Circle, desc: t('Circular stamp') },
    { value: 'rectangle' as WatermarkStyle, label: t('Stamp'), icon: Square, desc: t('Rectangular style') },
    { value: 'diagonal' as WatermarkStyle, label: t('Banner'), icon: Slash, desc: t('Diagonal overlay') },
  ];

  const handleFileSelected = (uploadedFiles: UploadedFile[]) => {
    if (uploadedFiles.length > 0) {
      setFiles(uploadedFiles);
      setStatus(MergeStatus.IDLE);
      setDownloadUrl(null);
      setError(null);
    }
  };

  const applyPreset = (preset: typeof presets[0]) => {
    setText(preset.label);
    setColor(preset.color);
    setOpacity(0.3);
  };

  const handleProcess = async () => {
    if (files.length === 0 || !text) return;
    setStatus(MergeStatus.PROCESSING);
    setError(null);

    try {
      const options: WatermarkOptions = {
        text: text.toUpperCase(),
        position,
        colorHex: color,
        opacity,
        style,
        fontSize: fontSize > 0 ? fontSize : undefined,
        rotation: rotation,
        fontFamily,
        flatten,
        removePermissions
      };

      if (files.length === 1) {
        const pdfBytes = await watermarkPdf(files[0].file, options);
        const blob = new Blob([pdfBytes as any], { type: 'application/pdf' });
        const url = URL.createObjectURL(blob);
        setDownloadUrl(url);
        setDownloadName(`watermarked_${files[0].name}`);
      } else {
        // Batch processing
        const zip = new JSZip();

        for (const file of files) {
          const pdfBytes = await watermarkPdf(file.file, options);
          zip.file(`watermarked_${file.name}`, pdfBytes);
        }

        const content = await zip.generateAsync({ type: "blob" });
        const url = URL.createObjectURL(content);
        setDownloadUrl(url);
        setDownloadName("watermarked_files.zip");
      }

      setStatus(MergeStatus.SUCCESS);
    } catch (err) {
      console.error(err);
      setError(t("Failed to add watermark."));
      setStatus(MergeStatus.ERROR);
    }
  };

  const reset = () => {
    setFiles([]);
    setStatus(MergeStatus.IDLE);
    setDownloadUrl(null);
    setError(null);
  };

  if (files.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-start p-6 sm:p-12 pt-20 overflow-y-auto bg-slate-50/30 dark:bg-transparent transition-colors">
        <div className="w-full max-w-4xl space-y-12">
          <ToolInitialHeader
            title={t("Watermark PDF")}
            subtitle={t("Protect your documents with professional stamps, seals, or banners. Fully customizable text and positioning.")}
            icon={Stamp}
          />

          <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] shadow-2xl shadow-indigo-100 dark:shadow-none border border-slate-100 dark:border-slate-700 p-8 sm:p-12 transition-all">
            <FileUploader
              onFilesSelected={handleFileSelected}
              title={t("Upload PDF files")}
              subtitle={t("Select one or more documents to watermark")}
              allowMultiple={true}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center mb-4"><Type size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t("Custom Text")}</h4>
              <p className="text-xs text-slate-400">{t("Add CONFIDENTIAL, DRAFT, or any text you like.")}</p>
            </div>
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-sky-50 text-sky-600 rounded-2xl flex items-center justify-center mb-4"><Stamp size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t("Seal Styles")}</h4>
              <p className="text-xs text-slate-400">{t("Choose from circular seals, stamps, or banners.")}</p>
            </div>
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mb-4"><CheckCircle2 size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t("Ownership")}</h4>
              <p className="text-xs text-slate-400">{t("Mark approved documents with a professional look.")}</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-8 space-y-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex items-center justify-between bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700">
          <div>
            <h1 className="text-2xl font-black text-slate-800 dark:text-slate-100">{t("Watermark Configuration")}</h1>
            <p className="text-slate-500 text-sm font-medium">{t("Customize the appearance and position of your watermark.")}</p>
          </div>
          <button onClick={reset} className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 transition-colors font-bold text-sm">
            {t("Change File")}
          </button>
        </div>

        {/* File List */}
        {files.length > 0 && (
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-4">
            <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200 mb-3 uppercase tracking-widest">{t("Files to Watermark")} ({files.length})</h3>
            <div className="flex flex-wrap gap-2">
              {files.map((file, index) => (
                <div key={index} className="flex items-center gap-2 px-3 py-2 bg-slate-50 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700">
                  <FileText size={14} className="text-indigo-600" />
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300 truncate max-w-[200px]">{file.name}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Visual Preview - Separate Block */}
        <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
          <h3 className="font-bold text-slate-800 dark:text-white text-sm mb-4">{t("Visual Preview")}</h3>
          <div className="relative w-full max-w-md mx-auto aspect-[4/3] bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-800 overflow-hidden flex items-center justify-center p-4">
            <div className="relative w-full h-full bg-white dark:bg-slate-800 shadow-lg border border-slate-200 dark:border-slate-700 rounded-sm flex flex-col justify-between p-3 overflow-hidden">
              <div className="space-y-1 opacity-[0.05] dark:opacity-[0.03]">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className={`h-1 rounded-full bg-slate-900 dark:bg-white`} style={{ width: `${Math.random() * 40 + 60}%` }}></div>
                ))}
              </div>

              {/* Simulated Watermark */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none transition-all duration-300">
                <div
                  style={{
                    color: color,
                    opacity: opacity,
                    fontSize: fontSize > 0 ? `${fontSize / 4}px` : (style === 'diagonal' ? '14px' : '8px'),
                    fontWeight: 900,
                    textTransform: 'uppercase',
                    position: 'absolute',
                    textAlign: 'center',
                    fontFamily: fontFamily === 'Courier' ? 'Courier New, Courier, monospace' : (fontFamily === 'Times' ? 'Times New Roman, Times, serif' : 'Helvetica, Arial, sans-serif'),
                    ...(position === 'center' && { top: '50%', left: '50%', transform: `translate(-50%, -50%) rotate(-${rotation}deg)` }),
                    ...(position === 'top' && { top: '10px' }),
                    ...(position === 'bottom' && { bottom: '10px' }),
                    ...(position === 'tl' && { top: '10px', left: '10px' }),
                    ...(position === 'tr' && { top: '10px', right: '10px' }),
                    ...(position === 'bl' && { bottom: '10px', left: '10px' }),
                    ...(position === 'br' && { bottom: '10px', right: '10px' }),
                  }}
                  className={style === 'seal' || style === 'circle' ? 'border-2 border-current rounded-full p-1 aspect-square flex items-center justify-center text-[8px]' : (style === 'rectangle' ? 'border-2 border-current p-1 text-[8px]' : '')}
                >
                  {text || 'PREVIEW'}
                </div>
              </div>
            </div>
          </div>

          {/* Position Buttons - Compact */}
          <div className="grid grid-cols-4 gap-1 mt-4 max-w-md mx-auto">
            {['tl', 'top', 'tr', 'center', 'bl', 'bottom', 'br'].map((pos) => (
              <button
                key={pos}
                onClick={() => setPosition(pos as WatermarkPosition)}
                className={`p-1.5 rounded-lg text-[9px] font-black uppercase tracking-tighter transition-all border ${position === pos
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-white dark:bg-slate-900 text-slate-400 border-slate-200 dark:border-slate-700 hover:border-indigo-200'
                  } ${pos === 'center' ? 'col-span-4' : (pos === 'top' || pos === 'bottom' ? 'col-span-2' : '')}`}
              >
                {pos}
              </button>
            ))}
          </div>
        </div>

        {/* Settings/Formatting Block */}
        <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 space-y-5">
          <div className="grid grid-cols-1 gap-6">
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-bold text-slate-700 dark:text-slate-200 mb-2 uppercase tracking-widest text-[10px]">{t("Watermark Text")}</label>
                <input
                  type="text"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  className="w-full p-4 rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-900 focus:ring-2 focus:ring-indigo-500 outline-none font-black uppercase tracking-wider text-lg"
                  placeholder={t("ENTER TEXT...")}
                />
              </div>

            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 dark:text-slate-200 mb-2 uppercase tracking-widest text-[10px]">{t("Font Style")}</label>
              <div className="grid grid-cols-3 gap-2">
                {['Helvetica', 'Times', 'Courier'].map((font) => (
                  <button
                    key={font}
                    onClick={() => setFontFamily(font)}
                    className={`p-3 rounded-xl border text-sm font-bold transition-all ${fontFamily === font
                        ? 'bg-slate-800 text-white border-slate-800'
                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:border-slate-400'
                      }`}
                  >
                    {font}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 dark:text-slate-200 mb-3 uppercase tracking-widest text-[10px]">{t("Style Selection")}</label>
              <div className="grid grid-cols-2 gap-3">
                {styleOptions.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => setStyle(opt.value)}
                    className={`flex items-center gap-3 p-4 rounded-xl border-2 transition-all ${style === opt.value
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-lg shadow-indigo-600/20'
                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-100 dark:border-slate-800 hover:border-indigo-300'
                      }`}
                  >
                    <opt.icon size={20} />
                    <span className="font-bold text-sm">{opt.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-bold text-slate-700 dark:text-slate-200 mb-2 uppercase tracking-widest text-[10px]">{t("Color")}</label>
                <div className="flex items-center gap-3 p-2 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-800">
                  <input
                    type="color"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="h-10 w-14 rounded-lg cursor-pointer bg-transparent border-none"
                  />
                  <span className="text-xs font-black text-slate-500 font-mono">{color.toUpperCase()}</span>
                </div>
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 dark:text-slate-200 mb-2 uppercase tracking-widest text-[10px]">{t("Opacity")}</label>
                <div className="p-3 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-800 flex items-center gap-4">
                  <input
                    type="range"
                    min="0.1"
                    max="1"
                    step="0.05"
                    value={opacity}
                    onChange={(e) => setOpacity(parseFloat(e.target.value))}
                    className="flex-1 accent-indigo-600 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full"
                  />
                  <span className="text-xs font-black text-indigo-600 min-w-[30px]">{Math.round(opacity * 100)}%</span>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div>
              <label className="block text-sm font-bold text-slate-700 dark:text-slate-200 mb-3 uppercase tracking-widest text-[10px]">{t("Presets")}</label>
              <div className="grid grid-cols-2 gap-2">
                {presets.map((preset) => (
                  <button
                    key={preset.label}
                    onClick={() => applyPreset(preset)}
                    className={`flex items-center gap-2 p-3 rounded-xl border transition-all text-xs font-bold ${text === preset.label
                        ? 'bg-slate-800 text-white border-slate-800'
                        : 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-slate-100 dark:border-slate-800 hover:bg-slate-50'
                      }`}
                  >
                    <preset.icon size={14} />
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-6 bg-indigo-50/50 dark:bg-indigo-900/10 rounded-2xl space-y-4 border border-indigo-100 dark:border-indigo-900/30">
              <span className="text-[10px] font-black uppercase text-indigo-400 tracking-widest">{t("Advanced Layout")}</span>
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-bold text-slate-600 dark:text-slate-300">
                  <span>{t("Font Size")}</span>
                  <span className="text-indigo-600">{fontSize === 0 ? t('Auto Scaling') : `${fontSize}px`}</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="144"
                  step="4"
                  value={fontSize}
                  onChange={(e) => setFontSize(parseInt(e.target.value))}
                  className="w-full accent-indigo-600 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full"
                />
              </div>

            </div>

            <div className="space-y-2 pt-2">
              <div className="flex justify-between text-xs font-bold text-slate-600 dark:text-slate-300">
                <span>{t("Rotation Range")}</span>
                <span className="text-indigo-600">{rotation}°</span>
              </div>
              <input
                type="range"
                min="0"
                max="360"
                step="5"
                value={rotation}
                onChange={(e) => setRotation(parseInt(e.target.value))}
                className="w-full accent-indigo-600 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full"
              />
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <label className="flex items-center gap-3 p-4 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-100 transition-colors">
              <input
                type="checkbox"
                checked={flatten}
                onChange={(e) => setFlatten(e.target.checked)}
                className="w-5 h-5 rounded text-indigo-600 focus:ring-indigo-500 border-slate-300"
              />
              <div className="flex-1">
                <div className="flex items-center gap-2 font-bold text-slate-700 dark:text-slate-200 text-sm">
                  <Layers size={16} />
                  {t("Flatten PDF")}
                </div>
                <p className="text-xs text-slate-500 mt-1">{t("Merge watermark permanently into the page image")}</p>
              </div>
            </label>

            <label className="flex items-center gap-3 p-4 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-100 transition-colors">
              <input
                type="checkbox"
                checked={removePermissions}
                onChange={(e) => setRemovePermissions(e.target.checked)}
                className="w-5 h-5 rounded text-indigo-600 focus:ring-indigo-500 border-slate-300"
              />
              <div className="flex-1">
                <div className="flex items-center gap-2 font-bold text-slate-700 dark:text-slate-200 text-sm">
                  <Lock size={16} />
                  {t("Remove Permissions")}
                </div>
                <p className="text-xs text-slate-500 mt-1">{t("Restrict copying, printing, and modifying")}</p>
              </div>
            </label>
          </div>

          <div className="pt-8 border-t border-slate-100 dark:border-slate-800">
            {status === MergeStatus.SUCCESS ? (
              <div className="flex flex-col sm:flex-row gap-4">
                <a
                  href={downloadUrl!}
                  download={downloadName}
                  className="flex-1 flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-8 py-5 rounded-2xl font-black shadow-xl shadow-emerald-600/20 transition-all hover:scale-[1.02] active:scale-95 text-lg"
                >
                  <Download size={22} />
                  {t("Download PDF")}
                </a>
                <button onClick={reset} className="px-8 py-5 rounded-2xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold transition-all hover:bg-slate-200">
                  <RefreshCw size={22} className="mr-2 inline" />
                  {t("Start Over")}
                </button>
              </div>
            ) : (
              <button
                onClick={handleProcess}
                disabled={status === MergeStatus.PROCESSING || !text}
                className="w-full flex items-center justify-center gap-3 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-200 dark:disabled:bg-slate-700 disabled:cursor-not-allowed text-white px-8 py-5 rounded-2xl font-black text-xl shadow-2xl shadow-indigo-600/20 transition-all hover:scale-[1.01] active:scale-95 group"
              >
                {status === MergeStatus.PROCESSING ? (
                  <>
                    <Loader2 size={24} className="animate-spin" />
                    {t("Stamping PDF...")}
                  </>
                ) : (
                  <>
                    {t("Apply Watermark")} {files.length > 1 && <span className="text-sm opacity-80 font-normal ml-1">({files.length} files)</span>}
                    <Stamp size={22} className="group-hover:translate-x-1 transition-transform" />
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};