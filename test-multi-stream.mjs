/**
 * Test script for stream corruption with multiple streams
 * Run with: node test-multi-stream.mjs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Helper to create a test PDF with MULTIPLE streams
function createTestPDFWithMultipleStreams() {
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
/Kids [3 0 R 5 0 R]
/Count 2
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
(Page 1 Text) Tj
ET
endstream
endobj
5 0 obj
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
/Contents 6 0 R
>>
endobj
6 0 obj
<<
/Length 44
>>
stream
BT
/F1 12 Tf
100 700 Td
(Page 2 Text) Tj
ET
endstream
endobj
xref
0 7
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000119 00000 n 
0000000321 00000 n 
0000000414 00000 n 
0000000616 00000 n 
trailer
<<
/Size 7
/Root 1 0 R
>>
startxref
709
%%EOF`;

    return Buffer.from(pdfContent, 'utf-8');
}

// Corrupt streams (every 2nd one)
function corruptStreams(buffer) {
    let str = buffer.toString('binary');

    console.log('  📊 Before corruption:');
    console.log('    - stream markers:', (str.match(/\bstream\b/g) || []).length);
    console.log('    - endstream markers:', (str.match(/\bendstream\b/g) || []).length);

    let streamCount = 0;
    str = str.replace(/\bstream\b/g, (match) => {
        streamCount++;
        console.log(`    - Processing stream #${streamCount}`);
        if (streamCount % 2 === 0) {
            console.log(`      ✗ Corrupting stream #${streamCount} to "steram"`);
            return 'steram';
        }
        return match;
    });

    let endstreamCount = 0;
    str = str.replace(/\bendstream\b/g, (match) => {
        endstreamCount++;
        console.log(`    - Processing endstream #${endstreamCount}`);
        if (endstreamCount % 2 === 0) {
            console.log(`      ✗ Corrupting endstream #${endstreamCount} to "endstram"`);
            return 'endstram';
        }
        return match;
    });

    console.log('  📊 After corruption:');
    console.log('    - valid stream:', (str.match(/\bstream\b/g) || []).length);
    console.log('    - corrupted steram:', (str.match(/\bsteram\b/g) || []).length);
    console.log('    - valid endstream:', (str.match(/\bendstream\b/g) || []).length);
    console.log('    - corrupted endstram:', (str.match(/\bendstram\b/g) || []).length);

    return Buffer.from(str, 'binary');
}

// Repair streams
function repairStreams(buffer) {
    let str = buffer.toString('binary');
    let wasRepaired = false;

    if (str.includes('steram') || str.includes('endstram')) {
        console.log('  🔧 Repairing corrupted stream markers...');
        str = str.replace(/\bsteram\b/g, 'stream');
        str = str.replace(/\bendstram\b/g, 'endstream');
        wasRepaired = true;
        console.log('    ✓ Fixed all corrupted markers');
    }

    return {
        buffer: Buffer.from(str, 'binary'),
        wasRepaired
    };
}

// Analyze
function analyzeStreams(buffer) {
    const str = buffer.toString('binary');

    const analysis = {
        hasValidStreams: str.includes('stream') && str.includes('endstream'),
        hasCorruptedStreams: str.includes('steram') || str.includes('endstram'),
        streamCount: (str.match(/\bstream\b/g) || []).length,
        endstreamCount: (str.match(/\bendstream\b/g) || []).length,
        corruptedStreamCount: (str.match(/\bsteram\b/g) || []).length,
        corruptedEndstreamCount: (str.match(/\bendstram\b/g) || []).length
    };

    analysis.totalStreams = analysis.streamCount + analysis.corruptedStreamCount;
    analysis.totalEndstreams = analysis.endstreamCount + analysis.corruptedEndstreamCount;

    return analysis;
}

// Run test
async function runTest() {
    console.log('🧪 Multi-Stream Corruption Test\n');
    console.log('═'.repeat(60));

    // Create test PDF
    console.log('\n📄 Step 1: Creating test PDF with 2 streams');
    const originalPDF = createTestPDFWithMultipleStreams();
    const originalAnalysis = analyzeStreams(originalPDF);
    console.log('  Analysis:', originalAnalysis);

    // Corrupt streams
    console.log('\n📄 Step 2: Corrupting every 2nd stream');
    const corruptedPDF = corruptStreams(originalPDF);
    const corruptedAnalysis = analyzeStreams(corruptedPDF);
    console.log('  Analysis:', corruptedAnalysis);

    // Repair streams
    console.log('\n📄 Step 3: Repairing corrupted streams');
    const repaired = repairStreams(corruptedPDF);
    const repairedAnalysis = analyzeStreams(repaired.buffer);
    console.log('  Analysis:', repairedAnalysis);
    console.log('  Was repaired:', repaired.wasRepaired);
    console.log('  Content size preserved:', repaired.buffer.length === originalPDF.length);
    console.log('  All streams valid:',
        repairedAnalysis.streamCount === originalAnalysis.streamCount &&
        repairedAnalysis.endstreamCount === originalAnalysis.endstreamCount &&
        repairedAnalysis.corruptedStreamCount === 0 &&
        repairedAnalysis.corruptedEndstreamCount === 0
    );

    // Save files
    const testDir = path.join(__dirname, 'test-pdfs');
    if (!fs.existsSync(testDir)) {
        fs.mkdirSync(testDir);
    }

    fs.writeFileSync(path.join(testDir, 'multistream-original.pdf'), originalPDF);
    fs.writeFileSync(path.join(testDir, 'multistream-corrupted.pdf'), corruptedPDF);
    fs.writeFileSync(path.join(testDir, 'multistream-repaired.pdf'), repaired.buffer);

    console.log('\n✅ Test files saved to:', testDir);
    console.log('\n═'.repeat(60));

    const passed = repairedAnalysis.hasValidStreams &&
        !repairedAnalysis.hasCorruptedStreams &&
        repairedAnalysis.corruptedStreamCount === 0 &&
        repairedAnalysis.corruptedEndstreamCount === 0;

    if (passed) {
        console.log('✅ Multi-stream corruption test PASSED!\n');
        console.log('Summary:');
        console.log(`  - Original: ${originalAnalysis.streamCount} streams`);
        console.log(`  - Corrupted: ${corruptedAnalysis.corruptedStreamCount} streams damaged`);
        console.log(`  - Repaired: All ${repairedAnalysis.streamCount} streams restored`);
    } else {
        console.log('❌ Multi-stream corruption test FAILED!\n');
    }
}

runTest().catch(console.error);
