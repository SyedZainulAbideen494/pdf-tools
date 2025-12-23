import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FileUploader } from '../FileUploader';
import { UploadedFile, MergeStatus } from '../../types';
import { addPageNumbers, removePageNumbers, PageNumberPosition, PageNumberFormat } from '../../services/pdfService';
import { Download, Loader2, AlertCircle, Trash2, Hash, LayoutTemplate, RefreshCw, Eraser, Plus } from 'lucide-react';
import { ToolInitialHeader } from '../ToolInitialHeader';

export const PageNumberTool = () => {
  const { t } = useTranslation();
  const [file, setFile] = useState<UploadedFile | null>(null);
  const [status, setStatus] = useState<MergeStatus>(MergeStatus.IDLE);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Options
  const [startFrom, setStartFrom] = useState<number>(1);
  const [position, setPosition] = useState<PageNumberPosition>('bc'); // bottom-center
  const [format, setFormat] = useState<PageNumberFormat>('p-n-of-total');
  const [fontFamily, setFontFamily] = useState<string>('Helvetica');
  const [isBold, setIsBold] = useState<boolean>(false);
  const [isItalic, setIsItalic] = useState<boolean>(false);
  const [isUnderline, setIsUnderline] = useState<boolean>(false);
  const [color, setColor] = useState<string>('#0f172a');
  const [mode, setMode] = useState<'add' | 'remove'>('add');

  const handleFileSelected = (files: UploadedFile[]) => {
    if (files.length > 0) {
      setFile(files[0]);
      setStatus(MergeStatus.IDLE);
      setDownloadUrl(null);
      setError(null);
    }
  };

  const handleProcess = async () => {
    if (!file) return;
    setStatus(MergeStatus.PROCESSING);
    setError(null);

    try {
      let pdfBytes;
      if (mode === 'add') {
        pdfBytes = await addPageNumbers(file.file, startFrom, position, format, fontFamily, isBold, isItalic, isUnderline, color);
      } else {
        pdfBytes = await removePageNumbers(file.file, position, color);
      }
      const blob = new Blob([pdfBytes as any], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      setDownloadUrl(url);
      setStatus(MergeStatus.SUCCESS);
    } catch (err) {
      console.error(err);
      setError(t('page_number_tool.error_process'));
      setStatus(MergeStatus.ERROR);
    }
  };

  const reset = () => {
    setFile(null);
    setStatus(MergeStatus.IDLE);
    setDownloadUrl(null);
    setError(null);
  };

  if (!file) {
    return (
      <div className="flex-1 flex flex-col items-center justify-start p-6 sm:p-12 pt-20 overflow-y-auto bg-slate-50/30 dark:bg-transparent transition-colors">
        <div className="w-full max-w-4xl space-y-12">
          <ToolInitialHeader
            title={t('page_number_tool.title')}
            subtitle={t('page_number_tool.subtitle')}
            icon={Hash}
          />

          <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] shadow-2xl shadow-indigo-100 dark:shadow-none border border-slate-100 dark:border-slate-700 p-8 sm:p-12 transition-all">
            <FileUploader
              onFilesSelected={handleFileSelected}
              title={t('page_number_tool.upload_title')}
              subtitle={t('page_number_tool.upload_subtitle')}
              allowMultiple={false}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center mb-4"><Hash size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t('page_number_tool.total_control')}</h4>
              <p className="text-xs text-slate-400">{t('page_number_tool.total_control_desc')}</p>
            </div>
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-sky-50 text-sky-600 rounded-2xl flex items-center justify-center mb-4"><LayoutTemplate size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t('page_number_tool.easy_format')}</h4>
              <p className="text-xs text-slate-400">{t('page_number_tool.easy_format_desc')}</p>
            </div>
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mb-4"><Download size={24} /></div>
              <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{t('page_number_tool.instant_save')}</h4>
              <p className="text-xs text-slate-400">{t('page_number_tool.instant_save_desc')}</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-8 space-y-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700">
          <div>
            <h1 className="text-2xl font-black text-slate-800 dark:text-slate-100">{t('page_number_tool.header')}</h1>
            <p className="text-slate-500 text-sm font-medium">{t('page_number_tool.header_desc')}</p>
          </div>
          <button onClick={reset} className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 transition-colors font-bold text-sm">
            {t('Change File')}
          </button>
        </div>

        <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 p-8 space-y-8">
          <div className="flex items-center justify-between p-6 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-white dark:bg-slate-800 rounded-xl flex items-center justify-center text-indigo-500 shadow-sm border border-slate-100 dark:border-slate-700">
                <Hash size={24} />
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

          {status !== MergeStatus.SUCCESS && (
            <div className="flex bg-slate-100 dark:bg-slate-900/50 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-800">
              <button
                onClick={() => setMode('add')}
                className={`flex-1 flex items-center justify-center gap-2 py-3.5 rounded-xl font-bold transition-all ${mode === 'add' ? 'bg-white dark:bg-slate-800 text-indigo-600 shadow-sm' : 'text-slate-500 hover:bg-white/50 dark:hover:bg-slate-800/50'}`}
              >
                <Plus size={18} />
                {t('page_number_tool.add_mode')}
              </button>
              <button
                onClick={() => setMode('remove')}
                className={`flex-1 flex items-center justify-center gap-2 py-3.5 rounded-xl font-bold transition-all ${mode === 'remove' ? 'bg-white dark:bg-slate-800 text-rose-600 shadow-sm' : 'text-slate-500 hover:bg-white/50 dark:hover:bg-slate-800/50'}`}
              >
                <Eraser size={18} />
                {t('page_number_tool.remove_mode')}
              </button>
            </div>
          )}

          {status !== MergeStatus.SUCCESS && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
              <div className="space-y-6">
                {mode === 'add' ? (
                  <>
                    <div>
                      <label className="block text-sm font-black text-slate-700 dark:text-slate-200 mb-4 uppercase tracking-widest text-[10px]">{t('page_number_tool.basic_config')}</label>
                      <div className="bg-slate-50 dark:bg-slate-900/50 p-6 rounded-2xl border border-slate-100 dark:border-slate-800">
                        <label className="block text-sm font-bold text-slate-700 dark:text-slate-200 mb-2">{t('page_number_tool.start_from')}</label>
                        <input
                          type="number"
                          value={startFrom}
                          onChange={(e) => setStartFrom(parseInt(e.target.value) || 1)}
                          className="w-full p-4 rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-800 focus:ring-2 focus:ring-indigo-500 outline-none font-bold text-xl"
                          min="1"
                        />
                        <p className="text-[10px] font-bold text-slate-400 mt-2 uppercase">{t('page_number_tool.tip_multipart')}</p>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-4">
                        <label className="block text-sm font-black text-slate-700 dark:text-slate-200 uppercase tracking-widest text-[10px]">{t('page_number_tool.font_style')}</label>
                        <div className="flex gap-1 bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-800">
                          <button
                            onClick={() => setIsBold(!isBold)}
                            className={`w-8 h-8 flex items-center justify-center rounded-lg transition-all font-bold ${isBold ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800'}`}
                            title="Bold"
                          >
                            B
                          </button>
                          <button
                            onClick={() => setIsItalic(!isItalic)}
                            className={`w-8 h-8 flex items-center justify-center rounded-lg transition-all italic font-serif ${isItalic ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800'}`}
                            title="Italic"
                          >
                            I
                          </button>
                          <button
                            onClick={() => setIsUnderline(!isUnderline)}
                            className={`w-8 h-8 flex items-center justify-center rounded-lg transition-all underline ${isUnderline ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800'}`}
                            title="Underline"
                          >
                            U
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-[320px] overflow-y-auto p-4 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-inner">
                        {[
                          { id: 'Helvetica', label: 'Helvetica', css: 'sans-serif' },
                          { id: 'Arial', label: 'Arial', css: 'Arial' },
                          { id: 'Verdana', label: 'Verdana', css: 'Verdana' },
                          { id: 'Tahoma', label: 'Tahoma', css: 'Tahoma' },
                          { id: 'Trebuchet MS', label: 'Trebuchet', css: 'Trebuchet MS' },
                          { id: 'Open Sans', label: 'Open Sans', css: 'Open Sans' },
                          { id: 'Roboto', label: 'Roboto', css: 'Roboto' },
                          { id: 'Lato', label: 'Lato', css: 'Lato' },
                          { id: 'Montserrat', label: 'Montserrat', css: 'Montserrat' },
                          { id: 'Poppins', label: 'Poppins', css: 'Poppins' },
                          { id: 'Inter', label: 'Inter', css: 'Inter' },
                          { id: 'TimesRoman', label: 'Times Roman', css: 'serif' },
                          { id: 'Georgia', label: 'Georgia', css: 'Georgia' },
                          { id: 'Garamond', label: 'Garamond', css: 'Garamond' },
                          { id: 'Palatino', label: 'Palatino', css: 'Palatino' },
                          { id: 'Merriweather', label: 'Merriweather', css: 'Merriweather' },
                          { id: 'Courier', label: 'Monospace', css: 'monospace' },
                          { id: 'Courier New', label: 'Courier New', css: 'Courier New' },
                          { id: 'Consolas', label: 'Consolas', css: 'Consolas' },
                          { id: 'Monaco', label: 'Monaco', css: 'Monaco' },
                          { id: 'Source Code Pro', label: 'Source Code Pro', css: 'Source Code Pro' },
                          { id: 'Fira Code', label: 'Fira Code', css: 'Fira Code' },
                          { id: 'Impact', label: 'Impact', css: 'Impact' },
                          { id: 'Comic Sans MS', label: 'Comic Sans', css: 'Comic Sans MS' },
                          { id: 'Oswald', label: 'Oswald', css: 'Oswald' },
                          { id: 'Bebas Neue', label: 'Bebas Neue', css: 'Bebas Neue' },
                          { id: 'Righteous', label: 'Righteous', css: 'Righteous' },
                          { id: 'Symbol', label: 'Symbolic', css: 'serif' },
                          { id: 'ZapfDingbats', label: 'Decorative', css: 'serif' },
                        ].map((f) => (
                          <button
                            key={f.id}
                            onClick={() => setFontFamily(f.id)}
                            className={`flex flex-col items-center justify-center p-4 rounded-2xl border-2 transition-all gap-2 ${fontFamily === f.id
                              ? 'bg-indigo-600 text-white border-indigo-600 shadow-lg shadow-indigo-600/20'
                              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-100 dark:border-slate-800 hover:border-indigo-300'
                              }`}
                          >
                            <span
                              style={{
                                fontFamily: f.css,
                                fontWeight: isBold ? 'bold' : 'normal',
                                fontStyle: isItalic ? 'italic' : 'normal',
                                textDecoration: isUnderline ? 'underline' : 'none',
                                color: fontFamily === f.id ? 'white' : color
                              }}
                              className="text-2xl"
                            >
                              {f.id === 'Symbol' ? 'αβγ' : f.id === 'ZapfDingbats' ? '✂✁✃' : '123'}
                            </span>
                            <span className={`text-[10px] font-bold uppercase tracking-[0.15em] ${fontFamily === f.id ? 'text-indigo-100' : 'text-slate-400'}`}>
                              {f.label}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-black text-slate-700 dark:text-slate-200 mb-4 uppercase tracking-widest text-[10px]">{t('page_number_tool.text_format')}</label>
                      <div className="grid grid-cols-1 gap-3">
                        {[
                          { id: 'n', label: t('page_number_tool.simple_number'), example: '1, 2, 3...' },
                          { id: 'p-n', label: t('page_number_tool.page_tag'), example: 'Page 1, Page 2...' },
                          { id: 'p-n-of-total', label: t('page_number_tool.progressive'), example: `Page 1 of ${file.pageCount || 'N'}` }
                        ].map((opt) => (
                          <button
                            key={opt.id}
                            onClick={() => setFormat(opt.id as PageNumberFormat)}
                            className={`flex items-center justify-between p-4 rounded-xl border-2 transition-all ${format === opt.id
                              ? 'bg-indigo-600 text-white border-indigo-600 shadow-lg shadow-indigo-600/20'
                              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-100 dark:border-slate-800 hover:border-indigo-300'
                              }`}
                          >
                            <div className="text-left">
                              <div className="font-bold text-sm">{opt.label}</div>
                              <div className={`text-[10px] font-medium ${format === opt.id ? 'text-indigo-100' : 'text-slate-400'}`}>{opt.example}</div>
                            </div>
                            <LayoutTemplate size={20} className={format === opt.id ? 'opacity-100' : 'opacity-20'} />
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="space-y-6">
                    <label className="block text-sm font-black text-slate-700 dark:text-slate-200 uppercase tracking-widest text-[10px]">{t('page_number_tool.remove_mode')}</label>
                    <div className="bg-rose-50 dark:bg-rose-900/10 p-8 rounded-3xl border border-rose-100 dark:border-rose-900/30 space-y-4">
                      <div className="w-16 h-16 bg-rose-100 dark:bg-rose-900/30 text-rose-600 rounded-2xl flex items-center justify-center mb-6">
                        <Eraser size={32} />
                      </div>
                      <h3 className="text-xl font-black text-slate-800 dark:text-white">{t('page_number_tool.remove_button')}</h3>
                      <p className="text-slate-500 dark:text-slate-400 font-medium leading-relaxed text-sm">
                        {t('page_number_tool.remove_desc')}
                      </p>
                    </div>
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between mb-4">
                    <label className="block text-sm font-black text-slate-700 dark:text-slate-200 uppercase tracking-widest text-[10px]">
                      {mode === 'add' ? t('page_number_tool.color_palette') : t('page_number_tool.mask_color')}
                    </label>
                    <div className="flex items-center gap-2 px-3 py-1 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800">
                      <input
                        type="color"
                        value={color}
                        onChange={(e) => setColor(e.target.value)}
                        className="w-6 h-6 rounded cursor-pointer border-none bg-transparent"
                      />
                      <input
                        type="text"
                        value={color.toUpperCase()}
                        onChange={(e) => setColor(e.target.value)}
                        className="text-[10px] font-black w-16 bg-transparent outline-none text-slate-500"
                        maxLength={7}
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 p-4 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-800">
                    {[
                      { name: 'White', hex: '#ffffff' },
                      { name: 'Red', hex: '#ef4444' },
                      { name: 'Blue', hex: '#3b82f6' },
                      { name: 'Green', hex: '#22c55e' },
                      { name: 'Black', hex: '#0f172a' },
                      { name: 'Yellow', hex: '#eab308' },
                      { name: 'Orange', hex: '#f97316' },
                      { name: 'Purple', hex: '#a855f7' },
                      { name: 'Pink', hex: '#ec4899' },
                      { name: 'Indigo', hex: '#6366f1' },
                      { name: 'Cyan', hex: '#06b6d4' },
                      { name: 'Teal', hex: '#14b8a6' },
                      { name: 'Silver', hex: '#94a3b8' },
                    ].map((c) => (
                      <button
                        key={c.hex}
                        onClick={() => setColor(c.hex)}
                        className={`w-8 h-8 rounded-full border-2 transition-all ${color === c.hex ? 'border-indigo-500 scale-125 shadow-lg' : 'border-transparent hover:scale-110'}`}
                        style={{ backgroundColor: c.hex }}
                        title={c.name}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-6">
                <label className="block text-sm font-black text-slate-700 dark:text-slate-200 mb-4 uppercase tracking-widest text-[10px]">{mode === 'add' ? t('page_number_tool.positioning') : t('page_number_tool.position_to_remove')}</label>
                <div className="aspect-square bg-slate-50 dark:bg-slate-900 rounded-[2.5rem] border-2 border-dashed border-slate-200 dark:border-slate-800 p-8 flex flex-col items-center justify-center gap-8 group">
                  <div className="relative w-48 h-64 bg-white dark:bg-slate-800 rounded shadow-2xl border border-slate-200 dark:border-slate-700 flex flex-col justify-between p-4 transition-transform group-hover:scale-105 duration-500">
                    <div className="flex justify-between">
                      <button onClick={() => setPosition('tl')} className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${position === 'tl' ? 'bg-indigo-600 scale-125 shadow-lg' : 'bg-slate-100 dark:bg-slate-700 hover:bg-slate-200'}`}>
                        <div className={`w-1.5 h-1.5 rounded-full ${position === 'tl' ? 'bg-white' : 'bg-slate-300'}`}></div>
                      </button>
                      <button onClick={() => setPosition('tc')} className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${position === 'tc' ? 'bg-indigo-600 scale-125 shadow-lg' : 'bg-slate-100 dark:bg-slate-700 hover:bg-slate-200'}`}>
                        <div className={`w-4 h-1 rounded-full ${position === 'tc' ? 'bg-white' : 'bg-slate-300'}`}></div>
                      </button>
                      <button onClick={() => setPosition('tr')} className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${position === 'tr' ? 'bg-indigo-600 scale-125 shadow-lg' : 'bg-slate-100 dark:bg-slate-700 hover:bg-slate-200'}`}>
                        <div className={`w-1.5 h-1.5 rounded-full ${position === 'tr' ? 'bg-white' : 'bg-slate-300'}`}></div>
                      </button>
                    </div>

                    <div className="space-y-2 opacity-5">
                      <div className="h-1.5 bg-slate-900 dark:bg-white rounded w-full"></div>
                      <div className="h-1.5 bg-slate-900 dark:bg-white rounded w-5/6"></div>
                      <div className="h-1.5 bg-slate-900 dark:bg-white rounded w-full"></div>
                    </div>

                    <div className="flex justify-between">
                      <button onClick={() => setPosition('bl')} className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${position === 'bl' ? 'bg-indigo-600 scale-125 shadow-lg' : 'bg-slate-100 dark:bg-slate-700 hover:bg-slate-200'}`}>
                        <div className={`w-1.5 h-1.5 rounded-full ${position === 'bl' ? 'bg-white' : 'bg-slate-300'}`}></div>
                      </button>
                      <button onClick={() => setPosition('bc')} className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${position === 'bc' ? 'bg-indigo-600 scale-125 shadow-lg' : 'bg-slate-100 dark:bg-slate-700 hover:bg-slate-200'}`}>
                        <div className={`w-4 h-1 rounded-full ${position === 'bc' ? 'bg-white' : 'bg-slate-300'}`}></div>
                      </button>
                      <button onClick={() => setPosition('br')} className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${position === 'br' ? 'bg-indigo-600 scale-125 shadow-lg' : 'bg-slate-100 dark:bg-slate-700 hover:bg-slate-200'}`}>
                        <div className={`w-1.5 h-1.5 rounded-full ${position === 'br' ? 'bg-white' : 'bg-slate-300'}`}></div>
                      </button>
                    </div>
                  </div>
                  <div className="text-center">
                    <p className="text-xs font-black uppercase text-slate-400 tracking-widest">{position.replace('t', 'Top ').replace('b', 'Bottom ').replace('l', 'Left').replace('c', 'Center').replace('r', 'Right')}</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="pt-8 border-t border-slate-100 dark:border-slate-800">
            {status === MergeStatus.SUCCESS ? (
              <div className="flex flex-col gap-4">
                <a
                  href={downloadUrl!}
                  download={`numbered_${file.name}`}
                  className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-8 py-5 rounded-2xl font-black shadow-xl shadow-emerald-600/20 transition-all hover:scale-[1.02] active:scale-95 text-xl"
                >
                  <Download size={24} />
                  {t('page_number_tool.download_button')}
                </a>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <button
                    onClick={() => setStatus(MergeStatus.IDLE)}
                    className="flex items-center justify-center gap-2 px-8 py-5 rounded-2xl bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 font-bold transition-all hover:bg-indigo-100 dark:hover:bg-indigo-900/40 hover:scale-[1.02] active:scale-100"
                  >
                    <RefreshCw size={22} />
                    {t('page_number_tool.edit_redo')}
                  </button>
                  <button
                    onClick={reset}
                    className="flex items-center justify-center gap-2 px-8 py-5 rounded-2xl bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 font-bold transition-all hover:bg-rose-100 dark:hover:bg-rose-900/40 hover:scale-[1.02] active:scale-100"
                  >
                    <Trash2 size={22} />
                    {t('page_number_tool.discard')}
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={handleProcess}
                disabled={status === MergeStatus.PROCESSING}
                className="w-full flex items-center justify-center gap-3 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-200 dark:disabled:bg-slate-700 disabled:cursor-not-allowed text-white px-8 py-5 rounded-2xl font-black text-xl shadow-2xl shadow-indigo-600/20 transition-all hover:scale-[1.01] active:scale-95 group"
              >
                {status === MergeStatus.PROCESSING ? (
                  <>
                    <Loader2 size={24} className="animate-spin" />
                    {t('page_number_tool.processing')}
                  </>
                ) : (
                  <>
                    {mode === 'add' ? t('page_number_tool.add_button') : t('page_number_tool.remove_button')}
                    {mode === 'add' ? (
                      <Hash size={22} className="group-hover:rotate-12 transition-transform" />
                    ) : (
                      <Eraser size={22} className="group-hover:-rotate-12 transition-transform" />
                    )}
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
    </div>
  );
};