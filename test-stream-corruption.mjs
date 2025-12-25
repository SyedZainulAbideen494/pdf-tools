/**
 * Test script for stream corruption specifically
 * Run with: node test-stream-corruption.mjs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Helper to create a test PDF with streams
function createTestPDFWithStreams() {
    const pdfContent = `%PDF-1.4
1 0 obj
<<
/Type /Catalog
/Pages 2 0 R
>>
endobj
2 0 obj
<<
/Type /Pages
/Kids [3 0 R]
/Count 1
>>
endobj
3 0 obj
<<
/Type /Page
/Parent 2 0 R
/Resources <<
/Font <<
/F1 <<
/Type /Font
/Subtype /Type1
/BaseFont /Helvetica
>>
>>
>>
/MediaBox [0 0 612 792]
/Contents 4 0 R
>>
endobj
4 0 obj
<<
/Length 44
>>
stream
BT
/F1 12 Tf
100 700 Td
(Hello World!) Tj
ET
endstream
endobj
xref
0 5
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000317 00000 n 
trailer
<<
/Size 5
/Root 1 0 R
>>
startxref
410
%%EOF`;

    return Buffer.from(pdfContent, 'utf-8');
}

// Corrupt streams
function corruptStreams(buffer) {
    let str = buffer.toString('binary');

    console.log('  Original stream count:', (str.match(/\bstream\b/g) || []).length);
    console.log('  Original endstream count:', (str.match(/\bendstream\b/g) || []).length);

    let streamCount = 0;
    str = str.replace(/\bstream\b/g, (match) => {
        streamCount++;
        if (streamCount % 2 === 0) {
            return 'steram';
        }
        return match;
    });

    let endstreamCount = 0;
    str = str.replace(/\bendstream\b/g, (match) => {
        endstreamCount++;
        if (endstreamCount % 2 === 0) {
            return 'endstram';
        }
        return match;
    });

    console.log('  Corrupted stream count:', (str.match(/\bstream\b/g) || []).length);
    console.log('  Corrupted steram count:', (str.match(/\bsteram\b/g) || []).length);
    console.log('  Corrupted endstream count:', (str.match(/\bendstream\b/g) || []).length);
    console.log('  Corrupted endstram count:', (str.match(/\bendstram\b/g) || []).length);

    return Buffer.from(str, 'binary');
}

// Repair streams
function repairStreams(buffer) {
    let str = buffer.toString('binary');
    let wasRepaired = false;

    if (str.includes('steram') || str.includes('endstram')) {
        str = str.replace(/\bsteram\b/g, 'stream');
        str = str.replace(/\bendstram\b/g, 'endstream');
        wasRepaired = true;
        console.log('  ✓ Fixed corrupted stream markers');
    }

    return {
        buffer: Buffer.from(str, 'binary'),
        wasRepaired
    };
}

// Analyze
function analyzeStreams(buffer) {
    const str = buffer.toString('binary');

    return {
        hasValidStreams: str.includes('stream') && str.includes('endstream'),
        hasCorruptedStreams: str.includes('steram') || str.includes('endstram'),
        streamCount: (str.match(/\bstream\b/g) || []).length,
        endstreamCount: (str.match(/\bendstream\b/g) || []).length,
        corruptedStreamCount: (str.match(/\bsteram\b/g) || []).length,
        corruptedEndstreamCount: (str.match(/\bendstram\b/g) || []).length
    };
}

// Run test
async function runTest() {
    console.log('🧪 Stream Corruption Test\n');
    console.log('═'.repeat(60));

    // Create test PDF
    console.log('\n📄 Step 1: Creating test PDF with streams');
    const originalPDF = createTestPDFWithStreams();
    const originalAnalysis = analyzeStreams(originalPDF);
    console.log('  Analysis:', originalAnalysis);

    // Corrupt streams
    console.log('\n📄 Step 2: Corrupting streams');
    const corruptedPDF = corruptStreams(originalPDF);
    const corruptedAnalysis = analyzeStreams(corruptedPDF);
    console.log('  Analysis:', corruptedAnalysis);

    // Repair streams
    console.log('\n📄 Step 3: Repairing streams');
    const repaired = repairStreams(corruptedPDF);
    const repairedAnalysis = analyzeStreams(repaired.buffer);
    console.log('  Analysis:', repairedAnalysis);
    console.log('  Was repaired:', repaired.wasRepaired);
    console.log('  Content preserved:', repaired.buffer.length === originalPDF.length);
    console.log('  Streams match original:',
        repairedAnalysis.streamCount === originalAnalysis.streamCount &&
        repairedAnalysis.endstreamCount === originalAnalysis.endstreamCount
    );

    // Save files
    const testDir = path.join(__dirname, 'test-pdfs');
    if (!fs.existsSync(testDir)) {
        fs.mkdirSync(testDir);
    }

    fs.writeFileSync(path.join(testDir, 'stream-original.pdf'), originalPDF);
    fs.writeFileSync(path.join(testDir, 'stream-corrupted.pdf'), corruptedPDF);
    fs.writeFileSync(path.join(testDir, 'stream-repaired.pdf'), repaired.buffer);

    console.log('\n✅ Test files saved to:', testDir);
    console.log('\n═'.repeat(60));

    if (repairedAnalysis.hasValidStreams && !repairedAnalysis.hasCorruptedStreams) {
        console.log('✅ Stream corruption test PASSED!\n');
    } else {
        console.log('❌ Stream corruption test FAILED!\n');
    }
}

runTest().catch(console.error);
