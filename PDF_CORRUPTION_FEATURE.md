# PDF Corruption Feature Implementation

## Overview
Added a new "Corrupt PDF" tab to the Repair PDF tool that allows users to intentionally corrupt PDF files with various corruption options. This is useful for testing repair tools and understanding PDF structure.

## Files Created

### 1. `services/pdfCorruptionService.ts`
A new service that provides PDF corruption functionality with the following features:

#### Corruption Options (8 types):
1. **Corrupt Header** (Critical) - ❌ **Not Repairable**
   - Changes the PDF header signature from `%PDF-x.y` to an invalid format
   - Most viewers will reject the file immediately
   - *Cannot repair - PDF signature is essential for file recognition*

2. **Corrupt EOF** (Major) - ✅ **Repairable**
   - Corrupts the end-of-file marker (`%%EOF`)
   - Indicates incomplete or truncated file transfer
   - *Repairable - EOF marker can be reconstructed*

3. **Corrupt XRef** (Major) - ✅ **Repairable**
   - Damages the cross-reference table that maps object locations
   - Makes it impossible to locate content
   - *Repairable - XREF table can be rebuilt by scanning objects*

4. **Truncate File** (Critical) - ❌ **Not Repairable**
   - Removes the last 20% of the file content
   - Simulates an interrupted download or transfer
   - *Cannot repair - Lost data cannot be recovered*

5. **Corrupt Objects** (Major) - ⚠️ **Partially Repairable**
   - Corrupts object definitions throughout the file
   - Affects every 3rd object marker
   - *Partially repairable - Depends on which objects are corrupted*

6. **Corrupt Streams** (Minor) - ✅ **Repairable**
   - Damages stream markers that contain compressed content
   - Affects images, fonts, etc.
   - *Repairable - Stream markers can be fixed*

7. **Add Garbage** (Minor) - ✅ **Repairable**
   - Inserts random garbage data at multiple points in the file structure
   - *Repairable - Garbage data is ignored by parsers*

8. **Remove Trailer** (Major) - ⚠️ **Partially Repairable**
   - Removes the trailer dictionary
   - Contains critical document metadata and references
   - *Partially repairable - Trailer can be reconstructed if objects intact*

#### Helper Functions:
- `corruptPdf()` - Main function to corrupt a PDF with selected options
- `getCorruptionDescription()` - Returns description for each corruption type
- `getCorruptionSeverity()` - Returns severity level (Critical/Major/Minor)
- `getCorruptionRepairability()` - Returns repairability status and reason for each corruption type

## Files Modified

### 1. `components/tools/RepairTool.tsx`

#### Changes Made:
1. **Added 'corrupt' tab type** to the existing 'repair' and 'analyze' tabs
2. **Imported corruption service** and Skull icon from lucide-react
3. **Added state management** for corruption options:
   - `corruptionOptions` - Object tracking which corruption types are enabled
   - `corruptingFiles` - Boolean for processing state
   - `corruptedDownloadUrl` - URL for downloading corrupted files

4. **Added `handleCorrupt()` function**:
   - Validates that at least one corruption option is selected
   - Supports both single file and batch processing
   - Creates ZIP file for multiple files
   - Generates download URLs for corrupted files

5. **Updated `reset()` function** to clear corruption state

6. **Updated UI components**:
   - Added "Corrupt Tool" button to tab switchers (both initial and header)
   - Updated ToolInitialHeader to show appropriate title, subtitle, and icon for corrupt tab
   - Updated header section to show Skull icon and rose color theme for corrupt tab
   - Added file uploader title support for corrupt mode

7. **Added Corruption Options UI** (Right Pane):
   - Warning message about intentional file damage
   - Toggle buttons for each corruption option
   - Each option shows:
     * Name (formatted from camelCase)
     * Severity badge (Critical/Major/Minor with color coding)
     * Description of what the corruption does
     * Toggle switch (rose when enabled, gray when disabled)
   - "CORRUPT PDF" action button (rose theme)
   - Download button for corrupted files
   - Error display area

## UI/UX Features

### Color Scheme:
- **Corrupt Tab**: Rose/Red theme (danger colors)
- **Repair Tab**: Indigo theme (primary colors)
- **Analyze Tab**: Indigo theme (primary colors)

### Visual Indicators:
- **Severity Badges**:
  - Critical: Rose background
  - Major: Amber background
  - Minor: Blue background
  
- **Repairability Badges**:
  - ✅ Repairable: Green background (emerald)
  - ❌ Not Repairable: Gray background
  - Shows on hover tooltip with detailed reason
  
- **Repairability Explanations**:
  - Each corruption option shows an italic explanation with 💡 icon
  - Explains why the corruption is or isn't repairable

### Interactive Elements:
- Toggle switches with smooth animations
- Cards that highlight when corruption option is enabled
- Hover effects on buttons
- Loading states with spinner animations

## Workflow

1. **User uploads PDF file(s)** to the Repair tool
2. **Switches to "Corrupt" tab**
3. **Selects corruption options** using toggle switches
4. **Clicks "CORRUPT PDF"** button
5. **Downloads corrupted file(s)**
   - Single file: `corrupted_filename.pdf`
   - Multiple files: `corrupted_files.zip`
6. **Can test repair** by switching to "Repair" tab and processing the corrupted file
7. **Can analyze corruption** by switching to "Analyze" tab to see what was damaged

## Technical Implementation

### Corruption Method:
- Converts PDF binary to text using Latin1 encoding
- Applies text-based replacements and modifications
- Converts back to binary using TextEncoder
- Preserves most of the file structure while introducing specific errors

### Batch Processing:
- Supports multiple files
- Creates ZIP archive for batch downloads
- Error handling for individual file failures

### State Management:
- Separate state for each tab (repair, analyze, corrupt)
- Reset function clears all states
- Download URLs managed independently

## Testing Recommendations

1. **Test each corruption type individually** to understand its effect
2. **Combine multiple corruption types** to create more complex scenarios
3. **Use the Analyze tab** to verify corruption was applied correctly
4. **Use the Repair tab** to test if corruptions can be fixed
5. **Test with different PDF files** (simple, complex, with images, etc.)

## Future Enhancements (Potential)

1. Add preset corruption profiles (e.g., "Light Damage", "Severe Damage")
2. Add ability to specify corruption intensity (percentage of objects to corrupt)
3. Add visual preview of corruption effects
4. Add export/import of corruption configurations
5. Add detailed logging of what was corrupted
6. Add translation keys for all UI text

## Build Status
✅ Build completed successfully with no errors
✅ All TypeScript types properly defined
✅ PWA build included corruption feature
