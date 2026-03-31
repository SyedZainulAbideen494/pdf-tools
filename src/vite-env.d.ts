/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

declare module 'pdfjs-dist/build/pdf.worker.min.mjs?url' {
    const src: string;
    export default src;
}

interface LaunchParams {
    readonly targetURL: string | undefined;
    readonly files: ReadonlyArray<FileSystemHandle>;
}

interface LaunchQueue {
    setConsumer(consumer: (launchParams: LaunchParams) => void): void;
}

interface Window {
    readonly launchQueue?: LaunchQueue;
}
