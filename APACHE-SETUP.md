# Apache Setup Guide for PDF Tools

## Quick Start

Your app is now configured to work with Apache! Here's what you need to know:

## Access Your App

After building, access your app at:
```
https://localhost/pdf-tools/
```

**No dev server needed!** Apache serves the static files directly from the `dist` folder.

## How It Works

1. **Build Process**: `npm run build` creates optimized files in the `dist/` folder
2. **Apache Serving**: The `.htaccess` file redirects requests to the `dist/` folder
3. **Base Path**: The production build uses `/pdf-tools/` as the base path (configured in `.env.production`)

## Complete Workflow

### For Development
```bash
npm run dev
```
- Runs on https://localhost:3000/
- Hot reload enabled
- Use this while coding

### For Production (Apache) - Easy Way ⭐
```bash
npm run build:deploy
```
- Builds the project for production
- Shows deployment instructions
- **Does not restart Apache** (to avoid outages)
- Access at https://localhost/pdf-tools/
- Restart Apache manually only if `.htaccess` was modified

### For Production (Apache) - Manual Way
```bash
npm run build
```
- Creates optimized files in `dist/`
- Access at https://localhost/pdf-tools/

## Important Files

- **`.htaccess`**: Redirects Apache requests to the `dist/` folder
- **`.env.production`**: Sets `VITE_BASE_PATH=/pdf-tools/` for correct asset paths
- **`vite.config.ts`**: Configured to output to `dist/` folder

## Troubleshooting

### Issue: "Failed to load module script" error
**Solution**: Make sure you've run `npm run build` and you're accessing the correct URL

### Issue: .htaccess not working (still need /dist/ in URL)
**Solutions**:
1. **Restart Apache** - `.htaccess` changes require Apache restart:
   - Open XAMPP Control Panel
   - Stop Apache
   - Start Apache again
   
2. **Check Apache Error Log** at `C:\xampp\apache\logs\error.log` for rewrite errors

3. **Alternative: Use the deploy script**:
   ```bash
   .\deploy.bat
   ```
   This copies files from `dist/` to root, so you don't need `.htaccess`

### Issue: Assets not loading (404 errors)
**Solution**: Check that `VITE_BASE_PATH` in `.env.production` matches your Apache path

### Issue: Blank page after navigation
**Solution**: The `.htaccess` file handles SPA routing - make sure it's in place and Apache has been restarted

## Apache Requirements

Make sure Apache has `mod_rewrite` enabled:
1. Open `C:\xampp\apache\conf\httpd.conf`
2. Find the line: `#LoadModule rewrite_module modules/mod_rewrite.so`
3. Remove the `#` to uncomment it
4. Restart Apache

## Environment Variables

For production, make sure to update `.env.production` with your actual Gemini API key:
```
GEMINI_API_KEY=your_actual_api_key_here
```

## Deployment Checklist

- [ ] Run `npm run build`
- [ ] Verify `.htaccess` exists in the root folder
- [ ] Check that `dist/` folder has files
- [ ] Ensure Apache `mod_rewrite` is enabled
- [ ] Access https://localhost/pdf-tools/
- [ ] Stop the dev server (`npm run dev`) - you don't need it!

## File Structure

```
pdf-tools/
├── dist/              # Built files (served by Apache)
│   ├── index.html
│   └── assets/
├── .htaccess          # Apache configuration
├── .env.production    # Production environment variables
└── src files...       # Source code (not served)
```

## Summary

✅ **Development**: `npm run dev` → https://localhost:3000/
✅ **Production**: `npm run build` → https://localhost/pdf-tools/
❌ **Don't**: Run dev server for production use
