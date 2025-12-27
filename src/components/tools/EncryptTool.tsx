import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FileUploader } from '../FileUploader';
import { UploadedFile, MergeStatus } from '../../types';
import { encryptPdf, unprotectPdf } from '../../services/pdfService';
import { Download, Loader2, AlertCircle, RefreshCw, Lock, Unlock, Eye, EyeOff, ShieldAlert, Check, ShieldCheck, Key, FileArchive, Sparkles, CheckCircle2 } from 'lucide-react';
import { ShareButtons } from '../ShareButtons';
import { ToolInitialHeader } from '../ToolInitialHeader';
import JSZip from 'jszip';

type SecurityMode = 'protect' | 'unlock';

export const EncryptTool = () => {
  const { t } = useTranslation();
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [status, setStatus] = useState<MergeStatus>(MergeStatus.IDLE);
  const [downloadUrls, setDownloadUrls] = useState<{ name: string; url: string }[]>([]);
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

  // Password type for unlocking
  const [passwordType, setPasswordType] = useState<'owner' | 'user'>('owner');

  // Track individual file processing status
  const [fileStatuses, setFileStatuses] = useState<{ [key: string]: 'pending' | 'processing' | 'success' | 'error' }>({});
  const [fileErrors, setFileErrors] = useState<{ [key: string]: string }>({});

  const handleFileSelected = (selectedFiles: UploadedFile[]) => {
    if (selectedFiles.length > 0) {
      setFiles(selectedFiles);
      setStatus(MergeStatus.IDLE);
      setDownloadUrls([]);
      setError(null);
      // Initialize file statuses
      const statuses: { [key: string]: 'pending' } = {};
      selectedFiles.forEach(f => statuses[f.name] = 'pending');
      setFileStatuses(statuses);
      setFileErrors({});
    }
  };

  const handleEncrypt = async () => {
    if (files.length === 0) return;
    if (!userPassword) {
      setError("Please set at least a user password.");
      return;
    }

    setStatus(MergeStatus.PROCESSING);
    setError(null);
    const urls: { name: string; url: string }[] = [];
    const newFileStatuses = { ...fileStatuses };
    const newFileErrors = { ...fileErrors };

    for (const file of files) {
      try {
        newFileStatuses[file.name] = 'processing';
        setFileStatuses({ ...newFileStatuses });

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
        urls.push({ name: file.name, url });

        newFileStatuses[file.name] = 'success';
        setFileStatuses({ ...newFileStatuses });
      } catch (err: any) {
        console.error(`Error encrypting ${file.name}: `, err);
        newFileStatuses[file.name] = 'error';
        newFileErrors[file.name] = err.message || "Failed to encrypt PDF.";
        setFileStatuses({ ...newFileStatuses });
        setFileErrors({ ...newFileErrors });
      }
    }

    setDownloadUrls(urls);

    if (urls.length === files.length) {
      setStatus(MergeStatus.SUCCESS);
    } else if (urls.length > 0) {
      setStatus(MergeStatus.SUCCESS);
      setError(`${urls.length} of ${files.length} files encrypted successfully.`);
    } else {
      setStatus(MergeStatus.ERROR);
      setError("Failed to encrypt all files.");
    }
  };

  const handleUnlock = async () => {
    if (files.length === 0) return;

    setStatus(MergeStatus.PROCESSING);
    setError(null);
    const urls: { name: string; url: string }[] = [];
    const newFileStatuses = { ...fileStatuses };
    const newFileErrors = { ...fileErrors };

    for (const file of files) {
      try {
        newFileStatuses[file.name] = 'processing';
        setFileStatuses({ ...newFileStatuses });

        const pdfBytes = await unprotectPdf(file.file, unlockPassword, passwordType);

        const blob = new Blob([pdfBytes as any], { type: 'application/pdf' });
        const url = URL.createObjectURL(blob);
        urls.push({ name: file.name, url });

        newFileStatuses[file.name] = 'success';
        setFileStatuses({ ...newFileStatuses });
      } catch (err: any) {
        console.error(`Error unlocking ${file.name}: `, err);
        newFileStatuses[file.name] = 'error';

        if (err.name === 'PasswordException' || err.message?.includes('password')) {
          newFileErrors[file.name] = "Invalid password.";
        } else {
          newFileErrors[file.name] = err.message || "Failed to unlock PDF.";
        }

        setFileStatuses({ ...newFileStatuses });
        setFileErrors({ ...newFileErrors });
      }
    }

    setDownloadUrls(urls);

    if (urls.length === files.length) {
      setStatus(MergeStatus.SUCCESS);
    } else if (urls.length > 0) {
      setStatus(MergeStatus.SUCCESS);
      setError(`${urls.length} of ${files.length} files unlocked successfully.`);
    } else {
      setStatus(MergeStatus.ERROR);
      setError("Failed to unlock all files. Please check the password.");
    }
  };

  const reset = () => {
    setFiles([]);
    setStatus(MergeStatus.IDLE);
    setDownloadUrls([]);
    setError(null);
    setUserPassword('');
    setOwnerPassword('');
    setUnlockPassword('');
    setFileStatuses({});
    setFileErrors({});
  };

  // Helper function to create proper download filename
  const getDownloadFilename = (originalName: string) => {
    // Remove .pdf extension if it exists
    const nameWithoutExt = originalName.replace(/\.pdf$/i, '');
    const prefix = mode === 'protect' ? 'protected' : 'unlocked';
    return `${prefix}_${nameWithoutExt}.pdf`;
  };

  const downloadAsZip = async () => {
    if (downloadUrls.length === 0) return;

    try {
      const zip = new JSZip();

      // Add each file to the ZIP
      for (const item of downloadUrls) {
        // Fetch the blob from the URL
        const response = await fetch(item.url);
        const blob = await response.blob();

        // Add to ZIP with the original filename (with prefix)
        const filename = getDownloadFilename(item.name);
        zip.file(filename, blob);
      }

      // Generate the ZIP file
      const zipBlob = await zip.generateAsync({ type: 'blob' });

      // Create download link
      const url = URL.createObjectURL(zipBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${mode === 'protect' ? 'protected' : 'unlocked'}_pdfs_${Date.now()}.zip`;
      link.click();

      // Cleanup
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error creating ZIP:', error);
      setError('Failed to create ZIP file. Please try downloading files individually.');
    }
  };

  if (files.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-start p-6 sm:p-12 pt-20 overflow-y-auto bg-slate-50/30 dark:bg-transparent transition-colors">
        <div className="w-full max-w-4xl space-y-12">
          <ToolInitialHeader
            title={t('PDF Security')}
            subtitle={t('encrypt_tool.subtitle')}
            icon={Lock}
          />
          <div className="flex justify-center -mt-6">
            <ShareButtons title={t('encrypt_tool.share_title')} />
          </div>

          <div className="flex justify-center">
            <div className="bg-slate-100 dark:bg-slate-800 p-1.5 rounded-2xl inline-flex gap-1 border border-slate-200 dark:border-slate-700 shadow-sm">
              <button
                onClick={() => setMode('protect')}
                className={`px-8 py-3 rounded-xl font-black text-sm transition-all flex items-center gap-2 ${mode === 'protect' ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-md scale-[1.02]' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'} `}
              >
                <Lock size={18} />
                {t('encrypt_tool.protect_pdf')}
              </button>
              <button
                onClick={() => setMode('unlock')}
                className={`px-8 py-3 rounded-xl font-black text-sm transition-all flex items-center gap-2 ${mode === 'unlock' ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-md scale-[1.02]' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'} `}
              >
                <Unlock size={18} />
                {t('encrypt_tool.unlock_pdf')}
              </button>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] shadow-2xl shadow-indigo-100 dark:shadow-none border border-slate-100 dark:border-slate-700 p-8 sm:p-12 transition-all">
            <FileUploader
              onFilesSelected={handleFileSelected}
              title={mode === 'protect' ? t('encrypt_tool.upload_protect') : t('encrypt_tool.upload_unlock')}
              subtitle={mode === 'protect' ? t('encrypt_tool.select_protect') : t('encrypt_tool.select_unlock')}
              allowMultiple={true}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 rounded-2xl flex items-center justify-center mb-4"><Key size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t('encrypt_tool.industrial_grade')}</h4>
              <p className="text-xs text-slate-400 dark:text-slate-500">{t('encrypt_tool.industrial_grade_desc')}</p>
            </div>
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-sky-50 dark:bg-sky-900/40 text-sky-600 dark:text-sky-400 rounded-2xl flex items-center justify-center mb-4"><ShieldCheck size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t('encrypt_tool.privacy_first')}</h4>
              <p className="text-xs text-slate-400 dark:text-slate-500">{t('encrypt_tool.privacy_first_desc')}</p>
            </div>
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-emerald-50 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 rounded-2xl flex items-center justify-center mb-4"><Unlock size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t('encrypt_tool.easy_unlock')}</h4>
              <p className="text-xs text-slate-400 dark:text-slate-500">{t('encrypt_tool.easy_unlock_desc')}</p>
            </div>
          </div>

          {/* TECHNOLOGY BEHIND THE MAGIC SECTION */}
          <div className="max-w-4xl mx-auto mt-12 mb-8 animate-in fade-in slide-in-from-bottom-5 duration-700">
            <div className="bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50 dark:from-slate-800/50 dark:via-slate-800/50 dark:to-slate-800/50 rounded-[3rem] p-8 sm:p-12 border border-indigo-100 dark:border-slate-700 shadow-xl">
              <div className="flex items-center gap-4 mb-8">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/30">
                  <Lock className="w-7 h-7 text-white" />
                </div>
                <div>
                  <h3 className="text-2xl font-black text-slate-800 dark:text-slate-100">{t('encrypt_info.title')}</h3>
                  <p className="text-sm text-indigo-600 dark:text-indigo-400 font-bold">{t('encrypt_info.subtitle')}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 text-left">
                {/* What is it? */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <RefreshCw className="w-5 h-5 text-indigo-500" />
                    <h4 className="font-black text-slate-800 dark:text-white uppercase tracking-wider text-sm">{t('encrypt_info.what_title')}</h4>
                  </div>
                  <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">
                    {t('encrypt_info.what_desc')}
                  </p>
                  <ul className="space-y-2">
                    {[1, 2, 3, 4].map((i) => (
                      <li key={i} className="flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400 font-medium">
                        <CheckCircle2 size={14} className="text-emerald-500 mt-0.5 flex-shrink-0" />
                        {t(`encrypt_info.what_item${i}`)}
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Why use it? */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-purple-500" />
                    <h4 className="font-black text-slate-800 dark:text-white uppercase tracking-wider text-sm">{t('encrypt_info.why_title')}</h4>
                  </div>
                  <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">
                    {t('encrypt_info.why_desc')}
                  </p>
                  <ul className="space-y-2">
                    {[1, 2, 3, 4].map((i) => (
                      <li key={i} className="flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400 font-medium">
                        <CheckCircle2 size={14} className="text-emerald-500 mt-0.5 flex-shrink-0" />
                        {t(`encrypt_info.why_item${i}`)}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Technical breakdown */}
              <div className="mt-12 pt-12 border-t border-indigo-100 dark:border-slate-700/50">
                <div className="text-center space-y-2 mb-8">
                  <h4 className="text-xl font-black text-slate-800 dark:text-slate-100">{t('encrypt_info.tech_title')}</h4>
                  <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">{t('encrypt_info.tech_subtitle')}</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="bg-white/50 dark:bg-slate-900/50 p-4 rounded-2xl border border-indigo-50 dark:border-slate-700/50 hover:border-indigo-200 dark:hover:border-indigo-800 transition-colors shadow-sm group">
                      <div className="font-bold text-slate-800 dark:text-slate-200 text-sm mb-1 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                        {t(`encrypt_info.tech_item${i}`)}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed font-medium">
                        {t(`encrypt_info.tech_item${i}_desc`)}
                      </p>
                    </div>
                  ))}
                </div>
                <p className="mt-8 text-[11px] text-slate-400 dark:text-slate-500 text-center italic">
                  {t('encrypt_info.tech_desc')}
                </p>
              </div>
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
            <div className={`p - 3 rounded - 2xl ${mode === 'protect' ? 'bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600' : 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600'} `}>
              {mode === 'protect' ? <Lock size={28} /> : <Unlock size={28} />}
            </div>
            <div>
              <h1 className="text-2xl font-black text-slate-800 dark:text-slate-100">{mode === 'protect' ? t('encrypt_tool.protect_doc') : t('encrypt_tool.unlock_doc')}</h1>
              <p className="text-slate-500 text-sm font-medium">{mode === 'protect' ? 'Set passwords and permissions' : 'Enter password to remove protection'}</p>
            </div>
          </div>
          <button onClick={reset} className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 transition-colors font-bold text-sm">
            {t('Change File')}
          </button>
        </div>

        <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
          <div className="p-6 bg-slate-50 dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-4 mb-4">
              <div className={`w - 12 h - 12 rounded - 2xl flex items - center justify - center shadow - inner ${mode === 'protect' ? 'bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600' : 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600'} `}>
                <ShieldAlert size={24} />
              </div>
              <div>
                <div className="font-black text-slate-800 dark:text-white">{files.length} {files.length === 1 ? 'File' : 'Files'} Selected</div>
                <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Batch Mode</div>
              </div>
            </div>

            {/* File List */}
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {files.map((file, index) => {
                const fileStatus = fileStatuses[file.name] || 'pending';
                const fileError = fileErrors[file.name];

                return (
                  <div key={index} className="flex items-center justify-between p-3 bg-white dark:bg-slate-800 rounded-xl border border-slate-100 dark:border-slate-700">
                    <div className="flex-1 min-w-0">
                      <div className="font-bold text-slate-700 dark:text-slate-200 truncate text-sm">{file.name}</div>
                      <div className="text-[10px] text-slate-400">{file.size}</div>
                      {fileError && (
                        <div className="text-[10px] text-rose-500 mt-1">{fileError}</div>
                      )}
                    </div>
                    <div className="ml-4">
                      {fileStatus === 'pending' && (
                        <div className="w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-700"></div>
                      )}
                      {fileStatus === 'processing' && (
                        <Loader2 size={20} className="animate-spin text-indigo-600" />
                      )}
                      {fileStatus === 'success' && (
                        <Check size={20} className="text-emerald-600" />
                      )}
                      {fileStatus === 'error' && (
                        <AlertCircle size={20} className="text-rose-600" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {status !== MergeStatus.SUCCESS && (
            <div className="p-8">
              {mode === 'protect' ? (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
                  <div className="space-y-8">
                    <div>
                      <label className="block text-sm font-black text-slate-700 dark:text-slate-200 mb-4 uppercase tracking-widest text-[10px]">{t('encrypt_tool.passwords')}</label>
                      <div className="space-y-6">
                        <div>
                          <label className="block text-xs font-bold text-slate-500 mb-2">{t('encrypt_tool.user_pass')}</label>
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
                          <p className="mt-2 text-xs text-slate-400 flex items-start gap-1">
                            <Key size={12} className="mt-0.5 shrink-0" />
                            <span>Required to open the PDF. When unlocking, this password will <strong>force rasterization</strong> to ensure all restrictions are removed.</span>
                          </p>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-500 mb-2">{t('encrypt_tool.owner_pass')}</label>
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
                          <p className="mt-2 text-xs text-slate-400 flex items-start gap-1">
                            <ShieldCheck size={12} className="mt-0.5 shrink-0" />
                            <span>Full administrative access. When unlocking, this password <strong>preserves original PDF quality</strong> (no rasterization).</span>
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-8">
                    <div>
                      <label className="block text-sm font-black text-slate-700 dark:text-slate-200 mb-4 uppercase tracking-widest text-[10px]">{t('encrypt_tool.permissions')}</label>
                      <div className="bg-slate-50 dark:bg-slate-900/50 rounded-2xl p-6 space-y-2 border border-slate-100 dark:border-slate-800">
                        {[
                          { state: allowPrinting, setter: setAllowPrinting, label: t('encrypt_tool.perm_print') },
                          { state: allowCopying, setter: setAllowCopying, label: t('encrypt_tool.perm_copy') },
                          { state: allowModifying, setter: setAllowModifying, label: t('encrypt_tool.perm_modify') }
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
                    <h3 className="text-xl font-black text-slate-800 dark:text-slate-100">{t('encrypt_tool.unlock_pdf')}</h3>
                    <p className="text-sm text-slate-500 font-medium">Remove password protection and restrictions from your PDF.</p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-2">{t('encrypt_tool.unlock_pass')}</label>
                    <div className="relative">
                      <input
                        type={showUnlockPass ? "text" : "password"}
                        value={unlockPassword}
                        onChange={(e) => setUnlockPassword(e.target.value)}
                        placeholder="Enter owner or user password..."
                        className="w-full p-4 pr-12 rounded-2xl border-2 border-slate-100 dark:border-slate-700 dark:bg-slate-900 focus:border-emerald-500 outline-none font-black text-xl transition-all"
                      />
                      <button
                        onClick={() => setShowUnlockPass(!showUnlockPass)}
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        {showUnlockPass ? <EyeOff size={24} /> : <Eye size={24} />}
                      </button>
                    </div>
                    <p className="mt-2 text-xs text-slate-400 flex items-center gap-1">
                      <Key size={12} />
                      <span><strong>Tip:</strong> Owner password preserves original PDF quality. User password may require rasterization (quality loss).</span>
                    </p>
                  </div>

                  {/* Password Type Selector */}
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-3">Password Type</label>
                    <div className="bg-slate-100 dark:bg-slate-800 p-1.5 rounded-2xl inline-flex gap-1 border border-slate-200 dark:border-slate-700 shadow-sm w-full">
                      <button
                        onClick={() => setPasswordType('owner')}
                        className={`flex-1 px-6 py-3 rounded-xl font-black text-sm transition-all flex items-center justify-center gap-2 ${passwordType === 'owner' ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-md scale-[1.02]' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
                      >
                        <ShieldCheck size={18} />
                        Owner Password
                      </button>
                      <button
                        onClick={() => setPasswordType('user')}
                        className={`flex-1 px-6 py-3 rounded-xl font-black text-sm transition-all flex items-center justify-center gap-2 ${passwordType === 'user' ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-md scale-[1.02]' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
                      >
                        <Key size={18} />
                        User Password
                      </button>
                    </div>
                    <p className="mt-2 text-xs text-slate-400">
                      {passwordType === 'owner'
                        ? '✨ Preserves original PDF quality (recommended)'
                        : '🔒 Forces rasterization to ensure all restrictions are removed'}
                    </p>
                  </div>

                  <div className="p-4 bg-amber-50 dark:bg-amber-900/10 border border-amber-100 dark:border-amber-900/30 rounded-2xl flex gap-3 text-amber-700 dark:text-amber-400">
                    <Key size={18} className="shrink-0 mt-0.5" />
                    <p className="text-[10px] font-black uppercase tracking-widest leading-relaxed">{t('encrypt_tool.unlock_tip')}</p>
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
                    <h3 className="font-black text-emerald-900 dark:text-emerald-400">
                      {downloadUrls.length} {downloadUrls.length === 1 ? 'File' : 'Files'} {mode === 'protect' ? 'Protected' : 'Unlocked'}
                    </h3>
                    <p className="text-xs font-bold text-emerald-600 uppercase tracking-widest">
                      {mode === 'protect' ? t('encrypt_tool.success_protect_desc') : t('encrypt_tool.success_unlock_desc')}
                    </p>
                  </div>
                </div>

                {/* Individual file downloads */}
                <div className="space-y-2 max-h-80 overflow-y-auto">
                  {downloadUrls.map((item, index) => (
                    <a
                      key={index}
                      href={item.url}
                      download={getDownloadFilename(item.name)}
                      className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-900 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-emerald-300 transition-all group"
                    >
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <Check size={18} className="text-emerald-600 shrink-0" />
                        <span className="font-bold text-slate-700 dark:text-slate-200 truncate text-sm">{item.name}</span>
                      </div>
                      <Download size={18} className="text-emerald-600 group-hover:translate-y-0.5 transition-transform shrink-0 ml-2" />
                    </a>
                  ))}
                </div>

                <div className="flex flex-col sm:flex-row gap-4 pt-2">
                  {downloadUrls.length > 1 && (
                    <>
                      <button
                        onClick={downloadAsZip}
                        className="flex-1 flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-5 rounded-2xl font-black shadow-xl shadow-indigo-600/20 transition-all hover:scale-[1.02] active:scale-95 text-lg"
                      >
                        <FileArchive size={22} />
                        Download as ZIP
                      </button>
                      <button
                        onClick={() => {
                          downloadUrls.forEach((item, index) => {
                            setTimeout(() => {
                              const link = document.createElement('a');
                              link.href = item.url;
                              link.download = getDownloadFilename(item.name);
                              link.click();
                            }, index * 100);
                          });
                        }}
                        className="flex-1 flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-8 py-5 rounded-2xl font-black shadow-xl shadow-emerald-600/20 transition-all hover:scale-[1.02] active:scale-95 text-lg"
                      >
                        <Download size={22} />
                        Download All ({downloadUrls.length})
                      </button>
                    </>
                  )}
                  <button onClick={reset} className="px-8 py-5 rounded-2xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold transition-all hover:bg-slate-200">
                    <RefreshCw size={22} className="mr-2 inline" />
                    {t('Start Over')}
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
                    {mode === 'protect' ? t('encrypt_tool.btn_encrypting') : t('encrypt_tool.btn_unlocking')}
                  </>
                ) : (
                  <>
                    {mode === 'protect' ? t('encrypt_tool.btn_encrypt_protect') : t('encrypt_tool.btn_unlock_save')}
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