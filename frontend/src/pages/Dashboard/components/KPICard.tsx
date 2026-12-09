import React from 'react';

interface KPICardProps {
    title: string;
    value: number;
    icon?: React.ReactNode;
    trend?: string;
    trendUp?: boolean;
    isCurrency?: boolean;
    subValue?: string;
    className?: string;
}

/** One figure in the overview strip: a label, the number as type, one line of context. */
export const KPICard = ({ title, value, trend, trendUp, isCurrency = true, subValue, className = '' }: KPICardProps) => {
    const zero = value === 0;
    return (
        <div className={`px-6 py-5 ${className}`}>
            <p className="text-sm text-[var(--muted)]">{title}</p>
            <p className={`figure text-[34px] leading-[1.15] mt-1.5 ${zero ? 'text-[var(--muted)]' : 'text-[var(--text)]'}`}>
                {isCurrency ? `${value < 0 ? '−' : ''}₹${Math.abs(value).toLocaleString('en-IN', { maximumFractionDigits: 0 })}` : value}
            </p>
            {(trend || subValue) && (
                <p className="mt-1.5 text-[13px] text-[var(--muted)]">
                    {trend && (
                        <span className={trendUp === undefined ? '' : trendUp ? 'text-[var(--positive)]' : 'text-[var(--negative)]'}>
                            {trend}
                        </span>
                    )}
                    {trend && subValue && <span> · </span>}
                    {subValue}
                </p>
            )}
        </div>
    );
};
