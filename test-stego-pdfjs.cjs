// Advanced steganography test using PDF.js in Node.js
// Run with: node test-stego-pdfjs.cjs

const fs = require('fs');
const path = require('path');

// Import PDF.js for Node.js
const pdfjsLib = require('pdfjs-dist/legacy/build/pdf.js');

// Test PDF path
const testPdfPath = path.join(__dirname, 'public', 'stego_zaf11 (2).pdf');

async function testSteganographyDetection() {
    console.log('=== PDF.js Steganography Detection Test ===\n');

    // Check if test PDF exists
    if (!fs.existsSync(testPdfPath)) {
        console.error('❌ Test PDF not found at:', testPdfPath);
        process.exit(1);
    }

    console.log('✓ Test PDF found:', testPdfPath);
    const fileStats = fs.statSync(testPdfPath);
    console.log('  File size:', fileStats.size, 'bytes\n');

    try {
        // Load PDF
        const data = new Uint8Array(fs.readFileSync(testPdfPath));
        const loadingTask = pdfjsLib.getDocument({ data });
        const pdfDoc = await loadingTask.promise;

        console.log('✓ PDF loaded successfully');
        console.log('  Pages:', pdfDoc.numPages);

        // Test 1: Get metadata
        console.log('\n=== Test 1: Metadata ===');
        const metadata = await pdfDoc.getMetadata();
        console.log('Metadata info:', JSON.stringify(metadata.info, null, 2));

        if (metadata.info) {
            const info = metadata.info;

            // Check Producer
            if (info.Producer) {
                console.log('\n✓ Producer:', info.Producer);
                if (info.Producer.includes('Steganography') || info.Producer.includes('Stego')) {
                    console.log('  ⚠ Steganography tool signature detected!');
                }
            }

            // Check Subject
            if (info.Subject) {
                console.log('\n✓ Subject:', info.Subject);
                console.log('  Length:', info.Subject.length);

                // Try to decode as Base64
                try {
                    const decoded = Buffer.from(info.Subject, 'base64').toString('utf-8');
                    console.log('  Base64 decoded:', decoded);
                } catch (e) {
                    console.log('  Not Base64 encoded');
                }
            }

            // Check Keywords
            if (info.Keywords) {
                console.log('\n✓ Keywords:', info.Keywords);
                const keywords = Array.isArray(info.Keywords) ? info.Keywords : [info.Keywords];
                keywords.forEach((keyword, idx) => {
                    console.log(`  Keyword ${idx + 1}:`, keyword);
                    console.log('    Length:', keyword.length);

                    // Try to decode as Base64
                    try {
                        const decoded = Buffer.from(keyword.trim(), 'base64').toString('utf-8');
                        console.log('    Base64 decoded:', decoded);
                    } catch (e) {
                        console.log('    Not Base64 encoded');
                    }
                });
            }
        }

        // Test 2: Check for attachments
        console.log('\n=== Test 2: Attachments ===');
        try {
            const attachments = await pdfDoc.getAttachments();
            console.log('Attachments result:', attachments);

            if (attachments && typeof attachments === 'object') {
                const keys = Object.keys(attachments);
                console.log('✓ Number of attachments:', keys.length);

                keys.forEach((key, idx) => {
                    const file = attachments[key];
                    console.log(`\nAttachment ${idx + 1}: ${key}`);
                    console.log('  Properties:', Object.keys(file));

                    // Check for content
                    if (file.content) {
                        console.log('  ✓ Content found');
                        console.log('    Type:', file.content.constructor.name);
                        console.log('    Length:', file.content.length);

                        // Try to detect file type from content
                        if (file.content.length > 4) {
                            const header = Array.from(file.content.slice(0, 4))
                                .map(b => b.toString(16).padStart(2, '0'))
                                .join(' ');
                            console.log('    Header bytes:', header);
                        }
                    }

                    if (file.filename) {
                        console.log('  Filename:', file.filename);
                    }
                });
            } else {
                console.log('✗ No attachments found or getAttachments() returned null');
            }
        } catch (e) {
            console.error('✗ Error getting attachments:', e.message);
        }

        // Test 3: Check for invisible watermarks (small text)
        console.log('\n=== Test 3: Invisible Watermarks ===');
        for (let pageNum = 1; pageNum <= Math.min(pdfDoc.numPages, 3); pageNum++) {
            console.log(`\nChecking page ${pageNum}...`);
            const page = await pdfDoc.getPage(pageNum);
            const textContent = await page.getTextContent();

            console.log(`  Total text items: ${textContent.items.length}`);

            // Look for very small text
            const smallText = textContent.items.filter(item => {
                const fontSize = item.transform ? Math.abs(item.transform[3]) : 0;
                return fontSize > 0 && fontSize < 1.5;
            });

            if (smallText.length > 0) {
                console.log(`  ⚠ Found ${smallText.length} items with small text (fontSize < 1.5):`);
                smallText.forEach((item, idx) => {
                    const fontSize = item.transform ? Math.abs(item.transform[3]) : 0;
                    console.log(`    ${idx + 1}. "${item.str}" (fontSize: ${fontSize.toFixed(3)})`);
                });
            } else {
                console.log('  ✓ No small text found');
            }

            // Look for text with unusual properties
            const unusualText = textContent.items.filter(item => {
                // Long strings without spaces
                if (item.str && item.str.length > 50 && !item.str.includes(' ')) {
                    return true;
                }
                return false;
            });

            if (unusualText.length > 0) {
                console.log(`  ⚠ Found ${unusualText.length} items with unusual text:`);
                unusualText.forEach((item, idx) => {
                    console.log(`    ${idx + 1}. "${item.str.substring(0, 50)}..." (length: ${item.str.length})`);
                });
            }
        }

        console.log('\n=== Test Complete ===\n');

    } catch (error) {
        console.error('❌ Error:', error);
        console.error('Stack:', error.stack);
    }
}

// Run the test
testSteganographyDetection().catch(console.error);
