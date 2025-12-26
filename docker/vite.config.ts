import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  const isProd = mode === 'production';
  const base = isProd ? (env.VITE_BASE_PATH || './') : '/';

  return {
    base,
    server: {
      port: 3000,
      host: '0.0.0.0',
    },
    plugins: [
      react(),
      env.VITE_USE_SSL === 'true' ? basicSsl() : [],
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: 'auto', // changed from 'inline' to 'auto' to let it handle registration script better
        includeAssets: ['PDF-Gator-Icon-v2.png', 'PDF-Gator-Fav.png', 'gator.svg'],
        manifest: {
          name: 'PDF Gator Tools',
          short_name: 'PDFGator',
          description: 'Secure, private, and fast all-in-one PDF tools that run entirely in your browser.',
          theme_color: '#4f46e5',
          background_color: '#ffffff',
          display: 'standalone',
          orientation: 'portrait',
          start_url: base,
          scope: base,
          icons: [
            {
              src: `${base}PDF-Gator-Icon-v2.png`,
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any'
            },
            {
              src: `${base}PDF-Gator-Icon-v2.png`,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any'
            },
            {
              src: `${base}PDF-Gator-Icon-v2.png`,
              sizes: 'any',
              type: 'image/png',
              purpose: 'maskable any'
            }
          ]
        },
        workbox: {
          globPatterns: isProd ? ['**/*.{js,css,html,ico,png,svg,jpeg,mjs}'] : [],
          maximumFileSizeToCacheInBytes: 7 * 1024 * 1024,
          cleanupOutdatedCaches: true,
          sourcemap: false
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
