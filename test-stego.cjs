// Test script for steganography detection and extraction
// Run with: node test-stego.cjs

const fs = require('fs');
const path = require('path');

// Test PDF path
const testPdfPath = path.join(__dirname, 'public', 'stego_zaf11 (2).pdf');

console.log('=== Steganography Test Script ===\n');

// Check if test PDF exists
if (!fs.existsSync(testPdfPath)) {
    console.error('❌ Test PDF not found at:', testPdfPath);
    process.exit(1);
}

console.log('✓ Test PDF found:', testPdfPath);
const fileStats = fs.statSync(testPdfPath);
console.log('  File size:', fileStats.size, 'bytes');

// Read PDF as buffer
const pdfBuffer = fs.readFileSync(testPdfPath);
const pdfText = pdfBuffer.toString('binary');

console.log('\n=== Detection Tests ===\n');

// 1. Check for embedded files
const embeddedFileMatches = pdfText.match(/\/EmbeddedFile/g);
const filespecMatches = pdfText.match(/\/Filespec/g);
const embeddedCount = Math.max(embeddedFileMatches?.length || 0, filespecMatches?.length || 0);
console.log('1. Embedded Files:');
console.log('   /EmbeddedFile matches:', embeddedFileMatches?.length || 0);
console.log('   /Filespec matches:', filespecMatches?.length || 0);
console.log('   Total count:', embeddedCount);

// 2. Check for JavaScript
const hasJavaScript = pdfText.includes('/JavaScript') || pdfText.includes('/JS');
console.log('\n2. JavaScript:', hasJavaScript ? '✓ Found' : '✗ Not found');

// 3. Check for unusual filters
const hasASCIIHex = pdfText.includes('/ASCIIHexDecode');
const hasASCII85 = pdfText.includes('/ASCII85Decode');
console.log('\n3. Unusual Filters:');
console.log('   /ASCIIHexDecode:', hasASCIIHex ? '✓ Found' : '✗ Not found');
console.log('   /ASCII85Decode:', hasASCII85 ? '✓ Found' : '✗ Not found');

// 4. Check for metadata patterns
console.log('\n4. Metadata Patterns:');

// Look for Info dictionary
const infoMatch = pdfText.match(/\/Info\s+\d+\s+\d+\s+R/);
if (infoMatch) {
    console.log('   /Info reference found:', infoMatch[0]);

    // Try to find the Info object
    const infoObjMatch = pdfText.match(/\/Producer\s*\([^)]*\)/);
    if (infoObjMatch) {
        console.log('   /Producer:', infoObjMatch[0]);
    }

    const subjectMatch = pdfText.match(/\/Subject\s*\([^)]*\)/);
    if (subjectMatch) {
        console.log('   /Subject:', subjectMatch[0]);
    }

    const keywordsMatch = pdfText.match(/\/Keywords\s*\([^)]*\)/);
    if (keywordsMatch) {
        console.log('   /Keywords:', keywordsMatch[0]);
    }
} else {
    console.log('   No /Info dictionary found');
}

// 5. Check for streams with small text
console.log('\n5. Text Streams:');
const streamMatches = pdfText.match(/stream[\s\S]*?endstream/g);
console.log('   Total streams found:', streamMatches?.length || 0);

// Look for text operations with small font sizes
const tfMatches = pdfText.match(/\/F\d+\s+[\d.]+\s+Tf/g);
if (tfMatches) {
    console.log('   Font size operations found:', tfMatches.length);
    // Show first few
    tfMatches.slice(0, 5).forEach(match => {
        const sizeMatch = match.match(/([\d.]+)\s+Tf/);
        if (sizeMatch) {
            const size = parseFloat(sizeMatch[1]);
            if (size < 2) {
                console.log('   ⚠ Small font detected:', match, '(size:', size, ')');
            }
        }
    });
}

// 6. Look for color operations (invisible watermarks might use white/near-white text)
const rgMatches = pdfText.match(/[\d.]+\s+[\d.]+\s+[\d.]+\s+rg/g);
if (rgMatches) {
    console.log('\n6. Color Operations:');
    console.log('   Total color operations:', rgMatches.length);
    // Check for near-white colors (0.99, 0.99, 0.99)
    const nearWhite = rgMatches.filter(match => {
        const values = match.match(/[\d.]+/g);
        if (values && values.length === 3) {
            return values.every(v => parseFloat(v) > 0.95);
        }
        return false;
    });
    if (nearWhite.length > 0) {
        console.log('   ⚠ Near-white colors found:', nearWhite.length);
        nearWhite.slice(0, 3).forEach(match => console.log('     ', match));
    }
}

console.log('\n=== Summary ===\n');
console.log('This script performs basic pattern matching on the PDF.');
console.log('For full extraction, use the browser-based tool with PDF.js.');
console.log('\nTo test extraction properly, we need to use PDF.js in a browser environment.');
console.log('The issue might be in how PDF.js is extracting the watermark text.');

console.log('\n=== Recommendations ===\n');
console.log('1. Check if PDF.js is properly detecting small text (fontSize < 1.5)');
console.log('2. Verify that the watermark text is being rendered in the text layer');
console.log('3. Ensure the detection logic is checking all pages, not just the first');
console.log('4. Add more detailed logging to the extraction function');
