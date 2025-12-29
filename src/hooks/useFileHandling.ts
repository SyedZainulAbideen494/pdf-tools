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

                    // Determine which tool to activate
                    // Priority: 1. URL hash, 2. URL query parameter, 3. Default to viewer
                    let targetTool = ToolType.VIEW; // Default to viewer

                    if (urlHash === 'annotate') {
                        targetTool = ToolType.ANNOTATE;
                    } else if (urlHash === 'view') {
                        targetTool = ToolType.VIEW;
                    } else if (requestedMode === 'annotate') {
                        targetTool = ToolType.ANNOTATE;
                    } else if (requestedMode === 'view') {
                        targetTool = ToolType.VIEW;
                    }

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
