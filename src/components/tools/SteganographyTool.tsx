import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { FileUploader } from '../FileUploader';
import { ToolType, UploadedFile } from '../../types';
import { Eye, Download, AlertCircle, Loader2, FileCheck, Shield, CheckCircle, XCircle, AlertTriangle, Info, Trash2, FileUp, Lock, Sparkles, RefreshCw, CheckCircle2, Zap, Layout } from 'lucide-react';
import { GoogleAd } from '../GoogleAd';
import { ToolInitialHeader } from '../ToolInitialHeader';
import { EthicalGuidelinesWarning } from '../EthicalGuidelinesWarning';
import * as pdfjsLib from 'pdfjs-dist';
import { PDFDocument, rgb, PDFName, PDFRef, PDFDict } from 'pdf-lib';
import { getDefaultPdfProducer } from '../../services/pdfService';

// Configure PDF.js worker - use local worker from node_modules
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url
).toString();

interface SteganographyResult {
    filename: string;
    fileSize: number;
    pageCount: number;
    suspiciousFindings: SuspiciousFinding[];
    overallRisk: 'low' | 'medium' | 'high';
    timestamp: string;
}

interface SuspiciousFinding {
    type: 'hidden_text' | 'embedded_files' | 'metadata_anomaly' | 'unusual_objects' | 'suspicious_streams' | 'eof_injection' | 'invisible_chars' | 'whitespace_stego';
    severity: 'low' | 'medium' | 'high';
    description: string;
    details: string;
    location?: string;
}

export const SteganographyTool = ({ initialFile = null, onSelectTool }: { initialFile?: UploadedFile | null, onSelectTool?: (tool: ToolType) => void }) => {
    const { t } = useTranslation();
    const [mode, setMode] = useState<'detect' | 'create' | 'extract'>('detect');

    const [files, setFiles] = useState<UploadedFile[]>([]);
    const [results, setResults] = useState<SteganographyResult[]>([]);
    const [loading, setLoading] = useState(false);
    const [processingProgress, setProcessingProgress] = useState({ current: 0, total: 0 });

    // Create mode states
    const [carrierFile, setCarrierFile] = useState<UploadedFile | null>(null);
    const [hiddenText, setHiddenText] = useState('');
    const [hiddenFiles, setHiddenFiles] = useState<File[]>([]);
    const [stegoMethod, setStegoMethod] = useState<'metadata' | 'attachment' | 'watermark' | 'eof_injection' | 'zero_width' | 'whitespace'>('metadata');
    const [createdFile, setCreatedFile] = useState<Blob | null>(null);

    // Extract mode states
    const [extractFile, setExtractFile] = useState<UploadedFile | null>(null);
    const [extractedData, setExtractedData] = useState<{
        metadata?: { subject?: string; keywords?: string[]; producer?: string };
        hiddenText?: string[];
        attachments?: { name: string; size: number; data: Blob }[];
        watermarkText?: string;
    } | null>(null);

    const getUnsupportedExtractionMessage = (type: string) => {
        // All types are now supported
        return null;
    };

    const handleFileSelected = async (uploadedFiles: UploadedFile[]) => {
        if (uploadedFiles.length > 0) {
            setFiles(uploadedFiles);
            setResults([]);
            await analyzeSteganography(uploadedFiles);
        }
    };

    // Load initialFile when provided
    useEffect(() => {
        if (initialFile) {
            handleFileSelected([initialFile]);
        }
    }, [initialFile]);

    const analyzeSteganography = async (uploadedFiles: UploadedFile[]) => {
        setLoading(true);
        setProcessingProgress({ current: 0, total: uploadedFiles.length });
        const analysisResults: SteganographyResult[] = [];

        try {
            for (let i = 0; i < uploadedFiles.length; i++) {
                setProcessingProgress({ current: i + 1, total: uploadedFiles.length });
                const result = await analyzeFile(uploadedFiles[i]);
                analysisResults.push(result);
            }
            setResults(analysisResults);
        } catch (error) {
            console.error('Steganography analysis error:', error);
            alert(t('steg_tool.error_analyze') || 'Error analyzing file for steganography');
        } finally {
            setLoading(false);
            setProcessingProgress({ current: 0, total: 0 });
        }
    };

    const analyzeFile = async (uploadedFile: UploadedFile): Promise<SteganographyResult> => {
        const findings: SuspiciousFinding[] = [];
        let pageCount = 0;
        let arrayBuffer: ArrayBuffer | null = null;

        try {
            // Read PDF file as array buffer first (this rarely fails)
            arrayBuffer = await uploadedFile.file.arrayBuffer();
            console.log('[Analysis] Original arrayBuffer size:', arrayBuffer.byteLength);

            // Try to parse with PDF.js
            let pdfDoc: pdfjsLib.PDFDocumentProxy | null = null;
            try {
                // Create a complete copy for PDF.js to avoid detaching the original arrayBuffer
                // Using slice() creates a new ArrayBuffer with copied data
                const pdfJsBuffer = arrayBuffer.slice(0);
                const pdfJsData = new Uint8Array(pdfJsBuffer);
                pdfDoc = await pdfjsLib.getDocument({ data: pdfJsData }).promise;
                pageCount = pdfDoc.numPages;
                console.log('[Analysis] PDF.js parsed successfully, pages:', pageCount);
            } catch (pdfError) {
                console.warn('PDF.js parsing failed, will perform basic analysis only:', pdfError);
                // Continue with basic analysis even if PDF.js fails
            }

            // 1. Check for embedded files
            if (arrayBuffer) {
                let embeddedFilesCount = 0;

                // Try to use PDF.js to detect attachments (more reliable)
                if (pdfDoc) {
                    try {
                        const attachments = await (pdfDoc as any).getAttachments();
                        if (attachments && typeof attachments === 'object') {
                            embeddedFilesCount = Object.keys(attachments).length;
                            console.log(`PDF.js detected ${embeddedFilesCount} embedded file(s)`);
                        }
                    } catch (e) {
                        console.warn('PDF.js getAttachments failed, falling back to text pattern matching:', e);
                    }
                }

                // Fallback to text pattern matching if PDF.js didn't find anything
                if (embeddedFilesCount === 0) {
                    const embeddedFiles = await checkEmbeddedFiles(arrayBuffer);
                    embeddedFilesCount = embeddedFiles.count;
                    if (embeddedFilesCount > 0) {
                        console.log(`Text pattern matching detected ${embeddedFilesCount} embedded file(s)`);
                    }
                }

                if (embeddedFilesCount > 0) {
                    findings.push({
                        type: 'embedded_files',
                        severity: 'high',
                        description: t('steg_tool.embedded_files_found') || 'Embedded files detected',
                        details: t('steg_tool.embedded_files_details', { count: embeddedFilesCount }) || `Found ${embeddedFilesCount} embedded file(s)`,
                        location: 'Document attachments'
                    });
                }

                // 4. Check for unusual objects/streams (works without PDF.js)
                const unusualObjects = await checkUnusualObjects(arrayBuffer);
                if (unusualObjects.found) {
                    findings.push({
                        type: 'unusual_objects',
                        severity: unusualObjects.severity,
                        description: t('steg_tool.unusual_objects') || 'Unusual PDF objects detected',
                        details: unusualObjects.details,
                    });
                }

                // 5. Check for suspicious streams (works without PDF.js)
                const suspiciousStreams = await checkSuspiciousStreams(arrayBuffer);
                if (suspiciousStreams.found) {
                    findings.push({
                        type: 'suspicious_streams',
                        severity: 'medium',
                        description: t('steg_tool.suspicious_streams') || 'Suspicious data streams detected',
                        details: suspiciousStreams.details,
                    });
                }

                // 6. Check for EOF Injection (works without PDF.js)
                console.log('[Analysis] ArrayBuffer size before EOF check:', arrayBuffer?.byteLength || 0);
                const eofInjection = await checkEOFInjection(arrayBuffer);
                if (eofInjection.found) {
                    findings.push({
                        type: 'eof_injection',
                        severity: 'high',
                        description: t('steg_tool.eof_injection') || 'Data appended after EOF',
                        details: eofInjection.details,
                    });
                }
            }

            // Only perform these checks if PDF.js successfully parsed the file
            if (pdfDoc) {
                // 2. Check for hidden text layers
                const hiddenText = await checkHiddenText(pdfDoc);
                if (hiddenText.found) {
                    findings.push({
                        type: 'hidden_text',
                        severity: 'medium',
                        description: t('steg_tool.hidden_text_found') || 'Hidden text layers detected',
                        details: t('steg_tool.hidden_text_details') || 'Text content that may not be visible in normal viewing',
                        location: `Pages: ${hiddenText.pages.join(', ')}`
                    });
                }

                // 2.a Check for Text Steganography (Zero-width chars, Whitespace)
                const textAnomalies = await checkTextContentAnomalies(pdfDoc);
                if (textAnomalies.zeroWidth.found) {
                    findings.push({
                        type: 'invisible_chars',
                        severity: 'high',
                        description: t('steg_tool.invisible_chars') || 'Zero-width characters detected',
                        details: textAnomalies.zeroWidth.details,
                        location: `Pages: ${textAnomalies.zeroWidth.pages.join(', ')}`
                    });
                }
                if (textAnomalies.whitespace.found) {
                    findings.push({
                        type: 'whitespace_stego',
                        severity: 'medium',
                        description: t('steg_tool.whitespace_stego') || 'Suspicious whitespace patterns (SNOW)',
                        details: textAnomalies.whitespace.details,
                        location: `Pages: ${textAnomalies.whitespace.pages.join(', ')}`
                    });
                }

                // 3. Check metadata anomalies
                const metadataIssues = await checkMetadata(pdfDoc);
                if (metadataIssues.suspicious) {
                    findings.push({
                        type: 'metadata_anomaly',
                        severity: metadataIssues.severity || 'low',
                        description: t('steg_tool.metadata_anomaly') || 'Unusual metadata detected',
                        details: metadataIssues.details,
                    });
                }
            }

            // Calculate overall risk
            const overallRisk = calculateRisk(findings);

            return {
                filename: uploadedFile.name,
                fileSize: uploadedFile.file.size,
                pageCount,
                suspiciousFindings: findings,
                overallRisk,
                timestamp: new Date().toISOString()
            };
        } catch (error) {
            console.error('Error analyzing file:', uploadedFile.name, error);

            // Provide more specific error message
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';

            return {
                filename: uploadedFile.name,
                fileSize: uploadedFile.file.size,
                pageCount: 0,
                suspiciousFindings: [{
                    type: 'metadata_anomaly',
                    severity: 'low',
                    description: 'Analysis Error',
                    details: `Could not analyze this file: ${errorMessage}. The file may be corrupted, encrypted, or in an unsupported format.`
                }],
                overallRisk: 'low',
                timestamp: new Date().toISOString()
            };
        }
    };

    const checkEmbeddedFiles = async (arrayBuffer: ArrayBuffer): Promise<{ count: number }> => {
        const text = new TextDecoder().decode(new Uint8Array(arrayBuffer));
        // Look for /EmbeddedFile or /Filespec patterns
        const embeddedFileMatches = text.match(/\/EmbeddedFile/g);
        const filespecMatches = text.match(/\/Filespec/g);
        const count = Math.max(embeddedFileMatches?.length || 0, filespecMatches?.length || 0);
        return { count };
    };

    const checkHiddenText = async (pdfDoc: pdfjsLib.PDFDocumentProxy): Promise<{ found: boolean; pages: number[] }> => {
        const pagesWithHiddenText: number[] = [];

        try {
            console.log(`[Detection] Checking ${pdfDoc.numPages} pages for hidden text...`);

            // Check ALL pages, not just first 10
            for (let i = 1; i <= pdfDoc.numPages; i++) {
                const page = await pdfDoc.getPage(i);
                const textContent = await page.getTextContent();

                console.log(`[Detection] Page ${i}: ${textContent.items.length} text items`);

                // Check for text with very small font size or white/transparent text
                const hiddenItems = textContent.items.filter((item: any) => {
                    // font size is typically at transform[3] or transform[0]
                    const fontSize = item.transform ? Math.abs(item.transform[3]) : 0;
                    const fontSizeAlt = item.transform ? Math.abs(item.transform[0]) : 0;

                    // Check for very small text (invisible watermark)
                    if (fontSize > 0 && fontSize < 1.5) {
                        console.log(`[Detection] Small text found on page ${i}: fontSize=${fontSize}, text="${item.str}"`);
                        return true;
                    }
                    if (fontSizeAlt > 0 && fontSizeAlt < 1.5) {
                        console.log(`[Detection] Small text found on page ${i}: fontSizeAlt=${fontSizeAlt}, text="${item.str}"`);
                        return true;
                    }

                    // Alternative small text check
                    if (item.height && item.height > 0 && item.height < 1.5) {
                        console.log(`[Detection] Small height text found on page ${i}: height=${item.height}, text="${item.str}"`);
                        return true;
                    }

                    // Long strings without spaces (potential encoded data)
                    if (item.str && item.str.length > 50 && !item.str.includes(' ')) {
                        console.log(`[Detection] Long string found on page ${i}: length=${item.str.length}`);
                        return true;
                    }

                    return false;
                });

                if (hiddenItems.length > 0) {
                    console.log(`[Detection] ? Hidden text detected on page ${i}:`, hiddenItems.map(item => {
                        const text = ('str' in item) ? (item.str || '') : '';
                        const transform = ('transform' in item) ? item.transform : null;
                        return {
                            str: text.substring(0, 50) + (text.length > 50 ? '...' : ''),
                            fontSize: transform ? Math.abs(transform[3]) : 'N/A'
                        };
                    }));
                    pagesWithHiddenText.push(i);
                }
            }

            console.log(`[Detection] Total pages with hidden text: ${pagesWithHiddenText.length}`);
        } catch (error) {
            console.error('[Detection] Error checking hidden text:', error);
        }

        return {
            found: pagesWithHiddenText.length > 0,
            pages: pagesWithHiddenText
        };
    };

    const checkMetadata = async (pdfDoc: pdfjsLib.PDFDocumentProxy): Promise<{ suspicious: boolean; details: string; severity?: 'low' | 'medium' | 'high' }> => {
        try {
            const metadata = await pdfDoc.getMetadata();
            const suspiciousPatterns: string[] = [];
            let maxSeverity: 'low' | 'medium' | 'high' = 'low';

            // Check for unusual metadata
            if (metadata.info) {
                const info = metadata.info as any;

                // Check for steganography tool signature
                if (info.Producer && typeof info.Producer === 'string') {
                    if (info.Producer.includes(`${getDefaultPdfProducer()} Steganography Tool`) ||
                        info.Producer.includes('Steganography') ||
                        info.Producer.includes('Stego') ||
                        info.Producer.includes('[ZW:') ||
                        info.Producer.includes('[WS:')) {
                        suspiciousPatterns.push('Steganography tool signature detected in Producer field');
                        maxSeverity = 'high';
                    }
                }

                // Check for Base64-encoded data in Keywords
                if (info.Keywords) {
                    const keywords = Array.isArray(info.Keywords) ? info.Keywords : [info.Keywords];
                    keywords.forEach((keyword: any) => {
                        if (typeof keyword === 'string') {
                            // Check if it looks like Base64 (alphanumeric + / + = padding)
                            const base64Pattern = /^[A-Za-z0-9+/]+=*$/;
                            if (base64Pattern.test(keyword.trim()) && keyword.length > 20) {
                                suspiciousPatterns.push('Base64-encoded data detected in Keywords field');
                                maxSeverity = maxSeverity === 'low' ? 'medium' : maxSeverity;

                                // Try to decode and check if it's valid text
                                try {
                                    const decoded = atob(keyword.trim());
                                    if (decoded.length > 10) {
                                        suspiciousPatterns.push(`Hidden text found in Keywords (${decoded.length} characters)`);
                                        maxSeverity = 'high';
                                    }
                                } catch (e) {
                                    // Not valid Base64, but still suspicious pattern
                                }
                            }
                        }
                    });
                }

                // Check Subject field for hidden data
                if (info.Subject && typeof info.Subject === 'string') {
                    // Check if Subject is unusually long or contains non-standard characters
                    if (info.Subject.length > 200) {
                        suspiciousPatterns.push('Unusually long Subject field (possible hidden data)');
                        maxSeverity = maxSeverity === 'low' ? 'medium' : maxSeverity;
                    }

                    // Check for Base64 pattern in Subject
                    const base64Pattern = /^[A-Za-z0-9+/]+=*$/;
                    if (base64Pattern.test(info.Subject.trim()) && info.Subject.length > 20) {
                        suspiciousPatterns.push('Base64-encoded data detected in Subject field');
                        maxSeverity = 'high';
                    }
                }

                // Check for very long metadata values
                Object.entries(info).forEach(([key, value]) => {
                    if (typeof value === 'string' && value.length > 500) {
                        suspiciousPatterns.push(`Unusually long ${key} field (${value.length} characters)`);
                        maxSeverity = maxSeverity === 'low' ? 'medium' : maxSeverity;
                    }
                });

                // Check for binary data in metadata
                Object.entries(info).forEach(([key, value]) => {
                    if (typeof value === 'string' && /[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(value)) {
                        suspiciousPatterns.push(`Binary data in ${key} field`);
                        maxSeverity = 'high';
                    }
                });

                // Check for unusual character distributions (potential encoding)
                Object.entries(info).forEach(([key, value]) => {
                    if (typeof value === 'string' && value.length > 50) {
                        // Count unique characters
                        const uniqueChars = new Set(value).size;
                        const ratio = uniqueChars / value.length;

                        // If very high unique char ratio, might be encoded data
                        if (ratio > 0.7 && value.length > 100) {
                            suspiciousPatterns.push(`High entropy in ${key} field (possible encoded data)`);
                            maxSeverity = maxSeverity === 'low' ? 'medium' : maxSeverity;
                        }
                    }
                });
            }

            return {
                suspicious: suspiciousPatterns.length > 0,
                details: suspiciousPatterns.join('; ') || 'No anomalies detected',
                severity: maxSeverity
            };
        } catch (error) {
            return { suspicious: false, details: 'Could not analyze metadata' };
        }
    };

    const checkUnusualObjects = async (arrayBuffer: ArrayBuffer): Promise<{ found: boolean; severity: 'low' | 'medium' | 'high'; details: string }> => {
        const text = new TextDecoder().decode(new Uint8Array(arrayBuffer));
        const issues: string[] = [];

        // Check for JavaScript
        if (text.includes('/JavaScript') || text.includes('/JS')) {
            issues.push('JavaScript code detected');
        }

        // Check for launch actions
        if (text.includes('/Launch')) {
            issues.push('Launch actions detected');
        }

        // Check for URI actions
        const uriMatches = text.match(/\/URI/g);
        if (uriMatches && uriMatches.length > 10) {
            issues.push(`Multiple URI references (${uriMatches.length})`);
        }

        // Check for forms with submit actions
        if (text.includes('/SubmitForm')) {
            issues.push('Form submission actions detected');
        }

        const severity: 'low' | 'medium' | 'high' =
            issues.some(i => i.includes('JavaScript') || i.includes('Launch')) ? 'high' :
                issues.length > 2 ? 'medium' : 'low';

        return {
            found: issues.length > 0,
            severity,
            details: issues.join(', ') || 'No unusual objects detected'
        };
    };

    const checkSuspiciousStreams = async (arrayBuffer: ArrayBuffer): Promise<{ found: boolean; details: string }> => {
        const text = new TextDecoder().decode(new Uint8Array(arrayBuffer));
        const issues: string[] = [];

        // Check for encoded streams
        const encodedStreams = text.match(/\/Filter\s*\[/g);
        if (encodedStreams && encodedStreams.length > 5) {
            issues.push(`Multiple encoded streams (${encodedStreams.length})`);
        }

        // Check for unusual filters
        if (text.includes('/ASCIIHexDecode') || text.includes('/ASCII85Decode')) {
            issues.push('Unusual encoding filters detected');
        }

        // Check for encrypted streams
        if (text.includes('/Crypt')) {
            issues.push('Encrypted streams detected');
        }

        return {
            found: issues.length > 0,
            details: issues.join(', ') || 'No suspicious streams detected'
        };
    };

    const checkEOFInjection = async (arrayBuffer: ArrayBuffer): Promise<{ found: boolean; details: string }> => {
        const text = new TextDecoder().decode(new Uint8Array(arrayBuffer));
        const lastEOFIndex = text.lastIndexOf('%%EOF');

        console.log('[EOF Detection] File size:', arrayBuffer.byteLength);
        console.log('[EOF Detection] Last %%EOF index:', lastEOFIndex);

        if (lastEOFIndex === -1) {
            return { found: false, details: 'No EOF marker found (file might be corrupted)' };
        }

        // Check if there is significant data after the last %%EOF
        // We allow some whitespace/newlines which are normal
        const dataAfterEOF = text.substring(lastEOFIndex + 5);
        console.log('[EOF Detection] Data after EOF (raw length):', dataAfterEOF.length);
        console.log('[EOF Detection] Data after EOF (first 100 chars):', JSON.stringify(dataAfterEOF.substring(0, 100)));

        // Remove whitespace
        const cleanDataAfterEOF = dataAfterEOF.replace(/[\s\r\n]/g, '');
        console.log('[EOF Detection] Clean data length:', cleanDataAfterEOF.length);
        console.log('[EOF Detection] Clean data:', JSON.stringify(cleanDataAfterEOF.substring(0, 100)));

        if (cleanDataAfterEOF.length > 0) {
            // It's likely hidden data
            // Check if it looks like ASCII or binary
            const isReadable = /^[\x20-\x7E]*$/.test(cleanDataAfterEOF.substring(0, 50));
            const preview = cleanDataAfterEOF.substring(0, 50) + (cleanDataAfterEOF.length > 50 ? '...' : '');

            console.log('[EOF Detection] ? Found hidden data!');
            return {
                found: true,
                details: `Found ${cleanDataAfterEOF.length} bytes of ${isReadable ? 'text' : 'binary'} data appended after the EOF marker. Preview: "${preview}"`
            };
        }

        console.log('[EOF Detection] ? No hidden data found');
        return { found: false, details: '' };
    };

    const checkTextContentAnomalies = async (pdfDoc: pdfjsLib.PDFDocumentProxy) => {
        const zeroWidthPages: number[] = [];
        const whitespacePages: number[] = [];
        let zeroWidthDetails = '';
        let whitespaceDetails = '';

        try {
            for (let i = 1; i <= pdfDoc.numPages; i++) {
                const page = await pdfDoc.getPage(i);
                const textContent = await page.getTextContent();

                let pageHasZeroWidth = false;
                let pageHasWhitespace = false;

                textContent.items.forEach((item: any) => {
                    const str = item.str;
                    if (!str) return;

                    // Check for Zero Width Characters and other invisible Unicode
                    // U+200B (Zero Width Space), U+200C (Zero Width Non-Joiner), U+200D (Zero Width Joiner), U+FEFF (Zero Width No-Break Space)
                    if (/[\u200B\u200C\u200D\uFEFF]/.test(str)) {
                        pageHasZeroWidth = true;
                    }

                    // Check for Whitespace Steganography (SNOW patterns)
                    // Patterns of tabs and spaces at the end of strings or specific alternating patterns
                    // e.g., "text   \t \t"
                    if (/[\t ]{2,}$/.test(str)) {
                        pageHasWhitespace = true;
                    }
                });

                if (pageHasZeroWidth) zeroWidthPages.push(i);
                if (pageHasWhitespace) whitespacePages.push(i);
            }

            if (zeroWidthPages.length > 0) {
                zeroWidthDetails = `Detected invisible zero-width characters commonly used for hiding text on pages: ${zeroWidthPages.join(', ')}`;
            }

            if (whitespacePages.length > 0) {
                whitespaceDetails = `Detected suspicious trailing whitespace patterns (potential SNOW steganography) on pages: ${whitespacePages.join(', ')}`;
            }

        } catch (e) {
            console.error('Error checking text anomalies:', e);
        }

        return {
            zeroWidth: { found: zeroWidthPages.length > 0, details: zeroWidthDetails, pages: zeroWidthPages },
            whitespace: { found: whitespacePages.length > 0, details: whitespaceDetails, pages: whitespacePages }
        };
    };

    const calculateRisk = (findings: SuspiciousFinding[]): 'low' | 'medium' | 'high' => {
        if (findings.length === 0) return 'low';

        const highSeverityCount = findings.filter(f => f.severity === 'high').length;
        const mediumSeverityCount = findings.filter(f => f.severity === 'medium').length;

        // Any high severity finding means high risk
        if (highSeverityCount >= 1) {
            return 'high';
        } else if (mediumSeverityCount >= 2) {
            return 'medium';
        } else if (mediumSeverityCount >= 1) {
            return 'medium';
        }
        return 'low';
    };

    const removeFile = (index: number) => {
        setFiles(prev => prev.filter((_, i) => i !== index));
        setResults(prev => prev.filter((_, i) => i !== index));
    };

    const downloadReport = (result: SteganographyResult) => {
        const report = {
            filename: result.filename,
            fileSize: result.fileSize,
            pageCount: result.pageCount,
            overallRisk: result.overallRisk,
            timestamp: result.timestamp,
            findings: result.suspiciousFindings
        };

        const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${result.filename}_steganography_report.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    const formatFileSize = (bytes: number): string => {
        if (bytes < 1024) return bytes + ' B';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + ' KB';
        return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
    };

    const getRiskColor = (risk: 'low' | 'medium' | 'high') => {
        switch (risk) {
            case 'low': return 'text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800';
            case 'medium': return 'text-yellow-600 dark:text-yellow-400 bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800';
            case 'high': return 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800';
        }
    };

    const getSeverityIcon = (severity: 'low' | 'medium' | 'high') => {
        switch (severity) {
            case 'low': return <Info size={16} className="text-blue-500" />;
            case 'medium': return <AlertTriangle size={16} className="text-yellow-500" />;
            case 'high': return <AlertCircle size={16} className="text-red-500" />;
            default: return <Info size={16} />;
        }
    };

    // Create Steganography Functions
    const handleCarrierFileSelected = (uploadedFiles: UploadedFile[]) => {
        if (uploadedFiles.length > 0) {
            setCarrierFile(uploadedFiles[0]);
        }
    };

    const handleHiddenFilesSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
        if (event.target.files) {
            setHiddenFiles(Array.from(event.target.files));
        }
    };

    // Encoding helpers for new steganography methods
    const textToBinary = (text: string): string => {
        return text.split('').map(char => {
            return char.charCodeAt(0).toString(2).padStart(8, '0');
        }).join('');
    };

    const encodeZeroWidth = (text: string): string => {
        const binary = textToBinary(text);
        return binary.split('').map(bit => {
            return bit === '1' ? '\u200C' : '\u200B'; // 1 -> ZWNJ, 0 -> ZWSP
        }).join('');
    };

    const encodeWhitespace = (text: string): string => {
        const binary = textToBinary(text);
        return binary.split('').map(bit => {
            return bit === '1' ? '\t' : ' '; // 1 -> Tab, 0 -> Space
        }).join('');
    };

    const handleCreateSteganography = async () => {
        if (!carrierFile) return;
        if (stegoMethod === 'attachment' && hiddenFiles.length === 0) {
            alert(t('steg_tool.alert_select_files') || 'Please select files to hide');
            return;
        }
        if (stegoMethod !== 'attachment' && !hiddenText) {
            alert(t('steg_tool.alert_enter_text') || 'Please enter text to hide');
            return;
        }

        setLoading(true);
        try {
            const arrayBuffer = await carrierFile.file.arrayBuffer();
            const pdfDoc = await PDFDocument.load(arrayBuffer);

            // Handle standard PDF-lib modifications
            if (stegoMethod === 'metadata') {
                // Add metadata
                pdfDoc.setSubject(btoa(hiddenText)); // Simple Base64 encoding for demo
                pdfDoc.setKeywords([btoa(hiddenText)]); // Also add to keywords
            } else if (stegoMethod === 'attachment') {
                // Attach files
                for (const file of hiddenFiles) {
                    const fileBuffer = await file.arrayBuffer();
                    await pdfDoc.attach(fileBuffer, file.name, {
                        mimeType: file.type,
                        description: 'Hidden via SteganographyTool',
                        creationDate: new Date(),
                        modificationDate: new Date(),
                    });
                }
            } else if (stegoMethod === 'watermark') {
                // Add invisible watermark with hidden text
                const pages = pdfDoc.getPages();
                const firstPage = pages[0];

                if (hiddenText) {
                    // Add text in very small, nearly white font (invisible)
                    firstPage.drawText(hiddenText, {
                        x: 20,
                        y: 20,
                        size: 0.5,
                        color: rgb(0.99, 0.99, 0.99),
                        opacity: 0.05,
                    });
                }
            } else if (stegoMethod === 'zero_width') {
                // Store zero-width encoded data in metadata (can't use drawText due to encoding issues)
                const encodedText = encodeZeroWidth(hiddenText);
                console.log('[ZW Creation] Original text:', hiddenText);
                console.log('[ZW Creation] Encoded text (first 50 chars):', encodedText.substring(0, 50));

                // Convert Unicode string to UTF-8 bytes, then to Base64
                const utf8Bytes = new TextEncoder().encode(encodedText);
                const base64Encoded = btoa(String.fromCharCode(...utf8Bytes));
                console.log('[ZW Creation] Base64 encoded (first 50 chars):', base64Encoded.substring(0, 50));

                // Store in Producer field with a marker
                const producerValue = `${getDefaultPdfProducer()} [ZW:${base64Encoded}]`;
                console.log('[ZW Creation] Producer value:', producerValue);
                pdfDoc.setProducer(producerValue);
            } else if (stegoMethod === 'whitespace') {
                // Store whitespace encoded data in metadata (can't use drawText due to encoding issues)
                const encodedText = encodeWhitespace(hiddenText);
                console.log('[WS Creation] Original text:', hiddenText);
                console.log('[WS Creation] Encoded text (first 50 chars):', encodedText.substring(0, 50));

                // Convert to UTF-8 bytes, then to Base64
                const utf8Bytes = new TextEncoder().encode(encodedText);
                const base64Encoded = btoa(String.fromCharCode(...utf8Bytes));
                console.log('[WS Creation] Base64 encoded (first 50 chars):', base64Encoded.substring(0, 50));

                // Store in Producer field with a marker
                const producerValue = `${getDefaultPdfProducer()} [WS:${base64Encoded}]`;
                console.log('[WS Creation] Producer value:', producerValue);
                pdfDoc.setProducer(producerValue);
            }

            // Save the document
            let pdfBytes = await pdfDoc.save();

            // Handle EOF Injection (post-save modification)
            if (stegoMethod === 'eof_injection') {
                console.log('[EOF Creation] Original PDF size:', pdfBytes.length);
                console.log('[EOF Creation] Hidden text to inject:', hiddenText);

                const encoder = new TextEncoder();
                // Add a small delimiter to separate from legitimate EOF
                const dataToAppend = encoder.encode('\n' + hiddenText);
                console.log('[EOF Creation] Data to append size:', dataToAppend.length);

                const combined = new Uint8Array(pdfBytes.length + dataToAppend.length);
                combined.set(pdfBytes);
                combined.set(dataToAppend, pdfBytes.length);
                pdfBytes = combined;

                console.log('[EOF Creation] Final PDF size:', pdfBytes.length);

                // Verify the data was appended
                const decoder = new TextDecoder();
                const lastPart = decoder.decode(pdfBytes.slice(-100));
                console.log('[EOF Creation] Last 100 bytes of file:', JSON.stringify(lastPart));
            }

            const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
            setCreatedFile(blob);
        } catch (error) {
            console.error('Error creating steganography:', error);
            alert('Failed to create steganography. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const downloadStegoFile = () => {
        if (!createdFile || !carrierFile) return;

        const url = URL.createObjectURL(createdFile);
        const a = document.createElement('a');
        a.href = url;
        a.download = `stego_${carrierFile.name}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    const resetCreateMode = () => {
        setCarrierFile(null);
        setHiddenText('');
        setHiddenFiles([]);
        setCreatedFile(null);
    };

    // Extract Steganography Functions
    const handleExtractFileSelected = async (uploadedFiles: UploadedFile[]) => {
        if (uploadedFiles.length > 0) {
            setExtractFile(uploadedFiles[0]);
            setExtractedData(null);
        }
    };

    const extractSteganography = async () => {
        if (!extractFile) {
            alert('Please upload a PDF file to extract from');
            return;
        }

        // Decoding helpers
        const extractEOFData = (buffer: ArrayBuffer): string | null => {
            console.log('[EOF Extraction] Buffer size:', buffer.byteLength);
            const text = new TextDecoder().decode(new Uint8Array(buffer));
            const eofIndex = text.lastIndexOf('%%EOF');
            console.log('[EOF Extraction] EOF index:', eofIndex);
            if (eofIndex !== -1 && eofIndex + 5 < text.length) {
                const potentialData = text.substring(eofIndex + 5).trim();
                console.log('[EOF Extraction] Data found:', potentialData);
                if (potentialData.length > 0) {
                    return potentialData;
                }
            }
            console.log('[EOF Extraction] No data found');
            return null;
        };

        const decodeZeroWidth = (text: string): string | null => {
            // Find sequences of ZWSP (\u200B) and ZWNJ (\u200C)
            // We look for at least 8 chars (1 byte)
            const matches = text.match(/[\u200B\u200C]{8,}/g);
            if (!matches) return null;

            let result = '';
            for (const match of matches) {
                // 0 -> ZWSP, 1 -> ZWNJ
                const binary = match.replace(/\u200B/g, '0').replace(/\u200C/g, '1');
                for (let i = 0; i < binary.length; i += 8) {
                    const byte = binary.substr(i, 8);
                    if (byte.length === 8) {
                        result += String.fromCharCode(parseInt(byte, 2));
                    }
                }
            }
            return result.length > 0 ? result : null;
        };

        const decodeWhitespace = (text: string): string | null => {
            // Look for long sequences of spaces and tabs (SNOW) at end of strings mainly
            // But for simplicity, we scan the whole text for sequences that look like our encoding.
            // Our encoding uses Space(0) and Tab(1).
            // Check for at least 8 chars of pure space/tab
            const matches = text.match(/[ \t]{8,}/g);
            if (!matches) return null;

            let result = '';
            for (const match of matches) {
                // Check if it's statistically likely to be data (mix of space and tab)
                // Normal text usually doesn't have 8 tabs/spaces mixed unless formatting.
                // We assume it's our data if it decodes to printable ASCII.

                const binary = match.replace(/ /g, '0').replace(/\t/g, '1');
                let chunkStr = '';
                for (let i = 0; i < binary.length; i += 8) {
                    const byte = binary.substr(i, 8);
                    if (byte.length === 8) {
                        const charCode = parseInt(byte, 2);
                        // Filter for printable chars to avoid garbage
                        if (charCode >= 32 && charCode <= 126) {
                            chunkStr += String.fromCharCode(charCode);
                        }
                    }
                }
                if (chunkStr.length > 0) result += chunkStr + ' ';
            }
            return result.trim().length > 0 ? result.trim() : null;
        };

        setLoading(true);
        try {
            const arrayBuffer = await extractFile.file.arrayBuffer();
            console.log('[Extraction] Original arrayBuffer size:', arrayBuffer.byteLength);

            // Use PDF.js instead of pdf-lib for extraction because it handles
            // stream decoding (FlateDecode, etc.) automatically for attachments
            // Create a copy to avoid detaching the original arrayBuffer
            const pdfJsBuffer = arrayBuffer.slice(0);
            const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(pdfJsBuffer) });
            const pdfDoc = await loadingTask.promise;

            const extracted: {
                metadata?: { subject?: string; keywords?: string[]; producer?: string };
                hiddenText?: string[];
                attachments?: { name: string; size: number; data: Blob }[];
                watermarkText?: string;
            } = {};

            // Extract metadata (using PDF.js API)
            const { info } = await pdfDoc.getMetadata();
            const pdfInfo = info as any; // Cast to access properties easily

            extracted.metadata = {
                subject: pdfInfo?.Subject || undefined,
                keywords: pdfInfo?.Keywords ? (Array.isArray(pdfInfo.Keywords) ? pdfInfo.Keywords : [pdfInfo.Keywords]) : undefined,
                producer: pdfInfo?.Producer || undefined
            };

            // Try to decode Base64 from keywords
            const hiddenTexts: string[] = [];
            const keywords = extracted.metadata?.keywords;

            if (keywords) {
                const keywordArray = Array.isArray(keywords) ? keywords : [keywords];
                keywordArray.forEach((keyword: string) => {
                    try {
                        const decoded = atob(keyword.trim());
                        if (decoded && decoded.length > 0) {
                            hiddenTexts.push(decoded);
                        }
                    } catch (e) {
                        // Not Base64, skip
                    }
                });
            }

            // Also check subject for Base64
            const subject = extracted.metadata?.subject;
            if (subject) {
                try {
                    const decoded = atob(subject.trim());
                    if (decoded && decoded.length > 0 && !hiddenTexts.includes(decoded)) {
                        hiddenTexts.push(decoded);
                    }
                } catch (e) {
                    // Not Base64, subject might be plain text
                    if (subject.length > 50) {
                        hiddenTexts.push(subject);
                    }
                }
            }

            if (hiddenTexts.length > 0) {
                extracted.hiddenText = hiddenTexts;
            }

            // Extract attachments using PDF.js getAttachments() API
            const attachments: { name: string; size: number; data: Blob }[] = [];
            try {
                // Use type assertion if getAttachments is not in definition yet
                const embeddedFiles = await (pdfDoc as any).getAttachments();

                console.log('Embedded files result:', embeddedFiles);

                if (embeddedFiles && typeof embeddedFiles === 'object') {
                    Object.keys(embeddedFiles).forEach(key => {
                        const file = embeddedFiles[key];
                        console.log(`Processing attachment key: ${key}`, file);

                        // PDF.js returns attachment data with 'content' property as Uint8Array
                        let content: Uint8Array | null = null;
                        let filename = key;

                        // Try to get content from various possible properties
                        if (file.content && file.content instanceof Uint8Array) {
                            content = file.content;
                        } else if (file.data && file.data instanceof Uint8Array) {
                            content = file.data;
                        } else if (file.content && ArrayBuffer.isView(file.content)) {
                            content = new Uint8Array(file.content.buffer);
                        }

                        // Try to get filename from various possible properties
                        if (file.filename) {
                            filename = file.filename;
                        } else if (file.name) {
                            filename = file.name;
                        }

                        if (content && content.length > 0) {
                            // Convert Uint8Array to Blob - use slice to create a proper ArrayBuffer
                            const blob = new Blob([content.slice(0)], { type: 'application/octet-stream' });
                            attachments.push({
                                name: filename,
                                size: content.length,
                                data: blob
                            });
                            console.log(`? Extracted attachment: ${filename} (${content.length} bytes)`);
                        } else {
                            console.warn(`? Could not extract content for: ${key}`, file);
                        }
                    });
                }
            } catch (e) {
                console.error('Error extracting attachments:', e);
            }

            if (attachments.length > 0) {
                extracted.attachments = attachments;
            }

            // 3. Extract EOF Injection
            const eofData = extractEOFData(arrayBuffer);
            if (eofData) {
                if (!extracted.hiddenText) extracted.hiddenText = [];
                extracted.hiddenText.push(`[EOF Injection] ${eofData}`);
            }

            // 4. Extract Text Steganography from metadata (Zero-Width + Whitespace)
            const producer = extracted.metadata?.producer;
            console.log('[Extraction] Producer field:', producer);
            if (producer) {
                // Check for Zero-Width encoding marker
                const zwMatch = producer.match(/\[ZW:([A-Za-z0-9+/=]+)\]/);
                console.log('[Extraction] Zero-Width match:', zwMatch);
                if (zwMatch) {
                    try {
                        // Decode Base64 to bytes, then UTF-8 to Unicode string
                        const base64Decoded = atob(zwMatch[1]);
                        const utf8Bytes = Uint8Array.from(base64Decoded, c => c.charCodeAt(0));
                        const encodedData = new TextDecoder().decode(utf8Bytes);
                        console.log('[Extraction] Zero-Width encoded data:', encodedData.substring(0, 50));
                        const decoded = decodeZeroWidth(encodedData);
                        console.log('[Extraction] Zero-Width decoded:', decoded);
                        if (decoded) {
                            if (!extracted.hiddenText) extracted.hiddenText = [];
                            extracted.hiddenText.push(`[Zero-Width] ${decoded}`);
                        }
                    } catch (e) {
                        console.error('Failed to decode zero-width data:', e);
                    }
                }

                // Check for Whitespace encoding marker
                const wsMatch = producer.match(/\[WS:([A-Za-z0-9+/=]+)\]/);
                console.log('[Extraction] Whitespace match:', wsMatch);
                if (wsMatch) {
                    try {
                        // Decode Base64 to bytes, then UTF-8 to Unicode string
                        const base64Decoded = atob(wsMatch[1]);
                        const utf8Bytes = Uint8Array.from(base64Decoded, c => c.charCodeAt(0));
                        const encodedData = new TextDecoder().decode(utf8Bytes);
                        console.log('[Extraction] Whitespace encoded data:', encodedData.substring(0, 50));
                        const decoded = decodeWhitespace(encodedData);
                        console.log('[Extraction] Whitespace decoded:', decoded);
                        if (decoded) {
                            if (!extracted.hiddenText) extracted.hiddenText = [];
                            extracted.hiddenText.push(`[Whitespace] ${decoded}`);
                        }
                    } catch (e) {
                        console.error('Failed to decode whitespace data:', e);
                    }
                }
            }

            // Try to extract watermark text using PDF.js text layer - CHECK ALL PAGES
            try {
                console.log(`[Extraction] Checking ${pdfDoc.numPages} pages for invisible watermarks...`);
                const allWatermarkTexts: string[] = [];

                // Check ALL pages for watermarks, not just page 1
                for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
                    const page = await pdfDoc.getPage(pageNum);
                    const textContent = await page.getTextContent();

                    console.log(`[Extraction] Page ${pageNum}: ${textContent.items.length} text items`);

                    // Look for very small text (font size < 1.5)
                    const potentialWatermarks = textContent.items.filter((item: any) => {
                        // transform index 3 is scaleY (font size)
                        const fontSize = item.transform ? Math.abs(item.transform[3]) : 0;
                        const fontSizeAlt = item.transform ? Math.abs(item.transform[0]) : 0;

                        if (fontSize > 0 && fontSize < 1.5) {
                            console.log(`[Extraction] Small text on page ${pageNum}: fontSize=${fontSize}, text="${item.str}"`);
                            return true;
                        }
                        if (fontSizeAlt > 0 && fontSizeAlt < 1.5) {
                            console.log(`[Extraction] Small text on page ${pageNum}: fontSizeAlt=${fontSizeAlt}, text="${item.str}"`);
                            return true;
                        }

                        return false;
                    });

                    if (potentialWatermarks.length > 0) {
                        const text = potentialWatermarks.map((i: any) => i.str).join(' ').trim();
                        console.log(`[Extraction] ? Watermarks found on page ${pageNum}: ${potentialWatermarks.length} items, text: "${text}"`);
                        if (text.length > 0) {
                            allWatermarkTexts.push(`Page ${pageNum}: "${text}"`);
                        }
                    }
                }

                if (allWatermarkTexts.length > 0) {
                    extracted.watermarkText = allWatermarkTexts.join('\n');
                    console.log(`[Extraction] ? Total watermarks extracted from ${allWatermarkTexts.length} pages`);
                } else {
                    console.log('[Extraction] ? No invisible watermarks found in any page');
                }
            } catch (e) {
                console.error('[Extraction] Error checking for watermarks:', e);
            }

            setExtractedData(extracted);
        } catch (error) {
            console.error('Error extracting steganography:', error);
            alert('Failed to extract data. The file might not contain steganography or is corrupted.');
        } finally {
            setLoading(false);
        }
    };
    const downloadAttachment = (attachment: { name: string; data: Blob }) => {
        const url = URL.createObjectURL(attachment.data);
        const a = document.createElement('a');
        a.href = url;
        a.download = attachment.name;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    const resetExtractMode = () => {
        setExtractFile(null);
        setExtractedData(null);
    };

    return (
        <div className="max-w-5xl mx-auto p-4 sm:p-6 lg:p-8">
            {/* Header */}
            <ToolInitialHeader
                title={t('steg_tool.title') || 'Steganography'}
                subtitle={mode === 'detect'
                    ? (t('steg_tool.subtitle') || 'Detect hidden data and suspicious content in PDF files')
                    : mode === 'create'
                        ? (t('steg_tool.create_subtitle') || 'Hide data within PDF files using steganography techniques')
                        : (t('steg_tool.extract_subtitle') || 'Retrieve hidden data from steganography PDFs')
                }
                icon={mode === 'detect' ? Eye : mode === 'create' ? Lock : Download}
                shareTitle={`${t("Detect Steganography in PDF Title")} | PDFZaf - PDF Tools`}
                afterHeader={onSelectTool ? (
                    <div className="flex justify-center mb-6 -mt-8">
                        <button
                            onClick={() => onSelectTool(ToolType.STEGANOGRAPHY_MOBILE)}
                            className="flex items-center gap-2 px-4 py-2 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-xl text-xs font-black uppercase tracking-widest border border-indigo-100 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-all shadow-sm"
                        >
                            <Layout size={16} />
                            {t("Switch to mobile version")}
                        </button>
                    </div>
                ) : undefined}
            />

            <EthicalGuidelinesWarning toolId="steganography" />

            {/* Mode Tabs */}
            <div className="flex justify-center mt-4 mb-12">
                <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm">
                    <button
                        onClick={() => { setMode('detect'); setFiles([]); setResults([]); resetCreateMode(); resetExtractMode(); }}
                        className={`flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold text-sm transition-all ${mode === 'detect'
                            ? 'bg-white dark:bg-slate-700 text-indigo-600 shadow-sm'
                            : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                            }`}
                    >
                        <Eye size={18} />
                        {t('steg_tool.detect_mode') || 'Detect'}
                    </button>
                    <button
                        onClick={() => { setMode('create'); setFiles([]); setResults([]); resetExtractMode(); }}
                        className={`flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold text-sm transition-all ${mode === 'create'
                            ? 'bg-white dark:bg-slate-700 text-indigo-600 shadow-sm'
                            : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                            }`}
                    >
                        <Lock size={18} />
                        {t('steg_tool.create_mode') || 'Create'}
                    </button>
                    <button
                        onClick={() => { setMode('extract'); setFiles([]); setResults([]); resetCreateMode(); }}
                        className={`flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold text-sm transition-all ${mode === 'extract'
                            ? 'bg-white dark:bg-slate-700 text-indigo-600 shadow-sm'
                            : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                            }`}
                    >
                        <Download size={18} />
                        {t('steg_tool.extract_mode') || 'Extract'}
                    </button>
                </div>
            </div>

            {/* DETECT MODE */}
            {
                mode === 'detect' && (
                    <>
                        {/* File Upload */}
                        {/* File Upload & Premium Info - Only shown when no files selected */}
                        {files.length === 0 && (
                            <div className="flex-1 flex flex-col items-center justify-start py-8">
                                <div className="w-full max-w-4xl space-y-12">
                                    <div className="bg-white dark:bg-slate-800 rounded-[3rem] shadow-2xl shadow-indigo-100/50 dark:shadow-none border border-slate-100 dark:border-slate-700/50 p-8 sm:p-12 transform hover:scale-[1.005] transition-transform">
                                        <FileUploader
                                            onFilesSelected={handleFileSelected}
                                            accept=".pdf"
                                            multiple={true}
                                            maxFiles={10}
                                            title={t("steg_tool.upload_for_analysis") || "Upload PDF for Analysis"}
                                            subtitle={t("steg_tool.upload_subtitle") || "Deep scan your files for hidden data and anomalies"}
                                        />
                                    </div>

                                    {/* Feature Highlights */}
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                        {[
                                            { icon: Eye, title: t('steganography_info.what_item1'), desc: t('steganography_info.why_item1') },
                                            { icon: Shield, title: t('steganography_info.what_item2'), desc: t('steganography_info.why_item3') },
                                            { icon: Lock, title: t('steganography_info.what_item4'), desc: t('steganography_info.why_item2') }
                                        ].map((f, i) => (
                                            <div key={i} className="p-6 bg-white/50 dark:bg-slate-800/50 backdrop-blur-sm rounded-3xl border border-slate-100 dark:border-slate-700/50 hover:shadow-lg transition-all">
                                                <f.icon className="w-8 h-8 text-indigo-500 mb-4" />
                                                <h4 className="font-bold text-slate-800 dark:text-slate-100 mb-1">{f.title}</h4>
                                                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{f.desc}</p>
                                            </div>
                                        ))}
                                    </div>

                                    {/* Detailed Informational Section */}
                                    <div className="bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50 dark:from-slate-800 dark:via-slate-800 dark:to-slate-800 rounded-[3rem] p-8 sm:p-12 border border-indigo-100 dark:border-slate-700 shadow-xl">
                                        <div className="flex items-center gap-4 mb-6">
                                            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/30">
                                                <Sparkles className="w-7 h-7 text-white" />
                                            </div>
                                            <div>
                                                <h3 className="text-2xl font-black text-slate-800 dark:text-slate-100">{t('steganography_info.title')}</h3>
                                                <p className="text-sm text-indigo-600 dark:text-indigo-400 font-bold">{t('steganography_info.subtitle')}</p>
                                            </div>
                                        </div>

                                        <div className="space-y-8">
                                            <div className="bg-white/60 dark:bg-slate-900/40 rounded-2xl p-6 border border-white/50 dark:border-slate-700">
                                                <h4 className="font-black text-slate-800 dark:text-slate-100 mb-2 flex items-center gap-2">
                                                    <Info size={16} className="text-indigo-500" />
                                                    {t('steganography_info.what_title')}
                                                </h4>
                                                <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed mb-4">
                                                    {t('steganography_info.what_desc')}
                                                </p>
                                                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                    {[1, 2, 3, 4].map((i) => (
                                                        <li key={i} className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-400">
                                                            <CheckCircle2 size={14} className="text-indigo-500 mt-0.5 shrink-0" />
                                                            <span>{t(`steganography_info.what_item${i}`)}</span>
                                                        </li>
                                                    ))}
                                                </ul>
                                            </div>

                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                                                <div className="bg-white/60 dark:bg-slate-900/40 rounded-2xl p-6 border border-white/50 dark:border-slate-700">
                                                    <h4 className="font-black text-slate-800 dark:text-slate-100 mb-2 flex items-center gap-2">
                                                        <RefreshCw size={16} className="text-indigo-500" />
                                                        {t('steganography_info.why_title')}
                                                    </h4>
                                                    <p className="text-slate-600 dark:text-slate-400 text-xs mb-4">{t('steganography_info.why_desc')}</p>
                                                    <ul className="space-y-2">
                                                        {[1, 2, 3, 4].map((i) => (
                                                            <li key={i} className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-400">
                                                                <div className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-1.5 shrink-0"></div>
                                                                <span>{t(`steganography_info.why_item${i}`)}</span>
                                                            </li>
                                                        ))}
                                                    </ul>
                                                </div>

                                                <div className="bg-indigo-600 rounded-2xl p-6 text-white shadow-lg shadow-indigo-500/20">
                                                    <h4 className="font-black text-white mb-2 flex items-center gap-2">
                                                        <Zap size={16} className="text-yellow-300" />
                                                        {t('steganography_info.tech_title')}
                                                    </h4>
                                                    <p className="text-indigo-100 text-xs mb-4">{t('steganography_info.tech_desc')}</p>
                                                    <div className="space-y-3">
                                                        {[1, 2, 3, 4].map((i) => (
                                                            <div key={i} className="relative pl-4 border-l-2 border-indigo-400/30">
                                                                <div className="font-bold text-[10px] uppercase tracking-wider text-indigo-200">{t(`steganography_info.tech_item${i}`)}</div>
                                                                <div className="text-[10px] text-white/90">{t(`steganography_info.tech_item${i}_desc`)}</div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Loading State */}
                        {loading && (
                            <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-lg border border-slate-200 dark:border-slate-700 p-12">
                                <div className="flex flex-col items-center justify-center">
                                    <Loader2 className="animate-spin text-indigo-600 dark:text-indigo-400 mb-4" size={48} />
                                    <p className="text-slate-600 dark:text-slate-400 font-medium mb-2">
                                        {t('steg_tool.analyzing') || 'Analyzing files for steganography...'}
                                    </p>
                                    <p className="text-sm text-slate-500 dark:text-slate-500">
                                        {t('steg_tool.processing_progress', processingProgress) || `Processing ${processingProgress.current} of ${processingProgress.total}`}
                                    </p>
                                    <div className="w-full max-w-md mt-4 bg-slate-200 dark:bg-slate-700 rounded-full h-2">
                                        <div
                                            className="bg-indigo-600 h-2 rounded-full transition-all duration-300"
                                            style={{ width: `${(processingProgress.current / processingProgress.total) * 100}%` }}
                                        />
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Results */}
                        {results.length > 0 && !loading && (
                            <div className="space-y-6">
                                {/* Summary Card */}
                                <div className="bg-gradient-to-br from-indigo-50 to-purple-50 dark:from-indigo-900/20 dark:to-purple-900/20 rounded-2xl shadow-lg border border-indigo-200 dark:border-indigo-800 p-6">
                                    <div className="flex items-start gap-4">
                                        <div className="p-3 bg-indigo-600 dark:bg-indigo-500 rounded-xl">
                                            <Shield className="text-white" size={24} />
                                        </div>
                                        <div className="flex-1">
                                            <h3 className="font-bold text-lg text-slate-800 dark:text-white mb-2">
                                                {t('steg_tool.analysis_summary') || 'Analysis Summary'}
                                            </h3>
                                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                                                <div>
                                                    <span className="text-slate-600 dark:text-slate-400">{t('steg_tool.files_analyzed') || 'Files Analyzed'}</span>
                                                    <p className="font-medium text-slate-800 dark:text-white">{results.length}</p>
                                                </div>
                                                <div>
                                                    <span className="text-slate-600 dark:text-slate-400">{t('steg_tool.high_risk') || 'High Risk'}</span>
                                                    <p className="font-medium text-red-600 dark:text-red-400">
                                                        {results.filter(r => r.overallRisk === 'high').length}
                                                    </p>
                                                </div>
                                                <div>
                                                    <span className="text-slate-600 dark:text-slate-400">{t('steg_tool.clean_files') || 'Clean Files'}</span>
                                                    <p className="font-medium text-green-600 dark:text-green-400">
                                                        {results.filter(r => r.suspiciousFindings.length === 0).length}
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Individual File Results */}
                                {results.map((result, index) => (
                                    <div key={index} className={`rounded-2xl shadow-lg border p-6 ${getRiskColor(result.overallRisk)}`}>
                                        {/* File Header */}
                                        <div className="flex items-start justify-between mb-4 pb-4 border-b border-slate-200 dark:border-slate-700">
                                            <div className="flex items-start gap-3 flex-1">
                                                <div className="p-2 bg-white dark:bg-slate-800 rounded-lg">
                                                    <FileCheck size={20} />
                                                </div>
                                                <div className="flex-1">
                                                    <h4 className="font-bold text-slate-800 dark:text-white break-all">{result.filename}</h4>
                                                    <p className="text-sm text-slate-600 dark:text-slate-400">
                                                        {formatFileSize(result.fileSize)}  {result.pageCount} {t('steg_tool.pages') || 'pages'}
                                                    </p>
                                                    <div className="mt-2">
                                                        <span className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold ${getRiskColor(result.overallRisk)}`}>
                                                            {result.overallRisk === 'low' && <CheckCircle size={14} />}
                                                            {result.overallRisk === 'medium' && <AlertTriangle size={14} />}
                                                            {result.overallRisk === 'high' && <XCircle size={14} />}
                                                            {t(`steg_tool.risk_${result.overallRisk}`) || result.overallRisk.toUpperCase()} {t('steg_tool.risk') || 'RISK'}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="flex gap-2">
                                                <button
                                                    onClick={() => downloadReport(result)}
                                                    className="p-2 text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-white dark:hover:bg-slate-700 rounded-lg transition-all"
                                                    title={t('steg_tool.download_report') || 'Download Report'}
                                                >
                                                    <Download size={18} />
                                                </button>
                                                <div className="relative group">
                                                    <button
                                                        className="p-2 text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-white dark:hover:bg-slate-700 rounded-lg transition-all"
                                                        title={t('steg_tool.export_options') || 'Export Options'}
                                                    >
                                                        <FileUp size={18} />
                                                    </button>
                                                    <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-slate-800 rounded-lg shadow-xl border border-slate-200 dark:border-slate-700 z-10 hidden group-hover:block">
                                                        <button
                                                            onClick={() => downloadReport(result)}
                                                            className="w-full text-left px-4 py-2 hover:bg-slate-50 dark:hover:bg-slate-700 text-sm text-slate-700 dark:text-slate-300 first:rounded-t-lg"
                                                        >
                                                            {t('steg_tool.export_json') || 'Export as JSON'}
                                                        </button>
                                                        <button
                                                            onClick={() => {
                                                                const text = `Steganography Report for ${result.filename}\n\n` +
                                                                    `Risk Level: ${result.overallRisk.toUpperCase()}\n` +
                                                                    `Findings: ${result.suspiciousFindings.length}\n\n` +
                                                                    result.suspiciousFindings.map(f =>
                                                                        `- ${f.description} (${f.severity.toUpperCase()})\n  ${f.details}`
                                                                    ).join('\n\n');
                                                                const blob = new Blob([text], { type: 'text/plain' });
                                                                const url = URL.createObjectURL(blob);
                                                                const a = document.createElement('a');
                                                                a.href = url;
                                                                a.download = `${result.filename}_report.txt`;
                                                                document.body.appendChild(a);
                                                                a.click();
                                                                document.body.removeChild(a);
                                                                URL.revokeObjectURL(url);
                                                            }}
                                                            className="w-full text-left px-4 py-2 hover:bg-slate-50 dark:hover:bg-slate-700 text-sm text-slate-700 dark:text-slate-300 last:rounded-b-lg"
                                                        >
                                                            {t('steg_tool.export_txt') || 'Export as Text'}
                                                        </button>
                                                    </div>
                                                </div>
                                                <button
                                                    onClick={() => removeFile(index)}
                                                    className="p-2 text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-all"
                                                    title={t('steg_tool.remove_file') || 'Remove File'}
                                                >
                                                    <Trash2 size={18} />
                                                </button>
                                            </div>
                                        </div>

                                        {/* Findings */}
                                        {
                                            result.suspiciousFindings.length > 0 ? (
                                                <div className="space-y-3">
                                                    <h5 className="font-bold text-sm text-slate-700 dark:text-slate-300">
                                                        {t('steg_tool.findings') || 'Findings'} ({result.suspiciousFindings.length})
                                                    </h5>
                                                    {result.suspiciousFindings.map((finding, fIndex) => {
                                                        const unsupportedMsg = getUnsupportedExtractionMessage(finding.type);
                                                        return (
                                                            <div key={fIndex} className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-slate-200 dark:border-slate-700">
                                                                <div className="flex items-start gap-3">
                                                                    <div className="mt-0.5">
                                                                        {getSeverityIcon(finding.severity)}
                                                                    </div>
                                                                    <div className="flex-1">
                                                                        <div className="flex items-center gap-2 mb-1">
                                                                            <h6 className="font-bold text-sm text-slate-800 dark:text-white">
                                                                                {finding.description}
                                                                            </h6>
                                                                            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${finding.severity === 'high' ? 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300' :
                                                                                finding.severity === 'medium' ? 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-300' :
                                                                                    'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300'
                                                                                }`}>
                                                                                {finding.severity}
                                                                            </span>
                                                                        </div>
                                                                        <p className="text-xs text-slate-600 dark:text-slate-400 mb-1">
                                                                            {finding.details}
                                                                        </p>
                                                                        {finding.location && (
                                                                            <p className="text-xs text-slate-500 dark:text-slate-500 italic">
                                                                                {finding.location}
                                                                            </p>
                                                                        )}
                                                                        {unsupportedMsg && (
                                                                            <div className="mt-2 text-xs flex items-center gap-1.5 text-orange-600 dark:text-orange-400 font-medium bg-orange-50 dark:bg-orange-900/20 px-2 py-1.5 rounded-lg border border-orange-100 dark:border-orange-900/30 w-full sm:w-fit">
                                                                                <Info size={14} className="flex-shrink-0" />
                                                                                <span>{unsupportedMsg}</span>
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            ) : (
                                                <div className="bg-white dark:bg-slate-900 rounded-xl p-6 border border-slate-200 dark:border-slate-700 text-center">
                                                    <CheckCircle className="mx-auto mb-2 text-green-600 dark:text-green-400" size={32} />
                                                    <p className="font-medium text-slate-800 dark:text-white">
                                                        {t('steg_tool.no_issues') || 'No suspicious content detected'}
                                                    </p>
                                                    <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                                                        {t('steg_tool.file_appears_clean') || 'This file appears to be clean'}
                                                    </p>
                                                </div>
                                            )
                                        }
                                    </div>
                                ))}

                                {/* Action Buttons */}
                                <div className="flex flex-col sm:flex-row gap-3">
                                    <button
                                        onClick={() => {
                                            setFiles([]);
                                            setResults([]);
                                        }}
                                        className="flex-1 flex items-center justify-center gap-2 px-6 py-4 bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-bold rounded-xl shadow-lg shadow-indigo-500/25 hover:shadow-indigo-500/40 hover:-translate-y-0.5 transition-all"
                                    >
                                        <Eye size={20} />
                                        {t('steg_tool.analyze_more') || 'Analyze More Files'}
                                    </button>
                                </div>
                            </div>
                        )}



                        {import.meta.env.VITE_GOOGLE_ADSENSE_SLOT_FOOTER && (
                            <div className="mt-12 pt-8 border-t border-slate-100 dark:border-slate-800">
                                <GoogleAd slot={import.meta.env.VITE_GOOGLE_ADSENSE_SLOT_FOOTER} format="horizontal" />
                            </div>
                        )}
                    </>
                )
            }

            {/* CREATE MODE */}
            {
                mode === 'create' && (
                    <>
                        {/* Method Selection */}
                        <div className="mb-6 bg-white dark:bg-slate-800 rounded-2xl shadow-lg border border-slate-200 dark:border-slate-700 p-6">
                            <div className="flex items-center gap-2 mb-4">
                                <Lock className="text-purple-600 dark:text-purple-400" size={20} />
                                <h2 className="text-lg font-bold text-slate-800 dark:text-white">{t('steg_tool.select_method') || 'Select Steganography Method'}</h2>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <button
                                    onClick={() => setStegoMethod('metadata')}
                                    className={`p-4 rounded-xl border-2 transition-all ${stegoMethod === 'metadata'
                                        ? 'border-purple-500 bg-purple-50 dark:bg-purple-900/20 text-purple-700 dark:text-purple-300 shadow-sm'
                                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-600'
                                        }`}
                                >
                                    <div className="font-bold text-sm mb-1">{t('steg_tool.method_metadata') || 'Metadata Hiding'}</div>
                                    <div className="text-xs opacity-75">{t('steg_tool.method_metadata_desc') || 'Hide text in PDF metadata'}</div>
                                </button>
                                <button
                                    onClick={() => setStegoMethod('attachment')}
                                    className={`p-4 rounded-xl border-2 transition-all ${stegoMethod === 'attachment'
                                        ? 'border-purple-500 bg-purple-50 dark:bg-purple-900/20 text-purple-700 dark:text-purple-300 shadow-sm'
                                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-600'
                                        }`}
                                >
                                    <div className="font-bold text-sm mb-1">{t('steg_tool.method_attachment') || 'File Embedding'}</div>
                                    <div className="text-xs opacity-75">{t('steg_tool.method_attachment_desc') || 'Embed files as attachments'}</div>
                                </button>
                                <button
                                    onClick={() => setStegoMethod('watermark')}
                                    className={`p-4 rounded-xl border-2 transition-all ${stegoMethod === 'watermark'
                                        ? 'border-purple-500 bg-purple-50 dark:bg-purple-900/20 text-purple-700 dark:text-purple-300 shadow-sm'
                                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-600'
                                        }`}
                                >
                                    <div className="font-bold text-sm mb-1">{t('steg_tool.method_watermark') || 'Invisible Watermark'}</div>
                                    <div className="text-xs opacity-75">{t('steg_tool.method_watermark_desc') || 'Add hidden text overlay'}</div>
                                </button>
                                <button
                                    onClick={() => setStegoMethod('eof_injection')}
                                    className={`p-4 rounded-xl border-2 transition-all ${stegoMethod === 'eof_injection'
                                        ? 'border-purple-500 bg-purple-50 dark:bg-purple-900/20 text-purple-700 dark:text-purple-300 shadow-sm'
                                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-600'
                                        }`}
                                >
                                    <div className="font-bold text-sm mb-1">{t('steg_tool.method_eof') || 'EOF Injection'}</div>
                                    <div className="text-xs opacity-75">{t('steg_tool.method_eof_desc') || 'Append data after EOF marker'}</div>
                                </button>
                                <button
                                    onClick={() => setStegoMethod('zero_width')}
                                    className={`p-4 rounded-xl border-2 transition-all ${stegoMethod === 'zero_width'
                                        ? 'border-purple-500 bg-purple-50 dark:bg-purple-900/20 text-purple-700 dark:text-purple-300 shadow-sm'
                                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-600'
                                        }`}
                                >
                                    <div className="font-bold text-sm mb-1">{t('steg_tool.method_zero_width') || 'Zero-Width Chars'}</div>
                                    <div className="text-xs opacity-75">{t('steg_tool.method_zero_width_desc') || 'Hide data in invisible chars'}</div>
                                </button>
                                <button
                                    onClick={() => setStegoMethod('whitespace')}
                                    className={`p-4 rounded-xl border-2 transition-all ${stegoMethod === 'whitespace'
                                        ? 'border-purple-500 bg-purple-50 dark:bg-purple-900/20 text-purple-700 dark:text-purple-300 shadow-sm'
                                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-600'
                                        }`}
                                >
                                    <div className="font-bold text-sm mb-1">{t('steg_tool.method_whitespace') || 'Whitespace (SNOW)'}</div>
                                    <div className="text-xs opacity-75">{t('steg_tool.method_whitespace_desc') || 'Encode data in whitespace'}</div>
                                </button>
                            </div>
                        </div>

                        {/* Carrier File Upload */}
                        {!carrierFile && (
                            <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-lg border border-slate-200 dark:border-slate-700 p-8">
                                <FileUploader
                                    onFilesSelected={handleCarrierFileSelected}
                                    accept=".pdf"
                                    multiple={false}
                                    maxFiles={1}
                                    title={t("steg_tool.upload_carrier") || "Upload Carrier PDF"}
                                    subtitle={t("steg_tool.carrier_desc") || "This is the PDF file that will contain the hidden data"}
                                />
                            </div>
                        )}

                        {/* Configuration */}
                        {carrierFile && !createdFile && (
                            <div className="space-y-6">
                                <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-lg border border-slate-200 dark:border-slate-700 p-6">
                                    <div className="flex items-center justify-between mb-4">
                                        <h3 className="font-bold text-lg text-slate-800 dark:text-white">{t('steg_tool.carrier_file') || 'Carrier File'}</h3>
                                        <button
                                            onClick={resetCreateMode}
                                            className="text-sm text-slate-500 hover:text-red-600 dark:hover:text-red-400"
                                        >
                                            {t('Change') || 'Change'}
                                        </button>
                                    </div>
                                    <div className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-900 rounded-lg">
                                        <FileCheck size={20} className="text-purple-600" />
                                        <div>
                                            <p className="font-medium text-slate-800 dark:text-white">{carrierFile.name}</p>
                                            <p className="text-xs text-slate-500">{formatFileSize(carrierFile.file.size)}</p>
                                        </div>
                                    </div>
                                </div>

                                {/* Data Input */}
                                <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-lg border border-slate-200 dark:border-slate-700 p-6">
                                    <h3 className="font-bold text-lg text-slate-800 dark:text-white mb-4">{t('steg_tool.hidden_data') || 'Hidden Data'}</h3>


                                    {(stegoMethod !== 'attachment') && (
                                        <div>
                                            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                                                {t('steg_tool.hidden_text') || 'Text to Hide'}
                                            </label>
                                            <textarea
                                                value={hiddenText}
                                                onChange={(e) => setHiddenText(e.target.value)}
                                                placeholder={t('steg_tool.enter_hidden_text') || 'Enter the text you want to hide...'}
                                                className="w-full p-3 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 text-slate-800 dark:text-white focus:ring-2 focus:ring-purple-500 outline-none"
                                                rows={4}
                                            />
                                        </div>
                                    )}

                                    {stegoMethod === 'attachment' && (
                                        <div>
                                            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                                                {t('steg_tool.files_to_hide') || 'Files to Hide'}
                                            </label>
                                            <input
                                                type="file"
                                                multiple
                                                onChange={handleHiddenFilesSelected}
                                                className="w-full p-3 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 text-slate-800 dark:text-white"
                                            />
                                            {hiddenFiles.length > 0 && (
                                                <div className="mt-3 space-y-2">
                                                    {hiddenFiles.map((file, idx) => (
                                                        <div key={idx} className="flex items-center gap-2 p-2 bg-slate-50 dark:bg-slate-900 rounded">
                                                            <FileCheck size={16} className="text-purple-600" />
                                                            <span className="text-sm text-slate-700 dark:text-slate-300">{file.name}</span>
                                                            <span className="text-xs text-slate-500">({formatFileSize(file.size)})</span>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>

                                {/* Create Button */}
                                <div className="flex justify-center">
                                    <button
                                        onClick={handleCreateSteganography}
                                        disabled={loading || (stegoMethod !== 'attachment' && !hiddenText) || (stegoMethod === 'attachment' && hiddenFiles.length === 0)}
                                        className={`flex items-center gap-2 px-8 py-4 rounded-xl font-bold text-white shadow-lg transition-all ${loading || (stegoMethod !== 'attachment' && !hiddenText) || (stegoMethod === 'attachment' && hiddenFiles.length === 0)
                                            ? 'bg-slate-400 cursor-not-allowed'
                                            : 'bg-gradient-to-r from-purple-600 to-indigo-600 hover:shadow-purple-500/25 hover:-translate-y-0.5'
                                            }`}
                                    >
                                        {loading ? <Loader2 className="animate-spin" size={20} /> : <Lock size={20} />}
                                        {loading ? (t('steg_tool.creating') || 'Creating...') : (t('steg_tool.create_stego') || 'Create Steganography')}
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* Success State */}
                        {createdFile && (
                            <div className="space-y-6">
                                <div className="bg-gradient-to-br from-purple-50 to-indigo-50 dark:from-purple-900/20 dark:to-indigo-900/20 rounded-2xl shadow-lg border border-purple-200 dark:border-purple-800 p-8 text-center">
                                    <CheckCircle className="mx-auto mb-4 text-purple-600 dark:text-purple-400" size={48} />
                                    <h3 className="font-bold text-2xl text-slate-800 dark:text-white mb-2">
                                        {t('steg_tool.success') || 'Steganography Created!'}
                                    </h3>
                                    <p className="text-slate-600 dark:text-slate-400 mb-6">
                                        {t('steg_tool.success_desc') || 'Your hidden data has been embedded in the PDF file'}
                                    </p>
                                    <div className="flex flex-col sm:flex-row gap-3 justify-center">
                                        <button
                                            onClick={downloadStegoFile}
                                            className="flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-bold rounded-xl shadow-lg hover:shadow-purple-500/40 hover:-translate-y-0.5 transition-all"
                                        >
                                            <Download size={20} />
                                            {t('steg_tool.download_stego') || 'Download Steganography PDF'}
                                        </button>
                                        <button
                                            onClick={resetCreateMode}
                                            className="px-6 py-3 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold rounded-xl hover:bg-slate-300 dark:hover:bg-slate-600 transition-all"
                                        >
                                            {t('steg_tool.create_another') || 'Create Another'}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Info Section */}
                        <div className="mt-8 bg-slate-100 dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800">
                            <h3 className="font-bold text-slate-800 dark:text-white mb-3">
                                {t('steg_tool.about_creation') || 'About Creating Steganography'}
                            </h3>
                            <div className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
                                <p>
                                    <strong className="text-slate-800 dark:text-white">{t('steg_tool.metadata_method') || 'Metadata Method:'}</strong>{' '}
                                    {t('steg_tool.metadata_method_desc') || 'Hides text in PDF metadata fields (Subject, Keywords). Easily detectable but simple to implement.'}
                                </p>
                                <p>
                                    <strong className="text-slate-800 dark:text-white">{t('steg_tool.attachment_method') || 'Attachment Method:'}</strong>{' '}
                                    {t('steg_tool.attachment_method_desc') || 'Embeds files as PDF attachments. More secure but files are visible in attachment viewers.'}
                                </p>
                                <p>
                                    <strong className="text-slate-800 dark:text-white">{t('steg_tool.watermark_method') || 'Watermark Method:'}</strong>{' '}
                                    {t('steg_tool.watermark_method_desc') || 'Adds invisible text overlay with very small, white font. Harder to detect visually.'}
                                </p>
                                <p>
                                    <strong className="text-slate-800 dark:text-white">{t('steg_tool.privacy') || 'Privacy:'}</strong>{' '}
                                    {t('steg_tool.privacy_desc') || 'All processing is performed locally in your browser. Your files never leave your device.'}
                                </p>
                            </div>
                        </div>
                    </>
                )
            }

            {/* EXTRACT MODE */}
            {
                mode === 'extract' && (
                    <>
                        {/* File Upload */}
                        {!extractFile && (
                            <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-lg border border-slate-200 dark:border-slate-700 p-8">
                                <FileUploader
                                    onFilesSelected={handleExtractFileSelected}
                                    accept=".pdf"
                                    multiple={false}
                                    maxFiles={1}
                                    title={t("steg_tool.upload_extract") || "Upload Steganography PDF"}
                                    subtitle={t("steg_tool.extract_desc") || "Upload a PDF file to extract hidden data"}
                                />
                            </div>
                        )}

                        {/* Extraction Interface */}
                        {extractFile && !extractedData && (
                            <div className="space-y-6">
                                <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-lg border border-slate-200 dark:border-slate-700 p-6">
                                    <div className="flex items-center justify-between mb-4">
                                        <h3 className="font-bold text-lg text-slate-800 dark:text-white">{t('steg_tool.file_to_extract') || 'File to Extract'}</h3>
                                        <button
                                            onClick={resetExtractMode}
                                            className="text-sm text-slate-500 hover:text-red-600 dark:hover:text-red-400"
                                        >
                                            {t('Change') || 'Change'}
                                        </button>
                                    </div>
                                    <div className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-900 rounded-lg mb-6">
                                        <FileCheck size={20} className="text-green-600" />
                                        <div>
                                            <p className="font-medium text-slate-800 dark:text-white">{extractFile.name}</p>
                                            <p className="text-xs text-slate-500">{formatFileSize(extractFile.file.size)}</p>
                                        </div>
                                    </div>

                                    <div className="flex justify-center">
                                        <button
                                            onClick={extractSteganography}
                                            disabled={loading}
                                            className={`flex items-center gap-2 px-8 py-4 rounded-xl font-bold text-white shadow-lg transition-all ${loading
                                                ? 'bg-slate-400 cursor-not-allowed'
                                                : 'bg-gradient-to-r from-green-600 to-emerald-600 hover:shadow-green-500/25 hover:-translate-y-0.5'
                                                }`}
                                        >
                                            {loading ? <Loader2 className="animate-spin" size={20} /> : <Download size={20} />}
                                            {loading ? (t('steg_tool.extracting') || 'Extracting...') : (t('steg_tool.extract_data') || 'Extract Hidden Data')}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Extraction Results */}
                        {extractedData && (
                            <div className="space-y-6">
                                <div className="bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 rounded-2xl shadow-lg border border-green-200 dark:border-green-800 p-8">
                                    <CheckCircle className="mx-auto mb-4 text-green-600 dark:text-green-400" size={48} />
                                    <h3 className="font-bold text-2xl text-slate-800 dark:text-white mb-2 text-center">
                                        {t('steg_tool.extraction_complete') || 'Extraction Complete!'}
                                    </h3>
                                    <p className="text-slate-600 dark:text-slate-400 text-center mb-6">
                                        {t('steg_tool.extraction_complete_desc') || 'Hidden data has been extracted from the PDF'}
                                    </p>

                                    {/* Metadata */}
                                    {extractedData.metadata && (
                                        <div className="bg-white dark:bg-slate-900 rounded-xl p-4 mb-4">
                                            <h4 className="font-bold text-sm text-slate-700 dark:text-slate-300 mb-3 flex items-center gap-2">
                                                <Info size={16} />
                                                {t('steg_tool.metadata_found') || 'Metadata'}
                                            </h4>
                                            <div className="space-y-2 text-sm">
                                                {extractedData.metadata.producer && (
                                                    <div>
                                                        <span className="font-medium text-slate-600 dark:text-slate-400">Producer:</span>
                                                        <span className="ml-2 text-slate-800 dark:text-white break-words">{extractedData.metadata.producer}</span>
                                                    </div>
                                                )}
                                                {extractedData.metadata.subject && (
                                                    <div>
                                                        <span className="font-medium text-slate-600 dark:text-slate-400">Subject:</span>
                                                        <span className="ml-2 text-slate-800 dark:text-white break-words">{extractedData.metadata.subject}</span>
                                                    </div>
                                                )}
                                                {extractedData.metadata.keywords && extractedData.metadata.keywords.length > 0 && (
                                                    <div>
                                                        <span className="font-medium text-slate-600 dark:text-slate-400">Keywords:</span>
                                                        <span className="ml-2 text-slate-800 dark:text-white break-words">{extractedData.metadata.keywords.join(', ')}</span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    )}

                                    {/* Hidden Text */}
                                    {extractedData.hiddenText && extractedData.hiddenText.length > 0 && (
                                        <div className="bg-white dark:bg-slate-900 rounded-xl p-4 mb-4">
                                            <h4 className="font-bold text-sm text-slate-700 dark:text-slate-300 mb-3 flex items-center gap-2">
                                                <Eye size={16} />
                                                {t('steg_tool.hidden_text_extracted') || 'Hidden Text Extracted'}
                                            </h4>
                                            {extractedData.hiddenText.map((text, idx) => (
                                                <div key={idx} className="mb-3 last:mb-0">
                                                    <div className="bg-slate-50 dark:bg-slate-800 p-3 rounded border border-slate-200 dark:border-slate-700">
                                                        <p className="text-sm text-slate-800 dark:text-white whitespace-pre-wrap">{text}</p>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}

                                    {/* Attachments */}
                                    {extractedData.attachments && extractedData.attachments.length > 0 && (
                                        <div className="bg-white dark:bg-slate-900 rounded-xl p-4 mb-4">
                                            <h4 className="font-bold text-sm text-slate-700 dark:text-slate-300 mb-3 flex items-center gap-2">
                                                <FileCheck size={16} />
                                                {t('steg_tool.attachments_found') || 'Embedded Files'}
                                            </h4>
                                            <div className="space-y-2">
                                                {extractedData.attachments.map((attachment, idx) => (
                                                    <div key={idx} className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800 rounded border border-slate-200 dark:border-slate-700">
                                                        <div className="flex items-center gap-2">
                                                            <FileCheck size={16} className="text-green-600" />
                                                            <div>
                                                                <p className="text-sm font-medium text-slate-800 dark:text-white">{attachment.name}</p>
                                                                <p className="text-xs text-slate-500">{formatFileSize(attachment.size)}</p>
                                                            </div>
                                                        </div>
                                                        <button
                                                            onClick={() => downloadAttachment(attachment)}
                                                            className="p-2 text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20 rounded transition-all"
                                                        >
                                                            <Download size={16} />
                                                        </button>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {/* Invisible Watermarks */}
                                    {extractedData.watermarkText && (
                                        <div className="bg-white dark:bg-slate-900 rounded-xl p-4 mb-4">
                                            <h4 className="font-bold text-sm text-slate-700 dark:text-slate-300 mb-3 flex items-center gap-2">
                                                <Eye size={16} />
                                                {t('steg_tool.watermark_extracted') || 'Invisible Watermarks Extracted'}
                                            </h4>
                                            <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded border border-slate-200 dark:border-slate-700">
                                                <p className="text-sm text-slate-800 dark:text-white whitespace-pre-wrap font-mono">
                                                    {extractedData.watermarkText}
                                                </p>
                                            </div>
                                            <p className="text-xs text-slate-500 mt-2 italic">
                                                {t('steg_tool.watermark_hint') || 'This text was hidden using very small font sizes (invisible to normal viewing)'}
                                            </p>
                                        </div>
                                    )}

                                    {/* No Data Found */}
                                    {!extractedData.hiddenText && !extractedData.attachments && !extractedData.watermarkText && (
                                        <div className="bg-white dark:bg-slate-900 rounded-xl p-6 text-center">
                                            <AlertCircle className="mx-auto mb-2 text-slate-400" size={32} />
                                            <p className="text-slate-600 dark:text-slate-400">
                                                {t('steg_tool.no_hidden_data') || 'No hidden data found in this PDF'}
                                            </p>
                                        </div>
                                    )}

                                    <div className="flex justify-center mt-6">
                                        <button
                                            onClick={resetExtractMode}
                                            className="px-6 py-3 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold rounded-xl hover:bg-slate-300 dark:hover:bg-slate-600 transition-all"
                                        >
                                            {t('steg_tool.extract_another') || 'Extract Another'}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Info Section */}
                        <div className="mt-8 bg-slate-100 dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800">
                            <h3 className="font-bold text-slate-800 dark:text-white mb-3">
                                {t('steg_tool.about_extraction') || 'About Extraction'}
                            </h3>
                            <div className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
                                <p>
                                    <strong className="text-slate-800 dark:text-white">{t('steg_tool.what_can_extract') || 'What Can Be Extracted:'}</strong>{' '}
                                    {t('steg_tool.what_can_extract_desc') || 'This tool can extract Base64-encoded text from metadata (Keywords, Subject), embedded file attachments, and metadata information.'}
                                </p>
                                <p>
                                    <strong className="text-slate-800 dark:text-white">{t('steg_tool.metadata_extraction') || 'Metadata Extraction:'}</strong>{' '}
                                    {t('steg_tool.metadata_extraction_desc') || 'Automatically decodes Base64-encoded data hidden in PDF metadata fields.'}
                                </p>
                                <p>
                                    <strong className="text-slate-800 dark:text-white">{t('steg_tool.attachment_extraction') || 'Attachment Extraction:'}</strong>{' '}
                                    {t('steg_tool.attachment_extraction_desc') || 'Retrieves files embedded as PDF attachments and allows you to download them.'}
                                </p>
                                <p>
                                    <strong className="text-slate-800 dark:text-white">{t('steg_tool.privacy') || 'Privacy:'}</strong>{' '}
                                    {t('steg_tool.privacy_desc') || 'All processing is performed locally in your browser. Your files never leave your device.'}
                                </p>
                            </div>
                        </div>
                    </>
                )
            }
        </div >
    );
};
