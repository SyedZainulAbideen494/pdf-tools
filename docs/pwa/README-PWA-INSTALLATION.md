# 🔧 PWA Installation & Duplicate Prevention Guide

## 🎯 Problem
When installing the CraniumIT - PDF Tools PWA multiple times, Windows creates duplicate entries in the "Open With" menu, leading to:
- Two or more "CraniumIT - PDF Tools - Free & Secure PDF Tools" entries
- "Open and edit 2 files" dialog when opening PDFs
- Confusion about which entry to use

## ✅ Solution
We've created an **auto-reinstall script** that automatically removes all existing installations before allowing a new one, preventing duplicates.

---

## 🚀 Quick Start (Recommended Method)

### **Option 1: Using npm script (Easiest)**

```bash
npm run pwa:reinstall
```

This will:
1. ✅ Automatically find and remove existing CraniumIT - PDF Tools installations
2. ✅ Close all browsers
3. ✅ Clear browser caches
4. ✅ Clear file associations
5. ✅ Restart Windows Explorer
6. ✅ Prepare for a clean installation

Then follow the on-screen instructions to install the PWA.

### **Option 2: Using PowerShell directly**

```powershell
powershell -ExecutionPolicy Bypass -File ./auto-reinstall-pwa.ps1
```

---

## 📋 Complete Installation Process

### **Step 1: Clean Previous Installations**
```bash
npm run pwa:reinstall
```

### **Step 2: Start Dev Server** (if not already running)
```bash
npm run dev
```

### **Step 3: Install PWA**
1. Open **Microsoft Edge**
2. Go to `http://localhost:3000`
3. Click the **install icon** (⊕) in the address bar
4. Click **Install**

### **Step 4: Verify**
1. Right-click any PDF file
2. Select "Open with"
3. You should see **ONLY ONE** "CraniumIT - PDF Tools - Free & Secure PDF Tools" entry

---

## 🛠️ Available Scripts

### `npm run pwa:reinstall`
**Use this before every PWA installation!**
- Removes all existing CraniumIT - PDF Tools installations
- Clears browser caches
- Prepares for clean installation
- **Prevents duplicates**

### `npm run dev`
Starts the development server at `http://localhost:3000`

### `npm run build`
Builds the production version

---

## 🚨 Important Rules to Prevent Duplicates

### ✅ DO:
- ✅ Run `npm run pwa:reinstall` before installing
- ✅ Only install from `http://localhost:3000`
- ✅ Only install ONCE
- ✅ Close all browsers before running the reinstall script

### ❌ DON'T:
- ❌ Install the PWA multiple times
- ❌ Install from different URLs (localhost vs production)
- ❌ Install from multiple browsers
- ❌ Install without running the cleanup script first

---

## 🔍 Troubleshooting

### **I still see duplicate entries**

1. Run the nuclear cleanup:
   ```powershell
   powershell -ExecutionPolicy Bypass -File ./nuclear-pwa-cleanup.ps1
   ```

2. **Restart Windows** (important!)

3. After restart, run:
   ```bash
   npm run pwa:reinstall
   ```

4. Install the PWA fresh

### **The "Open and edit 2 files" dialog appears**

This means there are duplicate PWA registrations. Follow the steps above.

### **File handling doesn't work**

1. Check browser console (F12) for errors
2. Look for `[FileHandling]` log messages
3. Verify the URL shows `?mode=launcher#launcher`
4. Make sure you're using Edge (Chrome may have issues)

### **I want to check what's installed**

```powershell
powershell -ExecutionPolicy Bypass -File ./check-pwa-status.ps1
```

This will show all CraniumIT - PDF Tools registrations currently in the system.

---

## 📌 Understanding PWA Limitations

### **Why can't we have submenus?**

PWAs **cannot have submenus** in the Windows "Open With" menu. This is a fundamental limitation of the Web Platform's File Handling API.

**What's possible:**
- ✅ One entry: "Open with CraniumIT - PDF Tools"

**What's NOT possible:**
- ❌ Submenus: "Open with CraniumIT - PDF Tools → Viewer"
- ❌ Submenus: "Open with CraniumIT - PDF Tools → Annotate"
- ❌ Multiple entries for different tools

### **The Launcher Solution**

Instead of submenus, we use a **Launcher page**:
1. User opens PDF with CraniumIT - PDF Tools
2. PWA shows the Launcher page with all tools
3. User selects desired tool
4. File loads in that tool

This is the **industry-standard approach** used by:
- Google Drive
- Microsoft Office Online
- Figma
- All other PWAs with multiple tools

---

## 🔧 Technical Details

### **What causes duplicates?**

1. **Missing PWA ID** - Fixed by adding `id: '/pdf-tools'` to manifest
2. **Browser cache** - Old manifests cached by browser
3. **Multiple installations** - Installing before uninstalling previous version
4. **Windows caching** - Windows caches file handler registrations

### **How the auto-reinstall script works**

1. Scans registry for existing CraniumIT - PDF Tools installations
2. Removes all found registrations
3. Removes PWA packages
4. Clears browser Service Worker and cache
5. Clears file associations
6. Restarts Windows Explorer
7. Verifies cleanup was successful

### **Registry locations cleaned**

- `HKCU:\Software\Classes\MSEdge.*` - PWA registrations
- `HKCU:\Software\Classes\Local Settings\...\Packages\localhost-*` - PWA packages
- `HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\.pdf` - File associations
- `%LOCALAPPDATA%\Microsoft\Edge\User Data\Default\Service Worker` - Service Worker cache
- `%LOCALAPPDATA%\Microsoft\Edge\User Data\Default\Cache` - Browser cache

---

## 📞 Support

If you continue to see duplicates after following all steps:

1. **Check Windows Event Viewer** for PWA-related errors
2. **Try a clean boot** of Windows
3. **Check antivirus** - some AV software interferes with PWA registration
4. **Use production build** instead of localhost (may help with caching)

---

## ✨ Success Criteria

You know everything is working correctly when:

- ✅ Only ONE CraniumIT - PDF Tools entry in "Open with" menu
- ✅ Only ONE file opens when you select it
- ✅ Launcher page appears with tool options
- ✅ Selected tool loads the file correctly
- ✅ No "Open and edit 2 files" dialog

---

## 📝 Quick Reference

| Task | Command |
|------|---------|
| Clean & prepare for install | `npm run pwa:reinstall` |
| Start dev server | `npm run dev` |
| Build production | `npm run build` |
| Check PWA status | `powershell -ExecutionPolicy Bypass -File ./check-pwa-status.ps1` |
| Nuclear cleanup | `powershell -ExecutionPolicy Bypass -File ./nuclear-pwa-cleanup.ps1` |

---

## 🎉 Summary

**Always use `npm run pwa:reinstall` before installing the PWA!**

This single command will prevent all duplicate entry issues and ensure a clean installation every time.
