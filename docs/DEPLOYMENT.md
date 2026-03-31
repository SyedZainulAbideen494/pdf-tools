# CraniumIT - PDF Tools - Deployment Guide
 
 ## Overview
 
 CraniumIT - PDF Tools can be deployed to either the root directory of your web server or to a subdirectory. The application uses Vite's base path configuration to handle both scenarios.

## Configuration

### Environment Variables

Create or update `.env.local` with the following variables:

```env
# Required: Gemini API Key for AI features
GEMINI_API_KEY=your_api_key_here

# Optional: Base path for deployment
# Leave empty or set to '/' for root deployment
# Set to '/pdf-tools/' for subdirectory deployment
VITE_BASE_PATH=/pdf-tools/
```

## Deployment Scenarios

### Scenario 1: Deploy to Root Directory

**Example:** `https://yourdomain.com/`

1. **Build the application:**
   ```bash
   npm run build
   ```

2. **Deploy:**
   - Copy all contents from the `dist` folder to your web server's root directory
   - Example: `htdocs/` or `public_html/`

3. **Access:**
   - Navigate to `https://yourdomain.com/`

### Scenario 2: Deploy to Subdirectory

**Example:** `https://yourdomain.com/pdf-tools/`

1. **Set the base path in `.env.local`:**
   ```env
   VITE_BASE_PATH=/pdf-tools/
   ```
   
   **Important:** The base path must:
   - Start with a forward slash `/`
   - End with a forward slash `/`
   - Match your deployment directory name

2. **Build the application:**
   ```bash
   npm run build
   ```

3. **Deploy:**
   - Create the subdirectory on your web server (e.g., `htdocs/pdf-tools/`)
   - Copy all contents from the `dist` folder to this subdirectory

4. **Access:**
   - Navigate to `https://yourdomain.com/pdf-tools/`

## XAMPP Deployment Example

For local XAMPP deployment:

### Root Deployment
```bash
# Build
npm run build

# Copy to XAMPP htdocs root
xcopy /E /I /Y dist\* C:\xampp\htdocs\

# Access at: http://localhost/
```

### Subdirectory Deployment
```bash
# Set base path in .env.local
# VITE_BASE_PATH=/pdf-tools/

# Build
npm run build

# Copy to XAMPP htdocs subdirectory
xcopy /E /I /Y dist\* C:\xampp\htdocs\pdf-tools\

# Access at: http://localhost/pdf-tools/
```

## Troubleshooting

### Issue: 404 errors for assets

**Cause:** Base path not configured correctly

**Solution:**
1. Verify `VITE_BASE_PATH` in `.env.local` matches your deployment directory
2. Ensure the path starts and ends with `/`
3. Rebuild the application after changing the base path

### Issue: Blank page after deployment

**Cause:** Incorrect base path or missing files

**Solution:**
1. Check browser console for errors
2. Verify all files from `dist` folder were copied
3. Ensure base path matches the actual deployment location

### Issue: API features not working

**Cause:** Missing or incorrect Gemini API key

**Solution:**
1. Verify `GEMINI_API_KEY` is set in `.env.local`
2. Rebuild the application after adding the API key
3. Check browser console for API-related errors

## Build Optimization

The build configuration includes:

- **Code Splitting:** Separate chunks for PDF libraries and React
- **Asset Optimization:** Compressed CSS and JS files
- **Tree Shaking:** Removes unused code
- **Minification:** Reduces file sizes

### Manual Chunks

The following libraries are split into separate chunks:
- `pdf-lib` - PDF manipulation library
- `pdfjs-dist` - PDF rendering library
- `react-vendor` - React and ReactDOM

This improves initial load time and caching efficiency.

## Security Notes

1. **API Key:** Never commit `.env.local` to version control
2. **HTTPS:** Use HTTPS in production for secure API communication
3. **File Upload:** All PDF processing happens client-side (no server upload)

## Performance Tips

1. **CDN:** Consider using a CDN for static assets
2. **Caching:** Configure proper cache headers on your web server
3. **Compression:** Enable gzip/brotli compression on your server
4. **HTTPS/2:** Use HTTP/2 for better performance

## Support

For issues or questions:
- Check the browser console for errors
- Verify all deployment steps were followed
- Ensure the base path configuration is correct
