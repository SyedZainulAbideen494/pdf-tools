import React, { useState } from 'react';
import { FileUploader } from '../FileUploader';
import { UploadedFile, MergeStatus } from '../../types';
import { rotatePdf } from '../../services/pdfService';
import { Download, Loader2, AlertCircle, RefreshCw, Trash2, RotateCw } from 'lucide-react';
import { GoogleAd } from '../GoogleAd';
import { ToolInitialHeader } from '../ToolInitialHeader';
import { useTranslation } from 'react-i18next';

export const RotateTool = () => {
  const { t } = useTranslation();
  const [file, setFile] = useState<UploadedFile | null>(null);
  const [rotation, setRotation] = useState(0);
  const [status, setStatus] = useState<MergeStatus>(MergeStatus.IDLE);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);

  const handleFileSelected = (files: UploadedFile[]) => {
    if (files.length > 0) {
      setFile(files[0]);
      setRotation(0);
      setStatus(MergeStatus.IDLE);
      setDownloadUrl(null);
    }
  };

  const handleRotateProcess = async () => {
    if (!file) return;
    setStatus(MergeStatus.PROCESSING);

    try {
      const pdfBytes = await rotatePdf(file.file, rotation);
      const blob = new Blob([pdfBytes as any], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      setDownloadUrl(url);
      setStatus(MergeStatus.SUCCESS);
    } catch (err) {
      console.error(err);
      setStatus(MergeStatus.ERROR);
    }
  };

  const addRotation = () => setRotation((prev) => (prev + 90) % 360);

  const reset = () => {
    setFile(null);
    setRotation(0);
    setStatus(MergeStatus.IDLE);
    setDownloadUrl(null);
  };

  if (!file) {
    return (
      <div className="flex-1 flex flex-col items-center justify-start p-6 sm:p-12 pt-20 overflow-y-auto bg-slate-50/30 dark:bg-transparent transition-colors">
        <div className="w-full max-w-4xl space-y-12">
          <ToolInitialHeader
            title={t("Rotate PDF")}
            subtitle={t("Correct the orientation of your document pages permanently. Rotate 90°, 180°, or 270° clockwise.")}
            icon={RefreshCw}
          />

          <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] shadow-2xl shadow-indigo-100 dark:shadow-none border border-slate-100 dark:border-slate-700 p-8 sm:p-12 transition-all">
            <FileUploader
              onFilesSelected={handleFileSelected}
              title={t("Upload your PDF")}
              subtitle={t("Select the document you want to rotate")}
              allowMultiple={false}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center mb-4"><RotateCw size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t("Rotate 90°")}</h4>
              <p className="text-xs text-slate-400">{t("Perfect for misaligned scans.")}</p>
            </div>
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-sky-50 text-sky-600 rounded-2xl flex items-center justify-center mb-4"><RotateCw className="rotate-180" size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t("Bulk Action")}</h4>
              <p className="text-xs text-slate-400">{t("Rotates all pages in the PDF at once.")}</p>
            </div>
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mb-4"><Download size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t("Fast Export")}</h4>
              <p className="text-xs text-slate-400">{t("Download your corrected PDF instantly.")}</p>
            </div>
          </div>

          {import.meta.env.VITE_GOOGLE_ADSENSE_SLOT_FOOTER && (
            <div className="pt-8 border-t border-slate-100 dark:border-slate-800">
              <GoogleAd slot={import.meta.env.VITE_GOOGLE_ADSENSE_SLOT_FOOTER} format="horizontal" />
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-8 space-y-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700">
          <div>
            <h1 className="text-2xl font-black text-slate-800 dark:text-slate-100">{t("Rotate Pages")}</h1>
            <p className="text-slate-500 text-sm font-medium">{t("Fine-tune the rotation of your PDF document.")}</p>
          </div>
          <button onClick={reset} className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 transition-colors font-bold text-sm">
            {t("Change File")}
          </button>
        </div>

        <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 p-8 space-y-8">
          <div className="flex items-center justify-between p-6 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-white dark:bg-slate-800 rounded-xl flex items-center justify-center text-indigo-500 shadow-sm border border-slate-100 dark:border-slate-700">
                <RotateCw size={24} />
              </div>
              <div>
                <div className="font-bold text-slate-800 dark:text-white truncate max-w-sm">{file.name}</div>
                <div className="text-xs font-bold text-slate-400 uppercase tracking-widest">{file.size}</div>
              </div>
            </div>
            <button onClick={reset} className="p-2 text-slate-400 hover:text-rose-500 transition-colors">
              <Trash2 size={20} />
            </button>
          </div>

          <div className="flex flex-col items-center justify-center py-16 gap-8 border-2 border-dashed border-slate-100 dark:border-slate-800 rounded-3xl bg-slate-50/30 dark:bg-slate-900/30">
            <div
              className="w-40 h-56 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-2xl rounded-sm flex items-center justify-center text-slate-200 dark:text-slate-700 transition-transform duration-500 relative"
              style={{ transform: `rotate(${rotation}deg)` }}
            >
              <div className="flex flex-col items-center gap-2">
                <span className="font-black text-4xl">PDF</span>
              </div>
              {rotation !== 0 && (
                <div className="absolute top-2 right-2 bg-indigo-600 text-white text-[10px] px-2 py-0.5 rounded-full font-bold">
                  {rotation}°
                </div>
              )}
            </div>

            <div className="flex gap-4">
              <button
                onClick={addRotation}
                className="flex items-center gap-3 bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 px-8 py-4 rounded-2xl font-black shadow-lg border border-slate-100 dark:border-slate-700 hover:border-indigo-300 hover:scale-[1.02] active:scale-95 transition-all"
              >
                <RotateCw size={22} />
                {t("Rotate 90°")}
              </button>
              {rotation !== 0 && (
                <button
                  onClick={() => setRotation(0)}
                  className="px-6 py-4 rounded-2xl bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-300 font-bold hover:bg-slate-200 transition-all"
                >
                  {t("Reset")}
                </button>
              )}
            </div>
          </div>

          <div className="pt-4">
            {status === MergeStatus.SUCCESS ? (
              <div className="flex flex-col sm:flex-row gap-4">
                <a
                  href={downloadUrl!}
                  download={`rotated_${file.name}`}
                  className="flex-1 flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-8 py-5 rounded-2xl font-black shadow-xl shadow-emerald-600/20 transition-all hover:scale-[1.02] active:scale-95 text-lg"
                >
                  <Download size={22} />
                  {t("Download PDF")}
                </a>
                <button
                  onClick={reset}
                  className="px-8 py-5 rounded-2xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold transition-all hover:bg-slate-200"
                >
                  <RefreshCw size={22} className="mr-2 inline" />
                  {t("Start Over")}
                </button>
              </div>
            ) : (
              <button
                onClick={handleRotateProcess}
                disabled={status === MergeStatus.PROCESSING}
                className="w-full flex items-center justify-center gap-3 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-200 dark:disabled:bg-slate-700 disabled:cursor-not-allowed text-white px-8 py-5 rounded-2xl font-black text-xl shadow-2xl shadow-indigo-600/20 transition-all hover:scale-[1.01] active:scale-95 group"
              >
                {status === MergeStatus.PROCESSING ? (
                  <>
                    <Loader2 size={24} className="animate-spin" />
                    {t("Processing PDF...")}
                  </>
                ) : (
                  <>
                    {t("Save Rotation")}
                    <Download size={22} className="group-hover:translate-y-1 transition-transform" />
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