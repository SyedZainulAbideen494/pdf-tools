# OCR Rotation Fix Options

## Problem
The 90-degree rotation is not helping because the OCR is detecting the wrong orientation. The page appears rotated 90° but the text is still sideways.

## Solutions Implemented

### ✅ **Solution 1: Improved OSD Detection (RECOMMENDED)**
**Status:** Just implemented

The OCR now uses Tesseract's **OSD (Orientation and Script Detection)** mode which directly detects the correct rotation angle instead of testing all 4 orientations.

**How it works:**
1. First tries OSD mode to detect rotation (0°, 90°, 180°, 270°)
2. If OSD fails or has low confidence, falls back to testing all orientations
3. Uses improved heuristics that combine confidence score AND text length

**To use:**
1. Open the PDF in the Rotate Tool
2. Click the **Preview** button on the page
3. Click the **Auto-Correct** (wand icon) button in the preview modal
4. The OCR will now detect the correct orientation more accurately

### 🔧 **Solution 2: Manual Rotation Controls**
**Status:** Already available

If auto-detection still fails, you can manually rotate:

**In Preview Modal:**
- **Rotate Clockwise** button (↻)
- **Rotate Counter-Clockwise** button (↺)
- Try all 4 angles: 0°, 90°, 180°, 270°

**Quick tip:** If the text appears sideways after 90° rotation, try:
- **270°** (or -90°) - rotate 3 times clockwise, or once counter-clockwise
- **180°** - if the text is upside down

### ⚙️ **Solution 3: Adjust OCR Quality Settings**
**Status:** Available in settings

If detection is still poor:

1. Open **OCR Settings** (gear icon)
2. Increase **OCR Quality** to 2.5x or 3.0x (higher = better detection but slower)
3. Try **Aggressive Preprocessing** mode
4. Run auto-correct again

### 📊 **Solution 4: Check Console Logs**
**Status:** Now available

Open browser console (F12) to see detailed OCR results:
- OSD detection confidence
- Confidence scores for each rotation tested
- Text length detected for each orientation

This helps diagnose why a particular rotation was chosen.

## Troubleshooting

### Issue: "Page already correctly oriented" message
**Cause:** OCR thinks current orientation is best
**Fix:** 
- Manually rotate to test other angles
- Increase OCR Quality setting
- Check if the PDF has actual text (not just images)

### Issue: OCR detects wrong rotation
**Cause:** Low-quality scan, complex layout, or vertical text
**Fix:**
- Increase OCR Quality to 3.0x
- Use manual rotation controls
- Try preprocessing: Normal vs Aggressive

### Issue: Sideways text after 90° rotation
**Cause:** Need to rotate the opposite direction
**Fix:**
- Use **270°** rotation instead (or rotate counter-clockwise)
- Or rotate **180°** if upside down

## Technical Details

### OSD Mode
- **Page Segmentation Mode 0:** OSD only
- Returns: `orientation` (angle) and `orientation_conf` (quality)
- Confidence > 1.0 is considered reliable

### Fallback Mode
- **Page Segmentation Mode 1:** Automatic with OSD
- Tests all 8 orientations (4 rotations × 2 mirror states)
- Scoring: `(confidence × 0.7) + (textLength × 0.3)`
- Minimum confidence: 20%

### Preprocessing
- **Normal:** Contrast adjustment + light sharpening
- **Aggressive:** High contrast + strong sharpening + noise reduction
- Applied before OCR to improve text detection

## Next Steps

1. **Test the new OSD detection** on your problematic PDF
2. **Check console logs** to see what rotation angles are detected
3. **Adjust OCR quality** if needed
4. **Report back** with results so we can fine-tune further

---

**Implementation Date:** 2026-01-04
**File Modified:** `src/components/tools/RotateTool.tsx`
**Lines Changed:** 519-684 (handleAutoCorrectPage function)
