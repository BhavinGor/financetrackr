import React from 'react';

/** FinanceTrackr mark: a rupee sign cut into a lime disc. */
export const Mark = ({ size = 28, className = '' }: { size?: number; className?: string }) => (
    <svg width={size} height={size} viewBox="0 0 32 32" className={className} aria-hidden="true">
        <circle cx="16" cy="16" r="16" fill="#dafa9c" />
        <path
            d="M10.5 9.5h11M10.5 13.5h11M10.5 13.5h4.2a3.4 3.4 0 0 1 0 6.8H12.6l7.4 4.2"
            fill="none"
            stroke="#0f0f0f"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
        />
    </svg>
);

export const Wordmark = ({ className = '' }: { className?: string }) => (
    <span className={`font-display text-[22px] leading-none tracking-[-0.015em] ${className}`}>
        FinanceTrackr
    </span>
);
