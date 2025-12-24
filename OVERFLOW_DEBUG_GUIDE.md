# Vertical Overflow Debugging Guide

## Steps to Diagnose the Issue

### 1. Hard Refresh Browser
- **Windows/Linux**: Press `Ctrl + Shift + R` or `Ctrl + F5`
- **Mac**: Press `Cmd + Shift + R`
- **Alternative**: Clear cache in DevTools:
  - Press F12
  - Right-click the refresh button
  - Select "Empty Cache and Hard Reload"

### 2. Inspect the Black Area
1. Press `F12` to open DevTools
2. Click the "Select Element" tool (or press `Ctrl+Shift+C`)
3. Click on the black area
4. In the Elements panel, note:
   - What element is selected?
   - What are its dimensions (width x height)?
   - What CSS classes does it have?
   - Check the Computed tab for actual height values

### 3. Check Which Tool You're Using
- Are you testing the **Annotate** tool or **Viewer** tool?
- The fixes were applied to both, but confirm which one has the issue

### 4. Take a Screenshot
Please provide:
- Screenshot showing the black area
- Screenshot of DevTools with the black element inspected
- Browser console (F12 → Console tab) - any errors?

### 5. Browser Cache Check
Sometimes CSS doesn't update due to caching. Verify your CSS file:
- In DevTools, go to Sources tab
- Find `index-*.css` file
- Search for the classes we modified:
  - `flex-1 flex flex-col min-h-0 h-0`
  - Should NOT find `pb-16` anywhere

### 6. Manual CSS Override Test
Try this temporary fix in DevTools Console:
```javascript
// Run this in the console to test if it's a CSS caching issue
document.querySelectorAll('[class*="flex-1"]').forEach(el => {
  if (el.style) {
    el.style.height = '0';
    el.style.minHeight = '0';
  }
});
```

If this fixes it → It's a caching issue
If it doesn't fix it → The problem is elsewhere

### 7. Check Network Tab
1. Open DevTools → Network tab
2. Refresh the page
3. Look for the main JS bundle (e.g., `index-XXXXX.js`)
4. Check the timestamp - should be very recent
5. If it's old → browsers is serving cached version

### 8. Window Size
- Try resizing your browser window
- Does the black area change size?
- Does it disappear at certain sizes?

## Common Issues

### Issue: Browser Cache
**Solution**: 
- Clear all browser data for localhost
- Use incognito/private mode
- Disable cache in DevTools (Network tab → Disable cache checkbox)

### Issue: Service Worker
**Solution**:
- DevTools → Application tab → Service Workers
- Click "Unregister" for the service worker
- Refresh page

### Issue: Build didn't pick up changes
**Solution**:
```bash
# Clean build
rm -rf dist/
npm run build
```

## Information Needed

Please provide the following information:
1. **Browser**: Chrome/Firefox/Edge/Safari + version
2. **OS**: Windows/Mac/Linux
3. **Screen resolution**: e.g., 1920x1080
4. **Tool being used**: Annotate/Viewer/Other
5. **Screenshot**: Current state with DevTools
6. **Console errors**: Any red errors in console?
7. **Element inspection**: What element is the black area?

## Quick Test

Try opening this URL in a NEW incognito window:
`http://localhost:5173/#annotate`

Does the issue still happen in incognito?
- **Yes** → Problem is in the code
- **No** → Problem is browser cache/service worker
