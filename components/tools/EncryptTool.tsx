import React, { useState } from 'react';
import { FileUploader } from '../FileUploader';
import { UploadedFile, MergeStatus } from '../../types';
import { encryptPdf } from '../../services/pdfService';
import { Download, Loader2, AlertCircle, Trash2, Lock, Eye, EyeOff, ShieldAlert, Check, RefreshCw, Key } from 'lucide-react';

export const EncryptTool = () => {
  const [file, setFile] = useState<UploadedFile | null>(null);
  const [status, setStatus] = useState<MergeStatus>(MergeStatus.IDLE);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Form State
  const [userPassword, setUserPassword] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [showUserPass, setShowUserPass] = useState(false);
  const [showOwnerPass, setShowOwnerPass] = useState(false);

  const [allowPrinting, setAllowPrinting] = useState(true);
  const [allowCopying, setAllowCopying] = useState(true);
  const [allowModifying, setAllowModifying] = useState(true);

  const handleFileSelected = (files: UploadedFile[]) => {
    if (files.length > 0) {
      setFile(files[0]);
      setStatus(MergeStatus.IDLE);
      setDownloadUrl(null);
      setError(null);
    }
  };

  const handleEncrypt = async () => {
    if (!file) return;
    if (!userPassword) {
      setError("Please set at least a user password.");
      return;
    }

    setStatus(MergeStatus.PROCESSING);
    setError(null);

    try {
      const pdfBytes = await encryptPdf(file.file, {
        userPassword,
        ownerPassword: ownerPassword || userPassword,
        permissions: {
          printing: allowPrinting,
          copying: allowCopying,
          modifying: allowModifying
        }
      });

      const blob = new Blob([pdfBytes as any], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      setDownloadUrl(url);
      setStatus(MergeStatus.SUCCESS);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to encrypt PDF.");
      setStatus(MergeStatus.ERROR);
    }
  };

  const reset = () => {
    setFile(null);
    setStatus(MergeStatus.IDLE);
    setDownloadUrl(null);
    setError(null);
    setUserPassword('');
    setOwnerPassword('');
  };

  if (!file) {
    return (
      <div className="flex-1 flex flex-col items-center justify-start p-6 sm:p-12 pt-20 overflow-y-auto bg-slate-50/30 dark:bg-transparent transition-colors">
        <div className="w-full max-w-4xl space-y-12">
          <div className="text-center space-y-3">
            <h2 className="text-4xl font-black text-slate-800 dark:text-slate-100 tracking-tight">Protect PDF</h2>
            <p className="text-slate-500 dark:text-slate-400 text-lg font-medium max-w-2xl mx-auto">
              Secure your documents with industrial-grade encryption. Set passwords and control user permissions for printing, copying, and editing.
            </p>
          </div>

          <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] shadow-2xl shadow-indigo-100 dark:shadow-none border border-slate-100 dark:border-slate-700 p-8 sm:p-12 transition-all">
            <FileUploader
              onFilesSelected={handleFileSelected}
              title="Upload your PDF"
              subtitle="Select the document you want to encrypt"
              allowMultiple={false}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center mb-4"><Key size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">Open Lock</h4>
              <p className="text-xs text-slate-400">Prevent unauthorized viewing with a user password.</p>
            </div>
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-sky-50 text-sky-600 rounded-2xl flex items-center justify-center mb-4"><Lock size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">Permission Lock</h4>
              <p className="text-xs text-slate-400">Restrict editing and printing functionalities.</p>
            </div>
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mb-4"><ShieldAlert size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">Safe & Local</h4>
              <p className="text-xs text-slate-400">Encryption happens entirely in your browser.</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto py-8 px-4">
      <div className="flex items-center justify-between bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700">
        <div>
          <h2 className="text-2xl font-black text-slate-800 dark:text-slate-100">Security Settings</h2>
          <p className="text-slate-500 text-sm font-medium">Configure encryption and access restrictions.</p>
        </div>
        <button onClick={reset} className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 transition-colors font-bold text-sm">
          Change File
        </button>
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
        <div className="p-6 bg-slate-50 dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 flex items-center gap-4">
          <div className="w-12 h-12 bg-rose-50 dark:bg-rose-900/20 text-rose-600 rounded-2xl flex items-center justify-center shadow-inner">
            <Lock size={24} />
          </div>
          <div>
            <div className="font-black text-slate-800 dark:text-white truncate max-w-sm">{file.name}</div>
            <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{file.size}</div>
          </div>
        </div>

        {status !== MergeStatus.SUCCESS && (
          <div className="p-8 grid grid-cols-1 lg:grid-cols-2 gap-12">
            <div className="space-y-8">
              <div>
                <label className="block text-sm font-black text-slate-700 dark:text-slate-200 mb-4 uppercase tracking-widest text-[10px]">Passwords</label>
                <div className="space-y-6">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-2">User Password (to open file)</label>
                    <div className="relative">
                      <input
                        type={showUserPass ? "text" : "password"}
                        value={userPassword}
                        onChange={(e) => setUserPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full p-4 pr-12 rounded-xl border-2 border-slate-100 dark:border-slate-700 dark:bg-slate-900 focus:border-rose-500 outline-none font-black text-lg transition-all"
                      />
                      <button
                        onClick={() => setShowUserPass(!showUserPass)}
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        {showUserPass ? <EyeOff size={20} /> : <Eye size={20} />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-2">Owner Password (optional, for permissions)</label>
                    <div className="relative">
                      <input
                        type={showOwnerPass ? "text" : "password"}
                        value={ownerPassword}
                        onChange={(e) => setOwnerPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full p-4 pr-12 rounded-xl border-2 border-slate-100 dark:border-slate-700 dark:bg-slate-900 focus:border-rose-500 outline-none font-black text-lg transition-all"
                      />
                      <button
                        onClick={() => setShowOwnerPass(!showOwnerPass)}
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        {showOwnerPass ? <EyeOff size={20} /> : <Eye size={20} />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-8">
              <div>
                <label className="block text-sm font-black text-slate-700 dark:text-slate-200 mb-4 uppercase tracking-widest text-[10px]">Permission Controls</label>
                <div className="bg-slate-50 dark:bg-slate-900/50 rounded-2xl p-6 space-y-2 border border-slate-100 dark:border-slate-800">
                  {[
                    { state: allowPrinting, setter: setAllowPrinting, label: 'High Quality Printing' },
                    { state: allowCopying, setter: setAllowCopying, label: 'Content Copying/Extract' },
                    { state: allowModifying, setter: setAllowModifying, label: 'Modifying Content' }
                  ].map((perm, i) => (
                    <button
                      key={i}
                      onClick={() => perm.setter(!perm.state)}
                      className="w-full flex items-center justify-between p-4 rounded-xl hover:bg-white dark:hover:bg-slate-800 transition-all font-bold text-sm text-slate-700 dark:text-slate-300 group"
                    >
                      {perm.label}
                      <div className={`w-12 h-6 rounded-full p-1 transition-colors relative ${perm.state ? 'bg-indigo-600' : 'bg-slate-200 dark:bg-slate-700'}`}>
                        <div className={`w-4 h-4 bg-white rounded-full shadow-sm transition-transform ${perm.state ? 'translate-x-6' : 'translate-x-0'}`}></div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-4 bg-rose-50 dark:bg-rose-900/10 border border-rose-100 dark:border-rose-900/30 rounded-2xl flex gap-3 text-rose-700 dark:text-rose-400">
                <ShieldAlert size={18} className="shrink-0 mt-0.5" />
                <p className="text-[10px] font-black uppercase tracking-widest leading-relaxed">Security Notice: Encryption standards used are AES-256 for maximum protection.</p>
              </div>
            </div>
          </div>
        )}

        <div className="p-8 pt-0">
          {status === MergeStatus.SUCCESS ? (
            <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2">
              <div className="p-6 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 rounded-2xl flex items-center gap-4">
                <div className="p-3 bg-white dark:bg-slate-800 rounded-2xl shadow-sm"><Check className="text-emerald-500" size={24} /></div>
                <div>
                  <h3 className="font-black text-emerald-900 dark:text-emerald-400">PDF Protected Successfully</h3>
                  <p className="text-xs font-bold text-emerald-600 uppercase tracking-widest">The document is now encrypted and safe for sharing.</p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-4">
                <a
                  href={downloadUrl!}
                  download={`protected_${file.name}`}
                  className="flex-1 flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-8 py-5 rounded-2xl font-black shadow-xl shadow-emerald-600/20 transition-all hover:scale-[1.02] active:scale-95 text-lg"
                >
                  <Download size={22} />
                  Download Protected PDF
                </a>
                <button onClick={reset} className="px-8 py-5 rounded-2xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold transition-all hover:bg-slate-200">
                  <RefreshCw size={22} className="mr-2 inline" />
                  Start Over
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={handleEncrypt}
              disabled={status === MergeStatus.PROCESSING || !userPassword}
              className="w-full flex items-center justify-center gap-3 bg-rose-600 hover:bg-rose-700 disabled:bg-rose-200 dark:disabled:bg-slate-700 disabled:cursor-not-allowed text-white px-8 py-5 rounded-2xl font-black text-xl shadow-2xl shadow-rose-600/20 transition-all hover:scale-[1.01] active:scale-95 group"
            >
              {status === MergeStatus.PROCESSING ? (
                <>
                  <Loader2 size={24} className="animate-spin" />
                  Encrypting Document...
                </>
              ) : (
                <>
                  Encrypt & Protect
                  <Lock size={22} className="group-hover:translate-x-1 transition-transform" />
                </>
              )}
            </button>
          )}

          {error && (
            <div className="mt-6 p-4 bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 rounded-2xl flex items-center gap-3 border border-rose-100 font-bold text-sm">
              <AlertCircle size={20} />
              {error}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};