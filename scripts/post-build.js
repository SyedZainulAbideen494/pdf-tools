import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const indexPath = path.join(__dirname, '..', 'dist', 'index.html');

console.log('🔧 Post-build: Making PWA work offline without web server...');

try {
  let html = fs.readFileSync(indexPath, 'utf8');

  // Replace the inline service worker registration with conditional loading
  const oldPattern = /<link rel="manifest" href="\.\/manifest\.webmanifest"><script id="vite-plugin-pwa:inline-sw">.*?<\/script>/;

  const newCode = `
  <!-- Conditional PWA loading: only when served via HTTP/HTTPS -->
  <script>
    // Only load manifest and service worker when NOT on file:// protocol
    if (window.location.protocol !== 'file:') {
      // Add manifest link
      const manifestLink = document.createElement('link');
      manifestLink.rel = 'manifest';
      manifestLink.href = './manifest.webmanifest';
      document.head.appendChild(manifestLink);
      
      // Register service worker
      if('serviceWorker' in navigator) {
        window.addEventListener('load', () => {
          navigator.serviceWorker.register('./sw.js', { scope: './' })
            .then(reg => console.log('Service Worker registered'))
            .catch(err => console.log('Service Worker registration failed:', err));
        });
      }
    } else {
      console.log('Running from file system - PWA features disabled');
    }
  </script>`;

  if (oldPattern.test(html)) {
    html = html.replace(oldPattern, newCode);
    fs.writeFileSync(indexPath, html, 'utf8');
    console.log('✅ Successfully patched index.html for offline file:// support');
  } else {
    console.log('⚠️  Pattern not found - index.html may have already been patched or format changed');
  }
} catch (error) {
  console.error('❌ Error patching index.html:', error.message);
  process.exit(1);
}
