// Quick verification script to check if the fixes are in place
// Run with: node verify-fixes.cjs

const fs = require('fs');
const path = require('path');

console.log('=== Steganography Fix Verification ===\n');

const filePath = path.join(__dirname, 'components', 'tools', 'SteganographyTool.tsx');

if (!fs.existsSync(filePath)) {
    console.error('❌ SteganographyTool.tsx not found!');
    process.exit(1);
}

const content = fs.readFileSync(filePath, 'utf-8');

console.log('Checking for fixes...\n');

// Check 1: Detection scans all pages
const check1 = content.includes('for (let i = 1; i <= pdfDoc.numPages; i++)');
console.log(`1. Detection scans ALL pages (not just 10): ${check1 ? '✓ FIXED' : '✗ NOT FIXED'}`);

// Check 2: Detection has logging
const check2 = content.includes('[Detection]');
console.log(`2. Detection has enhanced logging: ${check2 ? '✓ FIXED' : '✗ NOT FIXED'}`);

// Check 3: Extraction scans all pages
const check3 = content.includes('for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++)');
console.log(`3. Extraction scans ALL pages (not just 1): ${check3 ? '✓ FIXED' : '✗ NOT FIXED'}`);

// Check 4: Extraction has logging
const check4 = content.includes('[Extraction]');
console.log(`4. Extraction has enhanced logging: ${check4 ? '✓ FIXED' : '✗ NOT FIXED'}`);

// Check 5: Extraction collects from all pages
const check5 = content.includes('allWatermarkTexts');
console.log(`5. Extraction collects watermarks from all pages: ${check5 ? '✓ FIXED' : '✗ NOT FIXED'}`);

// Check 6: Alternative font size check
const check6 = content.includes('fontSizeAlt');
console.log(`6. Alternative font size detection added: ${check6 ? '✓ FIXED' : '✗ NOT FIXED'}`);

console.log('\n=== Summary ===\n');

const allFixed = check1 && check2 && check3 && check4 && check5 && check6;

if (allFixed) {
    console.log('✓ All fixes are in place!');
    console.log('\nNext steps:');
    console.log('1. Open test-steganography.html in your browser');
    console.log('2. Load the test PDF: public/stego_zaf11 (2).pdf');
    console.log('3. Click "Detect Steganography" and check console logs');
    console.log('4. Click "Extract Hidden Data" and verify results');
    console.log('\nOr run the full app with: npm run dev');
} else {
    console.log('✗ Some fixes are missing!');
    console.log('\nPlease review the changes in SteganographyTool.tsx');
}

console.log('\n=== File Statistics ===\n');
const lines = content.split('\n').length;
const bytes = content.length;
console.log(`File: ${filePath}`);
console.log(`Lines: ${lines}`);
console.log(`Size: ${bytes} bytes`);

// Count console.log statements
const logCount = (content.match(/console\.log/g) || []).length;
const errorCount = (content.match(/console\.error/g) || []).length;
console.log(`Console logs: ${logCount}`);
console.log(`Console errors: ${errorCount}`);
