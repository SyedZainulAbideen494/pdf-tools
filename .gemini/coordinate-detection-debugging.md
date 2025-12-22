# Debugging Coordinate Detection Issues

## Current Issue
Vision Mode is enabled and converting PDFs to images, but the AI is detecting **0 fields** even though form fields exist.

## Debugging Steps

### Step 1: Check Console Logs (Enhanced in Latest Build)

After running the analysis, check browser console for these new detailed logs:

```
🔍 Raw AI vision response for [filename]:
✅ Extracted from markdown code block
📦 Parsed JSON: [...]
✨ Extracted X field(s): [...]
```

### Look for These Patterns:

#### ✅ **Success Pattern:**
```
🔍 Raw AI vision response for name-change-affidavit.pdf: ```json
[
  {"label":"Name","x":120,"y":200,"fontSize":12,"width":200},
  {"label":"Date","x":450,"y":200,"fontSize":12,"width":100}
]
```
✅ Extracted from markdown code block
📦 Parsed JSON: [Array(2)]
✨ Extracted 2 field(s): [...]
```

#### ❌ **Problem Pattern 1 - AI Refuses:**
```
🔍 Raw AI vision response: "I cannot analyze this image as it appears to be a form..."
⚠️ No JSON array found in response
✨ Extracted 0 field(s): []
```

#### ❌ **Problem Pattern 2 - Parse Error:**
```
🔍 Raw AI vision response: "Here are the fields: ..."
❌ Failed to parse vision response
Parse error details: SyntaxError: Unexpected token...
```

#### ❌ **Problem Pattern 3 - Empty Array:**
```
🔍 Raw AI vision response: ```json
[]
```
✅ Extracted from markdown code block 
📦 Parsed JSON: []
✨ Extracted 0 field(s): []
```

### Step 2: Verify Vision Mode Settings

Check that:
- [ ] Vision Mode toggle is **ON** (should be blue/indigo)
- [ ] API Key is valid
- [ ] Selected model supports vision (has 👁️ icon or "supportsVision: true")

**Models that DO support vision:**
- ⭐ GPT-4o (BEST)
- Claude 3.5 Sonnet
- Gemini 1.5 Pro/Flash
- GPT-4 Turbo

**Models that DON'T support vision:**
- ❌ Llama 3.1 70B
- ❌ Llama 3.2 3B
- ❌ Qwen 2 7B
- ❌ Phi-3 Medium

### Step 3: Check PDF Image Quality

The vision analysis depends on clean PDF-to-image conversion. Check:

1. **Image Dimensions**: Look for this log:
   ```
   The image dimensions are: 595px wide x 842px tall
   ```
   - Should not be "unknown"
   - A4 pages are typically ~595x842px

2. **Image Data**: Verify the image was created:
   ```
   Converting name-change-affidavit.pdf to image for vision analysis...
   ```

### Step 4: Test with Different PDFs

Try these types:
- Simple form with clear labels and lines
- Form with checkboxes
- Form with underscores for blank fields
- Form with dotted lines

### Step 5: Test with Different Models

If GPT-4o returns 0 fields, try:
1. **Claude 3.5 Sonnet** - Often better at document analysis
2. **Gemini 1.5 Flash** - Fast and good for simple forms

## Common Issues & Solutions

### Issue: "Detected 0 fields" but fields clearly exist

**Possible Causes:**
1. **AI Model Limitation**: Some forms are too complex or low contrast
2. **Image Quality**: PDF renders poorly as image
3. **No Clear Boundaries**: Fields have no visible boxes/lines

**Solutions:**
- Try a different AI model
- Manually convert PDF to high-res image and check quality
- Use text-only mode (disable Vision) and manually map fields

### Issue: Vision API returns error

**Check for:**
```
Vision API Error for [filename]: {"error": {...}}
```

**Common errors:**
- `context_length_exceeded`: Image too large (reduce PDF page size)
- `insufficient_quota`: API key has no credits
- `model_not_found`: Model doesn't support vision

### Issue: Parse error even with valid JSON

**Debug:**
1. Copy the raw response from console
2. Paste into JSON validator (jsonlint.com)
3. Check for invisible characters or encoding issues

## Workarounds

### Workaround 1: Manual Coordinate Entry

If AI can't detect coordinates, you can:
1. Let AI analyze in text-only mode (Vision OFF)
2. It will detect field names
3. After filling, open in Viewer & Signer tool
4. Manually place text annotations at correct positions

### Workaround 2: Create Interactive PDF

Use Adobe Acrobat or similar to:
1. Add form fields to the PDF
2. Upload the interactive version
3. No vision analysis needed!

### Workaround 3: Pre-process PDF

If PDF image quality is poor:
1. Print PDF to virtual printer at higher DPI
2. Use the new high-quality version
3. Vision detection should improve

## Testing Recommendations

### Quick Test
1. Upload a very simple form (e.g., contact form with Name, Email, Phone)
2. Enable Vision Mode
3. Select GPT-4o
4. Analyze
5. Check console for detailed logs

### If That Works
- Your setup is correct
- The specific PDF might be the issue
- Try different PDFs

### If That Doesn't Work
- Check API key validity
- Verify model supports vision
- Check network errors in browser DevTools

## Reporting Issues

If debugging doesn't resolve it, please provide:
1. **Console logs** (all 🔍 📦 ✨ messages)
2. **PDF sample** (if shareable)
3. **Model used**
4. **Browser** and **version**

## Future Improvements

We're planning to add:
- **Image preview**: See what the AI "sees"
- **Confidence scores**: AI tells you how sure it is
- **Manual override**: Draw boxes on PDF yourself
- **Template library**: Save coordinates for common forms
