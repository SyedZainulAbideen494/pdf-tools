import React, { useState } from 'react';
import { FileUploader } from '../FileUploader';
import { UploadedFile, MergeStatus } from '../../types';
import { encryptPdf, unprotectPdf } from '../../services/pdfService';
import { Download, Loader2, AlertCircle, RefreshCw, Lock, Unlock, Eye, EyeOff, ShieldAlert, Check, ShieldCheck, Key } from 'lucide-react';
import { ShareButtons } from '../ShareButtons';

type SecurityMode = 'protect' | 'unlock';

export const EncryptTool = () => {
  const [file, setFile] = useState<UploadedFile | null>(null);
  const [status, setStatus] = useState<MergeStatus>(MergeStatus.IDLE);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<SecurityMode>('protect');

  // Form State
  const [userPassword, setUserPassword] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [unlockPassword, setUnlockPassword] = useState('');
  const [showUserPass, setShowUserPass] = useState(false);
  const [showOwnerPass, setShowOwnerPass] = useState(false);
  const [showUnlockPass, setShowUnlockPass] = useState(false);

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

  const handleUnlock = async () => {
    if (!file) return;

    setStatus(MergeStatus.PROCESSING);
    setError(null);

    try {
      const pdfBytes = await unprotectPdf(file.file, unlockPassword);

      const blob = new Blob([pdfBytes as any], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      setDownloadUrl(url);
      setStatus(MergeStatus.SUCCESS);
    } catch (err: any) {
      console.error(err);
      if (err.name === 'PasswordException' || err.message?.includes('password')) {
        setError("Invalid password. Please check and try again.");
      } else {
        setError(err.message || "Failed to unlock PDF. Some files might have strong encryption that prevents browser-side unlocking.");
      }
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
    setUnlockPassword('');
  };

  if (!file) {
    return (
      <div className="flex-1 flex flex-col items-center justify-start p-6 sm:p-12 pt-20 overflow-y-auto bg-slate-50/30 dark:bg-transparent transition-colors">
        <div className="w-full max-w-4xl space-y-12">
          <div className="text-center space-y-3">
            <h1 className="text-4xl font-black text-slate-800 dark:text-slate-100 tracking-tight">PDF Security</h1>
            <p className="text-slate-500 dark:text-slate-400 text-lg font-medium max-w-2xl mx-auto">
              Secure your documents with encryption or remove protection from existing files.
            </p>
            <div className="flex justify-center mt-6">
              <ShareButtons title="Securely Encrypt PDFs Offline" />
            </div>
          </div>

          <div className="flex justify-center">
            <div className="bg-slate-100 dark:bg-slate-800 p-1.5 rounded-2xl inline-flex gap-1 border border-slate-200 dark:border-slate-700 shadow-sm">
              <button
                onClick={() => setMode('protect')}
                className={`px-8 py-3 rounded-xl font-black text-sm transition-all flex items-center gap-2 ${mode === 'protect' ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-md scale-[1.02]' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
              >
                <Lock size={18} />
                Protect PDF
              </button>
              <button
                onClick={() => setMode('unlock')}
                className={`px-8 py-3 rounded-xl font-black text-sm transition-all flex items-center gap-2 ${mode === 'unlock' ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-md scale-[1.02]' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
              >
                <Unlock size={18} />
                Unlock PDF
              </button>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] shadow-2xl shadow-indigo-100 dark:shadow-none border border-slate-100 dark:border-slate-700 p-8 sm:p-12 transition-all">
            <FileUploader
              onFilesSelected={handleFileSelected}
              title={mode === 'protect' ? "Upload to Protect" : "Upload to Unlock"}
              subtitle={mode === 'protect' ? "Select the document you want to encrypt" : "Select the document you want to unprotect"}
              allowMultiple={false}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center mb-4"><Key size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">Industrial Grade</h4>
              <p className="text-xs text-slate-400">Secure AES & RC4 encryption standards supported.</p>
            </div>
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-sky-50 text-sky-600 rounded-2xl flex items-center justify-center mb-4"><ShieldCheck size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">Privacy First</h4>
              <p className="text-xs text-slate-400">Everything happens in your browser. No files are uploaded.</p>
            </div>
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mb-4"><Unlock size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">Easy Unlock</h4>
              <p className="text-xs text-slate-400">Remove passwords and restrictions in seconds.</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-8 space-y-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center justify-between bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700">
          <div className="flex items-center gap-4">
            <div className={`p-3 rounded-2xl ${mode === 'protect' ? 'bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600' : 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600'}`}>
              {mode === 'protect' ? <Lock size={28} /> : <Unlock size={28} />}
            </div>
            <div>
              <h1 className="text-2xl font-black text-slate-800 dark:text-slate-100">{mode === 'protect' ? 'Protect Document' : 'Unlock Document'}</h1>
              <p className="text-slate-500 text-sm font-medium">{mode === 'protect' ? 'Set passwords and permissions' : 'Enter password to remove protection'}</p>
            </div>
          </div>
          <button onClick={reset} className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 transition-colors font-bold text-sm">
            Change File
          </button>
        </div>

        <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
          <div className="p-6 bg-slate-50 dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 flex items-center gap-4">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow-inner ${mode === 'protect' ? 'bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600' : 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600'}`}>
              <ShieldAlert size={24} />
            </div>
            <div>
              <div className="font-black text-slate-800 dark:text-white truncate max-w-sm">{file.name}</div>
              <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{file.size}</div>
            </div>
          </div>

          {status !== MergeStatus.SUCCESS && (
            <div className="p-8">
              {mode === 'protect' ? (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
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
                              className="w-full p-4 pr-12 rounded-xl border-2 border-slate-100 dark:border-slate-700 dark:bg-slate-900 focus:border-indigo-500 outline-none font-black text-lg transition-all"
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
                              className="w-full p-4 pr-12 rounded-xl border-2 border-slate-100 dark:border-slate-700 dark:bg-slate-900 focus:border-indigo-500 outline-none font-black text-lg transition-all"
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
                  </div>
                </div>
              ) : (
                <div className="max-w-xl mx-auto space-y-8 py-8">
                  <div className="text-center space-y-2">
                    <h3 className="text-xl font-black text-slate-800 dark:text-slate-100">Unlock PDF</h3>
                    <p className="text-sm text-slate-500 font-medium">If the document requires a password to open, please enter it below.</p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-2">Password</label>
                    <div className="relative">
                      <input
                        type={showUnlockPass ? "text" : "password"}
                        value={unlockPassword}
                        onChange={(e) => setUnlockPassword(e.target.value)}
                        placeholder="Enter password..."
                        className="w-full p-4 pr-12 rounded-2xl border-2 border-slate-100 dark:border-slate-700 dark:bg-slate-900 focus:border-emerald-500 outline-none font-black text-xl transition-all"
                      />
                      <button
                        onClick={() => setShowUnlockPass(!showUnlockPass)}
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        {showUnlockPass ? <EyeOff size={24} /> : <Eye size={24} />}
                      </button>
                    </div>
                  </div>

                  <div className="p-4 bg-amber-50 dark:bg-amber-900/10 border border-amber-100 dark:border-amber-900/30 rounded-2xl flex gap-3 text-amber-700 dark:text-amber-400">
                    <Key size={18} className="shrink-0 mt-0.5" />
                    <p className="text-[10px] font-black uppercase tracking-widest leading-relaxed">Tip: Some PDFs are protected only by owner passwords (restrictions). If the PDF opens in your viewer without a password, you can leave this field blank to remove those restrictions.</p>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="p-8 pt-0">
            {status === MergeStatus.SUCCESS ? (
              <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2">
                <div className="p-6 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 rounded-2xl flex items-center gap-4">
                  <div className="p-3 bg-white dark:bg-slate-800 rounded-2xl shadow-sm"><Check className="text-emerald-500" size={24} /></div>
                  <div>
                    <h3 className="font-black text-emerald-900 dark:text-emerald-400">{mode === 'protect' ? 'PDF Protected Successfully' : 'PDF Unlocked Successfully'}</h3>
                    <p className="text-xs font-bold text-emerald-600 uppercase tracking-widest">{mode === 'protect' ? 'The document is now encrypted and safe for sharing.' : 'All passwords and restrictions have been removed.'}</p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-4">
                  <a
                    href={downloadUrl!}
                    download={`${mode === 'protect' ? 'protected' : 'unlocked'}_${file.name}`}
                    className="flex-1 flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-8 py-5 rounded-2xl font-black shadow-xl shadow-emerald-600/20 transition-all hover:scale-[1.02] active:scale-95 text-lg"
                  >
                    <Download size={22} />
                    Download {mode === 'protect' ? 'Protected' : 'Unlocked'} PDF
                  </a>
                  <button onClick={reset} className="px-8 py-5 rounded-2xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold transition-all hover:bg-slate-200">
                    <RefreshCw size={22} className="mr-2 inline" />
                    Start Over
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={mode === 'protect' ? handleEncrypt : handleUnlock}
                disabled={status === MergeStatus.PROCESSING || (mode === 'protect' && !userPassword)}
                className={`w-full flex items-center justify-center gap-3 text-white px-8 py-5 rounded-2xl font-black text-xl shadow-2xl transition-all hover:scale-[1.01] active:scale-95 group ${mode === 'protect'
                  ? 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-600/20 disabled:bg-indigo-200 dark:disabled:bg-slate-700'
                  : 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20 disabled:bg-emerald-200 dark:disabled:bg-slate-700'
                  }`}
              >
                {status === MergeStatus.PROCESSING ? (
                  <>
                    <Loader2 size={24} className="animate-spin" />
                    {mode === 'protect' ? 'Encrypting Document...' : 'Unlocking Document...'}
                  </>
                ) : (
                  <>
                    {mode === 'protect' ? 'Encrypt & Protect' : 'Unlock & Save'}
                    {mode === 'protect' ? <Lock size={22} className="group-hover:translate-x-1 transition-transform" /> : <Unlock size={22} className="group-hover:translate-x-1 transition-transform" />}
                  </>
                )}
              </button>
            )}

            {error && (
              <div className="mt-6 p-4 bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 rounded-2xl flex items-center gap-3 border border-rose-100 font-bold text-sm animate-in fade-in slide-in-from-top-2">
                <AlertCircle size={20} />
                {error}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};