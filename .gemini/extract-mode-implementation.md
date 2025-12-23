# Extract Steganography Mode - Implementation Summary

## Overview
Added a third tab "Extract" to the Steganography tool that allows users to retrieve hidden data from steganography PDFs.

## Features

### 1. Three-Tab Interface
- **Detect**: Analyze PDFs for suspicious steganography patterns
- **Create**: Hide data within PDF files
- **Extract**: ⭐ NEW - Retrieve hidden data from steganography PDFs

### 2. Extraction Capabilities

**Metadata Extraction:**
- Extracts Producer, Subject, and Keywords from PDF metadata
- Automatically detects and decodes Base64-encoded data in Keywords
- Attempts to decode Base64 in Subject field
- Falls back to plain text if Subject is long but not Base64

**Hidden Text Extraction:**
- Decodes Base64-encoded text from metadata fields
- Displays all decoded hidden messages
- Shows original metadata for reference

**Attachment Extraction:**
- Detects embedded files in PDF
- Lists all attachments with name and size
- Allows individual download of each embedded file
- *Note: Full extraction requires advanced PDF parsing - currently shows detection capability*

### 3. User Interface

**Upload Screen:**
- Green-themed interface (Download icon)
- Clear instructions for uploading steganography PDF
- Single file upload

**Extraction Screen:**
- Shows selected file with size
- "Extract Hidden Data" button with loading state
- Change file option

**Results Screen:**
- Success message with green gradient
- Organized sections for:
  - Metadata (Producer, Subject, Keywords)
  - Hidden Text (decoded Base64 data)
  - Embedded Files (with download buttons)
- "Extract Another" button to reset

**No Data Found:**
- Clear message when no hidden data is detected
- Helpful icon and messaging

### 4. Technical Implementation

**Functions:**
- `handleExtractFileSelected()` - Handles file upload
- `extractSteganography()` - Main extraction logic
- `downloadAttachment()` - Downloads individual embedded files
- `resetExtractMode()` - Resets extraction state

**Extraction Process:**
1. Load PDF with pdf-lib
2. Extract metadata (Title, Subject, Keywords, Producer)
3. Attempt Base64 decoding on Keywords array
4. Attempt Base64 decoding on Subject
5. Check for embedded files in catalog
6. Display all findings

**Base64 Detection:**
```javascript
const base64Pattern = /^[A-Za-z0-9+/]+=*$/;
if (base64Pattern.test(keyword.trim()) && keyword.length > 20) {
    const decoded = atob(keyword.trim());
    hiddenTexts.push(decoded);
}
```

### 5. Translations

Added 20+ translation keys:
- `steg_tool.extract_mode` - "Extract"
- `steg_tool.extract_subtitle` - "Retrieve hidden data from steganography PDFs"
- `steg_tool.upload_extract` - "Upload Steganography PDF"
- `steg_tool.extracting` - "Extracting..."
- `steg_tool.extraction_complete` - "Extraction Complete!"
- `steg_tool.hidden_text_extracted` - "Hidden Text Extracted"
- `steg_tool.attachments_found` - "Embedded Files"
- `steg_tool.no_hidden_data` - "No hidden data found in this PDF"
- And more...

## Complete Workflow Example

### Create → Detect → Extract Cycle

**1. Create Mode:**
```
- Upload carrier PDF
- Select "Metadata Hiding"
- Enter: "This is my secret message"
- Download steganography PDF
```

**2. Detect Mode:**
```
- Upload the steganography PDF
- See HIGH RISK detection
- Findings:
  ✓ Steganography tool signature (HIGH)
  ✓ Base64 in Keywords (HIGH)
  ✓ Hidden text found (HIGH)
```

**3. Extract Mode:**
```
- Upload the same steganography PDF
- Click "Extract Hidden Data"
- Results show:
  ✓ Metadata: Producer = "PDF Gator Steganography Tool"
  ✓ Hidden Text: "This is my secret message"
  ✓ Keywords: [Base64 string]
```

## Privacy & Security

- ✅ All extraction happens locally in browser
- ✅ No server uploads
- ✅ Uses pdf-lib for PDF manipulation
- ✅ Base64 decoding with try-catch for safety
- ✅ Files never leave user's device

## Limitations

1. **Watermark Extraction**: Currently shows placeholder message - actual watermark text extraction requires parsing PDF content streams (complex)
2. **Attachment Extraction**: Detection works, but full file extraction from PDF catalog requires advanced parsing
3. **Encrypted PDFs**: Cannot extract from password-protected PDFs

## Future Enhancements

- Implement full attachment file extraction
- Add watermark text parsing
- Support for encrypted PDFs (with password)
- Export extraction report as JSON
- Batch extraction from multiple files
- LSB (Least Significant Bit) steganography detection
- Image-based steganography detection

## Color Scheme

- **Detect**: Blue/Indigo (Eye icon)
- **Create**: Purple (Lock icon)
- **Extract**: Green/Emerald (Download icon)

Each mode has its own distinct visual identity for easy recognition.
