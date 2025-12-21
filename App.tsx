import React, { useState, useEffect } from 'react';
import { Sidebar } from './components/Sidebar';
import { MergeTool } from './components/tools/MergeTool';
import { SplitTool } from './components/tools/SplitTool';
import { RotateTool } from './components/tools/RotateTool';
import { ConvertTool } from './components/tools/ConvertTool';
import { CompressTool } from './components/tools/CompressTool';
import { PageNumberTool } from './components/tools/PageNumberTool';
import { WatermarkTool } from './components/tools/WatermarkTool';
import { EncryptTool } from './components/tools/EncryptTool';
import { MetadataTool } from './components/tools/MetadataTool';
import { ViewerTool } from './components/tools/ViewerTool';
import { HelpTool } from './components/tools/HelpTool';
import { AboutTool } from './components/tools/AboutTool';
import { ReorganizeTool } from './components/tools/ReorganizeTool';
import { SignTool } from './components/tools/SignTool';
import { AnnotateTool } from './components/tools/AnnotateTool';
import { HashTool } from './components/tools/HashTool';
import { PrivacyGuides } from './components/tools/PrivacyGuides';
import { Footer } from './components/Footer';
import { GoogleAd } from './components/GoogleAd';
import { ToolType } from './types';
import { Menu } from 'lucide-react';

export default function App() {
  // Load active tool from localStorage or default to VIEW
  const [activeTool, setActiveTool] = useState<ToolType>(() => {
    // Priority: 1. URL Hash, 2. First visit check, 3. Local Storage, 4. Default
    const hash = window.location.hash.replace('#', '').toUpperCase();
    if (Object.values(ToolType).includes(hash as ToolType)) {
      return hash as ToolType;
    }

    const hasVisited = localStorage.getItem('pdf-gator-has-visited');
    if (!hasVisited) {
      // First time user - set flag and return GUIDES
      localStorage.setItem('pdf-gator-has-visited', 'true');
      return ToolType.GUIDES;
    }

    const savedTool = localStorage.getItem('pdf-gator-active-tool');
    return (savedTool as ToolType) || ToolType.VIEW;
  });
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // Update document title and meta tags based on active tool for SEO and UX
  useEffect(() => {
    const toolTitles: Record<ToolType, string> = {
      [ToolType.VIEW]: "PDF Viewer & Signer",
      [ToolType.SIGN]: "Cert Sign and Verify PDF",
      [ToolType.ANNOTATE]: "Annotate & Edit PDF",
      [ToolType.MERGE]: "Merge PDF Files",
      [ToolType.SPLIT]: "Split PDF Pages",
      [ToolType.REORGANIZE]: "Reorganize & Reorder PDF",
      [ToolType.ROTATE]: "Rotate PDF Pages",
      [ToolType.CONVERT]: "Convert to/from PDF",
      [ToolType.COMPRESS]: "Compress & Optimize PDF",
      [ToolType.NUMBER_PAGES]: "Add PDF Page Numbers",
      [ToolType.WATERMARK]: "Add PDF Watermark",
      [ToolType.ENCRYPT]: "Protect & Encrypt PDF",
      [ToolType.METADATA]: "Edit & View PDF Metadata",
      [ToolType.HASH]: "Generate PDF Hash",
      [ToolType.HELP]: "Help & Support",
      [ToolType.ABOUT]: "About PDF Gator",
      [ToolType.GUIDES]: "Privacy & Security Guides",
    };

    const toolDescriptions: Record<ToolType, string> = {
      [ToolType.VIEW]: "View, read, and edit PDF documents online with our free and secure PDF viewer. No installation required.",
      [ToolType.SIGN]: "Sign PDF documents with digital signatures or handwritten-style signs. Verify PDF authenticity easily.",
      [ToolType.ANNOTATE]: "Add text, drawings, highlights, and shapes to your PDF documents. Professional annotation tools for everyone.",
      [ToolType.MERGE]: "Combine multiple PDF files into one single document in seconds. Easy drag-and-drop merging.",
      [ToolType.SPLIT]: "Split a PDF file into multiple documents by page ranges or extract all pages into separate files.",
      [ToolType.REORGANIZE]: "Reorder, delete, or rotate pages in your PDF document with our intuitive reorganization tool.",
      [ToolType.ROTATE]: "Rotate PDF pages vertically or horizontally. Rotate all pages or specific ones with ease.",
      [ToolType.CONVERT]: "Convert PDFs to Word, Excel, JPG, and more, or convert other file types to PDF format.",
      [ToolType.COMPRESS]: "Reduce PDF file size without losing quality. Optimize your PDFs for web and email delivery.",
      [ToolType.NUMBER_PAGES]: "Add page numbers to your PDF documents. Customize position, font, and size of page numbering.",
      [ToolType.WATERMARK]: "Add text or image watermarks to your PDF files. Protect your documents with custom watermarks.",
      [ToolType.ENCRYPT]: "Secure your PDF files with passwords and encryption. Protect sensitive information easily.",
      [ToolType.METADATA]: "View and edit PDF metadata like title, author, subject, and keywords for better organization.",
      [ToolType.HASH]: "Generate cryptographic hash values (SHA-256) for PDF files to verify integrity and detect tampering. Compare multiple files and export hash in JSON format.",
      [ToolType.HELP]: "Find answers to frequently asked questions and learn how to use PDF Gator tools effectively.",
      [ToolType.ABOUT]: "Learn more about PDF Gator, our mission to provide free, secure, and easy-to-use PDF solutions.",
      [ToolType.GUIDES]: "Step-by-step guides on how to manage your PDFs securely without ever uploading them to a server.",
    };

    const title = `${toolTitles[activeTool] || "All-in-One PDF Tools"} | PDF Gator`;
    const description = toolDescriptions[activeTool] || "Free, fast, and secure PDF tools. Merge, split, compress, convert, rotate, sign, annotate, hash and verify PDFs online.";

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

    // Update canonical and URL tags (using current location)
    const currentUrl = window.location.href;
    updateMeta('og-url', currentUrl);
    updateMeta('twitter-url', currentUrl);
    const canonical = document.getElementById('canonical-url');
    if (canonical) canonical.setAttribute('href', currentUrl);

    // Update JSON-LD URL dynamically
    const jsonLdScript = document.querySelector('script[type="application/ld+json"]');
    if (jsonLdScript) {
      try {
        const jsonLd = JSON.parse(jsonLdScript.innerHTML);
        jsonLd.url = window.location.origin + window.location.pathname;
        jsonLd.description = description;
        jsonLdScript.innerHTML = JSON.stringify(jsonLd, null, 2);
      } catch (e) {
        console.warn("Could not update JSON-LD automatically", e);
      }
    }
  }, [activeTool]);

  // Save active tool to localStorage whenever it changes
  const handleToolChange = (tool: ToolType) => {
    setActiveTool(tool);
    localStorage.setItem('pdf-gator-active-tool', tool);
    window.location.hash = tool.toLowerCase();

    // Auto-close sidebar on mobile after selection
    if (window.innerWidth < 1024) {
      setSidebarOpen(false);
    }
  };

  const renderTool = () => {
    switch (activeTool) {
      case ToolType.VIEW: return <ViewerTool />;
      case ToolType.SIGN: return <SignTool />;
      case ToolType.ANNOTATE: return <AnnotateTool />;
      case ToolType.MERGE: return <MergeTool />;
      case ToolType.SPLIT: return <SplitTool />;
      case ToolType.REORGANIZE: return <ReorganizeTool />;
      case ToolType.ROTATE: return <RotateTool />;
      case ToolType.CONVERT: return <ConvertTool />;
      case ToolType.COMPRESS: return <CompressTool />;
      case ToolType.NUMBER_PAGES: return <PageNumberTool />;
      case ToolType.WATERMARK: return <WatermarkTool />;
      case ToolType.ENCRYPT: return <EncryptTool />;
      case ToolType.METADATA: return <MetadataTool />;
      case ToolType.HASH: return <HashTool />;
      case ToolType.HELP: return <HelpTool onSelectTool={handleToolChange} />;
      case ToolType.ABOUT: return <AboutTool onSelectTool={handleToolChange} />;
      case ToolType.GUIDES: return <PrivacyGuides onSelectTool={handleToolChange} />;
      default: return <MergeTool />;
    }
  };

  return (
    <div className="h-screen bg-slate-50 dark:bg-slate-900 font-sans text-slate-900 dark:text-slate-100 flex transition-colors duration-200 overflow-hidden">
      {/* Sidebar */}
      <Sidebar
        activeTool={activeTool}
        onSelectTool={handleToolChange}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onToggle={() => setSidebarOpen(!sidebarOpen)}
      />

      {/* Main Content */}
      <div className="flex-1 flex flex-col h-screen transition-all duration-300 overflow-hidden">
        {/* Mobile Header */}
        <header className="lg:hidden bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 p-4 flex items-center justify-between sticky top-0 z-30 transition-colors duration-200">
          <button
            onClick={() => setSidebarOpen(true)}
            className="p-2 -ml-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
          >
            <Menu size={24} />
          </button>
          <span className="font-bold text-lg text-slate-800 dark:text-slate-100">PDF Gator</span>
          <div className="w-8" /> {/* Spacer */}
        </header>

        {/* Desktop Sidebar Toggle Button (Floating) */}
        {!sidebarOpen && (
          <button
            onClick={() => setSidebarOpen(true)}
            className="hidden lg:flex fixed top-6 left-6 z-[60] p-3 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 hover:scale-110 active:scale-95 transition-all duration-300 group"
            title="Open Menu"
          >
            <Menu size={20} className="group-hover:rotate-180 transition-transform duration-500" />
          </button>
        )}

        <main className="flex-1 flex flex-col w-full relative min-h-0 overflow-hidden text-slate-900 dark:text-slate-100">
          <div className={`animate-fade-in flex-1 flex flex-col min-h-0 ${![ToolType.VIEW, ToolType.REORGANIZE, ToolType.SIGN].includes(activeTool) ? 'overflow-y-auto' : 'overflow-hidden'}`}>
            {renderTool()}

            {/* Ad Slot - Content Bottom */}
            {import.meta.env.VITE_GOOGLE_ADSENSE_SLOT_FOOTER && (
              <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 lg:px-8 mb-8">
                <GoogleAd slot={import.meta.env.VITE_GOOGLE_ADSENSE_SLOT_FOOTER} format="horizontal" />
              </div>
            )}
          </div>
        </main>

        <Footer onSelectTool={handleToolChange} />
      </div>
    </div>
  );
}