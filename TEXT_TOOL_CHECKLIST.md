# ✅ Text Annotation Tool - Integration Checklist

Use this checklist to track your progress while integrating the text annotation tool into ViewerTool.tsx.

## 📋 Pre-Integration

- [ ] Read TEXT_TOOL_README.md for overview
- [ ] Review TEXT_TOOL_SUMMARY.md for complete picture
- [ ] Examine TextAnnotationTool.tsx to understand components
- [ ] Backup ViewerTool.tsx before making changes
- [ ] Ensure @cantoo/pdf-lib is installed (`npm list @cantoo/pdf-lib`)
- [ ] Ensure lucide-react is installed (`npm list lucide-react`)

## 🔧 Code Integration

### Step 1: Imports (Line ~6-12)
- [ ] Add `Type` icon import
- [ ] Add `Plus` icon import
- [ ] Add `Minus as MinusIcon` icon import
- [ ] Add `AlignLeft` icon import
- [ ] Add `Move` icon import
- [ ] Add `PDFDocument` from @cantoo/pdf-lib
- [ ] Add `rgb` from @cantoo/pdf-lib
- [ ] Add `StandardFonts` from @cantoo/pdf-lib

### Step 2: Interfaces (Line ~30-42)
- [ ] Add `TextAnnotation` interface after `PendingSignature`
- [ ] Verify all fields: id, pageIndex, x, y, text, fontSize, fontFamily, color, letterSpacing, lineHeight
- [ ] Update `PdfPageProps` interface
- [ ] Add text annotation props to PdfPageProps

### Step 3: State Variables (Line ~1120-1130)
- [ ] Add `isTextMode` state (boolean)
- [ ] Add `textAnnotations` state (TextAnnotation[])
- [ ] Add `selectedTextId` state (string | null)
- [ ] Add `editingTextId` state (string | null)
- [ ] Add `textToolConfig` state (object with fontSize, fontFamily, color, letterSpacing, lineHeight)

### Step 4: Handler Functions (Line ~1445-1490)
- [ ] Add `handleTextClick` function
- [ ] Add `updateTextAnnotation` function
- [ ] Add `removeTextAnnotation` function
- [ ] Verify all functions update state correctly

### Step 5: Toolbar Button (Line ~1698-1750)
- [ ] Add divider before text controls
- [ ] Add text tool button with Type icon
- [ ] Add onClick handler to toggle isTextMode
- [ ] Add conditional styling (purple when active)
- [ ] Add "Save Text" button (shows when textAnnotations.length > 0)
- [ ] Implement PDF save functionality in "Save Text" onClick

### Step 6: Control Panel (Line ~1800-1900)
- [ ] Add control panel container
- [ ] Add header with Type icon and close button
- [ ] Add Font Size control (slider + buttons)
- [ ] Add Letter Spacing control (slider)
- [ ] Add Line Height control (slider)
- [ ] Add Font Family dropdown
- [ ] Add Color picker
- [ ] Add Color presets (optional)
- [ ] Add Delete button (shows when selectedTextId exists)
- [ ] Add conditional rendering (shows when isTextMode or selectedTextId)

### Step 7: PdfPage Component Updates

#### Update PdfPageProps (Line ~45-67)
- [ ] Add `isTextMode?: boolean`
- [ ] Add `textAnnotations?: TextAnnotation[]`
- [ ] Add `onTextClick?: (pageIndex, x, y) => void`
- [ ] Add `onUpdateText?: (id, update) => void`
- [ ] Add `onRemoveText?: (id) => void`
- [ ] Add `selectedTextId?: string | null`
- [ ] Add `onSelectText?: (id) => void`

#### Update PdfPage Destructuring (Line ~70-73)
- [ ] Add text annotation props to destructuring
- [ ] Set default value for textAnnotations (= [])

#### Update handleClick in PdfPage (Line ~159-167)
- [ ] Add check for isTextMode at start
- [ ] Call onTextClick if in text mode
- [ ] Return early to prevent signature placement
- [ ] Keep existing signature logic

#### Add Text Rendering in PdfPage (Line ~310-350)
- [ ] Add text annotations container
- [ ] Filter annotations by pageIndex
- [ ] Map over filtered annotations
- [ ] Render text with proper styling
- [ ] Add onClick handler to select text
- [ ] Add onDoubleClick handler to edit text
- [ ] Add selection indicators (ring, handles)
- [ ] Add tooltip on hover

### Step 8: Update PdfPage Calls (Line ~1900-2000)
- [ ] Find all `<PdfPage>` component instances
- [ ] Add `isTextMode={isTextMode}`
- [ ] Add `textAnnotations={textAnnotations}`
- [ ] Add `onTextClick={handleTextClick}`
- [ ] Add `onUpdateText={updateTextAnnotation}`
- [ ] Add `onRemoveText={removeTextAnnotation}`
- [ ] Add `selectedTextId={selectedTextId}`
- [ ] Add `onSelectText={setSelectedTextId}`
- [ ] Verify props are passed in all instances (normal view, reader mode, etc.)

## 🧪 Testing

### Basic Functionality
- [ ] Text button appears in toolbar
- [ ] Clicking text button activates text mode (button turns purple)
- [ ] Cursor changes to text cursor in text mode
- [ ] Clicking PDF creates text annotation
- [ ] Text annotation appears at click position
- [ ] Text mode exits after creating annotation
- [ ] Default text is "Start typing here..."

### Text Editing
- [ ] Double-clicking text enables edit mode
- [ ] Textarea appears with current text
- [ ] Can type and modify text
- [ ] Can add multiple lines (Enter key)
- [ ] Clicking outside exits edit mode
- [ ] Pressing Escape exits edit mode
- [ ] Changes are saved to annotation

### Text Selection
- [ ] Clicking text selects it
- [ ] Selected text shows purple ring
- [ ] Selection handles appear (4 corner dots)
- [ ] Tooltip appears on hover
- [ ] Only one text can be selected at a time
- [ ] Clicking elsewhere deselects

### Text Dragging
- [ ] Can click and drag text annotation
- [ ] Text follows mouse while dragging
- [ ] Text position updates on mouse release
- [ ] Dragging works at different zoom levels
- [ ] Can't drag while editing

### Control Panel
- [ ] Panel appears when text mode is active
- [ ] Panel appears when text is selected
- [ ] Panel has close button
- [ ] Closing panel deactivates text mode and deselects

### Font Size Control
- [ ] Slider changes font size (8-72px)
- [ ] Plus button increases font size
- [ ] Minus button decreases font size
- [ ] Current size is displayed
- [ ] Changes apply to selected text immediately
- [ ] Changes apply to new text (textToolConfig)

### Letter Spacing Control
- [ ] Slider changes letter spacing (-2 to 10px)
- [ ] Current spacing is displayed
- [ ] Changes apply to selected text immediately
- [ ] Changes apply to new text

### Line Height Control
- [ ] Slider changes line height (1.0 to 2.5)
- [ ] Current height is displayed
- [ ] Changes apply to selected text immediately
- [ ] Changes apply to new text
- [ ] Multi-line text shows spacing

### Font Family Control
- [ ] Dropdown shows all font options
- [ ] Selecting font changes text appearance
- [ ] Changes apply to selected text immediately
- [ ] Changes apply to new text

### Color Control
- [ ] Color picker opens
- [ ] Selecting color changes text color
- [ ] Hex code is displayed
- [ ] Color presets work (if implemented)
- [ ] Changes apply to selected text immediately
- [ ] Changes apply to new text

### Delete Function
- [ ] Delete button appears when text is selected
- [ ] Clicking delete removes text annotation
- [ ] Deleted text disappears from PDF
- [ ] Selection is cleared after delete
- [ ] Can delete multiple annotations one by one

### Save to PDF
- [ ] "Save Text" button appears when annotations exist
- [ ] Clicking button starts save process
- [ ] Loading indicator shows during save
- [ ] PDF downloads with text embedded
- [ ] Downloaded PDF contains all text annotations
- [ ] Text position is correct in saved PDF
- [ ] Text styling is preserved (font, size, color)
- [ ] Multi-line text is preserved
- [ ] Annotations are cleared after save

## 🎨 Visual Testing

### Light Mode
- [ ] All controls visible and readable
- [ ] Text annotations visible on PDF
- [ ] Colors contrast properly
- [ ] Hover states work
- [ ] Active states work

### Dark Mode
- [ ] All controls visible and readable
- [ ] Text annotations visible on PDF
- [ ] Colors contrast properly
- [ ] Hover states work
- [ ] Active states work

### Responsive Design
- [ ] Works on desktop (1920x1080)
- [ ] Works on laptop (1366x768)
- [ ] Works on tablet (768x1024)
- [ ] Works on mobile (375x667)
- [ ] Control panel adapts to screen size
- [ ] Toolbar buttons adapt to screen size

## 🔍 Edge Cases

### Multiple Annotations
- [ ] Can create multiple text annotations
- [ ] Each annotation has unique ID
- [ ] Can select different annotations
- [ ] Can edit different annotations
- [ ] Can delete specific annotations
- [ ] All annotations save correctly

### Multi-Page PDFs
- [ ] Can add text to different pages
- [ ] Text only shows on correct page
- [ ] Page navigation preserves annotations
- [ ] Annotations save to correct pages

### Zoom Levels
- [ ] Text scales with zoom
- [ ] Text position correct at all zoom levels
- [ ] Can create text at any zoom level
- [ ] Can edit text at any zoom level
- [ ] Can drag text at any zoom level

### Rotation
- [ ] Text annotations work with rotated pages (if rotation is supported)
- [ ] Text position correct after rotation

### Special Characters
- [ ] Can type special characters (!@#$%^&*)
- [ ] Can type accented characters (é, ñ, ü)
- [ ] Can type emojis (😀, ❤️, ✅)
- [ ] Can type multi-byte characters (中文, 日本語)

### Long Text
- [ ] Can type very long text (1000+ characters)
- [ ] Multi-line text wraps correctly
- [ ] Can scroll within textarea when editing
- [ ] Long text saves correctly to PDF

### Empty Text
- [ ] Can't create annotation with empty text (or has default)
- [ ] Deleting all text doesn't break annotation
- [ ] Empty annotations can be deleted

## 🐛 Error Handling

- [ ] No console errors during normal use
- [ ] No console warnings during normal use
- [ ] Graceful handling of PDF load failures
- [ ] Graceful handling of PDF save failures
- [ ] Graceful handling of invalid font sizes
- [ ] Graceful handling of invalid colors

## ♿ Accessibility

- [ ] All buttons have title/aria-label
- [ ] Keyboard navigation works
- [ ] Tab order is logical
- [ ] Focus indicators visible
- [ ] Color contrast meets WCAG AA
- [ ] Screen reader friendly (if applicable)

## 📱 Mobile Testing

- [ ] Touch events work for text creation
- [ ] Touch events work for text selection
- [ ] Touch events work for text dragging
- [ ] Touch events work for text editing
- [ ] Virtual keyboard doesn't break layout
- [ ] Pinch zoom works with annotations

## 🚀 Performance

- [ ] No lag when creating text
- [ ] No lag when editing text
- [ ] No lag when dragging text
- [ ] No lag with 10+ annotations
- [ ] No lag with 50+ annotations
- [ ] PDF save completes in reasonable time (<5s for normal PDFs)

## 📚 Documentation

- [ ] Code has comments where needed
- [ ] Complex logic is explained
- [ ] Function parameters are clear
- [ ] State variables are documented
- [ ] Integration guide is accurate

## ✨ Polish

- [ ] Animations are smooth
- [ ] Transitions are consistent
- [ ] Colors match app theme
- [ ] Icons are consistent
- [ ] Spacing is consistent
- [ ] Typography is consistent
- [ ] Shadows are consistent
- [ ] Borders are consistent

## 🎯 Final Checks

- [ ] All features from reference image implemented
- [ ] No regressions in existing features
- [ ] Signature tool still works
- [ ] PDF viewer still works
- [ ] All other tools still work
- [ ] Build completes without errors
- [ ] No TypeScript errors
- [ ] No linting errors
- [ ] Code is formatted consistently
- [ ] Ready for production

## 📝 Notes

Use this space to track any issues, questions, or customizations:

```
Date: ___________
Issue: ___________________________________________________________
Solution: _________________________________________________________

Date: ___________
Issue: ___________________________________________________________
Solution: _________________________________________________________

Date: ___________
Issue: ___________________________________________________________
Solution: _________________________________________________________
```

---

## 🎉 Completion

When all items are checked:
- [ ] Create a backup of working code
- [ ] Commit changes to version control
- [ ] Update changelog
- [ ] Notify team/users of new feature
- [ ] Monitor for issues in production

**Congratulations! Your text annotation tool is ready! 🎊**
