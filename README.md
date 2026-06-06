<div align="center">

<img src="public/PDFZAF.png" alt="PDFZaf Logo" width="120" />

# PDFZaf — PDF Tools

### The privacy-first, all-in-one PDF toolkit that runs entirely in your browser

**Merge · Split · Compress · Convert · Sign · OCR · Repair · Encrypt — 40+ tools, zero uploads, 100% free.**

[![Version](https://img.shields.io/badge/version-1.6.1-6366f1?style=for-the-badge)](https://github.com/zafrullakhan001/pdf-tools)
[![License](https://img.shields.io/badge/license-MIT-10b981?style=for-the-badge)](LICENSE)
[![Privacy](https://img.shields.io/badge/files%20stay%20local-🔒%20private-f59e0b?style=for-the-badge)](#-privacy-by-design)
[![Docker](https://img.shields.io/badge/docker-ready-2496ed?style=for-the-badge)](docs/DOCKER_DEPLOYMENT.md)
[![PWA](https://img.shields.io/badge/PWA-offline%20ready-9333ea?style=for-the-badge)](docs/pwa/PWA-INSTALLATION-GUIDE.md)
[![React 19](https://img.shields.io/badge/React-19-61dafb?style=for-the-badge)](https://react.dev/)

[Live Demo](#-quick-start) · [Features](#-complete-toolkit) · [Branding](#-white-label-branding) · [Deploy](#-deployment) · [Contribute](#-contributing)

</div>

---

## Why PDFZaf?

Most online PDF tools upload your documents to remote servers. **PDFZaf is different.** Every operation — merge, encrypt, OCR, digital signatures, even AI form filling — runs **client-side in your browser**. Your files never leave your device unless you choose to share them.

| | Cloud PDF tools | **PDFZaf** |
|---|---|---|
| File uploads | Required | **Never** |
| Account / subscription | Often required | **Free, no account** |
| Offline use | Rare | **PWA — works offline** |
| Open source | Usually closed | **MIT licensed** |
| Self-host & white-label | No | **Yes — PHP branding API + menu control** |
| Tool count | Limited per site | **40+ tools in one app** |

---

## Highlights

| | Feature | What you get |
|---|---|---|
| 🔒 | **Privacy by design** | 100% client-side processing — no server uploads, no tracking of file contents |
| ⚡ | **Instant results** | No queue, no bandwidth wait — process locally at full device speed |
| 🎨 | **Premium UI** | Dark mode, glassmorphism, responsive desktop & mobile layouts |
| 🤖 | **AI-powered** | Automated form filling & document analysis via Google Gemini |
| 📱 | **Offline PWA** | Install on desktop or mobile; core tools work without internet |
| 🌍 | **11 languages** | English, Arabic, Hindi, Spanish, French, German, Portuguese, Japanese, Chinese, Russian, Sanskrit |
| 🏷️ | **White-label ready** | Logo, favicon, colors, footer, SEO, ads, menu visibility, and PDF producer metadata |
| 🆓 | **Open source** | MIT license — free forever, no limits, no paywalls |

---

## Complete Toolkit

### View & Edit
| Tool | Description |
|---|---|
| **PDF Viewer & Signer** | Advanced reader with book mode, fullscreen, zoom, pan, and print |
| **Annotate & Edit** | Draw, highlight, add text, stamps, and shapes directly on pages |
| **Cert Sign & Verify** | Handwritten signatures, P12 digital certificates, and authenticity verification |

### Organize
| Tool | Description |
|---|---|
| **Merge PDF** | Combine multiple PDFs into one document |
| **Split PDF** | Extract page ranges or split into individual files |
| **Reorganize PDF** | Drag-and-drop page reordering with live preview |
| **Rotate PDF** | Rotate individual pages or entire documents |

### Enhance
| Tool | Description |
|---|---|
| **Compress PDF** | Reduce file size while preserving quality |
| **Repair PDF** | Recover data from corrupted files (header & xref repair) |
| **Watermark** | Text or image overlays with opacity and position control |
| **Page Numbers** | Custom numbering with batch support |
| **Metadata & Info** | Edit title, author, keywords, and document properties |

### Convert & Transform
| Tool | Description |
|---|---|
| **Image to PDF** | Combine JPG, PNG, WebP into a single PDF |
| **PDF to Image** | Export pages as PNG, JPG, or WebP |
| **Image Converter** | Resize and convert between image formats |
| **Image ↔ SVG** | Raster-to-SVG and SVG-to-raster conversion |
| **PDF to Word / Office** | Export to editable Office formats |
| **Extract Text** | Pull plain text from any PDF |
| **PDF ↔ Base64** | Encode or decode PDFs as Base64 strings |
| **Mirror PDF** | Flip pages horizontally |
| **Compare PDF** | Visual diff between two documents |
| **Flatten PDF** | Burn annotations and form fields into the page |
| **Grayscale** | Convert color PDFs to grayscale |
| **Scramble / Unscramble** | Obfuscate or restore pages with a key |
| **PDF/A Archive** | Convert to long-term archival PDF/A format |
| **Expire PDF** | Set a document expiration date |
| **OCR PDF** | Scans → editable text, Word, or HTML (Tesseract.js) |
| **AI Form Filler** | Bulk auto-fill forms across documents (Gemini) |

### Security & Forensics
| Tool | Description |
|---|---|
| **Protect & Unlock** | AES-256 password encryption and restriction removal |
| **Generate Hash** | SHA-256 integrity verification |
| **Steganography Detection** | Find hidden data — EOF injection, zero-width chars, SNOW |
| **Privacy Guides** | Best practices for secure PDF handling |

---

## Privacy by Design

```mermaid
flowchart LR
    A[Your PDF] --> B[Browser]
    B --> C[PDF-lib / PDF.js / Tesseract]
    C --> D[Processed PDF]
    D --> E[Download locally]
    B -.->|Never sent| X[Remote servers]
```

- **No file uploads** — processing uses Web Workers and in-memory buffers
- **No accounts** — start using tools immediately
- **Optional AI** — Gemini calls only when you use AI features; configure your own API key
- **Self-hostable** — run on your own Apache, Docker, or static host for full control
- **Transparent** — open source; audit the code yourself

---

## White-Label Branding

PDFZaf includes a built-in **branding admin panel** (`#branding`) for organizations that want to deploy their own branded PDF portal — no source-code edits required.

### Appearance

- App name, short name, and subtitle
- Logo, favicon, and PWA icons (192×192, 512×512) — optional auto-resize on upload (logo up to 512 px, favicon 32×32, PWA 192 / 512 px)
- Theme color and footer tagline / copyright
- PDF producer metadata stamped on exported files

### Menu visibility

Control which tools your users see without rebuilding the app:

- **Sidebar menu items** — enable or disable any tool category entry (Viewer, Merge, OCR, etc.); disabled items are hidden from the sidebar and home page, and direct hash URLs are blocked
- **Convert tool tabs** — show or hide individual Convert sub-tabs (Image to PDF, OCR export, PDF/A, and 14 more)
- Mobile tool routes inherit visibility from their desktop parent

### SEO

- Site description, keywords, robots directive, canonical base URL
- Google Search Console verification and Open Graph site name
- Dynamic page titles and meta tags across all tools

### Advertising

Four independent ad placements, each configurable as **none**, **Google AdSense**, or **custom banners**:

| Placement | Where it appears | Recommended custom size |
|---|---|---|
| **Sidebar** | Bottom of navigation panel | 280×280 or 280×120 px |
| **Footer** | Horizontal strip below tool content | 970×90 or 1024×120 px |
| **Left rail** | Vertical slot left of content (2xl+ screens) | 160×600 or 120×600 px (skyscraper) |
| **Right rail** | Vertical slot right of content (2xl+ screens) | 160×600 or 120×600 px (skyscraper) |

Custom banners support PNG, JPG, WebP, GIF, SVG, and PDF with **random** or **round-robin** rotation on each tool/page visit. Optional **start/end dates** schedule campaigns. File limits: **2 MB** (images) and **5 MB** (PDF).

AdSense slot IDs can be set in the **Advertising** tab or via `.env` (see [Environment variables](#environment-variables)).

### Setup

1. Set `BRANDING_ADMIN_KEY` in your `.env` file (or create `data/branding_secret.php`)
2. Build and deploy with PHP 8+ enabled (XAMPP / Apache)
3. Open `https://your-domain/#branding` and enter your admin key
4. Use the **Appearance**, **Menu visibility**, **SEO**, and **Advertising** tabs — changes apply instantly across the app and PWA manifest
5. Runtime config is stored in `data/branding.json`; uploaded assets live under `data/branding/assets/` and `data/branding/custom-ads/` (both gitignored)

See [Environment variables](#environment-variables) — set `BRANDING_ADMIN_KEY` in your `.env` file.

> Branding requires the PHP API (`api/branding.php`). Static-only hosts can still use default PDFZaf branding from `data/branding.default.json`.

---

## Quick Start

### Local development

```bash
git clone https://github.com/zafrullakhan001/pdf-tools.git
cd pdf-tools
npm install

# Create your local config ( .env is gitignored — never commit secrets )
copy .env.example .env   # Windows
# cp .env.example .env   # Linux / macOS

npm run dev
```

Open `http://localhost:3000` (or the URL Vite prints).

### Environment variables

Create a `.env` file in the project root. This file is **gitignored** — copy the template below and fill in your own values. Never commit real API keys or admin secrets.

```env
# ── AI (optional) ────────────────────────────────────────────────────────────
# Google Gemini API key — powers Automated Form Filler and AI document analysis.
# Get a key at https://aistudio.google.com/apikey
GEMINI_API_KEY=your_api_key_here

# ── Deployment ───────────────────────────────────────────────────────────────
# Base URL path where the app is served (must start and end with / for subfolders).
#   Development (Vite dev server): '/' or leave unset
#   XAMPP subdirectory:            '/pdf-tools/'
#   Root domain:                   '/'
# Avoid './' in production on Apache subpaths — missing trailing slash breaks asset MIME types.
VITE_BASE_PATH=/pdf-tools/

# ── White-label branding (PHP / XAMPP / Apache) ─────────────────────────────
# Secret key for the #branding admin panel (api/branding.php).
# Choose a long random string; you enter this key in the app to customize
# logo, favicon, app name, footer text, theme color, and PDF producer metadata.
# Alternative: create data/branding_secret.php returning the same string.
BRANDING_ADMIN_KEY=your-secure-branding-admin-key

# ── Google AdSense (optional) ────────────────────────────────────────────────
# Publisher client ID (format: ca-pub-XXXXXXXXXXXXXXXX)
# Prefer configuring slots in #branding → Advertising tab; .env values are fallbacks.
VITE_GOOGLE_ADSENSE_CLIENT=
VITE_GOOGLE_ADSENSE_SLOT_SIDEBAR=
VITE_GOOGLE_ADSENSE_SLOT_FOOTER=
VITE_GOOGLE_ADSENSE_SLOT_LEFT_RAIL=
VITE_GOOGLE_ADSENSE_SLOT_RIGHT_RAIL=

# ── Local development only (optional) ────────────────────────────────────────
# Proxy /api/* to XAMPP when running npm run dev (see vite.config.ts)
# VITE_DEV_PHP_ORIGIN=http://localhost
# VITE_DEV_PHP_BASE=/pdf-tools
# VITE_USE_SSL=true
# Override analytics API if auto-detection fails (menu_hits.php uses the same base path):
# VITE_PAGE_HITS_API_URL=http://localhost/pdf-tools/api/page_hits.php
```

| Variable | Required | Used by | Description |
|---|---|---|---|
| `GEMINI_API_KEY` | No | Vite build, AI tools | Gemini API key for form filler and smart analysis |
| `VITE_BASE_PATH` | Production | Vite build | Public URL prefix (e.g. `/pdf-tools/` for XAMPP subfolder) |
| `BRANDING_ADMIN_KEY` | For branding | PHP `api/branding.php` | Admin secret for `#branding` — appearance, menu visibility, SEO, ads |
| `VITE_GOOGLE_ADSENSE_CLIENT` | No | Frontend | AdSense publisher ID (optional fallback; prefer Advertising tab in `#branding`) |
| `VITE_GOOGLE_ADSENSE_SLOT_SIDEBAR` | No | Frontend | Sidebar ad slot ID |
| `VITE_GOOGLE_ADSENSE_SLOT_FOOTER` | No | Frontend | Footer ad slot ID |
| `VITE_GOOGLE_ADSENSE_SLOT_LEFT_RAIL` | No | Frontend | Left rail skyscraper ad slot ID (2xl+ layouts) |
| `VITE_GOOGLE_ADSENSE_SLOT_RIGHT_RAIL` | No | Frontend | Right rail skyscraper ad slot ID (2xl+ layouts) |
| `VITE_DEV_PHP_ORIGIN` | No | Vite dev proxy | Apache origin (default `http://localhost`) |
| `VITE_DEV_PHP_BASE` | No | Vite dev proxy | XAMPP folder path (default `/pdf-tools`) |
| `VITE_USE_SSL` | No | Vite dev server | Set `true` to enable HTTPS in local dev |
| `VITE_PAGE_HITS_API_URL` | No | Frontend | Full URL to `page_hits.php` when auto-detection fails |

**Branding key notes**

- `BRANDING_ADMIN_KEY` is read by PHP at runtime — it is **not** bundled into the JavaScript build.
- After changing `.env`, restart Apache (XAMPP) so `api/branding.php` picks up the new key.
- In dev, ensure XAMPP is running so the Vite proxy can reach `/api/branding.php`.
- If `.env` is unavailable on your host, use `data/branding_secret.php`: `<?php return 'your-secure-branding-admin-key';`
- The sidebar can show optional lifetime tool open counts via `api/menu_hits.php` (stored in `data/menu_hits.json`).

### Production build

```bash
npm run build
# Output: dist/ — copy to your web server
```

---

## Deployment

| Method | Best for | Guide |
|---|---|---|
| **Docker** | Production, isolated hosting | [Docker Deployment](docs/DOCKER_DEPLOYMENT.md) |
| **XAMPP / Apache** | Windows local dev, shared hosting | [Apache Setup](docs/APACHE-SETUP.md) |
| **Static (Vercel, Netlify, GitHub Pages)** | CDN, no PHP needed | [Deployment Guide](docs/DEPLOYMENT.md) |
| **Offline / PWA** | Desktop & mobile install | [PWA Installation](docs/pwa/PWA-INSTALLATION-GUIDE.md) |

### Docker (recommended)

```bash
git clone https://github.com/zafrullakhan001/pdf-tools.git
cd pdf-tools/docker
# Windows:
.\deploy.bat
# Linux / macOS:
chmod +x deploy.sh && ./deploy.sh
```

Access at `http://localhost:8080`

### XAMPP

```bash
npm run build
# Copy dist contents to htdocs/pdf-tools/
# Enable mod_rewrite — access at http://localhost/pdf-tools/
```

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, TypeScript, Vite 6, TailwindCSS |
| **PDF engine** | PDF-lib, PDF.js, EmbedPDF, Tesseract.js |
| **Security** | AES-256 encryption, node-forge (P12 certs), SHA-256 hashing |
| **AI** | Google Gemini API |
| **i18n** | i18next — 11 languages |
| **PWA** | vite-plugin-pwa, service worker, offline caching |
| **Backend (optional)** | PHP 8+ — branding API, menu/page analytics, dynamic PWA manifest |
| **Infrastructure** | Docker, Nginx, Apache (.htaccess) |

---

## Progressive Web App

Install PDFZaf like a native app:

1. Open the site in Chrome, Edge, or Safari
2. Click **Install** in the address bar (or use the in-app banner)
3. Use merge, split, compress, encrypt, and more — **even offline**

See the full guide: [PWA Installation](docs/pwa/PWA-INSTALLATION-GUIDE.md)

---

## Project Structure

```
pdf-tools/
├── src/                      # React app — tools, components, services
│   ├── components/tools/     # Individual PDF tools (Merge, OCR, Sign, …)
│   ├── config/               # Menu visibility rules (menuVisibility.ts)
│   ├── contexts/             # BrandingContext — live branding + ads
│   ├── locales/              # Translation files (en, ar, hi, es, …)
│   └── services/             # PDF processing, branding, AI
├── api/                      # PHP endpoints
│   ├── branding.php          # White-label config, asset uploads, custom ads
│   ├── menu_hits.php         # Sidebar tool open counts (optional analytics)
│   └── page_hits.php         # Page view counters
├── data/                     # Runtime data (mostly gitignored on deploy)
│   ├── branding.default.json # Default branding template shipped with repo
│   ├── branding.json         # Live branding config (created on first save)
│   └── branding/             # Uploaded logo, favicon, PWA icons, custom ad files
├── public/                   # Static assets, favicon, PWA icons
├── docker/                   # Docker deployment scripts
├── docs/                     # Deployment, PWA, and implementation guides
└── dist/                     # Production build output (after npm run build)
```

### Gitignored runtime files

When self-hosting, these paths are created at runtime and should **not** be committed:

- `data/branding.json` — saved branding, menu visibility, SEO, and ad settings
- `data/branding/assets/*` — uploaded logo, favicon, and PWA icons
- `data/branding/custom-ads/*` — custom banner uploads
- `data/branding_secret.php` — optional alternative to `BRANDING_ADMIN_KEY` in `.env`
- `data/menu_hits.json` — sidebar tool usage counters
- `.env` — API keys and admin secrets

---

## Contributing

Contributions are welcome — bug reports, feature ideas, translations, and pull requests.

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-tool`)
3. Commit your changes (`git commit -m 'Add amazing tool'`)
4. Push to the branch (`git push origin feature/amazing-tool`)
5. Open a Pull Request

- **Issues:** [Report a bug](https://github.com/zafrullakhan001/pdf-tools/issues)
- **Discussions:** [Share ideas](https://github.com/zafrullakhan001/pdf-tools/discussions)
- **Translations:** Run `npm run sync-translations` after editing locale files

---

## License

Released under the [MIT License](LICENSE). Free to use, modify, and self-host.

---

<div align="center">

**Made with care for the privacy-conscious community.**

Built by [Zafrulla Khan](https://github.com/zafrullakhan001) and contributors.

If PDFZaf saves you time, consider ⭐ starring the repo — it helps others discover privacy-first PDF tools.

</div>
