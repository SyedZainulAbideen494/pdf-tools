/**
 * PDF Corruption Service
 * Intentionally corrupt PDF files for testing repair tools
 */

export interface CorruptionOptions {
    corruptHeader: boolean;
    corruptEOF: boolean;
    corruptXRef: boolean;
    truncateFile: boolean;
    corruptObjects: boolean;
    corruptStreams: boolean;
    addGarbage: boolean;
    removeTrailer: boolean;
}

/**
 * Corrupt a PDF file based on selected options
 */
export const corruptPdf = async (
    file: File,
    options: CorruptionOptions
): Promise<Uint8Array> => {
    const arrayBuffer = await file.arrayBuffer();
    const uint8 = new Uint8Array(arrayBuffer);

    // Convert to binary string (preserves all byte values 0-255)
    let binaryString = '';
    for (let i = 0; i < uint8.length; i++) {
        binaryString += String.fromCharCode(uint8[i]);
    }

    // Apply corruptions in order

    // 1. Corrupt PDF Header
    if (options.corruptHeader) {
        binaryString = binaryString.replace(/%PDF-(\d\.\d)/, '%XDF-$1'); // Change PDF to XDF
    }

    // 2. Corrupt EOF Marker
    if (options.corruptEOF) {
        binaryString = binaryString.replace(/%%EOF/g, '%%EXF'); // Change EOF to EXF
    }

    // 3. Corrupt Cross-Reference Table
    if (options.corruptXRef) {
        // Replace 'xref' keyword with 'xrex'
        binaryString = binaryString.replace(/\bxref\b/g, 'xrex');
        // Also corrupt startxref
        binaryString = binaryString.replace(/\bstartxref\b/g, 'startxrex');
    }

    // 4. Truncate File (remove last 20% of content)
    if (options.truncateFile) {
        const truncatePoint = Math.floor(binaryString.length * 0.8);
        binaryString = binaryString.slice(0, truncatePoint);
    }

    // 5. Corrupt Object Definitions
    if (options.corruptObjects) {
        // Replace some 'obj' keywords with 'obx'
        let objCount = 0;
        binaryString = binaryString.replace(/(\d+ \d+ )obj/g, (match, prefix) => {
            objCount++;
            // Corrupt every 3rd object
            if (objCount % 3 === 0) {
                return prefix + 'obx';
            }
            return match;
        });
    }

    // 6. Corrupt Stream Markers
    if (options.corruptStreams) {
        let streamCount = 0;
        binaryString = binaryString.replace(/\bstream\b/g, (match) => {
            streamCount++;
            // Corrupt every 2nd stream
            if (streamCount % 2 === 0) {
                return 'steram'; // Typo in stream
            }
            return match;
        });

        // Also corrupt endstream
        let endstreamCount = 0;
        binaryString = binaryString.replace(/\bendstream\b/g, (match) => {
            endstreamCount++;
            if (endstreamCount % 2 === 0) {
                return 'endstram';
            }
            return match;
        });
    }

    // 7. Add Garbage Data
    if (options.addGarbage) {
        // Insert random garbage at various points
        const garbageChunks = [
            '\n%GARBAGE_DATA_INSERTED_HERE\n',
            '\n%CORRUPT_MARKER_12345\n',
            '\n%INVALID_COMMENT_BLOCK\n'
        ];

        const insertPoints = [
            Math.floor(binaryString.length * 0.25),
            Math.floor(binaryString.length * 0.5),
            Math.floor(binaryString.length * 0.75)
        ];

        // Insert from end to beginning to preserve indices
        for (let i = insertPoints.length - 1; i >= 0; i--) {
            const point = insertPoints[i];
            const garbage = garbageChunks[i % garbageChunks.length];
            binaryString = binaryString.slice(0, point) + garbage + binaryString.slice(point);
        }
    }

    // 8. Remove Trailer
    if (options.removeTrailer) {
        // Remove the trailer dictionary
        binaryString = binaryString.replace(/trailer\s*<<[^>]*>>/g, '');
    }

    // Convert binary string back to Uint8Array (preserving binary data)
    const corruptedBytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
        corruptedBytes[i] = binaryString.charCodeAt(i) & 0xFF;
    }

    return corruptedBytes;
};

/**
 * Get a description of what each corruption option does
 */
export const getCorruptionDescription = (option: keyof CorruptionOptions): string => {
    const descriptions: Record<keyof CorruptionOptions, string> = {
        corruptHeader: 'Changes the PDF header signature from %PDF-x.y to an invalid format. Most viewers will reject the file immediately.',
        corruptEOF: 'Corrupts the end-of-file marker (%%EOF). Indicates incomplete or truncated file transfer.',
        corruptXRef: 'Damages the cross-reference table that maps object locations. Makes it impossible to locate content.',
        truncateFile: 'Removes the last 20% of the file content, simulating an interrupted download or transfer.',
        corruptObjects: 'Corrupts object definitions throughout the file. Affects every 3rd object marker.',
        corruptStreams: 'Damages stream markers that contain compressed content (images, fonts, etc.).',
        addGarbage: 'Inserts random garbage data at multiple points in the file structure.',
        removeTrailer: 'Removes the trailer dictionary that contains critical document metadata and references.'
    };

    return descriptions[option];
};

/**
 * Get severity level for each corruption type
 */
export const getCorruptionSeverity = (option: keyof CorruptionOptions): 'Critical' | 'Major' | 'Minor' => {
    const severity: Record<keyof CorruptionOptions, 'Critical' | 'Major' | 'Minor'> = {
        corruptHeader: 'Critical',
        corruptEOF: 'Major',
        corruptXRef: 'Major',
        truncateFile: 'Critical',
        corruptObjects: 'Major',
        corruptStreams: 'Minor',
        addGarbage: 'Minor',
        removeTrailer: 'Major'
    };

    return severity[option];
};

/**
 * Get repairability status for each corruption type
 */
export const getCorruptionRepairability = (option: keyof CorruptionOptions): {
    repairable: boolean;
    reason: string;
} => {
    const repairability: Record<keyof CorruptionOptions, { repairable: boolean; reason: string }> = {
        corruptHeader: {
            repairable: true,
            reason: 'Repairable - Header signature can be corrected from %XDF- to %PDF-'
        },
        corruptEOF: {
            repairable: true,
            reason: 'Repairable - EOF marker can be reconstructed'
        },
        corruptXRef: {
            repairable: true,
            reason: 'Repairable - XREF table can be rebuilt by scanning objects'
        },
        truncateFile: {
            repairable: false,
            reason: 'Cannot repair - Lost data cannot be recovered'
        },
        corruptObjects: {
            repairable: true,
            reason: 'Partially repairable - Depends on which objects are corrupted'
        },
        corruptStreams: {
            repairable: true,
            reason: 'Repairable - Stream markers can be fixed'
        },
        addGarbage: {
            repairable: true,
            reason: 'Repairable - Garbage data is ignored by parsers'
        },
        removeTrailer: {
            repairable: true,
            reason: 'Partially repairable - Trailer can be reconstructed if objects intact'
        }
    };

    return repairability[option];
};
