# OCR Auto-Correction Feature for Rotate Tool

## Overview
Added intelligent OCR-based auto-correction to the Rotate PDF tool that automatically detects and corrects page orientation and mirror state for optimal readability.

## Features

### 1. **Automatic Orientation Detection**
- Uses Tesseract.js OCR engine to analyze text on each page
- Tests all 4 rotation angles (0°, 90°, 180°, 270°)
- Selects the orientation with the highest OCR confidence score

### 2. **Mirror Detection**
- Detects if pages are horizontally flipped (mirrored)
- Tests both normal and mirrored states for each rotation
- Automatically corrects mirrored text for proper readability

### 3. **Works with Flattened PDFs**
- Analyzes the visual content of pages using OCR
- Works even when PDF text layers are flattened or embedded as images
- Language support: English (can be extended to other languages)

## How It Works

1. **User clicks "Auto-Correct (OCR)" button** in the toolbar
2. **For each page:**
   - Converts the page preview to an image
   - Tests 8 configurations (4 rotations × 2 mirror states)
   - Runs OCR on each configuration
   - Selects the configuration with highest text recognition confidence
3. **Applies corrections** to all pages automatically
4. **User can review** and manually adjust if needed before saving

## Technical Implementation

### Dependencies
- `tesseract.js` - OCR engine for text recognition
- Runs entirely in the browser (client-side)
- No server uploads required

### Algorithm
```typescript
For each page:
  For each rotation (0°, 90°, 180°, 270°):
    For each mirror state (normal, flipped):
      1. Create temporary canvas with transformation
      2. Run OCR to get confidence score
      3. Track best configuration
  Apply configuration with highest confidence
```

### Performance
- Processing time: ~2-5 seconds per page
- Shows loading indicator during analysis
- Processes pages sequentially to avoid memory issues

## UI Components

### Button Location
- Located in the main toolbar between rotation controls and zoom controls
- Purple color to distinguish from other actions
- Shows "Analyzing..." with spinner during processing

### Visual Feedback
- Button disabled during processing
- Loading spinner animation
- Button text changes to show progress

## Translation Keys Added

```json
{
  "rotate_tool.auto_correct": "Auto-Correct (OCR)",
  "rotate_tool.analyzing": "Analyzing..."
}
```

## Use Cases

1. **Scanned Documents**: Automatically fix orientation of scanned pages
2. **Mixed Orientations**: Correct documents with pages in different orientations
3. **Mirrored Content**: Fix accidentally mirrored or reversed pages
4. **Batch Processing**: Correct multiple pages at once

## Limitations

- Currently supports English language only
- Processing time increases with page count
- Requires clear, readable text for best results
- Very low-quality scans may not be detected accurately

## Future Enhancements

- Multi-language support (add more Tesseract language packs)
- Parallel processing for faster batch operations
- Confidence threshold settings
- Preview before applying corrections
- Selective page correction (only correct selected pages)

## Files Modified

1. `components/tools/RotateTool.tsx`
   - Added Tesseract.js import
   - Added `handleAutoCorrect` function
   - Added `ocrProcessing` state
   - Added Auto-Correct button to toolbar
   - Added `noTransition` flag to PageItem interface

2. `public/locales/en/translation.json`
   - Added translation keys for OCR feature

3. `package.json`
   - Added `tesseract.js` dependency

## Testing Recommendations

1. Test with various PDF types:
   - Scanned documents
   - Rotated pages
   - Mirrored pages
   - Mixed orientation documents

2. Verify performance:
   - Single page processing
   - Multi-page documents (10+ pages)
   - Large file sizes

3. Edge cases:
   - Pages with minimal text
   - Non-English text (should gracefully fail)
   - Already correctly oriented pages
