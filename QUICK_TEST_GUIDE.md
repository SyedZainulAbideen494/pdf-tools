# Quick Test Guide - Steganography Fix

## ✅ All Fixes Verified and Applied!

### What Was Fixed:
1. ✓ Detection now scans ALL pages (not just first 10)
2. ✓ Extraction now scans ALL pages (not just page 1)
3. ✓ Enhanced logging with [Detection] and [Extraction] prefixes
4. ✓ Alternative font size detection (transform[0] and transform[3])
5. ✓ Multi-page watermark collection and display
6. ✓ Better error handling and debugging output

---

## 🚀 Quick Test (Recommended)

### Option 1: Standalone Test Page (No Build Required)

**File:** `test-steganography.html`

**Steps:**
1. Double-click `test-steganography.html` (it should open in your browser)
2. Click "Choose File" and select `public/stego_zaf11 (2).pdf`
3. Click "🔍 Detect Steganography"
4. Click "📤 Extract Hidden Data"
5. Watch the console log for detailed output

**What to Expect:**
- Console will show page-by-page analysis
- Should detect 1 embedded file
- Should show any invisible watermarks found
- Results will display in the green box below

---

## 🔍 Test in Full Application

### Option 2: Run the Full App

```powershell
npm run dev
```

Then:
1. Navigate to "Detect Steganography" tool
2. Open browser DevTools (F12) → Console tab
3. Upload `public/stego_zaf11 (2).pdf`

**Detection Mode:**
- Watch for `[Detection]` messages in console
- Should show "Checking X pages for hidden text..."
- Will display findings in the UI

**Extraction Mode:**
- Switch to "Extract" tab
- Upload the same PDF
- Click "Extract"
- Watch for `[Extraction]` messages in console
- Results will show extracted data

---

## 📊 Expected Console Output

### Detection:
```
[Detection] Checking 117 pages for hidden text...
[Detection] Page 1: 245 text items
[Detection] Small text found on page 1: fontSize=0.5, text="..."
[Detection] ✓ Hidden text detected on page 1: [...]
[Detection] Total pages with hidden text: 1
```

### Extraction:
```
[Extraction] Checking 117 pages for invisible watermarks...
[Extraction] Page 1: 245 text items
[Extraction] Small text on page 1: fontSize=0.5, text="..."
[Extraction] ✓ Watermarks found on page 1: 1 items
[Extraction] ✓ Total watermarks extracted from 1 pages
```

---

## 🐛 Debugging Tips

### If you don't see console logs:
1. Make sure DevTools is open (F12)
2. Switch to "Console" tab
3. Clear console and try again
4. Check if console is filtered (should show "All levels")

### If detection/extraction seems slow:
- This is normal! Scanning all pages takes time
- For 117-page PDF: expect 5-10 seconds
- Watch console for progress

### If no watermarks are found:
1. Check if the PDF actually has invisible watermarks
2. Verify font size threshold (currently < 1.5)
3. Watermarks must be text-based (not images)
4. Check console for any errors

---

## 📝 Test Results Checklist

Use this to verify the fix is working:

- [ ] Console shows `[Detection]` messages
- [ ] Console shows page count: "Checking X pages..."
- [ ] Detection scans all pages (not just 10)
- [ ] Console shows `[Extraction]` messages
- [ ] Extraction scans all pages (not just 1)
- [ ] Embedded files are detected (should find 1)
- [ ] Watermarks are extracted if present
- [ ] Results display in UI
- [ ] No errors in console

---

## 🎯 Quick Verification

Run this command to verify all fixes are in place:

```powershell
node verify-fixes.cjs
```

Should show:
```
✓ All fixes are in place!
```

---

## 📚 Full Documentation

See `STEGANOGRAPHY_FIX.md` for:
- Detailed technical changes
- Troubleshooting guide
- Performance notes
- Advanced testing methods

---

## ⚡ TL;DR

**Fastest test:**
1. Open `test-steganography.html` in browser
2. Load `public/stego_zaf11 (2).pdf`
3. Click both buttons and watch console

**Done!** ✓
