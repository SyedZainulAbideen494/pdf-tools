import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  const isProd = mode === 'production';
  const base = isProd ? (env.VITE_BASE_PATH || './') : '/';
  /** XAMPP subfolder where api/*.php lives (dev proxy target). */
  const devPhpBase = (env.VITE_DEV_PHP_BASE || '/pdf-tools').replace(/\/$/, '');

  return {
    base,
    server: {
      port: 3000,
      host: '0.0.0.0',
      proxy: {
        '/api': {
          target: env.VITE_DEV_PHP_ORIGIN || 'http://localhost',
          changeOrigin: true,
          rewrite: (path) => `${devPhpBase}${path}`,
        },
      },
    },
    plugins: [
      react(),
      env.VITE_USE_SSL === 'true' ? basicSsl() : [],
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: 'inline', // Changed back to inline for maximum reliability on localhost/XAMPP
        includeAssets: ['favicon.ico', 'favicon.svg', 'PDFZAF.png', 'pwa-192x192.png', 'pwa-512x512.png'],
        manifest: {
          name: 'PDFZaf - PDF Tools',
          short_name: 'PDFZaf',
          description: 'Secure, private, and fast all-in-one PDF tools that run entirely in your browser.',
          theme_color: '#4f46e5',
          background_color: '#ffffff',
          display: 'standalone',
          orientation: 'portrait',
          start_url: base,
          scope: base,
          icons: [
            {
              src: 'pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any'
            },
            {
              src: 'pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any'
            },
            {
              src: 'pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable'
            }
          ],
          file_handlers: [
            {
              action: base + '?mode=launcher#launcher',
              accept: { 'application/pdf': ['.pdf'] }
            }
          ]
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,jpeg,mjs}'], // Always cache assets even in dev for easier debugging
          maximumFileSizeToCacheInBytes: 10 * 1024 * 1024, // increased to 10MB as some PDF workers are large
          cleanupOutdatedCaches: true,
          sourcemap: false,
          inlineWorkboxRuntime: true,
          runtimeCaching: [
            {
              urlPattern: ({ url }: { url: URL }) =>
                /\/api\/[^/]+\.php$/i.test(url.pathname),
              handler: 'NetworkOnly',
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module'
        }
      })
    ],
    define: {
      'process.env.API_KEY': JSON.stringify(env.GEMINI_API_KEY),
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY)
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      }
    },
    build: {
      outDir: 'dist',
      assetsDir: 'assets',
      sourcemap: false,
      chunkSizeWarningLimit: 2000, // PDF libraries are heavy, let's be realistic
      rollupOptions: {
        output: {
          manualChunks: {
            '@cantoo/pdf-lib': ['@cantoo/pdf-lib'],
            'pdfjs': ['pdfjs-dist'],
            'react-vendor': ['react', 'react-dom'],
            'lucide': ['lucide-react'],
            'security': ['node-forge', '@pdfsmaller/pdf-encrypt-lite'],
            'dnd': ['@dnd-kit/core', '@dnd-kit/sortable', '@dnd-kit/utilities'],
            'utils': ['jszip', '@google/genai']
          }
        }
      }
    },
    worker: {
      format: 'es',
      rollupOptions: {
        output: {
          entryFileNames: 'assets/[name]-[hash].js'
        }
      }
    },
    optimizeDeps: {
      exclude: ['pdfjs-dist']
    }
  };
});
