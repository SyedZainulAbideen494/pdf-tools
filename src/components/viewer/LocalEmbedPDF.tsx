import React, { useEffect, useMemo, useState } from 'react';
import { createPluginRegistration, type PluginRegistry } from '@embedpdf/core';
import { EmbedPDF } from '@embedpdf/core/react';
import { usePdfiumEngine } from '@embedpdf/engines/react';
import wasmUrl from '@embedpdf/pdfium/pdfium.wasm?url';

import {
  DocumentContent,
  DocumentManagerPluginPackage,
  useActiveDocument,
} from '@embedpdf/plugin-document-manager/react';
import { Viewport, ViewportPluginPackage } from '@embedpdf/plugin-viewport/react';
import { Scroller, ScrollPluginPackage } from '@embedpdf/plugin-scroll/react';
import { RenderPluginPackage } from '@embedpdf/plugin-render/react';
import { InteractionManagerPluginPackage, GlobalPointerProvider, PagePointerProvider } from '@embedpdf/plugin-interaction-manager/react';
import { SelectionLayer, SelectionPluginPackage } from '@embedpdf/plugin-selection/react';
import { TilingLayer, TilingPluginPackage } from '@embedpdf/plugin-tiling/react';
import { ZoomPluginPackage, ZoomMode } from '@embedpdf/plugin-zoom/react';
import { RotatePluginPackage, Rotate } from '@embedpdf/plugin-rotate/react';
import { SearchPluginPackage } from '@embedpdf/plugin-search/react';
import { ThumbnailPluginPackage } from '@embedpdf/plugin-thumbnail/react';
import { ExportPluginPackage } from '@embedpdf/plugin-export/react';
import { PrintPluginPackage } from '@embedpdf/plugin-print/react';

type LocalEmbedPDFProps = {
  file?: File | Blob;
  url?: string | null;
  fileName?: string;
  className?: string;
};

function LocalEmbedPDFInner({ className }: Pick<LocalEmbedPDFProps, 'className'>) {
  const { activeDocumentId } = useActiveDocument();

  if (!activeDocumentId) {
    return (
      <div className={`h-full w-full grid place-items-center text-slate-500 ${className || ''}`}>
        Loading document…
      </div>
    );
  }

  return (
    <DocumentContent documentId={activeDocumentId}>
      {({ isLoading, isError, documentState }) => {
        if (isLoading) {
          return (
            <div className={`h-full w-full grid place-items-center text-slate-500 ${className || ''}`}>
              Loading PDF…
            </div>
          );
        }

        if (isError) {
          return (
            <div className={`h-full w-full grid place-items-center text-red-500 ${className || ''}`}>
              Failed to load PDF: {String((documentState as any)?.error?.message || 'Unknown error')}
            </div>
          );
        }

        return (
          <GlobalPointerProvider documentId={activeDocumentId}>
            <Viewport
              documentId={activeDocumentId}
              style={{
                height: '100%',
                width: '100%',
                overflow: 'auto',
                position: 'relative',
                flex: 1,
                minHeight: 0,
                minWidth: 0,
                contain: 'strict',
                backgroundColor: 'transparent',
              }}
            >
              <Scroller
                documentId={activeDocumentId}
                renderPage={({ width, height, pageIndex }) => {
                  return (
                    <Rotate key={`${activeDocumentId}-${pageIndex}`} documentId={activeDocumentId} pageIndex={pageIndex}>
                      <PagePointerProvider documentId={activeDocumentId} pageIndex={pageIndex}>
                        <div
                          data-page-index={pageIndex}
                          style={{
                            width,
                            height,
                            position: 'relative',
                            userSelect: 'none',
                            WebkitUserSelect: 'none',
                            boxShadow: '0 2px 10px rgba(0,0,0,0.15)',
                            background: 'white',
                          }}
                          draggable={false}
                          onDragStart={(e) => e.preventDefault()}
                          onDrop={(e) => e.preventDefault()}
                          onDragOver={(e) => e.preventDefault()}
                        >
                          <TilingLayer documentId={activeDocumentId} pageIndex={pageIndex} />
                          <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
                            <SelectionLayer documentId={activeDocumentId} pageIndex={pageIndex} />
                          </div>
                        </div>
                      </PagePointerProvider>
                    </Rotate>
                  );
                }}
              />
            </Viewport>
          </GlobalPointerProvider>
        );
      }}
    </DocumentContent>
  );
}

export function LocalEmbedPDF({ file, url, fileName, className }: LocalEmbedPDFProps) {
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);

  useEffect(() => {
    if (file) {
      const objectUrl = URL.createObjectURL(file);
      setPdfUrl(objectUrl);
      return () => URL.revokeObjectURL(objectUrl);
    }
    if (url) {
      setPdfUrl(url);
    } else {
      setPdfUrl(null);
    }
  }, [file, url]);

  const plugins = useMemo(() => {
    if (!pdfUrl) return [];

    const rootFontSize = parseFloat(getComputedStyle(document.documentElement).fontSize || '16');
    const viewportGap = rootFontSize * 3.5;

    const exportName =
      fileName ||
      (file && 'name' in file ? (file as File).name : undefined) ||
      (url ? (url.split('/').pop() || 'document.pdf').split('?')[0] : undefined) ||
      'document.pdf';

    return [
      createPluginRegistration(DocumentManagerPluginPackage, {
        initialDocuments: [{ url: pdfUrl, name: exportName }],
      }),
      createPluginRegistration(ViewportPluginPackage, { viewportGap }),
      createPluginRegistration(ScrollPluginPackage),
      createPluginRegistration(RenderPluginPackage, {
        withForms: true,
        withAnnotations: true,
      }),
      createPluginRegistration(InteractionManagerPluginPackage),
      createPluginRegistration(SelectionPluginPackage),
      createPluginRegistration(ZoomPluginPackage, {
        defaultZoomLevel: ZoomMode.FitWidth,
        minZoom: 0.2,
        maxZoom: 5,
      }),
      createPluginRegistration(TilingPluginPackage, {
        tileSize: 768,
        overlapPx: 5,
        extraRings: 1,
      }),
      createPluginRegistration(SearchPluginPackage),
      createPluginRegistration(ThumbnailPluginPackage),
      createPluginRegistration(RotatePluginPackage),
      createPluginRegistration(ExportPluginPackage, { defaultFileName: exportName }),
      createPluginRegistration(PrintPluginPackage),
    ];
  }, [pdfUrl, fileName, file, url]);

  // Important: set a local wasmUrl so the worker can fetch it reliably.
  const { engine, isLoading, error } = usePdfiumEngine({ wasmUrl });

  if (!file && !url) {
    return (
      <div className={`h-full w-full grid place-items-center text-slate-500 ${className || ''}`}>
        No PDF provided
      </div>
    );
  }

  if (isLoading || !engine || !pdfUrl) {
    return (
      <div className={`h-full w-full grid place-items-center text-slate-500 ${className || ''}`}>
        Loading PDF engine…
      </div>
    );
  }

  if (error) {
    return (
      <div className={`h-full w-full grid place-items-center text-red-500 ${className || ''}`}>
        Failed to load PDF engine: {error.message}
      </div>
    );
  }

  return (
    <div className={className} style={{ height: '100%', width: '100%', minHeight: 0, minWidth: 0 }}>
      <EmbedPDF
        engine={engine}
        plugins={plugins}
        onInitialized={(_registry: PluginRegistry) => {
          // No-op: this is a minimal viewer wrapper.
        }}
      >
        <LocalEmbedPDFInner className={className} />
      </EmbedPDF>
    </div>
  );
}

