# CraniumIT - PDF Tools PWA Installation Guide

## 🎯 Goal
Install CraniumIT - PDF Tools PWA cleanly without duplicate entries in the "Open With" menu.

## ✅ What We Fixed
1. **Added unique `id` to manifest** - Prevents Windows from creating duplicate registrations
2. **Improved file handling** - Prevents duplicate file launches
3. **Fixed TypeScript error** - Removed unsupported `name` property from file_handlers
4. **Changed default tool to LAUNCHER** - Better UX when opening files

## 📋 Installation Steps

### Step 1: Run Pre-Install Cleanup
```powershell
powershell -ExecutionPolicy Bypass -File ".\pre-install-cleanup.ps1"
```

This script will:
- Prompt you to uninstall existing PWAs from `edge://apps`
- Kill all browser processes
- Clear Service Worker and browser caches
- Verify no existing registrations

### Step 2: Start Dev Server
```powershell
npm run dev
```

Wait for the server to start at `http://localhost:3000`

### Step 3: Install PWA (ONCE ONLY!)
1. Open **Microsoft Edge** (fresh window)
2. Go to `http://localhost:3000`
3. Click the **install icon** (⊕) in the address bar
4. Click **Install**
5. **IMPORTANT**: Only install ONCE! Do not install from multiple URLs or browsers.

### Step 4: Verify Installation
1. Go to `edge://apps`
2. You should see **ONE** CraniumIT - PDF Tools entry
3. Right-click a PDF file → "Open with"
4. You should see **ONE** "CraniumIT - PDF Tools - Free & Secure PDF Tools" entry

### Step 5: Test File Handling
1. Right-click any PDF file
2. Select "Open with" → "CraniumIT - PDF Tools - Free & Secure PDF Tools"
3. The PWA should open to the **Launcher page**
4. Select a tool (Viewer, Annotate, etc.)
5. The file should load in that tool

## 🚨 Troubleshooting

### If You See Duplicate Entries
1. Run the nuclear cleanup script:
   ```powershell
   powershell -ExecutionPolicy Bypass -File ".\nuclear-pwa-cleanup.ps1"
   ```
2. **Restart Windows**
3. Follow the installation steps again

### If You See "Open and edit 2 files"
This means there are duplicate PWA registrations. Run the nuclear cleanup and restart Windows.

### If File Handling Doesn't Work
1. Check browser console for errors (F12)
2. Look for `[FileHandling]` log messages
3. Verify the URL shows `?mode=launcher#launcher`
4. Check that the file is being passed to the launch queue

## 📌 Important Notes

### About Submenus
**PWAs CANNOT have submenus in Windows "Open With" menu.** This is a fundamental limitation of the Web Platform.

The File Handling API only allows:
- ✅ One entry per app: "Open with CraniumIT - PDF Tools"
- ❌ NO submenus: "Open with CraniumIT - PDF Tools → Viewer", etc.

### The Launcher Solution
The **Launcher page** is the industry-standard approach for PWAs with multiple tools:
1. User opens file with PWA
2. PWA shows tool selection page
3. User selects desired tool
4. File loads in that tool

This is how major PWAs like Google Drive, Microsoft Office Online, and Figma handle multiple tools.

### Why the `id` Field Matters
The `id: '/pdf-tools'` in the manifest ensures Windows recognizes this as the same app across:
- Different URLs (localhost vs production)
- Different installations
- Browser updates

Without the `id`, Windows may create separate registrations for each installation.

## 🔧 Scripts Reference

### `pre-install-cleanup.ps1`
- Use BEFORE installing PWA
- Clears caches and verifies clean state
- Safe to run multiple times

### `nuclear-pwa-cleanup.ps1`
- Use when duplicates appear
- Removes ALL PWA registrations
- Requires Windows restart after

### `clean-pwa-registry.ps1`
- Lighter cleanup (deprecated, use pre-install instead)
- May not remove all registrations

## 📞 Support

If you continue to see duplicates after following all steps:
1. Check Windows Event Viewer for PWA-related errors
2. Try a clean boot of Windows
3. Check if antivirus is interfering with PWA registration
4. Consider using the production build instead of localhost

## ✨ Success Criteria

You know the installation was successful when:
- ✅ Only ONE CraniumIT - PDF Tools entry in "Open with" menu
- ✅ Only ONE file opens when you select it
- ✅ Launcher page appears with tool options
- ✅ Selected tool loads the file correctly
- ✅ No "Open and edit 2 files" dialog
