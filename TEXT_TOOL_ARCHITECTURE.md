# Text Annotation Tool - Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────┐
│                          PDF VIEWER & SIGNER                             │
│                         (ViewerTool.tsx)                                 │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                    ┌───────────────┴───────────────┐
                    │                               │
         ┌──────────▼──────────┐         ┌─────────▼──────────┐
         │   SIGNATURE TOOL    │         │    TEXT TOOL       │
         │   (Existing)        │         │    (New)           │
         └─────────────────────┘         └────────────────────┘
                                                   │
                    ┌──────────────────────────────┼──────────────────────────────┐
                    │                              │                              │
         ┌──────────▼──────────┐      ┌───────────▼───────────┐      ┌──────────▼──────────┐
         │   STATE MANAGEMENT  │      │   UI COMPONENTS       │      │   PDF OPERATIONS    │
         └─────────────────────┘      └───────────────────────┘      └─────────────────────┘
                    │                              │                              │
         ┌──────────┴──────────┐      ┌───────────┴───────────┐      ┌──────────┴──────────┐
         │                     │      │                       │      │                     │
    ┌────▼────┐          ┌────▼────┐ │  ┌─────────────┐     │      │  ┌──────────────┐  │
    │ isText  │          │  text   │ │  │   Toolbar   │     │      │  │   Create     │  │
    │  Mode   │          │Annota-  │ │  │   Button    │     │      │  │   Text       │  │
    └─────────┘          │ tions[] │ │  └─────────────┘     │      │  └──────────────┘  │
                         └─────────┘ │                       │      │                     │
    ┌─────────┐          ┌─────────┐ │  ┌─────────────┐     │      │  ┌──────────────┐  │
    │selected │          │ editing │ │  │   Control   │     │      │  │    Edit      │  │
    │ TextId  │          │ TextId  │ │  │    Panel    │     │      │  │    Text      │  │
    └─────────┘          └─────────┘ │  └─────────────┘     │      │  └──────────────┘  │
                                     │                       │      │                     │
    ┌─────────┐                      │  ┌─────────────┐     │      │  ┌──────────────┐  │
    │  text   │                      │  │    Text     │     │      │  │    Move      │  │
    │ Tool    │                      │  │  Overlays   │     │      │  │    Text      │  │
    │ Config  │                      │  └─────────────┘     │      │  └──────────────┘  │
    └─────────┘                      │                       │      │                     │
                                     │  ┌─────────────┐     │      │  ┌──────────────┐  │
                                     │  │  Selection  │     │      │  │   Delete     │  │
                                     │  │  Handles    │     │      │  │   Text       │  │
                                     │  └─────────────┘     │      │  └──────────────┘  │
                                     │                       │      │                     │
                                     │  ┌─────────────┐     │      │  ┌──────────────┐  │
                                     │  │  Tooltips   │     │      │  │  Save to     │  │
                                     │  │             │     │      │  │    PDF       │  │
                                     │  └─────────────┘     │      │  └──────────────┘  │
                                     └───────────────────────┘      └─────────────────────┘


┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                                  DATA FLOW                                               │
└─────────────────────────────────────────────────────────────────────────────────────────┘

1. TEXT CREATION FLOW
   ┌──────────┐    ┌──────────┐    ┌──────────┐    ┌──────────┐    ┌──────────┐
   │  Click   │───▶│  isText  │───▶│  Click   │───▶│  Create  │───▶│   Add    │
   │  "Text"  │    │Mode=true │    │   PDF    │    │TextAnno- │    │   to     │
   │  Button  │    │          │    │          │    │ tation   │    │  Array   │
   └──────────┘    └──────────┘    └──────────┘    └──────────┘    └──────────┘

2. TEXT EDITING FLOW
   ┌──────────┐    ┌──────────┐    ┌──────────┐    ┌──────────┐    ┌──────────┐
   │  Double  │───▶│ editing  │───▶│   Show   │───▶│   Type   │───▶│  Update  │
   │  Click   │    │ TextId   │    │ Textarea │    │  Changes │    │  Array   │
   │   Text   │    │  = id    │    │          │    │          │    │          │
   └──────────┘    └──────────┘    └──────────┘    └──────────┘    └──────────┘

3. TEXT STYLING FLOW
   ┌──────────┐    ┌──────────┐    ┌──────────┐    ┌──────────┐
   │  Select  │───▶│ selected │───▶│  Adjust  │───▶│  Update  │
   │   Text   │    │ TextId   │    │ Controls │    │  Style   │
   │          │    │  = id    │    │          │    │          │
   └──────────┘    └──────────┘    └──────────┘    └──────────┘

4. TEXT SAVING FLOW
   ┌──────────┐    ┌──────────┐    ┌──────────┐    ┌──────────┐    ┌──────────┐
   │  Click   │───▶│   Load   │───▶│   Draw   │───▶│   Save   │───▶│ Download │
   │  "Save"  │    │   PDF    │    │   Text   │    │   PDF    │    │   File   │
   │          │    │          │    │          │    │          │    │          │
   └──────────┘    └──────────┘    └──────────┘    └──────────┘    └──────────┘


┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                              COMPONENT HIERARCHY                                         │
└─────────────────────────────────────────────────────────────────────────────────────────┘

ViewerTool
│
├─ Toolbar
│  ├─ Zoom Controls
│  ├─ Page Navigation
│  ├─ Signature Button
│  ├─ Text Button ◄── NEW
│  └─ Save Text Button ◄── NEW
│
├─ Text Control Panel ◄── NEW
│  ├─ Font Size Slider
│  ├─ Letter Spacing Slider
│  ├─ Line Height Slider
│  ├─ Font Family Dropdown
│  ├─ Color Picker
│  └─ Delete Button
│
├─ Sidebar
│  ├─ Thumbnails
│  └─ Outline
│
└─ PDF Viewport
   └─ PdfPage (for each page)
      ├─ Canvas (PDF rendering)
      ├─ Search Highlights
      ├─ Signature Overlays
      └─ Text Overlays ◄── NEW
         ├─ Text Display
         ├─ Text Editor (when editing)
         ├─ Selection Handles
         └─ Tooltips


┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                              STATE STRUCTURE                                             │
└─────────────────────────────────────────────────────────────────────────────────────────┘

ViewerTool State:
{
  // Existing state
  file: UploadedFile | null,
  pdfDoc: any,
  pages: any[],
  scale: number,
  rotation: number,
  isSigningMode: boolean,
  signatureData: string | null,
  pendingSignatures: PendingSignature[],
  
  // New text annotation state
  isTextMode: boolean,                    ◄── Is text tool active?
  textAnnotations: TextAnnotation[],      ◄── All text annotations
  selectedTextId: string | null,          ◄── Currently selected text
  editingTextId: string | null,           ◄── Currently editing text
  textToolConfig: {                       ◄── Default config for new text
    fontSize: number,
    fontFamily: string,
    color: string,
    letterSpacing: number,
    lineHeight: number
  }
}

TextAnnotation Structure:
{
  id: string,              // Unique identifier
  pageIndex: number,       // Which PDF page (0-indexed)
  x: number,              // X position on page
  y: number,              // Y position on page
  text: string,           // Text content (supports \n for multi-line)
  fontSize: number,       // 8-72px
  fontFamily: string,     // Font name
  color: string,          // Hex color (#000000)
  letterSpacing: number,  // -2 to 10px
  lineHeight: number      // 1.0 to 2.5
}


┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                              FILE STRUCTURE                                              │
└─────────────────────────────────────────────────────────────────────────────────────────┘

pdf-tools/
│
├─ components/
│  ├─ tools/
│  │  └─ ViewerTool.tsx ◄── Main file to modify
│  │
│  └─ TextAnnotationTool.tsx ◄── NEW: Standalone components
│
├─ TEXT_TOOL_README.md ◄── NEW: Overview & user guide
├─ TEXT_TOOL_IMPLEMENTATION_GUIDE.md ◄── NEW: Detailed integration steps
├─ TEXT_TOOL_QUICK_REFERENCE.tsx ◄── NEW: Quick copy-paste snippets
├─ TEXT_TOOL_SUMMARY.md ◄── NEW: Complete summary
└─ TEXT_TOOL_ARCHITECTURE.md ◄── NEW: This file


┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                              INTEGRATION POINTS                                          │
└─────────────────────────────────────────────────────────────────────────────────────────┘

1. IMPORTS (Line ~6)
   - Add Type, Plus, Minus, AlignLeft, Move icons
   - Add PDFDocument, rgb, StandardFonts from @cantoo/pdf-lib

2. INTERFACES (Line ~30)
   - Add TextAnnotation interface
   - Update PdfPageProps interface

3. STATE (Line ~1120)
   - Add text annotation state variables

4. HANDLERS (Line ~1445)
   - handleTextClick()
   - updateTextAnnotation()
   - removeTextAnnotation()

5. TOOLBAR (Line ~1698)
   - Text tool button
   - Save text button

6. CONTROL PANEL (Line ~1800)
   - Text controls panel component

7. PdfPage PROPS (Line ~1900)
   - Pass text annotation props to PdfPage

8. PdfPage RENDERING (Line ~310)
   - Render text overlays

9. CLICK HANDLER (Line ~159)
   - Handle text mode clicks


┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                              DEPENDENCIES                                                │
└─────────────────────────────────────────────────────────────────────────────────────────┘

Required:
- react (already installed)
- react-i18next (already installed)
- lucide-react (already installed)
- @cantoo/pdf-lib (already installed)
- pdfjs-dist (already installed)
- tailwindcss (already installed)

No new dependencies needed! ✓


┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                              BROWSER COMPATIBILITY                                       │
└─────────────────────────────────────────────────────────────────────────────────────────┘

✓ Chrome 90+
✓ Firefox 88+
✓ Safari 14+
✓ Edge 90+
✓ Mobile browsers (iOS Safari, Chrome Mobile)

Features used:
- CSS Grid/Flexbox (widely supported)
- Input type="range" (widely supported)
- Input type="color" (widely supported)
- Canvas API (widely supported)
- File API (widely supported)


┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                              PERFORMANCE NOTES                                           │
└─────────────────────────────────────────────────────────────────────────────────────────┘

Optimizations:
- Text overlays use CSS transforms (GPU accelerated)
- Only selected text shows handles (reduces DOM nodes)
- Text rendering uses React keys for efficient updates
- PDF operations are async to avoid blocking UI
- Control panel only renders when needed

Potential bottlenecks:
- Many text annotations (>100) may slow rendering
- Large PDFs may take time to save
- Real-time slider updates may cause lag

Solutions:
- Debounce slider onChange events
- Use React.memo for text overlays
- Implement virtual scrolling if needed
- Show loading indicator during PDF save


┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                              SECURITY CONSIDERATIONS                                     │
└─────────────────────────────────────────────────────────────────────────────────────────┘

✓ All PDF processing happens client-side (no server upload)
✓ No external API calls for text operations
✓ User data stays in browser
✓ LocalStorage only used for saved signatures (not text)
✓ No XSS vulnerabilities (React escapes text by default)
✓ File downloads use blob URLs (cleaned up after use)


┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                              FUTURE ENHANCEMENTS                                         │
└─────────────────────────────────────────────────────────────────────────────────────────┘

Possible additions:
- Text alignment (left, center, right, justify)
- Text rotation
- Bold, italic, underline formatting
- Text background color
- Border/outline options
- Undo/redo functionality
- Keyboard shortcuts
- Text templates/snippets
- Copy/paste text annotations
- Export/import annotations
- Collaborative editing
- Text search within annotations
