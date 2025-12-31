import { useState, useEffect } from 'react';
import { UploadedFile, ToolType } from '../types';
import { formatFileSize } from '../services/pdfService';

export const useFileHandling = (
    setActiveTool: (tool: ToolType) => void
) => {
    const [launchedFile, setLaunchedFile] = useState<UploadedFile | null>(null);

    useEffect(() => {
        if ('launchQueue' in window) {
            let isProcessing = false; // Prevent duplicate launches

            (window as any).launchQueue.setConsumer(async (launchParams: any) => {
                console.log('[FileHandling] Launch queue triggered with', launchParams.files.length, 'file(s)');

                if (!launchParams.files.length) {
                    console.log('[FileHandling] No files in launch params, ignoring');
                    return;
                }

                // Prevent duplicate processing
                if (isProcessing) {
                    console.warn('[FileHandling] Already processing a file, ignoring duplicate launch');
                    return;
                }

                isProcessing = true;

                try {
                    // Always use the first file only
                    const fileHandle = launchParams.files[0];
                    const file = await fileHandle.getFile();

                    console.log('[FileHandling] Processing file:', file.name, 'size:', file.size);

                    const uploadedFile: UploadedFile = {
                        id: Math.random().toString(36).substring(7),
                        file: file,
                        name: file.name,
                        size: formatFileSize(file.size),
                    };

                    // Detect which tool was requested from the URL
                    const urlParams = new URLSearchParams(window.location.search);
                    const requestedMode = urlParams.get('mode');
                    const urlHash = window.location.hash.replace('#', '');

                    console.log('[FileHandling] URL params - mode:', requestedMode, 'hash:', urlHash);

                    // Helper to map mode string to ToolType
                    const mapModeToTool = (mode: string | null): ToolType | null => {
                        if (!mode) return null;
                        const normalized = mode.toLowerCase();
                        switch (normalized) {
                            case 'view': return ToolType.VIEW;
                            case 'annotate': return ToolType.ANNOTATE;
                            case 'sign': return ToolType.SIGN;
                            case 'compress': return ToolType.COMPRESS;
                            case 'convert': return ToolType.CONVERT;
                            case 'split': return ToolType.SPLIT;
                            case 'merge': return ToolType.MERGE;
                            case 'encrypt': return ToolType.ENCRYPT;
                            case 'watermark': return ToolType.WATERMARK;
                            case 'reorganize': return ToolType.REORGANIZE;
                            case 'number_pages': return ToolType.NUMBER_PAGES;
                            case 'metadata': return ToolType.METADATA;
                            case 'hash': return ToolType.HASH;
                            case 'repair': return ToolType.REPAIR;
                            case 'ocr': return ToolType.OCR;
                            case 'steganography': return ToolType.STEGANOGRAPHY;
                            case 'launcher': return ToolType.LAUNCHER;
                            default: return null;
                        }
                    };

                    const toolFromHash = mapModeToTool(urlHash);
                    const toolFromQuery = mapModeToTool(requestedMode);

                    // Determine which tool to activate
                    // Priority: 1. URL hash, 2. URL query parameter, 3. Default to VIEW (not launcher) when a file is opened
                    let targetTool = toolFromHash || toolFromQuery || ToolType.VIEW;

                    console.log('[FileHandling] Activating tool:', targetTool);

                    setLaunchedFile(uploadedFile);
                    setActiveTool(targetTool);

                    // Update URL and localStorage to match the new tool
                    localStorage.setItem('pdf-zaf-active-tool', targetTool);
                    window.location.hash = targetTool.toLowerCase();

                    console.log('[FileHandling] ✓ File launched successfully:', uploadedFile.name, '→', targetTool);
                } catch (err) {
                    console.error('[FileHandling] ✗ Error handling launched file:', err);
                } finally {
                    // Reset processing flag after a delay to allow for UI updates
                    setTimeout(() => {
                        isProcessing = false;
                    }, 1000);
                }
            });
        }
    }, [setActiveTool]);

    return { launchedFile, setLaunchedFile };
};
