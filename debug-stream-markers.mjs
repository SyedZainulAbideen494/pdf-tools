/**
 * Debug test to verify stream corruption markers
 * Run with: node debug-stream-markers.mjs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Read the test PDF
const testDir = path.join(__dirname, 'test-pdfs');
const corruptedFile = path.join(testDir, 'multistream-corrupted.pdf');

if (!fs.existsSync(corruptedFile)) {
    console.log('❌ Test file not found. Run: node test-multi-stream.mjs first');
    process.exit(1);
}

const buffer = fs.readFileSync(corruptedFile);

// Method 1: Binary string (what we use in corruption/repair)
let binaryString = '';
for (let i = 0; i < buffer.length; i++) {
    binaryString += String.fromCharCode(buffer[i]);
}

// Method 2: TextDecoder latin1 (what analysis uses)
const textDecoder = new TextDecoder('latin1');
const decodedText = textDecoder.decode(buffer);

console.log('🔍 Stream Marker Detection Test\n');
console.log('═'.repeat(60));

console.log('\n📊 Using Binary String Method (corruption/repair):');
console.log('  - Valid "stream" markers:', (binaryString.match(/\bstream\b/g) || []).length);
console.log('  - Corrupted "steram" markers:', (binaryString.match(/\bsteram\b/g) || []).length);
console.log('  - Valid "endstream" markers:', (binaryString.match(/\bendstream\b/g) || []).length);
console.log('  - Corrupted "endstram" markers:', (binaryString.match(/\bendstram\b/g) || []).length);

console.log('\n📊 Using TextDecoder latin1 Method (analysis):');
console.log('  - Valid "stream" markers:', (decodedText.match(/\bstream\b/g) || []).length);
console.log('  - Corrupted "steram" markers:', (decodedText.match(/\bsteram\b/g) || []).length);
console.log('  - Valid "endstream" markers:', (decodedText.match(/\bendstream\b/g) || []).length);
console.log('  - Corrupted "endstram" markers:', (decodedText.match(/\bendstram\b/g) || []).length);

console.log('\n🔬 Checking if methods produce same result:');
console.log('  - Strings are identical:', binaryString === decodedText);
console.log('  - Length match:', binaryString.length === decodedText.length);

// Check for corruption markers
const hasCorruptedStreams = decodedText.includes('steram') || decodedText.includes('endstram');
console.log('\n✅ Analysis Detection:');
console.log('  - hasCorruptedStreams:', hasCorruptedStreams);

if (hasCorruptedStreams) {
    console.log('\n✅ Stream corruption IS detectable by analysis!');
} else {
    console.log('\n❌ Stream corruption NOT detectable by analysis!');
    console.log('\n🔍 Searching for any "steram" or "endstram" in file...');

    // Search byte by byte
    const searchTerms = ['steram', 'endstram'];
    for (const term of searchTerms) {
        const index = binaryString.indexOf(term);
        if (index !== -1) {
            console.log(`  Found "${term}" at byte position ${index}`);
            console.log(`  Context: "${binaryString.substring(index - 20, index + 30)}"`);
        } else {
            console.log(`  "${term}" not found in file`);
        }
    }
}

console.log('\n═'.repeat(60));
