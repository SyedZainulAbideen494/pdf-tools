# PDF Password System - Owner vs User Password

## Overview
PDF encryption supports two types of passwords with different access levels:

1. **Owner Password** - Full access, can remove all restrictions
2. **User Password** - Limited access, restrictions apply

## How It Works

### When Protecting a PDF

When you protect a PDF, you can set:
- **User Password** (Required) - Password to open the document
- **Owner Password** (Optional) - Password for full administrative access

**Example:**
```
User Password: "user123"
Owner Password: "admin456"
Permissions: 
  - Printing: Disabled
  - Copying: Disabled
  - Modifying: Disabled
```

### Opening a Protected PDF

**With User Password ("user123"):**
- ✅ Can open and view the PDF
- ❌ Cannot print (if disabled)
- ❌ Cannot copy text (if disabled)
- ❌ Cannot modify content (if disabled)
- ❌ Cannot remove password protection

**With Owner Password ("admin456"):**
- ✅ Can open and view the PDF
- ✅ Can print (regardless of restrictions)
- ✅ Can copy text (regardless of restrictions)
- ✅ Can modify content (regardless of restrictions)
- ✅ **Can remove password protection**

## Unlocking/Unprotecting PDFs

### Current Implementation

The `unprotectPdf` function accepts **either** password:
- Owner password (recommended) ✅
- User password (works but has limitations) ⚠️

**How it works:**
1. Accepts the password (owner or user)
2. Uses `pdfjs-dist` to decrypt the PDF
3. Rasterizes all pages to images (200 DPI)
4. Creates a new PDF without encryption
5. Returns the unprotected PDF

### Why Owner Password is Recommended

**Using Owner Password:**
- ✅ **Complete unprotection** - All restrictions removed
- ✅ **Full access** - Can modify, print, copy without limits
- ✅ **True unlock** - PDF is fully accessible

**Using User Password:**
- ⚠️ **Partial unprotection** - Some restrictions may remain
- ⚠️ **Limited access** - Original restrictions may still apply
- ⚠️ **Not ideal** - May not achieve complete unlock

### Technical Details

**Current Method (Rasterization):**
```typescript
export const unprotectPdf = async (file: File, password?: string): Promise<Uint8Array> => {
  // 1. Load encrypted PDF with password
  const loadingTask = pdfjsLib.getDocument({
    data: arrayBuffer,
    password: password  // Works with both owner and user password
  });
  
  const pdfDoc = await loadingTask.promise;
  
  // 2. Create new PDF
  const mergedPdf = await PDFDocument.create();
  
  // 3. Rasterize each page (converts to image)
  for (let i = 1; i <= pdfDoc.numPages; i++) {
    const page = await pdfDoc.getPage(i);
    // Render to canvas at 200 DPI
    // Convert to JPEG
    // Add to new PDF
  }
  
  // 4. Save without encryption
  return mergedPdf.save();
};
```

**Pros:**
- ✅ Works with both owner and user passwords
- ✅ Completely removes all encryption
- ✅ No restrictions in output PDF
- ✅ Bypasses all security

**Cons:**
- ❌ Loses text selectability (becomes image)
- ❌ Increases file size significantly
- ❌ Loses searchability
- ❌ Loses copy/paste functionality
- ❌ Quality degradation (200 DPI vs vector)

## Alternative Approach (Not Currently Implemented)

For better quality unprotection, we could use `pdf-lib` directly:

```typescript
// This would preserve original PDF quality
const pdfDoc = await PDFDocument.load(arrayBuffer, {
  password: ownerPassword,  // MUST be owner password
  ignoreEncryption: false
});

// Simply save without encryption
const unprotectedBytes = await pdfDoc.save();
```

**Pros:**
- ✅ Preserves original PDF quality
- ✅ Maintains text selectability
- ✅ Keeps file size small
- ✅ Preserves all PDF features

**Cons:**
- ❌ **Requires owner password** (won't work with user password)
- ❌ May not work with all encryption types
- ❌ Less reliable for heavily encrypted PDFs

## User Interface

### Current UI

**Unlock Section:**
```
┌─────────────────────────────────────────┐
│ Unlock PDF                              │
│ Remove password protection and          │
│ restrictions from your PDF.             │
└─────────────────────────────────────────┘

Password (Required)
┌─────────────────────────────────────────┐
│ Enter owner or user password...    [👁] │
└─────────────────────────────────────────┘

🔑 Tip: Use the owner password for complete
   unprotection. User password may retain
   some restrictions.
```

### Recommendations Shown to User

1. **Owner password is recommended** - Clearly stated in tooltip
2. **Either password works** - But owner is better
3. **Explanation provided** - User understands the difference

## Best Practices

### For Users

**When Protecting:**
1. Always set a strong user password
2. Set a different (stronger) owner password
3. Keep owner password secret and secure
4. Share only user password with recipients

**When Unlocking:**
1. Use owner password if available
2. User password works but may have limitations
3. Understand that rasterization occurs (quality loss)

### For Developers

**Current Implementation:**
- ✅ Accepts both passwords
- ✅ Warns users about owner password preference
- ✅ Uses rasterization for reliability
- ✅ Works with all PDF types

**Future Improvements:**
1. Add option to choose unlock method:
   - "Quick Unlock" (pdf-lib, requires owner password)
   - "Full Unlock" (rasterization, works with any password)
2. Detect which password type was provided
3. Automatically choose best method
4. Preserve quality when possible

## Password Behavior Summary

| Scenario | User Password | Owner Password |
|----------|--------------|----------------|
| **Open PDF** | ✅ Yes | ✅ Yes |
| **View Content** | ✅ Yes | ✅ Yes |
| **Print (if disabled)** | ❌ No | ✅ Yes |
| **Copy (if disabled)** | ❌ No | ✅ Yes |
| **Modify (if disabled)** | ❌ No | ✅ Yes |
| **Remove Protection** | ❌ No | ✅ Yes |
| **Unlock in Tool** | ⚠️ Works (rasterized) | ✅ Best (rasterized) |

## Conclusion

**Current Status:**
- The unlock function accepts **both** owner and user passwords
- **Owner password is recommended** for best results
- UI clearly communicates this to users
- Rasterization ensures reliable unlocking but with quality trade-offs

**Recommendation:**
- Always use the **owner password** when unlocking PDFs
- This ensures complete removal of all restrictions
- Provides the best possible outcome for unprotection

The current implementation prioritizes **reliability** (works with any password) over **quality** (rasterization). This is a reasonable trade-off for a general-purpose tool, as it ensures users can always unlock their PDFs regardless of which password they have.
