import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import {
    PenTool,
    Type,
    Square,
    Circle,
    ArrowUpRight,
    Move,
    Eraser,
    Undo2,
    Redo2,
    Download,
    Maximize,
    Minimize,
    Maximize2,
    Minimize2,
    Highlighter,
    Image as ImageIcon,
    Palette,
    Minus,
    Settings2,
    CheckCircle2,
    Info,
    Loader2,
    Plus,
    Calendar,
    Bold,
    Italic,
    Underline,
    Type as TypeIcon,
    Stamp,
    Layout,
    BookOpen,
    X,
    Search,
    ChevronLeft,
    ChevronRight,
    FileText,
    ZoomIn,
    ZoomOut,
    ArrowLeftRight,
    LineChart,
    Hash,
    Smile,
    Save,
    XCircle,
    Printer,
    ExternalLink,
    Eye,
    Pipette,
    Copy,
    AlignLeft,
    AlignCenter,
    AlignRight,
    AlignJustify,
    Columns,
    PanelRight,
    Sparkles,
    RefreshCw,
    RefreshCcw,
    EyeOff,
    Layers,
    StretchHorizontal,
    Scan
} from 'lucide-react';
import { FileUploader } from '../FileUploader';
import { UploadedFile } from '../../types';
import * as pdfjsLib from 'pdfjs-dist';
import { PDFDocument, rgb, degrees, StandardFonts } from '@cantoo/pdf-lib';
import { unprotectPdf, getPdfMetadata, setPdfMetadata, getDefaultPdfProducer } from '../../services/pdfService';
import { GoogleAd } from '../GoogleAd';
import { ToolInitialHeader } from '../ToolInitialHeader';

import { ProtectedDocumentModal } from '../ProtectedDocumentModal';
import { EncryptionWarningModal } from '../EncryptionWarningModal';

// Set up PDF.js worker - use local worker for PWA support
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

type AnnotationType = 'pen' | 'highlighter' | 'text' | 'advanced-text' | 'rect' | 'circle' | 'arrow' | 'double-arrow' | 'line' | 'rect-filled' | 'circle-filled' | 'checkmark' | 'cross' | 'numbering' | 'emoji' | 'image' | 'eraser' | 'select' | 'stamp' | 'sign' | 'color-picker' | 'blur';

interface SearchHighlight {
    pageIndex: number;
    x: number;
    y: number;
    width: number;
    height: number;
}

interface BaseAnnotation {
    id: string;
    pageIndex: number;
}

interface PathAnnotation extends BaseAnnotation {
    type: 'pen' | 'highlighter';
    points: { x: number; y: number }[];
    color: string;
    width: number;
    opacity: number;
}

interface ShapeAnnotation extends BaseAnnotation {
    type: 'rect' | 'circle' | 'arrow' | 'double-arrow' | 'line' | 'rect-filled' | 'circle-filled' | 'checkmark' | 'cross';
    x: number;
    y: number;
    width: number;
    height: number;
    color: string;
    strokeWidth: number;
    opacity: number;
}

interface TextAnnotation extends BaseAnnotation {
    type: 'text';
    x: number;
    y: number;
    width: number;
    height: number;
    text: string;
    color: string;
    fontSize: number;
    fontFamily: string;
    letterSpacing: number;
    lineHeight: number;
    bold: boolean;
    italic: boolean;
    underline: boolean;
    textAlign: 'left' | 'center' | 'right' | 'justify';
    backgroundColor: string;
    borderColor: string;
    borderWidth: number;
}

interface ImageAnnotation extends BaseAnnotation {
    type: 'image';
    x: number;
    y: number;
    width: number;
    height: number;
    dataUrl: string;
}

interface NumberingAnnotation extends BaseAnnotation {
    type: 'numbering';
    x: number;
    y: number;
    width: number;
    height: number;
    number: number;
    shape: 'circle' | 'square';
    color: string;
    opacity: number;
}

interface EmojiAnnotation extends BaseAnnotation {
    type: 'emoji';
    x: number;
    y: number;
    width: number;
    height: number;
    fontSize: number;
    emoji: string;
    opacity: number;
}
interface AdvancedTextAnnotation extends BaseAnnotation {
    type: 'advanced-text';
    x: number;
    y: number;
    text: string;
    fontSize: number;
    fontFamily: string;
    color: string;
    letterSpacing: number;
    lineHeight: number;
    bold: boolean;
    italic: boolean;
    underline: boolean;
    width: number;
    height: number;
}

interface BlurAnnotation extends BaseAnnotation {
    type: 'blur';
    x: number;
    y: number;
    width: number;
    height: number;
    blurAmount: number;
    opacity: number;
    style: 'smooth' | 'pixel' | 'frosted';
    label?: string;
}

type Annotation = PathAnnotation | ShapeAnnotation | TextAnnotation | AdvancedTextAnnotation | ImageAnnotation | NumberingAnnotation | EmojiAnnotation | BlurAnnotation;

const EMOJI_CATEGORIES = [
    {
        id: 'smiles',
        label: 'Smiles',
        icon: '😀',
        emojis: ['😀', '😃', '😄', '😁', '😅', '😂', '🤣', '😊', '😇', '🙂', '😉', '😌', '😍', '🥰', '😘', '😋', '😛', '😜', '🤪', '🤨', '🧐', '🤓', '😎', '🤩', '🥳', '😏', '😒', '😞', '😔', '😟', '😕', '🙁', '☹️', '😮', '😯', '😲', '😳', '🥺', '😦', '😧', '😨', '😰', '😥', '😢', '😭', '😱', '😖', '😣', '😞', '😓', '😩', '😫', '🥱', '😤', '😡', '😠', '🤬', '😈', '👿', '💀', '☠️', '💩', '🤡', '👹', '👺', '👻', '👽', '👾', '🤖']
    },
    {
        id: 'animals',
        label: 'Animals',
        icon: '🐶',
        emojis: ['🐶', '🐱', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼', '🐻‍❄️', '🐨', '🐯', '🦁', '🐮', '🐷', '🐽', '🐸', '🐵', '🙈', '🙉', '🙊', '🐒', '🐔', '🐧', '🐦', '🐤', '🐣', '🐥', '🦆', '🦅', '🦉', '🦇', '🐺', '🐗', '🐴', '🦄', '🐝', '🪱', '🐛', '🦋', '🐌', '🐞', '🐜', '🪰', '🪲', '🪳', '🦟', '🦗', '🕷️', '🕸️', '🦂', '🐢', '🐍', '🦎', '🦖', '🦕', '🐙', '🦑', '🦐', '🦞', '🦀', '🐡', '🐠', '🐟', '🐬', '🐳', '🐋', '🦈', '🐊', '🐅', '🐆', '🦓', '🦍', '🦧', '🦣', '🐘', '🦛', '🦏', '🐪', '🐫', '🦒', '🦘', '🦬', '🐃', '🐂', '🐄', '🐎', '🐖', '🐏', '🐑', '🦙', '🐐', '🦌', '🐕', '🐩', '🦮', '🐕‍🦺', '🐈', '🐈‍⬛', '🐓', '🦃', '🦚', '🦜', '🦢', '🦩', '🕊️', '🐇', '🦝', '🦨', '🦡', '🦫', '🦦', '🦥', '🐁', '🐀', '🐿️', '🦔']
    },
    {
        id: 'food',
        label: 'Food',
        icon: '🍎',
        emojis: ['🍏', '🍎', '🍐', '🍊', '🍋', '🍌', '🍉', '🍇', '🍓', '🫐', '🍈', '🍒', '🍑', '🥭', '🍍', '🥥', '🥝', '🍅', '🍆', '🥑', '🥦', '🥬', '🥒', '🌽', '🥕', '🧄', '🧅', '🥔', '🍠', '🥐', '🥯', '🍞', '🥖', '🥨', '🧀', '🥚', '🍳', '🧈', '🥞', '🧇', '🥓', '🥩', '🍗', '🍖', '🦴', '🌭', '🍔', '🍟', '🍕', '🫓', '🥪', '🥙', '🧆', '🌮', '🌯', '🫔', '🥗', '🥘', '🫕', '🥣', '🥧', '🍦', '🍧', '🍨', '🍩', '🍪', '🎂', '🍰', '🧁', '🥧', '🍫', '🍬', '🍭', '🍮', '🍯', '🍼', '🥛', '☕', '🫖', '🍵', '🍶', '🍾', '🍷', '🍸', '🍹', '🍺', '🍻', '🥂', '🥃', '🥤']
    },
    {
        id: 'activity',
        label: 'Activities',
        icon: '⚽',
        emojis: ['⚽', '🏀', '🏈', '⚾', '🥎', '🎾', '🏐', '🏉', '🥏', '🎱', '🪀', '🏓', '🏸', '🏒', '🏑', '🥍', '🏏', '🪃', '🥅', '⛳', '🪁', '🏹', '🎣', '🤿', '🥊', '🥋', '🎽', '🛹', '🛼', '🛷', '⛸️', '🎿', '⛷️', '🏂', '🪂', '🏋️', '🤼', '🤸', '⛹️', '🤺', '🤾', '🏌️', '🏇', '🧘', '🏄', '🏊', '🤽', '🚣', '🧗', '🚵', '🚴', '🏆', '🥇', '🥈', '🥉', '🏅', '🎖️', '🏵️', '🎗️', '🎫', '🎟️', '🎭', '🎨', '🎬', '🎤', '🎧', '🎼', '🎹', '🥁', '🪘', '🎷', '🎺', '🪗', '🎸', '🪕', '🎻', '🎲', '♟️', '🎯', '🎳', '🎮', '🎰', '🧩']
    },
    {
        id: 'objects',
        label: 'Objects',
        icon: '💡',
        emojis: ['⌚', '📱', '📲', '💻', '⌨️', '🖥️', '🖨️', '🖱️', '🕹️', '🗜️', '💽', '💾', '💿', '📀', '📼', '📷', '📸', '📹', '🎥', '📽️', '🎞️', '📞', '☎️', '📟', '📠', '📺', '📻', '🎙️', '🎚️', '🎛️', '🧭', '⏱️', '⏲️', '⏰', '🕰️', '⌛', '⏳', '📡', '🔋', '🔌', '💡', '🔦', '🕯️', '🪔', '🧯', '🛢️', '💸', '💵', '💴', '💶', '💷', '🪙', '💰', '💳', '💎', '⚖️', '🪜', '🧰', '🪛', '🔧', '🔨', '⚒️', '🛠️', '⛏️', '🪓', '🔩', '⚙️', '🪗', '🧱', '⛓️', '🧲', '🔫', '💣', '🧨', '🪓', '🔪', '🗡️', '⚔️', '🛡️', '🚬', '⚰️', '🪦', '⚱️', '🏺', '🔮', '📿', '🧿', '💈', '⚗️', '🔭', '🔬', '🕳️', '🩹', '🩺', '💊', '💉', '🩸', '🧬', '🦠', '🧫', '🧪', '🌡️', '🧹', '🪠', '🧺', '🧻', '🧼', '🪥', '🪒', '🧽', '🪣', '🧴', '🛎️', '🔑', '🗝️', '🚪', '🪑', '🛋️', '🛏️', '🛌', '🧸', '🪆', '🖼️', '🪞', '🪟', '🛍️', '🛒', '🎁', '🎈', '🎏', '🎀', '🪄', '🪅', '🎊', '🎉', '🎎', '🏮', '🎐', '🧧', '✉️', '📩', '📨', '📧', '💌', '📥', '📤', '📦', '🏷️', '🪧', '📪', '📫', '📬', '📭', '📮', '🗳️', '📜', '📃', '📄', '📅', '📆', '🗓️', '🗒️', '📁', '📂', '🗂️', '🗞️', '📰', '📓', '📔', '📒', '📕', '📗', '📘', '📙', '📚', '📖', '🔖', '🧷', '🔗', '📎', '🖇️', '📐', '📏', '🧮', '📌', '📍', '✂️', '🖊️', '🖋️', '✒️', '🖌️', '🖍️', '📝', '📁', '📂', '📅', '📆', '🗒️', '🗓️', '📖', '📜', '📑', '🗞️', '📓', '📔', '📒', '📕', '📗', '📘', '📙', '📦', '📫', '📬', '📭', '📮', '🗳️', '📨', '📩', '📧', '✉️', '📥', '📤', '📦', '🏷️', '🔔', '🔕', '📣', '📢']
    },
    {
        id: 'symbols',
        label: 'Symbols',
        icon: '❤️',
        emojis: ['❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '💔', '❣️', '💕', '💞', '💓', '💗', '💖', '💘', '💝', '💟', '☮️', '✝️', '☪️', '🕉️', '☸️', '✡️', '🔯', '🕎', '☯️', '☦️', '🛐', '⛎', '♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓', '🆔', '⚛️', '🉑', '☢️', '☣️', '📴', '📳', '🈶', '🈚', '🈸', '🈺', '🈷️', '✴️', '🆚', '💮', '🉐', '㊙️', '㊗️', '🈴', '🈵', '🈹', '🈲', '🅰️', '🅱️', '🆎', '🆑', '🅾️', '🆘', '❌', '⭕', '🛑', '⛔', '📛', '🚫', '💯', '💢', '♨️', '🚷', '🚯', '🚳', '🚱', '🔞', '📵', '🚭', '❗️', '❕', '❓', '❔', '‼️', '⁉️', '🔅', '🔆', '〽️', '⚠️', '🚸', '🔱', '⚜️', '🔰', '♻️', '✅', '🈯', '💹', '❇️', '✳️', '❎', '🌐', '💠', 'Ⓜ️', '🌀', '💤']
    }
];

const COLORS = [
    { name: 'Red', hex: '#ef4444' },
    { name: 'Blue', hex: '#3b82f6' },
    { name: 'Green', hex: '#22c55e' },
    { name: 'Black', hex: '#0f172a' },
    { name: 'Yellow', hex: '#eab308' },
    { name: 'Orange', hex: '#f97316' },
    { name: 'Purple', hex: '#a855f7' },
    { name: 'Pink', hex: '#ec4899' },
    { name: 'Indigo', hex: '#6366f1' },
    { name: 'Cyan', hex: '#06b6d4' },
    { name: 'Teal', hex: '#14b8a6' },
    { name: 'Silver', hex: '#94a3b8' },
];

const FONTS = [
    // Sans-Serif Fonts
    'Helvetica',
    'Arial',
    'Verdana',
    'Tahoma',
    'Trebuchet MS',
    'Calibri',
    'Segoe UI',
    'Open Sans',
    'Roboto',
    'Lato',
    'Montserrat',
    'Poppins',
    'Inter',
    'Nunito',
    'Proxima Nova',

    // Serif Fonts
    'TimesRoman',
    'Georgia',
    'Garamond',
    'Palatino',
    'Baskerville',
    'Merriweather',
    'Playfair Display',
    'Crimson Text',
    'Libre Baskerville',

    // Monospace Fonts
    'Courier',
    'Courier New',
    'Consolas',
    'Monaco',
    'Lucida Console',
    'Source Code Pro',
    'Fira Code',
    'JetBrains Mono',

    // Display/Decorative Fonts
    'Impact',
    'Comic Sans MS',
    'Brush Script MT',
    'Lucida Handwriting',
    'Oswald',
    'Bebas Neue',
    'Righteous',
    'Anton',

    // Cursive/Script Fonts (from ViewerTool)
    'Rochester',
    'Allura',
    'Qwigley',
    'Parisienne',
    'Petit Formal Script',
    'Bad Script',
    'Calligraffitti',
    'Homemade Apple',
    'Reenie Beanie',
    'La Belle Aurore',
    'Mrs Saint Delafield',
    'Monsieur La Doulaise',
    'Herr Von Muellerhoff',
    'Dancing Script',
    'Pacifico',
    'Satisfy',
    'Caveat',
    'Great Vibes',
    'Alex Brush',
    'Cookie',
    'Yellowtail',
    'Kaushan Script',
    'Marck Script',
    'MonteCarlo',
    'Pinyon Script',
    'Mr De Haviland',
    'Arizonia',
    'Tangerine',
    'Courgette',
    'Sacramento',
    'Damion',
    'Lobster Two',
    'Shadows Into Light',
    'Indie Flower',
    'Permanent Marker',
    'Architects Daughter',
    'Patrick Hand',
    'Amatic SC',
    'Gloria Hallelujah',
    'Handlee',
    'Covered By Your Grace',
    'Kalam',
    'Gochi Hand',
    'Neucha',
    'Schoolbell',
    'Italianno',
    'Euphoria Script',
    'Meddon',
    'Norican',
    'Rouge Script',
    'Stalemate',
    'Waiting for the Sunrise',
    'Zeyada',
    'Bilbo',
    'Bilbo Swash Caps',
    'Engagement',
    'Mea Culpa',
    'Send Flowers',
    'Luxurious Script',
    'Petemoss',
    'Updock',
    'Whisper',
    'Kolker Brush',
    'Fuzzy Bubbles',

    // Symbol Fonts
    'Symbol',
    'ZapfDingbats'
];

// --- SIGNATURE CLONE FROM VIEWER ---
const SIGNATURE_FONTS = [
    // Classic Script Fonts
    'Rochester',
    'Allura',
    'Qwigley',
    'Parisienne',
    'Petit Formal Script',
    'Bad Script',
    'Calligraffitti',
    'Homemade Apple',
    'Reenie Beanie',
    'La Belle Aurore',
    'Mrs Saint Delafield',
    'Monsieur La Doulaise',
    'Herr Von Muellerhoff',
    'Dancing Script',
    'Pacifico',
    'Satisfy',
    'Caveat',
    'Great Vibes',
    'Alex Brush',
    'Cookie',
    'Yellowtail',
    'Kaushan Script',
    'Marck Script',
    'MonteCarlo',
    'Pinyon Script',
    'Mr De Haviland',
    'Arizonia',

    // Additional Elegant Scripts
    'Tangerine',
    'Courgette',
    'Sacramento',
    'Damion',
    'Lobster Two',
    'Shadows Into Light',
    'Indie Flower',
    'Permanent Marker',
    'Architects Daughter',
    'Patrick Hand',
    'Amatic SC',
    'Gloria Hallelujah',
    'Handlee',
    'Covered By Your Grace',
    'Kalam',
    'Gochi Hand',
    'Neucha',
    'Schoolbell',

    // Formal Signature Styles
    'Italianno',
    'Tangerine',
    'Euphoria Script',
    'Meddon',
    'Norican',
    'Rouge Script',
    'Stalemate',
    'Waiting for the Sunrise',
    'Zeyada',
    'Bilbo',
    'Bilbo Swash Caps',
    'Engagement',
    'Mea Culpa',
    'Send Flowers',
    'Luxurious Script',
    'Petemoss',
    'Updock',
    'Whisper',
    'Kolker Brush',
    'Fuzzy Bubbles'
];

const SIGNATURE_COLORS = [
    { name: 'Black', value: '#0f172a' },
    { name: 'Royal Blue', value: '#2563eb' },
    { name: 'Deep Red', value: '#dc2626' }
];

const FontLoader = () => (
    <style dangerouslySetInnerHTML={{
        __html: `
      @import url('https://fonts.googleapis.com/css2?family=Alex+Brush&family=Allura&family=Amatic+SC&family=Architects+Daughter&family=Arizonia&family=Bad+Script&family=Bilbo&family=Bilbo+Swash+Caps&family=Calligraffitti&family=Caveat&family=Cookie&family=Courgette&family=Covered+By+Your+Grace&family=Crimson+Text&family=Damion&family=Dancing+Script&family=Engagement&family=Euphoria+Script&family=Fira+Code&family=Fuzzy+Bubbles&family=Gloria+Hallelujah&family=Gochi+Hand&family=Great+Vibes&family=Handlee&family=Herr+Von+Muellerhoff&family=Homemade+Apple&family=Indie+Flower&family=Inter&family=Italianno&family=JetBrains+Mono&family=Kalam&family=Kaushan+Script&family=Kolker+Brush&family=La+Belle+Aurore&family=Lato&family=Libre+Baskerville&family=Lobster+Two&family=Luxurious+Script&family=Marck+Script&family=Mea+Culpa&family=Meddon&family=Merriweather&family=Monsieur+La+Doulaise&family=MonteCarlo&family=Montserrat&family=Mr+De+Haviland&family=Mrs+Saint+Delafield&family=Neucha&family=Norican&family=Nunito&family=Open+Sans&family=Oswald&family=Pacifico&family=Parisienne&family=Patrick+Hand&family=Permanent+Marker&family=Petemoss&family=Petit+Formal+Script&family=Pinyon+Script&family=Playfair+Display&family=Poppins&family=Qwigley&family=Reenie+Beanie&family=Righteous&family=Rochester&family=Rouge+Script&family=Sacramento&family=Satisfy&family=Schoolbell&family=Send+Flowers&family=Shadows+Into+Light&family=Source+Code+Pro&family=Stalemate&family=Tangerine&family=Updock&family=Waiting+for+the+Sunrise&family=Whisper&family=Yellowtail&family=Zeyada&display=swap');
      @font-face {
        font-family: 'Proxima Nova';
        src: local('Proxima Nova'), local('ProximaNova-Regular'), local('Arial');
        font-weight: 400;
        font-style: normal;
      }
    `}} />
);
// --- END SIGNATURE CLONE ---

export const AnnotateTool: React.FC<{ initialFile?: UploadedFile | null }> = ({ initialFile = null }) => {
    const { t } = useTranslation();
    const [file, setFile] = useState<UploadedFile | null>(null);
    const [pdfDoc, setPdfDoc] = useState<any>(null);
    const [pages, setPages] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [activeTool, setActiveTool] = useState<AnnotationType>('select');

    // Load initialFile when provided
    useEffect(() => {
        if (initialFile) {
            loadFile(initialFile);
        }
    }, [initialFile]);
    const [annotations, setAnnotations] = useState<Annotation[]>([]);
    const [undoStack, setUndoStack] = useState<Annotation[][]>([]);
    const [redoStack, setRedoStack] = useState<Annotation[][]>([]);
    const [scale, setScale] = useState(1.0);
    const [currentPage, setCurrentPage] = useState(0);

    // Tool Config
    const [currentColor, setCurrentColor] = useState(COLORS[0].hex);
    const [brushWidth, setBrushWidth] = useState(3);
    const [currentText, setCurrentText] = useState('');
    const [fontSize, setFontSize] = useState(16);
    const [lineHeight, setLineHeight] = useState(1.2);
    const [letterSpacing, setLetterSpacing] = useState(0);
    const [currentFontFamily, setCurrentFontFamily] = useState('Helvetica');
    const [textAlign, setTextAlign] = useState<'left' | 'center' | 'right' | 'justify'>('left');
    const [textBackgroundColor, setTextBackgroundColor] = useState('transparent');
    const [textBorderColor, setTextBorderColor] = useState('transparent');
    const [textBorderWidth, setTextBorderWidth] = useState(0);
    const [isBold, setIsBold] = useState(false);
    const [isItalic, setIsItalic] = useState(false);
    const [isUnderline, setIsUnderline] = useState(false);
    const [editingTextId, setEditingTextId] = useState<string | null>(null);
    const [nextNumber, setNextNumber] = useState(1);
    const [numberingShape, setNumberingShape] = useState<'circle' | 'square'>('circle');
    const [selectedEmoji, setSelectedEmoji] = useState('😊');
    const [activeEmojiTab, setActiveEmojiTab] = useState('smiles');
    const [fontSearchQuery, setFontSearchQuery] = useState('');

    // Advanced Text Tool (Cloned from ViewerTool)
    const [selectedAdvancedTextId, setSelectedAdvancedTextId] = useState<string | null>(null);
    const [editingAdvancedTextId, setEditingAdvancedTextId] = useState<string | null>(null);
    const [advancedTextToolConfig, setAdvancedTextToolConfig] = useState({
        fontSize: 16,
        fontFamily: 'Helvetica',
        color: '#000000',
        letterSpacing: 0,
        lineHeight: 1.2,
        bold: false,
        italic: false,
        underline: false
    });
    const [hoveredColor, setHoveredColor] = useState<string | null>(null);
    const [copyFeedback, setCopyFeedback] = useState<string | null>(null);

    // Search State
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState<{ pageIndex: number }[]>([]);
    const [searchHighlights, setSearchHighlights] = useState<SearchHighlight[]>([]);
    const [currentSearchIndex, setCurrentSearchIndex] = useState(-1);
    const [isSearching, setIsSearching] = useState(false);
    const [showProtectedModal, setShowProtectedModal] = useState(false);
    const [metadata, setMetadata] = useState<any>(null);
    const [isDocumentProtected, setIsDocumentProtected] = useState(false);

    // New Encryption Modal State
    const [showEncryptedModal, setShowEncryptedModal] = useState(false);
    const [encryptedFileName, setEncryptedFileName] = useState('');
    const [encryptedFileType, setEncryptedFileType] = useState('');

    const [lockedFile, setLockedFile] = useState<UploadedFile | null>(null);

    const handleUnlockDocument = async () => {
        if (!lockedFile) return;
        setLoading(true);
        try {
            // Try to unprotect with empty password and 'owner' mode (strips restrictions)
            const pdfBytes = await unprotectPdf(lockedFile.file, '', 'owner');

            // Create new file from bytes
            const newBlob = new Blob([pdfBytes as any], { type: 'application/pdf' });
            const newFile = new File([newBlob], lockedFile.name, { type: 'application/pdf' });
            const newUploadedFile: UploadedFile = {
                id: lockedFile.id,
                file: newFile,
                name: lockedFile.name,
                size: (newBlob.size / 1024).toFixed(2) + ' KB'
            };

            setShowProtectedModal(false);
            setLockedFile(null);
            loadFile(newUploadedFile);

        } catch (error) {
            console.error("Failed to unlock", error);
            alert("Failed to unlock automatically. The file might require a password.");
            setLoading(false);
        }
    };

    const rgbToHex = (r: number, g: number, b: number) => {
        return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1).toUpperCase();
    };

    const updateTextAnnotation = (id: string, update: Partial<TextAnnotation>) => {
        setAnnotations(prev => prev.map(ann => {
            if (ann.id === id && ann.type === 'text') {
                const updated = { ...ann, ...update };
                const dims = getTextDimensions(updated.text, updated.fontSize, updated.fontFamily, updated.bold, updated.letterSpacing, updated.lineHeight);
                return { ...updated, width: dims.width, height: dims.height };
            }
            return ann;
        }) as any);
    };

    const updateAdvancedText = (id: string, update: Partial<AdvancedTextAnnotation>) => {
        setAnnotations(prev => prev.map(ann => {
            if (ann.id === id && ann.type === 'advanced-text') {
                const updated = { ...ann, ...update };
                const dims = getTextDimensions(updated.text, updated.fontSize, updated.fontFamily, updated.bold, updated.letterSpacing, updated.lineHeight);
                return { ...updated, width: dims.width, height: dims.height };
            }
            return ann;
        }) as any);
    };

    const getTextDimensions = (text: string, fontSize: number, fontFamily: string, bold?: boolean, lSpacing: number = 0, lHeight: number = 1.2) => {
        const lines = text.split('\n');
        // Heuristics for standard PDF fonts
        const charWidth = (fontFamily === 'Courier' || fontFamily === 'Courier New') ? 0.6 : (bold ? 0.55 : 0.5);
        const maxChars = Math.max(...lines.map(l => l.length), 1);
        return {
            width: (maxChars * fontSize * charWidth) + (maxChars > 0 ? (maxChars - 1) * lSpacing : 0),
            height: lines.length * (fontSize * lHeight)
        };
    };

    // Interaction State
    const [isDrawing, setIsDrawing] = useState(false);
    const [currentPath, setCurrentPath] = useState<{ x: number; y: number }[]>([]);
    const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [signatureData, setSignatureData] = useState<string | null>(null);
    const [showSignaturePad, setShowSignaturePad] = useState(false);
    const [isSidebarOpen, setIsSidebarOpen] = useState(true);
    const [isRightSidebarOpen, setIsRightSidebarOpen] = useState(true);
    const [isFullScreen, setIsFullScreen] = useState(false);
    const [mousePos, setMousePos] = useState<{ x: number, y: number } | null>(null);
    const [isMoving, setIsMoving] = useState<string | null>(null);
    const [isResizing, setIsResizing] = useState<string | null>(null);
    const [resizingHandle, setResizingHandle] = useState<'start' | 'end' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | null>(null); // Track which handle is being dragged

    // Pan Mode (Ctrl + Drag)
    const [isCtrlPressed, setIsCtrlPressed] = useState(false);
    const [isPanning, setIsPanning] = useState(false);
    const [panStart, setPanStart] = useState<{ x: number, y: number } | null>(null);

    const containerRef = useRef<HTMLDivElement>(null);
    const imageInputRef = useRef<HTMLInputElement>(null);

    // Helper function to get cursor style based on active tool
    const getCursorStyle = (): string => {
        if (isPanning) return 'grabbing';
        if (isCtrlPressed && activeTool === 'select') return 'grab';

        switch (activeTool) {
            case 'pen':
            case 'highlighter':
            case 'rect':
            case 'rect-filled':
            case 'circle':
            case 'circle-filled':
            case 'arrow':
            case 'double-arrow':
            case 'line':
            case 'blur':
                return 'none'; // Hide default cursor, we'll show custom overlay
            case 'text':
            case 'advanced-text':
                return 'text';
            case 'select':
                return 'move';
            case 'eraser':
                return 'pointer';
            case 'color-picker':
                return 'crosshair';
            case 'checkmark':
            case 'cross':
                return 'pointer';
            case 'numbering':
                return 'pointer';
            case 'emoji':
                return 'pointer';
            case 'sign':
                return 'pointer';
            case 'image':
                return 'pointer';
            default:
                return 'default';
        }
    };

    // Check if we should show custom cursor overlay
    const shouldShowCustomCursor = () => {
        return ['pen', 'highlighter', 'rect', 'rect-filled', 'circle', 'circle-filled', 'arrow', 'double-arrow', 'line', 'blur'].includes(activeTool);
    };

    const handleFileSelected = async (files: UploadedFile[]) => {
        if (files.length > 0) {
            loadFile(files[0]);
        }
    };

    const loadFile = async (uploadedFile: UploadedFile) => {
        console.log("Loading file into AnnotateTool:", uploadedFile.name);
        setLoading(true);
        try {
            const buffer = await uploadedFile.file.arrayBuffer();

            // 1. Structural encryption check (pdf-lib) - DO THIS FIRST
            let isEncrypted = false;
            let encryptionMethod = 'Unknown';

            try {
                const pdfLibDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
                if (pdfLibDoc.isEncrypted || !!pdfLibDoc.context.trailerInfo.Encrypt) {
                    isEncrypted = true;
                    encryptionMethod = 'Restricted Permissions';
                }
            } catch (libErr) {
                console.warn("Structural check failed/skipped:", libErr);
            }

            // 2. Browser-level check (PDF.js)
            // Clone the buffer because getDocument might detach it
            const bufferForPdfJs = buffer.slice(0);
            const loadingTask = pdfjsLib.getDocument({ data: bufferForPdfJs });
            const pdf = await loadingTask.promise;

            let meta = { info: {} } as any;
            try {
                meta = await pdf.getMetadata().catch(() => ({ info: {} }));
                const info = meta.info as any;

                if (!isEncrypted && (info?.IsEncrypted === 'True' || info?.IsEncrypted === 'true' || info?.IsEncrypted === true ||
                    (pdf as any).isEncrypted || (pdf as any)._pdfInfo?.isEncrypted || !!(pdf as any)._pdfInfo?.encryptFilterName)) {
                    isEncrypted = true;
                    encryptionMethod = (pdf as any)._pdfInfo?.encryptFilterName || 'Standard Encryption';
                }

                // Extract permissions
                let permFlags = (pdf as any)._pdfInfo?.permissions;
                if (pdf.getPermissions) {
                    try {
                        const p = await pdf.getPermissions();
                        if (p !== null && p !== undefined) {
                            permFlags = Array.isArray(p) ? p.reduce((acc: number, val: number) => acc | val, 0) : (typeof p === 'number' ? p : Number(p));
                        }
                    } catch (pErr) {
                        console.warn("getPermissions failed", pErr);
                    }
                }

                if (permFlags !== undefined) {
                    meta.permissions = {
                        printing: (permFlags & (1 << 2)) ? 'Allowed' : 'Not Allowed',
                        modifying: !!(permFlags & (1 << 3)),
                        copying: !!(permFlags & (1 << 4)),
                        annotating: !!(permFlags & (1 << 5)),
                        fillForms: !!(permFlags & (1 << 8)),
                        accessibility: !!(permFlags & (1 << 9)),
                        assemble: !!(permFlags & (1 << 10)),
                        highResPrint: !!(permFlags & (1 << 11)),
                    };
                }
            } catch (e) {
                console.warn("Metadata check warning:", e);
            }

            console.log("Encryption check result:", { isEncrypted, encryptionMethod, permissions: meta.permissions });

            if (isEncrypted) {
                console.log("Blocking encrypted file:", uploadedFile.name, { encryptionMethod });
                setEncryptedFileName(uploadedFile.name);
                setEncryptedFileType(encryptionMethod);
                setShowEncryptedModal(true);

                setFile(null);
                setPdfDoc(null);
                setLoading(false);
                return;
            }

            setFile(uploadedFile);
            setPdfDoc(pdf);
            setMetadata(meta);
            setIsDocumentProtected(false); // If we reached here, it's not encrypted OR we unlocked it

            const loadedPages = [];
            for (let i = 1; i <= pdf.numPages; i++) {
                loadedPages.push(await pdf.getPage(i));
            }
            setPages(loadedPages);
            setAnnotations([]);
            setUndoStack([]);
            setRedoStack([]);
        } catch (err: any) {
            console.error("Load file error:", err);
            if (err.name === 'PasswordException' || err.message?.includes('password')) {
                setEncryptedFileName(uploadedFile.name);
                setEncryptedFileType('Password Protected');
                setShowEncryptedModal(true);
            } else {
                alert('Error loading PDF');
            }
            setFile(null);
        } finally {
            setLoading(false);
        }
    };

    const toggleFullScreen = () => {
        if (!document.fullscreenElement) {
            containerRef.current?.requestFullscreen();
            setIsFullScreen(true);
        } else {
            document.exitFullscreen();
            setIsFullScreen(false);
        }
    };

    const saveToUndo = useCallback(() => {
        setUndoStack(prev => [...prev, [...annotations]]);
        setRedoStack([]);
    }, [annotations]);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
                // Check if we're in an input or textarea
                if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') {
                    return;
                }
                saveToUndo();
                setAnnotations(prev => prev.filter(ann => ann.id !== selectedId));
                setSelectedId(null);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [selectedId, saveToUndo]);

    // Zoom Helpers
    const fitToWidth = () => {
        if (!pages.length || !containerRef.current) return;
        const container = containerRef.current;
        const padding = 80; // Total horizontal padding (p-8 = 32px each side + scrollbar)
        const availableWidth = container.clientWidth - padding;
        const page = pages[currentPage] || pages[0];
        const viewport = page.getViewport({ scale: 1.0 });
        const newScale = availableWidth / viewport.width;
        setScale(Math.max(0.2, Math.min(3, newScale)));
    };

    const fitToPage = () => {
        if (!pages.length || !containerRef.current) return;
        const container = containerRef.current;
        const padding = 80;
        const availableWidth = container.clientWidth - padding;
        const availableHeight = container.clientHeight - padding;
        const page = pages[currentPage] || pages[0];
        const viewport = page.getViewport({ scale: 1.0 });
        const scaleW = availableWidth / viewport.width;
        const scaleH = availableHeight / viewport.height;
        const newScale = Math.min(scaleW, scaleH);
        setScale(Math.max(0.2, Math.min(3, newScale)));
    };

    const handleSearch = async () => {
        if (!searchQuery || !pdfDoc) return;
        setIsSearching(true);
        const results: { pageIndex: number }[] = [];
        const highlights: SearchHighlight[] = [];
        try {
            for (let i = 1; i <= pdfDoc.numPages; i++) {
                const page = await pdfDoc.getPage(i);
                const textContent = await page.getTextContent();
                const viewport = page.getViewport({ scale: 1.0 });
                const pageHeight = viewport.height;

                textContent.items.forEach((item: any) => {
                    if (item.str && item.str.toLowerCase().includes(searchQuery.toLowerCase())) {
                        const transform = item.transform; // [a, b, c, d, tx, ty]
                        const tx = transform[4];
                        const ty = transform[5];
                        const fontHeight = Math.abs(transform[3]);
                        const itemWidth = item.width || 0;

                        highlights.push({
                            pageIndex: i - 1,
                            x: tx,
                            y: pageHeight - ty - fontHeight,
                            width: itemWidth,
                            height: fontHeight
                        });

                        if (results.every(r => r.pageIndex !== i - 1)) {
                            results.push({ pageIndex: i - 1 });
                        }
                    }
                });
            }
            setSearchResults(results);
            setSearchHighlights(highlights);
            if (results.length > 0) {
                setCurrentSearchIndex(0);
                const firstResult = results[0];
                setCurrentPage(firstResult.pageIndex);
                document.getElementById(`ann-page-${firstResult.pageIndex}`)?.scrollIntoView({ behavior: 'smooth' });
            } else {
                setCurrentSearchIndex(-1);
            }
        } catch (err) {
            console.error(err);
        } finally {
            setIsSearching(false);
        }
    };

    const clearSearch = () => {
        setSearchQuery('');
        setSearchResults([]);
        setSearchHighlights([]);
        setCurrentSearchIndex(-1);
    };

    const nextSearchResult = () => {
        if (searchResults.length === 0) return;
        const nextIndex = (currentSearchIndex + 1) % searchResults.length;
        setCurrentSearchIndex(nextIndex);
        const result = searchResults[nextIndex];
        setCurrentPage(result.pageIndex);
        document.getElementById(`ann-page-${result.pageIndex}`)?.scrollIntoView({ behavior: 'smooth' });
    };

    const prevSearchResult = () => {
        if (searchResults.length === 0) return;
        const prevIndex = (currentSearchIndex - 1 + searchResults.length) % searchResults.length;
        setCurrentSearchIndex(prevIndex);
        const result = searchResults[prevIndex];
        setCurrentPage(result.pageIndex);
        document.getElementById(`ann-page-${result.pageIndex}`)?.scrollIntoView({ behavior: 'smooth' });
    };

    // Ctrl+Mouse Wheel Zoom
    useEffect(() => {
        const handleWheel = (e: WheelEvent) => {
            if (e.ctrlKey) {
                e.preventDefault();
                const delta = e.deltaY > 0 ? -0.1 : 0.1;
                setScale(prevScale => Math.max(0.5, Math.min(3, prevScale + delta)));
            }
        };

        const container = containerRef.current;
        if (container) {
            container.addEventListener('wheel', handleWheel, { passive: false });
            return () => container.removeEventListener('wheel', handleWheel);
        }
    }, [file]);

    // Ctrl Key Detection for Pan Mode
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Control') {
                setIsCtrlPressed(true);
            }
        };

        const handleKeyUp = (e: KeyboardEvent) => {
            if (e.key === 'Control') {
                setIsCtrlPressed(false);
                setIsPanning(false);
                setPanStart(null);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        window.addEventListener('keyup', handleKeyUp);

        return () => {
            window.removeEventListener('keydown', handleKeyDown);
            window.removeEventListener('keyup', handleKeyUp);
        };
    }, []);

    // Pan Mode Mouse Handlers
    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        const handleMouseDown = (e: MouseEvent) => {
            if (isCtrlPressed && !isPanning && activeTool === 'select') {
                // Check if there's actually scrollable content
                const hasHorizontalScroll = container.scrollWidth > container.clientWidth;
                const hasVerticalScroll = container.scrollHeight > container.clientHeight;

                if (hasHorizontalScroll || hasVerticalScroll) {
                    setIsPanning(true);
                    setPanStart({ x: e.clientX, y: e.clientY });
                    e.preventDefault();
                }
            }
        };

        const handleMouseMove = (e: MouseEvent) => {
            if (isPanning && panStart && isCtrlPressed) {
                const deltaX = e.clientX - panStart.x;
                const deltaY = e.clientY - panStart.y;

                // Smooth scrolling with requestAnimationFrame
                requestAnimationFrame(() => {
                    container.scrollLeft -= deltaX;
                    container.scrollTop -= deltaY;
                });

                setPanStart({ x: e.clientX, y: e.clientY });
                e.preventDefault();
            }
        };

        const handleMouseUp = () => {
            if (isPanning) {
                setIsPanning(false);
                setPanStart(null);
            }
        };

        container.addEventListener('mousedown', handleMouseDown);
        container.addEventListener('mousemove', handleMouseMove);
        container.addEventListener('mouseup', handleMouseUp);
        container.addEventListener('mouseleave', handleMouseUp);

        return () => {
            container.removeEventListener('mousedown', handleMouseDown);
            container.removeEventListener('mousemove', handleMouseMove);
            container.removeEventListener('mouseup', handleMouseUp);
            container.removeEventListener('mouseleave', handleMouseUp);
        };
    }, [isCtrlPressed, isPanning, panStart, activeTool]);

    const undo = () => {
        if (undoStack.length === 0) return;
        const previous = undoStack[undoStack.length - 1];
        setRedoStack(prev => [...prev, [...annotations]]);
        setAnnotations(previous);
        setUndoStack(prev => prev.slice(0, -1));
    };

    const redo = () => {
        if (redoStack.length === 0) return;
        const next = redoStack[redoStack.length - 1];
        setUndoStack(prev => [...prev, [...annotations]]);
        setAnnotations(next);
        setRedoStack(prev => prev.slice(0, -1));
    };

    const handleMouseDown = (e: React.MouseEvent, pageIndex: number) => {
        const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
        const x = (e.clientX - rect.left) / scale;
        const y = (e.clientY - rect.top) / scale;

        if (activeTool === 'color-picker') {
            if (hoveredColor) {
                navigator.clipboard.writeText(hoveredColor);
                setCopyFeedback(hoveredColor);
                setTimeout(() => setCopyFeedback(null), 1500);
            }
            return;
        }

        if (activeTool === 'pen' || activeTool === 'highlighter') {
            saveToUndo();
            setIsDrawing(true);
            setCurrentPath([{ x, y }]);
        } else if (['rect', 'circle', 'arrow', 'double-arrow', 'line', 'rect-filled', 'circle-filled', 'blur'].includes(activeTool)) {
            saveToUndo();
            setDragStart({ x, y });
            if (activeTool === 'blur') {
                const newAnnotation: BlurAnnotation = {
                    id: Math.random().toString(36).substr(2, 9),
                    type: 'blur',
                    pageIndex,
                    x,
                    y,
                    width: 0,
                    height: 0,
                    blurAmount: 20,
                    opacity: 1.0,
                    style: 'smooth',
                    label: 'BLURRED'
                };
                setAnnotations(prev => [...prev, newAnnotation]);
                setSelectedId(newAnnotation.id);
            } else {
                const newAnnotation: ShapeAnnotation = {
                    id: Math.random().toString(36).substr(2, 9),
                    type: activeTool as any,
                    pageIndex,
                    x,
                    y,
                    width: 0,
                    height: 0,
                    color: currentColor,
                    strokeWidth: brushWidth,
                    opacity: 1
                };
                setAnnotations(prev => [...prev, newAnnotation]);
                setSelectedId(newAnnotation.id);
            }
            // Tool will be deselected in handleMouseUp after drawing is complete
        } else if (activeTool === 'checkmark' || activeTool === 'cross') {
            saveToUndo();
            const size = 30;
            const newAnnotation: ShapeAnnotation = {
                id: Math.random().toString(36).substr(2, 9),
                type: activeTool,
                pageIndex,
                x: x - size / 2,
                y: y - size / 2,
                width: size,
                height: size,
                color: currentColor,
                strokeWidth: Math.max(2, brushWidth / 2),
                opacity: 1
            };
            setAnnotations(prev => [...prev, newAnnotation]);
            setActiveTool('select');
            setSelectedId(newAnnotation.id);
        } else if (activeTool === 'numbering') {
            saveToUndo();
            const size = 30;
            const newNum: NumberingAnnotation = {
                id: Math.random().toString(36).substr(2, 9),
                type: 'numbering',
                pageIndex,
                x: x - size / 2,
                y: y - size / 2,
                width: size,
                height: size,
                number: nextNumber,
                shape: numberingShape,
                color: currentColor,
                opacity: 1
            };
            setAnnotations(prev => [...prev, newNum]);
            setNextNumber(prev => prev + 1);
            // Deselect tool after placing numbering for one-time use
            setActiveTool('select');
            setSelectedId(newNum.id);
        } else if (activeTool === 'emoji') {
            saveToUndo();
            const eSize = 40;
            const newEmoji: EmojiAnnotation = {
                id: Math.random().toString(36).substr(2, 9),
                type: 'emoji',
                pageIndex,
                x: x - eSize / 2,
                y: y - eSize / 2,
                width: eSize,
                height: eSize,
                emoji: selectedEmoji,
                fontSize: eSize,
                opacity: 1
            };
            setAnnotations(prev => [...prev, newEmoji]);
            setActiveTool('select');
            setSelectedId(newEmoji.id);
        } else if (activeTool === 'text') {
            saveToUndo();
            const initialText = currentText || '';
            const { width, height } = getTextDimensions(initialText || 'Type something...', fontSize, currentFontFamily, isBold, letterSpacing, lineHeight);
            const newText: TextAnnotation = {
                id: Math.random().toString(36).substr(2, 9),
                type: 'text',
                pageIndex,
                x,
                y,
                width,
                height,
                text: initialText,
                color: currentColor,
                fontSize: fontSize,
                fontFamily: currentFontFamily,
                letterSpacing: letterSpacing,
                lineHeight: lineHeight,
                bold: isBold,
                italic: isItalic,
                underline: isUnderline,
                textAlign: textAlign,
                backgroundColor: textBackgroundColor,
                borderColor: textBorderColor,
                borderWidth: textBorderWidth
            };
            setAnnotations(prev => [...prev, newText]);
            setActiveTool('select');
            setSelectedId(newText.id);
            if (!initialText) {
                setEditingTextId(newText.id);
            }
        } else if (activeTool === 'advanced-text') {
            saveToUndo();
            const newText: AdvancedTextAnnotation = {
                id: Math.random().toString(36).substr(2, 9),
                type: 'advanced-text',
                pageIndex,
                x,
                y,
                text: '',
                fontSize: advancedTextToolConfig.fontSize,
                fontFamily: advancedTextToolConfig.fontFamily,
                color: advancedTextToolConfig.color,
                letterSpacing: advancedTextToolConfig.letterSpacing,
                lineHeight: advancedTextToolConfig.lineHeight,
                bold: advancedTextToolConfig.bold,
                italic: advancedTextToolConfig.italic,
                underline: advancedTextToolConfig.underline,
                width: 150, // Default width
                height: 50  // Default height
            };
            setAnnotations(prev => [...prev, newText]);
            setSelectedAdvancedTextId(newText.id);
            setEditingAdvancedTextId(newText.id);
            setSelectedId(newText.id);
            setActiveTool('select');
        } else if (activeTool === 'sign') {
            if (!signatureData) {
                setShowSignaturePad(true);
            } else {
                saveToUndo();
                const newSig: ImageAnnotation = {
                    id: Math.random().toString(36).substr(2, 9),
                    type: 'image',
                    pageIndex,
                    x: x - 100, // Center it on click
                    y: y - 50,
                    width: 200,
                    height: 100,
                    dataUrl: signatureData
                };
                setAnnotations(prev => [...prev, newSig]);
                setActiveTool('select');
                setSelectedId(newSig.id);
            }
        } else if (activeTool === 'eraser' || activeTool === 'select') {
            const found = [...annotations].reverse().find(ann => {
                if (ann.pageIndex !== pageIndex) return false;

                // Hit detection for shapes, text, images
                if ('x' in ann && 'width' in ann) {
                    const xStart = Math.min(ann.x, ann.x + ann.width);
                    const xEnd = Math.max(ann.x, ann.x + ann.width);
                    const yStart = Math.min(ann.y, ann.y + ann.height);
                    const yEnd = Math.max(ann.y, ann.y + ann.height);
                    return x >= xStart && x <= xEnd && y >= yStart && y <= yEnd;
                }

                // Hit detection for pen/highlighter paths
                if ('points' in ann) {
                    // Check if click is near any point (with some padding for easier erasing)
                    const padding = 15;
                    return ann.points.some(p =>
                        Math.abs(p.x - x) < padding && Math.abs(p.y - y) < padding
                    );
                }
                return false;
            });

            if (found) {
                if (activeTool === 'eraser') {
                    removeAnnotation(found.id);
                } else {
                    if (e.ctrlKey) {
                        saveToUndo();
                        const newId = Math.random().toString(36).substr(2, 9);
                        const duplicate = { ...found, id: newId };
                        setAnnotations(prev => [...prev, duplicate]);
                        setSelectedId(newId);
                        setIsMoving(newId);
                    } else {
                        setSelectedId(found.id);
                        setIsMoving(found.id);
                    }
                    setDragStart({ x, y });
                }
            } else {
                setSelectedId(null);
            }
        }
    };

    const handleMouseMove = (e: React.MouseEvent) => {
        const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
        const x = (e.clientX - rect.left) / scale;
        const y = (e.clientY - rect.top) / scale;

        setMousePos({ x: e.clientX - rect.left, y: e.clientY - rect.top });

        if (activeTool === 'color-picker') {
            const canvas = (e.currentTarget as HTMLElement).querySelector('canvas');
            if (canvas) {
                const ctx = canvas.getContext('2d', { willReadFrequently: true });
                if (ctx) {
                    const sampleX = e.clientX - rect.left;
                    const sampleY = e.clientY - rect.top;
                    try {
                        const pixel = ctx.getImageData(sampleX, sampleY, 1, 1).data;
                        const hex = rgbToHex(pixel[0], pixel[1], pixel[2]);
                        setHoveredColor(hex);
                    } catch (err) {
                        console.warn("Failed to get pixel data", err);
                    }
                }
            }
        }

        if (isDrawing) {
            setCurrentPath(prev => [...prev, { x, y }]);
            return;
        }

        if (isMoving && dragStart) {
            setAnnotations(prev => prev.map(ann => {
                if (ann.id === isMoving) {
                    if ('x' in ann) {
                        // Get the page dimensions for boundary checking
                        const page = pages[ann.pageIndex];
                        if (page) {
                            const viewport = page.getViewport({ scale: 1.0 });
                            const pageWidth = viewport.width;
                            const pageHeight = viewport.height;

                            // Calculate new position
                            let newX = ann.x + (x - dragStart.x);
                            let newY = ann.y + (y - dragStart.y);

                            // Use the annotation's width and height if available
                            const annWidth = 'width' in ann ? ann.width : 0;
                            const annHeight = 'height' in ann ? ann.height : 0;

                            // Constrain to page boundaries
                            newX = Math.max(0, Math.min(pageWidth - Math.abs(annWidth), newX));
                            newY = Math.max(0, Math.min(pageHeight - Math.abs(annHeight), newY));

                            return {
                                ...ann,
                                x: newX,
                                y: newY
                            } as any;
                        }
                        // Fallback if page not found
                        return {
                            ...ann,
                            x: ann.x + (x - dragStart.x),
                            y: ann.y + (y - dragStart.y)
                        } as any;
                    } else if ('points' in ann) {
                        const deltaX = x - dragStart.x;
                        const deltaY = y - dragStart.y;
                        return {
                            ...ann,
                            points: (ann as PathAnnotation).points.map(p => ({
                                x: p.x + deltaX,
                                y: p.y + deltaY
                            }))
                        } as any;
                    }
                }
                return ann;
            }));
            setDragStart({ x, y });
            return;
        }

        if (isResizing && dragStart) {
            setAnnotations(prev => prev.map(ann => {
                if (ann.id === isResizing) {
                    // Check if this is a line-based shape
                    const isLineBased = ['arrow', 'double-arrow', 'line'].includes(ann.type);

                    if (ann.type === 'advanced-text') {
                        // Resizing advanced text changes font size
                        const newSize = Math.max(8, (x - ann.x) * 1.5);
                        const dims = getTextDimensions(ann.text, newSize, ann.fontFamily, false);
                        return { ...ann, fontSize: newSize, width: dims.width, height: dims.height };
                    }

                    if ('width' in ann && isLineBased && resizingHandle) {
                        // Handle line-based shapes with independent start/end point control
                        if (resizingHandle === 'start') {
                            // Dragging the start point: update x, y and adjust width/height
                            const deltaX = x - ann.x;
                            const deltaY = y - ann.y;
                            return {
                                ...ann,
                                x: x,
                                y: y,
                                width: ann.width - deltaX,
                                height: ann.height - deltaY
                            } as any;
                        } else {
                            // Dragging the end point: only adjust width/height
                            return {
                                ...ann,
                                width: x - ann.x,
                                height: y - ann.y
                            } as any;
                        }
                    }


                    if ('width' in ann && resizingHandle && !isLineBased) {
                        // Handle four corner resize for rectangles/circles
                        switch (resizingHandle) {
                            case 'top-left':
                                // Drag top-left: adjust x, y, width, height (opposite corner fixed)
                                const deltaXTL = x - ann.x;
                                const newWidthTL = Math.max(20, ann.width - deltaXTL);
                                const newHeightTL = ann.type === 'image' ? (newWidthTL * (ann.height / ann.width)) : Math.max(20, ann.height - (y - ann.y));
                                return {
                                    ...ann,
                                    x: ann.type === 'image' ? (ann.x + ann.width - newWidthTL) : x,
                                    y: ann.type === 'image' ? (ann.y + ann.height - newHeightTL) : y,
                                    width: newWidthTL,
                                    height: newHeightTL
                                } as any;

                            case 'top-right':
                                // Drag top-right: adjust y, width, height (bottom-left fixed)
                                const newWidthTR = Math.max(20, x - ann.x);
                                const newHeightTR = ann.type === 'image' ? (newWidthTR * (ann.height / ann.width)) : Math.max(20, ann.height - (y - ann.y));
                                return {
                                    ...ann,
                                    y: ann.type === 'image' ? (ann.y + ann.height - newHeightTR) : y,
                                    width: newWidthTR,
                                    height: newHeightTR
                                } as any;

                            case 'bottom-left':
                                // Drag bottom-left: adjust x, width, height (top-right fixed)
                                const deltaXBL = x - ann.x;
                                const newWidthBL = Math.max(20, ann.width - deltaXBL);
                                const newHeightBL = ann.type === 'image' ? (newWidthBL * (ann.height / ann.width)) : Math.max(20, y - ann.y);
                                return {
                                    ...ann,
                                    x: ann.type === 'image' ? (ann.x + ann.width - newWidthBL) : x,
                                    width: newWidthBL,
                                    height: newHeightBL
                                } as any;

                            case 'bottom-right':
                                // Drag bottom-right: only adjust width, height (top-left fixed)
                                const newWidthBR = Math.max(20, x - ann.x);
                                const newHeightBR = ann.type === 'image' ? (newWidthBR * (ann.height / ann.width)) : Math.max(20, y - ann.y);
                                return {
                                    ...ann,
                                    width: newWidthBR,
                                    height: newHeightBR
                                } as any;
                        }
                    }

                    if ('width' in ann) {
                        // Default resize for rectangles, circles, etc.
                        const newWidth = Math.max(20, x - ann.x);
                        const newHeight = ann.type === 'image' ? (newWidth * (ann.height / ann.width)) : Math.max(20, y - ann.y);
                        return {
                            ...ann,
                            width: newWidth,
                            height: newHeight
                        } as any;
                    }
                }
                return ann;
            }));
            setDragStart({ x, y });
            return;
        }

        if (dragStart && selectedId && activeTool !== 'select') {
            setAnnotations(prev => prev.map(ann => {
                if (ann.id === selectedId && 'width' in ann) {
                    return {
                        ...ann,
                        width: x - dragStart.x,
                        height: y - dragStart.y
                    } as ShapeAnnotation;
                }
                return ann;
            }));
        }
    };

    const handleMouseUp = (pageIndex: number) => {
        if (isDrawing) {
            const newPath: PathAnnotation = {
                id: Math.random().toString(36).substr(2, 9),
                type: activeTool === 'pen' ? 'pen' : 'highlighter',
                pageIndex,
                points: currentPath,
                color: currentColor,
                width: brushWidth,
                opacity: activeTool === 'highlighter' ? 0.3 : 1
            };
            setAnnotations(prev => [...prev, newPath]);
            setIsDrawing(false);
            setCurrentPath([]);
            // Deselect pen/highlighter tool after drawing for one-time use
            setActiveTool('select');
            setSelectedId(newPath.id);
        }

        // Deselect shape tools after drawing is complete (on mouse up)
        if (['rect', 'circle', 'arrow', 'double-arrow', 'line', 'rect-filled', 'circle-filled', 'blur'].includes(activeTool)) {
            setActiveTool('select');
        }

        setDragStart(null);
        setIsMoving(null);
        setIsResizing(null);
        setResizingHandle(null); // Reset handle tracking
    };

    const removeAnnotation = (id: string) => {
        saveToUndo();
        setAnnotations(prev => prev.filter(a => a.id !== id));
        setSelectedId(null);
    };

    const generateBurnedPdfBlob = async (): Promise<Blob | null> => {
        if (!file) return null;
        try {
            // 1. Get the bytes from the active viewer document
            let basePdfBuffer: Uint8Array;
            if (pdfDoc && typeof pdfDoc.saveDocument === 'function') {
                basePdfBuffer = await pdfDoc.saveDocument();
            } else {
                basePdfBuffer = new Uint8Array(await file.file.arrayBuffer());
            }

            // 2. Load into pdf-lib
            const pdfLibDoc = await PDFDocument.load(basePdfBuffer, { ignoreEncryption: true });

            // 2.1. Surgical Flattening for Privacy: If a page has a blur, we MUST remove the underlying text content
            // to prevent text extraction. We do this by rasterizing the ORIGINAL page and replacing the content.
            const blurPageIndices = Array.from(new Set(annotations.filter(a => a.type === 'blur').map(a => a.pageIndex))) as number[];

            for (const pageIdx of blurPageIndices) {
                const pdfJsPage = pages[pageIdx];
                if (!pdfJsPage) continue;

                // Create a high-res raster of the original page content
                const renderScale = 3.0; // ~216 DPI (High quality print grade)
                const canvas = document.createElement('canvas');
                const viewport = pdfJsPage.getViewport({ scale: renderScale });
                canvas.width = viewport.width;
                canvas.height = viewport.height;
                const ctx = canvas.getContext('2d');

                if (ctx) {
                    ctx.fillStyle = 'white';
                    ctx.fillRect(0, 0, canvas.width, canvas.height);
                    await pdfJsPage.render({ canvasContext: ctx, viewport }).promise;

                    const pageImgData = canvas.toDataURL('image/jpeg', 0.92);
                    const embeddedPageImg = await pdfLibDoc.embedJpg(pageImgData);

                    const originalPage = pdfLibDoc.getPage(pageIdx);
                    const { width, height } = originalPage.getSize();

                    // Replace the page with a clean one containing only the image
                    // This is the CRITICAL STEP: removing the vector text stream
                    pdfLibDoc.removePage(pageIdx);
                    const newPage = pdfLibDoc.insertPage(pageIdx, [width, height]);

                    newPage.drawImage(embeddedPageImg, {
                        x: 0, y: 0, width, height
                    });
                }
            }

            const pdfPages = pdfLibDoc.getPages();

            for (const ann of annotations) {
                const page = pdfPages[ann.pageIndex];
                if (!page) continue;
                const { height } = page.getSize();

                let r = 0, g = 0, b = 0;
                if ('color' in ann) {
                    r = parseInt((ann as any).color.slice(1, 3), 16) / 255;
                    g = parseInt((ann as any).color.slice(3, 5), 16) / 255;
                    b = parseInt((ann as any).color.slice(5, 7), 16) / 255;
                }

                if (ann.type === 'pen' || ann.type === 'highlighter') {
                    for (let i = 0; i < ann.points.length - 1; i++) {
                        page.drawLine({
                            start: { x: ann.points[i].x, y: height - ann.points[i].y },
                            end: { x: ann.points[i + 1].x, y: height - ann.points[i + 1].y },
                            thickness: ann.width,
                            color: rgb(r, g, b),
                            opacity: ann.opacity
                        });
                    }
                } else if (ann.type === 'rect' || ann.type === 'rect-filled') {
                    page.drawRectangle({
                        x: ann.x,
                        y: height - ann.y - ann.height,
                        width: ann.width,
                        height: ann.height,
                        borderColor: rgb(r, g, b),
                        borderWidth: ann.strokeWidth,
                        color: ann.type === 'rect-filled' ? rgb(r, g, b) : undefined,
                        opacity: ann.opacity
                    });
                } else if (ann.type === 'circle' || ann.type === 'circle-filled') {
                    page.drawEllipse({
                        x: ann.x + ann.width / 2,
                        y: height - (ann.y + ann.height / 2),
                        xScale: Math.abs(ann.width / 2),
                        yScale: Math.abs(ann.height / 2),
                        borderColor: rgb(r, g, b),
                        borderWidth: ann.strokeWidth,
                        color: ann.type === 'circle-filled' ? rgb(r, g, b) : undefined,
                        opacity: ann.opacity
                    });
                } else if (ann.type === 'advanced-text') {
                    const lines = ann.text.split('\n');
                    for (let index = 0; index < lines.length; index++) {
                        const line = lines[index];
                        const lh = (ann as any).lineHeight || 1.2;
                        // Match SVG preview: y + (fontSize * 0.1) for first line, then add lineHeight spacing
                        const baselineOffset = ann.fontSize * 0.8; // Standard baseline from top (matches SVG dy="0.8em")
                        const yPos = height - ann.y - (ann.fontSize * 0.1) - baselineOffset - (index * ann.fontSize * lh);

                        try {
                            const canvas = document.createElement('canvas');
                            const ctx = canvas.getContext('2d');
                            if (ctx) {
                                // Match ViewerTool font spec
                                const isItalic = (ann as any).italic;
                                const isBold = (ann as any).bold;
                                const fontSpec = `${isItalic ? 'italic ' : ''}${isBold ? 'bold ' : ''}${ann.fontSize * 4}px "${ann.fontFamily}"`;

                                await document.fonts.load(fontSpec);
                                ctx.font = fontSpec;
                                const metrics = ctx.measureText(line);

                                const hPadding = ann.fontSize * 2;
                                const letterSpacing = (ann as any).letterSpacing || 0;
                                canvas.width = (metrics.width + (letterSpacing * line.length * 4)) + (hPadding * 2);
                                canvas.height = ann.fontSize * 6;

                                ctx.font = fontSpec;
                                ctx.fillStyle = ann.color;
                                // ViewerTool uses 'alphabetic' baseline at 4*fontSize
                                ctx.textBaseline = 'alphabetic';

                                if (letterSpacing === 0) {
                                    ctx.fillText(line, hPadding, ann.fontSize * 4);
                                } else {
                                    let x = hPadding;
                                    for (const char of line) {
                                        ctx.fillText(char, x, ann.fontSize * 4);
                                        x += ctx.measureText(char).width + (letterSpacing * 4);
                                    }
                                }

                                const imgData = canvas.toDataURL('image/png');
                                const image = await pdfLibDoc.embedPng(imgData);
                                const imgWidth = canvas.width / 4;
                                const imgHeight = canvas.height / 4;

                                // Match SVG preview: x + (fontSize * 0.1) offset
                                page.drawImage(image, {
                                    x: ann.x + (ann.fontSize * 0.1) - (hPadding / 4),
                                    y: yPos - (ann.fontSize * 0.5),
                                    width: imgWidth,
                                    height: imgHeight,
                                    opacity: 1, // advanced-text usually doesn't have opacity prop in AnnotateTool?
                                });

                                if ((ann as any).underline) {
                                    const uOffset = -ann.fontSize * 0.1;
                                    const uThick = Math.max(1, ann.fontSize * 0.05);
                                    // We can just draw line relative to ann.x
                                    // ViewerTool: startX = lineStartX ... 
                                    // lineStartX is ann.x here
                                    const startX = ann.x;
                                    const endX = ann.x + imgWidth - (hPadding * 2 / 4); // simplistic, ViewerTool calculates strictly
                                    // Let's use ViewerTool underline logic if possible, or just standard drawLine
                                    // Re-calc text width for underline
                                    let lineWidth = imgWidth - (hPadding / 2); // approximate

                                    page.drawLine({
                                        start: { x: ann.x, y: yPos - 2 },
                                        end: { x: ann.x + lineWidth, y: yPos - 2 },
                                        thickness: 1,
                                        color: rgb(r, g, b)
                                    });
                                }
                            }
                        } catch (e) {
                            console.error("Rasterization failed", e);
                            // Fallback?
                        }
                    }
                } else if (ann.type === 'arrow' || ann.type === 'double-arrow' || ann.type === 'line') {
                    const angle = Math.atan2(ann.height, ann.width);
                    const headSize = (ann.strokeWidth || 2) * 4;
                    const x2 = ann.x + ann.width;
                    const y2 = ann.y + ann.height;
                    page.drawLine({ start: { x: ann.x, y: height - ann.y }, end: { x: x2, y: height - y2 }, thickness: ann.strokeWidth, color: rgb(r, g, b), opacity: ann.opacity });
                    if (ann.type === 'arrow' || ann.type === 'double-arrow') {
                        const xHead1 = x2 - headSize * Math.cos(angle - Math.PI / 6), yHead1 = y2 - headSize * Math.sin(angle - Math.PI / 6);
                        const xHead2 = x2 - headSize * Math.cos(angle + Math.PI / 6), yHead2 = y2 - headSize * Math.sin(angle + Math.PI / 6);
                        page.drawLine({ start: { x: x2, y: height - y2 }, end: { x: xHead1, y: height - yHead1 }, thickness: ann.strokeWidth, color: rgb(r, g, b), opacity: ann.opacity });
                        page.drawLine({ start: { x: x2, y: height - y2 }, end: { x: xHead2, y: height - yHead2 }, thickness: ann.strokeWidth, color: rgb(r, g, b), opacity: ann.opacity });
                    }
                    if (ann.type === 'double-arrow') {
                        const xHead1 = ann.x + headSize * Math.cos(angle - Math.PI / 6), yHead1 = ann.y + headSize * Math.sin(angle - Math.PI / 6);
                        const xHead2 = ann.x + headSize * Math.cos(angle + Math.PI / 6), yHead2 = ann.y + headSize * Math.sin(angle + Math.PI / 6);
                        page.drawLine({ start: { x: ann.x, y: height - ann.y }, end: { x: xHead1, y: height - yHead1 }, thickness: ann.strokeWidth, color: rgb(r, g, b), opacity: ann.opacity });
                        page.drawLine({ start: { x: ann.x, y: height - ann.y }, end: { x: xHead2, y: height - yHead2 }, thickness: ann.strokeWidth, color: rgb(r, g, b), opacity: ann.opacity });
                    }
                } else if (ann.type === 'checkmark') {
                    const s = ann.width;
                    page.drawLine({ start: { x: ann.x + s * 0.2, y: height - (ann.y + s * 0.5) }, end: { x: ann.x + s * 0.45, y: height - (ann.y + s * 0.8) }, thickness: ann.strokeWidth, color: rgb(r, g, b), opacity: ann.opacity });
                    page.drawLine({ start: { x: ann.x + s * 0.45, y: height - (ann.y + s * 0.8) }, end: { x: ann.x + s * 0.9, y: height - (ann.y + s * 0.2) }, thickness: ann.strokeWidth, color: rgb(r, g, b), opacity: ann.opacity });
                } else if (ann.type === 'cross') {
                    const s = ann.width;
                    page.drawLine({ start: { x: ann.x + s * 0.2, y: height - (ann.y + s * 0.2) }, end: { x: ann.x + s * 0.8, y: height - (ann.y + s * 0.8) }, thickness: ann.strokeWidth, color: rgb(r, g, b), opacity: ann.opacity });
                    page.drawLine({ start: { x: ann.x + s * 0.8, y: height - (ann.y + s * 0.2) }, end: { x: ann.x + s * 0.2, y: height - (ann.y + s * 0.8) }, thickness: ann.strokeWidth, color: rgb(r, g, b), opacity: ann.opacity });
                } else if (ann.type === 'numbering') {
                    const s = ann.width;
                    if (ann.shape === 'circle') page.drawEllipse({ x: ann.x + s / 2, y: height - (ann.y + s / 2), xScale: s / 2, yScale: s / 2, color: rgb(r, g, b), opacity: ann.opacity });
                    else page.drawRectangle({ x: ann.x, y: height - ann.y - s, width: s, height: s, color: rgb(r, g, b), opacity: ann.opacity });
                    page.drawText(ann.number.toString(), { x: ann.x + (ann.number > 9 ? s * 0.2 : s * 0.35), y: height - (ann.y + s * 0.65), size: s * 0.5, color: rgb(1, 1, 1), opacity: ann.opacity });
                } else if (ann.type === 'emoji') {
                    try {
                        const emojiCanvas = document.createElement('canvas');
                        const ctx = emojiCanvas.getContext('2d');
                        if (ctx) {
                            const size = 128; emojiCanvas.width = size; emojiCanvas.height = size;
                            ctx.font = `${size * 0.8}px serif`; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
                            ctx.fillText(ann.emoji, size / 2, size / 2);
                            const emojiImage = await pdfLibDoc.embedPng(emojiCanvas.toDataURL('image/png'));
                            page.drawImage(emojiImage, { x: ann.x, y: height - ann.y - ann.fontSize, width: ann.fontSize, height: ann.fontSize, opacity: ann.opacity });
                        }
                    } catch (e) { console.error('Failed to embed emoji:', e); }
                } else if (ann.type === 'text') {
                    if (!ann.text) continue;
                    if (!ann.text) continue;
                    const lines = ann.text.split('\n');
                    // Removed StandardFonts embedding since we use canvas rasterization

                    // Draw Background and Border
                    if (ann.backgroundColor !== 'transparent') {
                        const bgR = parseInt(ann.backgroundColor.slice(1, 3), 16) / 255;
                        const bgG = parseInt(ann.backgroundColor.slice(3, 5), 16) / 255;
                        const bgB = parseInt(ann.backgroundColor.slice(5, 7), 16) / 255;
                        page.drawRectangle({
                            x: ann.x,
                            y: height - ann.y - ann.height,
                            width: ann.width,
                            height: ann.height,
                            color: rgb(bgR, bgG, bgB),
                        });
                    }
                    if (ann.borderColor !== 'transparent' && ann.borderWidth > 0) {
                        const bR = parseInt(ann.borderColor.slice(1, 3), 16) / 255;
                        const bG = parseInt(ann.borderColor.slice(3, 5), 16) / 255;
                        const bB = parseInt(ann.borderColor.slice(5, 7), 16) / 255;
                        page.drawRectangle({
                            x: ann.x,
                            y: height - ann.y - ann.height,
                            width: ann.width,
                            height: ann.height,
                            borderColor: rgb(bR, bG, bB),
                            borderWidth: ann.borderWidth,
                        });
                    }

                    for (let i = 0; i < lines.length; i++) {
                        const line = lines[i];

                        // Calculate line position for standard fonts to get alignment
                        // We still need to estimate width for center/right alignment
                        // We can use canvas to measure for alignment too
                        const tempCanvas = document.createElement('canvas');
                        const tempCtx = tempCanvas.getContext('2d');
                        let lineWidth = 0;
                        if (tempCtx) {
                            const fontSpec = `${ann.bold ? 'bold ' : ''}${ann.italic ? 'italic ' : ''}${ann.fontSize}px "${ann.fontFamily}"`;
                            tempCtx.font = fontSpec;
                            lineWidth = tempCtx.measureText(line).width + (line.length > 0 ? (line.length - 1) * ann.letterSpacing : 0);
                        }

                        let lineX = ann.x;
                        if (ann.textAlign === 'center') lineX = ann.x + (ann.width - lineWidth) / 2;
                        else if (ann.textAlign === 'right') lineX = ann.x + (ann.width - lineWidth);

                        const lh = ann.lineHeight || 1.2;
                        // Match SVG preview: y + (fontSize * 0.1) for first line, then add lineHeight spacing
                        // In PDF coords (flipped): height - (ann.y + fontSize * 0.1) - baseline offset
                        const baselineOffset = ann.fontSize * 0.8; // Standard baseline from top (matches SVG dy="0.8em")
                        const yPos = height - ann.y - (ann.fontSize * 0.1) - baselineOffset - (i * ann.fontSize * lh);

                        // Rasterize
                        try {
                            const canvas = document.createElement('canvas');
                            const ctx = canvas.getContext('2d');
                            if (ctx) {
                                const fontSpec = `${ann.italic ? 'italic ' : ''}${ann.bold ? 'bold ' : ''}${ann.fontSize * 4}px "${ann.fontFamily}"`;
                                await document.fonts.load(fontSpec);
                                ctx.font = fontSpec;
                                const metrics = ctx.measureText(line);

                                const hPadding = ann.fontSize * 2;
                                canvas.width = (metrics.width + (ann.letterSpacing * line.length * 4)) + (hPadding * 2);
                                canvas.height = ann.fontSize * 6;

                                ctx.font = fontSpec;
                                ctx.fillStyle = ann.color; // text color, not bg color
                                ctx.textBaseline = 'alphabetic';

                                if (ann.letterSpacing === 0) {
                                    ctx.fillText(line, hPadding, ann.fontSize * 4);
                                } else {
                                    let x = hPadding;
                                    for (const char of line) {
                                        ctx.fillText(char, x, ann.fontSize * 4);
                                        x += ctx.measureText(char).width + (ann.letterSpacing * 4);
                                    }
                                }

                                const imgData = canvas.toDataURL('image/png');
                                const image = await pdfLibDoc.embedPng(imgData);
                                const imgWidth = canvas.width / 4;
                                const imgHeight = canvas.height / 4;

                                page.drawImage(image, {
                                    x: lineX + (ann.fontSize * 0.1) - (hPadding / 4),
                                    y: yPos - (ann.fontSize * 0.5),
                                    width: imgWidth,
                                    height: imgHeight,
                                });

                                if (ann.underline) {
                                    page.drawLine({ start: { x: lineX, y: yPos - 2 }, end: { x: lineX + lineWidth, y: yPos - 2 }, thickness: 1, color: rgb(r, g, b) });
                                }
                            }
                        } catch (e) {
                            console.error("Rasterization failed", e);
                        }
                    }
                } else if (ann.type === 'image') {
                    const img = await pdfLibDoc.embedPng(ann.dataUrl);
                    page.drawImage(img, { x: ann.x, y: height - ann.y - ann.height, width: ann.width, height: ann.height });
                } else if (ann.type === 'blur') {
                    const blurAnn = ann as BlurAnnotation;
                    const pdfJsPage = pages[ann.pageIndex];

                    if (pdfJsPage) {
                        try {
                            const renderScale = 2.0; // Resolution for blur source
                            const canvas = document.createElement('canvas');
                            canvas.width = Math.max(1, blurAnn.width * renderScale);
                            canvas.height = Math.max(1, blurAnn.height * renderScale);
                            const ctx = canvas.getContext('2d', { alpha: false });

                            if (ctx) {
                                const viewport = pdfJsPage.getViewport({ scale: renderScale });
                                // Shift the rendering so the target area is at (0,0) on our small canvas
                                ctx.setTransform(1, 0, 0, 1, -blurAnn.x * renderScale, -blurAnn.y * renderScale);

                                await pdfJsPage.render({
                                    canvasContext: ctx,
                                    viewport: viewport,
                                    background: 'white'
                                }).promise;

                                // Create output canvas for filtering
                                const outputCanvas = document.createElement('canvas');
                                outputCanvas.width = canvas.width;
                                outputCanvas.height = canvas.height;
                                const oCtx = outputCanvas.getContext('2d');

                                if (oCtx) {
                                    if (blurAnn.style === 'pixel') {
                                        const pixScale = 0.1;
                                        const pixCanvas = document.createElement('canvas');
                                        pixCanvas.width = Math.max(1, canvas.width * pixScale);
                                        pixCanvas.height = Math.max(1, canvas.height * pixScale);
                                        const pCtx = pixCanvas.getContext('2d');
                                        if (pCtx) {
                                            pCtx.imageSmoothingEnabled = false;
                                            pCtx.drawImage(canvas, 0, 0, pixCanvas.width, pixCanvas.height);
                                            oCtx.imageSmoothingEnabled = false;
                                            oCtx.drawImage(pixCanvas, 0, 0, outputCanvas.width, outputCanvas.height);
                                        }
                                    } else {
                                        // Standard or Frosted Blur
                                        oCtx.filter = `blur(${(blurAnn.blurAmount || 20) * (renderScale / 2)}px)`;
                                        oCtx.drawImage(canvas, 0, 0);

                                        if (blurAnn.style === 'frosted') {
                                            oCtx.fillStyle = 'rgba(255, 255, 255, 0.3)';
                                            oCtx.fillRect(0, 0, outputCanvas.width, outputCanvas.height);
                                        }
                                    }

                                    const imgData = outputCanvas.toDataURL('image/jpeg', 0.8);
                                    const embeddedImg = await pdfLibDoc.embedJpg(imgData);

                                    // 1. Draw solid background to block text selection/visibility completely
                                    page.drawRectangle({
                                        x: ann.x,
                                        y: height - ann.y - ann.height,
                                        width: ann.width,
                                        height: ann.height,
                                        color: blurAnn.style === 'pixel' ? rgb(0, 0, 0) : (blurAnn.style === 'frosted' ? rgb(1, 1, 1) : rgb(0.9, 0.92, 0.95)),
                                        opacity: 1.0
                                    });

                                    // 2. Draw the blurred image on top
                                    page.drawImage(embeddedImg, {
                                        x: ann.x,
                                        y: height - ann.y - ann.height,
                                        width: ann.width,
                                        height: ann.height,
                                        opacity: 1.0
                                    });
                                }
                            }
                        } catch (err) {
                            console.warn('High quality blur failed, falling back to basic box', err);
                            page.drawRectangle({
                                x: ann.x,
                                y: height - ann.y - ann.height,
                                width: ann.width,
                                height: ann.height,
                                color: blurAnn.style === 'pixel' ? rgb(0, 0, 0) : (blurAnn.style === 'frosted' ? rgb(1, 1, 1) : rgb(0.9, 0.92, 0.95)),
                                opacity: 1.0
                            });
                        }
                    }

                    if (blurAnn.label) {
                        try {
                            const font = await pdfLibDoc.embedFont(StandardFonts.HelveticaBold);
                            const textWidth = font.widthOfTextAtSize(blurAnn.label, 10);
                            const textHeight = 10;
                            page.drawText(blurAnn.label, {
                                x: ann.x + (ann.width - textWidth) / 2,
                                y: height - ann.y - (ann.height + textHeight) / 2,
                                size: 10,
                                font: font,
                                color: blurAnn.style === 'pixel' ? rgb(1, 1, 1) : rgb(0, 0, 0),
                                opacity: 0.8
                            });
                        } catch (e) { console.warn('Could not draw blur label', e); }
                    }
                }
            }

            const pdfBytes = await pdfLibDoc.save();
            return new Blob([pdfBytes as any], { type: 'application/pdf' });
        } catch (error) {
            console.error('Error generating burned PDF:', error);
            return null;
        }
    };

    const handleSaveDocument = async (isSaveAs: boolean) => {
        if (!file) return;
        setLoading(true);
        try {
            const blob = await generateBurnedPdfBlob();
            if (!blob) throw new Error('Failed to generate PDF');

            // Set producer metadata to PDFZaf - PDF Tools for saves from Annotate
            const tempFile = new File([blob], 'temp.pdf', { type: 'application/pdf' });
            const bytesWithProducer = await setPdfMetadata(tempFile, { producer: getDefaultPdfProducer(), creator: getDefaultPdfProducer() });
            const finalBlob = new Blob([bytesWithProducer], { type: 'application/pdf' });

            const url = URL.createObjectURL(finalBlob);
            const link = document.createElement('a');
            link.href = url;
            link.download = isSaveAs ? `edited_${file.name}` : file.name;
            link.click();
            URL.revokeObjectURL(url);

            if (!isSaveAs) {
                // Reload the file with burned-in annotations
                const newFile = new File([finalBlob], file.name, { type: 'application/pdf' });
                await loadFile({ ...file, file: newFile });
                setAnnotations([]);
                setUndoStack([]);
                setRedoStack([]);
            }

        } catch (err) {
            console.error(err);
            alert('Error saving PDF');
        } finally {
            setLoading(false);
        }
    };

    const handlePrint = async () => {
        if (!file) return;
        setLoading(true);
        try {
            const blob = await generateBurnedPdfBlob();
            if (!blob) throw new Error('Failed to generate PDF');
            const url = URL.createObjectURL(blob);

            // Create hidden iframe for printing
            const iframe = document.createElement('iframe');
            iframe.style.display = 'none';
            iframe.src = url;
            document.body.appendChild(iframe);

            iframe.onload = () => {
                const contentWindow = iframe.contentWindow;
                if (!contentWindow) return;
                const cleanup = () => {
                    try {
                        if (document.body.contains(iframe)) document.body.removeChild(iframe);
                        URL.revokeObjectURL(url);
                    } catch (e) {
                        console.warn("Print cleanup error:", e);
                    }
                };
                contentWindow.onafterprint = cleanup;
                try {
                    contentWindow.focus();
                    contentWindow.print();
                } catch (e) {
                    console.error("Print error:", e);
                }
                setTimeout(cleanup, 300000);
            };

        } catch (err) {
            console.error(err);
            alert(t('Failed to print document.'));
        } finally {
            setLoading(false);
        }
    };

    const handlePreview = async () => {
        if (!file) return;
        setLoading(true);
        try {
            const blob = await generateBurnedPdfBlob();
            if (!blob) throw new Error('Failed to generate PDF');
            const url = URL.createObjectURL(blob);
            window.open(url, '_blank');
            // Revoke after a delay to allow the new tab to load
            setTimeout(() => URL.revokeObjectURL(url), 60000);
        } catch (err) {
            console.error(err);
            alert(t('Failed to generate preview.'));
        } finally {
            setLoading(false);
        }
    };

    if (!file) {
        return (
            <div className="flex-1 flex flex-col items-center justify-start p-6 sm:p-12 pt-20 overflow-y-auto bg-slate-50/30 dark:bg-transparent transition-colors font-sans">
                <div className="w-full max-w-4xl space-y-12">
                    <ToolInitialHeader
                        title={t('Annotate & Edit PDF Title')}
                        subtitle={t('annotate_tool.subtitle')}
                        icon={PenTool}
                        shareTitle={`${t("Annotate & Edit PDF Title")} | PDFZaf - PDF Tools`}
                    />

                    <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] shadow-2xl shadow-indigo-100 dark:shadow-none border border-slate-100 dark:border-slate-700 p-8 sm:p-12 transition-all">
                        <FileUploader
                            onFilesSelected={handleFileSelected}
                            title={t('annotate_tool.upload_title')}
                            subtitle={t('annotate_tool.upload_subtitle')}
                            allowMultiple={false}
                        />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                        {[
                            { icon: Highlighter, title: t('annotate_tool.smart_highlighting'), desc: t('annotate_tool.smart_highlighting_desc') },
                            { icon: CheckCircle2, title: t('annotate_tool.legal_grade'), desc: t('annotate_tool.legal_grade_desc') },
                            { icon: Palette, title: t('annotate_tool.creative_freedom'), desc: t('annotate_tool.creative_freedom_desc') }
                        ].map((feature, i) => (
                            <div key={i} className="flex flex-col items-center text-center p-4">
                                <div className="w-12 h-12 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 rounded-2xl flex items-center justify-center mb-4 transition-transform hover:scale-110">
                                    <feature.icon size={24} />
                                </div>
                                <h4 className="font-bold text-slate-700 dark:text-slate-200 mb-1">{feature.title}</h4>
                                <p className="text-xs text-slate-400">{feature.desc}</p>
                            </div>
                        ))}
                    </div>

                    {/* New Informational Verbiage Section */}
                    <div className="mt-12 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
                        <div className="relative p-8 rounded-[2.5rem] bg-gradient-to-br from-indigo-50/50 to-sky-50/50 dark:from-indigo-900/10 dark:to-sky-900/10 border border-indigo-100 dark:border-indigo-800 overflow-hidden shadow-sm">
                            <div className="absolute -right-8 -bottom-8 opacity-[0.03] dark:opacity-[0.05] pointer-events-none">
                                <PenTool size={200} />
                            </div>

                            <div className="relative z-10 space-y-8">
                                <div className="flex items-center gap-4">
                                    <div className="w-14 h-14 bg-white dark:bg-slate-800 rounded-2xl flex items-center justify-center shadow-sm border border-slate-100 dark:border-slate-800">
                                        <PenTool size={28} className="text-indigo-600 dark:text-indigo-400" />
                                    </div>
                                    <div>
                                        <h2 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">{t('annotate_info.title')}</h2>
                                        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest leading-none mt-1">{t('annotate_info.subtitle')}</p>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                                    <div className="space-y-5">
                                        <div className="flex items-center gap-2">
                                            <div className="w-10 h-10 bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 rounded-xl flex items-center justify-center shrink-0 shadow-sm">
                                                <RefreshCw size={20} />
                                            </div>
                                            <h3 className="font-black text-xl text-slate-800 dark:text-white">{t('annotate_info.what_title')}</h3>
                                        </div>
                                        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed font-bold">
                                            {t('annotate_info.what_desc')}
                                        </p>
                                        <ul className="space-y-3">
                                            {[1, 2, 3, 4].map((i) => (
                                                <li key={i} className="flex items-start gap-3 group">
                                                    <div className="mt-1.5 w-2 h-2 rounded-full bg-indigo-500 group-hover:scale-125 transition-transform shrink-0 shadow-sm shadow-indigo-500/20" />
                                                    <span className="text-sm text-slate-600 dark:text-slate-400 font-bold group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                                                        {t(`annotate_info.what_item${i}`)}
                                                    </span>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>

                                    <div className="space-y-5">
                                        <div className="flex items-center gap-2">
                                            <div className="w-10 h-10 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-xl flex items-center justify-center shrink-0 shadow-sm">
                                                <CheckCircle2 size={20} />
                                            </div>
                                            <h3 className="font-black text-xl text-slate-800 dark:text-white">{t('annotate_info.why_title')}</h3>
                                        </div>
                                        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed font-bold">
                                            {t('annotate_info.why_desc')}
                                        </p>
                                        <ul className="space-y-3">
                                            {[1, 2, 3, 4].map((i) => (
                                                <li key={i} className="flex items-start gap-3 group">
                                                    <div className="mt-1.5 w-2 h-2 rounded-full bg-emerald-500 group-hover:scale-125 transition-transform shrink-0 shadow-sm shadow-emerald-500/20" />
                                                    <span className="text-sm text-slate-600 dark:text-slate-400 font-bold group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                                                        {t(`annotate_info.why_item${i}`)}
                                                    </span>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                </div>

                                {/* Tech Deep Dive Section */}
                                <div className="pt-8 border-t border-slate-100 dark:border-slate-800">
                                    <div className="flex items-center gap-3 mb-6">
                                        <div className="w-10 h-10 bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 rounded-xl flex items-center justify-center shrink-0 shadow-sm">
                                            <Sparkles size={20} />
                                        </div>
                                        <div>
                                            <h3 className="font-black text-xl text-slate-800 dark:text-white">{t('annotate_info.tech_title')}</h3>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">{t('annotate_info.tech_subtitle')}</p>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        {[1, 2, 3, 4].map((i) => (
                                            <div key={i} className="p-4 rounded-2xl bg-white/50 dark:bg-slate-800/50 border border-indigo-50 dark:border-indigo-900/20 hover:border-indigo-200 transition-colors">
                                                <h4 className="font-black text-sm text-indigo-600 dark:text-indigo-400 mb-1">{t(`annotate_info.tech_item${i}`)}</h4>
                                                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{t(`annotate_info.tech_item${i}_desc`)}</p>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {import.meta.env.VITE_GOOGLE_ADSENSE_SLOT_FOOTER && (
                        <div className="pt-8 border-t border-slate-100 dark:border-slate-800">
                            <GoogleAd slot={import.meta.env.VITE_GOOGLE_ADSENSE_SLOT_FOOTER} format="horizontal" />
                        </div>
                    )}
                </div>
                {showProtectedModal && <ProtectedDocumentModal onClose={() => setShowProtectedModal(false)} />}
                <EncryptionWarningModal
                    isOpen={showEncryptedModal}
                    onClose={() => setShowEncryptedModal(false)}
                    fileName={encryptedFileName}
                    encryptionType={encryptedFileType}
                    onUnlockClick={() => {
                        setShowEncryptedModal(false);
                        setFile(null); // Reset content
                    }}
                />
            </div>
        );
    }

    const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            const dataUrl = event.target?.result as string;
            const img = new Image();
            img.onload = () => {
                saveToUndo();
                // Reasonable initial size: max 200px width/height
                let w = img.width;
                let h = img.height;
                const maxDim = 200;
                if (w > maxDim || h > maxDim) {
                    const ratio = Math.min(maxDim / w, maxDim / h);
                    w *= ratio;
                    h *= ratio;
                }

                const newImg: ImageAnnotation = {
                    id: Math.random().toString(36).substr(2, 9),
                    type: 'image',
                    pageIndex: currentPage,
                    x: 50, // Initial position
                    y: 50,
                    width: w,
                    height: h,
                    dataUrl
                };
                setAnnotations(prev => [...prev, newImg]);
                setSelectedId(newImg.id);
                setActiveTool('select');
            };
            img.src = dataUrl;
        };
        reader.readAsDataURL(file);
        // Reset input so the same file can be picked again
        e.target.value = '';
    };

    return (
        <>
            <style>{`
                @keyframes shimmer {
                    0% { background-position: -200% 0; }
                    100% { background-position: 200% 0; }
                }
            `}</style>
            <FontLoader />
            <div ref={containerRef} className="flex flex-col h-full min-h-0 bg-slate-100 dark:bg-slate-950 overflow-hidden text-slate-900 dark:text-slate-100">
                <input
                    type="file"
                    ref={imageInputRef}
                    className="hidden"
                    accept="image/*"
                    onChange={handleImageUpload}
                />
                {/* Top Header */}
                <div className="sticky top-0 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-3 sm:px-6 py-3 sm:py-4 flex flex-wrap items-center justify-between shadow-sm z-30 transition-colors shrink-0 gap-2 sm:gap-4 min-h-[3.5rem]">
                    <div className="flex items-center gap-2 sm:gap-4 flex-wrap min-w-0">
                        <button
                            onClick={() => setFile(null)}
                            className="p-1.5 sm:p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl text-slate-500 group transition-all"
                            title={t('Switch / Close File')}
                        >
                            <XCircle size={20} className="group-hover:text-rose-500" />
                        </button>
                        <div className="h-6 sm:h-8 w-[1px] bg-slate-200 dark:bg-slate-800 hidden sm:block" />
                        <button
                            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                            className={`p-1.5 sm:p-2 rounded-xl transition-all ${isSidebarOpen ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-900/30' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
                            title={t('Toggle Thumbnails')}
                        >
                            <Columns size={20} />
                        </button>
                        <div className="h-6 sm:h-8 w-[1px] bg-slate-200 dark:bg-slate-800 hidden md:block" />
                        <div className="min-w-0">
                            <h2 className="text-base sm:text-lg font-black leading-tight truncate max-w-[100px] sm:max-w-[150px] md:max-w-[200px]">{file.name}</h2>
                            <p className="text-[10px] uppercase font-bold text-slate-400 tracking-widest hidden sm:block">{pages.length} Pages • {file.size}</p>
                        </div>

                        {/* Page Navigation Controls */}
                        <div className="h-6 sm:h-8 w-[1px] bg-slate-200 dark:bg-slate-800 hidden lg:block" />
                        <div className="hidden lg:flex items-center gap-2 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
                            <button
                                onClick={() => {
                                    const newPage = Math.max(0, currentPage - 1);
                                    setCurrentPage(newPage);
                                    document.getElementById(`ann-page-${newPage}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                                }}
                                disabled={currentPage === 0}
                                className="p-1.5 hover:bg-white dark:hover:bg-slate-700 rounded-lg text-slate-500 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                                title="Previous Page"
                            >
                                <ChevronLeft size={16} />
                            </button>
                            <div className="flex items-center gap-1 px-2">
                                <input
                                    type="number"
                                    min="1"
                                    max={pages.length}
                                    value={currentPage + 1}
                                    onChange={(e) => {
                                        const page = parseInt(e.target.value) - 1;
                                        if (page >= 0 && page < pages.length) {
                                            setCurrentPage(page);
                                            document.getElementById(`ann-page-${page}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                                        }
                                    }}
                                    className="w-12 text-center text-xs font-black bg-transparent border-none outline-none text-indigo-600 dark:text-indigo-400"
                                />
                                <span className="text-[10px] font-bold text-slate-400">/ {pages.length}</span>
                            </div>
                            <button
                                onClick={() => {
                                    const newPage = Math.min(pages.length - 1, currentPage + 1);
                                    setCurrentPage(newPage);
                                    document.getElementById(`ann-page-${newPage}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                                }}
                                disabled={currentPage === pages.length - 1}
                                className="p-1.5 hover:bg-white dark:hover:bg-slate-700 rounded-lg text-slate-500 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                                title="Next Page"
                            >
                                <ChevronRight size={16} />
                            </button>
                        </div>
                    </div>

                    <div className="flex-1 max-w-xs mx-2 sm:mx-4 hidden xl:flex items-center gap-2 group">
                        <div className="relative flex-1">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-indigo-500 transition-colors" size={14} />
                            <input
                                type="text"
                                placeholder="Search PDF..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                                className="w-full pl-9 pr-8 py-2 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                            />
                            {searchQuery && (
                                <button
                                    onClick={clearSearch}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-rose-500 transition-colors">
                                    <X size={12} />
                                </button>
                            )}
                        </div>
                        {searchResults.length > 0 && (
                            <div className="flex items-center gap-1">
                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-tighter w-8 text-center">
                                    {currentSearchIndex + 1}/{searchResults.length}
                                </span>
                                <button onClick={prevSearchResult} className="p-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg text-slate-500">
                                    <ChevronLeft size={14} />
                                </button>
                                <button onClick={nextSearchResult} className="p-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg text-slate-500">
                                    <ChevronRight size={14} />
                                </button>
                            </div>
                        )}
                        <button
                            onClick={handleSearch}
                            disabled={isSearching || !searchQuery}
                            className="px-3 py-2 bg-indigo-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-500/20 disabled:opacity-50"
                        >
                            {isSearching ? <Loader2 size={14} className="animate-spin" /> : 'Find'}
                        </button>
                    </div>

                    <div className="flex items-center gap-2 sm:gap-6 flex-wrap">
                        {/* Zoom Control */}
                        <div className="hidden lg:flex items-center gap-3 bg-slate-100 dark:bg-slate-800 p-1.5 rounded-xl border border-slate-200 dark:border-slate-700">
                            <button
                                onClick={() => setScale(Math.max(0.2, scale - 0.1))}
                                className="p-1.5 hover:bg-white dark:hover:bg-slate-700 rounded-lg text-slate-500 transition-all"
                                title="Zoom Out"
                            >
                                <ZoomOut size={14} />
                            </button>
                            <div className="flex items-center gap-2 min-w-[100px]">
                                <input
                                    type="range" min="0.2" max="3" step="0.1" value={scale}
                                    onChange={(e) => setScale(parseFloat(e.target.value))}
                                    className="w-full accent-indigo-600 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer"
                                />
                            </div>
                            <button
                                onClick={() => setScale(Math.min(3, scale + 0.1))}
                                className="p-1.5 hover:bg-white dark:hover:bg-slate-700 rounded-lg text-slate-500 transition-all"
                                title="Zoom In"
                            >
                                <ZoomIn size={14} />
                            </button>
                            <div className="flex items-center px-1 min-w-[3rem] justify-center">
                                <span className="text-[10px] font-black text-indigo-600 dark:text-indigo-400 tabular-nums uppercase tracking-tighter">
                                    {Math.round(scale * 100)}%
                                </span>
                            </div>
                            <div className="h-4 w-[1px] bg-slate-100 dark:bg-slate-700 mx-1" />
                            <div className="flex items-center gap-1">
                                <button
                                    onClick={() => setScale(1.0)}
                                    className="p-1.5 hover:bg-white dark:hover:bg-slate-700 rounded-lg text-slate-500 transition-all"
                                    title={t('Reset Zoom')}
                                >
                                    <RefreshCcw size={16} />
                                </button>
                                <div className="h-4 w-[1px] bg-slate-100 dark:bg-slate-700 mx-1" />
                                <button
                                    onClick={fitToWidth}
                                    className="p-1.5 hover:bg-white dark:hover:bg-slate-700 rounded-lg text-slate-500 transition-all flex items-center gap-1"
                                    title={t('Fit to Width')}
                                >
                                    <StretchHorizontal size={16} />
                                    <span className="text-[10px] font-black uppercase tracking-tighter hidden xl:inline">{t('Width')}</span>
                                </button>
                                <button
                                    onClick={fitToPage}
                                    className="p-1.5 hover:bg-white dark:hover:bg-slate-700 rounded-lg text-slate-500 transition-all flex items-center gap-1"
                                    title={t('Fit to Page')}
                                >
                                    <Scan size={16} />
                                    <span className="text-[10px] font-black uppercase tracking-tighter hidden xl:inline">{t('Page')}</span>
                                </button>
                                <button
                                    onClick={() => setIsRightSidebarOpen(!isRightSidebarOpen)}
                                    className={`p-1.5 rounded-lg transition-all flex items-center gap-1 ${isRightSidebarOpen ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-900/30' : 'text-slate-500 hover:bg-white dark:hover:bg-slate-700'}`}
                                    title={t('Toggle Properties')}
                                >
                                    <PanelRight size={14} />
                                    <span className="text-[10px] font-black uppercase tracking-tighter hidden xl:inline">Props</span>
                                </button>
                            </div>
                        </div>

                        <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                            <button onClick={undo} disabled={undoStack.length === 0} className="p-1.5 sm:p-2 text-slate-500 hover:text-indigo-600 disabled:opacity-30" title={t('Undo')}>
                                <Undo2 size={18} />
                            </button>
                            <button onClick={redo} disabled={redoStack.length === 0} className="p-1.5 sm:p-2 text-slate-500 hover:text-indigo-600 disabled:opacity-30" title={t('Redo')}>
                                <Redo2 size={18} />
                            </button>
                        </div>

                        <div className="flex items-center gap-1 sm:gap-2">
                            <button
                                onClick={handlePreview}
                                className="flex items-center gap-1 sm:gap-2 px-2 sm:px-3 py-2 rounded-xl text-xs font-black uppercase tracking-widest bg-emerald-600 text-white shadow-lg shadow-emerald-500/20 hover:bg-emerald-700 hover:-translate-y-0.5 transition-all"
                                title={t('Preview Annotated PDF')}
                                disabled={loading}>
                                <Eye size={18} />
                                <span className="hidden sm:inline">Preview</span>
                            </button>

                            <button
                                onClick={() => handleSaveDocument(false)}
                                disabled={loading || metadata?.permissions?.modifying === false || isDocumentProtected}
                                className={`flex items-center gap-1 sm:gap-2 px-2 sm:px-4 py-2 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${metadata?.permissions?.modifying === false || isDocumentProtected ? 'bg-slate-300 text-slate-500 cursor-not-allowed' : 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20 hover:bg-indigo-700 hover:-translate-y-0.5'}`}
                                title={metadata?.permissions?.modifying === false || isDocumentProtected ? t('Saving is restricted by document permissions') : t('Save and View')}>
                                <Save size={18} />
                                <span className="hidden sm:inline">{t('Save and View')}</span>
                            </button>
                            <button
                                onClick={() => handleSaveDocument(true)}
                                className="flex items-center gap-1 sm:gap-2 px-2 sm:px-3 py-2 rounded-xl text-xs font-black uppercase tracking-widest bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 hover:-translate-y-0.5 transition-all"
                                title={t('Save As New File')}>
                                <Download size={18} />
                            </button>

                            <div className="h-4 sm:h-6 w-[1px] bg-slate-200 dark:bg-slate-800 mx-1 hidden sm:block" />

                            <button
                                onClick={handlePrint}
                                className="p-1.5 sm:p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-all"
                                title={t('Print Document')}
                                disabled={loading}>
                                <Printer size={20} />
                            </button>

                            <button
                                onClick={() => {
                                    if (file) {
                                        const url = URL.createObjectURL(file.file);
                                        window.open(url, '_blank');
                                        setTimeout(() => URL.revokeObjectURL(url), 60000);
                                    }
                                }}
                                className="p-1.5 sm:p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-all"
                                title={t('Open in Browser PDF Viewer')}>
                                <ExternalLink size={20} />
                            </button>

                            <button
                                onClick={toggleFullScreen}
                                className="p-1.5 sm:p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-all"
                                title={isFullScreen ? t('Exit Full Screen') : t('Full Screen')}>
                                {isFullScreen ? <Minimize2 size={20} /> : <Maximize2 size={20} />}
                            </button>
                        </div>
                    </div>
                </div>

                <div className="flex-1 flex min-h-0 h-0 overflow-hidden relative">
                    {/* Left Sidebar - Thumbnails */}
                    {isSidebarOpen && (
                        <div className="w-64 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col z-20 transition-all duration-300">
                            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/20">
                                <span className="text-[10px] font-black uppercase text-slate-400 tracking-widest">{t('annotate_tool.document_pages')}</span>
                                <BookOpen size={14} className="text-slate-400" />
                            </div>
                            <div className="flex-1 overflow-y-auto p-4 space-y-6">
                                {pages.map((page, idx) => (
                                    <div
                                        key={idx}
                                        onClick={() => {
                                            setCurrentPage(idx);
                                            const el = document.getElementById(`ann-page-${idx}`);
                                            el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                                        }}
                                        className={`group cursor-pointer rounded-2xl border-2 transition-all duration-300 overflow-hidden ${currentPage === idx ? 'border-indigo-500 shadow-xl scale-[1.02]' : 'border-transparent hover:border-slate-200 dark:hover:border-slate-700'}`}
                                    >
                                        <div className="relative">
                                            <ThumbnailCanvas page={page} />
                                            <div className={`absolute inset-0 bg-indigo-600/10 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center ${currentPage === idx ? 'opacity-100' : ''}`}>
                                                <div className="bg-white dark:bg-slate-800 p-1.5 rounded-lg shadow-lg">
                                                    <Layout size={14} className="text-indigo-600" />
                                                </div>
                                            </div>
                                        </div>
                                        <div className="bg-slate-50 dark:bg-slate-800/50 py-2 text-center text-[10px] font-black text-slate-500 uppercase tracking-tighter">Page {idx + 1}</div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Floating Sidebar Toolbar */}
                    <div className="p-4 flex flex-col items-center gap-3 z-20 h-full overflow-y-auto custom-scrollbar scrollbar-indigo">
                        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl p-2 rounded-2xl shadow-2xl border border-white/20 dark:border-slate-800 grid grid-cols-2 gap-2">
                            {[
                                { id: 'select', icon: Move, label: 'Select' },
                                { id: 'pen', icon: PenTool, label: 'Pen' },
                                { id: 'highlighter', icon: Highlighter, label: 'Highlighter' },
                                { id: 'text', icon: Type, label: 'Basic Text' },
                                { id: 'rect', icon: Square, label: 'Rectangle' },
                                { id: 'rect-filled', icon: Square, label: 'Filled Rectangle', fill: true },
                                { id: 'circle', icon: Circle, label: 'Circle' },
                                { id: 'circle-filled', icon: Circle, label: 'Filled Circle', fill: true },
                                { id: 'line', icon: Minus, label: 'Solid Line' },
                                { id: 'arrow', icon: ArrowUpRight, label: 'Arrow' },
                                { id: 'double-arrow', icon: ArrowLeftRight, label: 'Double Arrow' },
                                { id: 'checkmark', icon: CheckCircle2, label: 'Checkmark' },
                                { id: 'cross', icon: X, label: 'X-Mark' },
                                { id: 'numbering', icon: Hash, label: 'Numbering' },
                                { id: 'emoji', icon: Smile, label: 'Emoji' },
                                { id: 'sign', icon: Stamp, label: 'Sign' },
                                { id: 'color-picker', icon: Pipette, label: 'Color Picker' },
                                { id: 'image', icon: ImageIcon, label: 'Add Image' },
                                { id: 'blur', icon: EyeOff, label: 'Blur Tool' },
                                { id: 'eraser', icon: Eraser, label: 'Eraser' }
                            ].map(tool => (
                                <button
                                    key={tool.id}
                                    onClick={() => {
                                        if (tool.id === 'image') {
                                            imageInputRef.current?.click();
                                        } else {
                                            setActiveTool(tool.id as AnnotationType);
                                        }
                                    }}
                                    className={`w-10 h-10 flex items-center justify-center rounded-xl transition-all ${activeTool === tool.id ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-indigo-600'}`}
                                    title={tool.label}
                                >
                                    <tool.icon size={20} fill={(tool as any).fill ? 'currentColor' : 'none'} />
                                </button>
                            ))}
                        </div>

                        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl p-2 rounded-2xl shadow-2xl border border-white/20 dark:border-slate-800 flex flex-col gap-2">
                            <div className="p-2 grid grid-cols-2 gap-2">
                                {COLORS.map(c => (
                                    <button
                                        key={c.hex}
                                        onClick={() => {
                                            setCurrentColor(c.hex);
                                            if (selectedId) {
                                                setAnnotations(prev => prev.map(ann =>
                                                    ann.id === selectedId && ('color' in ann) ? { ...ann, color: c.hex } : ann
                                                ));
                                            }
                                        }}
                                        title={c.name}
                                        className={`w-6 h-6 rounded-full border-2 transition-all ${currentColor === c.hex ? 'border-indigo-600 scale-125 shadow-md flex items-center justify-center' : 'border-white/50 dark:border-slate-800 opacity-60'}`}
                                        style={{ backgroundColor: c.hex }}
                                    />
                                ))}
                            </div>
                            <div className="h-[1px] bg-slate-200 dark:bg-slate-800 mx-2" />
                            <button className="p-2 text-slate-400 hover:text-indigo-500"><Settings2 size={16} /></button>
                        </div>
                    </div>

                    {/* PDF Viewport */}
                    <div
                        className="flex-1 overflow-auto p-6 scroll-smooth"
                        ref={containerRef}
                        style={{ cursor: isPanning ? 'grabbing' : (isCtrlPressed && activeTool === 'select' ? 'grab' : undefined) }}
                    >
                        <div className="flex flex-col items-center gap-8">
                            {pages.map((page, idx) => (
                                <div
                                    key={idx}
                                    id={`ann-page-${idx}`}
                                    className={`relative shadow-2xl bg-white mb-6 rounded-sm transition-all duration-500 scale-in select-none ${currentPage === idx ? 'ring-4 ring-indigo-500 ring-offset-8 dark:ring-offset-slate-950 shadow-indigo-500/10' : ''}`}
                                    style={{ cursor: getCursorStyle() }}
                                    onMouseDown={(e) => { setCurrentPage(idx); handleMouseDown(e, idx); }}
                                    onMouseMove={handleMouseMove}
                                    onMouseUp={() => handleMouseUp(idx)}
                                >
                                    <PageCanvas
                                        page={page}
                                        scale={scale}
                                        pdfDoc={pdfDoc}
                                        activeTool={activeTool}
                                    />

                                    {/* Annotation SVG Overlay */}
                                    <svg
                                        className="absolute inset-0 w-full h-full pointer-events-none"
                                        viewBox={`0 0 ${(page.view[2] - page.view[0])} ${(page.view[3] - page.view[1])}`}
                                    >
                                        <defs>
                                            <filter id="ann-blur-filter">
                                                <feGaussianBlur in="SourceGraphic" stdDeviation="5" />
                                            </filter>
                                            <linearGradient id="glass-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                                                <stop offset="0%" style={{ stopColor: '#ffffff', stopOpacity: 0.5 }} />
                                                <stop offset="50%" style={{ stopColor: '#ffffff', stopOpacity: 0.2 }} />
                                                <stop offset="100%" style={{ stopColor: '#ffffff', stopOpacity: 0.5 }} />
                                            </linearGradient>
                                        </defs>
                                        {/* Search Highlights */}
                                        {searchHighlights.filter(h => h.pageIndex === idx).map((h, i) => (
                                            <rect
                                                key={`highlight-${i}`}
                                                x={h.x}
                                                y={h.y}
                                                width={h.width}
                                                height={h.height}
                                                fill="#FFD700"
                                                opacity={0.4}
                                                className="search-highlight"
                                            />
                                        ))}

                                        {annotations.filter(a => a.pageIndex === idx && !(a.type === 'advanced-text' && editingAdvancedTextId === a.id)).map(ann => (
                                            <g key={ann.id} className={(activeTool === 'select' || activeTool === 'eraser') ? 'pointer-events-auto cursor-pointer group' : ''} onClick={() => setSelectedId(ann.id)}>
                                                {ann.type === 'pen' || ann.type === 'highlighter' ? (
                                                    <polyline
                                                        points={ann.points.map(p => `${p.x},${p.y}`).join(' ')}
                                                        fill="none"
                                                        stroke={ann.color}
                                                        strokeWidth={ann.width}
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                        opacity={ann.opacity}
                                                    />
                                                ) : (ann.type === 'rect' || ann.type === 'rect-filled') ? (
                                                    <rect
                                                        x={ann.x} y={ann.y} width={ann.width} height={ann.height}
                                                        fill={ann.type === 'rect-filled' ? ann.color : "none"}
                                                        stroke={ann.color} strokeWidth={ann.strokeWidth || 2}
                                                        opacity={ann.opacity}
                                                    />
                                                ) : (ann.type === 'circle' || ann.type === 'circle-filled') ? (
                                                    <ellipse
                                                        cx={ann.x + ann.width / 2} cy={ann.y + ann.height / 2}
                                                        rx={Math.abs(ann.width / 2)} ry={Math.abs(ann.height / 2)}
                                                        fill={ann.type === 'circle-filled' ? ann.color : "none"}
                                                        stroke={ann.color} strokeWidth={ann.strokeWidth || 2}
                                                        opacity={ann.opacity}
                                                    />
                                                ) : (ann.type === 'arrow' || ann.type === 'double-arrow' || ann.type === 'line') ? (
                                                    <g opacity={ann.opacity}>
                                                        <line
                                                            x1={ann.x} y1={ann.y}
                                                            x2={ann.x + ann.width} y2={ann.y + ann.height}
                                                            stroke={ann.color} strokeWidth={ann.strokeWidth || 2}
                                                            strokeLinecap="round"
                                                        />
                                                        {(ann.type === 'arrow' || ann.type === 'double-arrow') && (() => {
                                                            const angle = Math.atan2(ann.height, ann.width);
                                                            const headSize = (ann.strokeWidth || 2) * 4;
                                                            const x2 = ann.x + ann.width;
                                                            const y2 = ann.y + ann.height;
                                                            const xHead1 = x2 - headSize * Math.cos(angle - Math.PI / 6);
                                                            const yHead1 = y2 - headSize * Math.sin(angle - Math.PI / 6);
                                                            const xHead2 = x2 - headSize * Math.cos(angle + Math.PI / 6);
                                                            const yHead2 = y2 - headSize * Math.sin(angle + Math.PI / 6);
                                                            return (
                                                                <polygon
                                                                    points={`${x2},${y2} ${xHead1},${yHead1} ${xHead2},${yHead2}`}
                                                                    fill={ann.color}
                                                                />
                                                            );
                                                        })()}
                                                        {ann.type === 'double-arrow' && (() => {
                                                            const angle = Math.atan2(ann.height, ann.width);
                                                            const headSize = (ann.strokeWidth || 2) * 4;
                                                            const xHead1 = ann.x + headSize * Math.cos(angle - Math.PI / 6);
                                                            const yHead1 = ann.y + headSize * Math.sin(angle - Math.PI / 6);
                                                            const xHead2 = ann.x + headSize * Math.cos(angle + Math.PI / 6);
                                                            const yHead2 = ann.y + headSize * Math.sin(angle + Math.PI / 6);
                                                            return (
                                                                <polygon
                                                                    points={`${ann.x},${ann.y} ${xHead1},${yHead1} ${xHead2},${yHead2}`}
                                                                    fill={ann.color}
                                                                />
                                                            );
                                                        })()}
                                                    </g>
                                                ) : ann.type === 'checkmark' ? (
                                                    <polyline
                                                        points={`${ann.x + ann.width * 0.2},${ann.y + ann.height * 0.5} ${ann.x + ann.width * 0.45},${ann.y + ann.height * 0.8} ${ann.x + ann.width * 0.9},${ann.y + ann.height * 0.2}`}
                                                        fill="none" stroke={ann.color} strokeWidth={ann.strokeWidth}
                                                        strokeLinecap="round" strokeLinejoin="round" opacity={ann.opacity}
                                                    />
                                                ) : ann.type === 'cross' ? (
                                                    <g opacity={ann.opacity}>
                                                        <line
                                                            x1={ann.x + ann.width * 0.2} y1={ann.y + ann.width * 0.2}
                                                            x2={ann.x + ann.width * 0.8} y2={ann.y + ann.width * 0.8}
                                                            stroke={ann.color} strokeWidth={ann.strokeWidth} strokeLinecap="round"
                                                        />
                                                        <line
                                                            x1={ann.x + ann.width * 0.8} y1={ann.y + ann.width * 0.2}
                                                            x2={ann.x + ann.width * 0.2} y2={ann.y + ann.width * 0.8}
                                                            stroke={ann.color} strokeWidth={ann.strokeWidth} strokeLinecap="round"
                                                        />
                                                    </g>
                                                ) : ann.type === 'numbering' ? (
                                                    <g opacity={ann.opacity}>
                                                        {ann.shape === 'circle' ? (
                                                            <circle cx={ann.x + ann.width / 2} cy={ann.y + ann.height / 2} r={ann.width / 2} fill={ann.color} />
                                                        ) : (
                                                            <rect x={ann.x} y={ann.y} width={ann.width} height={ann.height} fill={ann.color} />
                                                        )}
                                                        <text
                                                            x={ann.x + ann.width / 2} y={ann.y + ann.height / 2}
                                                            fill="white" fontSize={ann.width * 0.5} fontWeight="bold"
                                                            textAnchor="middle" dominantBaseline="central"
                                                        >
                                                            {ann.number}
                                                        </text>
                                                    </g>
                                                ) : ann.type === 'emoji' ? (
                                                    <text
                                                        x={ann.x} y={ann.y} fontSize={ann.fontSize}
                                                        dominantBaseline="hanging" opacity={ann.opacity}
                                                        className="select-none"
                                                    >
                                                        {ann.emoji}
                                                    </text>
                                                ) : (ann.type === 'text') ? (
                                                    editingTextId === ann.id ? null : (
                                                        <g
                                                            onDoubleClick={() => {
                                                                setEditingTextId(ann.id);
                                                                setSelectedId(ann.id);
                                                            }}
                                                            style={{ overflow: 'visible' }}
                                                        >
                                                            {/* Background and Border */}
                                                            {(ann.backgroundColor !== 'transparent' || (ann.borderColor !== 'transparent' && ann.borderWidth > 0)) && (
                                                                <rect
                                                                    x={ann.x} y={ann.y}
                                                                    width={ann.width} height={ann.height}
                                                                    fill={ann.backgroundColor}
                                                                    stroke={ann.borderColor}
                                                                    strokeWidth={ann.borderWidth}
                                                                />
                                                            )}
                                                            <text
                                                                x={ann.textAlign === 'center' ? ann.x + ann.width / 2 : ann.textAlign === 'right' ? ann.x + ann.width : ann.x + (ann.fontSize * 0.1)}
                                                                y={ann.y + (ann.fontSize * 0.1)}
                                                                fill={ann.text === '' ? 'rgba(0,0,0,0.3)' : ann.color}
                                                                fontSize={ann.fontSize}
                                                                fontFamily={ann.fontFamily}
                                                                fontWeight={ann.bold ? 'bold' : 'normal'}
                                                                fontStyle={ann.text === '' ? 'italic' : (ann.italic ? 'italic' : 'normal')}
                                                                textDecoration={ann.underline ? 'underline' : 'none'}
                                                                textAnchor={ann.textAlign === 'center' ? 'middle' : ann.textAlign === 'right' ? 'end' : 'start'}
                                                                style={{
                                                                    letterSpacing: `${ann.letterSpacing}px`,
                                                                    lineHeight: ann.lineHeight,
                                                                    overflow: 'visible'
                                                                }}
                                                            >
                                                                {(ann.text === '' ? 'Type something...' : ann.text).split('\n').map((line, i) => (
                                                                    <tspan
                                                                        key={i}
                                                                        x={ann.textAlign === 'center' ? ann.x + ann.width / 2 : ann.textAlign === 'right' ? ann.x + ann.width : ann.x + (ann.fontSize * 0.1)}
                                                                        dy={i === 0 ? '0.8em' : `${ann.lineHeight}em`}
                                                                    >
                                                                        {line}
                                                                    </tspan>
                                                                ))}
                                                            </text>
                                                        </g>
                                                    )
                                                ) : ann.type === 'image' ? (
                                                    <image
                                                        href={ann.dataUrl}
                                                        x={ann.x} y={ann.y} width={ann.width} height={ann.height}
                                                    />
                                                ) : ann.type === 'advanced-text' ? (
                                                    <g style={{ overflow: 'visible' }}>
                                                        <text
                                                            x={ann.x + (ann.fontSize * 0.1)}
                                                            y={ann.y + (ann.fontSize * 0.1)}
                                                            fill={ann.text === '' ? 'rgba(0,0,0,0.3)' : ann.color}
                                                            fontSize={ann.fontSize}
                                                            fontFamily={ann.fontFamily}
                                                            fontWeight={ann.bold ? 'bold' : 'normal'}
                                                            fontStyle={ann.text === '' ? 'italic' : (ann.italic ? 'italic' : 'normal')}
                                                            textDecoration={ann.underline ? 'underline' : 'none'}
                                                            textAnchor="start"
                                                            style={{
                                                                letterSpacing: `${ann.letterSpacing}px`,
                                                                lineHeight: ann.lineHeight,
                                                                overflow: 'visible'
                                                            }}
                                                            onDoubleClick={() => {
                                                                setEditingAdvancedTextId(ann.id);
                                                                setSelectedId(ann.id);
                                                            }}
                                                        >
                                                            {(ann.text === '' ? 'Type something...' : ann.text).split('\n').map((line, i) => (
                                                                <tspan
                                                                    key={i}
                                                                    x={ann.x + (ann.fontSize * 0.1)}
                                                                    dy={i === 0 ? '0.8em' : `${ann.lineHeight}em`}
                                                                >
                                                                    {line}
                                                                </tspan>
                                                            ))}
                                                        </text>
                                                    </g>
                                                ) : null}
                                            </g>
                                        ))}

                                        {/* Live Drawing Path */}
                                        {isDrawing && currentPage === idx && (
                                            <polyline
                                                points={currentPath.map(p => `${p.x},${p.y}`).join(' ')}
                                                fill="none"
                                                stroke={currentColor}
                                                strokeWidth={brushWidth}
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                opacity={activeTool === 'highlighter' ? 0.3 : 1}
                                            />
                                        )}
                                    </svg>

                                    {/* --- INTERACTION LAYER --- */}
                                    <div className="absolute inset-0 pointer-events-none">
                                        {/* HTML Overlay for Blur Filters */}
                                        {annotations.filter(a => a.pageIndex === idx && (a.type === 'blur')).map(ann => (
                                            <div
                                                key={ann.id}
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setSelectedId(ann.id);
                                                }}
                                                className={`absolute pointer-events-auto transition-all duration-300 ${selectedId === ann.id ? 'ring-2 ring-indigo-500 shadow-2xl z-20' : 'hover:ring-1 hover:ring-indigo-300/50 z-10'}`}
                                                style={{
                                                    left: ann.x * scale,
                                                    top: ann.y * scale,
                                                    width: ann.width * scale,
                                                    height: ann.height * scale,
                                                    borderRadius: '2px',
                                                    overflow: 'hidden',
                                                    backdropFilter: `${(ann as BlurAnnotation).style === 'pixel' ? 'blur(4px) contrast(150%) brightness(0.9)' : `blur(${((ann as BlurAnnotation).blurAmount || 20)}px)`}`,
                                                    WebkitBackdropFilter: `${(ann as BlurAnnotation).style === 'pixel' ? 'blur(4px) contrast(150%) brightness(0.9)' : `blur(${((ann as BlurAnnotation).blurAmount || 20)}px)`}`,
                                                    background: (ann as BlurAnnotation).style === 'pixel' ? 'rgba(0,0,0,0.1)' : ((ann as BlurAnnotation).style === 'frosted' ? 'rgba(255,255,255,0.4)' : 'rgba(255,255,255,0.2)'),
                                                    border: '1px solid rgba(255,255,255,0.1)',
                                                    boxShadow: 'none'
                                                }}
                                            >
                                                {/* Blur Content / Label */}
                                                {ann.type === 'blur' && (ann as BlurAnnotation).style === 'pixel' && (
                                                    <div className="absolute inset-0 opacity-20 pointer-events-none" style={{ backgroundImage: 'radial-gradient(black 1px, transparent 0)', backgroundSize: '4px 4px' }} />
                                                )}

                                                {ann.type === 'blur' && (ann as BlurAnnotation).label && (
                                                    <div className="absolute inset-0 flex items-center justify-center">
                                                        <span className="bg-black/60 backdrop-blur-md text-white text-[8px] font-black uppercase tracking-widest px-2 py-1 rounded-full border border-white/20 whitespace-nowrap shadow-xl scale-75 lg:scale-100">
                                                            {(ann as BlurAnnotation).label}
                                                        </span>
                                                    </div>
                                                )}
                                            </div>
                                        ))}

                                        {/* Basic Text Annotations Editing */}
                                        {
                                            annotations.filter(a => a.pageIndex === idx && a.type === 'text' && editingTextId === a.id).map(ann => {
                                                const textAnn = ann as TextAnnotation;

                                                return (
                                                    <div
                                                        key={ann.id}
                                                        className="absolute z-[100]"
                                                        style={{
                                                            left: textAnn.x * scale,
                                                            top: textAnn.y * scale,
                                                            pointerEvents: 'auto'
                                                        }}
                                                    >
                                                        <textarea
                                                            ref={(el) => {
                                                                if (el && editingTextId === ann.id) {
                                                                    el.focus();
                                                                }
                                                            }}
                                                            value={textAnn.text}
                                                            onFocus={(e) => {
                                                                const val = e.target.value;
                                                                e.target.value = '';
                                                                e.target.value = val;
                                                            }}
                                                            placeholder="Type something..."
                                                            onChange={(e) => updateTextAnnotation(ann.id, { text: e.target.value })}
                                                            onBlur={() => setEditingTextId(null)}
                                                            className="border-2 border-indigo-500/50 outline-none resize-none overflow-hidden p-1 m-0 leading-tight rounded shadow-sm select-text"
                                                            style={{
                                                                fontSize: `${textAnn.fontSize * scale}px`,
                                                                fontFamily: textAnn.fontFamily,
                                                                color: textAnn.color,
                                                                textAlign: textAnn.textAlign,
                                                                letterSpacing: `${textAnn.letterSpacing * scale}px`,
                                                                lineHeight: textAnn.lineHeight,
                                                                fontWeight: textAnn.bold ? 'bold' : 'normal',
                                                                fontStyle: textAnn.italic ? 'italic' : 'normal',
                                                                textDecoration: textAnn.underline ? 'underline' : 'none',
                                                                backgroundColor: textAnn.backgroundColor,
                                                                borderColor: textAnn.borderColor,
                                                                borderWidth: `${textAnn.borderWidth * scale}px`,
                                                                width: `${Math.max(100, textAnn.width * scale)}px`,
                                                                height: `${Math.max(40, textAnn.height * scale)}px`,
                                                                pointerEvents: 'auto'
                                                            }}
                                                            onKeyDown={(e) => {
                                                                if (e.key === 'Enter' && !e.shiftKey) {
                                                                    setEditingTextId(null);
                                                                }
                                                            }}
                                                            rows={textAnn.text.split('\n').length || 1}
                                                        />
                                                    </div>
                                                );
                                            })
                                        }

                                        {/* Advanced Text Annotations (HTML-based editing) */}
                                        {
                                            annotations.filter(a => a.pageIndex === idx && a.type === 'advanced-text' && editingAdvancedTextId === a.id).map(ann => {
                                                const advancedAnn = ann as AdvancedTextAnnotation;

                                                return (
                                                    <div
                                                        key={ann.id}
                                                        className="absolute z-[100]"
                                                        style={{
                                                            left: advancedAnn.x * scale,
                                                            top: advancedAnn.y * scale,
                                                            pointerEvents: 'auto'
                                                        }}
                                                    >
                                                        <textarea
                                                            ref={(el) => {
                                                                if (el && editingAdvancedTextId === ann.id) {
                                                                    el.focus();
                                                                }
                                                            }}
                                                            value={advancedAnn.text}
                                                            onFocus={(e) => {
                                                                const val = e.target.value;
                                                                e.target.value = '';
                                                                e.target.value = val;
                                                            }}
                                                            onChange={(e) => updateAdvancedText(ann.id, { text: e.target.value })}
                                                            onBlur={() => setEditingAdvancedTextId(null)}
                                                            className="bg-white/90 dark:bg-slate-900/90 border border-indigo-500/50 outline-none resize-none overflow-hidden p-1 m-0 leading-tight rounded shadow-sm select-text"
                                                            style={{
                                                                fontSize: `${advancedAnn.fontSize * scale}px`,
                                                                fontFamily: advancedAnn.fontFamily,
                                                                color: advancedAnn.color,
                                                                letterSpacing: `${advancedAnn.letterSpacing * scale}px`,
                                                                lineHeight: advancedAnn.lineHeight,
                                                                width: `${Math.max(100, advancedAnn.width * scale)}px`,
                                                                height: `${Math.max(40, advancedAnn.height * scale)}px`,
                                                                pointerEvents: 'auto'
                                                            }}
                                                            onKeyDown={(e) => {
                                                                if (e.key === 'Enter' && !e.shiftKey) {
                                                                    setEditingAdvancedTextId(null);
                                                                }
                                                            }}
                                                            rows={advancedAnn.text.split('\n').length || 1}
                                                        />
                                                    </div>
                                                );
                                            })
                                        }
                                    </div>

                                    {/* Cursor Follower for Signature Tool */}
                                    {activeTool === 'sign' && mousePos && signatureData && currentPage === idx && (
                                        <div
                                            className="absolute pointer-events-none z-[60]"
                                            style={{
                                                left: mousePos.x,
                                                top: mousePos.y,
                                                transform: 'translate(-50%, -50%)'
                                            }}
                                        >
                                            <img
                                                src={signatureData}
                                                className="opacity-50 border-2 border-indigo-500 border-dashed bg-indigo-50/10 shadow-2xl"
                                                style={{ width: `${200 * scale}px`, height: 'auto' }}
                                            />
                                            <div className="absolute -top-12 left-1/2 -translate-x-1/2 bg-indigo-600 text-white text-[10px] px-4 py-1.5 rounded-full font-black uppercase tracking-widest whitespace-nowrap shadow-xl animate-bounce">
                                                Place Signature
                                            </div>
                                        </div>
                                    )}

                                    {/* Cursor Follower for Professional Text Tool */}
                                    {activeTool === 'advanced-text' && mousePos && currentPage === idx && (
                                        <div
                                            className="absolute pointer-events-none z-[60]"
                                            style={{
                                                left: mousePos.x,
                                                top: mousePos.y
                                            }}
                                        >
                                            <div
                                                className="opacity-50 border-2 border-indigo-500 border-dashed bg-indigo-50/20 p-2 rounded shadow-2xl flex items-center justify-center whitespace-pre text-left"
                                                style={{
                                                    color: advancedTextToolConfig.color,
                                                    fontSize: `${advancedTextToolConfig.fontSize * scale}px`,
                                                    fontFamily: advancedTextToolConfig.fontFamily,
                                                    letterSpacing: `${advancedTextToolConfig.letterSpacing * scale}px`,
                                                    lineHeight: advancedTextToolConfig.lineHeight
                                                }}
                                            >
                                                {'Professional Text'}
                                            </div>
                                            <div className="absolute -top-12 left-1/2 -translate-x-1/2 bg-indigo-600 text-white text-[10px] px-4 py-1.5 rounded-full font-black uppercase tracking-widest whitespace-nowrap shadow-xl animate-bounce">
                                                Place Professional Text
                                            </div>
                                        </div>
                                    )}

                                    {/* Cursor Follower for Text Tool */}
                                    {activeTool === 'text' && mousePos && currentPage === idx && (
                                        <div
                                            className="absolute pointer-events-none z-[60]"
                                            style={{
                                                left: mousePos.x,
                                                top: mousePos.y
                                            }}
                                        >
                                            <div
                                                className="opacity-50 border-2 border-indigo-500 border-dashed bg-indigo-50/20 p-2 rounded shadow-2xl flex items-center justify-center whitespace-pre"
                                                style={{
                                                    color: currentText === '' ? 'rgba(0,0,0,0.3)' : currentColor,
                                                    fontSize: `${fontSize * scale}px`,
                                                    fontFamily: currentFontFamily,
                                                    fontWeight: isBold ? 'bold' : 'normal',
                                                    fontStyle: currentText === '' ? 'italic' : (isItalic ? 'italic' : 'normal'),
                                                    textDecoration: isUnderline ? 'underline' : 'none',
                                                    letterSpacing: `${letterSpacing * scale}px`,
                                                    lineHeight: lineHeight,
                                                    textAlign: textAlign,
                                                    backgroundColor: textBackgroundColor,
                                                    borderColor: textBorderColor,
                                                    borderWidth: `${textBorderWidth * scale}px`,
                                                    borderStyle: 'solid'
                                                }}
                                            >
                                                {currentText || 'Type something...'}
                                            </div>
                                            <div className="absolute -top-12 left-1/2 -translate-x-1/2 bg-indigo-600 text-white text-[10px] px-4 py-1.5 rounded-full font-black uppercase tracking-widest whitespace-nowrap shadow-xl animate-bounce">
                                                Place Text
                                            </div>
                                        </div>
                                    )}

                                    {/* Color Picker Follower */}
                                    {activeTool === 'color-picker' && mousePos && currentPage === idx && (
                                        <div
                                            className="absolute pointer-events-none z-[60] flex flex-col items-center gap-2"
                                            style={{
                                                left: mousePos.x,
                                                top: mousePos.y,
                                                transform: 'translate(-50%, -120%)'
                                            }}
                                        >
                                            <div className="flex items-center gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2 rounded-xl shadow-2xl animate-in fade-in zoom-in duration-200">
                                                <div
                                                    className="w-6 h-6 rounded-lg shadow-inner ring-1 ring-black/10"
                                                    style={{ backgroundColor: hoveredColor || 'transparent' }}
                                                />
                                                <span className="text-[10px] font-black font-mono text-slate-700 dark:text-slate-300">
                                                    {hoveredColor || 'Detecting...'}
                                                </span>
                                                {copyFeedback === hoveredColor && (
                                                    <div className="flex items-center gap-1 text-emerald-500 ml-1">
                                                        <Copy size={12} />
                                                        <span className="text-[8px] font-black uppercase tracking-tighter">Copied!</span>
                                                    </div>
                                                )}
                                            </div>
                                            <div className="bg-indigo-600 text-white text-[8px] px-2 py-0.5 rounded-full font-black uppercase tracking-widest whitespace-nowrap shadow-xl animate-bounce">
                                                Click to Copy
                                            </div>
                                        </div>
                                    )}

                                    {/* Custom Cursor Overlay for Drawing Tools */}
                                    {shouldShowCustomCursor() && mousePos && currentPage === idx && !isDrawing && (
                                        <div
                                            className="absolute pointer-events-none z-[60]"
                                            style={{
                                                left: mousePos.x,
                                                top: mousePos.y,
                                                transform: 'translate(-50%, -50%)'
                                            }}
                                        >
                                            {/* Outer ring for visibility */}
                                            <div
                                                className="absolute inset-0 rounded-full border-2 border-white shadow-lg"
                                                style={{
                                                    width: activeTool === 'pen' || activeTool === 'highlighter' ? `${brushWidth * scale + 8}px` : '24px',
                                                    height: activeTool === 'pen' || activeTool === 'highlighter' ? `${brushWidth * scale + 8}px` : '24px',
                                                    transform: 'translate(-50%, -50%)',
                                                    left: '50%',
                                                    top: '50%'
                                                }}
                                            />
                                            {/* Inner colored circle */}
                                            <div
                                                className="absolute inset-0 rounded-full"
                                                style={{
                                                    width: activeTool === 'pen' || activeTool === 'highlighter' ? `${brushWidth * scale}px` : '16px',
                                                    height: activeTool === 'pen' || activeTool === 'highlighter' ? `${brushWidth * scale}px` : '16px',
                                                    backgroundColor: currentColor,
                                                    opacity: activeTool === 'highlighter' ? 0.5 : 0.7,
                                                    transform: 'translate(-50%, -50%)',
                                                    left: '50%',
                                                    top: '50%',
                                                    boxShadow: '0 0 0 1px rgba(0,0,0,0.2)'
                                                }}
                                            />
                                            {/* Crosshair lines for precision */}
                                            <div className="absolute" style={{ left: '50%', top: '50%' }}>
                                                {/* Vertical line */}
                                                <div
                                                    className="absolute bg-slate-700"
                                                    style={{
                                                        width: '1px',
                                                        height: '16px',
                                                        left: '-0.5px',
                                                        top: '-8px',
                                                        opacity: 0.6
                                                    }}
                                                />
                                                {/* Horizontal line */}
                                                <div
                                                    className="absolute bg-slate-700"
                                                    style={{
                                                        width: '16px',
                                                        height: '1px',
                                                        left: '-8px',
                                                        top: '-0.5px',
                                                        opacity: 0.6
                                                    }}
                                                />
                                            </div>
                                        </div>
                                    )}

                                    {/* Interactive Handles for Selected Elements */}
                                    {annotations.filter(a => a.pageIndex === idx && a.id === selectedId).map(ann => {
                                        if (!('x' in ann) || !('width' in ann)) return null;

                                        // Check if this is a line-based shape (arrow, line, double-arrow)
                                        const isLineBased = ['arrow', 'double-arrow', 'line'].includes(ann.type);

                                        return (
                                            <div
                                                key={`ui-${ann.id}`}
                                                className="absolute pointer-events-none"
                                                style={{
                                                    left: ann.x * scale,
                                                    top: ann.y * scale,
                                                    width: ann.width * scale,
                                                    height: ann.height * scale,
                                                    zIndex: 50
                                                }}
                                            >
                                                {/* Dashed border - hide for line-based shapes */}
                                                {!isLineBased && (
                                                    <div className="absolute inset-0 border-2 border-indigo-600 border-dashed animate-pulse rounded-sm cursor-move pointer-events-auto" />
                                                )}

                                                {/* Handles - dual for lines/arrows, four corners for rectangles */}
                                                {isLineBased ? (
                                                    <>
                                                        {/* Start point handle - positioned at actual line start (0, 0) */}
                                                        <div
                                                            className="absolute w-3 h-3 bg-white border-2 border-black cursor-move pointer-events-auto shadow-lg hover:scale-150 transition-transform"
                                                            style={{
                                                                left: `${-6}px`,
                                                                top: `${-6}px`
                                                            }}
                                                            onMouseDown={(e) => {
                                                                e.stopPropagation();
                                                                e.preventDefault();
                                                                setIsResizing(ann.id);
                                                                setResizingHandle('start');
                                                                const rect = (e.currentTarget.parentElement?.parentElement as HTMLElement).getBoundingClientRect();
                                                                setDragStart({ x: (e.clientX - rect.left) / scale, y: (e.clientY - rect.top) / scale });
                                                            }}
                                                        />

                                                        {/* End point handle - positioned at actual line end (width, height) */}
                                                        <div
                                                            className="absolute w-3 h-3 bg-white border-2 border-black cursor-move pointer-events-auto shadow-lg hover:scale-150 transition-transform"
                                                            style={{
                                                                left: `${ann.width * scale - 6}px`,
                                                                top: `${ann.height * scale - 6}px`
                                                            }}
                                                            onMouseDown={(e) => {
                                                                e.stopPropagation();
                                                                e.preventDefault();
                                                                setIsResizing(ann.id);
                                                                setResizingHandle('end');
                                                                const rect = (e.currentTarget.parentElement?.parentElement as HTMLElement).getBoundingClientRect();
                                                                setDragStart({ x: (e.clientX - rect.left) / scale, y: (e.clientY - rect.top) / scale });
                                                            }}
                                                        />
                                                    </>
                                                ) : (
                                                    /* Four corner handles for rectangles/circles */
                                                    <>
                                                        {/* Top-left corner */}
                                                        <div
                                                            className="absolute w-3 h-3 bg-white border-2 border-black cursor-nw-resize pointer-events-auto shadow-lg hover:scale-150 transition-transform"
                                                            style={{
                                                                left: '-6px',
                                                                top: '-6px'
                                                            }}
                                                            onMouseDown={(e) => {
                                                                e.stopPropagation();
                                                                e.preventDefault();
                                                                setIsResizing(ann.id);
                                                                setResizingHandle('top-left');
                                                                const rect = (e.currentTarget.parentElement?.parentElement as HTMLElement).getBoundingClientRect();
                                                                setDragStart({ x: (e.clientX - rect.left) / scale, y: (e.clientY - rect.top) / scale });
                                                            }}
                                                        />

                                                        {/* Top-right corner */}
                                                        <div
                                                            className="absolute w-3 h-3 bg-white border-2 border-black cursor-ne-resize pointer-events-auto shadow-lg hover:scale-150 transition-transform"
                                                            style={{
                                                                right: '-6px',
                                                                top: '-6px'
                                                            }}
                                                            onMouseDown={(e) => {
                                                                e.stopPropagation();
                                                                e.preventDefault();
                                                                setIsResizing(ann.id);
                                                                setResizingHandle('top-right');
                                                                const rect = (e.currentTarget.parentElement?.parentElement as HTMLElement).getBoundingClientRect();
                                                                setDragStart({ x: (e.clientX - rect.left) / scale, y: (e.clientY - rect.top) / scale });
                                                            }}
                                                        />

                                                        {/* Bottom-left corner */}
                                                        <div
                                                            className="absolute w-3 h-3 bg-white border-2 border-black cursor-sw-resize pointer-events-auto shadow-lg hover:scale-150 transition-transform"
                                                            style={{
                                                                left: '-6px',
                                                                bottom: '-6px'
                                                            }}
                                                            onMouseDown={(e) => {
                                                                e.stopPropagation();
                                                                e.preventDefault();
                                                                setIsResizing(ann.id);
                                                                setResizingHandle('bottom-left');
                                                                const rect = (e.currentTarget.parentElement?.parentElement as HTMLElement).getBoundingClientRect();
                                                                setDragStart({ x: (e.clientX - rect.left) / scale, y: (e.clientY - rect.top) / scale });
                                                            }}
                                                        />

                                                        {/* Bottom-right corner */}
                                                        <div
                                                            className="absolute w-3 h-3 bg-white border-2 border-black cursor-se-resize pointer-events-auto shadow-lg hover:scale-150 transition-transform"
                                                            style={{
                                                                right: '-6px',
                                                                bottom: '-6px'
                                                            }}
                                                            onMouseDown={(e) => {
                                                                e.stopPropagation();
                                                                e.preventDefault();
                                                                setIsResizing(ann.id);
                                                                setResizingHandle('bottom-right');
                                                                const rect = (e.currentTarget.parentElement?.parentElement as HTMLElement).getBoundingClientRect();
                                                                setDragStart({ x: (e.clientX - rect.left) / scale, y: (e.clientY - rect.top) / scale });
                                                            }}
                                                        />
                                                    </>
                                                )}

                                                {/* Delete Button */}
                                                <button
                                                    onMouseDown={(e) => { e.stopPropagation(); removeAnnotation(ann.id); }}
                                                    className="absolute -top-10 left-1/2 -translate-x-1/2 w-8 h-8 flex items-center justify-center bg-rose-500 hover:bg-rose-600 text-white rounded-full shadow-xl pointer-events-auto transition-all hover:scale-110 active:scale-95 animate-in zoom-in duration-200"
                                                    title={t('Delete Annotation')}
                                                >
                                                    <X size={16} strokeWidth={3} />
                                                </button>
                                            </div>
                                        );
                                    })}
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Right Property Sidebar */}
                    {isRightSidebarOpen && (
                        <div className="w-80 bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 p-5 flex flex-col gap-5 z-30 transition-colors overflow-y-auto scrollbar-indigo">
                            <div>
                                <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-4">Current Tool</h3>
                                <div className="flex items-center gap-3 p-3 bg-indigo-50 dark:bg-indigo-900/20 rounded-2xl border border-indigo-100 dark:border-indigo-800">
                                    <div className="text-indigo-600 bg-white dark:bg-slate-800 p-2 rounded-xl shadow-sm">
                                        {activeTool === 'pen' && <PenTool size={20} />}
                                        {activeTool === 'highlighter' && <Highlighter size={20} />}
                                        {activeTool === 'rect' && <Square size={20} />}
                                        {activeTool === 'circle' && <Circle size={20} />}
                                        {activeTool === 'text' && <Type size={20} />}
                                        {activeTool === 'select' && <Move size={20} />}
                                        {activeTool === 'sign' && <Stamp size={20} />}
                                        {activeTool === 'eraser' && <Eraser size={20} />}
                                        {activeTool === 'blur' && <EyeOff size={20} />}
                                    </div>
                                    <div className="font-bold capitalize">{activeTool === 'sign' ? 'Signature' : activeTool === 'advanced-text' ? 'Professional Text' : activeTool === 'text' ? 'Basic Text' : activeTool.replace('-', ' ')} Tool</div>
                                </div>
                                {activeTool === 'sign' && signatureData && (
                                    <button
                                        onClick={() => setShowSignaturePad(true)}
                                        className="mt-2 w-full py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-indigo-600 transition-all shadow-sm"
                                    >
                                        Change Signature
                                    </button>
                                )}
                            </div>

                            <div className="space-y-6">

                                {!(activeTool === 'text' || activeTool === 'advanced-text' || (selectedId && (annotations.find(a => a.id === selectedId)?.type === 'text' || annotations.find(a => a.id === selectedId)?.type === 'advanced-text' || annotations.find(a => a.id === selectedId)?.type === 'blur'))) && (
                                    <div className="space-y-3">
                                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Brush Size</label>
                                        <input
                                            type="range" min="1" max="20" value={brushWidth}
                                            onChange={(e) => setBrushWidth(parseInt(e.target.value))}
                                            className="w-full accent-indigo-600"
                                        />
                                        <div className="flex justify-between text-[10px] font-bold text-slate-500">
                                            <span>1px</span>
                                            <span>{brushWidth}px</span>
                                            <span>20px</span>
                                        </div>
                                    </div>
                                )}

                                {(activeTool === 'blur' || (selectedId && annotations.find(a => a.id === selectedId)?.type === 'blur')) && (
                                    <div className="space-y-4 p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800">
                                        <div className="space-y-3">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Blur Style</label>
                                            <div className="grid grid-cols-3 gap-1">
                                                {['smooth', 'pixel', 'frosted'].map(s => (
                                                    <button
                                                        key={s}
                                                        onClick={() => {
                                                            if (selectedId) setAnnotations(prev => prev.map(ann => ann.id === selectedId ? { ...ann, style: s } : ann) as any);
                                                        }}
                                                        className={`py-1 text-[10px] font-bold rounded-lg border capitalize ${(selectedId && (annotations.find(a => a.id === selectedId) as BlurAnnotation)?.style === s) ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-500'}`}
                                                    >
                                                        {s}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>

                                        <div className="space-y-3">
                                            <div className="flex justify-between items-center">
                                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Blur Amount</label>
                                                <span className="text-[10px] font-bold text-slate-600">
                                                    {(selectedId && (annotations.find(a => a.id === selectedId) as BlurAnnotation)?.blurAmount || 20)}px
                                                </span>
                                            </div>
                                            <input
                                                type="range" min="5" max="50" step="1"
                                                value={(selectedId && (annotations.find(a => a.id === selectedId) as BlurAnnotation)?.blurAmount || 20)}
                                                onChange={(e) => {
                                                    const val = parseInt(e.target.value);
                                                    if (selectedId) setAnnotations(prev => prev.map(ann => ann.id === selectedId ? { ...ann, blurAmount: val } : ann) as any);
                                                }}
                                                className="w-full accent-indigo-600"
                                            />
                                        </div>

                                        <div className="space-y-3">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Overlay Text (Optional)</label>
                                            <input
                                                type="text"
                                                placeholder="e.g. CENSORED"
                                                value={(selectedId && (annotations.find(a => a.id === selectedId) as BlurAnnotation)?.label || '')}
                                                onChange={(e) => {
                                                    const val = e.target.value;
                                                    if (selectedId) setAnnotations(prev => prev.map(ann => ann.id === selectedId ? { ...ann, label: val } : ann) as any);
                                                }}
                                                className="w-full p-2 text-[10px] font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:ring-1 ring-indigo-500"
                                            />
                                        </div>
                                    </div>
                                )}


                                {(activeTool === 'text' || (selectedId && annotations.find(a => a.id === selectedId)?.type === 'text')) && (
                                    <div className="space-y-3">
                                        <div className="space-y-2">
                                            <div className="flex items-center justify-between">
                                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Text Content</label>
                                                <button
                                                    onClick={() => {
                                                        const now = new Date();
                                                        const timeStr = now.toLocaleDateString() + ' ' + now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                                                        if (selectedId) {
                                                            setAnnotations(prev => prev.map(ann => {
                                                                if (ann.id === selectedId && ann.type === 'text') {
                                                                    const newText = ann.text + timeStr;
                                                                    const { width, height } = getTextDimensions(newText, ann.fontSize, ann.fontFamily, ann.bold);
                                                                    return { ...ann, text: newText, width, height };
                                                                }
                                                                return ann;
                                                            }));
                                                        } else {
                                                            setCurrentText(prev => prev + timeStr);
                                                        }
                                                    }}
                                                    className="text-[10px] bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 px-2 py-0.5 rounded-lg hover:bg-indigo-100 transition-colors flex items-center gap-1 font-bold"
                                                >
                                                    <Calendar size={10} /> Insert Date/Time
                                                </button>
                                            </div>
                                            <textarea
                                                value={selectedId && annotations.find(a => a.id === selectedId)?.type === 'text'
                                                    ? (annotations.find(a => a.id === selectedId) as TextAnnotation).text
                                                    : currentText}
                                                placeholder="Type something..."
                                                onChange={(e) => {
                                                    const val = e.target.value;
                                                    if (selectedId) {
                                                        updateTextAnnotation(selectedId, { text: val });
                                                    } else {
                                                        setCurrentText(val);
                                                    }
                                                }}
                                                className="w-full p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs focus:ring-2 focus:ring-indigo-500 outline-none select-text"
                                                rows={2}
                                            />
                                        </div>

                                        <div className="space-y-2">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('Font Family')}</label>

                                            {/* Font Search Input */}
                                            <div className="relative">
                                                <Search className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400" size={12} />
                                                <input
                                                    type="text"
                                                    placeholder="Search fonts..."
                                                    value={fontSearchQuery}
                                                    onChange={(e) => setFontSearchQuery(e.target.value)}
                                                    className="w-full pl-7 pr-7 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:ring-1 ring-indigo-500"
                                                />
                                                {fontSearchQuery && (
                                                    <button
                                                        onClick={() => setFontSearchQuery('')}
                                                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-rose-500 transition-colors"
                                                    >
                                                        <X size={12} />
                                                    </button>
                                                )}
                                            </div>

                                            <div className="flex flex-col gap-1 h-[120px] overflow-y-auto pr-2 scrollbar-indigo border border-slate-100 dark:border-slate-800 rounded-xl p-1 bg-slate-50/50 dark:bg-slate-900/50">
                                                {FONTS.filter(f => f.toLowerCase().includes(fontSearchQuery.toLowerCase())).map(f => {
                                                    const isActive = selectedId && annotations.find(a => a.id === selectedId)?.type === 'text'
                                                        ? (annotations.find(a => a.id === selectedId) as TextAnnotation).fontFamily === f
                                                        : currentFontFamily === f;
                                                    return (
                                                        <button
                                                            key={f}
                                                            onClick={() => {
                                                                if (selectedId) updateTextAnnotation(selectedId, { fontFamily: f });
                                                                else setCurrentFontFamily(f);
                                                            }}
                                                            className={`w-full text-left px-2 py-1.5 rounded-lg text-xs transition-all flex items-center justify-between group ${isActive ? 'bg-indigo-600 text-white shadow-md' : 'hover:bg-white dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'}`}
                                                            style={{ fontFamily: f }}
                                                        >
                                                            <span>{f}</span>
                                                            {isActive && <div className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />}
                                                        </button>
                                                    );
                                                })}
                                                {FONTS.filter(f => f.toLowerCase().includes(fontSearchQuery.toLowerCase())).length === 0 && (
                                                    <div className="text-center py-4 text-xs text-slate-400">
                                                        No fonts found
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        <div className="space-y-1.5">
                                            <div className="flex justify-between items-center">
                                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('Font Size')}</label>
                                                <span className="text-[10px] font-bold text-indigo-600 bg-indigo-50 dark:bg-indigo-900/40 px-2 py-0.5 rounded-lg border border-indigo-100 dark:border-indigo-800">
                                                    {selectedId && annotations.find(a => a.id === selectedId)?.type === 'text'
                                                        ? (annotations.find(a => a.id === selectedId) as TextAnnotation).fontSize
                                                        : fontSize}px
                                                </span>
                                            </div>
                                            <input
                                                type="range" min="8" max="100"
                                                value={selectedId && annotations.find(a => a.id === selectedId)?.type === 'text'
                                                    ? (annotations.find(a => a.id === selectedId) as TextAnnotation).fontSize
                                                    : fontSize}
                                                onChange={(e) => {
                                                    const val = parseInt(e.target.value);
                                                    if (selectedId) updateTextAnnotation(selectedId, { fontSize: val });
                                                    else setFontSize(val);
                                                }}
                                                className="w-full accent-indigo-600 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none"
                                            />
                                        </div>

                                        <div className="space-y-1.5">
                                            <div className="flex justify-between items-center">
                                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('Letter Spacing')}</label>
                                                <span className="text-[10px] font-bold text-slate-600 dark:text-slate-400">{selectedId && annotations.find(a => a.id === selectedId)?.type === 'text' ? (annotations.find(a => a.id === selectedId) as TextAnnotation).letterSpacing : letterSpacing}px</span>
                                            </div>
                                            <input
                                                type="range" min="0" max="20" step="1"
                                                value={selectedId && annotations.find(a => a.id === selectedId)?.type === 'text' ? (annotations.find(a => a.id === selectedId) as TextAnnotation).letterSpacing : letterSpacing}
                                                onChange={(e) => {
                                                    const val = parseFloat(e.target.value);
                                                    if (selectedId) updateTextAnnotation(selectedId, { letterSpacing: val });
                                                    else setLetterSpacing(val);
                                                }}
                                                className="w-full accent-indigo-600 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none"
                                            />
                                        </div>

                                        <div className="space-y-1.5">
                                            <div className="flex justify-between items-center">
                                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('Line Height')}</label>
                                                <span className="text-[10px] font-bold text-slate-600 dark:text-slate-400">{selectedId && annotations.find(a => a.id === selectedId)?.type === 'text' ? (annotations.find(a => a.id === selectedId) as TextAnnotation).lineHeight : lineHeight}</span>
                                            </div>
                                            <input
                                                type="range" min="0.8" max="2.5" step="0.1"
                                                value={selectedId && annotations.find(a => a.id === selectedId)?.type === 'text' ? (annotations.find(a => a.id === selectedId) as TextAnnotation).lineHeight : lineHeight}
                                                onChange={(e) => {
                                                    const val = parseFloat(e.target.value);
                                                    if (selectedId) updateTextAnnotation(selectedId, { lineHeight: val });
                                                    else setLineHeight(val);
                                                }}
                                                className="w-full accent-indigo-600 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none"
                                            />
                                        </div>

                                        <div className="space-y-1.5">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('Text Alignment')}</label>
                                            <div className="flex gap-1">
                                                {[
                                                    { id: 'left', icon: AlignLeft },
                                                    { id: 'center', icon: AlignCenter },
                                                    { id: 'right', icon: AlignRight },
                                                    { id: 'justify', icon: AlignJustify }
                                                ].map(opt => {
                                                    const isActive = selectedId && annotations.find(a => a.id === selectedId)?.type === 'text'
                                                        ? (annotations.find(a => a.id === selectedId) as TextAnnotation).textAlign === opt.id
                                                        : textAlign === opt.id;
                                                    return (
                                                        <button
                                                            key={opt.id}
                                                            onClick={() => {
                                                                if (selectedId) updateTextAnnotation(selectedId, { textAlign: opt.id as any });
                                                                else setTextAlign(opt.id as any);
                                                            }}
                                                            className={`p-2 rounded-lg border transition-all ${isActive ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-500'}`}
                                                        >
                                                            <opt.icon size={14} />
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>

                                        <div className="space-y-1.5">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('Background Color')}</label>
                                            <div className="flex flex-wrap gap-1">
                                                <button
                                                    onClick={() => {
                                                        if (selectedId) updateTextAnnotation(selectedId, { backgroundColor: 'transparent' });
                                                        else setTextBackgroundColor('transparent');
                                                    }}
                                                    className={`w-5 h-5 rounded-full border border-slate-200 dark:border-slate-800 flex items-center justify-center relative ${(selectedId && annotations.find(a => a.id === selectedId)?.type === 'text' ? (annotations.find(a => a.id === selectedId) as TextAnnotation).backgroundColor : textBackgroundColor) === 'transparent' ? 'ring-2 ring-indigo-500 ring-offset-2' : ''}`}
                                                >
                                                    <X size={10} className="text-slate-400" />
                                                </button>
                                                {COLORS.map(c => {
                                                    const currentBg = selectedId && annotations.find(a => a.id === selectedId)?.type === 'text'
                                                        ? (annotations.find(a => a.id === selectedId) as TextAnnotation).backgroundColor
                                                        : textBackgroundColor;
                                                    return (
                                                        <button
                                                            key={c.hex}
                                                            onClick={() => {
                                                                if (selectedId) updateTextAnnotation(selectedId, { backgroundColor: c.hex });
                                                                else setTextBackgroundColor(c.hex);
                                                            }}
                                                            className={`w-5 h-5 rounded-full border border-slate-200 dark:border-slate-800 transition-all ${currentBg === c.hex ? 'ring-2 ring-indigo-500 ring-offset-2 scale-110' : 'hover:scale-110'}`}
                                                            style={{ backgroundColor: c.hex }}
                                                            title={c.name}
                                                        />
                                                    );
                                                })}
                                            </div>
                                        </div>

                                        <div className="space-y-1.5">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('Border Color')}</label>
                                            <div className="flex flex-wrap gap-1">
                                                <button
                                                    onClick={() => {
                                                        if (selectedId) updateTextAnnotation(selectedId, { borderColor: 'transparent' });
                                                        else setTextBorderColor('transparent');
                                                    }}
                                                    className={`w-5 h-5 rounded-full border border-slate-200 dark:border-slate-800 flex items-center justify-center relative ${(selectedId && annotations.find(a => a.id === selectedId)?.type === 'text' ? (annotations.find(a => a.id === selectedId) as TextAnnotation).borderColor : textBorderColor) === 'transparent' ? 'ring-2 ring-indigo-500 ring-offset-2' : ''}`}
                                                >
                                                    <X size={10} className="text-slate-400" />
                                                </button>
                                                {COLORS.map(c => {
                                                    const currentBorder = selectedId && annotations.find(a => a.id === selectedId)?.type === 'text'
                                                        ? (annotations.find(a => a.id === selectedId) as TextAnnotation).borderColor
                                                        : textBorderColor;
                                                    return (
                                                        <button
                                                            key={c.hex}
                                                            onClick={() => {
                                                                if (selectedId) updateTextAnnotation(selectedId, { borderColor: c.hex });
                                                                else setTextBorderColor(c.hex);
                                                            }}
                                                            className={`w-5 h-5 rounded-full border border-slate-200 dark:border-slate-800 transition-all ${currentBorder === c.hex ? 'ring-2 ring-indigo-500 ring-offset-2 scale-110' : 'hover:scale-110'}`}
                                                            style={{ backgroundColor: c.hex }}
                                                            title={c.name}
                                                        />
                                                    );
                                                })}
                                            </div>
                                        </div>

                                        <div className="space-y-1.5">
                                            <div className="flex justify-between items-center">
                                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('Border Width')}</label>
                                                <span className="text-[10px] font-bold text-slate-600 dark:text-slate-400">{selectedId && annotations.find(a => a.id === selectedId)?.type === 'text' ? (annotations.find(a => a.id === selectedId) as TextAnnotation).borderWidth : textBorderWidth}px</span>
                                            </div>
                                            <input
                                                type="range" min="0" max="10" step="1"
                                                value={selectedId && annotations.find(a => a.id === selectedId)?.type === 'text' ? (annotations.find(a => a.id === selectedId) as TextAnnotation).borderWidth : textBorderWidth}
                                                onChange={(e) => {
                                                    const val = parseInt(e.target.value);
                                                    if (selectedId) updateTextAnnotation(selectedId, { borderWidth: val });
                                                    else setTextBorderWidth(val);
                                                }}
                                                className="w-full accent-indigo-600 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none"
                                            />
                                        </div>

                                        <div className="space-y-2">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Styles</label>
                                            <div className="flex gap-1">
                                                {[
                                                    { id: 'bold', icon: Bold },
                                                    { id: 'italic', icon: Italic },
                                                    { id: 'underline', icon: Underline }
                                                ].map(style => (
                                                    <button
                                                        key={style.id}
                                                        onClick={() => {
                                                            if (selectedId) {
                                                                const ann = annotations.find(a => a.id === selectedId) as TextAnnotation;
                                                                if (ann && ann.type === 'text') {
                                                                    updateTextAnnotation(selectedId, { [style.id]: !((ann as any)[style.id]) });
                                                                }
                                                            } else {
                                                                if (style.id === 'bold') setIsBold(!isBold);
                                                                if (style.id === 'italic') setIsItalic(!isItalic);
                                                                if (style.id === 'underline') setIsUnderline(!isUnderline);
                                                            }
                                                        }}
                                                        className={`p-2 rounded-lg border transition-all ${(selectedId && annotations.find(a => a.id === selectedId)?.type === 'text'
                                                            ? (annotations.find(a => a.id === selectedId) as any)[style.id]
                                                            : (style.id === 'bold' ? isBold : style.id === 'italic' ? isItalic : isUnderline))
                                                            ? 'bg-indigo-600 border-indigo-600 text-white shadow-md'
                                                            : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-500'
                                                            }`}
                                                    >
                                                        <style.icon size={14} />
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {(activeTool === 'advanced-text' || (selectedId && annotations.find(a => a.id === selectedId)?.type === 'advanced-text')) && (
                                    <div className="space-y-6 pt-2 animate-in slide-in-from-bottom-2">
                                        <div className="space-y-2">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('Font Family')}</label>
                                            <select
                                                value={selectedId && annotations.find(a => a.id === selectedId)?.type === 'advanced-text'
                                                    ? (annotations.find(a => a.id === selectedId) as AdvancedTextAnnotation).fontFamily
                                                    : advancedTextToolConfig.fontFamily}
                                                onChange={(e) => {
                                                    const f = e.target.value;
                                                    if (selectedId) updateAdvancedText(selectedId, { fontFamily: f });
                                                    else setAdvancedTextToolConfig(prev => ({ ...prev, fontFamily: f }));
                                                }}
                                                className="w-full p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs focus:ring-2 focus:ring-indigo-500 outline-none font-bold"
                                            >
                                                <option value="Helvetica">Helvetica</option>
                                                <option value="Courier">Courier</option>
                                                <option value="TimesRoman">Times Roman</option>
                                            </select>
                                        </div>

                                        <div className="space-y-2">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('Styles')}</label>
                                            <div className="flex gap-1">
                                                {[
                                                    { id: 'bold', icon: Bold },
                                                    { id: 'italic', icon: Italic },
                                                    { id: 'underline', icon: Underline }
                                                ].map(style => (
                                                    <button
                                                        key={style.id}
                                                        onClick={() => {
                                                            const prop = style.id as keyof AdvancedTextAnnotation;
                                                            if (selectedId) {
                                                                const ann = annotations.find(a => a.id === selectedId) as AdvancedTextAnnotation;
                                                                if (ann && ann.type === 'advanced-text') {
                                                                    updateAdvancedText(selectedId, { [prop]: !ann[prop] });
                                                                }
                                                            } else {
                                                                setAdvancedTextToolConfig(prev => ({ ...prev, [prop]: !prev[prop] }));
                                                            }
                                                        }}
                                                        className={`p-2 rounded-lg border transition-all ${(selectedId && annotations.find(a => a.id === selectedId)?.type === 'advanced-text'
                                                            ? (annotations.find(a => a.id === selectedId) as any)[style.id]
                                                            : (advancedTextToolConfig as any)[style.id])
                                                            ? 'bg-indigo-600 border-indigo-600 text-white shadow-md'
                                                            : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-500'
                                                            }`}
                                                    >
                                                        <style.icon size={14} />
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                        <div className="space-y-3">
                                            <div className="flex justify-between items-center">
                                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('Font Size')}</label>
                                                <span className="text-[10px] font-bold text-indigo-600 bg-indigo-50 dark:bg-indigo-900/40 px-2 py-0.5 rounded-lg border border-indigo-100 dark:border-indigo-800">
                                                    {selectedId && annotations.find(a => a.id === selectedId)?.type === 'advanced-text'
                                                        ? (annotations.find(a => a.id === selectedId) as AdvancedTextAnnotation).fontSize
                                                        : advancedTextToolConfig.fontSize}px
                                                </span>
                                            </div>
                                            <input
                                                type="range" min="8" max="100"
                                                value={selectedId && annotations.find(a => a.id === selectedId)?.type === 'advanced-text'
                                                    ? (annotations.find(a => a.id === selectedId) as AdvancedTextAnnotation).fontSize
                                                    : advancedTextToolConfig.fontSize}
                                                onChange={(e) => {
                                                    const val = parseInt(e.target.value);
                                                    if (selectedId) updateAdvancedText(selectedId, { fontSize: val });
                                                    else setAdvancedTextToolConfig(prev => ({ ...prev, fontSize: val }));
                                                }}
                                                className="w-full accent-indigo-600 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none"
                                            />
                                        </div>

                                        <div className="space-y-3">
                                            <div className="flex justify-between items-center">
                                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('Letter Spacing')}</label>
                                                <span className="text-[10px] font-bold text-slate-600">{selectedId && annotations.find(a => a.id === selectedId)?.type === 'advanced-text' ? (annotations.find(a => a.id === selectedId) as AdvancedTextAnnotation).letterSpacing : advancedTextToolConfig.letterSpacing}px</span>
                                            </div>
                                            <input
                                                type="range" min="-2" max="20" step="0.5"
                                                value={selectedId && annotations.find(a => a.id === selectedId)?.type === 'advanced-text' ? (annotations.find(a => a.id === selectedId) as AdvancedTextAnnotation).letterSpacing : advancedTextToolConfig.letterSpacing}
                                                onChange={(e) => {
                                                    const val = parseFloat(e.target.value);
                                                    if (selectedId) updateAdvancedText(selectedId, { letterSpacing: val });
                                                    else setAdvancedTextToolConfig(prev => ({ ...prev, letterSpacing: val }));
                                                }}
                                                className="w-full accent-indigo-600 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none"
                                            />
                                        </div>

                                        <div className="space-y-3">
                                            <div className="flex justify-between items-center">
                                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('Line Height')}</label>
                                                <span className="text-[10px] font-bold text-slate-600">{selectedId && annotations.find(a => a.id === selectedId)?.type === 'advanced-text' ? (annotations.find(a => a.id === selectedId) as AdvancedTextAnnotation).lineHeight : advancedTextToolConfig.lineHeight}</span>
                                            </div>
                                            <input
                                                type="range" min="0.8" max="2.5" step="0.1"
                                                value={selectedId && annotations.find(a => a.id === selectedId)?.type === 'advanced-text' ? (annotations.find(a => a.id === selectedId) as AdvancedTextAnnotation).lineHeight : advancedTextToolConfig.lineHeight}
                                                onChange={(e) => {
                                                    const val = parseFloat(e.target.value);
                                                    if (selectedId) updateAdvancedText(selectedId, { lineHeight: val });
                                                    else setAdvancedTextToolConfig(prev => ({ ...prev, lineHeight: val }));
                                                }}
                                                className="w-full accent-indigo-600 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none"
                                            />
                                        </div>
                                    </div>
                                )}

                                {activeTool === 'numbering' && (
                                    <div className="space-y-4 p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800">
                                        <div className="space-y-3">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Numbering Settings</label>
                                            <div className="flex items-center justify-between">
                                                <span className="text-xs font-bold text-slate-500">Start At</span>
                                                <input
                                                    type="number"
                                                    value={nextNumber}
                                                    onChange={(e) => setNextNumber(parseInt(e.target.value) || 1)}
                                                    className="w-20 p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-center outline-none focus:ring-2 focus:ring-indigo-500"
                                                    min="1"
                                                />
                                            </div>
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Stamp Shape</label>
                                            <div className="grid grid-cols-2 gap-2">
                                                <button
                                                    onClick={() => setNumberingShape('circle')}
                                                    className={`p-2 rounded-xl border-2 transition-all flex items-center justify-center gap-2 text-[10px] font-black uppercase tracking-widest ${numberingShape === 'circle' ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600' : 'border-slate-100 dark:border-slate-800 text-slate-400 hover:border-slate-200'}`}
                                                >
                                                    <Circle size={14} fill={numberingShape === 'circle' ? 'currentColor' : 'none'} /> Circle
                                                </button>
                                                <button
                                                    onClick={() => setNumberingShape('square')}
                                                    className={`p-2 rounded-xl border-2 transition-all flex items-center justify-center gap-2 text-[10px] font-black uppercase tracking-widest ${numberingShape === 'square' ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600' : 'border-slate-100 dark:border-slate-800 text-slate-400 hover:border-slate-200'}`}
                                                >
                                                    <Square size={14} fill={numberingShape === 'square' ? 'currentColor' : 'none'} /> Square
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {activeTool === 'emoji' && (
                                    <div className="space-y-4 p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800">
                                        <div className="flex items-center justify-between">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Select Emoji</label>
                                            <div className="flex items-center gap-2 p-1.5 bg-white dark:bg-slate-900 rounded-lg border border-slate-100 dark:border-slate-800">
                                                <span className="text-xl">{selectedEmoji}</span>
                                            </div>
                                        </div>

                                        <div className="flex gap-1 overflow-x-auto pb-2 custom-scrollbar no-scrollbar scroll-smooth">
                                            {EMOJI_CATEGORIES.map(cat => (
                                                <button
                                                    key={cat.id}
                                                    onClick={() => setActiveEmojiTab(cat.id)}
                                                    className={`px-3.5 py-2.5 rounded-xl text-xl transition-all shrink-0 flex items-center justify-center ${activeEmojiTab === cat.id ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200 dark:shadow-none scale-105' : 'bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 hover:border-indigo-200 dark:hover:border-indigo-900 hover:bg-slate-50 dark:hover:bg-slate-800/80'}`}
                                                    title={cat.label}
                                                >
                                                    {cat.icon}
                                                </button>
                                            ))}
                                        </div>

                                        <div className="grid grid-cols-5 gap-1 h-[300px] overflow-y-auto p-1 custom-scrollbar pr-2">
                                            {EMOJI_CATEGORIES.find(c => c.id === activeEmojiTab)?.emojis.map((emoji, i) => (
                                                <button
                                                    key={`${emoji}-${i}`}
                                                    onClick={() => setSelectedEmoji(emoji)}
                                                    className={`w-9 h-9 flex items-center justify-center rounded-lg transition-all hover:bg-white dark:hover:bg-slate-700 hover:shadow-sm text-xl ${selectedEmoji === emoji ? 'bg-indigo-600 text-white shadow-md scale-110' : 'hover:scale-110'}`}
                                                >
                                                    {emoji}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                            <div className="mt-auto p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800/50 flex gap-3">
                                <Info size={16} className="text-indigo-500 shrink-0" />
                                <p className="text-[10px] text-slate-500 leading-relaxed font-medium">
                                    Annotations are stored in your browser session and only applied to the PDF when you click "Finish & Download".
                                </p>
                            </div>
                        </div>
                    )}
                </div>

                {showSignaturePad && (
                    <SignatureModal
                        onSave={(dataUrl) => {
                            setSignatureData(dataUrl);
                            setShowSignaturePad(false);
                        }}
                        onCancel={() => setShowSignaturePad(false)}
                    />
                )
                }

                {
                    loading && (
                        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex flex-col items-center justify-center gap-4">
                            <Loader2 className="animate-spin text-white" size={48} />
                            <p className="text-white font-black uppercase tracking-widest animate-pulse">Processing Document...</p>
                        </div>
                    )
                }
                {showProtectedModal && <ProtectedDocumentModal onClose={() => setShowProtectedModal(false)} onUnlock={lockedFile ? handleUnlockDocument : undefined} />}

                <EncryptionWarningModal
                    isOpen={showEncryptedModal}
                    onClose={() => setShowEncryptedModal(false)}
                    fileName={encryptedFileName}
                    encryptionType={encryptedFileType}
                    onUnlockClick={() => {
                        setShowEncryptedModal(false);
                        setFile(null); // Reset content
                    }}
                />
            </div >
        </>
    );
};

// Full Signature Modal Cloned from ViewerTool
interface SignatureModalProps {
    onSave: (dataUrl: string) => void;
    onCancel: () => void;
    initialName?: string;
}

const SignatureModal: React.FC<SignatureModalProps> = ({ onSave, onCancel, initialName = "" }) => {
    const { t } = useTranslation();
    const [tab, setTab] = useState<'draw' | 'type' | 'upload'>('draw');
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [isDrawing, setIsDrawing] = useState(false);
    const [typedName, setTypedName] = useState(initialName);
    const [selectedFont, setSelectedFont] = useState(SIGNATURE_FONTS[0]);
    const [selectedColor, setSelectedColor] = useState(SIGNATURE_COLORS[0].value);

    useEffect(() => {
        if (tab === 'draw') {
            const canvas = canvasRef.current;
            if (canvas) {
                canvas.width = canvas.offsetWidth * 2;
                canvas.height = canvas.offsetHeight * 2;
                const ctx = canvas.getContext('2d');
                if (ctx) {
                    ctx.scale(2, 2);
                    ctx.strokeStyle = selectedColor;
                    ctx.lineWidth = 3;
                    ctx.lineCap = 'round';
                    ctx.lineJoin = 'round';
                }
            }
        }
    }, [tab, selectedColor]);

    const getPos = (e: React.MouseEvent | React.TouchEvent | any) => {
        const canvas = canvasRef.current;
        if (!canvas) return { x: 0, y: 0 };
        const rect = canvas.getBoundingClientRect();
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        return { x: clientX - rect.left, y: clientY - rect.top };
    };

    const startDrawing = (e: React.MouseEvent | React.TouchEvent | any) => {
        setIsDrawing(true);
        const ctx = canvasRef.current?.getContext('2d');
        const pos = getPos(e);
        ctx?.beginPath();
        ctx?.moveTo(pos.x, pos.y);
    };

    const draw = (e: React.MouseEvent | React.TouchEvent | any) => {
        if (!isDrawing) return;
        e.preventDefault();
        const ctx = canvasRef.current?.getContext('2d');
        const pos = getPos(e);
        ctx?.lineTo(pos.x, pos.y);
        ctx?.stroke();
    };

    const stopDrawing = () => {
        if (isDrawing) {
            setIsDrawing(false);
            const ctx = canvasRef.current?.getContext('2d');
            ctx?.closePath();
        }
    };

    const clear = () => {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (canvas && ctx) {
            ctx.clearRect(0, 0, canvas.width / 2, canvas.height / 2);
        }
    };

    const handleCreateFromText = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 600;
        canvas.height = 200;
        const ctx = canvas.getContext('2d');
        if (ctx) {
            ctx.fillStyle = 'transparent';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.font = `60px "${selectedFont}", cursive`;
            ctx.fillStyle = selectedColor;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(typedName || "Signature", canvas.width / 2, canvas.height / 2);
            onSave(canvas.toDataURL('image/png'));
        }
    };

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (event) => {
                onSave(event.target?.result as string);
            };
            reader.readAsDataURL(file);
        }
    };

    const handleSave = () => {
        if (tab === 'draw' && canvasRef.current) {
            const canvas = canvasRef.current;
            const blank = document.createElement('canvas');
            blank.width = canvas.width;
            blank.height = canvas.height;
            if (canvas.toDataURL() === blank.toDataURL()) {
                alert("Please draw your signature first.");
                return;
            }
            onSave(canvas.toDataURL('image/png'));
        } else if (tab === 'type') {
            handleCreateFromText();
        }
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-md p-4 animate-in fade-in duration-300">
            <FontLoader />
            <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-2xl w-full max-w-2xl overflow-hidden border border-slate-200 dark:border-slate-800 scale-in transition-all duration-300">
                <div className="p-8 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-800/50">
                    <div>
                        <h3 className="font-black text-2xl text-slate-800 dark:text-white tracking-tight">Adopt Signature</h3>
                        <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest mt-1">Cloned from Professional Viewer</p>
                    </div>
                    <div className="flex items-center gap-4">
                        <div className="flex bg-slate-200 dark:bg-slate-800 p-1 rounded-full border border-slate-300 dark:border-slate-700">
                            {SIGNATURE_COLORS.map(color => (
                                <button
                                    key={color.value}
                                    onClick={() => setSelectedColor(color.value)}
                                    title={color.name}
                                    className={`w-8 h-8 rounded-full border-2 transition-all ${selectedColor === color.value ? 'scale-110 border-white shadow-lg z-10' : 'border-transparent opacity-60 hover:opacity-100'}`}
                                    style={{ backgroundColor: color.value }}
                                />
                            ))}
                        </div>
                        <button
                            onClick={onCancel}
                            className="p-2 rounded-full hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-400 transition-colors"
                            title={t('Switch / Close File')}
                        >
                            <XCircle size={24} />
                        </button>
                    </div>
                </div>

                <div className="p-8">
                    <div className="flex p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl mb-8">
                        <button
                            onClick={() => setTab('draw')}
                            className={`flex-1 flex items-center justify-center gap-2 py-3 text-xs font-black uppercase tracking-widest rounded-xl transition-all ${tab === 'draw' ? 'bg-white dark:bg-slate-700 shadow-sm text-indigo-600' : 'text-slate-500 hover:text-slate-700'}`}
                        >
                            <PenTool size={18} /> Draw
                        </button>
                        <button
                            onClick={() => setTab('type')}
                            className={`flex-1 flex items-center justify-center gap-2 py-3 text-xs font-black uppercase tracking-widest rounded-xl transition-all ${tab === 'type' ? 'bg-white dark:bg-slate-700 shadow-sm text-indigo-600' : 'text-slate-500 hover:text-slate-700'}`}
                        >
                            <FileText size={18} /> Type
                        </button>
                        <button
                            onClick={() => setTab('upload')}
                            className={`flex-1 flex items-center justify-center gap-2 py-3 text-xs font-black uppercase tracking-widest rounded-xl transition-all ${tab === 'upload' ? 'bg-white dark:bg-slate-700 shadow-sm text-indigo-600' : 'text-slate-500 hover:text-slate-700'}`}
                        >
                            <Download size={18} /> Upload
                        </button>
                    </div>

                    <div className="min-h-[280px] flex flex-col">
                        {tab === 'draw' && (
                            <div className="flex-1 flex flex-col">
                                <div className="flex-1 bg-slate-50 dark:bg-slate-950 rounded-[2rem] border-2 border-dashed border-slate-200 dark:border-slate-800 relative group overflow-hidden shadow-inner">
                                    <canvas
                                        ref={canvasRef}
                                        className="w-full h-64 touch-none cursor-crosshair block"
                                        onMouseDown={startDrawing}
                                        onMouseMove={draw}
                                        onMouseUp={stopDrawing}
                                        onMouseLeave={stopDrawing}
                                        onTouchStart={startDrawing}
                                        onTouchMove={draw}
                                        onTouchEnd={stopDrawing}
                                    />
                                    <div className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <button
                                            onClick={clear}
                                            className="bg-white/90 dark:bg-slate-800/90 shadow-lg p-2 rounded-lg text-rose-500 hover:bg-rose-50 transition-colors"
                                            title={t('Clear All')}
                                        >
                                            <X size={18} />
                                        </button>
                                    </div>
                                </div>
                                <p className="text-center text-[10px] font-bold text-slate-400 mt-4 uppercase tracking-widest">Draw your signature above</p>
                            </div>
                        )}

                        {tab === 'type' && (
                            <div className="space-y-6 flex-1">
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Your Name</label>
                                    <input
                                        type="text"
                                        value={typedName}
                                        onChange={(e) => setTypedName(e.target.value)}
                                        placeholder="Enter your name..."
                                        className="w-full px-6 py-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all outline-none font-bold"
                                    />
                                </div>

                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Select Style</label>
                                    <div className="grid grid-cols-1 gap-3 max-h-[200px] overflow-y-auto p-1">
                                        {SIGNATURE_FONTS.map(font => (
                                            <button
                                                key={font}
                                                onClick={() => setSelectedFont(font)}
                                                className={`p-4 rounded-2xl border-2 transition-all text-left flex items-center justify-between ${selectedFont === font ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-300' : 'border-slate-100 dark:border-slate-800 hover:border-slate-300 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200'}`}
                                            >
                                                <span style={{ fontFamily: font }} className="text-2xl">{typedName || "Signature"}</span>
                                                <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400">{font}</span>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        )}

                        {tab === 'upload' && (
                            <div className="flex-1 flex flex-col items-center justify-center border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-[2rem] bg-slate-50 dark:bg-slate-950 p-12 shadow-inner">
                                <div className="bg-white dark:bg-slate-800 p-6 rounded-[1.5rem] shadow-xl mb-6 text-indigo-500">
                                    <Download size={48} />
                                </div>
                                <h4 className="font-black text-slate-800 dark:text-white mb-2 uppercase tracking-tight">Upload Signature Image</h4>
                                <p className="text-xs text-slate-500 dark:text-slate-400 text-center mb-8 uppercase font-bold tracking-widest leading-relaxed">PNG, JPG or SVG formats supported.<br />Transparency works best.</p>
                                <label className="bg-indigo-600 hover:bg-indigo-700 text-white px-10 py-4 rounded-2xl font-black text-xs uppercase tracking-widest cursor-pointer transition-all shadow-xl shadow-indigo-500/20 active:scale-95">
                                    Select Image
                                    <input type="file" className="hidden" accept="image/*" onChange={handleFileUpload} />
                                </label>
                            </div>
                        )}
                    </div>
                </div>

                <div className="p-8 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-3 bg-slate-50/50 dark:bg-slate-800/50">
                    <button onClick={onCancel} className="px-8 py-4 rounded-2xl text-slate-500 font-black text-xs uppercase tracking-widest hover:bg-slate-100 transition-all">Cancel</button>
                    <button
                        onClick={handleSave}
                        disabled={tab === 'type' && !typedName}
                        className="px-10 py-4 rounded-2xl bg-indigo-600 text-white font-black text-xs uppercase tracking-widest transition-all shadow-xl shadow-indigo-500/25 hover:bg-indigo-700 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:pointer-events-none"
                    >
                        Create & Adopt
                    </button>
                </div>
            </div>


        </div>
    );
};

const ThumbnailCanvas: React.FC<{ page: any }> = ({ page }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const renderTaskRef = useRef<any>(null);

    useEffect(() => {
        let isCurrent = true;
        const render = async () => {
            if (!canvasRef.current) return;

            // Cancel any pending render
            if (renderTaskRef.current) {
                renderTaskRef.current.cancel();
                renderTaskRef.current = null;
            }

            const viewport = page.getViewport({ scale: 0.15 });
            const canvas = canvasRef.current;
            const context = canvas.getContext('2d');
            if (!context) return;
            canvas.width = viewport.width;
            canvas.height = viewport.height;

            try {
                renderTaskRef.current = page.render({ canvasContext: context, viewport });
                await renderTaskRef.current.promise;
            } catch (err: any) {
                if (isCurrent && err.name !== 'RenderingCancelledException') {
                    console.error("Thumbnail render error:", err);
                }
            } finally {
                if (isCurrent) {
                    renderTaskRef.current = null;
                }
            }
        };
        render();
        return () => {
            isCurrent = false;
            if (renderTaskRef.current) {
                renderTaskRef.current.cancel();
                renderTaskRef.current = null;
            }
        };
    }, [page]);

    return <canvas ref={canvasRef} className="w-full grayscale group-hover:grayscale-0 transition-all duration-500" />;
};

const PageCanvas: React.FC<{ page: any; scale: number; pdfDoc: any; activeTool: string }> = ({ page, scale, pdfDoc, activeTool }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const annotationLayerRef = useRef<HTMLDivElement>(null);
    const textLayerRef = useRef<HTMLDivElement>(null);
    const renderTaskRef = useRef<any>(null);

    useEffect(() => {
        let isCurrent = true;
        const render = async () => {
            if (!canvasRef.current || !page) return;

            // Cancel any pending render
            if (renderTaskRef.current) {
                renderTaskRef.current.cancel();
                renderTaskRef.current = null;
            }

            const viewport = page.getViewport({ scale });
            const canvas = canvasRef.current;
            const context = canvas.getContext('2d', { willReadFrequently: true });
            if (!context) return;

            canvas.width = viewport.width;
            canvas.height = viewport.height;

            try {
                renderTaskRef.current = page.render({ canvasContext: context, viewport });
                await renderTaskRef.current.promise;

                if (!isCurrent) return;

                // Render Text Layer
                if (textLayerRef.current) {
                    textLayerRef.current.innerHTML = '';
                    textLayerRef.current.style.width = `${viewport.width}px`;
                    textLayerRef.current.style.height = `${viewport.height}px`;

                    const textContent = await page.getTextContent();
                    const textLayer = new pdfjsLib.TextLayer({
                        textContentSource: textContent,
                        container: textLayerRef.current,
                        viewport: viewport,
                    });
                    await textLayer.render();
                }

                if (!isCurrent) return;

                // Render Annotation Layer
                if (annotationLayerRef.current) {
                    annotationLayerRef.current.innerHTML = '';
                    annotationLayerRef.current.style.width = `${viewport.width}px`;
                    annotationLayerRef.current.style.height = `${viewport.height}px`;

                    const [annotations, fieldObjects] = await Promise.all([
                        page.getAnnotations(),
                        pdfDoc?.getFieldObjects?.() || Promise.resolve(null),
                    ]);

                    const annLayer = new pdfjsLib.AnnotationLayer({
                        div: annotationLayerRef.current,
                        viewport: viewport,
                        page: page,
                        accessibilityManager: null,
                        annotationCanvasMap: null,
                        annotationEditorUIManager: null,
                        structTreeLayer: null,
                    });

                    await annLayer.render({
                        viewport: viewport,
                        div: annotationLayerRef.current,
                        annotations,
                        page,
                        renderForms: true,
                        intent: 'display',
                        annotationStorage: pdfDoc?.annotationStorage || null,
                        fieldObjects: fieldObjects || null,
                        linkService: {
                            externalLinkTarget: 2,
                            getDestinationHash: (dest: any) => dest,
                            getAnchorUrl: (anchor: any) => anchor,
                            setHash: () => { },
                            executeNamedAction: () => { },
                            addLinkAttributes: (link: HTMLAnchorElement, url: string, newWindow?: boolean) => {
                                link.href = url;
                                if (newWindow) {
                                    link.target = newWindow ? '_blank' : '';
                                    link.rel = 'noopener noreferrer';
                                }
                            },
                        } as any,
                    } as any);
                }
            } catch (err: any) {
                if (isCurrent && err.name !== 'RenderingCancelledException') {
                    console.error("Page render error:", err);
                }
            } finally {
                if (isCurrent) {
                    renderTaskRef.current = null;
                }
            }
        };
        render();
        return () => {
            isCurrent = false;
            if (renderTaskRef.current) {
                renderTaskRef.current.cancel();
                renderTaskRef.current = null;
            }
        };
    }, [page, scale, pdfDoc]);

    return (
        <>
            <canvas ref={canvasRef} className="block shadow-lg" />
            <div ref={textLayerRef} className="textLayer absolute inset-0 pointer-events-none" />
            <div
                ref={annotationLayerRef}
                className={`annotationLayer absolute inset-0 ${activeTool !== 'select' ? 'pointer-events-none' : ''}`}
            />
        </>
    );
};
