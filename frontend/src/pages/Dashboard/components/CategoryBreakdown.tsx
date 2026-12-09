import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/Card';

interface CategoryBreakdownProps {
    data: any[];
    title?: string;
    totalExpense: number;
}

export const CategoryBreakdown = ({ data, title = 'Where it went', totalExpense }: CategoryBreakdownProps) => {
    const top = data.slice(0, 6);
    const rest = data.slice(6).reduce((s, d) => s + d.value, 0);
    const rows = rest > 0 ? [...top, { name: 'Everything else', value: rest }] : top;
    const max = rows[0]?.value || 1;

    return (
        <Card className="h-full flex flex-col">
            <CardHeader>
                <CardTitle>{title}</CardTitle>
            </CardHeader>
            <CardContent className="flex-1">
                <p className="figure text-[34px] leading-[1.15]">₹{totalExpense.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</p>
                <p className="text-[13px] text-[var(--muted)] mt-1">spent across {data.length} {data.length === 1 ? 'category' : 'categories'}</p>

                {rows.length === 0 ? (
                    <p className="mt-8 text-sm text-[var(--muted)]">Nothing spent in this period.</p>
                ) : (
                    <ul className="mt-6 space-y-4">
                        {rows.map((r, i) => (
                            <li key={r.name}>
                                <div className="flex items-baseline justify-between gap-3 text-sm">
                                    <span className="truncate">{r.name}</span>
                                    <span className="tabular-nums text-[var(--muted)] flex-shrink-0">
                                        <span className="text-[var(--text)]">₹{r.value.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span> · {Math.round((r.value / (totalExpense || 1)) * 100)}%
                                    </span>
                                </div>
                                <div className="mt-1.5 h-1.5 rounded-full bg-[var(--raised)] overflow-hidden">
                                    <div
                                        className={`h-full rounded-full transition-[width] duration-700 ease-out ${i === 0 ? 'bg-[var(--data)]' : 'bg-[#aab1bd]'}`}
                                        style={{ width: `${(r.value / max) * 100}%` }}
                                    />
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </CardContent>
        </Card>
    );
};
