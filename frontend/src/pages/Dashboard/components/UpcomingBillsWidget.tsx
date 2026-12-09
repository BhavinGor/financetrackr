import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/Card';

// Recurring bills are not detected yet; the frame stays so the space is honest.
const UPCOMING_BILLS: { id: string; name: string; date: string; amount: number; status: 'due' | 'upcoming' }[] = [];

export const UpcomingBillsWidget = () => {
    return (
        <Card className="h-full">
            <CardHeader>
                <CardTitle>Upcoming bills</CardTitle>
            </CardHeader>
            <CardContent>
                {UPCOMING_BILLS.length > 0 ? (
                    <ul className="divide-y divide-[var(--line)]">
                        {UPCOMING_BILLS.map((bill) => (
                            <li key={bill.id} className="flex items-center justify-between gap-3 py-3 first:pt-0">
                                <div className="min-w-0">
                                    <p className="text-sm truncate">{bill.name}</p>
                                    <p className={`text-[13px] ${bill.status === 'due' ? 'text-[var(--negative)]' : 'text-[var(--muted)]'}`}>{bill.date}</p>
                                </div>
                                <p className="text-sm tabular-nums">₹{bill.amount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</p>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <div className="py-4">
                        <p className="text-sm">Nothing due</p>
                        <p className="text-[13px] text-[var(--muted)] mt-1">Bills and subscriptions will be listed here, with the date each falls due.</p>
                    </div>
                )}
            </CardContent>
        </Card>
    );
};
