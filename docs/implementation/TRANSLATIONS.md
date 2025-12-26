# Translation Management Guide

## 📁 Translation File Locations

Your app now has translations in **two locations**:

1. **`public/locales/`** - Source of truth (edit here)
2. **`src/locales/`** - Bundled for offline PWA (auto-synced)

## 🔄 How to Update Translations

### Option 1: Automatic Sync (Recommended)

When you run `npm run build`, translations are **automatically synced** from `public/locales` to `src/locales`.

```bash
npm run build
```

The `prebuild` script runs automatically before every build.

### Option 2: Manual Sync

If you want to sync translations without building:

```bash
npm run sync-translations
```

This copies all files from `public/locales` to `src/locales`.

## 📝 Workflow for Adding/Updating Translations

### 1. **Edit Translation Files**

Edit files in `public/locales/[language]/translation.json`:

```
public/locales/
├── en/translation.json    ← Edit here
├── es/translation.json    ← Edit here
├── fr/translation.json    ← Edit here
└── ...
```

### 2. **Sync to Bundled Translations**

Run one of these commands:

```bash
# Option A: Sync only
npm run sync-translations

# Option B: Sync + Build
npm run build
```

### 3. **Test Your Changes**

```bash
# Development mode (uses public/locales)
npm run dev

# Production mode (uses bundled src/locales)
npm run build
npm run preview
```

## 🆕 Adding a New Language

### Step 1: Create Translation File

Create a new folder and translation file:

```
public/locales/
└── [new-language-code]/
    └── translation.json
```

Example for Italian:
```
public/locales/it/translation.json
```

### Step 2: Update Language List

Add the language to `components/LanguageSwitcher.tsx`:

```typescript
const languages = [
    // ... existing languages
    { code: 'it', name: 'Italiano', flag: '🇮🇹' },
];
```

### Step 3: Update i18n Configuration

Add the language to `i18n.ts`:

```typescript
supportedLngs: ['en', 'ar', 'de', 'es', 'fr', 'hi', 'ja', 'pt', 'ru', 'zh', 'sa', 'it'],
```

### Step 4: Sync and Build

```bash
npm run build
```

## 🎯 Why Two Locations?

### `public/locales/` (Source)
- ✅ Easy to edit
- ✅ Can be loaded dynamically when online
- ✅ Source of truth for all translations

### `src/locales/` (Bundled)
- ✅ Bundled into the app
- ✅ Works offline in PWA mode
- ✅ No network requests needed
- ✅ Auto-synced from public/locales

## 🚀 Quick Reference

| Task | Command |
|------|---------|
| Sync translations | `npm run sync-translations` |
| Build (auto-syncs) | `npm run build` |
| Development | `npm run dev` |
| Preview production | `npm run preview` |

## ⚠️ Important Notes

1. **Always edit files in `public/locales/`** - never edit `src/locales/` directly
2. **Run sync or build** after making translation changes
3. **The sync is one-way**: `public/locales` → `src/locales`
4. **Git**: You can choose to commit both directories or just `public/locales` and sync on build

## 🔧 Troubleshooting

### Translations not updating in PWA?

1. Clear browser cache and service worker
2. Run `npm run build` to rebuild with latest translations
3. Hard refresh the browser (Ctrl+Shift+R)

### Sync script not working?

Make sure you're in the project root directory and run:
```bash
node scripts/sync-translations.js
```

### Missing translations in offline mode?

Check that:
1. Translations exist in `public/locales/[language]/translation.json`
2. You ran `npm run build` after adding them
3. The language is listed in `supportedLngs` in `i18n.ts`
