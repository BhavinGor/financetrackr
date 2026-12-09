import React, { useState, useRef, useEffect } from 'react';
import { ZoomIn, ZoomOut, Maximize2, Minimize2, Move } from 'lucide-react';

interface PDFViewerProps {
    pdfUrl: string;
    initialWidth?: number;
    onWidthChange?: (width: number) => void;
    className?: string;
}

export const PDFViewer = ({ pdfUrl, initialWidth = 500, onWidthChange, className = '' }: PDFViewerProps) => {
    const [width, setWidth] = useState(initialWidth);
    const [isResizing, setIsResizing] = useState(false);
    const [zoom, setZoom] = useState(100);
    const containerRef = useRef<HTMLDivElement>(null);

    // Handle Resize
    useEffect(() => {
        const handleMouseMove = (e: MouseEvent) => {
            if (!isResizing) return;

            const newWidth = Math.max(300, Math.min(1000, e.clientX));
            setWidth(newWidth);
            if (onWidthChange) onWidthChange(newWidth);
        };

        const handleMouseUp = () => {
            setIsResizing(false);
            document.body.style.cursor = 'default';
            document.body.style.userSelect = 'auto'; // Re-enable selection
        };

        if (isResizing) {
            document.addEventListener('mousemove', handleMouseMove);
            document.addEventListener('mouseup', handleMouseUp);
            document.body.style.cursor = 'col-resize';
            document.body.style.userSelect = 'none'; // Prevent selection during drag
        }

        return () => {
            document.removeEventListener('mousemove', handleMouseMove);
            document.removeEventListener('mouseup', handleMouseUp);
        };
    }, [isResizing, onWidthChange]);

    const toggleZoom = (delta: number) => {
        setZoom(prev => Math.max(50, Math.min(200, prev + delta)));
    };

    return (
        <div
            ref={containerRef}
            className={`relative flex flex-col bg-[var(--raised)] h-full transition-all ${className}`}
            style={{ width: `${width}px`, minWidth: '300px' }}
        >
            {/* Header Toolbar */}
            <div className="flex items-center justify-between px-4 py-2 bg-white border-b border-[var(--line)] text-[var(--text)]">
                <span className="text-sm font-medium">Document preview</span>
                <div className="flex items-center gap-2">
                    <button onClick={() => toggleZoom(-10)} className="p-1.5 hover:bg-[var(--raised)] rounded transition-colors focus-ring" title="Zoom out" aria-label="Zoom out">
                        <ZoomOut size={16} />
                    </button>
                    <span className="text-[13px] w-10 text-center tabular-nums">{zoom}%</span>
                    <button onClick={() => toggleZoom(10)} className="p-1.5 hover:bg-[var(--raised)] rounded transition-colors focus-ring" title="Zoom in" aria-label="Zoom in">
                        <ZoomIn size={16} />
                    </button>
                </div>
            </div>

            {/* PDF Content */}
            <div className="flex-1 overflow-auto bg-[var(--raised)] p-4 flex justify-center">
                <div
                    className="bg-white transition-transform origin-top"
                    style={{
                        transform: `scale(${zoom / 100})`,
                        width: '100%',
                        height: '100%',
                        minHeight: '800px'
                    }}
                >
                    <iframe
                        src={pdfUrl}
                        className="w-full h-full border-none"
                        title="PDF Preview"
                    />
                </div>
            </div>

            {/* Resize Handle */}
            <div
                className="absolute right-0 top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-[var(--ink)] transition-colors bg-[var(--line)] z-10 flex items-center justify-center group"
                onMouseDown={(e) => {
                    e.preventDefault();
                    setIsResizing(true);
                }}
            >
                <div className="h-8 w-1 rounded-full bg-[var(--muted)] group-hover:bg-white" />
            </div>
        </div>
    );
};
