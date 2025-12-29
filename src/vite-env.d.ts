/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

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
