# 🔄 Translation Sync Workflow - Quick Guide

## Visual Workflow

```
┌─────────────────────────────────────────────────────────────┐
│  Step 1: Edit Translations                                  │
│  📝 Edit: public/locales/[lang]/translation.json            │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│  Step 2: Sync (Automatic or Manual)                         │
│                                                              │
│  Automatic (Recommended):                                   │
│  $ npm run build          ← Syncs automatically             │
│                                                              │
│  Manual:                                                     │
│  $ npm run sync-translations                                │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│  Step 3: Files Synced                                       │
│  ✅ public/locales → src/locales                            │
│  ✅ Bundled for offline PWA use                             │
└─────────────────────────────────────────────────────────────┘
```

## File Structure

```
pdf-tools/
├── public/
│   └── locales/              ← SOURCE OF TRUTH (Edit here!)
│       ├── en/
│       │   └── translation.json
│       ├── es/
│       │   └── translation.json
│       └── ...
│
├── src/
│   └── locales/              ← BUNDLED (Auto-synced, don't edit!)
│       ├── en/
│       │   └── translation.json
│       ├── es/
│       │   └── translation.json
│       └── ...
│
└── scripts/
    └── sync-translations.js  ← Sync script
```

## Common Commands

| What you want to do | Command |
|---------------------|---------|
| 🔄 Sync translations only | `npm run sync-translations` |
| 🏗️ Build (auto-syncs first) | `npm run build` |
| 🚀 Dev mode | `npm run dev` |
| 👀 Preview production | `npm run preview` |

## When to Sync?

### ✅ Sync is needed when:
- You add a new translation key
- You update existing translations
- You add a new language
- Before building for production

### ❌ Sync is NOT needed when:
- Just running dev mode (`npm run dev`)
- Making code changes (non-translation)
- The sync already ran with `npm run build`

## Quick Tips

💡 **Tip 1**: The `prebuild` script automatically syncs before every build
```bash
npm run build  # Syncs automatically!
```

💡 **Tip 2**: Always edit `public/locales`, never `src/locales`
```
✅ Edit:  public/locales/en/translation.json
❌ Don't: src/locales/en/translation.json
```

💡 **Tip 3**: Test offline functionality
```bash
npm run build
npm run preview
# Then disconnect from internet and test language switching
```

## Troubleshooting

### Problem: Translations not updating?
**Solution**: Run sync manually
```bash
npm run sync-translations
npm run build
```

### Problem: PWA not working offline?
**Solution**: Clear cache and rebuild
```bash
# Clear browser cache (Ctrl+Shift+Delete)
npm run build
# Hard refresh (Ctrl+Shift+R)
```

### Problem: New language not appearing?
**Solution**: Check all 3 places
1. ✅ File exists in `public/locales/[lang]/translation.json`
2. ✅ Added to `LanguageSwitcher.tsx` languages array
3. ✅ Added to `i18n.ts` supportedLngs array
4. ✅ Run `npm run build`
