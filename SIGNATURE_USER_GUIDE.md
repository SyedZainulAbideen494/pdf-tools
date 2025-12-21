# Quick User Guide - Signature Management

## How to Switch Signatures

### Step 1: Select Your First Signature
- Click the **"Sign"** button in the toolbar
- Choose a signature from your saved signatures or create a new one
- The signature is now active

### Step 2: Change to a Different Signature
- Notice the button now says **"Change"** instead of "Sign"
- Click the **"Change"** button
- The signature modal opens again
- You'll see a blue info banner: "Signature Selected - You can select a different saved signature or create a new one below"
- Go to the **"Saved"** tab
- Click on any other saved signature
- The new signature is immediately adopted!

### Step 3: Reset Signature (Start Over)
You have two options:

**Option A - Quick Reset from Toolbar:**
- Look for the 🔄 (refresh) button next to the "Change" button
- Click it
- Your signature is cleared
- Button changes back to "Sign"
- You're ready to start fresh!

**Option B - Reset from Modal:**
- Click "Change" button
- In the modal header, click the "Reset" button
- Confirm when prompted
- All your current work in the modal is cleared

## Visual Guide

```
┌─────────────────────────────────────────────────────────┐
│  PDF Viewer Toolbar                                     │
├─────────────────────────────────────────────────────────┤
│                                                          │
│  [Search] [Night] │ [✏️ Sign]  [Print] [Open]          │
│                    └─ No signature selected             │
│                                                          │
│  After selecting signature:                             │
│  [Search] [Night] │ [✏️ Change] [🔄]  [Print] [Open]   │
│                    └─ Click to      └─ Click to reset   │
│                       change sig                         │
└─────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────┐
│  Signature Modal (when changing)                        │
├─────────────────────────────────────────────────────────┤
│  Adopt Your Signature              [Reset] [X]          │
│  Choose how you want to sign your document              │
├─────────────────────────────────────────────────────────┤
│  ℹ️ Signature Selected                                  │
│  You can select a different saved signature or          │
│  create a new one below.                                │
├─────────────────────────────────────────────────────────┤
│  [Saved (3)] [Draw] [Type] [Upload]                     │
│                                                          │
│  ┌──────────────┐  ┌──────────────┐                    │
│  │ Sign-1       │  │ Work Sig     │                    │
│  │ [signature]  │  │ [signature]  │  ← Click any       │
│  └──────────────┘  └──────────────┘     to switch      │
└─────────────────────────────────────────────────────────┘
```

## Common Scenarios

### "I want to use a different signature"
1. Click **"Change"** button
2. Select from **"Saved"** tab
3. Done!

### "I want to start completely fresh"
1. Click the **🔄 Reset** button next to "Change"
2. Done! Everything is cleared

### "I want to create a new signature while one is selected"
1. Click **"Change"** button
2. Go to **"Draw"** or **"Type"** tab
3. Create your new signature
4. Click **"Create & Adopt"** or **"Save to Library"**

### "I accidentally selected the wrong signature"
1. Click **"Change"** button immediately
2. Select the correct one from **"Saved"** tab
3. Done!

## Tips

✅ **Saved signatures persist** - They stay in your library even when you reset

✅ **Quick switching** - No need to recreate signatures every time

✅ **Visual feedback** - Button label changes to show current state

✅ **Multiple reset options** - Choose the method that works best for you

✅ **Info banner** - Always know when you're changing vs creating new

## Keyboard Shortcuts

While we don't have keyboard shortcuts yet, you can:
- Tab through buttons to reach "Change" or "Reset"
- Press Enter to activate
- Press Escape to close the modal

## Troubleshooting

**Q: The "Change" button doesn't appear**
A: Make sure you've selected a signature first. The button only changes from "Sign" to "Change" after a signature is selected.

**Q: I don't see the Reset button (🔄)**
A: The reset button only appears when a signature is already selected. If you see "Sign" instead of "Change", you haven't selected a signature yet.

**Q: The info banner doesn't show**
A: The info banner only appears when you're changing an existing signature. It won't show when selecting your first signature.

**Q: My saved signatures disappeared**
A: Saved signatures are stored in your browser's localStorage. They persist across sessions unless you clear your browser data. The reset button only clears the currently active signature, not your saved library.
