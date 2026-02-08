#!/usr/bin/env node
/**
 * Package PDF Tools app + source into a zip for easy remote deployment.
 * Produces: pdf-tools-deploy-<version>-<date>.zip
 *   - app/     : built dist + .htaccess + .env.example (drop into web root)
 *   - source/  : full source (no node_modules) for rebuild
 *   - DEPLOY.md: deployment instructions
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawnSync } from 'child_process';
import JSZip from 'jszip';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const EXCLUDE_DIRS = new Set(['node_modules', '.git', 'dist', '.agent_logs', '.agent', '.cache', '.vscode', '.idea']);
const EXCLUDE_FILES = new Set(['.env', '.env.local', '.env.development', '.env.development.local', '.env.production.local', '.env.test.local', '.ngrok-url.txt']);
const EXCLUDE_PATTERNS = [/\.log$/, /\.tmp$/, /\.temp$/, /\.suo$/, /\.swp$/, /Thumbs\.db$/i, /\.DS_Store$/];

function shouldExclude(filePath, name, isDir) {
  if (EXCLUDE_DIRS.has(name)) return true;
  if (EXCLUDE_FILES.has(name)) return true;
  if (isDir) return false;
  return EXCLUDE_PATTERNS.some((re) => re.test(name));
}

function addDirToZip(zip, dirPath, zipPrefix) {
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const ent of entries) {
    const full = path.join(dirPath, ent.name);
    const rel = path.join(zipPrefix, ent.name);
    if (ent.isDirectory()) {
      if (shouldExclude(full, ent.name, true)) continue;
      addDirToZip(zip, full, rel);
    } else {
      if (shouldExclude(full, ent.name, false)) continue;
      const buf = fs.readFileSync(full);
      zip.file(rel.replace(/\\/g, '/'), buf, { binary: true });
    }
  }
}

function getDeployMd() {
  return `# PDF Tools – Deploy on Remote Web Server

This archive contains:
- **app/** – Built app (dist + .htaccess + .htaccess.template + .env.example). Works in **any subfolder**.
- **source/** – Full source code (no node_modules). Use to rebuild or customize.

---

## Deploy to a subfolder (e.g. pdf-tools, my-app)

The built app uses **relative paths**, so the same zip works in any subfolder.

### Default: subfolder \`pdf-tools\`

1. Upload and extract this archive on your server.
2. Copy the contents of **app/** into your web subfolder, e.g. \`/var/www/html/pdf-tools/\` or \`htdocs/pdf-tools/\`.
3. The included **.htaccess** is already set for \`/pdf-tools/\`. No change needed.
4. Ensure Apache \`mod_rewrite\` (and \`mod_headers\` if available) is enabled.
5. Open \`https://your-domain/pdf-tools/\`.

### Any other subfolder (e.g. \`my-pdf-app\`, \`tools/pdf\`)

1. Copy **app/** to your desired path (e.g. \`/var/www/html/my-pdf-app/\`).
2. Create \`.htaccess\` from the template:
   - Copy \`app/.htaccess.template\` to \`app/.htaccess\` (or edit in place).
   - Replace \`{{SUBFOLDER}}\` with your subfolder name **without** leading/trailing slashes.
   - Examples:
     - \`{{SUBFOLDER}}\` → \`my-pdf-app\`  gives  \`RewriteBase /my-pdf-app/\`
     - \`{{SUBFOLDER}}\` → \`tools/pdf\`   gives  \`RewriteBase /tools/pdf/\`
   - **Quick (Linux/Mac):** \`sed 's/{{SUBFOLDER}}/my-pdf-app/g' .htaccess.template > .htaccess\`
   - **Quick (PowerShell):** \`(Get-Content .htaccess.template) -replace '{{SUBFOLDER}}','my-pdf-app' | Set-Content .htaccess\`
3. Upload so your app directory contains **dist/**, **.htaccess**, and the rest of **app/**.
4. Open \`https://your-domain/your-subfolder/\`.

**Directory layout on server (example for \`pdf-tools\`):**
\`\`\`
/var/www/html/pdf-tools/
  .htaccess
  .htaccess.template
  .env.example
  dist/
    index.html
    assets/
    locales/
    ...
\`\`\`

---

## Option B: Rebuild from source

If you need a different base path baked in, or want to customize:

1. Extract the archive. Go to **source/**.
2. Run: \`npm install\`
3. Copy \`.env.example\` to \`.env\` and set \`VITE_BASE_PATH\` (e.g. \`/pdf-tools/\`, \`/my-app/\`, or \`/\` for root).
4. Build: \`npm run build\`
5. Deploy **dist/** and use **.htaccess** or **.htaccess.template** (replace \`{{SUBFOLDER}}\`) as above.

---

## Server requirements

- Any static file server (Apache, Nginx, IIS, etc.).
- For Apache: \`mod_rewrite\` and \`mod_headers\` (for .htaccess) recommended.
- No PHP or database required; the app runs in the browser.
`;
}

function main() {
  const pkgPath = path.join(ROOT, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  const version = pkg.version || '1.0.0';
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const zipName = `pdf-tools-deploy-${version}-${date}.zip`;
  const distPath = path.join(ROOT, 'dist');

  console.log('PDF Tools – Package for deploy');
  console.log('-----------------------------');
  console.log('1. Building app (production)...');

  // Build with relative base path so the same zip works in any subfolder (pdf-tools, my-app, etc.)
  const build = spawnSync('npm', ['run', 'build'], {
    cwd: ROOT,
    shell: true,
    stdio: 'inherit',
    env: { ...process.env, NODE_ENV: 'production', VITE_BASE_PATH: './' },
  });
  if (build.status !== 0) {
    console.error('Build failed. Exiting.');
    process.exit(1);
  }

  if (!fs.existsSync(distPath)) {
    console.error('dist/ not found after build.');
    process.exit(1);
  }

  console.log('2. Creating zip...');
  const zip = new JSZip();

  // app/ = dist + .htaccess (default pdf-tools) + .htaccess.template (any subfolder) + .env.example
  addDirToZip(zip, distPath, 'app/dist');
  const htaccess = path.join(ROOT, '.htaccess');
  const htaccessTemplate = path.join(ROOT, '.htaccess.template');
  if (fs.existsSync(htaccess)) zip.file('app/.htaccess', fs.readFileSync(htaccess));
  if (fs.existsSync(htaccessTemplate)) zip.file('app/.htaccess.template', fs.readFileSync(htaccessTemplate));
  const envExample = path.join(ROOT, '.env.example');
  if (fs.existsSync(envExample)) zip.file('app/.env.example', fs.readFileSync(envExample));

  // source/ = full project excluding node_modules, .git, dist, secrets
  const sourceFiles = [
    'package.json',
    'package-lock.json',
    'index.html',
    'vite.config.ts',
    'tsconfig.json',
    'tailwind.config.js',
    'postcss.config.js',
    'README.md',
  ];
  for (const f of sourceFiles) {
    const full = path.join(ROOT, f);
    if (fs.existsSync(full)) zip.file(`source/${f}`, fs.readFileSync(full), { binary: true });
  }
  for (const dir of ['src', 'public', 'scripts']) {
    const full = path.join(ROOT, dir);
    if (fs.existsSync(full) && fs.statSync(full).isDirectory()) addDirToZip(zip, full, `source/${dir}`);
  }
  if (fs.existsSync(envExample)) zip.file('source/.env.example', fs.readFileSync(envExample));
  if (fs.existsSync(htaccess)) zip.file('source/.htaccess', fs.readFileSync(htaccess));
  if (fs.existsSync(htaccessTemplate)) zip.file('source/.htaccess.template', fs.readFileSync(htaccessTemplate));

  zip.file('DEPLOY.md', getDeployMd());

  (async () => {
    const outPath = path.join(ROOT, zipName);
    const buf = await zip.generateAsync({ type: 'nodebuffer' });
    fs.writeFileSync(outPath, buf);
    console.log('3. Done.');
    console.log('');
    console.log('Output: ' + outPath);
    console.log('');
    console.log('Contents:');
    console.log('  - app/       Built app (dist + .htaccess + .env.example) – extract to web root');
    console.log('  - source/    Full source – for rebuild or custom deploy');
    console.log('  - DEPLOY.md  Deployment instructions');
  })().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

main();
