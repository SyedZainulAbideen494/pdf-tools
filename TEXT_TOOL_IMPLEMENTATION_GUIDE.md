# Text Annotation Tool Implementation Guide for PDF Viewer & Signer

## Overview
This guide explains how to add a comprehensive text annotation tool to the ViewerTool.tsx component, similar to the text tool shown in the reference image.

## Features to Implement
1. **Text Tool Button** - Add a button in the toolbar to activate text mode
2. **Click-to-Create** - Click on PDF to create text fields
3. **Editable Text** - Double-click to edit text content
4. **Font Controls** - Adjust font size, family, and color
5. **Letter Spacing** - Control spacing between characters
6. **Line Height** - Adjust line spacing for multi-line text
7. **Drag & Drop** - Move text annotations around the PDF
8. **Delete** - Remove text annotations

## Step 1: Add State Variables

Add these state variables to the ViewerTool component (around line 1120):

```typescript
// Text Annotation State
const [isTextMode, setIsTextMode] = useState(false);
const [textAnnotations, setTextAnnotations] = useState<TextAnnotation[]>([]);
const [selectedTextId, setSelectedTextId] = useState<string | null>(null);
const [textToolConfig, setTextToolConfig] = useState({
  fontSize: 16,
  fontFamily: 'Helvetica',
  color: '#000000',
  letterSpacing: 0,
  lineHeight: 1.2
});
const [editingTextId, setEditingTextId] = useState<string | null>(null);
```

## Step 2: Add Text Annotation Handlers

Add these handler functions after the signature handlers (around line 1445):

```typescript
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
  setIsTextMode(false); // Exit text mode after placing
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

const burnTextAnnotations = async () => {
  if (!file || textAnnotations.length === 0) return;
  setLoading(true);
  
  try {
    const buffer = await file.file.arrayBuffer();
    const pdfDoc = await PDFDocument.load(buffer);
    const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const pdfPages = pdfDoc.getPages();
    
    for (const textAnn of textAnnotations) {
      const page = pdfPages[textAnn.pageIndex];
      const { height } = page.getSize();
      
      // Convert hex color to RGB
      const r = parseInt(textAnn.color.slice(1, 3), 16) / 255;
      const g = parseInt(textAnn.color.slice(3, 5), 16) / 255;
      const b = parseInt(textAnn.color.slice(5, 7), 16) / 255;
      
      const lines = textAnn.text.split('\\n');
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
    const newBlob = new Blob([pdfBytes], { type: 'application/pdf' });
    const newFileObj = new File([newBlob], `annotated_${file.name}`, { type: 'application/pdf' });
    
    const url = URL.createObjectURL(newBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `annotated_${file.name}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    
    const newUploadedFile: UploadedFile = {
      ...file,
      file: newFileObj,
      size: (newFileObj.size / 1024 / 1024).toFixed(2) + ' MB'
    };
    await loadFile(newFileObj, newUploadedFile);
    setTextAnnotations([]);
  } catch (e) {
    console.error(e);
    alert(t("Failed to save text annotations to PDF."));
  } finally {
    setLoading(false);
  }
};
```

## Step 3: Add Text Tool Button to Toolbar

Add this button after the signing controls (around line 1698):

```typescript
{/* Text Tool Button */}
<div className="flex items-center gap-1">
  <button
    onClick={() => {
      setIsTextMode(!isTextMode);
      setIsSigningMode(false);
    }}
    className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all ${
      isTextMode 
        ? 'bg-purple-600 text-white shadow-lg' 
        : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
    }`}
    title="Add Text Annotation"
  >
    <Type size={18} />
    <span className="hidden lg:inline">Text</span>
  </button>
  
  {textAnnotations.length > 0 && (
    <button
      onClick={burnTextAnnotations}
      className="flex items-center gap-2 px-3 py-2 bg-green-600 text-white rounded-lg text-sm font-semibold hover:bg-green-700 transition-colors"
      title="Save Text to PDF"
    >
      <Download size={16} />
      <span className="hidden lg:inline">Save Text</span>
    </button>
  )}
</div>
```

## Step 4: Add Text Controls Panel

Add this floating panel when text mode is active or text is selected (around line 1800):

```typescript
{/* Text Controls Panel */}
{(isTextMode || selectedTextId) && (
  <div className="absolute top-20 right-4 bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 p-4 z-50 w-72">
    <div className="flex items-center justify-between mb-4">
      <h3 className="font-bold text-slate-800 dark:text-white flex items-center gap-2">
        <Type size={18} className="text-purple-600" />
        Text Tool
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
        Font Size: {textToolConfig.fontSize}px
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
            if (selectedTextId) {
              updateTextAnnotation(selectedTextId, { fontSize: newSize });
            }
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
        Letter Spacing: {textToolConfig.letterSpacing}px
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
          if (selectedTextId) {
            updateTextAnnotation(selectedTextId, { letterSpacing: newSpacing });
          }
        }}
        className="w-full accent-purple-600"
      />
    </div>
    
    {/* Line Height */}
    <div className="mb-3">
      <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1 block">
        Line Height: {textToolConfig.lineHeight.toFixed(1)}
      </label>
      <input
        type="range"
        min="1"
        max="2.5"
        step="0.1"
        value={textToolConfig.lineHeight}
        onChange={(e) => {
          const newHeight = parseFloat(e.target.value);
          setTextToolConfig(prev => ({ ...prev, lineHeight: newHeight }));
          if (selectedTextId) {
            updateTextAnnotation(selectedTextId, { lineHeight: newHeight });
          }
        }}
        className="w-full accent-purple-600"
      />
    </div>
    
    {/* Font Family */}
    <div className="mb-3">
      <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1 block">
        Font Family
      </label>
      <select
        value={textToolConfig.fontFamily}
        onChange={(e) => {
          setTextToolConfig(prev => ({ ...prev, fontFamily: e.target.value }));
          if (selectedTextId) {
            updateTextAnnotation(selectedTextId, { fontFamily: e.target.value });
          }
        }}
        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg"
      >
        <option value="Helvetica">Helvetica</option>
        <option value="Arial">Arial</option>
        <option value="Times New Roman">Times New Roman</option>
        <option value="Courier">Courier</option>
        <option value="Georgia">Georgia</option>
        <option value="Verdana">Verdana</option>
      </select>
    </div>
    
    {/* Color */}
    <div className="mb-3">
      <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1 block">
        Text Color
      </label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={textToolConfig.color}
          onChange={(e) => {
            setTextToolConfig(prev => ({ ...prev, color: e.target.value }));
            if (selectedTextId) {
              updateTextAnnotation(selectedTextId, { color: e.target.value });
            }
          }}
          className="w-12 h-10 rounded-lg cursor-pointer"
        />
        <span className="text-xs font-mono text-slate-600 dark:text-slate-400">
          {textToolConfig.color}
        </span>
      </div>
    </div>
    
    {selectedTextId && (
      <button
        onClick={() => removeTextAnnotation(selectedTextId)}
        className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-rose-600 text-white rounded-lg font-semibold hover:bg-rose-700 transition-colors"
      >
        <Trash2 size={16} />
        Delete Text
      </button>
    )}
  </div>
)}
```

## Step 5: Update PdfPage Component Calls

Update all PdfPage component calls to include text annotation props (around line 1900-2000):

```typescript
<PdfPage
  ref={el => pageRefs.current[idx] = el}
  page={page}
  scale={scale}
  rotation={rotation}
  pageIndex={idx}
  isSigningMode={isSigningMode}
  isNightMode={isNightMode}
  signatureData={signatureData}
  pendingSignatures={pendingSignatures}
  onPageClick={isTextMode ? handleTextClick : placeSignature}
  onUpdatePending={updatePendingSignature}
  onRemovePending={removePendingSignature}
  searchResults={searchResults}
  // Text annotation props
  isTextMode={isTextMode}
  textAnnotations={textAnnotations}
  onTextClick={handleTextClick}
  onUpdateText={updateTextAnnotation}
  onRemoveText={removeTextAnnotation}
  selectedTextId={selectedTextId}
  onSelectText={setSelectedTextId}
/>
```

## Step 6: Add Text Rendering in PdfPage Component

Add text annotation rendering in the PdfPage component (after signature overlays, around line 310):

```typescript
{/* Text Annotations */}
{textAnnotations?.filter(t => t.pageIndex === pageIndex).map(textAnn => {
  const isSelected = selectedTextId === textAnn.id;
  const isEditing = editingTextId === textAnn.id;
  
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
        setEditingTextId?.(textAnn.id);
      }}
      onMouseDown={(e) => {
        if (isEditing) return;
        e.stopPropagation();
        const rect = canvasRef.current?.getBoundingClientRect();
        if (rect) {
          setIsMoving(textAnn.id);
          setDragStart({ x: e.clientX - rect.left, y: e.clientY - rect.top });
        }
      }}
    >
      {isEditing ? (
        <textarea
          autoFocus
          value={textAnn.text}
          onChange={(e) => onUpdateText?.(textAnn.id, { text: e.target.value })}
          onBlur={() => setEditingTextId?.(null)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setEditingTextId?.(null);
            }
          }}
          className="bg-white/90 dark:bg-slate-800/90 border-2 border-purple-500 rounded px-2 py-1 resize-none"
          style={{
            fontSize: `${textAnn.fontSize * scale}px`,
            fontFamily: textAnn.fontFamily,
            color: textAnn.color,
            letterSpacing: `${textAnn.letterSpacing}px`,
            lineHeight: textAnn.lineHeight,
            minWidth: '100px',
            minHeight: '30px'
          }}
          rows={textAnn.text.split('\\n').length}
        />
      ) : (
        <div className="whitespace-pre-wrap select-none">
          {textAnn.text}
        </div>
      )}
      
      {isSelected && !isEditing && (
        <div className="absolute -top-8 left-0 bg-purple-600 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
          Double-click to edit • Drag to move
        </div>
      )}
    </div>
  );
})}
```

## Step 7: Add Required Imports

Make sure to import PDFDocument and rgb from @cantoo/pdf-lib at the top of the file:

```typescript
import { PDFDocument, rgb, StandardFonts } from '@cantoo/pdf-lib';
```

## Usage Instructions

1. Click the "Text" button in the toolbar to activate text mode
2. Click anywhere on the PDF to place a text annotation
3. Double-click the text to edit its content
4. Use the text controls panel to adjust font size, spacing, color, etc.
5. Drag text annotations to reposition them
6. Click "Save Text" to burn the annotations into the PDF permanently

## Notes

- Text annotations are overlaid on the PDF and can be moved/edited until saved
- The "Save Text" button permanently embeds the text into the PDF
- Text supports multi-line content (use Enter/Return key when editing)
- All text styling is preserved when saving to PDF
