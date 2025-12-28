import React, { useState } from 'react';
import { UploadedFile, EmailDraftRequest } from '../types';
import { generateEmailDraft } from '../services/geminiService';
import { Sparkles, Copy, Check, Mail, ChevronRight, Loader2 } from 'lucide-react';

interface EmailGeneratorProps {
  files: UploadedFile[];
}

export const EmailGenerator: React.FC<EmailGeneratorProps> = ({ files }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [recipient, setRecipient] = useState('');
  const [context, setContext] = useState('');
  const [tone, setTone] = useState('Professional');
  const [loading, setLoading] = useState(false);
  const [generatedEmail, setGeneratedEmail] = useState<{ subject: string; body: string } | null>(null);
  const [copiedSubject, setCopiedSubject] = useState(false);
  const [copiedBody, setCopiedBody] = useState(false);

  const handleGenerate = async () => {
    setLoading(true);
    setGeneratedEmail(null);
    try {
      const request: EmailDraftRequest = {
        fileNames: files.map(f => f.name),
        recipient,
        context,
        tone
      };
      const response = await generateEmailDraft(request);
      setGeneratedEmail(response);
    } catch (error) {
      console.error("Failed to generate email", error);
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = async (text: string, isSubject: boolean) => {
    try {
      await navigator.clipboard.writeText(text);
      if (isSubject) {
        setCopiedSubject(true);
        setTimeout(() => setCopiedSubject(false), 2000);
      } else {
        setCopiedBody(true);
        setTimeout(() => setCopiedBody(false), 2000);
      }
    } catch (err) {
      console.error('Failed to copy', err);
    }
  };

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="w-full mt-6 py-4 px-6 bg-gradient-to-r from-indigo-50 to-blue-50 border border-indigo-100 rounded-xl flex items-center justify-between group hover:border-indigo-200 transition-all"
      >
        <div className="flex items-center gap-3">
          <div className="bg-white p-2 rounded-lg shadow-sm text-indigo-600">
            <Sparkles size={20} />
          </div>
          <div className="text-left">
            <h4 className="font-semibold text-indigo-900">Need to send these files?</h4>
            <p className="text-sm text-indigo-600/80">Draft a professional email with AI</p>
          </div>
        </div>
        <ChevronRight className="text-indigo-400 group-hover:translate-x-1 transition-transform" />
      </button>
    );
  }

  return (
    <div className="mt-8 bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
      <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
        <div className="flex items-center gap-2 text-indigo-600 font-semibold">
          <Sparkles size={18} />
          <span>AI Email Assistant</span>
        </div>
        <button 
          onClick={() => setIsOpen(false)}
          className="text-xs text-slate-400 hover:text-slate-600 px-2 py-1 rounded"
        >
          Close
        </button>
      </div>

      <div className="p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Recipient</label>
                <input 
                    type="text" 
                    placeholder="e.g. Hiring Manager, Sarah from HR" 
                    value={recipient}
                    onChange={(e) => setRecipient(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-slate-200 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all"
                />
            </div>
            <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Tone</label>
                <select 
                    value={tone}
                    onChange={(e) => setTone(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-slate-200 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all bg-white"
                >
                    <option>Professional</option>
                    <option>Friendly</option>
                    <option>Formal</option>
                    <option>Direct</option>
                </select>
            </div>
        </div>

        <div className="space-y-2">
            <label className="text-sm font-medium text-slate-700">Additional Context (Optional)</label>
            <textarea 
                placeholder="e.g. These are the signed contracts for Q3." 
                value={context}
                onChange={(e) => setContext(e.target.value)}
                className="w-full p-2.5 rounded-lg border border-slate-200 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all h-20 resize-none"
            />
        </div>

        <button
            onClick={handleGenerate}
            disabled={loading}
            className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
        >
            {loading ? (
                <>
                    <Loader2 size={18} className="animate-spin" />
                    Generating...
                </>
            ) : (
                <>
                    <Mail size={18} />
                    Generate Draft
                </>
            )}
        </button>

        {generatedEmail && (
            <div className="mt-6 pt-6 border-t border-slate-100 space-y-4 animate-fade-in">
                <div className="space-y-2">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Subject</span>
                        <button 
                            onClick={() => copyToClipboard(generatedEmail.subject, true)}
                            className="text-xs flex items-center gap-1 text-indigo-600 hover:text-indigo-700"
                        >
                            {copiedSubject ? <Check size={14} /> : <Copy size={14} />}
                            {copiedSubject ? 'Copied' : 'Copy'}
                        </button>
                    </div>
                    <div className="p-3 bg-slate-50 rounded-lg text-slate-800 text-sm font-medium">
                        {generatedEmail.subject}
                    </div>
                </div>

                <div className="space-y-2">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Body</span>
                        <button 
                            onClick={() => copyToClipboard(generatedEmail.body, false)}
                            className="text-xs flex items-center gap-1 text-indigo-600 hover:text-indigo-700"
                        >
                            {copiedBody ? <Check size={14} /> : <Copy size={14} />}
                            {copiedBody ? 'Copied' : 'Copy'}
                        </button>
                    </div>
                    <div className="p-3 bg-slate-50 rounded-lg text-slate-700 text-sm whitespace-pre-wrap leading-relaxed">
                        {generatedEmail.body}
                    </div>
                </div>
            </div>
        )}
      </div>
    </div>
  );
};
