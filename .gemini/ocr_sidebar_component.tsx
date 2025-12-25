// OCR SETTINGS SIDEBAR - Add this after the main content div (around line 1100+)

{/* OCR Settings Sidebar */ }
{
    ocrSettingsOpen && (
        <>
            {/* Overlay */}
            <div
                className="fixed inset-0 bg-black/50 z-40"
                onClick={() => setOcrSettingsOpen(false)}
            ></div>

            {/* Sidebar */}
            <div className="fixed right-0 top-0 bottom-0 w-80 bg-white dark:bg-slate-900 shadow-2xl z-50 overflow-y-auto">
                <div className="p-6">
                    {/* Header */}
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                            <svg className="w-5 h-5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            </svg>
                            OCR Settings
                        </h3>
                        <button
                            onClick={() => setOcrSettingsOpen(false)}
                            className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                        >
                            <X size={20} />
                        </button>
                    </div>

                    {/* Warning Box */}
                    <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-4 mb-6">
                        <div className="flex items-start gap-2">
                            <svg className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                            </svg>
                            <div>
                                <h4 className="font-bold text-amber-900 dark:text-amber-200 text-sm mb-1">Important Notice</h4>
                                <p className="text-xs text-amber-800 dark:text-amber-300">
                                    OCR auto-correction is based on text recognition and may not be perfect. Always review pages manually before saving.
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Min Confidence Setting */}
                    <div className="mb-8">
                        <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">
                            Minimum Confidence
                        </label>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
                            How confident OCR must be to accept a rotation. Higher values = more conservative (fewer changes).
                        </p>

                        <div className="flex items-center gap-3 mb-2">
                            <input
                                type="range"
                                min="0"
                                max="100"
                                value={ocrMinConfidence}
                                onChange={(e) => setOcrMinConfidence(Number(e.target.value))}
                                className="flex-1 h-2 bg-purple-200 dark:bg-purple-800 rounded-lg appearance-none cursor-pointer accent-purple-600"
                            />
                            <div className="w-16 text-center">
                                <span className="text-2xl font-bold text-purple-600 dark:text-purple-400">
                                    {ocrMinConfidence}
                                </span>
                                <span className="text-sm text-purple-600 dark:text-purple-400">%</span>
                            </div>
                        </div>

                        <div className="flex justify-between text-xs text-slate-400">
                            <span>0% (Aggressive)</span>
                            <span>100% (Conservative)</span>
                        </div>

                        {/* Confidence Guide */}
                        <div className="mt-3 space-y-1">
                            <div className="flex items-center gap-2 text-xs">
                                <div className={`w-3 h-3 rounded-full ${ocrMinConfidence >= 80 ? 'bg-emerald-500' : 'bg-slate-300'}`}></div>
                                <span className="text-slate-600 dark:text-slate-400">80-100%: Very Conservative</span>
                            </div>
                            <div className="flex items-center gap-2 text-xs">
                                <div className={`w-3 h-3 rounded-full ${ocrMinConfidence >= 60 && ocrMinConfidence < 80 ? 'bg-amber-500' : 'bg-slate-300'}`}></div>
                                <span className="text-slate-600 dark:text-slate-400">60-79%: Balanced (Default)</span>
                            </div>
                            <div className="flex items-center gap-2 text-xs">
                                <div className={`w-3 h-3 rounded-full ${ocrMinConfidence < 60 ? 'bg-rose-500' : 'bg-slate-300'}`}></div>
                                <span className="text-slate-600 dark:text-slate-400">0-59%: Aggressive</span>
                            </div>
                        </div>
                    </div>

                    {/* Min Improvement Setting */}
                    <div className="mb-8">
                        <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">
                            Minimum Improvement
                        </label>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
                            How much better the new orientation must be compared to current. Higher values = require stronger evidence.
                        </p>

                        <div className="flex items-center gap-3 mb-2">
                            <input
                                type="range"
                                min="0"
                                max="50"
                                value={ocrMinImprovement}
                                onChange={(e) => setOcrMinImprovement(Number(e.target.value))}
                                className="flex-1 h-2 bg-purple-200 dark:bg-purple-800 rounded-lg appearance-none cursor-pointer accent-purple-600"
                            />
                            <div className="w-16 text-center">
                                <span className="text-2xl font-bold text-purple-600 dark:text-purple-400">
                                    {ocrMinImprovement}
                                </span>
                                <span className="text-sm text-purple-600 dark:text-purple-400">%</span>
                            </div>
                        </div>

                        <div className="flex justify-between text-xs text-slate-400">
                            <span>0% (Lenient)</span>
                            <span>50% (Strict)</span>
                        </div>
                    </div>

                    {/* Preset Buttons */}
                    <div className="mb-6">
                        <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-3">
                            Quick Presets
                        </label>
                        <div className="grid grid-cols-3 gap-2">
                            <button
                                onClick={() => {
                                    setOcrMinConfidence(50);
                                    setOcrMinImprovement(10);
                                }}
                                className="px-3 py-2 text-xs font-medium bg-rose-100 dark:bg-rose-900/30 text-rose-700 dark:text-rose-300 rounded-lg hover:bg-rose-200 dark:hover:bg-rose-900/50 transition-colors"
                            >
                                Aggressive
                            </button>
                            <button
                                onClick={() => {
                                    setOcrMinConfidence(60);
                                    setOcrMinImprovement(15);
                                }}
                                className="px-3 py-2 text-xs font-medium bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 rounded-lg hover:bg-emerald-200 dark:hover:bg-emerald-900/50 transition-colors"
                            >
                                Balanced
                            </button>
                            <button
                                onClick={() => {
                                    setOcrMinConfidence(80);
                                    setOcrMinImprovement(20);
                                }}
                                className="px-3 py-2 text-xs font-medium bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 rounded-lg hover:bg-indigo-200 dark:hover:bg-indigo-900/50 transition-colors"
                            >
                                Conservative
                            </button>
                        </div>
                    </div>

                    {/* Info Box */}
                    <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                        <h4 className="font-bold text-blue-900 dark:text-blue-200 text-sm mb-2">How It Works</h4>
                        <ul className="text-xs text-blue-800 dark:text-blue-300 space-y-1">
                            <li>• OCR tests each page in all 4 rotations</li>
                            <li>• Measures text recognition confidence (0-100%)</li>
                            <li>• Only changes if new orientation is significantly better</li>
                            <li>• Shows confidence scores on each page</li>
                            <li>• Green border indicates auto-corrected pages</li>
                        </ul>
                    </div>
                </div>
            </div>
        </>
    )
}
