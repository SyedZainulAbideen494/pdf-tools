import React from 'react';
import { ToolType } from '../types';
import { Shield, Github, HelpCircle, Info, Lock, ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useBranding } from '../contexts/BrandingContext';
import { isToolAccessible } from '../config/menuVisibility';

interface FooterProps {
  onSelectTool?: (tool: ToolType) => void;
  onShowEula?: () => void;
}

export const Footer: React.FC<FooterProps> = ({ onSelectTool, onShowEula }) => {
  const { t } = useTranslation();
  const { logoUrl, branding, footerCopyrightText } = useBranding();
  const [isVisible, setIsVisible] = React.useState(() => {
    // Hidden by default on mobile, or check localStorage for preference
    const isMobile = window.innerWidth < 768;
    if (isMobile) return false;

    const saved = localStorage.getItem('pdf-zaf-footer-visible');
    return saved === 'true';
  });

  // Get EULA acceptance date
  const eulaAcceptedDate = React.useMemo(() => {
    const dateStr = localStorage.getItem('pdf-zaf-eula-accepted-date');
    if (!dateStr) return null;
    try {
      return new Date(dateStr);
    } catch {
      return null;
    }
  }, []);

  const toggleFooter = () => {
    const newState = !isVisible;
    setIsVisible(newState);
    localStorage.setItem('pdf-zaf-footer-visible', String(newState));
  };

  const handleLinkClick = (tool: ToolType) => {
    if (!isToolAccessible(branding, tool)) {
      return;
    }
    onSelectTool?.(tool);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      {/* Show Footer Button Wrapper */}
      <div className={`fixed bottom-0 left-1/2 -translate-x-1/2 z-40 transition-all duration-500 ease-in-out ${!isVisible ? 'translate-y-0 opacity-100' : 'translate-y-12 opacity-0 pointer-events-none'}`}>
        <button
          id="show-footer-button"
          onClick={toggleFooter}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 border-b-0 rounded-t-xl px-8 py-2.5 shadow-[0_-4px_15px_-1px_rgba(0,0,0,0.1)] text-slate-400 hover:text-indigo-600 transition-all hover:pt-1.5 group flex flex-col items-center justify-center"
          title={t('Show Footer')}
        >
          <div className="w-12 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 group-hover:bg-indigo-200 dark:group-hover:bg-indigo-900 transition-colors"></div>
        </button>
      </div>

      <footer className={`mt-auto border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 transition-all duration-500 ease-in-out relative group/footer ${isVisible ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0 pointer-events-none h-0 border-none'}`}>
        {/* Collapse Handle */}
        <div className="absolute -top-3 left-1/2 -translate-x-1/2 transition-all duration-300 z-10">
          <button
            id="hide-footer-button"
            onClick={toggleFooter}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-full p-1.5 shadow-sm text-slate-400 hover:text-rose-500 hover:scale-110 transition-all"
            title={t('Hide Footer')}
          >
            <ChevronDown size={14} />
          </button>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-2">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 md:gap-4">
            {/* Brand & Tagline */}
            <div className="flex flex-col sm:flex-row items-center gap-3 sm:gap-4">
              <div
                onClick={() => isToolAccessible(branding, ToolType.VIEW) && handleLinkClick(ToolType.VIEW)}
                className={`flex items-center justify-center transition-opacity ${isToolAccessible(branding, ToolType.VIEW) ? 'cursor-pointer hover:opacity-80' : 'cursor-default'}`}
              >
                <img
                  src={logoUrl}
                  alt={branding.shortName}
                  className={`h-10 sm:h-16 w-auto object-contain logo-swipe-transition ${isVisible ? 'visible' : ''}`}
                />
              </div>
              <div className="hidden sm:block w-px h-4 bg-slate-200 dark:bg-slate-700" />
              <p className="text-[10px] text-slate-400 dark:text-slate-500 font-bold uppercase tracking-tight text-center sm:text-left">
                {branding.footerTagline || t('footer.privacy_tagline')}
              </p>
            </div>

            {/* Quick Links Group */}
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-x-6 gap-y-3">
              <div className="flex items-center gap-4">
                <span className="text-[9px] font-black uppercase tracking-widest text-slate-400 hidden sm:block">{t('footer.tools')}</span>
                <div className="flex items-center gap-4 flex-wrap justify-center">
                  {isToolAccessible(branding, ToolType.MERGE) && (
                  <button onClick={() => handleLinkClick(ToolType.MERGE)} className="text-[10px] font-bold text-slate-600 dark:text-slate-400 hover:text-indigo-600 transition-colors">{t('footer.merge')}</button>
                  )}
                  {isToolAccessible(branding, ToolType.COMPRESS) && (
                  <button onClick={() => handleLinkClick(ToolType.COMPRESS)} className="text-[10px] font-bold text-slate-600 dark:text-slate-400 hover:text-indigo-600 transition-colors">{t('footer.compress')}</button>
                  )}
                  {isToolAccessible(branding, ToolType.ENCRYPT) && (
                  <button onClick={() => handleLinkClick(ToolType.ENCRYPT)} className="text-[10px] font-bold text-slate-600 dark:text-slate-400 hover:text-indigo-600 transition-colors">{t('footer.protect')}</button>
                  )}
                </div>
              </div>

              <div className="hidden md:block w-px h-3 bg-slate-200 dark:bg-slate-700" />

              <div className="flex items-center gap-4 flex-wrap justify-center">
                <span className="text-[9px] font-black uppercase tracking-widest text-slate-400 hidden sm:block">{t('footer.support')}</span>
                {isToolAccessible(branding, ToolType.HELP) && (
                <button onClick={handleLinkClick.bind(null, ToolType.HELP)} className="text-[10px] font-bold text-slate-600 dark:text-slate-400 hover:text-indigo-600 transition-colors">{t('footer.help')}</button>
                )}
                {isToolAccessible(branding, ToolType.ABOUT) && (
                <button onClick={handleLinkClick.bind(null, ToolType.ABOUT)} className="text-[10px] font-bold text-slate-600 dark:text-slate-400 hover:text-indigo-600 transition-colors">{t('footer.about')}</button>
                )}
                {isToolAccessible(branding, ToolType.GUIDES) && (
                <button onClick={handleLinkClick.bind(null, ToolType.GUIDES)} className="text-[10px] font-bold text-slate-600 dark:text-slate-400 hover:text-indigo-600 transition-colors">{t('footer.privacy')}</button>
                )}

                {/* EULA Link with Acceptance Date */}
                {onShowEula && (
                  <div className="relative group/eula">
                    <button
                      onClick={onShowEula}
                      className="text-[10px] font-bold text-slate-600 dark:text-slate-400 hover:text-indigo-600 transition-colors flex items-center gap-1"
                    >
                      <Shield size={10} />
                      {t('footer.eula')}
                    </button>

                    {/* EULA Acceptance Date Tooltip */}
                    {eulaAcceptedDate && (
                      <div className="absolute left-1/2 md:left-0 -translate-x-1/2 md:translate-x-0 bottom-full mb-2 w-48 p-2 bg-slate-900 dark:bg-slate-800 text-slate-50 dark:text-slate-200 text-[9px] font-medium leading-relaxed rounded-lg opacity-0 invisible group-hover/eula:opacity-100 group-hover/eula:visible transition-all duration-200 transform translate-y-1 group-hover/eula:translate-y-0 shadow-xl border border-slate-700/50 z-50">
                        <div className="font-semibold text-emerald-400 mb-1 text-center md:text-left">{t('footer.eula_accepted')}</div>
                        <div className="text-slate-300 text-center md:text-left">
                          {eulaAcceptedDate.toLocaleDateString(undefined, {
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric'
                          })}
                        </div>
                        <div className="text-slate-400 text-[8px] mt-0.5 text-center md:text-left">
                          {eulaAcceptedDate.toLocaleTimeString(undefined, {
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit'
                          })}
                        </div>
                        <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 md:left-4 md:translate-x-0 w-2 h-2 bg-slate-900 dark:bg-slate-800 rotate-45 border-r border-b border-slate-700/50"></div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Project & Meta */}
            <div className="flex items-center justify-center gap-4">
              <a
                href="https://github.com/zafrullakhan001/pdf-tools"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 group"
              >
                <Github size={14} className="text-slate-400 group-hover:text-slate-800 dark:group-hover:text-white transition-colors" />
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 group-hover:text-slate-800 dark:group-hover:text-white transition-colors">pdf-tools</span>
              </a>
              <div className="text-[9px] font-bold text-slate-400 uppercase bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full border border-slate-200 dark:border-slate-700">
                v1.6.0
              </div>
            </div>
          </div>

          <div className="mt-4 sm:mt-2 pt-4 sm:pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-0">
            <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wider text-center sm:text-left">
              {footerCopyrightText}
            </p>
            <div className="group relative flex items-center gap-2 text-[9px] font-black text-emerald-500 uppercase tracking-widest cursor-help">
              <Lock size={10} />
              {t('footer.sandbox_verified')}

              {/* Tooltip */}
              <div className="absolute right-1/2 sm:right-0 translate-x-1/2 sm:translate-x-0 bottom-full mb-2 w-60 p-3 bg-slate-900 dark:bg-slate-800 text-slate-50 dark:text-slate-200 text-[10px] font-medium normal-case leading-relaxed rounded-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 transform translate-y-1 group-hover:translate-y-0 shadow-xl border border-slate-700/50 z-50 text-center">
                {t('footer.sandbox_tooltip')}
                <div className="absolute -bottom-1 right-1/2 sm:right-8 translate-x-1/2 sm:translate-x-0 w-2 h-2 bg-slate-900 dark:bg-slate-800 rotate-45 border-r border-b border-slate-700/50"></div>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
};
