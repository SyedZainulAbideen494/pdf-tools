import React, { useState } from 'react';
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
import { Footer } from './components/Footer';
import { ToolType } from './types';
import { Menu } from 'lucide-react';

export default function App() {
  // Load active tool from localStorage or default to VIEW
  const [activeTool, setActiveTool] = useState<ToolType>(() => {
    const savedTool = localStorage.getItem('pdf-gator-active-tool');
    return (savedTool as ToolType) || ToolType.VIEW;
  });
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Save active tool to localStorage whenever it changes
  const handleToolChange = (tool: ToolType) => {
    setActiveTool(tool);
    localStorage.setItem('pdf-gator-active-tool', tool);
  };

  const renderTool = () => {
    switch (activeTool) {
      case ToolType.VIEW: return <ViewerTool />;
      case ToolType.SIGN: return <SignTool />;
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
      case ToolType.HELP: return <HelpTool />;
      case ToolType.ABOUT: return <AboutTool />;
      default: return <MergeTool />;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 font-sans text-slate-900 dark:text-slate-100 flex transition-colors duration-200">
      {/* Sidebar */}
      <Sidebar
        activeTool={activeTool}
        onSelectTool={handleToolChange}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-h-screen transition-all duration-300">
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

        <main className={`flex-1 ${[ToolType.VIEW, ToolType.REORGANIZE, ToolType.SIGN].includes(activeTool) ? 'w-full' : 'p-4 sm:p-6 lg:p-12 max-w-5xl mx-auto w-full'}`}>
          <div className="animate-fade-in">
            {renderTool()}
          </div>
        </main>

        <Footer />
      </div>
    </div>
  );
}