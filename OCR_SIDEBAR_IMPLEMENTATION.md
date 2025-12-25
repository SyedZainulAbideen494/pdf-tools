# OCR Settings Sidebar Implementation Guide

## Changes Required

### 1. Remove Old OCR Settings Panel from Toolbar (Lines 976-1015)

**DELETE** the entire OCR Settings Panel div from the toolbar.

### 2. Add OCR Settings Button to Toolbar (Replace deleted section)

```typescript
<button
  onClick={() => setOcrSettingsOpen(!ocrSettingsOpen)}
  className="px-4 py-2 rounded-xl bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 hover:bg-purple-200 dark:hover:bg-purple-900/50 transition-colors flex items-center gap-2 border border-purple-300 dark:border-purple-700"
  title="Configure OCR Settings"
>
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
  </svg>
  <span className="hidden sm:inline">OCR Settings</span>
</button>
```

### 3. Update Auto-Correct Button Tooltip (Line ~1018-1022)

Replace the `title` attribute with comprehensive tooltip:

```typescript
<button
  onClick={handleAutoCorrect}
  disabled={ocrProcessing || processing}
  className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white transition-colors flex items-center gap-2 border border-purple-700 disabled:opacity-50 disabled:cursor-not-allowed"
  title={`⚠️ OCR AUTO-CORRECTION WARNING

This tool uses Optical Character Recognition (OCR) to detect text orientation and automatically rotate pages.

IMPORTANT LIMITATIONS:
• OCR is based on text recognition patterns
• Results may not be 100% accurate
• Works best with clear, typed text
• May struggle with handwriting or low-quality scans

CURRENT SETTINGS:
• Min Confidence: ${ocrMinConfidence}% (how confident OCR must be)
• Min Improvement: ${ocrMinImprovement}% (how much better new orientation must be)

⚠️ ALWAYS REVIEW MANUALLY:
Please check all pages after auto-correction to ensure correct orientation before saving.

Click the settings button to adjust thresholds.`}
>
```

### 4. Add OCR Settings Sidebar (Add at the end of the main return, before the final closing tags)

See the complete sidebar component in `.gemini/ocr_sidebar_component.tsx`

Add this AFTER the main content div but BEFORE the final closing tags of the component.

## Features of the New Sidebar

### Visual Design
- **Right-side sliding panel** (320px wide)
- **Dark overlay** when open (click to close)
- **Smooth transitions** and modern styling
- **Responsive** to dark mode

### Settings Controls

#### 1. Minimum Confidence Slider
- **Range**: 0-100%
- **Default**: 60%
- **Visual indicator**: Large number display
- **Color-coded guide**:
  - Green dot: 80-100% (Very Conservative)
  - Amber dot: 60-79% (Balanced)
  - Red dot: 0-59% (Aggressive)
- **Description**: "How confident OCR must be to accept a rotation"

#### 2. Minimum Improvement Slider
- **Range**: 0-50%
- **Default**: 15%
- **Visual indicator**: Large number display
- **Description**: "How much better the new orientation must be"

### Quick Presets
Three preset buttons for common scenarios:

1. **Aggressive** (50% confidence, 10% improvement)
   - More changes
   - Higher risk of errors
   - Good for clearly wrong orientations

2. **Balanced** (60% confidence, 15% improvement) - DEFAULT
   - Moderate changes
   - Good balance
   - Recommended for most cases

3. **Conservative** (80% confidence, 20% improvement)
   - Fewer changes
   - Lower risk of errors
   - Good for mostly-correct documents

### Information Panels

#### Warning Box (Amber)
```
⚠️ Important Notice
OCR auto-correction is based on text recognition and may not be 
perfect. Always review pages manually before saving.
```

#### How It Works Box (Blue)
```
How It Works
• OCR tests each page in all 4 rotations
• Measures text recognition confidence (0-100%)
• Only changes if new orientation is significantly better
• Shows confidence scores on each page
• Green border indicates auto-corrected pages
```

## User Experience Flow

### 1. Open Settings
- Click "OCR Settings" button in toolbar
- Sidebar slides in from right
- Dark overlay appears

### 2. Adjust Settings
- Use sliders to adjust thresholds
- OR click preset buttons
- See visual feedback immediately

### 3. Close Settings
- Click X button
- Click dark overlay
- Settings are saved automatically

### 4. Run OCR
- Hover over "Auto-Correct (OCR)" button
- Read comprehensive tooltip
- Click to run with current settings

### 5. Review Results
- See confidence scores on pages
- Check auto-corrected pages (green border)
- Manually adjust if needed

## Benefits

### ✅ Better Organization
- Settings in dedicated sidebar (not cluttering toolbar)
- More space for detailed explanations
- Cleaner toolbar layout

### ✅ Improved Usability
- Sliders are easier to use than number inputs
- Visual feedback with large numbers
- Quick presets for common scenarios

### ✅ Better Information
- Comprehensive tooltip on OCR button
- Detailed explanations in sidebar
- Warning and info boxes

### ✅ Professional Look
- Modern sliding panel design
- Smooth animations
- Consistent with app design

## Implementation Checklist

- [ ] Add `ocrSettingsOpen` state variable
- [ ] Remove old OCR settings panel from toolbar
- [ ] Add OCR Settings button to toolbar
- [ ] Update Auto-Correct button tooltip
- [ ] Add OCR Settings Sidebar component
- [ ] Test slider functionality
- [ ] Test preset buttons
- [ ] Test open/close animations
- [ ] Test in dark mode
- [ ] Build and verify

## Testing Scenarios

1. **Open/Close Sidebar**
   - Click settings button → sidebar opens
   - Click overlay → sidebar closes
   - Click X button → sidebar closes

2. **Adjust Sliders**
   - Move confidence slider → value updates
   - Move improvement slider → value updates
   - Values reflected in tooltip

3. **Use Presets**
   - Click "Aggressive" → values change to 50/10
   - Click "Balanced" → values change to 60/15
   - Click "Conservative" → values change to 80/20

4. **Run OCR**
   - Hover button → see full tooltip with current settings
   - Run OCR → uses current slider values
   - Results match expectations

## Summary

This implementation provides:
- ✅ Comprehensive tooltip on OCR button
- ✅ Sliders instead of number inputs
- ✅ Dedicated right sidebar for settings
- ✅ Visual guides and presets
- ✅ Warning and information panels
- ✅ Professional, modern design

All user requests have been addressed!
