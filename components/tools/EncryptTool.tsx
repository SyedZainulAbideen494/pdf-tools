import React, { useState } from 'react';
import { FileUploader } from '../FileUploader';
import { UploadedFile, MergeStatus } from '../../types';
import { encryptPdf } from '../../services/pdfService';
import { Download, Loader2, AlertCircle, Trash2, Lock, Eye, EyeOff, ShieldAlert, Check } from 'lucide-react';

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

      const blob = new Blob([pdfBytes], { type: 'application/pdf' });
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

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-2xl font-bold text-slate-800">Protect PDF</h2>
        <p className="text-slate-500">Encrypt your PDF with a password and set permissions.</p>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-6">
        {!file ? (
          <FileUploader
            onFilesSelected={handleFileSelected}
            title="Click or drop PDF to protect"
            subtitle="Encrypt your PDF files with a password"
            allowMultiple={false}
          />
        ) : (
          <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center text-rose-500 shadow-sm">
                  <Lock size={20} />
                </div>
                <div>
                  <div className="font-medium text-slate-800">{file.name}</div>
                  <div className="text-xs text-slate-500">{file.size}</div>
                </div>
              </div>
              <button onClick={reset} className="text-slate-400 hover:text-red-500 p-2">
                <Trash2 size={20} />
              </button>
            </div>

            {/* Config Panel */}
            {status !== MergeStatus.SUCCESS && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">

                {/* Column 1: Passwords */}
                <div className="space-y-6">
                  <h3 className="font-semibold text-slate-800 flex items-center gap-2">
                    Security Credentials
                  </h3>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">
                        Open Password <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <input
                          type={showUserPass ? "text" : "password"}
                          value={userPassword}
                          onChange={(e) => setUserPassword(e.target.value)}
                          placeholder="Password to open file"
                          className="w-full p-3 pr-10 rounded-lg border border-slate-200 focus:ring-2 focus:ring-rose-500 outline-none"
                        />
                        <button
                          onClick={() => setShowUserPass(!showUserPass)}
                          className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
                        >
                          {showUserPass ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">Required to view the document.</p>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">
                        Permission Password <span className="text-slate-400 font-normal">(Optional)</span>
                      </label>
                      <div className="relative">
                        <input
                          type={showOwnerPass ? "text" : "password"}
                          value={ownerPassword}
                          onChange={(e) => setOwnerPassword(e.target.value)}
                          placeholder="Password to change permissions"
                          className="w-full p-3 pr-10 rounded-lg border border-slate-200 focus:ring-2 focus:ring-rose-500 outline-none"
                        />
                        <button
                          onClick={() => setShowOwnerPass(!showOwnerPass)}
                          className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
                        >
                          {showOwnerPass ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">Required to edit permissions later.</p>
                    </div>
                  </div>
                </div>

                {/* Column 2: Permissions */}
                <div className="space-y-6">
                  <h3 className="font-semibold text-slate-800 flex items-center gap-2">
                    User Permissions
                  </h3>
                  <div className="bg-slate-50 p-4 rounded-xl space-y-3 border border-slate-100">
                    <label className="flex items-center justify-between cursor-pointer p-2 hover:bg-white rounded-lg transition-colors">
                      <span className="text-sm font-medium text-slate-700">Allow Printing</span>
                      <div
                        className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors ${allowPrinting ? 'bg-rose-500' : 'bg-slate-300'}`}
                        onClick={() => setAllowPrinting(!allowPrinting)}
                      >
                        <div className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${allowPrinting ? 'translate-x-5' : ''}`}></div>
                      </div>
                    </label>
                    <label className="flex items-center justify-between cursor-pointer p-2 hover:bg-white rounded-lg transition-colors">
                      <span className="text-sm font-medium text-slate-700">Allow Copying Text/Images</span>
                      <div
                        className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors ${allowCopying ? 'bg-rose-500' : 'bg-slate-300'}`}
                        onClick={() => setAllowCopying(!allowCopying)}
                      >
                        <div className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${allowCopying ? 'translate-x-5' : ''}`}></div>
                      </div>
                    </label>
                    <label className="flex items-center justify-between cursor-pointer p-2 hover:bg-white rounded-lg transition-colors">
                      <span className="text-sm font-medium text-slate-700">Allow Modifying Content</span>
                      <div
                        className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors ${allowModifying ? 'bg-rose-500' : 'bg-slate-300'}`}
                        onClick={() => setAllowModifying(!allowModifying)}
                      >
                        <div className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${allowModifying ? 'translate-x-5' : ''}`}></div>
                      </div>
                    </label>
                  </div>

                  <div className="flex items-start gap-2 p-3 bg-indigo-50 text-indigo-700 rounded-lg text-xs">
                    <ShieldAlert size={16} className="shrink-0 mt-0.5" />
                    <p>Most PDF viewers respect these permissions, but they can be bypassed by some software if the Permission Password is not set securely.</p>
                  </div>
                </div>
              </div>
            )}

            {/* Actions */}
            {status === MergeStatus.SUCCESS ? (
              <div className="animate-fade-in">
                <div className="flex flex-col items-center gap-4 p-6 bg-green-50 border border-green-100 rounded-xl mb-4">
                  <div className="w-12 h-12 bg-green-100 text-green-600 rounded-full flex items-center justify-center">
                    <Check size={24} />
                  </div>
                  <div className="text-center">
                    <h3 className="font-semibold text-green-900">File Encrypted Successfully</h3>
                    <p className="text-sm text-green-700">Your password has been set.</p>
                  </div>
                </div>
                <a
                  href={downloadUrl!}
                  download={`protected_${file.name}`}
                  className="w-full flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white px-6 py-4 rounded-xl font-semibold shadow-lg shadow-green-600/20 transition-all"
                >
                  <Download size={20} />
                  Download Protected PDF
                </a>
              </div>
            ) : (
              <button
                onClick={handleEncrypt}
                disabled={status === MergeStatus.PROCESSING || !userPassword}
                className="w-full flex items-center justify-center gap-2 bg-rose-600 hover:bg-rose-700 disabled:bg-rose-300 disabled:cursor-not-allowed text-white px-8 py-4 rounded-xl font-semibold shadow-lg shadow-rose-600/20 transition-all"
              >
                {status === MergeStatus.PROCESSING ? (
                  <>
                    <Loader2 size={20} className="animate-spin" />
                    Encrypting...
                  </>
                ) : (
                  <>Encrypt PDF</>
                )}
              </button>
            )}

            {error && (
              <div className="p-4 bg-red-50 text-red-600 rounded-xl flex items-center gap-2">
                <AlertCircle size={20} />
                {error}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};