import React from 'react';
import { X } from 'lucide-react';

interface BadgeProps {
    children: React.ReactNode;
    variant?: 'primary' | 'secondary' | 'success' | 'warning' | 'danger' | 'info';
    size?: 'sm' | 'md';
    onRemove?: () => void;
    className?: string;
    icon?: React.ReactNode;
}

export const Badge = ({ children, variant = 'primary', size = 'md', onRemove, className = '', icon }: BadgeProps) => {
    const variants = {
        primary: 'bg-[var(--raised)] text-[#3d424c] border-transparent',
        secondary: 'bg-[var(--raised)] text-[#3d424c] border-transparent',
        success: 'bg-[#dcfae5] text-[#04250e] border-transparent',
        warning: 'bg-[#fff4d6] text-[#7a4a05] border-transparent',
        danger: 'bg-[#ffedea] text-[#831c1e] border-transparent',
        info: 'bg-[var(--data-soft)] text-[#14573a] border-transparent',
    };

    const sizes = {
        sm: 'text-[13px] px-2 py-0.5',
        md: 'text-sm px-2.5 py-0.5',
    };

    return (
        <span className={`
      inline-flex items-center gap-1.5 font-medium rounded-full border
      ${variants[variant]}
      ${sizes[size]}
      ${className}
    `}>
            {icon && <span className="flex-shrink-0">{icon}</span>}
            {children}
            {onRemove && (
                <button
                    onClick={(e) => {
                        e.stopPropagation(); // Prevent triggering parent click events
                        onRemove();
                    }}
                    className="ml-1 hover:bg-black/10 rounded-full p-0.5 transition-colors"
                >
                    <X size={12} />
                </button>
            )}
        </span>
    );
};
