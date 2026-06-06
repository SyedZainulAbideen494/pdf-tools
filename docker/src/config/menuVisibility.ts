import { ToolType } from '../types';
import type { BrandingConfig } from '../services/brandingService';

/** Convert tool sub-tabs (matches ConvertTool ConvertTab). */
export const CONVERT_TAB_DEFINITIONS = [
  { id: 'image-converter', label: 'Image Converter' },
  { id: 'img-to-pdf', label: 'Image to PDF' },
  { id: 'pdf-to-img', label: 'PDF to Image' },
  { id: 'img-to-svg', label: 'Image to SVG' },
  { id: 'svg-to-img', label: 'SVG to Image' },
  { id: 'mirror-pdf', label: 'Mirror PDF' },
  { id: 'pdf-diff', label: 'Compare PDF' },
  { id: 'flatten-pdf', label: 'Flatten PDF' },
  { id: 'grayscale-pdf', label: 'Grayscale' },
  { id: 'scramble-pdf', label: 'Scramble PDF' },
  { id: 'unscramble-pdf', label: 'Unscramble PDF' },
  { id: 'pdfa-archive', label: 'PDF/A' },
  { id: 'pdf-to-office', label: 'To Word' },
  { id: 'text-extract', label: 'Extract Text' },
  { id: 'pdf-to-base64', label: 'PDF to Base64' },
  { id: 'base64-to-pdf', label: 'Base64 to PDF' },
  { id: 'expire-pdf', label: 'Expire PDF' },
] as const;

export type ConvertTabId = (typeof CONVERT_TAB_DEFINITIONS)[number]['id'];

export const CONVERT_TAB_IDS: ConvertTabId[] = CONVERT_TAB_DEFINITIONS.map((t) => t.id);

export const MENU_TOOL_GROUPS: {
  category: string;
  tools: { id: ToolType; label: string }[];
}[] = [
  {
    category: 'View & Edit',
    tools: [
      { id: ToolType.VIEW, label: 'PDF Viewer & Signer' },
      { id: ToolType.ANNOTATE, label: 'Annotate' },
    ],
  },
  {
    category: 'Organize',
    tools: [
      { id: ToolType.MERGE, label: 'Merge PDF' },
      { id: ToolType.SPLIT, label: 'Split PDF' },
      { id: ToolType.REORGANIZE, label: 'Reorganize PDF' },
      { id: ToolType.ROTATE, label: 'Rotate PDF' },
    ],
  },
  {
    category: 'Enhance',
    tools: [
      { id: ToolType.COMPRESS, label: 'Compress PDF' },
      { id: ToolType.REPAIR, label: 'Repair PDF' },
      { id: ToolType.WATERMARK, label: 'Watermark' },
      { id: ToolType.NUMBER_PAGES, label: 'Page Numbers' },
      { id: ToolType.METADATA, label: 'Metadata & Info' },
    ],
  },
  {
    category: 'Security & Conversion',
    tools: [
      { id: ToolType.SIGN, label: 'Cert Sign and Verify' },
      { id: ToolType.CONVERT, label: 'Convert' },
      { id: ToolType.IMAGE_CONVERTER, label: 'Image Converter' },
      { id: ToolType.FORM_FILLER, label: 'Automated Form Filler' },
      { id: ToolType.ENCRYPT, label: 'Protect & Unlock' },
      { id: ToolType.HASH, label: 'Generate Hash' },
      { id: ToolType.STEGANOGRAPHY, label: 'Detect Steganography' },
      { id: ToolType.OCR, label: 'OCR PDF' },
    ],
  },
  {
    category: 'Information',
    tools: [
      { id: ToolType.HELP, label: 'Help' },
      { id: ToolType.ABOUT, label: 'About' },
      { id: ToolType.GUIDES, label: 'Privacy Guides' },
      { id: ToolType.BRANDING, label: 'Branding' },
    ],
  },
];

export const ALL_CONFIGURABLE_MENU_TOOL_IDS: ToolType[] = MENU_TOOL_GROUPS.flatMap((g) =>
  g.tools.map((t) => t.id)
);

/** Mobile variants inherit visibility from their desktop parent. */
export const MOBILE_TOOL_PARENT: Partial<Record<ToolType, ToolType>> = {
  [ToolType.MERGE_MOBILE]: ToolType.MERGE,
  [ToolType.SPLIT_MOBILE]: ToolType.SPLIT,
  [ToolType.COMPRESS_MOBILE]: ToolType.COMPRESS,
  [ToolType.NUMBER_PAGES_MOBILE]: ToolType.NUMBER_PAGES,
  [ToolType.WATERMARK_MOBILE]: ToolType.WATERMARK,
  [ToolType.ENCRYPT_MOBILE]: ToolType.ENCRYPT,
  [ToolType.METADATA_MOBILE]: ToolType.METADATA,
  [ToolType.HASH_MOBILE]: ToolType.HASH,
  [ToolType.STEGANOGRAPHY_MOBILE]: ToolType.STEGANOGRAPHY,
  [ToolType.SIGN_MOBILE]: ToolType.SIGN,
  [ToolType.VIEW_MOBILE]: ToolType.VIEW,
};

/** Standalone tool routes that open a specific convert tab. */
export const TOOL_CONVERT_TAB: Partial<Record<ToolType, ConvertTabId>> = {
  [ToolType.IMAGE_CONVERTER]: 'image-converter',
  [ToolType.FLATTEN_PDF]: 'flatten-pdf',
};

export function resolveMenuToolKey(tool: ToolType): ToolType {
  return MOBILE_TOOL_PARENT[tool] ?? tool;
}

export function isMenuToolFlagEnabled(branding: BrandingConfig, tool: ToolType): boolean {
  const key = resolveMenuToolKey(tool);
  const overrides = branding.enabledMenuTools;
  if (overrides && key in overrides) {
    return overrides[key] !== false;
  }
  return true;
}

export function isConvertTabEnabled(branding: BrandingConfig, tabId: string): boolean {
  const overrides = branding.enabledConvertTabs;
  if (overrides && tabId in overrides) {
    return overrides[tabId] !== false;
  }
  return true;
}

export function hasAnyConvertTabEnabled(branding: BrandingConfig): boolean {
  return CONVERT_TAB_IDS.some((id) => isConvertTabEnabled(branding, id));
}

export function getFirstEnabledConvertTab(branding: BrandingConfig): ConvertTabId {
  return CONVERT_TAB_IDS.find((id) => isConvertTabEnabled(branding, id)) ?? 'image-converter';
}

export function isToolAccessible(branding: BrandingConfig, tool: ToolType): boolean {
  if (tool === ToolType.LAUNCHER || tool === ToolType.DONATE) {
    return true;
  }

  const desktopTool = resolveMenuToolKey(tool);
  const linkedTab = TOOL_CONVERT_TAB[desktopTool];

  if (linkedTab) {
    return isMenuToolFlagEnabled(branding, desktopTool) && isConvertTabEnabled(branding, linkedTab);
  }

  if (desktopTool === ToolType.CONVERT) {
    return isMenuToolFlagEnabled(branding, ToolType.CONVERT) && hasAnyConvertTabEnabled(branding);
  }

  if (!ALL_CONFIGURABLE_MENU_TOOL_IDS.includes(desktopTool)) {
    return true;
  }

  return isMenuToolFlagEnabled(branding, desktopTool);
}

export function buildMenuToolsState(branding: BrandingConfig): Record<string, boolean> {
  const map: Record<string, boolean> = {};
  for (const id of ALL_CONFIGURABLE_MENU_TOOL_IDS) {
    map[id] = isMenuToolFlagEnabled(branding, id);
  }
  return map;
}

export function buildConvertTabsState(branding: BrandingConfig): Record<string, boolean> {
  const map: Record<string, boolean> = {};
  for (const id of CONVERT_TAB_IDS) {
    map[id] = isConvertTabEnabled(branding, id);
  }
  return map;
}

export function isHomeConvertItemVisible(
  branding: BrandingConfig,
  convertTabId: string
): boolean {
  return (
    isMenuToolFlagEnabled(branding, ToolType.CONVERT) &&
    isConvertTabEnabled(branding, convertTabId)
  );
}
