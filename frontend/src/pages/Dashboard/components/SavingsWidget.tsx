import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/Card';

// Goals are managed on the Savings screen; none are tracked here yet.
const SAVINGS_GOALS: { id: string; name: string; current: number; target: number }[] = [];

export const SavingsWidget = () => {
    return (
        <Card>
            <CardHeader>
                <CardTitle>Savings goals</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
                {SAVINGS_GOALS.length > 0 ? (
                    SAVINGS_GOALS.map((goal) => {
                        const percentage = Math.round((goal.current / goal.target) * 100);
                        return (
                            <div key={goal.id}>
                                <div className="flex justify-between items-baseline mb-1.5 text-sm">
                                    <span>{goal.name}</span>
                                    <span className="text-[var(--muted)] tabular-nums">{percentage}%</span>
                                </div>
                                <div className="h-2 w-full bg-[var(--raised)] rounded-full overflow-hidden">
                                    <div className="h-full rounded-full bg-[var(--data)] transition-[width] duration-1000 ease-out" style={{ width: `${percentage}%` }} />
                                </div>
                                <div className="flex justify-between mt-1.5 text-[13px] text-[var(--muted)] tabular-nums">
                                    <span>₹{goal.current.toLocaleString('en-IN', { maximumFractionDigits: 0 })} saved</span>
                                    <span>of ₹{goal.target.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
                                </div>
                            </div>
                        );
                    })
                ) : (
                    <div className="py-4">
                        <p className="text-sm">No goals yet</p>
                        <p className="text-[13px] text-[var(--muted)] mt-1">Name a target on the Savings screen and its progress shows up here.</p>
                    </div>
                )}
            </CardContent>
        </Card>
    );
};
