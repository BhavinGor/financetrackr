import React from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/Card';

interface IncomeExpenseChartProps {
    data: any[];
    title?: string;
}

const compact = (v: number) => (v >= 1000 ? `₹${+(v / 1000).toFixed(0)}k` : `₹${v}`);

export const IncomeExpenseChart = ({ data, title = 'Income and expenses' }: IncomeExpenseChartProps) => {
    return (
        <Card className="col-span-1 lg:col-span-2 flex flex-col">
            <CardHeader className="flex items-end justify-between gap-4">
                <CardTitle>{title}</CardTitle>
                <div className="flex items-center gap-4 text-[13px] text-[var(--muted)] pb-0.5">
                    <span className="flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-sm bg-[#cfd4dc]" />Income</span>
                    <span className="flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-sm bg-[var(--data)]" />Expenses</span>
                </div>
            </CardHeader>
            <CardContent className="flex-1 min-h-[300px] pt-4">
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data} barGap={4} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                        <CartesianGrid vertical={false} stroke="#eceff3" />
                        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#646b78', fontSize: 13 }} dy={8} />
                        <YAxis axisLine={false} tickLine={false} tick={{ fill: '#646b78', fontSize: 13 }} tickFormatter={compact} tickCount={5} width={56} />
                        <Tooltip
                            cursor={{ fill: '#f2f4f7' }}
                            contentStyle={{ backgroundColor: '#fff', borderRadius: 8, border: '1px solid #e3e6eb', boxShadow: '0 12px 40px -12px rgba(0,0,0,0.28)', fontSize: 13 }}
                            itemStyle={{ fontWeight: 500 }}
                            formatter={(value: number, name: string) => [`₹${value.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`, name]}
                        />
                        <Bar dataKey="income" name="Income" fill="#cfd4dc" radius={[3, 3, 0, 0]} barSize={18} />
                        <Bar dataKey="expense" name="Expenses" fill="#1c7c54" radius={[3, 3, 0, 0]} barSize={18} />
                    </BarChart>
                </ResponsiveContainer>
            </CardContent>
        </Card>
    );
};
