/**
 * TEXT TOOL - POSITIONING FIX SUMMARY
 * 
 * ISSUE:
 * Text annotations were appearing at the wrong position when clicked, and dragging
 * didn't help to reposition them correctly.
 * 
 * ROOT CAUSE:
 * The text annotation rendering was not accounting for PDF's coordinate system (Y=0 at bottom)
 * vs viewport's coordinate system (Y=0 at top). The annotations were stored in PDF coordinates
 * but rendered without proper Y-axis adjustment.
 * 
 * FIXES APPLIED:
 * 
 * 1. POSITIONING FIX (Lines 352-365 in ViewerTool.tsx PdfPage component):
 *    - Calculate text height in PDF units: fontSize * lineHeight * lineCount
 *    - Adjust top position: `textTop = vy - (textHeightPdf * scale)`
 *    - This matches the signature positioning logic
 * 
 * 2. EDITING MODE FIX:
 *    - Added `onEditText` callback to PdfPageProps interface (line 70)
 *    - Updated PdfPage destructuring to include onEditText (line 75)
 *    - Double-click now calls both onSelectText and onEditText (lines 390-393)
 *    - Passed setEditingTextId as onEditText in both PdfPage instances
 * 
 * 3. EXIT EDITING MODE:
 *    - Added onBlur handler to exit edit mode when clicking outside
 *    - Added onKeyDown handler to exit on Escape key press
 * 
 * TECHNICAL DETAILS:
 * 
 * PDF Coordinate System:
 * - Origin (0,0) is at BOTTOM-LEFT
 * - Y increases upward
 * 
 * Viewport Coordinate System:
 * - Origin (0,0) is at TOP-LEFT  
 * - Y increases downward
 * 
 * The conversion formula for Y position:
 * ```
 * const [vx, vy] = viewport.convertToViewportPoint(pdfX, pdfY);
 * const textTop = vy - (textHeightPdf * scale);
 * ```
 * 
 * This ensures text appears at the clicked location and can be dragged correctly.
 */

// Key code sections:

// 1. Text height calculation
const lineCount = textAnn.text.split('\n').length;
const textHeightPdf = textAnn.fontSize * textAnn.lineHeight * lineCount;
const textTop = vy - (textHeightPdf * scale);

// 2. Proper styling with adjusted position
style={{
  left: vx,
  top: textTop,  // NOT just vy!
  fontSize: `${textAnn.fontSize * scale}px`,
  // ...
}}

// 3. Exit editing mode handlers
onBlur={() => onEditText?.(null)}
onKeyDown={(e) => {
  if (e.key === 'Escape') {
    onEditText?.(null);
  }
}}
