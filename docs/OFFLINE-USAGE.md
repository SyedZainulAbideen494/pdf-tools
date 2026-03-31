# CraniumIT - PDF Tools - Offline Usage Guide

## 🎯 Quick Start - Offline Access

Your CraniumIT - PDF Tools app now supports **true offline usage** without requiring a web server! Here are your options:

---

## ✅ Option 1: Direct File Access (Simplest)

**Just double-click the file!**

1. Navigate to: `dist/index.html`
2. Double-click to open in your browser
3. ✨ The app will work immediately!

**What happens:**
- The app detects it's running from `file://` protocol
- Automatically disables Service Worker (not needed for file access)
- All features work normally!

**Note:** You'll need an internet connection for Google Fonts to load, but all PDF processing happens locally in your browser.

---

## ✅ Option 2: Simple Local Server (Recommended for PWA Features)

**Use the included batch script:**

1. Double-click: `serve-offline.bat`
2. Open browser to: `http://localhost:8080`
3. Install as PWA for full offline experience!

**Benefits:**
- ✅ Full PWA features (install to desktop, offline caching)
- ✅ Service Worker enabled
- ✅ Works without XAMPP or Apache

---

## ✅ Option 3: XAMPP/Apache (For Development)

**Traditional web server approach:**

1. Start XAMPP Apache server
2. Open: `http://localhost/pdf-tools/dist/`
3. Full PWA features available

---

## 🔧 How It Works

### Automatic Protocol Detection

The app now includes smart protocol detection:

```javascript
if (window.location.protocol !== 'file:') {
  // Load PWA features (manifest, service worker)
} else {
  // Run in standalone mode (no PWA features needed)
}
```

### Build Process

When you run `npm run build`, the app automatically:

1. ✅ Builds with relative paths (`./assets/...`)
2. ✅ Runs post-build script to patch `index.html`
3. ✅ Creates offline-ready version

---

## 📦 Distribution

### For End Users

**Option A: Zip the dist folder**
```bash
# Users just extract and open index.html
```

**Option B: Create installer**
```bash
# Package with Electron or similar for desktop app
```

### For Web Deployment

**Option A: Static hosting (Netlify, Vercel, GitHub Pages)**
```bash
npm run build
# Upload dist/ folder
```

**Option B: Subdirectory deployment**
```bash
# Update .env.production with your path
VITE_BASE_PATH=/your-path/
npm run build
```

---

## 🐛 Troubleshooting

### "Resources not loading"
- ✅ Make sure you're opening `dist/index.html` (not `index.html` in root)
- ✅ Check that all files in `dist/assets/` exist

### "Fonts not loading"
- ⚠️ Google Fonts require internet connection
- 💡 For fully offline: modify build to include local fonts

### "PWA not installing"
- ℹ️ PWA features only work with `http://` or `https://`
- 💡 Use Option 2 (serve-offline.bat) for PWA features

---

## 🎨 Customization

### Remove Google Fonts Dependency

Edit `index.html` before build and remove:
```html
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
```

Add local fonts to `public/` folder and reference in CSS.

---

## 📝 Summary

| Method | PWA Features | Internet Needed | Complexity |
|--------|-------------|-----------------|------------|
| Direct File | ❌ | Fonts only | ⭐ Easy |
| serve-offline.bat | ✅ | Fonts only | ⭐⭐ Simple |
| XAMPP/Apache | ✅ | Fonts only | ⭐⭐⭐ Medium |

**Recommendation:** Use **Direct File** for quick access, **serve-offline.bat** for full PWA experience!

---

## 🚀 Next Steps

1. ✅ Build is already configured for offline use
2. ✅ Just open `dist/index.html` and start using!
3. 💡 Share the `dist/` folder with others for offline PDF tools

**Enjoy your offline CraniumIT - PDF Tools! 🐊📄**
