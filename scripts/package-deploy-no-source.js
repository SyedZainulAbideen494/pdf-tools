#!/usr/bin/env node
/**
 * Production deploy zip only (no source): dist + Apache .htaccess + PHP counters (api/ + data/)
 * (+ optional pwa-debug). Writes deploy-no-source/ and deploy-no-source.zip at repo root.
 * Server needs PHP 8+ (no extra extensions) and write access to data/ for counters.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawnSync } from 'child_process';
import JSZip from 'jszip';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const STAGING = path.join(ROOT, 'deploy-no-source');
const ZIP_NAME = 'deploy-no-source.zip';

function addDirToZip(zip, dirPath, zipPrefix) {
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const ent of entries) {
    const full = path.join(dirPath, ent.name);
    const rel = path.join(zipPrefix, ent.name);
    if (ent.isDirectory()) {
      addDirToZip(zip, full, rel);
    } else {
      const buf = fs.readFileSync(full);
      zip.file(rel.replace(/\\/g, '/'), buf, { binary: true });
    }
  }
}

function main() {
  const distPath = path.join(ROOT, 'dist');

  console.log('PDF Tools – package deploy-no-source.zip');
  console.log('----------------------------------------');
  console.log('1. Building (production, relative base for any subfolder)...');

  const build = spawnSync('npm', ['run', 'build'], {
    cwd: ROOT,
    shell: true,
    stdio: 'inherit',
    env: { ...process.env, NODE_ENV: 'production', VITE_BASE_PATH: './' },
  });
  if (build.status !== 0) {
    console.error('Build failed.');
    process.exit(1);
  }

  if (!fs.existsSync(distPath)) {
    console.error('dist/ missing after build.');
    process.exit(1);
  }

  console.log('2. Staging folder...');
  fs.rmSync(STAGING, { recursive: true, force: true });
  fs.mkdirSync(STAGING, { recursive: true });
  fs.cpSync(distPath, path.join(STAGING, 'dist'), { recursive: true });

  const htaccess = path.join(ROOT, '.htaccess');
  const htaccessTemplate = path.join(ROOT, '.htaccess.template');
  if (fs.existsSync(htaccess)) {
    fs.copyFileSync(htaccess, path.join(STAGING, '.htaccess'));
  } else {
    console.error('Missing .htaccess at project root.');
    process.exit(1);
  }
  if (fs.existsSync(htaccessTemplate)) {
    fs.copyFileSync(htaccessTemplate, path.join(STAGING, '.htaccess.template'));
  }

  const pwaDebug = path.join(ROOT, 'public', 'pwa-debug.html');
  if (fs.existsSync(pwaDebug)) {
    const pubDir = path.join(STAGING, 'public');
    fs.mkdirSync(pubDir, { recursive: true });
    fs.copyFileSync(pwaDebug, path.join(pubDir, 'pwa-debug.html'));
  }

  const apiDir = path.join(ROOT, 'api');
  if (fs.existsSync(apiDir)) {
    fs.cpSync(apiDir, path.join(STAGING, 'api'), { recursive: true });
  } else {
    console.error('Missing api/ folder (page_hits.php, menu_hits.php).');
    process.exit(1);
  }

  const stagingData = path.join(STAGING, 'data');
  const stagingPageHits = path.join(stagingData, 'page_hits');
  fs.mkdirSync(stagingPageHits, { recursive: true });
  const pageHitsHtaccess = path.join(ROOT, 'data', 'page_hits', '.htaccess');
  if (fs.existsSync(pageHitsHtaccess)) {
    fs.copyFileSync(pageHitsHtaccess, path.join(stagingPageHits, '.htaccess'));
  }
  const menuHitsSrc = path.join(ROOT, 'data', 'menu_hits.json');
  const menuHitsDest = path.join(stagingData, 'menu_hits.json');
  if (fs.existsSync(menuHitsSrc)) {
    fs.copyFileSync(menuHitsSrc, menuHitsDest);
  } else {
    fs.writeFileSync(menuHitsDest, '{}', 'utf8');
  }

  console.log('3. Creating zip...');
  const zip = new JSZip();
  addDirToZip(zip, STAGING, '');

  const zipPath = path.join(ROOT, ZIP_NAME);
  (async () => {
    const buf = await zip.generateAsync({ type: 'nodebuffer' });
    fs.writeFileSync(zipPath, buf);
    console.log('Done.');
    console.log('');
    console.log('Output folder: ' + STAGING);
    console.log('Output zip:    ' + zipPath);
    console.log('');
    console.log('Upload the contents of deploy-no-source/ (or extract deploy-no-source.zip) into your web subfolder, e.g. /pdf-tools/');
    console.log('Set data/ permissions so PHP can write (e.g. chmod 775 data data/page_hits; menu_hits.json must be writable).');
  })().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

main();
