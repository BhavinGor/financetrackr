import React from 'react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/Card';

interface SpendingChartProps {
    data: any[];
    title?: string;
}

const compact = (v: number) => (v >= 1000 ? `₹${+(v / 1000).toFixed(1)}k` : `₹${v}`);

export const SpendingChart = ({ data, title = 'Spending trend' }: SpendingChartProps) => {
    const total = data.reduce((s, d) => s + (d.spent || 0), 0);
    return (
        <Card className="col-span-1 lg:col-span-2 flex flex-col">
            <CardHeader className="flex items-end justify-between gap-4">
                <CardTitle>{title}</CardTitle>
                <span className="text-sm text-[var(--muted)] pb-0.5">₹{total.toLocaleString('en-IN', { maximumFractionDigits: 0 })} in this period</span>
            </CardHeader>
            <CardContent className="flex-1 min-h-[300px] pt-4">
                {total === 0 ? (
                    <div className="h-full grid place-items-center text-sm text-[var(--muted)]">No spending recorded in this period.</div>
                ) : (
                    <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                            <CartesianGrid vertical={false} stroke="#eceff3" />
                            <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#646b78', fontSize: 13 }} dy={8} interval="preserveStartEnd" minTickGap={24} />
                            <YAxis axisLine={false} tickLine={false} tick={{ fill: '#646b78', fontSize: 13 }} tickFormatter={compact} tickCount={5} width={56} />
                            <Tooltip
                                cursor={{ stroke: '#b3b9c4', strokeDasharray: '3 3' }}
                                contentStyle={{ backgroundColor: '#fff', borderRadius: 8, border: '1px solid #e3e6eb', boxShadow: '0 12px 40px -12px rgba(0,0,0,0.28)', fontSize: 13 }}
                                itemStyle={{ color: '#0f1115', fontWeight: 500 }}
                                labelStyle={{ color: '#646b78', marginBottom: 4 }}
                                formatter={(value: number) => [`₹${value.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`, 'Spent']}
                            />
                            <Line type="linear" dataKey="spent" stroke="#1c7c54" strokeWidth={2.5} dot={false} activeDot={{ r: 5, strokeWidth: 0, fill: '#1c7c54' }} isAnimationActive animationDuration={900} />
                        </LineChart>
                    </ResponsiveContainer>
                )}
            </CardContent>
        </Card>
    );
};
