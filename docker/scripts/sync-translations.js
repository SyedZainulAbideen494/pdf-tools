/**
 * Sync translations from public/locales to src/locales
 * This ensures bundled translations are always up-to-date
 */

import { copyFileSync, mkdirSync, readdirSync, statSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const SOURCE_DIR = join(__dirname, '..', 'public', 'locales');
const TARGET_DIR = join(__dirname, '..', 'src', 'locales');

function copyDirectory(source, target) {
    // Create target directory if it doesn't exist
    if (!existsSync(target)) {
        mkdirSync(target, { recursive: true });
    }

    // Read all files/folders in source directory
    const items = readdirSync(source);

    items.forEach(item => {
        const sourcePath = join(source, item);
        const targetPath = join(target, item);
        const stats = statSync(sourcePath);

        if (stats.isDirectory()) {
            // Recursively copy subdirectories
            copyDirectory(sourcePath, targetPath);
        } else {
            // Copy file
            copyFileSync(sourcePath, targetPath);
            console.log(`✓ Copied: ${item}`);
        }
    });
}

console.log('🔄 Syncing translations from public/locales to src/locales...\n');

try {
    copyDirectory(SOURCE_DIR, TARGET_DIR);
    console.log('\n✅ Translation sync completed successfully!');
} catch (error) {
    console.error('\n❌ Error syncing translations:', error.message);
    process.exit(1);
}
