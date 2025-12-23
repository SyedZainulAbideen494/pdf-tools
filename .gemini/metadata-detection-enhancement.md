# Enhanced Metadata Steganography Detection

## Improvements Made

The metadata detection has been significantly enhanced to detect steganography created by our own tool and other common steganography techniques.

### New Detection Capabilities

1. **Steganography Tool Signature Detection**
   - Detects "PDF Gator Steganography Tool" in Producer field
   - Also catches generic "Steganography" or "Stego" keywords
   - **Severity**: HIGH

2. **Base64-Encoded Data in Keywords**
   - Identifies Base64 patterns in Keywords field
   - Attempts to decode and verify hidden text
   - Reports length of decoded hidden text
   - **Severity**: HIGH (if decoded successfully), MEDIUM (if pattern detected)

3. **Base64-Encoded Data in Subject**
   - Detects Base64 patterns in Subject field
   - **Severity**: HIGH

4. **Unusually Long Subject Field**
   - Flags Subject fields longer than 200 characters
   - **Severity**: MEDIUM

5. **High Entropy Detection**
   - Analyzes character distribution in metadata fields
   - Detects encoded data by measuring unique character ratio
   - Flags fields with >70% unique characters and >100 chars
   - **Severity**: MEDIUM

6. **Enhanced Existing Checks**
   - Very long metadata values (>500 chars) - **Severity**: MEDIUM
   - Binary data in any metadata field - **Severity**: HIGH

### Detection Examples

**Our Metadata Hiding Method:**
```javascript
pdfDoc.setSubject(hiddenText);
pdfDoc.setKeywords([btoa(hiddenText)]);
pdfDoc.setProducer('PDF Gator Steganography Tool');
```

**Will be detected as:**
- ✅ "Steganography tool signature detected in Producer field" (HIGH)
- ✅ "Base64-encoded data detected in Keywords field" (MEDIUM→HIGH)
- ✅ "Hidden text found in Keywords (X characters)" (HIGH)
- ✅ "Base64-encoded data detected in Subject field" (if Subject is Base64)

### Severity Levels

- **LOW**: Minor anomalies, unlikely to be steganography
- **MEDIUM**: Suspicious patterns that warrant investigation
- **HIGH**: Strong indicators of steganography or hidden data

### Overall Risk Calculation

The tool now uses dynamic severity from metadata checks:
- 2+ HIGH findings = HIGH RISK
- 1 HIGH + 2+ MEDIUM findings = HIGH RISK
- 1 HIGH or 2+ MEDIUM findings = MEDIUM RISK
- Everything else = LOW RISK

## Testing

To test the enhanced detection:

1. **Create Mode**: Create a PDF with metadata hiding
   - Upload a carrier PDF
   - Select "Metadata Hiding"
   - Enter some hidden text
   - Download the steganography PDF

2. **Detect Mode**: Analyze the created PDF
   - Switch to Detect tab
   - Upload the steganography PDF
   - Should detect:
     - Producer signature (HIGH)
     - Base64 in Keywords (HIGH)
     - Hidden text decoded (HIGH)
   - Overall Risk: **HIGH**

## Technical Details

- Uses regex pattern `/^[A-Za-z0-9+/]+=*$/` to detect Base64
- Attempts `atob()` decoding to verify Base64 validity
- Calculates entropy using `Set` to count unique characters
- Returns severity level along with detection results
- Semicolon-separated details for better readability
