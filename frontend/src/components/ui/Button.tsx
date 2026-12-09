import React from 'react';
import { Loader2 } from 'lucide-react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
    size?: 'sm' | 'md' | 'lg';
    isLoading?: boolean;
    leftIcon?: React.ReactNode;
    rightIcon?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
    ({ className = '', variant = 'primary', size = 'md', isLoading, leftIcon, rightIcon, children, disabled, ...props }, ref) => {

        const baseStyles = 'inline-flex items-center justify-center font-medium rounded-md transition-[background-color,color,transform] duration-150 active:scale-[0.98] focus-ring disabled:opacity-50 disabled:cursor-not-allowed select-none';

        const variants = {
            primary: 'bg-[var(--ink)] hover:bg-black text-white',
            secondary: 'bg-[var(--raised)] hover:bg-[#e2e6ec] text-[var(--text)]',
            outline: 'bg-transparent hover:bg-[var(--raised)] text-[var(--text)] border border-[var(--control)]',
            ghost: 'bg-transparent hover:bg-[var(--raised)] text-[var(--muted)] hover:text-[var(--text)]',
            danger: 'bg-transparent hover:bg-[#fdecea] text-[var(--negative)]',
        };

        const sizes = {
            sm: 'h-8 px-3 text-[13px] gap-1.5',
            md: 'h-9 px-4 text-sm gap-2',
            lg: 'h-11 px-6 text-base gap-2.5',
        };

        return (
            <button
                ref={ref}
                className={`${baseStyles} ${variants[variant]} ${sizes[size]} ${className}`}
                disabled={disabled || isLoading}
                {...props}
            >
                {isLoading && <Loader2 className="animate-spin" size={size === 'sm' ? 14 : 18} />}
                {!isLoading && leftIcon}
                <span>{children}</span>
                {!isLoading && rightIcon}
            </button>
        );
    }
);

Button.displayName = 'Button';
