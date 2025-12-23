# ✅ Steganography Fix - Testing Checklist

## Pre-Test Verification

Run this command first:
```powershell
node verify-fixes.cjs
```

Expected output:
```
✓ All fixes are in place!
```

---

## 🧪 Test 1: Standalone HTML Test (RECOMMENDED)

### Steps:
1. [ ] Open `test-steganography.html` in browser
2. [ ] Click "Choose File"
3. [ ] Select `public/stego_zaf11 (2).pdf`
4. [ ] Click "🔍 Detect Steganography"
5. [ ] Click "📤 Extract Hidden Data"

### Expected Results:

#### Console Log Should Show:
- [ ] `[Detection] Checking 117 pages for hidden text...`
- [ ] `[Detection] Page 1: XXX text items`
- [ ] Progress through all pages (1-117)
- [ ] `[Detection] Total pages with hidden text: X`
- [ ] `[Extraction] Checking 117 pages for invisible watermarks...`
- [ ] `[Extraction] Page 1: XXX text items`
- [ ] Progress through all pages (1-117)

#### Results Section Should Show:
- [ ] "Findings:" section appears
- [ ] "✓ Found 1 embedded file(s)" (or similar)
- [ ] Any invisible watermarks found
- [ ] Extracted data displayed

### ❌ If Test Fails:
- Check browser console for errors
- Verify PDF.js loaded (check for 404 errors)
- Try a different browser
- Check `STEGANOGRAPHY_FIX.md` troubleshooting section

---

## 🧪 Test 2: Full Application Test

### Steps:
1. [ ] Run `npm run dev`
2. [ ] Open browser to localhost
3. [ ] Navigate to "Detect Steganography" tool
4. [ ] Open DevTools (F12) → Console tab
5. [ ] Switch to "Detect" mode
6. [ ] Upload `public/stego_zaf11 (2).pdf`

### Expected Results:

#### Detection Mode:
- [ ] Console shows `[Detection] Checking X pages...`
- [ ] Console shows page-by-page progress
- [ ] Findings displayed in UI
- [ ] Risk level shown (low/medium/high)
- [ ] Download report button appears

#### Extraction Mode:
7. [ ] Switch to "Extract" tab
8. [ ] Upload same PDF
9. [ ] Click "Extract" button

Expected:
- [ ] Console shows `[Extraction] Checking X pages...`
- [ ] Console shows page-by-page progress
- [ ] Extracted data displayed in UI
- [ ] Download buttons for attachments (if any)

### ❌ If Test Fails:
- Check for TypeScript errors in terminal
- Verify npm packages installed
- Clear browser cache
- Check `QUICK_TEST_GUIDE.md`

---

## 🧪 Test 3: Pattern Matching Test

### Steps:
```powershell
node test-stego.cjs
```

### Expected Results:
- [ ] `✓ Test PDF found`
- [ ] `Embedded Files: 1` (or more)
- [ ] `Total streams found: 117`
- [ ] No errors

### ❌ If Test Fails:
- Verify test PDF exists at `public/stego_zaf11 (2).pdf`
- Check file permissions
- Try different PDF

---

## 📊 Success Criteria

### Minimum Requirements:
- [ ] All 6 fixes verified by `verify-fixes.cjs`
- [ ] Detection scans all pages (not just 10)
- [ ] Extraction scans all pages (not just 1)
- [ ] Console logs show `[Detection]` and `[Extraction]` prefixes
- [ ] No JavaScript errors in console
- [ ] Results display in UI

### Bonus Points:
- [ ] Embedded files detected correctly
- [ ] Invisible watermarks found (if present)
- [ ] Metadata extracted correctly
- [ ] Performance acceptable (<10 seconds for 117 pages)

---

## 🐛 Common Issues & Solutions

### Issue: "No watermarks found"
**Possible Causes:**
- PDF doesn't have invisible watermarks
- Font size threshold too strict
- Watermarks are images (not text)

**Solution:**
- Check console for "Small text found" messages
- Try different PDF with known watermarks
- Adjust threshold in code (currently < 1.5)

### Issue: "Slow performance"
**Possible Causes:**
- Large PDF (many pages)
- Slow computer
- Browser throttling

**Solution:**
- This is normal for 100+ page PDFs
- Wait 5-10 seconds
- Consider adding progress indicator

### Issue: "Console logs not showing"
**Possible Causes:**
- DevTools not open
- Console filtered
- Wrong tab

**Solution:**
- Press F12 to open DevTools
- Click "Console" tab
- Set filter to "All levels"
- Refresh page and try again

### Issue: "PDF.js worker error"
**Possible Causes:**
- CDN blocked
- Wrong version
- CORS issue

**Solution:**
- Check network tab for 404s
- Verify internet connection
- Try different browser

---

## 📝 Test Report Template

```
Date: _______________
Tester: _______________

Test 1: Standalone HTML
Status: [ ] PASS [ ] FAIL
Notes: _______________________________

Test 2: Full Application
Status: [ ] PASS [ ] FAIL
Notes: _______________________________

Test 3: Pattern Matching
Status: [ ] PASS [ ] FAIL
Notes: _______________________________

Overall Status: [ ] PASS [ ] FAIL

Issues Found:
_______________________________________
_______________________________________

Recommendations:
_______________________________________
_______________________________________
```

---

## 🎯 Quick Reference

### Files to Test With:
- `public/stego_zaf11 (2).pdf` (9.2 MB, 117 pages)

### Test Pages:
- `test-steganography.html` (standalone)
- `http://localhost:5173` (full app)

### Verification Commands:
```powershell
node verify-fixes.cjs    # Verify fixes applied
node test-stego.cjs      # Basic pattern test
```

### Documentation:
- `SUMMARY.md` - Complete overview
- `STEGANOGRAPHY_FIX.md` - Technical details
- `QUICK_TEST_GUIDE.md` - Quick reference

---

## ✅ Final Checklist

Before marking as complete:
- [ ] All verification tests pass
- [ ] Standalone HTML test works
- [ ] Full app test works
- [ ] Console logs are clear and helpful
- [ ] No errors in browser console
- [ ] Documentation reviewed
- [ ] Test report completed

**Sign-off:** _______________  **Date:** _______________

---

## 🚀 Next Steps After Testing

If all tests pass:
1. [ ] Commit changes to git
2. [ ] Update changelog
3. [ ] Deploy to production
4. [ ] Monitor for issues

If tests fail:
1. [ ] Review error messages
2. [ ] Check troubleshooting guide
3. [ ] Fix issues
4. [ ] Re-run tests
