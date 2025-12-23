<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/drive/1jFYfs9tDcgF_DUuLAlZWRAYW82zu-lOC

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`


## Deploy to Production

### Build for Root Directory

```bash
npm run build
```

The built files will be in the `dist` folder. Deploy the contents to your web server root.

### Build for Subdirectory (e.g., /pdf-tools/)

1. Set the base path in `.env.local`:
   ```
   VITE_BASE_PATH=/pdf-tools/
   ```
2. Build the app:
   ```bash
   npm run build
   ```
3. Deploy the `dist` folder contents to your subdirectory (e.g., `htdocs/pdf-tools/`)

**Note:** The base path must start and end with a forward slash (e.g., `/pdf-tools/`)

### Deploy with Docker 🐳

The easiest way to deploy this application is using Docker. A complete, self-contained deployment system is available in the `docker/` folder.

**Quick Start:**

```bash
# Navigate to docker folder
cd docker

# Run deployment script
deploy.bat          # Windows
./deploy.sh         # Linux/Mac

# Or use Docker Compose
docker compose up -d --build
```

**Access your application at:** `http://localhost:8080`

**For detailed instructions, see:**
- 📖 [Docker Deployment Guide](DOCKER_DEPLOYMENT.md)
- 🚀 [Quick Start Guide](docker/QUICK_START.md)
- 📚 [Complete Documentation](docker/README.md)

**Features:**
- ✅ Self-contained deployment (all files in `docker/` folder)
- ✅ Multi-stage optimized build
- ✅ Production-ready Nginx configuration
- ✅ Automated deployment scripts
- ✅ Health checks and auto-restart
- ✅ Easy remote deployment

## Revenue Generation (Google AdSense)

To enable Google AdSense for revenue generation:

1. Open your `.env` (for local development) or `.env.production` (for production) file.
2. Provide your AdSense Publisher ID in `VITE_GOOGLE_ADSENSE_CLIENT` (e.g., `ca-pub-XXXXXXXXXXXXXXXX`).
3. (Optional) Provide specific Ad Unit Slot IDs for the sidebar and footer:
   - `VITE_GOOGLE_ADSENSE_SLOT_SIDEBAR`
   - `VITE_GOOGLE_ADSENSE_SLOT_FOOTER`
4. Rebuild the application for the changes to take effect in production.

Ad units will only be rendered if a valid `VITE_GOOGLE_ADSENSE_CLIENT` is provided.

## Features

- **Merge PDFs** - Combine multiple PDF files into one
- **Compress PDF** - Reduce file size with multiple compression options (Lossless, 150 DPI, 72 DPI, or Custom)
- **Split PDF** - Extract specific pages from a PDF
- **Rotate PDF** - Rotate all pages in a PDF
- **Add Page Numbers** - Add page numbers with custom formatting
- **Watermark** - Add text watermarks to PDFs
- **Encrypt PDF** - Password protect and set permissions
- **Edit Metadata** - Modify PDF metadata
- **View PDF** - Preview PDF files in the browser
