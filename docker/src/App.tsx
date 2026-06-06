import React, { useState, useEffect } from 'react';
import { fetchMenuHitCounts, incrementMenuHit } from './services/menuHitCounter';
import { Sidebar } from './components/Sidebar';
import { useTranslation } from 'react-i18next';
import { MergeTool } from './components/tools/MergeTool';
import { MergeMobileTool } from './components/tools/MergeMobileTool';
import { SplitTool } from './components/tools/SplitTool';
import { SplitMobileTool } from './components/tools/SplitMobileTool';
import { RotateTool } from './components/tools/RotateTool';
import { ConvertTool } from './components/tools/ConvertTool';
import { CompressTool } from './components/tools/CompressTool';
import { CompressMobileTool } from './components/tools/CompressMobileTool';
import { PageNumberTool } from './components/tools/PageNumberTool';
import { PageNumberMobileTool } from './components/tools/PageNumberMobileTool';
import { WatermarkTool } from './components/tools/WatermarkTool';
import { WatermarkMobileTool } from './components/tools/WatermarkMobileTool';
import { EncryptTool } from './components/tools/EncryptTool';
import { EncryptMobileTool } from './components/tools/EncryptMobileTool';
import { MetadataTool } from './components/tools/MetadataTool';
import { MetadataMobileTool } from './components/tools/MetadataMobileTool';
import { ViewerTool } from './components/tools/ViewerTool';
import { HelpTool } from './components/tools/HelpTool';
import { AboutTool } from './components/tools/AboutTool';
import { ReorganizeTool } from './components/tools/ReorganizeTool';
import { SignTool } from './components/tools/SignTool';
import { SignMobileTool } from './components/tools/SignMobileTool';
import { ViewerMobileTool } from './components/tools/ViewerMobileTool';
import { AnnotateTool } from './components/tools/AnnotateTool';
import { AutomatedFormFiller } from './components/tools/AutomatedFormFiller';
import { HashTool } from './components/tools/HashTool';
import { HashMobileTool } from './components/tools/HashMobileTool';
import { PrivacyGuides } from './components/tools/PrivacyGuides';
import { PrivacyMobileGuides } from './components/tools/PrivacyMobileGuides';
import { HelpMobileTool } from './components/tools/HelpMobileTool';
import { AboutMobileTool } from './components/tools/AboutMobileTool';
import { DonateTool } from './components/tools/DonateTool';
import { RepairTool } from './components/tools/RepairTool';
import { SteganographyTool } from './components/tools/SteganographyTool';
import { SteganographyMobileTool } from './components/tools/SteganographyMobileTool';
import { OCRTool } from './components/tools/OCRTool';
import { HomeTool } from './components/tools/HomeTool';
import { HomeMobileTool } from './components/tools/HomeMobileTool';
import { BrandingTool } from './components/tools/BrandingTool';
import { Footer } from './components/Footer';

import { EULADialog } from './components/EULADialog';
import { AdSlot } from './components/AdSlot';
import { LanguageSwitcher } from './components/LanguageSwitcher';
import { PWAInstallBanner } from './components/PWAInstallBanner';
import { ToolType } from './types';
import { Menu, Files, Moon, Sun, ChevronRight, Home } from 'lucide-react';
import { useTheme } from './hooks/useTheme';
import { usePWA } from './hooks/usePWA';
import { useFileHandling } from './hooks/useFileHandling';
import { useBranding } from './contexts/BrandingContext';
import { isToolAccessible } from './config/menuVisibility';

export default function App() {
  // Load active tool from localStorage or default to VIEW
  const [activeTool, setActiveTool] = useState<ToolType>(() => {
    // Priority: 1. URL Hash, 2. First visit check, 3. Local Storage, 4. Default
    const hash = window.location.hash.replace('#', '').toUpperCase();
    if (Object.values(ToolType).includes(hash as ToolType)) {
      return hash as ToolType;
    }

    const hasVisited = localStorage.getItem('pdf-zaf-has-visited');
    if (!hasVisited) {
      // First time user - set flag and return LAUNCHER
      localStorage.setItem('pdf-zaf-has-visited', 'true');
      return ToolType.LAUNCHER;
    }

    const savedTool = localStorage.getItem('pdf-zaf-active-tool');
    return (savedTool as ToolType) || ToolType.LAUNCHER;
  });
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    return localStorage.getItem('pdf-zaf-sidebar-open') === 'true';
  });
  const [isSidebarResizing, setIsSidebarResizing] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const { isInstallable } = usePWA();
  const { launchedFile, setLaunchedFile } = useFileHandling(setActiveTool);

  // Track which tool should receive the launched file (to prevent it from appearing in all tools)
  const [initialToolForFile, setInitialToolForFile] = useState<ToolType | null>(null);

  // Check if user has accepted EULA
  const [eulaAccepted, setEulaAccepted] = useState(() => {
    return localStorage.getItem('pdf-zaf-eula-accepted') === 'true';
  });

  // Control EULA dialog visibility (can be shown again from footer)
  const [showEulaDialog, setShowEulaDialog] = useState(() => {
    return localStorage.getItem('pdf-zaf-eula-accepted') !== 'true';
  });
  const { t, i18n } = useTranslation();
  const { branding, logoUrl } = useBranding();
  const toolTitles: Record<ToolType, string> = {
    [ToolType.VIEW]: t("PDF Viewer & Signer Title"),
    [ToolType.SIGN]: t("Cert Sign and Verify PDF Title"),
    [ToolType.ANNOTATE]: t("Annotate & Edit PDF Title"),
    [ToolType.MERGE]: t("Merge PDF Files Title"),
    [ToolType.MERGE_MOBILE]: t("Merge PDF Mobile Title"),
    [ToolType.SPLIT]: t("Split PDF Pages Title"),
    [ToolType.SPLIT_MOBILE]: t("Split PDF Mobile Title"),
    [ToolType.REORGANIZE]: t("Reorganize & Reorder PDF Title"),
    [ToolType.ROTATE]: t("Rotate PDF Pages Title"),
    [ToolType.CONVERT]: t("Convert to/from PDF Title"),
    [ToolType.COMPRESS]: t("Compress & Optimize PDF Title"),
    [ToolType.COMPRESS_MOBILE]: t("Compress PDF Mobile Title"),
    [ToolType.NUMBER_PAGES]: t("Add PDF Page Numbers Title"),
    [ToolType.NUMBER_PAGES_MOBILE]: t("Add PDF Page Numbers Mobile Title"),
    [ToolType.WATERMARK]: t("Add PDF Watermark Title"),
    [ToolType.WATERMARK_MOBILE]: t("Add PDF Watermark Mobile Title"),
    [ToolType.ENCRYPT]: t("Protect & Encrypt PDF Title"),
    [ToolType.ENCRYPT_MOBILE]: t("Protect PDF Mobile Title"),
    [ToolType.METADATA]: t("Edit & View PDF Metadata Title"),
    [ToolType.METADATA_MOBILE]: t("Edit PDF Metadata Mobile Title"),
    [ToolType.HASH]: t("Generate PDF Hash Title"),
    [ToolType.HASH_MOBILE]: t("Generate PDF Hash Mobile Title"),
    [ToolType.HELP]: t("Help & Support Title"),
    [ToolType.ABOUT]: t("About PDFZaf - PDF Tools Title"),
    [ToolType.GUIDES]: t("Privacy & Security Guides Title"),
    [ToolType.DONATE]: t("Support Us"),
    [ToolType.FORM_FILLER]: t("Automated PDF Form Filler Title"),
    [ToolType.REPAIR]: t("Repair PDF Title"),
    [ToolType.STEGANOGRAPHY]: t("Detect Steganography in PDF Title"),
    [ToolType.STEGANOGRAPHY_MOBILE]: t("Detect Steganography Mobile Title"),
    [ToolType.SIGN_MOBILE]: t("Cert Sign and Verify Mobile Title"),
    [ToolType.VIEW_MOBILE]: t("Viewer & Signer Mobile Title"),
    [ToolType.OCR]: t("OCR PDF to Text, Word & HTML Title"),
    [ToolType.IMAGE_CONVERTER]: t("Universal Image Converter"),
    [ToolType.LAUNCHER]: t("Tool Launcher"),
    [ToolType.FLATTEN_PDF]: t("Flatten PDF Title"),
    [ToolType.BRANDING]: "Branding Admin",
  };
  // Persist sidebar state
  useEffect(() => {
    localStorage.setItem('pdf-zaf-sidebar-open', sidebarOpen.toString());
  }, [sidebarOpen]);

  const [menuHitCounts, setMenuHitCounts] = useState<Record<string, string>>({});
  const [menuHitsReady, setMenuHitsReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchMenuHitCounts()
      .then((rows) => {
        if (!cancelled) {
          setMenuHitCounts(rows);
          setMenuHitsReady(true);
        }
      })
      .catch(() => {
        if (!cancelled) setMenuHitsReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!menuHitsReady) return;
    let cancelled = false;
    incrementMenuHit(activeTool)
      .then(() => fetchMenuHitCounts())
      .then((rows) => {
        if (!cancelled) setMenuHitCounts(rows);
      })
      .catch(() => { });
    return () => {
      cancelled = true;
    };
  }, [activeTool, menuHitsReady]);

  // Update document title and meta tags based on active tool for SEO and UX
  useEffect(() => {
    const toolDescriptions: Record<ToolType, string> = {
      [ToolType.VIEW]: t("View, read, and edit PDF documents online with our free and secure PDF viewer. No installation required."),
      [ToolType.SIGN]: t("Sign PDF documents with digital signatures or handwritten-style signs. Verify PDF authenticity easily."),
      [ToolType.ANNOTATE]: t("Add text, drawings, highlights, and shapes to your PDF documents. Professional annotation tools for everyone."),
      [ToolType.MERGE]: t("Combine multiple PDF files into one single document in seconds. Easy drag-and-drop merging."),
      [ToolType.MERGE_MOBILE]: t("Optimized merge experience for mobile devices. Combine PDFs on the go."),
      [ToolType.SPLIT]: t("Split a PDF file into multiple documents by page ranges or extract all pages into separate files."),
      [ToolType.SPLIT_MOBILE]: t("Optimized split experience for mobile devices. Extract pages and split PDFs on the go."),
      [ToolType.REORGANIZE]: t("Reorder, delete, or rotate pages in your PDF document with our intuitive reorganization tool."),
      [ToolType.ROTATE]: t("Rotate PDF pages vertically or horizontally. Rotate all pages or specific ones with ease."),
      [ToolType.CONVERT]: t("Convert PDFs to Word, Excel, JPG, and more, or convert other file types to PDF format."),
      [ToolType.COMPRESS]: t("Reduce PDF file size without losing quality. Optimize your PDFs for web and email delivery."),
      [ToolType.COMPRESS_MOBILE]: t("Optimized compression experience for mobile devices. Reduce PDF size on the go."),
      [ToolType.NUMBER_PAGES]: t("Add page numbers to your PDF documents. Customize position, font, and size of page numbering."),
      [ToolType.NUMBER_PAGES_MOBILE]: t("Easily add page numbers to your PDFs on mobile. Choose position and style."),
      [ToolType.WATERMARK]: t("Add text or image watermarks to your PDF files. Protect your documents with custom watermarks."),
      [ToolType.WATERMARK_MOBILE]: t("Protect your PDFs on the go. Add custom text watermarks with mobile-optimized tools."),
      [ToolType.ENCRYPT]: t("Secure your PDF files with passwords and encryption. Protect sensitive information easily."),
      [ToolType.ENCRYPT_MOBILE]: t("Secure your PDF files on mobile. Add passwords and choose permissions easily."),
      [ToolType.METADATA]: t("View and edit PDF metadata like title, author, subject, and keywords for better organization."),
      [ToolType.METADATA_MOBILE]: t("View and edit PDF metadata on the go. Mobile-optimized metadata editor."),
      [ToolType.HASH]: t("Generate cryptographic hash values (SHA-256) for PDF files to verify integrity and detect tampering. Compare multiple files and export hash in JSON format."),
      [ToolType.HASH_MOBILE]: t("Generate PDF fingerprints on mobile. Fast SHA-256 hash generation for your documents."),
      [ToolType.HELP]: t("Find answers to frequently asked questions and learn how to use PDFZaf - PDF Tools tools effectively."),
      [ToolType.ABOUT]: t("Learn more about PDFZaf - PDF Tools, our mission to provide free, secure, and easy-to-use PDF solutions."),
      [ToolType.GUIDES]: t("Step-by-step guides on how to manage your PDFs securely without ever uploading them to a server."),
      [ToolType.DONATE]: t("Help keep PDFZaf - PDF Tools free"),
      [ToolType.FORM_FILLER]: t("Automatically fill multiple PDF forms by entering your information only once. Powered by AI to intelligently merge fields across different documents."),
      [ToolType.REPAIR]: t("Recover data from corrupted or damaged PDF files. Restores headers and cross-reference tables."),
      [ToolType.STEGANOGRAPHY]: t("Detect hidden data and steganography in PDF files. Analyze for embedded files, hidden text, metadata anomalies, and suspicious content."),
      [ToolType.STEGANOGRAPHY_MOBILE]: t("Scan PDFs for hidden messages and anomalies on mobile. Quick forensic scan."),
      [ToolType.SIGN_MOBILE]: t("Verify and sign PDF documents on mobile with certificate authentication."),
      [ToolType.VIEW_MOBILE]: t("View, sign and annotate your PDFs with ease on mobile. Optimized for touch devices."),
      [ToolType.OCR]: t("Convert scanned PDF documents into editable text, Word, and HTML formats. Extract images and tables with high accuracy."),
      [ToolType.IMAGE_CONVERTER]: t("Convert and resize images between any format including PNG, JPEG, WebP, SVG, and PDF with precision dimensions."),
      [ToolType.LAUNCHER]: t("Quickly access any PDF tool from the launcher menu."),
      [ToolType.FLATTEN_PDF]: t("Flatten PDF forms and layers into a single static image layer. Remove interactive elements and make documents read-only."),
      [ToolType.BRANDING]: "Customize site branding: logo, favicon, footer text, and app name.",
    };

    const title = `${toolTitles[activeTool] || t("All-in-One PDF Tools")} | ${branding.appName}`;
    const defaultDescription =
      branding.seo?.siteDescription?.trim() ||
      t("Free, fast, and secure PDF tools. Merge, split, compress, convert, rotate, sign, annotate, hash and verify PDFs online.");
    const description = toolDescriptions[activeTool] || defaultDescription;

    document.title = title;

    // Update meta tags
    const updateMeta = (id: string, content: string, attr: string = 'content') => {
      const el = document.getElementById(id);
      if (el) el.setAttribute(attr, content);
    };

    updateMeta('meta-title-tag', title);
    updateMeta('meta-description', description);
    updateMeta('og-title', title);
    updateMeta('og-description', description);
    updateMeta('twitter-title', title);
    updateMeta('twitter-description', description);

    if (branding.seo?.ogSiteName) {
      const ogSite = document.querySelector('meta[property="og:site_name"]');
      if (ogSite) {
        ogSite.setAttribute('content', branding.seo.ogSiteName);
      }
    }

    if (branding.seo?.keywords) {
      const keywordsMeta = document.querySelector('meta[name="keywords"]');
      if (keywordsMeta) {
        keywordsMeta.setAttribute('content', branding.seo.keywords);
      }
    }

    // Update canonical and URL tags (using current location)
    const canonicalBase = branding.seo?.canonicalBase?.replace(/\/$/, '') ?? '';
    const currentUrl = canonicalBase
      ? `${canonicalBase}${window.location.pathname}${window.location.hash}`
      : window.location.href;
    updateMeta('og-url', currentUrl);
    updateMeta('twitter-url', currentUrl);
    const canonical = document.getElementById('canonical-url');
    if (canonical) canonical.setAttribute('href', currentUrl);

    // Update JSON-LD URL dynamically
    const jsonLdScript = document.querySelector('script[type="application/ld+json"]');
    if (jsonLdScript) {
      try {
        const jsonLd = JSON.parse(jsonLdScript.innerHTML);
        jsonLd.url = canonicalBase || window.location.origin + window.location.pathname;
        jsonLd.name = branding.appName;
        jsonLd.description = branding.seo?.siteDescription?.trim() || description;
        jsonLdScript.innerHTML = JSON.stringify(jsonLd, null, 2);
      } catch (e) {
        console.warn("Could not update JSON-LD automatically", e);
      }
    }
  }, [activeTool, branding.appName, branding.seo, t]);

  // Block access to disabled tools (including direct URL/hash navigation)
  useEffect(() => {
    if (!isToolAccessible(branding, activeTool)) {
      setActiveTool(ToolType.LAUNCHER);
      localStorage.setItem('pdf-zaf-active-tool', ToolType.LAUNCHER);
      window.location.hash = 'launcher';
    }
  }, [branding, activeTool]);

  // Save active tool to localStorage whenever it changes
  const handleToolChange = (tool: ToolType, preserveFile: boolean = false) => {
    const allowedTool = isToolAccessible(branding, tool) ? tool : ToolType.LAUNCHER;
    setActiveTool(allowedTool);
    localStorage.setItem('pdf-zaf-active-tool', allowedTool);
    window.location.hash = allowedTool.toLowerCase();

    // Clear the launched file tracking when manually switching tools (but not from router dialog)
    if (!preserveFile) {
      setInitialToolForFile(null);
      setLaunchedFile(null); // Clear the launched file itself
    } else {
      // When preserving file (from router dialog), set which tool should receive it
      setInitialToolForFile(allowedTool);
    }

    // Auto-close sidebar on mobile after selection
    if (window.innerWidth < 1024) {
      setSidebarOpen(false);
    }
  };

  const renderTool = () => {
    // Only pass the file to the tool that was active when the file was launched
    const fileForTool = (tool: ToolType) => (initialToolForFile === tool ? launchedFile : null);

    switch (activeTool) {
      case ToolType.VIEW: return <ViewerTool initialFile={fileForTool(ToolType.VIEW)} onToggleAppSidebar={() => setSidebarOpen(!sidebarOpen)} onSelectTool={handleToolChange} />;
      case ToolType.VIEW_MOBILE: return <ViewerMobileTool initialFile={fileForTool(ToolType.VIEW_MOBILE)} onSelectTool={handleToolChange} />;
      case ToolType.SIGN: return <SignTool initialFile={fileForTool(ToolType.SIGN)} onSelectTool={handleToolChange} />;
      case ToolType.ANNOTATE: return <AnnotateTool initialFile={fileForTool(ToolType.ANNOTATE)} />;
      case ToolType.MERGE: return <MergeTool initialFile={fileForTool(ToolType.MERGE)} onSelectTool={handleToolChange} />;
      case ToolType.MERGE_MOBILE: return <MergeMobileTool initialFile={fileForTool(ToolType.MERGE_MOBILE)} onSelectTool={handleToolChange} />;
      case ToolType.SPLIT: return <SplitTool initialFile={fileForTool(ToolType.SPLIT)} onSelectTool={handleToolChange} />;
      case ToolType.SPLIT_MOBILE: return <SplitMobileTool initialFile={fileForTool(ToolType.SPLIT_MOBILE)} onSelectTool={handleToolChange} />;
      case ToolType.REORGANIZE: return <ReorganizeTool initialFile={fileForTool(ToolType.REORGANIZE)} />;
      case ToolType.ROTATE: return <RotateTool initialFile={fileForTool(ToolType.ROTATE)} />;
      case ToolType.CONVERT: return <ConvertTool initialFile={fileForTool(ToolType.CONVERT)} />;
      case ToolType.IMAGE_CONVERTER: return <ConvertTool initialTab="image-converter" />;
      case ToolType.COMPRESS: return <CompressTool initialFile={fileForTool(ToolType.COMPRESS)} onSelectTool={handleToolChange} />;
      case ToolType.COMPRESS_MOBILE: return <CompressMobileTool initialFile={fileForTool(ToolType.COMPRESS_MOBILE)} onSelectTool={handleToolChange} />;
      case ToolType.NUMBER_PAGES: return <PageNumberTool initialFile={fileForTool(ToolType.NUMBER_PAGES)} onSelectTool={handleToolChange} />;
      case ToolType.NUMBER_PAGES_MOBILE: return <PageNumberMobileTool initialFile={fileForTool(ToolType.NUMBER_PAGES_MOBILE)} onSelectTool={handleToolChange} />;
      case ToolType.WATERMARK: return <WatermarkTool initialFile={fileForTool(ToolType.WATERMARK)} onSelectTool={handleToolChange} />;
      case ToolType.WATERMARK_MOBILE: return <WatermarkMobileTool initialFile={fileForTool(ToolType.WATERMARK_MOBILE)} onSelectTool={handleToolChange} />;
      case ToolType.ENCRYPT: return <EncryptTool initialFile={fileForTool(ToolType.ENCRYPT)} onSelectTool={handleToolChange} />;
      case ToolType.ENCRYPT_MOBILE: return <EncryptMobileTool initialFile={fileForTool(ToolType.ENCRYPT_MOBILE)} onSelectTool={handleToolChange} />;
      case ToolType.METADATA: return <MetadataTool initialFile={fileForTool(ToolType.METADATA)} onSelectTool={handleToolChange} />;
      case ToolType.METADATA_MOBILE: return <MetadataMobileTool initialFile={fileForTool(ToolType.METADATA_MOBILE)} onSelectTool={handleToolChange} />;
      case ToolType.HASH: return <HashTool initialFile={fileForTool(ToolType.HASH)} onSelectTool={handleToolChange} />;
      case ToolType.HASH_MOBILE: return <HashMobileTool initialFile={fileForTool(ToolType.HASH_MOBILE)} onSelectTool={handleToolChange} />;
      case ToolType.SIGN_MOBILE: return <SignMobileTool initialFile={fileForTool(ToolType.SIGN_MOBILE)} onSelectTool={handleToolChange} />;
      case ToolType.HELP:
        return window.innerWidth < 1024
          ? <HelpMobileTool onSelectTool={handleToolChange} />
          : <HelpTool onSelectTool={handleToolChange} />;
      case ToolType.ABOUT:
        return window.innerWidth < 1024
          ? <AboutMobileTool onSelectTool={handleToolChange} />
          : <AboutTool onSelectTool={handleToolChange} />;
      case ToolType.GUIDES:
        return window.innerWidth < 1024
          ? <PrivacyMobileGuides onSelectTool={handleToolChange} />
          : <PrivacyGuides onSelectTool={handleToolChange} />;
      case ToolType.DONATE: return <DonateTool />;
      case ToolType.FORM_FILLER: return <AutomatedFormFiller />;
      case ToolType.REPAIR: return <RepairTool initialFile={fileForTool(ToolType.REPAIR)} />;
      case ToolType.STEGANOGRAPHY: return <SteganographyTool initialFile={fileForTool(ToolType.STEGANOGRAPHY)} onSelectTool={handleToolChange} />;
      case ToolType.STEGANOGRAPHY_MOBILE: return <SteganographyMobileTool initialFile={fileForTool(ToolType.STEGANOGRAPHY_MOBILE)} onSelectTool={handleToolChange} />;
      case ToolType.OCR: return <OCRTool initialFile={fileForTool(ToolType.OCR)} />;
      case ToolType.LAUNCHER:
        return window.innerWidth < 1024
          ? <HomeMobileTool initialFile={launchedFile} onSelectTool={handleToolChange} />
          : <HomeTool initialFile={launchedFile} onSelectTool={handleToolChange} />;
      case ToolType.FLATTEN_PDF: return <ConvertTool initialTab="flatten-pdf" initialFile={fileForTool(ToolType.FLATTEN_PDF)} />;
      case ToolType.BRANDING: return <BrandingTool onSelectTool={handleToolChange} />;


      default: return <MergeTool initialFile={fileForTool(ToolType.MERGE)} onSelectTool={handleToolChange} />;
    }
  };

  return (
    <div className="h-screen w-screen bg-slate-50 dark:bg-slate-900 font-sans text-slate-900 dark:text-slate-100 flex transition-colors duration-200 overflow-hidden fixed inset-0">
      {/* Sidebar */}
      <Sidebar
        activeTool={activeTool}
        onSelectTool={handleToolChange}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onToggle={() => setSidebarOpen(!sidebarOpen)}
        onResizingChange={setIsSidebarResizing}
        menuHitCounts={menuHitCounts}
      />

      {/* Main Content */}
      <div className={`flex-1 flex flex-col h-full h-0 min-h-0 transition-all duration-300 overflow-hidden relative ${isSidebarResizing ? 'transition-none' : ''}`}>
        {/* Mobile Header - Always visible */}
        <header className="lg:hidden bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 px-4 py-2 sticky top-0 z-30 transition-colors duration-200 shadow-sm">
          <div className="flex items-center justify-between gap-4">
            {/* Left: Brand */}
            <div className="flex items-center gap-2.5">
              <div className="w-28 flex flex-col items-center justify-center transition-all">
                <img src={logoUrl} alt={branding.shortName} className="w-28 h-8 object-contain drop-shadow-sm" />
                <span className="text-[10px] leading-none font-semibold tracking-wide text-slate-700 dark:text-slate-200 mt-0.5 text-center">
                  {branding.subtitle}
                </span>
              </div>
            </div>

            {/* Center: Mobile Page Label */}
            <div className="min-w-0 flex-1 flex justify-center">
              <span className="text-sm font-semibold text-slate-700 dark:text-slate-200 truncate">{branding.subtitle}</span>
            </div>

            {/* Right: Controls */}
            <div className="flex items-center gap-1 bg-slate-50 dark:bg-slate-900/40 p-0.5 rounded-lg border border-slate-100 dark:border-slate-700/50">
              <button
                onClick={() => handleToolChange(ToolType.LAUNCHER)}
                className={`p-1.5 hover:bg-white dark:hover:bg-slate-700 hover:shadow-sm rounded-md transition-all ${activeTool === ToolType.LAUNCHER ? 'text-indigo-600 dark:text-indigo-400 bg-white dark:bg-slate-700 shadow-sm' : 'text-slate-600 dark:text-slate-300'}`}
                aria-label="Home"
              >
                <Home size={18} />
              </button>
              <button
                onClick={toggleTheme}
                className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 hover:shadow-sm rounded-md transition-all"
                aria-label="Toggle theme"
              >
                {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
              </button>
              <div className="h-4 w-[1px] bg-slate-200 dark:bg-slate-700 mx-0.5" />
              <LanguageSwitcher />
            </div>
          </div>
        </header>

        {/* Desktop Sidebar Toggle Button (Side-sticking Chevron) */}
        {!sidebarOpen && (
          <button
            onClick={() => setSidebarOpen(true)}
            className="hidden lg:flex fixed top-24 left-0 z-[9999] w-6 h-12 bg-white dark:bg-slate-800 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 rounded-r-xl shadow-lg border-y border-r border-slate-200 dark:border-slate-700 items-center justify-center hover:w-8 transition-all duration-300 group"
            title="Open Menu"
          >
            <ChevronRight size={18} className="group-hover:translate-x-0.5 transition-transform" />
          </button>
        )}

        <main className="flex-1 flex flex-col w-full relative min-h-0 overflow-hidden text-slate-900 dark:text-slate-100">
          {isInstallable && (
            <div className="px-4 sm:px-6 lg:px-8 pt-6 shrink-0">
              <PWAInstallBanner />
            </div>
          )}

          <div className="animate-fade-in flex-1 flex min-h-0 h-0">
            <aside className="hidden 2xl:flex w-40 shrink-0 justify-center pointer-events-none">
              <div className="sticky top-24 w-full px-2 pointer-events-auto">
                <AdSlot placement="leftRail" format="vertical" className="my-0" />
              </div>
            </aside>

            <div
              className={`flex-1 flex flex-col min-h-0 min-w-0 ${
                ![ToolType.VIEW, ToolType.VIEW_MOBILE, ToolType.REORGANIZE, ToolType.SIGN, ToolType.ANNOTATE, ToolType.LAUNCHER].includes(activeTool)
                  ? 'overflow-y-auto'
                  : 'overflow-hidden'
              }`}
            >
              {renderTool()}

              {/* Ad Slot - Content Bottom */}
              <AdSlot
                placement="footer"
                format="horizontal"
                className="max-w-5xl mx-auto w-full px-4 sm:px-6 lg:px-8 mb-8"
              />
            </div>

            <aside className="hidden 2xl:flex w-40 shrink-0 justify-center pointer-events-none">
              <div className="sticky top-24 w-full px-2 pointer-events-auto">
                <AdSlot placement="rightRail" format="vertical" className="my-0" />
              </div>
            </aside>
          </div>
        </main>

        {activeTool !== ToolType.VIEW && activeTool !== ToolType.VIEW_MOBILE && (
          <Footer
            onSelectTool={handleToolChange}
            onShowEula={() => setShowEulaDialog(true)}
          />
        )}
      </div>

      {/* EULA Dialog - Shows on first use or when triggered from footer */}
      {showEulaDialog && (
        <EULADialog
          onAccept={() => {
            setEulaAccepted(true);
            setShowEulaDialog(false);
          }}
          onClose={() => setShowEulaDialog(false)}
        />
      )}
    </div>
  );
}
