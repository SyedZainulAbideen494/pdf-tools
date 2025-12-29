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

                    setLaunchedFile(uploadedFile);
                    setActiveTool(ToolType.VIEW);

                    // Update URL and localStorage to match the new tool
                    localStorage.setItem('pdf-zaf-active-tool', ToolType.VIEW);
                    window.location.hash = ToolType.VIEW.toLowerCase();

                    console.log('[FileHandling] File launched:', uploadedFile.name);
                } catch (err) {
                    console.error('[FileHandling] Error handling launched file:', err);
                }
            });
        }
    }, [setActiveTool]);

    return { launchedFile, setLaunchedFile };
};
