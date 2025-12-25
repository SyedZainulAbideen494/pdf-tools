# OCR Confidence Score Display and Controls

## Changes to implement:

### 1. Add confidence score badge to page thumbnails (after line 196)

```typescript
{page.ocrConfidence !== undefined && (
  <div className={`absolute bottom-2 right-2 text-white text-[9px] px-2 py-0.5 rounded-full font-bold shadow-sm ${
    page.ocrConfidence >= 80 ? 'bg-emerald-600' : 
    page.ocrConfidence >= 60 ? 'bg-amber-500' : 
    'bg-rose-500'
  }`}>
    {page.ocrConfidence.toFixed(0)}%
  </div>
)}
```

### 2. Add OCR Settings Panel (add before the Auto-Correct button, around line 950)

```typescript
{/* OCR Settings Panel */}
<div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700">
  <div className="text-xs font-bold text-slate-600 dark:text-slate-300">OCR Settings:</div>
  
  <div className="flex items-center gap-2">
    <label className="text-[10px] text-slate-500 dark:text-slate-400">Min Confidence:</label>
    <input
      type="number"
      min="0"
      max="100"
      value={ocrMinConfidence}
      onChange={(e) => setOcrMinConfidence(Number(e.target.value))}
      className="w-14 px-2 py-1 text-xs rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white"
    />
    <span className="text-[10px] text-slate-500">%</span>
  </div>
  
  <div className="w-px h-4 bg-slate-300 dark:bg-slate-600"></div>
  
  <div className="flex items-center gap-2">
    <label className="text-[10px] text-slate-500 dark:text-slate-400">Min Improvement:</label>
    <input
      type="number"
      min="0"
      max="100"
      value={ocrMinImprovement}
      onChange={(e) => setOcrMinImprovement(Number(e.target.value))}
      className="w-14 px-2 py-1 text-xs rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-white"
    />
    <span className="text-[10px] text-slate-500">%</span>
  </div>
</div>
```

### 3. Color Coding Legend

- **Green (≥80%)**: Excellent confidence - very reliable
- **Amber (60-79%)**: Good confidence - acceptable
- **Red (<60%)**: Low confidence - questionable

### 4. Translation Keys to Add

```json
"rotate_tool.ocr_settings": "OCR Settings",
"rotate_tool.min_confidence": "Min Confidence",
"rotate_tool.min_improvement": "Min Improvement",
"rotate_tool.confidence_tooltip": "Minimum OCR confidence required to accept a rotation (0-100%)"
"rotate_tool.improvement_tooltip": "Minimum confidence improvement required to change orientation (0-100%)"
```

## Implementation Notes:

1. **Confidence Score Badge**:
   - Shows in bottom-right corner of each page thumbnail
   - Color-coded: Green (80%+), Amber (60-79%), Red (<60%)
   - Only appears after OCR has been run

2. **OCR Settings Controls**:
   - Two number inputs for user control
   - Min Confidence: Default 60%
   - Min Improvement: Default 15%
   - Real-time updates (no need to re-run OCR)

3. **User Workflow**:
   - User can adjust thresholds before running OCR
   - After OCR runs, confidence scores are displayed
   - User can see which pages have low confidence
   - Can adjust settings and re-run if needed
