import React from 'react';
import { ToolType } from '../types';

interface FooterProps {
  onSelectTool?: (tool: ToolType) => void;
}

export const Footer: React.FC<FooterProps> = ({ onSelectTool }) => {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="mt-auto border-t border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 transition-colors">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-12 py-6">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          {/* Left Section - Copyright */}
          <div className="text-sm text-slate-600 dark:text-slate-400">
            <p>© {currentYear} PDF Gator. All rights reserved.</p>
          </div>

          {/* Center Section - Design Credit */}
          <div className="text-sm text-slate-600 dark:text-slate-400 font-medium">
            Designed by AIT Architecture Team
          </div>

          {/* Right Section - Links */}
          <div className="flex items-center gap-4 text-sm">
            <button
              onClick={() => onSelectTool?.(ToolType.GUIDES)}
              className="text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
            >
              Privacy Guides
            </button>
            <span className="text-slate-300 dark:text-slate-600">•</span>
            <a
              href="https://github.com/zafrullakhan001/pdf-tools"
              target="_blank"
              rel="noopener noreferrer"
              className="text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
            >
              GitHub
            </a>
            <span className="text-slate-300 dark:text-slate-600">•</span>
            <span className="text-slate-400 dark:text-slate-500">v1.3.0</span>
          </div>
        </div>

        {/* Bottom Section - Security Notice */}
        <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-700">
          <p className="text-xs text-center text-slate-500 dark:text-slate-400">
            🔒 All processing happens locally in your browser. Your files never leave your device.
          </p>
        </div>
      </div>
    </footer>
  );
};
