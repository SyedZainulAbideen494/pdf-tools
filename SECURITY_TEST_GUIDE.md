# Quick Test Guide - PDF Security Fix

## Issue Fixed
The PDF protection was not asking for a password when opening the protected PDF file.

## Root Cause
The previous implementation was trying to pass encryption options to the `save()` method, but `@cantoo/pdf-lib` requires calling the `encrypt()` method **before** `save()`.

## Correct Implementation
```typescript
// 1. Load PDF
const pdfDoc = await PDFDocument.load(arrayBuffer);

// 2. Apply encryption (BEFORE save)
pdfDoc.encrypt({
  userPassword: 'user123',
  ownerPassword: 'owner456',
  permissions: {
    printing: false,
    copying: false,
    modifying: false
  }
});

// 3. Save encrypted PDF
const bytes = await pdfDoc.save();
```

## Testing Steps

### Test 1: Password Protection
1. Go to http://localhost:3000/
2. Navigate to "Protect & Unlock PDF"
3. Click "Protect PDF" tab
4. Upload a PDF file
5. Enter a user password (e.g., "test123")
6. Click "Protect PDF"
7. Download the protected file
8. **Expected Result:** When you open the downloaded PDF, it should ask for the password

### Test 2: Permission Restrictions

#### Test Printing Disabled
1. Upload a PDF
2. Set user password: "test123"
3. **Uncheck "Allow Printing"**
4. Keep other permissions checked
5. Protect and download
6. Open in Adobe Reader/Preview with password
7. **Expected Result:** Print option should be grayed out/disabled

#### Test Copying Disabled
1. Upload a PDF
2. Set user password: "test123"
3. **Uncheck "Allow Copying"**
4. Keep other permissions checked
5. Protect and download
6. Open in Adobe Reader/Preview with password
7. **Expected Result:** Cannot select or copy text from the PDF

#### Test Modifying Disabled
1. Upload a PDF
2. Set user password: "test123"
3. **Uncheck "Allow Modifying"**
4. Keep other permissions checked
5. Protect and download
6. Open in Adobe Reader/Preview with password
7. **Expected Result:** Cannot edit, add annotations, or modify the document

### Test 3: Batch Mode
1. Upload 3-5 PDF files at once
2. Set user password: "batch123"
3. Configure permissions as desired
4. Click "Protect PDF"
5. Watch each file process with status indicators
6. Download all files
7. **Expected Result:** All files should ask for password and respect permissions

### Test 4: Owner vs User Password
1. Upload a PDF
2. Set user password: "user123"
3. Set owner password: "owner456"
4. Disable all permissions
5. Protect and download
6. **Test A:** Open with user password → Should have restrictions
7. **Test B:** Open with owner password → Should have full access (no restrictions)

## Verification Checklist

- [ ] Protected PDF asks for password when opening
- [ ] Correct password allows opening the file
- [ ] Incorrect password is rejected
- [ ] Print restriction is enforced
- [ ] Copy restriction is enforced
- [ ] Modify restriction is enforced
- [ ] Batch mode processes multiple files
- [ ] Individual file status tracking works
- [ ] Download all functionality works
- [ ] Owner password grants full access
- [ ] User password respects restrictions

## PDF Readers for Testing

**Recommended:**
- Adobe Acrobat Reader (most strict enforcement)
- Preview (macOS)
- Edge PDF Viewer (Windows)

**Note:** Some PDF readers may not fully enforce all restrictions. Adobe Acrobat Reader is the most reliable for testing permission enforcement.

## Common Issues

### Issue: PDF opens without asking for password
**Solution:** Make sure you're setting a `userPassword` in the encryption config. If only `ownerPassword` is set, some readers may open the file without prompting.

### Issue: Permissions not enforced
**Solution:** Test with Adobe Acrobat Reader, as some PDF viewers don't fully respect PDF permissions.

### Issue: Cannot open protected PDF at all
**Solution:** Check that the password was entered correctly. Try opening with the owner password if you set one.

## Code Changes Summary

**File:** `services/pdfService.ts`
- Changed from passing encryption options to `save()` 
- Now calls `pdfDoc.encrypt()` before `save()`
- Uses proper `SecurityOptions` interface

**Result:** PDF encryption now works correctly with password protection and permission enforcement.
