import React, { useState } from 'react';
import { FileUploader } from '../FileUploader';
import { UploadedFile, MergeStatus } from '../../types';
import { watermarkPdf, WatermarkPosition, WatermarkStyle, WatermarkOptions } from '../../services/pdfService';
import { Download, Loader2, AlertCircle, Trash2, Stamp, CheckCircle2, Ban, ShieldCheck, Eye, Circle, Square, Slash, Type } from 'lucide-react';


export const WatermarkTool = () => {
  const [file, setFile] = useState<UploadedFile | null>(null);
  const [status, setStatus] = useState<MergeStatus>(MergeStatus.IDLE);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Configuration
  const [text, setText] = useState('CONFIDENTIAL');
  const [position, setPosition] = useState<WatermarkPosition>('center');
  const [color, setColor] = useState('#94a3b8'); // Default gray
  const [opacity, setOpacity] = useState(0.3);
  const [style, setStyle] = useState<WatermarkStyle>('text');
  const [fontSize, setFontSize] = useState<number>(0); // 0 = auto
  const [rotation, setRotation] = useState<number>(45); // Default 45 degrees

  const presets = [
    { label: 'CONFIDENTIAL', color: '#94a3b8', icon: Eye },
    { label: 'APPROVED', color: '#16a34a', icon: CheckCircle2 },
    { label: 'REJECTED', color: '#dc2626', icon: Ban },
    { label: 'AUTHORIZED', color: '#2563eb', icon: ShieldCheck },
    { label: 'DRAFT', color: '#d97706', icon: Stamp },
  ];

  const styleOptions = [
    { value: 'text' as WatermarkStyle, label: 'Text', icon: Type, desc: 'Simple text overlay' },
    { value: 'circle' as WatermarkStyle, label: 'Circle Seal', icon: Circle, desc: 'Professional circular stamp' },
    { value: 'rectangle' as WatermarkStyle, label: 'Rectangle', icon: Square, desc: 'Rectangular stamp' },
    { value: 'diagonal' as WatermarkStyle, label: 'Diagonal', icon: Slash, desc: 'Large diagonal banner' },
  ];

  const handleFileSelected = (files: UploadedFile[]) => {
    if (files.length > 0) {
      setFile(files[0]);
      setStatus(MergeStatus.IDLE);
      setDownloadUrl(null);
      setError(null);
    }
  };

  const applyPreset = (preset: typeof presets[0]) => {
    setText(preset.label);
    setColor(preset.color);
    setOpacity(0.3); // Reset opacity for consistency
  };

  const handleProcess = async () => {
    if (!file || !text) return;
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
        rotation: style === 'diagonal' || (style === 'text' && position === 'center') ? rotation : undefined,
      };

      const pdfBytes = await watermarkPdf(file.file, options);
      const blob = new Blob([pdfBytes as BlobPart], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      setDownloadUrl(url);
      setStatus(MergeStatus.SUCCESS);
    } catch (err) {
      console.error(err);
      setError("Failed to add watermark.");
      setStatus(MergeStatus.ERROR);
    }
  };

  const reset = () => {
    setFile(null);
    setStatus(MergeStatus.IDLE);
    setDownloadUrl(null);
    setError(null);
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-2xl font-bold text-slate-800">Watermark PDF</h2>
        <p className="text-slate-500">Stamp text on your documents to indicate status or ownership.</p>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-6">
        {!file ? (
          <FileUploader
            onFilesSelected={handleFileSelected}
            title="Click or drop PDF to watermark"
            subtitle="Add stamps or text overlays"
            allowMultiple={false}
          />
        ) : (
          <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center text-indigo-500 shadow-sm">
                  <Stamp size={20} />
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
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">

                {/* Left: Input & Presets */}
                <div className="space-y-6">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">Watermark Text</label>
                    <input
                      type="text"
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      className="w-full p-3 rounded-lg border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none font-bold uppercase tracking-wide"
                      placeholder="ENTER TEXT"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Quick Presets</label>
                    <div className="flex flex-wrap gap-2">
                      {presets.map((preset) => (
                        <button
                          key={preset.label}
                          onClick={() => applyPreset(preset)}
                          className={`
                            flex items-center gap-2 px-3 py-2 rounded-lg border text-sm font-medium transition-all
                            ${text === preset.label
                              ? 'bg-slate-800 text-white border-slate-800 shadow-md'
                              : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                            }
                          `}
                        >
                          <preset.icon size={14} />
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Style Selector */}
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-3">Watermark Style</label>
                    <div className="grid grid-cols-2 gap-2">
                      {styleOptions.map((styleOption) => (
                        <button
                          key={styleOption.value}
                          onClick={() => setStyle(styleOption.value)}
                          className={`
                            flex flex-col items-center gap-2 p-3 rounded-lg border text-sm transition-all
                            ${style === styleOption.value
                              ? 'bg-indigo-50 border-indigo-500 text-indigo-700 shadow-sm'
                              : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                            }
                          `}
                        >
                          <styleOption.icon size={20} />
                          <div className="font-medium">{styleOption.label}</div>
                          <div className="text-xs text-slate-500">{styleOption.desc}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">Color</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={color}
                          onChange={(e) => setColor(e.target.value)}
                          className="h-10 w-14 rounded cursor-pointer"
                        />
                        <span className="text-xs text-slate-500 font-mono">{color}</span>
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">Opacity: {Math.round(opacity * 100)}%</label>
                      <input
                        type="range"
                        min="0.1"
                        max="1"
                        step="0.1"
                        value={opacity}
                        onChange={(e) => setOpacity(parseFloat(e.target.value))}
                        className="w-full accent-indigo-600 h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Advanced Controls */}
                  <div className="space-y-4 p-4 bg-slate-50 rounded-lg border border-slate-200">
                    <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider">Advanced Settings</label>

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">
                        Font Size: {fontSize === 0 ? 'Auto' : `${fontSize}px`}
                      </label>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        step="5"
                        value={fontSize}
                        onChange={(e) => setFontSize(parseInt(e.target.value))}
                        className="w-full accent-indigo-600 h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer"
                      />
                      <div className="flex justify-between text-xs text-slate-500 mt-1">
                        <span>Auto</span>
                        <span>100px</span>
                      </div>
                    </div>

                    {(style === 'diagonal' || (style === 'text' && position === 'center')) && (
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">
                          Rotation: {rotation}°
                        </label>
                        <input
                          type="range"
                          min="0"
                          max="360"
                          step="15"
                          value={rotation}
                          onChange={(e) => setRotation(parseInt(e.target.value))}
                          className="w-full accent-indigo-600 h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer"
                        />
                        <div className="flex justify-between text-xs text-slate-500 mt-1">
                          <span>0°</span>
                          <span>180°</span>
                          <span>360°</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Right: Position & Preview */}
                <div className="space-y-4">
                  <label className="block text-sm font-medium text-slate-700">Position & Style</label>

                  <div className="relative aspect-[3/4] bg-slate-100 rounded-lg border border-slate-200 overflow-hidden flex items-center justify-center p-8 max-h-[300px]">
                    {/* Paper representation */}
                    <div className="relative w-full h-full bg-white shadow-sm border border-slate-200 rounded flex flex-col justify-between p-4">
                      {/* Fake Content Lines */}
                      <div className="space-y-2 opacity-10">
                        <div className="h-2 w-3/4 bg-slate-900 rounded"></div>
                        <div className="h-2 w-full bg-slate-900 rounded"></div>
                        <div className="h-2 w-5/6 bg-slate-900 rounded"></div>
                        <div className="h-2 w-full bg-slate-900 rounded"></div>
                      </div>

                      {/* Watermark Preview Overlay */}
                      <div
                        className={`absolute inset-0 flex items-center justify-center pointer-events-none transition-all duration-300`}
                      >
                        {/* Circle Seal Style */}
                        {style === 'circle' && (
                          <div
                            style={{
                              position: 'absolute',
                              ...(position === 'center' && { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' }),
                              ...(position === 'top' && { top: '20px', left: '50%', transform: 'translateX(-50%)' }),
                              ...(position === 'bottom' && { bottom: '20px', left: '50%', transform: 'translateX(-50%)' }),
                              ...(position === 'tl' && { top: '20px', left: '20px' }),
                              ...(position === 'tr' && { top: '20px', right: '20px' }),
                              ...(position === 'bl' && { bottom: '20px', left: '20px' }),
                              ...(position === 'br' && { bottom: '20px', right: '20px' }),
                            }}
                          >
                            <div
                              style={{
                                width: fontSize > 0 ? `${fontSize * 4}px` : '80px',
                                height: fontSize > 0 ? `${fontSize * 4}px` : '80px',
                                borderRadius: '50%',
                                border: `2px solid ${color}`,
                                opacity: opacity,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                position: 'relative',
                              }}
                            >
                              <div
                                style={{
                                  width: fontSize > 0 ? `${fontSize * 3.5}px` : '70px',
                                  height: fontSize > 0 ? `${fontSize * 3.5}px` : '70px',
                                  borderRadius: '50%',
                                  border: `1px solid ${color}`,
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                }}
                              >
                                <span
                                  className="font-bold text-center"
                                  style={{
                                    color: color,
                                    fontSize: fontSize > 0 ? `${fontSize * 0.5}px` : '10px',
                                    lineHeight: 1.2,
                                    padding: '5px',
                                  }}
                                >
                                  {text || 'WATERMARK'}
                                </span>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Rectangle Stamp Style */}
                        {style === 'rectangle' && (
                          <div
                            style={{
                              position: 'absolute',
                              ...(position === 'center' && { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' }),
                              ...(position === 'top' && { top: '20px', left: '50%', transform: 'translateX(-50%)' }),
                              ...(position === 'bottom' && { bottom: '20px', left: '50%', transform: 'translateX(-50%)' }),
                              ...(position === 'tl' && { top: '20px', left: '20px' }),
                              ...(position === 'tr' && { top: '20px', right: '20px' }),
                              ...(position === 'bl' && { bottom: '20px', left: '20px' }),
                              ...(position === 'br' && { bottom: '20px', right: '20px' }),
                            }}
                          >
                            <div
                              style={{
                                border: `2px solid ${color}`,
                                opacity: opacity,
                                padding: '3px',
                              }}
                            >
                              <div
                                style={{
                                  border: `1px solid ${color}`,
                                  padding: '8px 12px',
                                }}
                              >
                                <span
                                  className="font-bold text-center"
                                  style={{
                                    color: color,
                                    fontSize: fontSize > 0 ? `${fontSize * 0.55}px` : '11px',
                                  }}
                                >
                                  {text || 'WATERMARK'}
                                </span>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Diagonal Banner Style */}
                        {style === 'diagonal' && (
                          <div
                            className="font-bold text-center leading-none"
                            style={{
                              color: color,
                              opacity: opacity,
                              fontSize: fontSize > 0 ? `${fontSize}px` : '24px',
                              position: 'absolute',
                              top: '50%',
                              left: '50%',
                              transform: `translate(-50%, -50%) rotate(-${rotation}deg)`,
                            }}
                          >
                            {text || 'WATERMARK'}
                          </div>
                        )}

                        {/* Text Style */}
                        {style === 'text' && (
                          <div
                            className={`font-bold text-center leading-none transition-all`}
                            style={{
                              color: color,
                              opacity: opacity,
                              fontSize: fontSize > 0
                                ? `${fontSize}px`
                                : (position === 'center' ? '24px' : '14px'),
                              position: 'absolute',
                              ...(position === 'center' && { top: '50%', left: '50%', transform: `translate(-50%, -50%) rotate(-${rotation}deg)` }),
                              ...(position === 'top' && { top: '20px', left: '50%', transform: 'translateX(-50%)' }),
                              ...(position === 'bottom' && { bottom: '20px', left: '50%', transform: 'translateX(-50%)' }),
                              ...(position === 'tl' && { top: '20px', left: '20px' }),
                              ...(position === 'tr' && { top: '20px', right: '20px' }),
                              ...(position === 'bl' && { bottom: '20px', left: '20px' }),
                              ...(position === 'br' && { bottom: '20px', right: '20px' }),
                            }}
                          >
                            {text || 'WATERMARK'}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    <button onClick={() => setPosition('tl')} className={`p-2 rounded border text-xs font-medium ${position === 'tl' ? 'bg-indigo-50 border-indigo-500 text-indigo-700' : 'bg-white border-slate-200 hover:border-slate-300'}`}>TL</button>
                    <button onClick={() => setPosition('top')} className={`col-span-2 p-2 rounded border text-xs font-medium ${position === 'top' ? 'bg-indigo-50 border-indigo-500 text-indigo-700' : 'bg-white border-slate-200 hover:border-slate-300'}`}>Top</button>
                    <button onClick={() => setPosition('tr')} className={`p-2 rounded border text-xs font-medium ${position === 'tr' ? 'bg-indigo-50 border-indigo-500 text-indigo-700' : 'bg-white border-slate-200 hover:border-slate-300'}`}>TR</button>

                    <button onClick={() => setPosition('center')} className={`col-span-4 p-2 rounded border text-xs font-medium ${position === 'center' ? 'bg-indigo-50 border-indigo-500 text-indigo-700' : 'bg-white border-slate-200 hover:border-slate-300'}`}>Center (Large)</button>

                    <button onClick={() => setPosition('bl')} className={`p-2 rounded border text-xs font-medium ${position === 'bl' ? 'bg-indigo-50 border-indigo-500 text-indigo-700' : 'bg-white border-slate-200 hover:border-slate-300'}`}>BL</button>
                    <button onClick={() => setPosition('bottom')} className={`col-span-2 p-2 rounded border text-xs font-medium ${position === 'bottom' ? 'bg-indigo-50 border-indigo-500 text-indigo-700' : 'bg-white border-slate-200 hover:border-slate-300'}`}>Bottom</button>
                    <button onClick={() => setPosition('br')} className={`p-2 rounded border text-xs font-medium ${position === 'br' ? 'bg-indigo-50 border-indigo-500 text-indigo-700' : 'bg-white border-slate-200 hover:border-slate-300'}`}>BR</button>
                  </div>
                </div>
              </div>
            )}

            {/* Actions */}
            {status === MergeStatus.SUCCESS ? (
              <div className="animate-fade-in">
                <a
                  href={downloadUrl!}
                  download={`watermarked_${file.name}`}
                  className="w-full flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white px-6 py-4 rounded-xl font-semibold shadow-lg shadow-green-600/20 transition-all"
                >
                  <Download size={20} />
                  Download PDF
                </a>
              </div>
            ) : (
              <button
                onClick={handleProcess}
                disabled={status === MergeStatus.PROCESSING || !text}
                className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 disabled:cursor-not-allowed text-white px-8 py-4 rounded-xl font-semibold shadow-lg shadow-indigo-600/20 transition-all"
              >
                {status === MergeStatus.PROCESSING ? (
                  <>
                    <Loader2 size={20} className="animate-spin" />
                    Stamping...
                  </>
                ) : (
                  <>Apply Watermark</>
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