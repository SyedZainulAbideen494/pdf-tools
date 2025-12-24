<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# 🐊 PDF Gator - Complete PDF Toolkit

**Your privacy-first, all-in-one PDF solution** - Process PDFs entirely in your browser with zero server uploads. Fast, secure, and feature-rich.

[![Version](https://img.shields.io/badge/version-1.6.0-blue.svg)](https://github.com/zafrullakhan001/pdf-tools)
[![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![Docker](https://img.shields.io/badge/docker-ready-brightgreen.svg)](DOCKER_DEPLOYMENT.md)
[![PWA](https://img.shields.io/badge/PWA-enabled-purple.svg)](https://web.dev/progressive-web-apps/)

---

## ✨ Why PDF Gator?

- 🔒 **100% Privacy** - All processing happens in your browser. Your files never leave your device.
- 🚀 **Lightning Fast** - No uploads, no waiting. Instant processing with modern web technologies.
- 🎨 **Beautiful UI** - Modern, responsive design with dark mode support.
- 🤖 **AI-Powered** - Intelligent form filling and document analysis using Google Gemini.
- 📱 **Progressive Web App** - Install on any device and use offline.
- 🌍 **Multi-language** - Full internationalization support (i18next).
- 🆓 **Completely Free** - No subscriptions, no hidden fees, no limits.

---

## 🛠️ Complete Feature Set

### 📄 Document Management
- **📖 PDF Viewer & Reader** - Advanced viewer with zoom, rotation, and text selection
- **✍️ Annotate & Edit** - Add text, drawings, highlights, shapes, and comments
- **✒️ Digital Signatures** - Sign documents with handwritten or typed signatures
- **🔏 Certificate Signing** - Create and verify digitally signed PDFs with certificates
- **🔀 Merge PDFs** - Combine multiple files with drag-and-drop reordering
- **✂️ Split PDFs** - Extract pages by range or split into individual files
- **🔄 Reorganize Pages** - Reorder, delete, duplicate, and rotate pages visually
- **🔃 Rotate PDFs** - Rotate pages individually or in bulk (90°, 180°, 270°)

### 🎨 Customization & Enhancement
- **🔢 Page Numbers** - Add customizable page numbers with batch processing support
- **💧 Watermarks** - Add text or image watermarks with position control
- **📝 Metadata Editor** - Edit title, author, subject, keywords with SEO checklist
- **🔄 Format Conversion** - Convert PDFs to/from images, Word, Excel, and more

### 🔐 Security & Privacy
- **🔒 Encrypt & Protect** - Password protection with AES-256 encryption
- **🔓 Decrypt PDFs** - Remove passwords while preserving quality
- **#️⃣ Hash Generator** - Generate SHA-256 hashes for integrity verification
- **🕵️ Steganography Detection** - Detect hidden data, EOF injection, zero-width characters, and SNOW

### 🔧 Advanced Tools
- **📋 Automated Form Filler** - AI-powered batch form filling across multiple documents
- **🛠️ PDF Repair** - Recover corrupted PDFs by fixing headers and cross-references
- **🗜️ Compress & Optimize** - Reduce file size with quality presets (Lossless, 150 DPI, 72 DPI, Custom)

### 📚 Resources
- **❓ Help & Support** - Comprehensive FAQ and usage guides
- **🔐 Privacy Guides** - Learn about secure PDF handling and best practices
- **ℹ️ About** - Application information and version details

---

## 🚀 Quick Start

### Option 1: Docker Deployment (Recommended) 🐳

The fastest way to get PDF Gator running in production:

```bash
# Clone the repository
git clone https://github.com/zafrullakhan001/pdf-tools.git
cd pdf-tools/docker

# Windows
deploy.bat

# Linux/Mac
chmod +x deploy.sh
./deploy.sh

# Or use Docker Compose
docker compose up -d --build
```

**Access at:** `http://localhost:8080`

**Docker Features:**
- ✅ One-command deployment
- ✅ Production-ready Nginx configuration
- ✅ Optimized multi-stage build (~100-150 MB)
- ✅ Health checks and auto-restart
- ✅ Gzip compression enabled
- ✅ Security headers configured
- ✅ Perfect for self-hosting

**📖 Full Docker Documentation:**
- [Docker Deployment Guide](DOCKER_DEPLOYMENT.md) - Complete deployment instructions
- [Quick Start Guide](docker/QUICK_START.md) - Get running in 5 minutes
- [Docker README](docker/README.md) - Advanced configuration

### Option 2: Local Development

**Prerequisites:** Node.js 18+ and npm

```bash
# Clone the repository
git clone https://github.com/zafrullakhan001/pdf-tools.git
cd pdf-tools

# Install dependencies
npm install

# Set up environment (optional - for AI features)
echo "GEMINI_API_KEY=your_api_key_here" > .env.local

# Start development server
npm run dev
```

**Access at:** `http://localhost:5173`

### Option 3: Production Build

```bash
# Build for production
npm run build

# Preview production build
npm run preview
```

The built files will be in the `dist/` folder ready for deployment to any static hosting service.

#### Deploy to Subdirectory

If deploying to a subdirectory (e.g., `example.com/pdf-tools/`):

1. Set the base path in `.env.local`:
   ```bash
   VITE_BASE_PATH=/pdf-tools/
   ```
2. Build: `npm run build`
3. Deploy the `dist/` contents to your subdirectory

---

## 🏗️ Technology Stack

- **Frontend:** React 19 + TypeScript
- **Build Tool:** Vite 6
- **PDF Processing:** PDF-lib, PDF.js
- **UI Framework:** TailwindCSS
- **Icons:** Lucide React
- **Internationalization:** i18next
- **AI Integration:** Google Gemini API
- **Encryption:** node-forge, AES-256
- **PWA:** vite-plugin-pwa
- **Deployment:** Docker + Nginx

---

## 🌟 Key Highlights

### Privacy-First Architecture
All PDF processing happens **100% client-side** in your browser using WebAssembly and modern JavaScript APIs. Your files never touch our servers.

### AI-Powered Intelligence
- **Smart Form Filling:** Automatically detect and fill form fields across multiple documents
- **Intelligent Field Mapping:** AI understands context and maps data correctly
- **Document Analysis:** Advanced PDF structure analysis and repair

### Professional Features
- **Batch Processing:** Process multiple files simultaneously
- **Export Options:** JSON, text, and binary export formats
- **Quality Preservation:** Lossless compression and encryption options
- **Advanced Security:** AES-256 encryption, digital signatures, steganography detection

### Developer Friendly
- **Open Source:** MIT licensed
- **Well Documented:** Comprehensive guides and inline documentation
- **Easy to Deploy:** Docker, static hosting, or CDN
- **Extensible:** Modular architecture for easy feature additions

---

## 📦 Installation Methods

### Docker Compose (Production)
```yaml
version: '3.8'
services:
  pdf-gator:
    build: .
    ports:
      - "8080:80"
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost/"]
      interval: 30s
      timeout: 10s
      retries: 3
```

### Static Hosting
Deploy the `dist/` folder to:
- **Netlify:** Drag and drop the `dist` folder
- **Vercel:** `vercel --prod`
- **GitHub Pages:** Push to `gh-pages` branch
- **AWS S3:** `aws s3 sync dist/ s3://your-bucket/`
- **Any Web Server:** Copy `dist/` contents to web root

### Apache/Nginx
See [APACHE-SETUP.md](APACHE-SETUP.md) for detailed Apache configuration.

---

## 🔧 Configuration

### Environment Variables

Create a `.env.local` file:

```bash
# Optional: Enable AI features (Form Filler)
GEMINI_API_KEY=your_gemini_api_key

# Optional: Base path for subdirectory deployment
VITE_BASE_PATH=/pdf-tools/

# Optional: Google AdSense (monetization)
VITE_GOOGLE_ADSENSE_CLIENT=ca-pub-XXXXXXXXXXXXXXXX
VITE_GOOGLE_ADSENSE_SLOT_SIDEBAR=1234567890
VITE_GOOGLE_ADSENSE_SLOT_FOOTER=0987654321
```

### Docker Configuration

Edit `docker/.env.docker`:

```bash
# Port configuration
HOST_PORT=8080
NGINX_PORT=80

# Optional: AI features
GEMINI_API_KEY=your_api_key_here
```

---

## 📱 Progressive Web App (PWA)

PDF Gator can be installed as a standalone app on any device:

1. Visit the web app in your browser
2. Click the install prompt or use browser menu
3. Use offline with full functionality (except AI features)

**PWA Features:**
- 📴 Offline support
- 🏠 Add to home screen
- ⚡ Fast loading with service worker caching
- 📱 Native app experience

---

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

---

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

## 🙏 Acknowledgments

- Built with [React](https://react.dev/) and [Vite](https://vitejs.dev/)
- PDF processing powered by [PDF-lib](https://pdf-lib.js.org/) and [PDF.js](https://mozilla.github.io/pdf.js/)
- AI capabilities via [Google Gemini](https://ai.google.dev/)
- Icons by [Lucide](https://lucide.dev/)

---

## 📞 Support

- **Documentation:** Check the [Help](components/tools/HelpTool.tsx) section in the app
- **Privacy Guides:** Learn about [secure PDF handling](components/tools/PrivacyGuides.tsx)
- **Issues:** [GitHub Issues](https://github.com/zafrullakhan001/pdf-tools/issues)
- **Discussions:** [GitHub Discussions](https://github.com/zafrullakhan001/pdf-tools/discussions)

---

## 🌐 Links

- **Live Demo:** [View in AI Studio](https://ai.studio/apps/drive/1jFYfs9tDcgF_DUuLAlZWRAYW82zu-lOC)
- **Repository:** [GitHub](https://github.com/zafrullakhan001/pdf-tools)
- **Docker Hub:** *(Coming soon)*

---

<div align="center">

**Made with ❤️ for privacy-conscious PDF users everywhere**

[⭐ Star this repo](https://github.com/zafrullakhan001/pdf-tools) | [🐛 Report Bug](https://github.com/zafrullakhan001/pdf-tools/issues) | [💡 Request Feature](https://github.com/zafrullakhan001/pdf-tools/issues)

</div>
