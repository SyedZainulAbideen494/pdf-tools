/**
 * Test script for PDF corruption and repair functionality
 * Run with: node test-corruption-repair.mjs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Helper to create a simple test PDF
function createTestPDF() {
    // Minimal valid PDF with text content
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

// Corruption functions
function corruptHeader(buffer) {
    const str = buffer.toString('binary');
    const corrupted = str.replace('%PDF-', '%XDF-');
    return Buffer.from(corrupted, 'binary');
}

function corruptEOF(buffer) {
    const str = buffer.toString('binary');
    const corrupted = str.replace('%%EOF', '%%EXF');
    return Buffer.from(corrupted, 'binary');
}

function corruptXRef(buffer) {
    const str = buffer.toString('binary');
    const corrupted = str.replace(/\bxref\b/g, 'xrex').replace(/\bstartxref\b/g, 'startxrex');
    return Buffer.from(corrupted, 'binary');
}

// Repair function
function repairPDF(buffer) {
    let str = buffer.toString('binary');
    let wasRepaired = false;

    // Fix header
    if (str.includes('%XDF-')) {
        str = str.replace(/%XDF-/g, '%PDF-');
        wasRepaired = true;
        console.log('  ✓ Fixed corrupted header');
    }

    // Fix EOF
    if (str.includes('%%EXF')) {
        str = str.replace(/%%EXF/g, '%%EOF');
        wasRepaired = true;
        console.log('  ✓ Fixed corrupted EOF marker');
    }

    // Fix XREF
    if (str.includes('xrex') || str.includes('startxrex')) {
        str = str.replace(/\bxrex\b/g, 'xref');
        str = str.replace(/\bstartxrex\b/g, 'startxref');
        wasRepaired = true;
        console.log('  ✓ Fixed corrupted XREF markers');
    }

    // Ensure EOF at end
    if (!str.trim().endsWith('%%EOF')) {
        str = str.trimEnd() + '\n%%EOF';
        wasRepaired = true;
        console.log('  ✓ Added missing EOF marker');
    }

    return {
        buffer: Buffer.from(str, 'binary'),
        wasRepaired
    };
}

// Analysis function
function analyzePDF(buffer) {
    const str = buffer.toString('binary');

    const analysis = {
        hasValidHeader: str.startsWith('%PDF-'),
        hasEOF: str.includes('%%EOF'),
        hasXRef: str.includes('xref') && str.includes('startxref'),
        hasCorruptedHeader: str.includes('%XDF-'),
        hasCorruptedEOF: str.includes('%%EXF'),
        hasCorruptedXRef: str.includes('xrex') || str.includes('startxrex'),
        fileSize: buffer.length
    };

    // Determine corruption level
    const issues = [
        !analysis.hasValidHeader || analysis.hasCorruptedHeader,
        !analysis.hasEOF || analysis.hasCorruptedEOF,
        !analysis.hasXRef || analysis.hasCorruptedXRef
    ].filter(Boolean).length;

    if (issues === 0) {
        analysis.corruptionLevel = 'Healthy';
        analysis.recoveryRate = 100;
    } else if (issues === 1) {
        analysis.corruptionLevel = 'Minor';
        analysis.recoveryRate = 90;
    } else if (issues === 2) {
        analysis.corruptionLevel = 'Major';
        analysis.recoveryRate = 70;
    } else {
        analysis.corruptionLevel = 'Critical';
        analysis.recoveryRate = 30;
    }

    analysis.canBeRepaired = analysis.recoveryRate >= 50;

    return analysis;
}

// Run tests
async function runTests() {
    console.log('🧪 PDF Corruption & Repair Test Suite\n');
    console.log('═'.repeat(60));

    // Test 1: Original PDF
    console.log('\n📄 Test 1: Original PDF');
    const originalPDF = createTestPDF();
    const originalAnalysis = analyzePDF(originalPDF);
    console.log('  Analysis:', originalAnalysis);

    // Test 2: Header Corruption
    console.log('\n📄 Test 2: Header Corruption');
    const headerCorrupted = corruptHeader(originalPDF);
    const headerAnalysis = analyzePDF(headerCorrupted);
    console.log('  Before repair:', headerAnalysis);
    const headerRepaired = repairPDF(headerCorrupted);
    const headerRepairedAnalysis = analyzePDF(headerRepaired.buffer);
    console.log('  After repair:', headerRepairedAnalysis);
    console.log('  Content preserved:', headerRepaired.buffer.length === originalPDF.length);

    // Test 3: EOF Corruption
    console.log('\n📄 Test 3: EOF Corruption');
    const eofCorrupted = corruptEOF(originalPDF);
    const eofAnalysis = analyzePDF(eofCorrupted);
    console.log('  Before repair:', eofAnalysis);
    const eofRepaired = repairPDF(eofCorrupted);
    const eofRepairedAnalysis = analyzePDF(eofRepaired.buffer);
    console.log('  After repair:', eofRepairedAnalysis);
    console.log('  Content preserved:', eofRepaired.buffer.length === originalPDF.length);

    // Test 4: XREF Corruption
    console.log('\n📄 Test 4: XREF Corruption');
    const xrefCorrupted = corruptXRef(originalPDF);
    const xrefAnalysis = analyzePDF(xrefCorrupted);
    console.log('  Before repair:', xrefAnalysis);
    const xrefRepaired = repairPDF(xrefCorrupted);
    const xrefRepairedAnalysis = analyzePDF(xrefRepaired.buffer);
    console.log('  After repair:', xrefRepairedAnalysis);
    console.log('  Content preserved:', xrefRepaired.buffer.length === originalPDF.length);

    // Test 5: Multiple Corruptions
    console.log('\n📄 Test 5: Multiple Corruptions (Header + EOF + XREF)');
    let multiCorrupted = corruptHeader(originalPDF);
    multiCorrupted = corruptEOF(multiCorrupted);
    multiCorrupted = corruptXRef(multiCorrupted);
    const multiAnalysis = analyzePDF(multiCorrupted);
    console.log('  Before repair:', multiAnalysis);
    const multiRepaired = repairPDF(multiCorrupted);
    const multiRepairedAnalysis = analyzePDF(multiRepaired.buffer);
    console.log('  After repair:', multiRepairedAnalysis);

    // Save test files
    const testDir = path.join(__dirname, 'test-pdfs');
    if (!fs.existsSync(testDir)) {
        fs.mkdirSync(testDir);
    }

    fs.writeFileSync(path.join(testDir, 'original.pdf'), originalPDF);
    fs.writeFileSync(path.join(testDir, 'corrupted-header.pdf'), headerCorrupted);
    fs.writeFileSync(path.join(testDir, 'repaired-header.pdf'), headerRepaired.buffer);
    fs.writeFileSync(path.join(testDir, 'corrupted-multi.pdf'), multiCorrupted);
    fs.writeFileSync(path.join(testDir, 'repaired-multi.pdf'), multiRepaired.buffer);

    console.log('\n✅ Test files saved to:', testDir);
    console.log('\n═'.repeat(60));
    console.log('✅ All tests completed!\n');
}

runTests().catch(console.error);
