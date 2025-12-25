const handleAutoCorrect = async () => {
    if (!file || pages.length === 0) return;

    setOcrProcessing(true);
    setOcrProgress({ current: 0, total: pages.length });

    try {
        const worker = await createWorker('eng');
        const corrections: { id: string; rotation: number; mirrored: boolean; confidence: number; currentConfidence: number }[] = [];
        let changesNeeded = 0;

        for (let i = 0; i < pages.length; i++) {
            const page = pages[i];
            setOcrProgress({ current: i + 1, total: pages.length });

            try {
                // Convert canvas URL to image for OCR
                const img = new Image();
                img.src = page.canvasUrl;
                await new Promise((resolve) => { img.onload = resolve; });

                // First, check the current orientation confidence
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');
                if (!ctx) continue;

                canvas.width = img.width;
                canvas.height = img.height;
                ctx.drawImage(img, 0, 0);

                const currentResult = await worker.recognize(canvas);
                const currentConfidence = currentResult.data.confidence;

                // Test all 4 rotations and mirror states
                const tests = [
                    { rotation: 0, mirrored: false },
                    { rotation: 90, mirrored: false },
                    { rotation: 180, mirrored: false },
                    { rotation: 270, mirrored: false },
                    { rotation: 0, mirrored: true },
                    { rotation: 90, mirrored: true },
                    { rotation: 180, mirrored: true },
                    { rotation: 270, mirrored: true },
                ];

                let bestConfig = { rotation: page.rotation, mirrored: page.mirrored, confidence: currentConfidence };

                for (const test of tests) {
                    // Skip if this is the current configuration (already tested)
                    if (test.rotation === page.rotation && test.mirrored === page.mirrored) {
                        continue;
                    }

                    // Create a temporary canvas with the test rotation/mirror
                    const testCanvas = document.createElement('canvas');
                    const testCtx = testCanvas.getContext('2d');
                    if (!testCtx) continue;

                    // Set canvas size based on rotation
                    if (test.rotation === 90 || test.rotation === 270) {
                        testCanvas.width = img.height;
                        testCanvas.height = img.width;
                    } else {
                        testCanvas.width = img.width;
                        testCanvas.height = img.height;
                    }

                    // Apply transformations
                    testCtx.save();
                    testCtx.translate(testCanvas.width / 2, testCanvas.height / 2);
                    testCtx.rotate((test.rotation * Math.PI) / 180);
                    if (test.mirrored) {
                        testCtx.scale(-1, 1);
                    }
                    testCtx.drawImage(img, -img.width / 2, -img.height / 2);
                    testCtx.restore();

                    // Run OCR on this configuration
                    const { data } = await worker.recognize(testCanvas);

                    // Higher confidence = better orientation
                    // Only consider it better if confidence improves by at least 5%
                    if (data.confidence > bestConfig.confidence + 5) {
                        bestConfig = {
                            rotation: test.rotation,
                            mirrored: test.mirrored,
                            confidence: data.confidence
                        };
                    }
                }

                // Only count as needing change if we found a significantly better configuration
                if (bestConfig.rotation !== page.rotation || bestConfig.mirrored !== page.mirrored) {
                    changesNeeded++;
                }

                corrections.push({
                    id: page.id,
                    rotation: bestConfig.rotation,
                    mirrored: bestConfig.mirrored,
                    confidence: bestConfig.confidence,
                    currentConfidence: currentConfidence
                });

            } catch (err) {
                console.error(`OCR failed for page ${page.originalIndex + 1}:`, err);
                // Keep original orientation if OCR fails
                corrections.push({
                    id: page.id,
                    rotation: page.rotation,
                    mirrored: page.mirrored,
                    confidence: 0,
                    currentConfidence: 0
                });
            }
        }

        await worker.terminate();

        // Check if any changes are needed
        if (changesNeeded === 0) {
            alert(t('rotate_tool.no_corrections_needed'));
            return;
        }

        // Apply all corrections
        setPages(prevPages => prevPages.map(page => {
            const correction = corrections.find(c => c.id === page.id);
            if (correction) {
                return { ...page, rotation: correction.rotation, mirrored: correction.mirrored };
            }
            return page;
        }));

        // Show summary
        alert(t('rotate_tool.corrections_applied', { count: changesNeeded, total: pages.length }));

    } catch (error) {
        console.error('Auto-correction failed:', error);
        alert(t('rotate_tool.auto_correct_failed'));
    } finally {
        setOcrProcessing(false);
        setOcrProgress({ current: 0, total: 0 });
    }
};
