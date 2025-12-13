import React from 'react';
import { Heart } from 'lucide-react';

export const Footer: React.FC = () => {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="mt-auto border-t border-slate-200 bg-white">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-12 py-6">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          {/* Left Section - Copyright */}
          <div className="text-sm text-slate-600">
            <p>© {currentYear} PDF Gator. All rights reserved.</p>
          </div>

          {/* Center Section - Made with Love */}
          <div className="flex items-center gap-2 text-sm text-slate-600">
            <span>Made with</span>
            <Heart size={16} className="text-red-500 fill-red-500" />
            <span>for privacy-conscious users</span>
          </div>

          {/* Right Section - Links */}
          <div className="flex items-center gap-4 text-sm">
            <a 
              href="https://github.com" 
              target="_blank" 
              rel="noopener noreferrer"
              className="text-slate-600 hover:text-indigo-600 transition-colors"
            >
              GitHub
            </a>
            <span className="text-slate-300">•</span>
            <a 
              href="https://www.privacypolicy.com" 
              target="_blank" 
              rel="noopener noreferrer"
              className="text-slate-600 hover:text-indigo-600 transition-colors"
            >
              Privacy
            </a>
            <span className="text-slate-300">•</span>
            <span className="text-slate-400">v1.3.0</span>
          </div>
        </div>

        {/* Bottom Section - Security Notice */}
        <div className="mt-4 pt-4 border-t border-slate-100">
          <p className="text-xs text-center text-slate-500">
            🔒 All processing happens locally in your browser. Your files never leave your device.
          </p>
        </div>
      </div>
    </footer>
  );
};
