import React, { useState, useRef } from 'react';
import { Type, Plus, Minus, Trash2, X, Download, Move, AlignLeft } from 'lucide-react';

/**
 * TextAnnotationTool Component
 * 
 * A standalone component that demonstrates text annotation functionality
 * for PDF documents. This can be integrated into ViewerTool.tsx or used
 * as a reference for implementation.
 * 
 * Features:
 * - Click to create text annotations
 * - Drag and drop to reposition
 * - Double-click to edit text
 * - Font size, spacing, and color controls
 * - Multi-line text support
 */

interface TextAnnotation {
    id: string;
    x: number;
    y: number;
    text: string;
    fontSize: number;
    fontFamily: string;
    color: string;
    letterSpacing: number;
    lineHeight: number;
}

interface TextToolControlsProps {
    config: {
        fontSize: number;
        fontFamily: string;
        color: string;
        letterSpacing: number;
        lineHeight: number;
    };
    onConfigChange: (config: any) => void;
    selectedTextId: string | null;
    onUpdateText?: (id: string, update: Partial<TextAnnotation>) => void;
    onDeleteText?: (id: string) => void;
    onClose: () => void;
}

export const TextToolControls: React.FC<TextToolControlsProps> = ({
    config,
    onConfigChange,
    selectedTextId,
    onUpdateText,
    onDeleteText,
    onClose
}) => {
    return (
        <div className="absolute top-20 right-4 bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 p-4 z-50 w-72 animate-in slide-in-from-right duration-300">
            <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-slate-800 dark:text-white flex items-center gap-2">
                    <Type size={18} className="text-purple-600" />
                    Text Tool
                </h3>
                <button
                    onClick={onClose}
                    className="p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
                >
                    <X size={16} />
                </button>
            </div>

            {/* Font Size */}
            <div className="mb-4">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2 block flex items-center gap-2">
                    <AlignLeft size={14} />
                    Font Size: {config.fontSize}px
                </label>
                <div className="flex items-center gap-2">
                    <button
                        onClick={() => {
                            const newSize = Math.max(8, config.fontSize - 2);
                            onConfigChange({ ...config, fontSize: newSize });
                            if (selectedTextId && onUpdateText) {
                                onUpdateText(selectedTextId, { fontSize: newSize });
                            }
                        }}
                        className="p-2 bg-slate-100 dark:bg-slate-700 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors"
                    >
                        <Minus size={14} />
                    </button>
                    <input
                        type="range"
                        min="8"
                        max="72"
                        value={config.fontSize}
                        onChange={(e) => {
                            const newSize = parseInt(e.target.value);
                            onConfigChange({ ...config, fontSize: newSize });
                            if (selectedTextId && onUpdateText) {
                                onUpdateText(selectedTextId, { fontSize: newSize });
                            }
                        }}
                        className="flex-1 accent-purple-600 h-2 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer"
                    />
                    <button
                        onClick={() => {
                            const newSize = Math.min(72, config.fontSize + 2);
                            onConfigChange({ ...config, fontSize: newSize });
                            if (selectedTextId && onUpdateText) {
                                onUpdateText(selectedTextId, { fontSize: newSize });
                            }
                        }}
                        className="p-2 bg-slate-100 dark:bg-slate-700 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors"
                    >
                        <Plus size={14} />
                    </button>
                </div>
                <div className="flex justify-between text-[10px] text-slate-400 mt-1 px-1">
                    <span>8px</span>
                    <span>72px</span>
                </div>
            </div>

            {/* Letter Spacing */}
            <div className="mb-4">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2 block">
                    Letter Spacing: {config.letterSpacing}px
                </label>
                <input
                    type="range"
                    min="-2"
                    max="10"
                    step="0.5"
                    value={config.letterSpacing}
                    onChange={(e) => {
                        const newSpacing = parseFloat(e.target.value);
                        onConfigChange({ ...config, letterSpacing: newSpacing });
                        if (selectedTextId && onUpdateText) {
                            onUpdateText(selectedTextId, { letterSpacing: newSpacing });
                        }
                    }}
                    className="w-full accent-purple-600 h-2 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                    <span>-2px</span>
                    <span>10px</span>
                </div>
            </div>

            {/* Line Height */}
            <div className="mb-4">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2 block">
                    Line Height: {config.lineHeight.toFixed(1)}
                </label>
                <input
                    type="range"
                    min="1"
                    max="2.5"
                    step="0.1"
                    value={config.lineHeight}
                    onChange={(e) => {
                        const newHeight = parseFloat(e.target.value);
                        onConfigChange({ ...config, lineHeight: newHeight });
                        if (selectedTextId && onUpdateText) {
                            onUpdateText(selectedTextId, { lineHeight: newHeight });
                        }
                    }}
                    className="w-full accent-purple-600 h-2 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                    <span>1.0</span>
                    <span>2.5</span>
                </div>
            </div>

            {/* Font Family */}
            <div className="mb-4">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2 block">
                    Font Family
                </label>
                <select
                    value={config.fontFamily}
                    onChange={(e) => {
                        onConfigChange({ ...config, fontFamily: e.target.value });
                        if (selectedTextId && onUpdateText) {
                            onUpdateText(selectedTextId, { fontFamily: e.target.value });
                        }
                    }}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg text-sm focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition-all"
                >
                    <option value="Helvetica">Helvetica</option>
                    <option value="Arial">Arial</option>
                    <option value="Times New Roman">Times New Roman</option>
                    <option value="Courier">Courier</option>
                    <option value="Georgia">Georgia</option>
                    <option value="Verdana">Verdana</option>
                    <option value="Trebuchet MS">Trebuchet MS</option>
                    <option value="Comic Sans MS">Comic Sans MS</option>
                </select>
            </div>

            {/* Color Picker */}
            <div className="mb-4">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2 block">
                    Text Color
                </label>
                <div className="flex items-center gap-3">
                    <input
                        type="color"
                        value={config.color}
                        onChange={(e) => {
                            onConfigChange({ ...config, color: e.target.value });
                            if (selectedTextId && onUpdateText) {
                                onUpdateText(selectedTextId, { color: e.target.value });
                            }
                        }}
                        className="w-12 h-12 rounded-lg cursor-pointer border-2 border-slate-200 dark:border-slate-600"
                    />
                    <div className="flex-1">
                        <span className="text-xs font-mono text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-700 px-3 py-2 rounded-lg block">
                            {config.color.toUpperCase()}
                        </span>
                    </div>
                </div>

                {/* Color Presets */}
                <div className="grid grid-cols-6 gap-2 mt-3">
                    {['#000000', '#EF4444', '#3B82F6', '#22C55E', '#F59E0B', '#8B5CF6'].map(color => (
                        <button
                            key={color}
                            onClick={() => {
                                onConfigChange({ ...config, color });
                                if (selectedTextId && onUpdateText) {
                                    onUpdateText(selectedTextId, { color });
                                }
                            }}
                            className={`w-8 h-8 rounded-lg border-2 transition-all ${config.color === color
                                    ? 'border-purple-500 scale-110'
                                    : 'border-slate-200 dark:border-slate-600 hover:scale-105'
                                }`}
                            style={{ backgroundColor: color }}
                            title={color}
                        />
                    ))}
                </div>
            </div>

            {/* Delete Button */}
            {selectedTextId && onDeleteText && (
                <button
                    onClick={() => onDeleteText(selectedTextId)}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-rose-600 text-white rounded-lg font-semibold hover:bg-rose-700 transition-all shadow-lg hover:shadow-xl"
                >
                    <Trash2 size={16} />
                    Delete Text
                </button>
            )}

            {/* Instructions */}
            <div className="mt-4 p-3 bg-purple-50 dark:bg-purple-900/20 rounded-lg border border-purple-200 dark:border-purple-800">
                <p className="text-xs text-purple-900 dark:text-purple-200 leading-relaxed">
                    <strong>Tip:</strong> Click on the PDF to place text. Double-click to edit. Drag to move.
                </p>
            </div>
        </div>
    );
};

interface TextAnnotationOverlayProps {
    annotation: TextAnnotation;
    scale: number;
    isSelected: boolean;
    isEditing: boolean;
    onSelect: () => void;
    onEdit: () => void;
    onUpdate: (update: Partial<TextAnnotation>) => void;
    onFinishEdit: () => void;
    onStartDrag: (e: React.MouseEvent) => void;
}

export const TextAnnotationOverlay: React.FC<TextAnnotationOverlayProps> = ({
    annotation,
    scale,
    isSelected,
    isEditing,
    onSelect,
    onEdit,
    onUpdate,
    onFinishEdit,
    onStartDrag
}) => {
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    React.useEffect(() => {
        if (isEditing && textareaRef.current) {
            textareaRef.current.focus();
            textareaRef.current.select();
        }
    }, [isEditing]);

    return (
        <div
            className={`absolute cursor-move group transition-all ${isSelected ? 'ring-2 ring-purple-500 ring-offset-2' : ''
                }`}
            style={{
                left: annotation.x * scale,
                top: annotation.y * scale,
                fontSize: `${annotation.fontSize * scale}px`,
                fontFamily: annotation.fontFamily,
                color: annotation.color,
                letterSpacing: `${annotation.letterSpacing}px`,
                lineHeight: annotation.lineHeight,
                zIndex: isSelected ? 40 : 30
            }}
            onClick={(e) => {
                e.stopPropagation();
                onSelect();
            }}
            onDoubleClick={(e) => {
                e.stopPropagation();
                onEdit();
            }}
            onMouseDown={(e) => {
                if (isEditing) return;
                e.stopPropagation();
                onStartDrag(e);
            }}
        >
            {isEditing ? (
                <textarea
                    ref={textareaRef}
                    value={annotation.text}
                    onChange={(e) => onUpdate({ text: e.target.value })}
                    onBlur={onFinishEdit}
                    onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                            onFinishEdit();
                        }
                        // Allow Enter for new lines
                        e.stopPropagation();
                    }}
                    className="bg-white/95 dark:bg-slate-800/95 border-2 border-purple-500 rounded-lg px-3 py-2 resize-none shadow-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                    style={{
                        fontSize: `${annotation.fontSize * scale}px`,
                        fontFamily: annotation.fontFamily,
                        color: annotation.color,
                        letterSpacing: `${annotation.letterSpacing}px`,
                        lineHeight: annotation.lineHeight,
                        minWidth: '150px',
                        minHeight: '40px'
                    }}
                    rows={Math.max(1, annotation.text.split('\n').length)}
                />
            ) : (
                <>
                    <div className="whitespace-pre-wrap select-none bg-white/10 dark:bg-slate-900/10 px-2 py-1 rounded backdrop-blur-sm">
                        {annotation.text}
                    </div>

                    {isSelected && (
                        <>
                            <div className="absolute -top-10 left-1/2 -translate-x-1/2 bg-purple-600 text-white text-xs px-3 py-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap shadow-lg flex items-center gap-2">
                                <Move size={12} />
                                Double-click to edit • Drag to move
                            </div>

                            {/* Selection Handles */}
                            <div className="absolute -top-2 -left-2 w-3 h-3 bg-purple-500 rounded-full border-2 border-white shadow-lg" />
                            <div className="absolute -top-2 -right-2 w-3 h-3 bg-purple-500 rounded-full border-2 border-white shadow-lg" />
                            <div className="absolute -bottom-2 -left-2 w-3 h-3 bg-purple-500 rounded-full border-2 border-white shadow-lg" />
                            <div className="absolute -bottom-2 -right-2 w-3 h-3 bg-purple-500 rounded-full border-2 border-white shadow-lg" />
                        </>
                    )}
                </>
            )}
        </div>
    );
};

// Example usage component
export const TextAnnotationToolExample: React.FC = () => {
    const [isTextMode, setIsTextMode] = useState(false);
    const [textAnnotations, setTextAnnotations] = useState<TextAnnotation[]>([]);
    const [selectedTextId, setSelectedTextId] = useState<string | null>(null);
    const [editingTextId, setEditingTextId] = useState<string | null>(null);
    const [textConfig, setTextConfig] = useState({
        fontSize: 16,
        fontFamily: 'Helvetica',
        color: '#000000',
        letterSpacing: 0,
        lineHeight: 1.2
    });

    const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
        if (!isTextMode) return;

        const rect = e.currentTarget.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        const newText: TextAnnotation = {
            id: Math.random().toString(36).substr(2, 9),
            x,
            y,
            text: 'Start typing here...',
            ...textConfig
        };

        setTextAnnotations(prev => [...prev, newText]);
        setSelectedTextId(newText.id);
        setEditingTextId(newText.id);
        setIsTextMode(false);
    };

    const updateText = (id: string, update: Partial<TextAnnotation>) => {
        setTextAnnotations(prev => prev.map(t =>
            t.id === id ? { ...t, ...update } : t
        ));
    };

    const deleteText = (id: string) => {
        setTextAnnotations(prev => prev.filter(t => t.id !== id));
        setSelectedTextId(null);
        setEditingTextId(null);
    };

    return (
        <div className="relative w-full h-screen bg-slate-100 dark:bg-slate-900">
            {/* Toolbar */}
            <div className="absolute top-4 left-4 z-50 flex items-center gap-2">
                <button
                    onClick={() => setIsTextMode(!isTextMode)}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl font-semibold transition-all ${isTextMode
                            ? 'bg-purple-600 text-white shadow-lg'
                            : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-purple-50'
                        }`}
                >
                    <Type size={18} />
                    Text Tool
                </button>

                {textAnnotations.length > 0 && (
                    <div className="bg-white dark:bg-slate-800 px-3 py-2 rounded-lg shadow-lg">
                        <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                            {textAnnotations.length} annotation{textAnnotations.length !== 1 ? 's' : ''}
                        </span>
                    </div>
                )}
            </div>

            {/* Canvas */}
            <div
                onClick={handleCanvasClick}
                className={`w-full h-full ${isTextMode ? 'cursor-text' : 'cursor-default'}`}
            >
                {/* Text Annotations */}
                {textAnnotations.map(annotation => (
                    <TextAnnotationOverlay
                        key={annotation.id}
                        annotation={annotation}
                        scale={1}
                        isSelected={selectedTextId === annotation.id}
                        isEditing={editingTextId === annotation.id}
                        onSelect={() => setSelectedTextId(annotation.id)}
                        onEdit={() => setEditingTextId(annotation.id)}
                        onUpdate={(update) => updateText(annotation.id, update)}
                        onFinishEdit={() => setEditingTextId(null)}
                        onStartDrag={(e) => {
                            // Implement drag logic here
                        }}
                    />
                ))}
            </div>

            {/* Controls Panel */}
            {(isTextMode || selectedTextId) && (
                <TextToolControls
                    config={textConfig}
                    onConfigChange={setTextConfig}
                    selectedTextId={selectedTextId}
                    onUpdateText={updateText}
                    onDeleteText={deleteText}
                    onClose={() => {
                        setIsTextMode(false);
                        setSelectedTextId(null);
                    }}
                />
            )}
        </div>
    );
};

export default TextAnnotationToolExample;
