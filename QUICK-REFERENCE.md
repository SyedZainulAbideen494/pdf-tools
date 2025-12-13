# PDF Tools - Quick Reference

## Development vs Production

### 🔧 Development Mode
```bash
npm run dev
```
- **URL**: https://localhost:3000/
- **Features**: Hot reload, source maps, fast refresh
- **Use when**: Actively coding and testing changes

### 🚀 Production Mode (Apache)
```bash
npm run build:deploy
```
- **URL**: https://localhost/pdf-tools/
- **Features**: Optimized build, helpful deployment messages
- **Use when**: Ready to deploy or test production build
- **Note**: Does not restart Apache (to avoid outages)
## Common Commands

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server |
| `npm run build` | Build for production |
| `npm run build:deploy` | Build + show deployment info ⭐ |
| `npm run preview` | Preview production build locally |
## Quick Troubleshooting

### Issue: Changes not showing up
**Solution**: Run `npm run build:deploy` to rebuild and restart Apache

### Issue: MIME type errors for .js files
**Solution**: Restart Apache (or use `npm run build:deploy`)

### Issue: 404 errors
**Solution**: Check that `.htaccess` file exists and Apache has been restarted

## File Structure

```
pdf-tools/
├── src/                    # Source files (edit these)
├── dist/                   # Built files (auto-generated)
├── .htaccess              # Apache configuration
├── .env.production        # Production environment variables
└── scripts/
    └── restart-apache.js  # Apache restart script
```

## Environment Variables

- **Development**: Uses `.env` or `.env.development`
- **Production**: Uses `.env.production`

Make sure to set your `GEMINI_API_KEY` in the appropriate file!

## URLs

- **Development**: https://localhost:3000/
- **Production**: https://localhost/pdf-tools/

---

**Pro Tip**: Use `npm run build:deploy` for the easiest deployment workflow! 🎉
