# 🐊 CraniumIT - PDF Tools - Complete PDF Toolkit

**Your privacy-first, all-in-one PDF solution** - Process PDFs entirely in your browser with zero server uploads. Fast, secure, and feature-rich.

[![Version](https://img.shields.io/badge/version-1.6.0-6366f1.svg?style=for-the-badge)](https://github.com/zafrullakhan001/pdf-tools)
[![License](https://img.shields.io/badge/license-MIT-10b981.svg?style=for-the-badge)](LICENSE)
[![Docker](https://img.shields.io/badge/docker-ready-2496ed.svg?style=for-the-badge)](docs/DOCKER_DEPLOYMENT.md)
[![PWA](https://img.shields.io/badge/PWA-enabled-9333ea.svg?style=for-the-badge)](https://web.dev/progressive-web-apps/)
[![React 19](https://img.shields.io/badge/React-19-61dafb.svg?style=for-the-badge)](https://react.dev/)

---

## ✨ Why CraniumIT - PDF Tools?

*   🔒 **100% Privacy** - All processing happens in your browser. Your files never leave your device.
*   🚀 **Lightning Fast** - No uploads, no waiting. Instant processing with modern web technologies.
*   🎨 **Premium UI** - Sleek, responsive design with dark mode, glassmorphism, and smooth animations.
*   🤖 **AI-Powered** - Intelligent form filling and document analysis using Google Gemini.
*   📱 **Offline Ready** - Progressive Web App support allows use without an internet connection.
*   🌍 **Global Support** - Full internationalization for English, Arabic, and Hindi.
*   🆓 **Open Source** - Completely free, no subscriptions, no limits.

---

## 🛠️ Feature-Rich Toolkit

### 📄 Advanced Document Management
*   **📖 Pro Viewer** - Advanced PDF reader with book-mode, full-screen, and smooth pan controls.
*   **✍️ Annotate & Edit** - Add text, highlights, stamps, and shapes directly to your PDFs.
*   **🔀 Visual Reorganize** - Drag-and-drop page reordering with real-time preview and bulk actions.
*   **✂️ Precision Split** - Extract specific ranges or split by page with ease.
*   **🔃 Batch Rotate** - Rotate pages individually or in bulk with instant visual feedback.

### 🔍 Intelligence & Forensics
*   **🧠 Advanced OCR** - Extract text from scans with user-tunable contrast, sharpness, and quality filters.
*   **🕵️ Steganography** - Detect and extract hidden data (EOF Injection, Zero-Width, SNOW) with ethical guidelines.
*   **🛠️ Smart Repair** - Recover data from corrupted PDFs by fixing headers and cross-reference tables.
*   **🤖 AI Form Filler** - Automatically map and fill form fields across multiple documents using AI.

### 🔐 Security & Trust
*   **✒️ Digital Signatures** - Sign documents using handwritten signatures or digital certificates (P12).
*   **🔒 High-Grade Encryption** - Secure your files with AES-256 password protection.
*   **🔓 Password Removal** - Decrypt PDFs and remove restrictions while maintaining quality.
*   **#️⃣ Integrity Check** - Generate SHA-256 hashes to verify document authenticity.

### 🎨 Personalization
*   **🔢 Dynamic Numbering** - Add customizable page numbers with batch processing support.
*   **💧 Pro Watermarks** - Overlay text or image watermarks with precise opacity and position control.
*   **📝 Metadata Master** - Edit document properties with an integrated SEO checklist.
*   **🔄 Universal Converter** - Convert between PDF and various formats (Images, Word, etc.).

---

## 🚀 Deployment Options

### 🐳 Option 1: Docker (Recommended for Production)

The fastest and most isolated way to deploy CraniumIT - PDF Tools. Optimized for performance and security.

```bash
# 1. Clone the repository
git clone https://github.com/zafrullakhan001/pdf-tools.git
cd pdf-tools

# 2. Automated deployment (Choose your OS)
# Windows:
cd docker && .\deploy.bat
# Linux/Mac:
cd docker && chmod +x deploy.sh && ./deploy.sh

# OR use Docker Compose directly
docker compose up -d --build
```
*   **Access at:** `http://localhost:8080`
*   **Detailed Guide:** [Docker Deployment Guide](docs/DOCKER_DEPLOYMENT.md)

### 🐘 Option 2: XAMPP / Apache

Ideal for local Windows environments or shared hosting that supports Apache.

```bash
# 1. Build the project
npm run build

# 2. Configure Apache
# Ensure .htaccess is in your root folder and mod_rewrite is enabled.
# Access your app at http://localhost/pdf-tools/
```
*   **Detailed Guide:** [Apache Setup Guide](docs/APACHE-SETUP.md)

### ☁️ Option 3: Static Hosting (Vercel, Netlify, GitHub Pages)

CraniumIT - PDF Tools is a purely client-side SPA and can be hosted on any static provider.

1.  **Vercel/Netlify**: Just point to the repository and set the build command to `npm run build` and output directory to `dist/`.
2.  **GitHub Pages**: Use the `gh-pages` branch or a GitHub Action to deploy the `dist/` folder.

### 💻 Option 4: Local Development

For developers who want to contribute or customize the app.

```bash
# Install dependencies
npm install

# Start development server
npm run dev
```
*   **Note:** For AI features, create a `.env.local` file with `GEMINI_API_KEY=your_key`.

---

## 🏗️ Technology Stack

| Category | Technologies |
| :--- | :--- |
| **Core** | React 19, TypeScript, Vite 6 |
| **PDF Logic** | PDF-lib, PDF.js, Tesseract.js |
| **Styling** | TailwindCSS, Lucide Icons |
| **I18n** | i18next (EN, AR, HI) |
| **AI** | Google Gemini API (via Open Router) |
| **Infrastructure** | Docker, Nginx, Apache (.htaccess), PWA |

---

## 📱 Progressive Web App

Install CraniumIT - PDF Tools on your desktop or mobile device for a native experience:
1. Open the app in a modern browser.
2. Click the **Install** icon in the address bar.
3. Access all tools (except AI) even when offline!

---

## 🤝 Contributing & Support

We love contributions! Whether it's a bug report, feature request, or a pull request, your help is appreciated.

*   **Issues:** [Report a Bug](https://github.com/zafrullakhan001/pdf-tools/issues)
*   **Discussions:** [Share Ideas](https://github.com/zafrullakhan001/pdf-tools/discussions)
*   **License:** MIT

<div align="center">
  <br />
  <p><b>Made with ❤️ for the privacy-conscious community.</b></p>
  <sub>Built by <a href="https://github.com/zafrullakhan001">Zafrulla Khan</a> and contributors.</sub>
</div>
