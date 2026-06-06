import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import './i18n';
import App from './App';
import { ThemeProvider } from './hooks/useTheme';
import { BrandingProvider } from './contexts/BrandingContext';
import { registerSW } from 'virtual:pwa-register';

// Register service worker for PWA support
registerSW({ immediate: true });

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <ThemeProvider>
      <BrandingProvider>
      <React.Suspense fallback={
        <div className="flex items-center justify-center h-screen w-screen bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white">
          <div className="flex flex-col items-center gap-4">
            <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
            <p className="text-lg font-medium animate-pulse">Loading PDF Tools...</p>
          </div>
        </div>
      }>
        <App />
      </React.Suspense>
      </BrandingProvider>
    </ThemeProvider>
  </React.StrictMode>
);
