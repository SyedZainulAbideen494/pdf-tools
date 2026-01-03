import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { FileUploader } from '../FileUploader';
import { ToolType, UploadedFile, MergeStatus } from '../../types';
import { encryptPdf, unprotectPdf, getPdfMetadata, getRawPdfPermissions, PdfMetadata } from '../../services/pdfService';
import { Download, Loader2, AlertCircle, RefreshCw, Lock, Unlock, Eye, EyeOff, ShieldAlert, Check, ShieldCheck, Key, FileArchive, Sparkles, CheckCircle2, ShieldX, HelpCircle, X, Settings, Copy, Info, Layout } from 'lucide-react';
import { ShareButtons } from '../ShareButtons';
import { ToolInitialHeader } from '../ToolInitialHeader';
import JSZip from 'jszip';

type SecurityMode = 'protect' | 'unlock' | 'remove';

export const EncryptTool = ({ initialFile = null, onSelectTool }: { initialFile?: UploadedFile | null, onSelectTool?: (tool: ToolType) => void }) => {
  const { t } = useTranslation();
  const [files, setFiles] = useState<UploadedFile[]>([]);

  // Load initialFile when provided
  useEffect(() => {
    if (initialFile) {
      handleFileSelected([initialFile]);
    }
  }, [initialFile]);
  const [status, setStatus] = useState<MergeStatus>(MergeStatus.IDLE);
  const [downloadUrls, setDownloadUrls] = useState<{ name: string; url: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<SecurityMode>('protect');
  const [showRecoveryInfo, setShowRecoveryInfo] = useState(false);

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
  const [allowAnnotating, setAllowAnnotating] = useState(true);
  const [allowFilling, setAllowFilling] = useState(true);
  const [allowAccessibility, setAllowAccessibility] = useState(true);
  const [allowAssembly, setAllowAssembly] = useState(true);

  // Metadata Settings
  const [sanitizeMetadata, setSanitizeMetadata] = useState(false);
  const [showMetadata, setShowMetadata] = useState(false);
  const [metaTitle, setMetaTitle] = useState('');
  const [metaAuthor, setMetaAuthor] = useState('');
  const [metaSubject, setMetaSubject] = useState('');
  const [metaKeywords, setMetaKeywords] = useState('');
  const [metaCreator, setMetaCreator] = useState('');
  const [metaProducer, setMetaProducer] = useState('');

  // Password Generator Settings
  const [showGenSettings, setShowGenSettings] = useState(false);
  const [genLength, setGenLength] = useState(16);
  const [genUpper, setGenUpper] = useState(true);
  const [genNumbers, setGenNumbers] = useState(true);
  const [genSpecial, setGenSpecial] = useState(false);

  // Password type for unlocking
  const [passwordType, setPasswordType] = useState<'owner' | 'user'>('owner');

  // Encryption Strength for valid options
  const [encryptionStrength, setEncryptionStrength] = useState<'aes-256' | 'rc4-128'>('aes-256');

  // Track individual file processing status
  const [fileStatuses, setFileStatuses] = useState<{ [key: string]: 'pending' | 'processing' | 'success' | 'error' }>({});
  const [fileErrors, setFileErrors] = useState<{ [key: string]: string }>({});

  // Copy success feedback state
  const [userCopySuccess, setUserCopySuccess] = useState(false);
  const [ownerCopySuccess, setOwnerCopySuccess] = useState(false);

  // Current permissions state
  const [currentPermissions, setCurrentPermissions] = useState<PdfMetadata['permissions'] | null>(null);
  const [isFileEncrypted, setIsFileEncrypted] = useState(false);
  const [detectedAlgo, setDetectedAlgo] = useState<string | null>(null);

  const handleFileSelected = async (selectedFiles: UploadedFile[]) => {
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

      // Fetch metadata for the first file to show current permissions
      // In batch mode, we just show the first one as a reference
      try {
        const metadata = await getPdfMetadata(selectedFiles[0].file);
        setCurrentPermissions(metadata.permissions);
        setIsFileEncrypted(!!metadata.isEncrypted);
        setDetectedAlgo(metadata.encryptionAlgorithm || null);

        // If file is encrypted, clear any previous password input
        if (!metadata.isEncrypted) {
          setUnlockPassword('');
        }

        // Apply detected permissions to the checkbox states for "Manage Permissions"
        // This sets the defaults to MATCH the current file state, so the user sees what's actually allowed currently
        if (metadata.permissions) {
          const p = metadata.permissions;
          setAllowPrinting(p.printing !== 'none');
          // p.copying is boolean
          setAllowCopying(p.copying);
          setAllowModifying(p.modifying);
          setAllowAnnotating(p.annotating);
          setAllowFilling(p.formFilling);
          setAllowAccessibility(p.accessibility);
          setAllowAssembly(p.documentAssembly);
        }

      } catch (e) {
        console.warn('Failed to read permissions', e);
        setCurrentPermissions(null);
        setIsFileEncrypted(false);
      }
    }
  };

  const generatePassword = () => {
    const lower = 'abcdefghijklmnopqrstuvwxyz';
    const upper = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const numbers = '0123456789';
    const special = '!@#$%^&*()_+-=[]{}|;:,.<>?';

    let chars = lower;
    if (genUpper) chars += upper;
    if (genNumbers) chars += numbers;
    if (genSpecial) chars += special;

    let password = ''; // Explicitly type as string
    const array = new Uint32Array(genLength);
    crypto.getRandomValues(array);

    for (let i = 0; i < genLength; i++) {
      password += chars[array[i] % chars.length];
    }
    return password;
  };

  const copyToClipboard = async (text: string): Promise<boolean> => {
    if (!text) return false;

    // Try modern API first
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (err) {
        console.warn('Clipboard API failed, trying fallback:', err);
        return fallbackCopyOnly(text);
      }
    } else {
      return fallbackCopyOnly(text);
    }
  };

  const fallbackCopyOnly = (text: string): boolean => {
    try {
      const textArea = document.createElement("textarea");
      textArea.value = text;

      // Ensure it's not visible but part of DOM
      textArea.style.position = "fixed";
      textArea.style.left = "-9999px";
      textArea.style.top = "0";
      document.body.appendChild(textArea);

      textArea.focus();
      textArea.select();

      const successful = document.execCommand('copy');
      document.body.removeChild(textArea);

      if (!successful) console.error('Fallback copy failed.');
      return successful;
    } catch (err) {
      console.error('Fallback copy error:', err);
      return false;
    }
  };

  const handleCopyUser = async () => {
    const success = await copyToClipboard(userPassword);
    if (success) {
      setUserCopySuccess(true);
      setTimeout(() => setUserCopySuccess(false), 2000);
    }
  };

  const handleCopyOwner = async () => {
    const success = await copyToClipboard(ownerPassword);
    if (success) {
      setOwnerCopySuccess(true);
      setTimeout(() => setOwnerCopySuccess(false), 2000);
    }
  };

  const handleEncrypt = async () => {
    if (files.length === 0) return;
    if (!userPassword && !ownerPassword) {
      setError(t('encrypt_tool.error_set_pass'));
      return;
    }

    // PASSWORD LENGTH VALIDATION
    // This app uses a convention to distinguish password types:
    // - User Password: Must be exactly 8 characters
    // - Owner Password: Must be at least 10 characters
    // This allows reliable password type detection in "Manage Permissions"

    if (userPassword && userPassword.length !== 8) {
      setError('User password must be exactly 8 characters. This is required for proper password type detection.');
      return;
    }

    if (ownerPassword && ownerPassword.length < 10) {
      setError('Owner password must be at least 10 characters. This is required for proper password type detection.');
      return;
    }

    if (!ownerPassword && userPassword.length < 10) {
      setError('When only setting a user password, it must be at least 10 characters to serve as both user and owner password.');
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
            modifying: allowModifying,
            annotating: allowAnnotating,
            fillingForms: allowFilling,
            contentAccessibility: allowAccessibility,
            documentAssembly: allowAssembly
          },
          encryptionStrength,
          sanitizeMetadata,
          metadata: !sanitizeMetadata ? {
            title: metaTitle || undefined,
            author: metaAuthor || undefined,
            subject: metaSubject || undefined,
            keywords: metaKeywords ? metaKeywords.split(',').map(k => k.trim()) : undefined,
            creator: metaCreator || undefined,
            producer: metaProducer || undefined
          } : undefined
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
      setError(t('encrypt_tool.error_protect', { error: 'Check file permission' }));
    }
  };

  const handleUnlock = async () => {
    if (files.length === 0) return;

    setStatus(MergeStatus.PROCESSING);
    setError(null);
    const urls: { name: string; url: string }[] = [];
    const newFileStatuses = { ...fileStatuses };
    const newFileErrors = { ...fileErrors };

    // Determine strategy based on mode
    // Unlock Mode: Defaults to 'owner' (clean decrypt), but user can toggle.
    // Remove Mode: Defaults to 'owner' (clean decrypt), which is the intended secure path.
    const effectiveType = mode === 'remove' ? 'owner' : passwordType;

    // Validation: If in 'remove' (Manage Permissions) mode and the file is encrypted, we MUST have a password.
    // This prevents bypassing the owner protection via rasterization without the owner's consent.
    if (mode === 'remove' && isFileEncrypted && !unlockPassword) {
      setError("Owner password is required to modify or remove permissions for this protected file.");
      setStatus(MergeStatus.IDLE);
      return;
    }

    for (const file of files) {
      try {
        newFileStatuses[file.name] = 'processing';
        setFileStatuses({ ...newFileStatuses });

        const pdfBytes = await unprotectPdf(
          file.file,
          unlockPassword,
          effectiveType,
          mode === 'remove' ? {
            printing: allowPrinting,
            copying: allowCopying,
            modifying: allowModifying,
            annotating: allowAnnotating,
            fillingForms: allowFilling,
            contentAccessibility: allowAccessibility,
            documentAssembly: allowAssembly
          } : undefined
        );

        const blob = new Blob([pdfBytes as any], { type: 'application/pdf' });
        const url = URL.createObjectURL(blob);
        urls.push({ name: file.name, url });

        newFileStatuses[file.name] = 'success';
        setFileStatuses({ ...newFileStatuses });
      } catch (err: any) {
        console.error(`Error unlocking ${file.name}: `, err);
        newFileStatuses[file.name] = 'error';

        if (err.name === 'PasswordException' || err.message?.includes('password')) {
          // Check if it's specifically a user password vs owner password issue
          if (err.message?.includes('viewing access')) {
            newFileErrors[file.name] = "User password provided. Owner password required to modify permissions.";
          } else {
            newFileErrors[file.name] = "Invalid or incorrect password.";
          }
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
      setError(mode === 'remove' ? t('encrypt_tool.error_remove', { error: 'Check file permission' }) : t('encrypt_tool.error_unlock', { error: 'Check password' }));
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
    let prefix = 'protected';
    if (mode === 'unlock') prefix = 'unlocked';
    if (mode === 'remove') prefix = 'unsecured';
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
      let title = 'protected';
      if (mode === 'unlock') title = 'unlocked';
      if (mode === 'remove') title = 'unsecured';
      link.download = `${title}_pdfs_${Date.now()}.zip`;
      link.click();

      // Cleanup
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error creating ZIP:', error);
      setError('Failed to create ZIP file. Please try downloading files individually.');
    }
  };

  const getUploadTitle = () => {
    if (mode === 'protect') return t('encrypt_tool.upload_protect');
    if (mode === 'unlock') return t('encrypt_tool.upload_unlock');
    return t('encrypt_tool.upload_remove');
  };

  const getUploadSubtitle = () => {
    if (mode === 'protect') return t('encrypt_tool.select_protect');
    if (mode === 'unlock') return t('encrypt_tool.select_unlock');
    return t('encrypt_tool.select_remove');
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

          {onSelectTool && (
            <div className="flex justify-center mb-6 -mt-8">
              <button
                onClick={() => onSelectTool(ToolType.ENCRYPT_MOBILE)}
                className="flex items-center gap-2 px-4 py-2 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-xl text-xs font-black uppercase tracking-widest border border-indigo-100 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-all shadow-sm"
              >
                <Layout size={16} />
                {t("Switch to mobile version")}
              </button>
            </div>
          )}

          <div className="flex justify-center -mt-6">
            <ShareButtons title={t('encrypt_tool.share_title')} />
          </div>

          <div className="flex justify-center">
            <div className="bg-slate-100 dark:bg-slate-800 p-1.5 rounded-2xl inline-flex gap-1 border border-slate-200 dark:border-slate-700 shadow-sm flex-wrap justify-center">
              <button
                onClick={() => setMode('protect')}
                className={`px-6 py-3 rounded-xl font-black text-sm transition-all flex items-center gap-2 ${mode === 'protect' ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-md scale-[1.02]' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'} `}
              >
                <Lock size={18} />
                {t('encrypt_tool.protect_pdf')}
              </button>
              <button
                onClick={() => setMode('unlock')}
                className={`px-6 py-3 rounded-xl font-black text-sm transition-all flex items-center gap-2 ${mode === 'unlock' ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-md scale-[1.02]' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'} `}
              >
                <Key size={18} />
                {t('encrypt_tool.unlock_pdf')}
              </button>
              <button
                onClick={() => setMode('remove')}
                className={`px-6 py-3 rounded-xl font-black text-sm transition-all flex items-center gap-2 ${mode === 'remove' ? 'bg-white dark:bg-slate-700 text-amber-600 dark:text-amber-400 shadow-md scale-[1.02]' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'} `}
              >
                <ShieldX size={18} />
                {t('encrypt_tool.manage_permissions')}
              </button>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] shadow-2xl shadow-indigo-100 dark:shadow-none border border-slate-100 dark:border-slate-700 p-8 sm:p-12 transition-all">
            <FileUploader
              onFilesSelected={handleFileSelected}
              title={getUploadTitle()}
              subtitle={getUploadSubtitle()}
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
          <div className="mt-12 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <div className="relative p-8 rounded-[2.5rem] bg-gradient-to-br from-indigo-50/50 to-sky-50/50 dark:from-indigo-900/10 dark:to-sky-900/10 border border-indigo-100 dark:border-indigo-800 overflow-hidden shadow-sm">
              <div className="absolute -right-8 -bottom-8 opacity-[0.03] dark:opacity-[0.05] pointer-events-none">
                <Lock size={200} />
              </div>

              <div className="relative z-10 space-y-8">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 bg-white dark:bg-slate-800 rounded-2xl flex items-center justify-center shadow-sm border border-slate-100 dark:border-slate-800">
                    <Lock size={28} className="text-indigo-600 dark:text-indigo-400" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">{t('encrypt_info.title')}</h2>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest leading-none mt-1">{t('encrypt_info.subtitle')}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                  <div className="space-y-5">
                    <div className="flex items-center gap-2">
                      <div className="w-10 h-10 bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 rounded-xl flex items-center justify-center shrink-0 shadow-sm">
                        <RefreshCw size={20} />
                      </div>
                      <h3 className="font-black text-xl text-slate-800 dark:text-white">{t('encrypt_info.what_title')}</h3>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed font-bold">
                      {t('encrypt_info.what_desc')}
                    </p>
                    <ul className="space-y-3">
                      {[1, 2, 3, 4].map((i) => (
                        <li key={i} className="flex items-start gap-3 group">
                          <div className="mt-1.5 w-2 h-2 rounded-full bg-indigo-500 group-hover:scale-125 transition-transform shrink-0 shadow-sm shadow-indigo-500/20" />
                          <span className="text-sm text-slate-600 dark:text-slate-400 font-bold group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                            {t(`encrypt_info.what_item${i}`)}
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
                      <h3 className="font-black text-xl text-slate-800 dark:text-white">{t('encrypt_info.why_title')}</h3>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed font-bold">
                      {t('encrypt_info.why_desc')}
                    </p>
                    <ul className="space-y-3">
                      {[1, 2, 3, 4].map((i) => (
                        <li key={i} className="flex items-start gap-3 group">
                          <div className="mt-1.5 w-2 h-2 rounded-full bg-emerald-500 group-hover:scale-125 transition-transform shrink-0 shadow-sm shadow-emerald-500/20" />
                          <span className="text-sm text-slate-600 dark:text-slate-400 font-bold group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                            {t(`encrypt_info.why_item${i}`)}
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
                      <h3 className="font-black text-xl text-slate-800 dark:text-white">{t('encrypt_info.tech_title')}</h3>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">{t('encrypt_info.tech_subtitle')}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {[1, 2, 3, 4].map((i) => (
                      <div key={i} className="p-4 rounded-2xl bg-white/50 dark:bg-slate-800/50 border border-indigo-50 dark:border-indigo-900/20 hover:border-indigo-200 transition-colors">
                        <h4 className="font-black text-sm text-indigo-600 dark:text-indigo-400 mb-1">{t(`encrypt_info.tech_item${i}`)}</h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{t(`encrypt_info.tech_item${i}_desc`)}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div >
    );
  }

  const getDocTitle = () => {
    if (mode === 'protect') return t('encrypt_tool.protect_doc');
    if (mode === 'unlock') return t('encrypt_tool.unlock_doc');
    return t('encrypt_tool.remove_doc');
  };

  const getDocDesc = () => {
    if (mode === 'protect') return 'Set passwords and permissions';
    if (mode === 'unlock') return 'Enter password to remove protection';
    return t('encrypt_tool.remove_doc_desc');
  };

  const getIconColor = () => {
    if (mode === 'protect') return 'bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600';
    if (mode === 'unlock') return 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600';
    return 'bg-amber-50 dark:bg-amber-900/20 text-amber-600';
  };

  const getMainIcon = () => {
    if (mode === 'protect') return <Lock size={28} />;
    if (mode === 'unlock') return <Key size={28} />;
    return <ShieldX size={28} />;
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-8 space-y-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center justify-between bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700">
          <div className="flex items-center gap-4">
            <div className={`p-3 rounded-2xl ${getIconColor()} `}>
              {getMainIcon()}
            </div>
            <div>
              <h1 className="text-2xl font-black text-slate-800 dark:text-slate-100">{getDocTitle()}</h1>
              <p className="text-slate-500 text-sm font-medium">{getDocDesc()}</p>
            </div>
          </div>
          <button onClick={reset} className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 transition-colors font-bold text-sm">
            {t('Change File')}
          </button>
        </div>

        <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
          <div className="p-6 bg-slate-50 dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-4 mb-4">
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow-inner ${getIconColor()} `}>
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

                      {/* Show encryption/password status badge in unlock and remove modes */}
                      {(mode === 'unlock' || mode === 'remove') && index === 0 && (
                        <div className="mt-1">
                          {isFileEncrypted && unlockPassword.length >= 10 ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 text-[10px] font-bold rounded-md border border-emerald-200 dark:border-emerald-800">
                              <Check size={10} />
                              Owner Password Verified
                            </span>
                          ) : isFileEncrypted && unlockPassword.length === 8 ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 text-[10px] font-bold rounded-md border border-blue-200 dark:border-blue-800">
                              <Check size={10} />
                              User Password Verified
                            </span>
                          ) : isFileEncrypted ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-rose-100 dark:bg-rose-900/30 text-rose-700 dark:text-rose-400 text-[10px] font-bold rounded-md border border-rose-200 dark:border-rose-800">
                              <Key size={10} />
                              Password Required
                            </span>
                          ) : null}
                        </div>
                      )}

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
                          <div className="flex items-center justify-between mb-2">
                            <label className="block text-xs font-bold text-slate-500">{t('encrypt_tool.user_pass')}</label>
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md transition-all ${userPassword.length === 8
                              ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                              }`}>
                              {userPassword.length}/8 chars
                            </span>
                          </div>
                          <div className="relative">
                            <input
                              type={showUserPass ? "text" : "password"}
                              value={userPassword}
                              onChange={(e) => setUserPassword(e.target.value)}
                              placeholder="••••••••"
                              className={`w-full p-4 pr-24 rounded-xl border-2 dark:bg-slate-900 focus:border-indigo-500 outline-none font-black text-lg transition-all ${userPassword.length === 8
                                ? 'border-emerald-500 dark:border-emerald-500'
                                : 'border-slate-100 dark:border-slate-700'
                                }`}
                            />
                            <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-2">
                              <button
                                onClick={() => {
                                  // Generate exactly 8 characters for user password
                                  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';
                                  let password = '';
                                  const array = new Uint32Array(8);
                                  crypto.getRandomValues(array);
                                  for (let i = 0; i < 8; i++) {
                                    password += chars[array[i] % chars.length];
                                  }
                                  setUserPassword(password);
                                  setShowUserPass(true);
                                }}
                                className="text-slate-400 hover:text-indigo-500 transition-colors"
                                title={t('encrypt_tool.generate_password')}
                              >
                                <Sparkles size={18} />
                              </button>
                              <div className="w-px h-4 bg-slate-300 dark:bg-slate-600"></div>
                              <button
                                onClick={handleCopyUser}
                                className={`transition-colors ${userCopySuccess ? 'text-emerald-500' : 'text-slate-400 hover:text-indigo-500'}`}
                                title={t('encrypt_tool.copy_password')}
                              >
                                {userCopySuccess ? <Check size={18} /> : <Copy size={18} />}
                              </button>
                              <div className="w-px h-4 bg-slate-300 dark:bg-slate-600"></div>
                              <button
                                onClick={() => setShowUserPass(!showUserPass)}
                                className="text-slate-400 hover:text-slate-600"
                              >
                                {showUserPass ? <EyeOff size={20} /> : <Eye size={20} />}
                              </button>
                            </div>
                          </div>
                          <p className="mt-2 text-xs text-slate-400 flex items-start gap-1">
                            <Key size={12} className="mt-0.5 shrink-0" />
                            <span><strong>Must be exactly 8 characters.</strong> Optional. Required to <strong>open</strong> the PDF. Leave empty to allow the PDF to be readable by everyone while still enforcing permissions below.</span>
                          </p>
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <label className="block text-xs font-bold text-slate-500">{t('encrypt_tool.owner_pass')}</label>
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md transition-all ${ownerPassword.length >= 10
                              ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                              }`}>
                              {ownerPassword.length}/10+ chars
                            </span>
                          </div>
                          <div className="relative">
                            <input
                              type={showOwnerPass ? "text" : "password"}
                              value={ownerPassword}
                              onChange={(e) => setOwnerPassword(e.target.value)}
                              placeholder="••••••••"
                              className={`w-full p-4 pr-24 rounded-xl border-2 dark:bg-slate-900 focus:border-indigo-500 outline-none font-black text-lg transition-all ${ownerPassword.length >= 10
                                ? 'border-emerald-500 dark:border-emerald-500'
                                : 'border-slate-100 dark:border-slate-700'
                                }`}
                            />
                            <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-2">
                              <button
                                onClick={() => {
                                  // Generate 12 characters for owner password (meets 10+ requirement)
                                  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';
                                  let password = '';
                                  const array = new Uint32Array(12);
                                  crypto.getRandomValues(array);
                                  for (let i = 0; i < 12; i++) {
                                    password += chars[array[i] % chars.length];
                                  }
                                  setOwnerPassword(password);
                                  setShowOwnerPass(true);
                                }}
                                className="text-slate-400 hover:text-indigo-500 transition-colors"
                                title={t('encrypt_tool.generate_password')}
                              >
                                <Sparkles size={18} />
                              </button>
                              <div className="w-px h-4 bg-slate-300 dark:bg-slate-600"></div>
                              <button
                                onClick={handleCopyOwner}
                                className={`transition-colors ${ownerCopySuccess ? 'text-emerald-500' : 'text-slate-400 hover:text-indigo-500'}`}
                                title={t('encrypt_tool.copy_password')}
                              >
                                {ownerCopySuccess ? <Check size={18} /> : <Copy size={18} />}
                              </button>
                              <div className="w-px h-4 bg-slate-300 dark:bg-slate-600"></div>
                              <button
                                onClick={() => setShowOwnerPass(!showOwnerPass)}
                                className="text-slate-400 hover:text-slate-600"
                              >
                                {showOwnerPass ? <EyeOff size={20} /> : <Eye size={20} />}
                              </button>
                            </div>
                          </div>
                          <p className="mt-2 text-xs text-slate-400 flex items-start gap-1">
                            <ShieldCheck size={12} className="mt-0.5 shrink-0" />
                            <span><strong>Must be at least 10 characters.</strong> Required to <strong>change permissions</strong> or remove protection later. If set without a User Password, the PDF will be readable but restricted.</span>
                          </p>
                        </div>

                        {/* Password Generator Settings Toggle */}
                        <div>
                          <button
                            onClick={() => setShowGenSettings(!showGenSettings)}
                            className="flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-indigo-600 transition-colors"
                          >
                            <Settings size={14} />
                            {t('encrypt_tool.pass_gen_settings')}
                          </button>

                          {showGenSettings && (
                            <div className="mt-3 p-4 bg-slate-50 dark:bg-slate-900/50 rounded-xl border border-slate-100 dark:border-slate-800 space-y-4 animate-in fade-in slide-in-from-top-2">
                              <div className="flex items-center justify-between">
                                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">{t('encrypt_tool.pass_gen_length')}: {genLength}</label>
                                <input
                                  type="range" min="8" max="32" value={genLength}
                                  onChange={(e) => setGenLength(parseInt(e.target.value))}
                                  className="w-1/2 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                                />
                              </div>
                              <div className="grid grid-cols-2 gap-2">
                                <button
                                  onClick={() => setGenUpper(!genUpper)}
                                  className={`px-3 py-2 rounded-lg text-xs font-bold border transition-all ${genUpper ? 'bg-indigo-50 dark:bg-indigo-900/20 border-indigo-200 text-indigo-700 dark:text-indigo-400' : 'bg-white dark:bg-slate-800 border-slate-200 text-slate-500'}`}
                                >
                                  {t('encrypt_tool.pass_gen_upper')}
                                </button>
                                <button
                                  onClick={() => setGenNumbers(!genNumbers)}
                                  className={`px-3 py-2 rounded-lg text-xs font-bold border transition-all ${genNumbers ? 'bg-indigo-50 dark:bg-indigo-900/20 border-indigo-200 text-indigo-700 dark:text-indigo-400' : 'bg-white dark:bg-slate-800 border-slate-200 text-slate-500'}`}
                                >
                                  {t('encrypt_tool.pass_gen_numbers')}
                                </button>
                                <button
                                  onClick={() => setGenSpecial(!genSpecial)}
                                  className={`col-span-2 px-3 py-2 rounded-lg text-xs font-bold border transition-all ${genSpecial ? 'bg-indigo-50 dark:bg-indigo-900/20 border-indigo-200 text-indigo-700 dark:text-indigo-400' : 'bg-white dark:bg-slate-800 border-slate-200 text-slate-500'}`}
                                >
                                  {t('encrypt_tool.pass_gen_special')}
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Encryption Strength Selection */}
                    <div>
                      <label className="block text-sm font-black text-slate-700 dark:text-slate-200 mb-4 uppercase tracking-widest text-[10px]">{t('encrypt_tool.encryption_strength')}</label>
                      <div className="bg-slate-50 dark:bg-slate-900/50 rounded-2xl p-6 space-y-4 border border-slate-100 dark:border-slate-800">
                        <div className="flex flex-col gap-3">
                          <button
                            onClick={() => setEncryptionStrength('aes-256')}
                            className={`w-full flex items-center p-3 rounded-xl border transition-all ${encryptionStrength === 'aes-256' ? 'bg-white dark:bg-slate-800 border-indigo-500 shadow-md ring-1 ring-indigo-500' : 'bg-transparent border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800'}`}
                          >
                            <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center mr-3 ${encryptionStrength === 'aes-256' ? 'border-indigo-500' : 'border-slate-300 dark:border-slate-500'}`}>
                              {encryptionStrength === 'aes-256' && <div className="w-2.5 h-2.5 rounded-full bg-indigo-500" />}
                            </div>
                            <div className="text-left">
                              <div className="font-bold text-slate-800 dark:text-slate-200 text-sm">{t('encrypt_tool.strength_aes256')}</div>
                              <div className="text-[10px] text-slate-500 dark:text-slate-400">{t('encrypt_tool.strength_aes256_desc')}</div>
                            </div>
                          </button>
                          <button
                            onClick={() => setEncryptionStrength('rc4-128')}
                            className={`w-full flex items-center p-3 rounded-xl border transition-all ${encryptionStrength === 'rc4-128' ? 'bg-white dark:bg-slate-800 border-indigo-500 shadow-md ring-1 ring-indigo-500' : 'bg-transparent border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800'}`}
                          >
                            <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center mr-3 ${encryptionStrength === 'rc4-128' ? 'border-indigo-500' : 'border-slate-300 dark:border-slate-500'}`}>
                              {encryptionStrength === 'rc4-128' && <div className="w-2.5 h-2.5 rounded-full bg-indigo-500" />}
                            </div>
                            <div className="text-left">
                              <div className="font-bold text-slate-800 dark:text-slate-200 text-sm">{t('encrypt_tool.strength_rc4_128')}</div>
                              <div className="text-[10px] text-slate-500 dark:text-slate-400">{t('encrypt_tool.strength_rc4_128_desc')}</div>
                            </div>
                          </button>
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
                          { state: allowModifying, setter: setAllowModifying, label: t('encrypt_tool.perm_modify') },
                          { state: allowAnnotating, setter: setAllowAnnotating, label: t('encrypt_tool.perm_annotating') },
                          { state: allowFilling, setter: setAllowFilling, label: t('encrypt_tool.perm_filling') },
                          { state: allowAccessibility, setter: setAllowAccessibility, label: t('encrypt_tool.perm_accessibility') },
                          { state: allowAssembly, setter: setAllowAssembly, label: t('encrypt_tool.perm_assembly') }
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

                    {/* Metadata Sanitization */}
                    <div className="bg-slate-50 dark:bg-slate-900/50 rounded-2xl p-4 border border-slate-100 dark:border-slate-800">
                      {/* Sanitization Toggle */}
                      <div className="flex items-center justify-between mb-4">
                        <div>
                          <div className="font-bold text-slate-700 dark:text-slate-200 text-sm">{t('encrypt_tool.sanitize_metadata')}</div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400">{t('encrypt_tool.sanitize_metadata_desc')}</div>
                        </div>
                        <button
                          onClick={() => setSanitizeMetadata(!sanitizeMetadata)}
                          className={`w-12 h-6 rounded-full p-1 transition-colors relative ${sanitizeMetadata ? 'bg-indigo-600' : 'bg-slate-200 dark:bg-slate-700'}`}
                        >
                          <div className={`w-4 h-4 bg-white rounded-full shadow-sm transition-transform ${sanitizeMetadata ? 'translate-x-6' : 'translate-x-0'}`}></div>
                        </button>
                      </div>

                      {/* Custom Metadata Edit (Only if not sanitizing) */}
                      <div className={`transition-all duration-300 ${sanitizeMetadata ? 'opacity-30 pointer-events-none grayscale' : 'opacity-100'}`}>
                        <button
                          onClick={() => setShowMetadata(!showMetadata)}
                          className="flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-indigo-600 transition-colors w-full p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                          disabled={sanitizeMetadata}
                        >
                          <FileArchive size={14} />
                          {t('encrypt_tool.update_metadata')}
                          <div className={`ml-auto transition-transform ${showMetadata ? 'rotate-180' : ''}`}>
                            <ShieldCheck size={12} className="opacity-0" /> {/* Spacer */}
                          </div>
                        </button>

                        {showMetadata && (
                          <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3 animate-in fade-in slide-in-from-top-2 pt-2 border-t border-slate-100 dark:border-slate-700">
                            <div className="space-y-1">
                              <label className="block text-[10px] font-bold text-slate-500">{t('encrypt_tool.meta_title')}</label>
                              <input type="text" value={metaTitle} onChange={(e) => setMetaTitle(e.target.value)} className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 dark:bg-slate-800 text-xs focus:border-indigo-500 outline-none" placeholder="Title" />
                            </div>
                            <div className="space-y-1">
                              <label className="block text-[10px] font-bold text-slate-500">{t('encrypt_tool.meta_author')}</label>
                              <input type="text" value={metaAuthor} onChange={(e) => setMetaAuthor(e.target.value)} className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 dark:bg-slate-800 text-xs focus:border-indigo-500 outline-none" placeholder="Author" />
                            </div>
                            <div className="space-y-1">
                              <label className="block text-[10px] font-bold text-slate-500">{t('encrypt_tool.meta_subject')}</label>
                              <input type="text" value={metaSubject} onChange={(e) => setMetaSubject(e.target.value)} className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 dark:bg-slate-800 text-xs focus:border-indigo-500 outline-none" placeholder="Subject" />
                            </div>
                            <div className="space-y-1">
                              <label className="block text-[10px] font-bold text-slate-500">{t('encrypt_tool.meta_keywords')}</label>
                              <input type="text" value={metaKeywords} onChange={(e) => setMetaKeywords(e.target.value)} className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 dark:bg-slate-800 text-xs focus:border-indigo-500 outline-none" placeholder="Keywords (comma separated)" />
                            </div>
                            <div className="space-y-1">
                              <label className="block text-[10px] font-bold text-slate-500">{t('encrypt_tool.meta_creator')}</label>
                              <input type="text" value={metaCreator} onChange={(e) => setMetaCreator(e.target.value)} className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 dark:bg-slate-800 text-xs focus:border-indigo-500 outline-none" placeholder="Creator Tool" />
                            </div>
                            <div className="space-y-1">
                              <label className="block text-[10px] font-bold text-slate-500">{t('encrypt_tool.meta_producer')}</label>
                              <input type="text" value={metaProducer} onChange={(e) => setMetaProducer(e.target.value)} className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-700 dark:bg-slate-800 text-xs focus:border-indigo-500 outline-none" placeholder="PDF Producer" />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ) : mode === 'unlock' ? (
                <div className="max-w-xl mx-auto space-y-8 py-8 relative">
                  {/* Recovery Info Overlay */}
                  {showRecoveryInfo && (
                    <div className="absolute inset-0 z-10 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm rounded-3xl p-8 flex flex-col items-center justify-center text-center animate-in fade-in zoom-in-95 duration-200 border-2 border-indigo-100 dark:border-slate-700">
                      <div className="w-16 h-16 bg-indigo-100 dark:bg-indigo-900/30 rounded-full flex items-center justify-center mb-6 text-indigo-600">
                        <HelpCircle size={32} />
                      </div>
                      <h3 className="text-xl font-black text-slate-800 dark:text-slate-100 mb-2">{t('encrypt_tool.recovery_title')}</h3>
                      <div className="space-y-6 max-w-sm">
                        <div>
                          <h4 className="font-bold text-rose-500 text-sm mb-1">{t('encrypt_tool.recovery_open_title')}</h4>
                          <p className="text-xs text-slate-500 font-medium leading-relaxed">{t('encrypt_tool.recovery_open_desc')}</p>
                        </div>
                        <div className="w-full h-px bg-slate-200 dark:bg-slate-700"></div>
                        <div>
                          <h4 className="font-bold text-emerald-600 text-sm mb-1">{t('encrypt_tool.recovery_owner_title')}</h4>
                          <p className="text-xs text-slate-500 font-medium leading-relaxed">{t('encrypt_tool.recovery_owner_desc')}</p>
                        </div>
                      </div>
                      <button
                        onClick={() => setShowRecoveryInfo(false)}
                        className="mt-8 px-6 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-full font-bold text-sm transition-colors flex items-center gap-2"
                      >
                        <X size={16} /> Close
                      </button>
                    </div>
                  )}

                  <div className="text-center space-y-2">
                    <h3 className="text-xl font-black text-slate-800 dark:text-slate-100">{t('encrypt_tool.unlock_pdf')}</h3>
                    <p className="text-sm text-slate-500 font-medium">Remove password protection and restrictions from your PDF.</p>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="block text-xs font-bold text-slate-500">{t('encrypt_tool.unlock_pass')}</label>
                      <button
                        onClick={() => setShowRecoveryInfo(true)}
                        className="text-[10px] font-bold text-indigo-500 hover:text-indigo-600 flex items-center gap-1"
                      >
                        <HelpCircle size={12} />
                        {t('encrypt_tool.forgot_password')}
                      </button>
                    </div>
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

                    {/* Password Length Convention Notice */}
                    <div className="p-4 bg-indigo-50 dark:bg-indigo-900/20 border-2 border-indigo-200 dark:border-indigo-800 rounded-2xl space-y-2">
                      <div className="flex items-start gap-3">
                        <ShieldCheck size={18} className="shrink-0 mt-0.5 text-indigo-600 dark:text-indigo-400" />
                        <div className="space-y-2">
                          <p className="text-xs font-black text-indigo-900 dark:text-indigo-300 uppercase tracking-wider">Password Length Convention</p>
                          <p className="text-xs text-indigo-700 dark:text-indigo-400 leading-relaxed">
                            This app uses a password length convention:
                          </p>
                          <ul className="text-xs text-indigo-700 dark:text-indigo-400 space-y-1 ml-4">
                            <li className="flex items-start gap-2">
                              <span className="text-indigo-500 dark:text-indigo-500">•</span>
                              <span><strong>User passwords:</strong> Exactly 8 characters</span>
                            </li>
                            <li className="flex items-start gap-2">
                              <span className="text-indigo-500 dark:text-indigo-500">•</span>
                              <span><strong>Owner passwords:</strong> 10+ characters</span>
                            </li>
                          </ul>
                          <p className="text-[10px] text-indigo-600 dark:text-indigo-500 font-bold pt-1">
                            💡 Owner password (10+ chars) preserves quality. User password (8 chars) may require rasterization.
                          </p>
                        </div>
                      </div>
                    </div>

                    <p className="mt-2 text-xs text-slate-400 flex items-center gap-1">
                      <Key size={12} />
                      <span><strong>Tip:</strong> PDFs created in this app follow this convention. External PDFs may use different password lengths.</span>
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
              ) : mode === 'remove' ? (
                <div className="max-w-xl mx-auto space-y-8 py-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                  <div className="text-center space-y-2">
                    <h3 className="text-xl font-black text-slate-800 dark:text-slate-100">{t('encrypt_tool.manage_permissions')}</h3>
                    <p className="text-sm text-slate-500 font-medium">{t('encrypt_tool.remove_permissions_desc')}</p>
                    {detectedAlgo && (
                      <div className="inline-flex items-center gap-2 px-3 py-1 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 text-xs font-bold rounded-full mt-2 border border-indigo-100 dark:border-indigo-800">
                        <ShieldCheck size={12} />
                        Encryption: {detectedAlgo}
                      </div>
                    )}
                  </div>

                  {isFileEncrypted && (
                    <div>
                      <label className="block text-xs font-bold text-slate-500 mb-2">Owner Password (10+ characters required)</label>
                      <div className="relative">
                        <input
                          type={showUnlockPass ? "text" : "password"}
                          value={unlockPassword}
                          onChange={(e) => setUnlockPassword(e.target.value)}
                          placeholder="Enter owner password (10+ characters)..."
                          className="w-full p-4 pr-12 rounded-2xl border-2 border-slate-100 dark:border-slate-700 dark:bg-slate-900 focus:border-indigo-500 outline-none font-black text-lg transition-all"
                        />
                        <button
                          onClick={() => setShowUnlockPass(!showUnlockPass)}
                          className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        >
                          {showUnlockPass ? <EyeOff size={24} /> : <Eye size={24} />}
                        </button>
                      </div>

                      {/* Password Length Convention Notice */}
                      <div className="p-4 bg-indigo-50 dark:bg-indigo-900/20 border-2 border-indigo-200 dark:border-indigo-800 rounded-2xl space-y-2">
                        <div className="flex items-start gap-3">
                          <ShieldCheck size={18} className="shrink-0 mt-0.5 text-indigo-600 dark:text-indigo-400" />
                          <div className="space-y-2">
                            <p className="text-xs font-black text-indigo-900 dark:text-indigo-300 uppercase tracking-wider">Password Length Requirement</p>
                            <p className="text-xs text-indigo-700 dark:text-indigo-400 leading-relaxed">
                              This app uses a password length convention to distinguish password types:
                            </p>
                            <ul className="text-xs text-indigo-700 dark:text-indigo-400 space-y-1 ml-4">
                              <li className="flex items-start gap-2">
                                <span className="text-indigo-500 dark:text-indigo-500">•</span>
                                <span><strong>User passwords:</strong> Exactly 8 characters</span>
                              </li>
                              <li className="flex items-start gap-2">
                                <span className="text-indigo-500 dark:text-indigo-500">•</span>
                                <span><strong>Owner passwords:</strong> 10+ characters (required here)</span>
                              </li>
                            </ul>
                            <p className="text-[10px] text-indigo-600 dark:text-indigo-500 font-bold pt-1">
                              ℹ️ PDFs created in this app follow this convention. External PDFs may not work if they don't follow this rule.
                            </p>
                          </div>
                        </div>
                      </div>

                      <p className="mt-2 text-xs text-slate-400 flex items-center gap-1">
                        <Key size={12} />
                        <span>The file is encrypted. You must provide the owner password to modify permissions.</span>
                      </p>
                    </div>
                  )}

                  {/* Current Permissions Block */}
                  {/* Current Permissions Block - Always show in Manage mode, fallback to defaults if not detected */}
                  {(currentPermissions || !isFileEncrypted) && (
                    <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-8 border border-slate-200 dark:border-slate-700 space-y-6 opacity-75">
                      <div className="flex items-center gap-4 mb-2">
                        <div className="w-10 h-10 bg-slate-100 dark:bg-slate-700 rounded-xl flex items-center justify-center shadow-sm text-slate-500">
                          <Lock size={20} />
                        </div>
                        <div>
                          <h4 className="font-black text-slate-700 dark:text-slate-300 uppercase tracking-widest text-xs">Current Permissions</h4>
                          <p className="text-[10px] text-slate-400 font-bold">DETECTED SETTINGS FROM FILE</p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {[
                          { state: currentPermissions ? currentPermissions.printing !== 'none' : true, label: t('encrypt_tool.perm_print') },
                          { state: currentPermissions ? currentPermissions.copying : true, label: t('encrypt_tool.perm_copy') },
                          { state: currentPermissions ? currentPermissions.modifying : true, label: t('encrypt_tool.perm_modify') },
                          { state: currentPermissions ? currentPermissions.annotating : true, label: t('encrypt_tool.perm_annotating') },
                          { state: currentPermissions ? currentPermissions.formFilling : true, label: t('encrypt_tool.perm_filling') },
                          { state: currentPermissions ? currentPermissions.accessibility : true, label: t('encrypt_tool.perm_accessibility') },
                          { state: currentPermissions ? currentPermissions.documentAssembly : true, label: t('encrypt_tool.perm_assembly') }
                        ].map((perm, i) => (
                          <div
                            key={i}
                            className="flex items-center justify-between p-4 rounded-2xl border bg-slate-50 dark:bg-slate-900 border-slate-100 dark:border-slate-800"
                          >
                            <span className="font-bold text-xs text-slate-500 dark:text-slate-400">{perm.label}</span>
                            <div className={`flex items-center gap-2 px-2 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider ${perm.state ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30' : 'bg-rose-100 text-rose-600 dark:bg-rose-900/30'}`}>
                              {perm.state ? <Check size={12} /> : <X size={12} />}
                              {perm.state ? 'Allowed' : 'Denied'}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="bg-slate-50 dark:bg-slate-900/50 rounded-[2.5rem] p-8 border border-slate-100 dark:border-slate-800 space-y-6">
                    <div className="flex items-center gap-4 mb-2">
                      <div className="w-10 h-10 bg-white dark:bg-slate-800 rounded-xl flex items-center justify-center shadow-sm text-indigo-600">
                        <Settings size={20} />
                      </div>
                      <div>
                        <h4 className="font-black text-slate-800 dark:text-white uppercase tracking-widest text-xs">{t('encrypt_tool.configure_permissions')}</h4>
                        <p className="text-[10px] text-slate-400 font-bold">{t('encrypt_tool.select_capabilities')}</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {[
                        { state: allowPrinting, setter: setAllowPrinting, label: t('encrypt_tool.perm_print'), desc: t('encrypt_tool.perm_print_desc') },
                        { state: allowCopying, setter: setAllowCopying, label: t('encrypt_tool.perm_copy'), desc: t('encrypt_tool.perm_copy_desc') },
                        { state: allowModifying, setter: setAllowModifying, label: t('encrypt_tool.perm_modify'), desc: t('encrypt_tool.perm_modify_desc') },
                        { state: allowAnnotating, setter: setAllowAnnotating, label: t('encrypt_tool.perm_annotating'), desc: t('encrypt_tool.perm_annotating_desc') },
                        { state: allowFilling, setter: setAllowFilling, label: t('encrypt_tool.perm_filling'), desc: t('encrypt_tool.perm_filling_desc') },
                        { state: allowAccessibility, setter: setAllowAccessibility, label: t('encrypt_tool.perm_accessibility'), desc: t('encrypt_tool.perm_accessibility_desc') },
                        { state: allowAssembly, setter: setAllowAssembly, label: t('encrypt_tool.perm_assembly'), desc: t('encrypt_tool.perm_assembly_desc') }
                      ].map((perm, i) => (
                        <button
                          key={i}
                          onClick={() => {
                            if (status !== MergeStatus.PROCESSING) {
                              perm.setter(!perm.state);
                            }
                          }}
                          className={`flex items-start justify-between p-4 rounded-2xl transition-all border text-left h-full ${perm.state
                            ? 'bg-white dark:bg-slate-800 border-indigo-100 dark:border-indigo-900/30 shadow-sm'
                            : 'bg-slate-100/50 dark:bg-slate-800/30 border-transparent opacity-60'
                            }`}
                        >
                          <div className="mr-3">
                            <span className="block font-bold text-xs text-slate-700 dark:text-slate-300 mb-1">{perm.label}</span>
                            <span className="block text-[10px] text-slate-500 font-medium leading-tight">{perm.desc}</span>
                          </div>
                          <div className={`shrink-0 w-10 h-5 rounded-full p-0.5 transition-colors relative mt-1 ${perm.state ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-600'}`}>
                            <div className={`w-4 h-4 bg-white rounded-full shadow-sm transition-transform ${perm.state ? 'translate-x-5' : 'translate-x-0'}`}></div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="bg-slate-50 dark:bg-slate-900/30 rounded-2xl p-6 border border-slate-100 dark:border-slate-800">
                    <div className="flex gap-4">
                      <div className="w-10 h-10 bg-indigo-100 dark:bg-indigo-900/30 rounded-xl flex items-center justify-center shrink-0 text-indigo-600">
                        <Info size={20} />
                      </div>
                      <div className="space-y-1">
                        <h4 className="font-black text-slate-800 dark:text-slate-200 text-xs uppercase tracking-widest">{t('encrypt_tool.how_it_works')}</h4>
                        <p className="text-xs text-slate-500 font-medium leading-relaxed">
                          {t('encrypt_tool.how_it_works_desc')}
                        </p>
                      </div>
                    </div>
                  </div>

                  <p className="text-center text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">
                    {t('encrypt_tool.unlock_tip')}
                  </p>
                </div>
              ) : null}
            </div>
          )}

          <div className="p-8 pt-0">
            {status === MergeStatus.SUCCESS ? (
              <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2">
                <div className="p-6 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 rounded-2xl flex items-center gap-4">
                  <div className="p-3 bg-white dark:bg-slate-800 rounded-2xl shadow-sm"><Check className="text-emerald-500" size={24} /></div>
                  <div>
                    <h3 className="font-black text-emerald-900 dark:text-emerald-400">
                      {downloadUrls.length} {downloadUrls.length === 1 ? 'File' : 'Files'} {mode === 'protect' ? 'Protected' : mode === 'unlock' ? 'Unlocked' : 'Unrestricted'}
                    </h3>
                    <p className="text-xs font-bold text-emerald-600 uppercase tracking-widest">
                      {mode === 'protect' ? t('encrypt_tool.success_protect_desc') : mode === 'unlock' ? t('encrypt_tool.success_unlock_desc') : t('encrypt_tool.success_remove_desc')}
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
                disabled={
                  status === MergeStatus.PROCESSING ||
                  (mode === 'protect' && !userPassword && !ownerPassword) ||
                  (mode === 'unlock' && !unlockPassword) ||
                  (mode === 'remove' && isFileEncrypted && !unlockPassword)
                }
                className={`w-full flex items-center justify-center gap-3 text-white px-8 py-5 rounded-2xl font-black text-xl shadow-2xl transition-all hover:scale-[1.01] active:scale-95 group ${mode === 'protect'
                  ? 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-600/20 disabled:bg-indigo-200 dark:disabled:bg-slate-700'
                  : 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20 disabled:bg-emerald-200 dark:disabled:bg-slate-700'
                  }`}
              >
                {status === MergeStatus.PROCESSING ? (
                  <>
                    <Loader2 size={24} className="animate-spin" />
                    {mode === 'protect' ? t('encrypt_tool.btn_encrypting') : mode === 'unlock' ? t('encrypt_tool.btn_unlocking') : t('encrypt_tool.btn_removing_permissions')}
                  </>
                ) : (
                  <>
                    {mode === 'protect' ? t('encrypt_tool.btn_encrypt_protect') : mode === 'unlock' ? t('encrypt_tool.btn_unlock_save') : t('encrypt_tool.btn_remove_permissions')}
                    {mode === 'protect' ? <Lock size={22} className="group-hover:translate-x-1 transition-transform" /> : mode === 'unlock' ? <Unlock size={22} className="group-hover:translate-x-1 transition-transform" /> : <ShieldX size={22} className="group-hover:translate-x-1 transition-transform" />}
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
    </div >
  );
};
