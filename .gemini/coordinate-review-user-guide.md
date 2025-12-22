# Using the Coordinate Review Feature

## Quick Start Guide

### When Does This Appear?
The coordinate review screen automatically appears when:
1. You enable **Vision Mode** ✓
2. Upload a **non-interactive PDF** (no form fields)
3. AI successfully detects field positions using computer vision

### What Are Coordinates?

**Coordinates tell the system WHERE to place text on your PDF:**

- **X Position**: Horizontal distance from the **left edge** (in pixels)
  - Example: X = 100 means 100 pixels from the left
  - Higher number = further right

- **Y Position**: Vertical distance from the **top edge** (in pixels)
  - Example: Y = 200 means 200 pixels from the top
  - Higher number = further down

- **Font Size**: How big the text should be (8-72 pixels)
  - Most forms use 10-14px

- **Width**: How much horizontal space is available (in pixels)
  - Prevents text from overflowing into margins

## How to Use

### Option 1: Trust the AI (Quickest)
1. Review the detected fields
2. If they look reasonable, click **"Approve & Continue"**
3. Proceed to fill the form

### Option 2: Manual Adjustment (Most Accurate)
1. Look at each field's coordinates
2. Click in any input box to edit
3. Adjust values up/down:
   - Move **right**: increase X
   - Move **left**: decrease X
   - Move **down**: increase Y
   - Move **up**: decrease Y
4. Fine-tune font size if text looks too big/small
5. Click **"Approve & Continue"** when satisfied

### Option 3: Skip Review
- Click **"Skip Review"** to use AI values as-is
- Fastest option if you're confident in the AI

## Tips for Accuracy

### Finding the Right Position
1. **Know your PDF dimensions**: Most PDFs are ~595px wide (A4)
2. **Start conservative**: It's easier to adjust than start over
3. **Test with one field first**: Fill one, check result, adjust others

### Common Adjustments
- **Text too far right**: Decrease X by 10-20 pixels
- **Text too low**: Decrease Y by 10-20 pixels
- **Text overlaps label**: Increase X and/or Y
- **Text too small**: Increase font size
- **Text gets cut off**: Increase width

### Visual Reference
```
PDF Page (595px × 842px)
┌─────────────────────────┐
│ (0,0)                   │ ← Top-left corner
│                         │
│   Label: [____TEXT____] │ ← Your field
│          ↑             │
│          X=120, Y=200   │
│                         │
│                         │
└─────────────────────────┘
                    (595,842) ← Bottom-right
```

## Understanding the Interface

### Header Warning Box
**"Verify Field Positions"**
- This explains the coordinate system
- Read it once to understand X/Y axis

### Field Cards
Each card shows:
- **Field Label**: What AI thinks this field is
- **Page Badge**: Which PDF page it's on
- **4 Input Boxes**: X, Y, Font Size, Width

### File Grouping
- If you uploaded multiple PDFs, they're organized by filename
- Each file shows how many fields were detected

## Troubleshooting

### Problem: AI detected fields in wrong positions
**Solution**: Manually adjust X and Y values

### Problem: Text is too small to read
**Solution**: Increase Font Size to 14 or 16

### Problem: Text gets cut off at the end
**Solution**: Increase Width value

### Problem: I don't see this screen
**Possible reasons:**
- Vision Mode is OFF (toggle it ON in settings)
- PDF already has interactive form fields (doesn't need coordinates)
- AI failed to detect any fields (check console for errors)

### Problem: How do I know if my adjustments are correct?
1. Make your best guess based on field labels
2. Approve and fill the form
3. Download the result and open it
4. If positions are wrong, start over with adjusted coordinates

## Future Features (Coming Soon)

- **Visual Preview**: See PDF with coordinate boxes overlaid
- **Drag & Drop**: Click and drag to position fields visually
- **Confidence Scores**: AI tells you how confident it is
- **Template Saving**: Save coordinate sets for similar forms

## Need Help?

- Check the AI's field labels - they give clues about position
- Start with default values and make small adjustments (±5-10px)
- Remember: X = horizontal, Y = vertical
- Page 1 = first page (0-indexed internally, shown as "Page 1" in UI)

---

**Pro Tip**: For forms you fill repeatedly (like invoices), write down the final coordinates that work. You can manually enter them next time for perfect placement!
