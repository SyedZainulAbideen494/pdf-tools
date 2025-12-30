import { useState, useEffect } from 'react';
import { UploadedFile, ToolType } from '../types';
import { formatFileSize } from '../services/pdfService';

export const useFileHandling = (
    setActiveTool: (tool: ToolType) => void
) => {
    const [launchedFile, setLaunchedFile] = useState<UploadedFile | null>(null);

    useEffect(() => {
        if ('launchQueue' in window) {
            (window as any).launchQueue.setConsumer(async (launchParams: any) => {
                if (!launchParams.files.length) {
                    return;
                }

                try {
                    const fileHandle = launchParams.files[0];
                    const file = await fileHandle.getFile();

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
                    // Priority: 1. URL hash, 2. URL query parameter, 3. Default to viewer
                    let targetTool = toolFromHash || toolFromQuery || ToolType.VIEW;

                    setLaunchedFile(uploadedFile);
                    setActiveTool(targetTool);

                    // Update URL and localStorage to match the new tool
                    localStorage.setItem('pdf-zaf-active-tool', targetTool);
                    window.location.hash = targetTool.toLowerCase();

                    console.log('[FileHandling] File launched:', uploadedFile.name, 'with mode:', requestedMode, 'hash:', urlHash, 'tool:', targetTool);
                } catch (err) {
                    console.error('[FileHandling] Error handling launched file:', err);
                }
            });
        }
    }, [setActiveTool]);

    return { launchedFile, setLaunchedFile };
};
