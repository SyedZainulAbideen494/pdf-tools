/**
 * QUICK REFERENCE: Text Tool Integration
 * Copy these snippets into ViewerTool.tsx
 */

// ============================================================================
// 1. ADD TO IMPORTS (Line ~6)
// ============================================================================
import {
    // ... existing imports
    Type, Plus, Minus as MinusIcon, AlignLeft, Move
} from 'lucide-react';
import { PDFDocument, rgb, StandardFonts } from '@cantoo/pdf-lib';


// ============================================================================
// 2. ADD INTERFACE (After PendingSignature interface, Line ~30)
// ============================================================================
interface TextAnnotation {
    id: string;
    pageIndex: number;
    x: number;
    y: number;
    text: string;
    fontSize: number;
    fontFamily: string;
    color: string;
    letterSpacing: number;
    lineHeight: number;
}


// ============================================================================
// 3. ADD STATE VARIABLES (Around line 1120, after signature state)
// ============================================================================
// Text Annotation State
const [isTextMode, setIsTextMode] = useState(false);
const [textAnnotations, setTextAnnotations] = useState<TextAnnotation[]>([]);
const [selectedTextId, setSelectedTextId] = useState<string | null>(null);
const [editingTextId, setEditingTextId] = useState<string | null>(null);
const [textToolConfig, setTextToolConfig] = useState({
    fontSize: 16,
    fontFamily: 'Helvetica',
    color: '#000000',
    letterSpacing: 0,
    lineHeight: 1.2
});


// ============================================================================
// 4. ADD HANDLERS (After signature handlers, around line 1445)
// ============================================================================
const handleTextClick = (pageIndex: number, x: number, y: number) => {
    if (!isTextMode) return;

    const newText: TextAnnotation = {
        id: Math.random().toString(36).substr(2, 9),
        pageIndex,
        x,
        y,
        text: 'Start typing here...',
        fontSize: textToolConfig.fontSize,
        fontFamily: textToolConfig.fontFamily,
        color: textToolConfig.color,
        letterSpacing: textToolConfig.letterSpacing,
        lineHeight: textToolConfig.lineHeight
    };

    setTextAnnotations(prev => [...prev, newText]);
    setSelectedTextId(newText.id);
    setEditingTextId(newText.id);
    setIsTextMode(false);
};

const updateTextAnnotation = (id: string, update: Partial<TextAnnotation>) => {
    setTextAnnotations(prev => prev.map(text =>
        text.id === id ? { ...text, ...update } : text
    ));
};

const removeTextAnnotation = (id: string) => {
    setTextAnnotations(prev => prev.filter(text => text.id !== id));
    if (selectedTextId === id) setSelectedTextId(null);
    if (editingTextId === id) setEditingTextId(null);
};


// ============================================================================
// 5. ADD TOOLBAR BUTTON (After signing button, around line 1698)
// ============================================================================
<div className="h-4 w-[1px] bg-slate-300 dark:bg-slate-700 mx-1 hidden md:block"></div>

{/* Text Tool Controls */ }
<div className="flex items-center gap-1">
    <button
        onClick={() => {
            setIsTextMode(!isTextMode);
            setIsSigningMode(false);
        }}
        className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all ${isTextMode
            ? 'bg-purple-600 text-white shadow-lg'
            : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
        title="Add Text Annotation"
    >
        <Type size={18} />
        <span className="hidden lg:inline">{t('Text')}</span>
    </button>

    {textAnnotations.length > 0 && (
        <button
            onClick={async () => {
                // Burn text annotations to PDF
                if (!file) return;
                setLoading(true);
                try {
                    const buffer = await file.file.arrayBuffer();
                    const pdfDoc = await PDFDocument.load(buffer);
                    const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);
                    const pdfPages = pdfDoc.getPages();

                    for (const textAnn of textAnnotations) {
                        const page = pdfPages[textAnn.pageIndex];
                        const { height } = page.getSize();
                        const r = parseInt(textAnn.color.slice(1, 3), 16) / 255;
                        const g = parseInt(textAnn.color.slice(3, 5), 16) / 255;
                        const b = parseInt(textAnn.color.slice(5, 7), 16) / 255;

                        const lines = textAnn.text.split('\n');
                        lines.forEach((line, index) => {
                            page.drawText(line, {
                                x: textAnn.x,
                                y: height - textAnn.y - (index * textAnn.fontSize * textAnn.lineHeight),
                                size: textAnn.fontSize,
                                font: helvetica,
                                color: rgb(r, g, b)
                            });
                        });
                    }

                    const pdfBytes = await pdfDoc.save();
                    const blob = new Blob([pdfBytes], { type: 'application/pdf' });
                    const url = URL.createObjectURL(blob);
                    const link = document.createElement('a');
                    link.href = url;
                    link.download = `annotated_${file.name}`;
                    link.click();
                    URL.revokeObjectURL(url);

                    setTextAnnotations([]);
                } catch (e) {
                    console.error(e);
                    alert('Failed to save text annotations');
                } finally {
                    setLoading(false);
                }
            }}
            className="flex items-center gap-2 px-3 py-2 bg-green-600 text-white rounded-lg text-sm font-semibold hover:bg-green-700 transition-colors"
            title="Save Text to PDF"
        >
            <Download size={16} />
            <span className="hidden lg:inline">{t('Save')}</span>
        </button>
    )}
</div>


// ============================================================================
// 6. ADD CONTROL PANEL (After toolbar, around line 1800)
// ============================================================================
{/* Text Controls Panel */ }
{
    (isTextMode || selectedTextId) && (
        <div className="absolute top-20 right-4 bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 p-4 z-50 w-72">
            <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-slate-800 dark:text-white flex items-center gap-2">
                    <Type size={18} className="text-purple-600" />
                    {t('Text Tool')}
                </h3>
                <button
                    onClick={() => {
                        setIsTextMode(false);
                        setSelectedTextId(null);
                    }}
                    className="p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg"
                >
                    <X size={16} />
                </button>
            </div>

            {/* Font Size */}
            <div className="mb-3">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1 block">
                    {t('Font Size')}: {textToolConfig.fontSize}px
                </label>
                <div className="flex items-center gap-2">
                    <button
                        onClick={() => setTextToolConfig(prev => ({ ...prev, fontSize: Math.max(8, prev.fontSize - 2) }))}
                        className="p-2 bg-slate-100 dark:bg-slate-700 rounded-lg hover:bg-slate-200"
                    >
                        <MinusIcon size={14} />
                    </button>
                    <input
                        type="range"
                        min="8"
                        max="72"
                        value={textToolConfig.fontSize}
                        onChange={(e) => {
                            const newSize = parseInt(e.target.value);
                            setTextToolConfig(prev => ({ ...prev, fontSize: newSize }));
                            if (selectedTextId) updateTextAnnotation(selectedTextId, { fontSize: newSize });
                        }}
                        className="flex-1 accent-purple-600"
                    />
                    <button
                        onClick={() => setTextToolConfig(prev => ({ ...prev, fontSize: Math.min(72, prev.fontSize + 2) }))}
                        className="p-2 bg-slate-100 dark:bg-slate-700 rounded-lg hover:bg-slate-200"
                    >
                        <Plus size={14} />
                    </button>
                </div>
            </div>

            {/* Letter Spacing */}
            <div className="mb-3">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1 block">
                    {t('Letter Spacing')}: {textToolConfig.letterSpacing}px
                </label>
                <input
                    type="range"
                    min="-2"
                    max="10"
                    step="0.5"
                    value={textToolConfig.letterSpacing}
                    onChange={(e) => {
                        const newSpacing = parseFloat(e.target.value);
                        setTextToolConfig(prev => ({ ...prev, letterSpacing: newSpacing }));
                        if (selectedTextId) updateTextAnnotation(selectedTextId, { letterSpacing: newSpacing });
                    }}
                    className="w-full accent-purple-600"
                />
            </div>

            {/* Color */}
            <div className="mb-3">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1 block">
                    {t('Color')}
                </label>
                <input
                    type="color"
                    value={textToolConfig.color}
                    onChange={(e) => {
                        setTextToolConfig(prev => ({ ...prev, color: e.target.value }));
                        if (selectedTextId) updateTextAnnotation(selectedTextId, { color: e.target.value });
                    }}
                    className="w-full h-10 rounded-lg cursor-pointer"
                />
            </div>

            {selectedTextId && (
                <button
                    onClick={() => removeTextAnnotation(selectedTextId)}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-rose-600 text-white rounded-lg font-semibold hover:bg-rose-700"
                >
                    <Trash2 size={16} />
                    {t('Delete')}
                </button>
            )}
        </div>
    )
}


// ============================================================================
// 7. UPDATE PdfPage CALLS (Around line 1900-2000)
// ============================================================================
// Find all <PdfPage> components and add these props:
<PdfPage
    // ... existing props
    isTextMode={isTextMode}
    textAnnotations={textAnnotations}
    onTextClick={handleTextClick}
    onUpdateText={updateTextAnnotation}
    onRemoveText={removeTextAnnotation}
    selectedTextId={selectedTextId}
    onSelectText={setSelectedTextId}
/>


// ============================================================================
// 8. UPDATE PdfPageProps INTERFACE (Around line 45)
// ============================================================================
interface PdfPageProps {
    // ... existing props
    // Text annotation props
    isTextMode?: boolean;
    textAnnotations?: TextAnnotation[];
    onTextClick?: (pageIndex: number, x: number, y: number) => void;
    onUpdateText?: (id: string, update: Partial<TextAnnotation>) => void;
    onRemoveText?: (id: string) => void;
    selectedTextId?: string | null;
    onSelectText?: (id: string | null) => void;
}


// ============================================================================
// 9. UPDATE PdfPage DESTRUCTURING (Around line 70)
// ============================================================================
const PdfPage = React.forwardRef<HTMLDivElement, PdfPageProps>(({
    page, scale, rotation, pageIndex, isSigningMode, isNightMode, signatureData, pendingSignatures,
    onPageClick, onUpdatePending, onRemovePending, isReaderMode, searchResults,
    // Add these:
    isTextMode, textAnnotations = [], onTextClick, onUpdateText, onRemoveText, selectedTextId, onSelectText
}, ref) => {


    // ============================================================================
    // 10. ADD TEXT RENDERING IN PdfPage (After signature overlays, around line 310)
    // ============================================================================
    {/* Text Annotations */ }
    {
        textAnnotations?.filter(t => t.pageIndex === pageIndex).map(textAnn => {
            const isSelected = selectedTextId === textAnn.id;

            return (
                <div
                    key={textAnn.id}
                    className={`absolute cursor-move group ${isSelected ? 'ring-2 ring-purple-500' : ''}`}
                    style={{
                        left: textAnn.x * scale,
                        top: textAnn.y * scale,
                        fontSize: `${textAnn.fontSize * scale}px`,
                        fontFamily: textAnn.fontFamily,
                        color: textAnn.color,
                        letterSpacing: `${textAnn.letterSpacing}px`,
                        lineHeight: textAnn.lineHeight,
                        zIndex: 30
                    }}
                    onClick={(e) => {
                        e.stopPropagation();
                        onSelectText?.(textAnn.id);
                    }}
                    onDoubleClick={(e) => {
                        e.stopPropagation();
                        const newText = prompt('Edit text:', textAnn.text);
                        if (newText !== null) onUpdateText?.(textAnn.id, { text: newText });
                    }}
                >
                    <div className="whitespace-pre-wrap select-none bg-white/10 px-2 py-1 rounded">
                        {textAnn.text}
                    </div>
                    {isSelected && (
                        <div className="absolute -top-8 left-0 bg-purple-600 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100">
                            Double-click to edit
                        </div>
                    )}
                </div>
            );
        })
    }


    // ============================================================================
    // 11. UPDATE handleClick IN PdfPage (Around line 159)
    // ============================================================================
    const handleClick = (e: React.MouseEvent) => {
        if (isTextMode && onTextClick) {
            const rect = canvasRef.current?.getBoundingClientRect();
            if (!rect) return;
            const x = (e.clientX - rect.left) / scale;
            const y = (e.clientY - rect.top) / scale;
            onTextClick(pageIndex, x, y);
            return;
        }

        if (!isSigningMode || !canvasRef.current || !page) return;
        // ... rest of existing code
    };


    // ============================================================================
    // DONE! Your text tool is now integrated.
    // ============================================================================
});
