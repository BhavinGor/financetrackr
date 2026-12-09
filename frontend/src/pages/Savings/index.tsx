import React, { useState } from 'react';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Investment, InvestmentType, Budget } from '../../types/index';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Modal } from '../../components/ui/Modal';
import { Plus, Edit2, Trash2, ChevronRight } from 'lucide-react';
import { PieChart as RePieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import { useTransactionStore } from '../../stores/transactionStore';
import { useBudgetStore } from '../../stores/budgetStore';
import { useAccountStore } from '../../stores/accountStore';

// One hue stepped from the data green to neutral greys, not a rainbow.
const COLORS = ['#1c7c54', '#141414', '#5f6775', '#5aa585', '#8a93a3', '#3d424c', '#a9742b', '#7a5bb0'];

// Whole rupees everywhere; paise on a portfolio screen are noise.
interface Holding { key: string; name: string; type: string; purchases: Investment[] }

const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

export const SavingsPage = () => {
    const { investments, updateTransaction, deleteTransaction } = useTransactionStore();
    const { budgets } = useBudgetStore();
    const accounts = useAccountStore(s => s.accounts);
    const [showAddForm, setShowAddForm] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [deleteId, setDeleteId] = useState<string | null>(null);

    // Form State
    const [name, setName] = useState('');
    const [type, setType] = useState<InvestmentType>(InvestmentType.INDIAN_STOCK);
    const [invested, setInvested] = useState('');
    const [current, setCurrent] = useState('');
    const [quantity, setQuantity] = useState('');
    const [accountId, setAccountId] = useState('');
    const [date, setDate] = useState(new Date().toISOString().split('T')[0]);

    const handleAddSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const invData: Investment = {
            id: editingId || `inv_${Date.now()}`,
            name,
            type,
            investedAmount: parseFloat(invested),
            currentValue: parseFloat(current),
            quantity: quantity ? parseFloat(quantity) : undefined,
            date
        };

        if (editingId) {
            updateTransaction({
                id: invData.id,
                date: invData.date,
                amount: invData.investedAmount,
                type: 'Expense' as any,
                category: 'Investment',
                description: `Investment in ${invData.name}`,
                accountId,
                metadata: {
                    investmentType: invData.type,
                    assetName: invData.name,
                    quantity: invData.quantity,
                    currentValue: invData.currentValue,
                    pricePerUnit: invData.quantity ? invData.investedAmount / invData.quantity : undefined,
                },
            });
        } else {
            useTransactionStore.getState().addInvestment(invData, accountId);
        }
        resetForm();
    };

    const resetForm = () => {
        setShowAddForm(false);
        setEditingId(null);
        setName('');
        setInvested('');
        setCurrent('');
        setQuantity('');
        setAccountId('');
        setDate(new Date().toISOString().split('T')[0]);
    };

    const handleEditClick = (inv: Investment) => {
        setEditingId(inv.id);
        setName(inv.name);
        setType(inv.type);
        setInvested(inv.investedAmount.toString());
        setCurrent(inv.currentValue.toString());
        setQuantity(inv.quantity?.toString() || '');
        setAccountId(inv.accountId || '');
        setDate(inv.date);
        setShowAddForm(true);
    };

    // Calculations
    const totalInvested = investments.reduce((sum, inv) => sum + inv.investedAmount, 0);
    const totalCurrent = investments.reduce((sum, inv) => sum + inv.currentValue, 0);
    const totalProfit = totalCurrent - totalInvested;
    const profitPercentage = totalInvested > 0 ? (totalProfit / totalInvested) * 100 : 0;

    const savingsBudget = budgets.find(b => b.category === 'Savings');
    const savingsTarget = savingsBudget?.limit || 0;
    // The target is monthly, so progress is what went into investments this month, not the whole portfolio.
    const thisMonth = new Date().toISOString().slice(0, 7);
    const savedThisMonth = investments.filter(i => i.date.startsWith(thisMonth)).reduce((sum, i) => sum + i.investedAmount, 0);

    // Holdings: one row per asset, with its individual purchases underneath.
    const holdingMap = new Map<string, Holding>();
    investments.forEach(inv => {
        const key = `${inv.type}|${inv.name}`;
        const h = holdingMap.get(key) ?? { key, name: inv.name, type: inv.type, purchases: [] };
        h.purchases.push(inv);
        holdingMap.set(key, h);
    });
    const holdings = Array.from(holdingMap.values())
        .sort((a, b) => b.purchases.reduce((t, i) => t + i.currentValue, 0) - a.purchases.reduce((t, i) => t + i.currentValue, 0));
    const [expanded, setExpanded] = useState<Set<string>>(new Set());
    const toggle = (key: string) => setExpanded(prev => { const n = new Set(prev); n.has(key) ? n.delete(key) : n.add(key); return n; });

    // Chart Data
    const typeDataMap = investments.reduce((acc, curr) => {
        acc[curr.type] = (acc[curr.type] || 0) + curr.currentValue;
        return acc;
    }, {} as Record<string, number>);

    const pieData = Object.keys(typeDataMap).map(key => ({
        name: key,
        value: typeDataMap[key]
    }));

    const iconBtn = 'p-2 text-[var(--muted)] hover:bg-[var(--raised)] rounded-md focus-ring';

    return (
        <div className="space-y-10 animate-in pb-10">
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-end gap-4">
                <div>
                    <h1 className="page-title">Savings and investments</h1>
                    <p className="page-sub">Portfolio performance and savings goal.</p>
                </div>
                <Button onClick={() => setShowAddForm(true)} leftIcon={<Plus size={16} />}>
                    Add investment
                </Button>
            </div>

            {/* Savings goal progress */}
            {savingsTarget > 0 && (
                <div className="bg-[var(--soot)] text-white p-6 sm:p-8 rounded-lg">
                    <p className="text-sm text-white/60">Monthly savings target</p>
                    <p className="figure text-5xl mt-1">{inr(savingsTarget)}</p>
                    <div
                        className="w-full bg-white/15 rounded-full h-1.5 mt-8 mb-3 overflow-hidden"
                        role="progressbar"
                        aria-label="Savings target achieved"
                        aria-valuenow={Math.round(Math.min(100, (savedThisMonth / savingsTarget) * 100))}
                        aria-valuemin={0}
                        aria-valuemax={100}
                    >
                        <div
                            className="bg-[var(--lime)] h-full rounded-full transition-[width] duration-700"
                            style={{ width: `${Math.min(100, (savedThisMonth / savingsTarget) * 100)}%` }}
                        />
                    </div>
                    <div className="flex justify-between text-sm text-white/70">
                        <span>Saved this month {inr(savedThisMonth)}</span>
                        <span>{((savedThisMonth / savingsTarget) * 100).toFixed(1)}% achieved</span>
                    </div>
                </div>
            )}

            {/* Totals */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 stagger">
                <div>
                    <p className="text-sm text-[var(--muted)]">Total invested</p>
                    <p className={`figure text-4xl mt-1 ${totalInvested === 0 ? 'text-[var(--muted)]' : ''}`}>{inr(totalInvested)}</p>
                </div>
                <div>
                    <p className="text-sm text-[var(--muted)]">Current value</p>
                    <p className={`figure text-4xl mt-1 ${totalCurrent === 0 ? 'text-[var(--muted)]' : 'text-data'}`}>{inr(totalCurrent)}</p>
                </div>
                <div>
                    <p className="text-sm text-[var(--muted)]">Profit or loss</p>
                    <p className="mt-1 flex items-baseline gap-2 flex-wrap">
                        <span className={`figure text-4xl ${totalProfit === 0 ? 'text-[var(--muted)]' : totalProfit > 0 ? 'text-[var(--positive)]' : 'text-[var(--negative)]'}`}>
                            {totalProfit > 0 ? '+' : totalProfit < 0 ? '-' : ''}{inr(Math.abs(totalProfit))}
                        </span>
                        <span className={`text-sm ${profitPercentage === 0 ? 'text-[var(--muted)]' : profitPercentage > 0 ? 'text-[var(--positive)]' : 'text-[var(--negative)]'}`}>
                            {profitPercentage.toFixed(2)}%
                        </span>
                    </p>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Holdings table */}
                <Card className="lg:col-span-2">
                    <CardHeader><CardTitle>Portfolio holdings</CardTitle></CardHeader>
                    <CardContent className="p-0 overflow-x-auto pt-3">
                        <table className="w-full text-sm text-left">
                            <thead className="bg-[var(--ground)] text-[var(--muted)] font-normal">
                                <tr>
                                    <th className="px-4 py-3 font-normal min-w-[8rem]">Name</th>
                                    <th className="px-4 py-3 font-normal whitespace-nowrap">Type</th>
                                    <th className="px-4 py-3 font-normal text-right">Invested</th>
                                    <th className="px-4 py-3 font-normal text-right">Current</th>
                                    <th className="px-4 py-3 font-normal text-right"><span className="sr-only">Actions</span></th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[var(--line)]">
                                {investments.length === 0 ? (
                                    <tr><td colSpan={5} className="p-8 text-center text-[var(--muted)]">No investments yet. Add one to see your portfolio here.</td></tr>
                                ) : (
                                    holdings.map(h => {
                                        const invested = h.purchases.reduce((t, i) => t + i.investedAmount, 0);
                                        const current = h.purchases.reduce((t, i) => t + i.currentValue, 0);
                                        const single = h.purchases.length === 1;
                                        const open = expanded.has(h.key);
                                        const pl = invested > 0 ? ((current - invested) / invested) * 100 : 0;
                                        const row = (inv: Investment, nested: boolean) => (
                                            <tr key={inv.id} className={`hover:bg-[var(--ground)] transition-colors ${nested ? 'bg-[var(--ground)]/60' : ''}`}>
                                                <td className={`py-3 text-[var(--text)] ${nested ? 'pl-10 pr-6 text-[var(--muted)]' : 'px-4 font-medium'}`}>{nested ? inr(inv.investedAmount) + ' on ' + inv.date : inv.name}</td>
                                                <td className="px-4 py-3 text-[var(--muted)] whitespace-nowrap">{nested ? '' : inv.type}</td>
                                                <td className="px-4 py-3 text-right tabular-nums">{inr(inv.investedAmount)}</td>
                                                <td className="px-4 py-3 text-right tabular-nums">{inr(inv.currentValue)}</td>
                                                <td className="px-4 py-1 text-right whitespace-nowrap">
                                                    <button onClick={() => handleEditClick(inv)} aria-label={`Edit ${inv.name}${nested ? ' ' + inv.date : ''}`} className={`${iconBtn} hover:text-[var(--text)]`}><Edit2 size={16} /></button>
                                                    <button onClick={() => setDeleteId(inv.id)} aria-label={`Delete ${inv.name}${nested ? ' ' + inv.date : ''}`} className={`${iconBtn} hover:text-[var(--negative)]`}><Trash2 size={16} /></button>
                                                </td>
                                            </tr>
                                        );
                                        if (single) return row(h.purchases[0], false);
                                        return (
                                            <React.Fragment key={h.key}>
                                                <tr className="hover:bg-[var(--ground)] transition-colors">
                                                    <td className="px-4 py-3 font-medium text-[var(--text)]">
                                                        <button onClick={() => toggle(h.key)} aria-expanded={open} className="flex items-center gap-2 focus-ring rounded text-left">
                                                            <ChevronRight size={16} className={`shrink-0 text-[var(--muted)] transition-transform ${open ? 'rotate-90' : ''}`} />
                                                            <span className="flex flex-col">
                                                                <span>{h.name}</span>
                                                                <span className="text-xs font-normal text-[var(--muted)] whitespace-nowrap">{h.purchases.length} purchases</span>
                                                            </span>
                                                        </button>
                                                    </td>
                                                    <td className="px-4 py-3 text-[var(--muted)] whitespace-nowrap">{h.type}</td>
                                                    <td className="px-4 py-3 text-right tabular-nums">{inr(invested)}</td>
                                                    <td className="px-4 py-3 text-right tabular-nums">
                                                        {inr(current)}
                                                        <span className={`ml-2 text-xs ${pl >= 0 ? 'text-[var(--positive)]' : 'text-[var(--negative)]'}`}>{pl >= 0 ? '+' : ''}{pl.toFixed(1)}%</span>
                                                    </td>
                                                    <td />
                                                </tr>
                                                {open && [...h.purchases].sort((x, y) => y.date.localeCompare(x.date)).map(inv => row(inv, true))}
                                            </React.Fragment>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </CardContent>
                </Card>

                {/* Allocation chart */}
                <Card>
                    <CardHeader><CardTitle>Asset allocation</CardTitle></CardHeader>
                    <CardContent className="h-[300px]">
                        {pieData.length === 0 ? (
                            <p className="text-sm text-[var(--muted)] pt-8 text-center">Allocation appears once you add investments.</p>
                        ) : (
                        <ResponsiveContainer width="100%" height="100%">
                            <RePieChart>
                                <Pie data={pieData} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={2} dataKey="value" stroke="none">
                                    {pieData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                    ))}
                                </Pie>
                                <Tooltip formatter={(value: number) => inr(value)} />
                                <Legend verticalAlign="bottom" height={36} iconType="circle" wrapperStyle={{ fontSize: 13 }} />
                            </RePieChart>
                        </ResponsiveContainer>
                        )}
                    </CardContent>
                </Card>
            </div>

            {/* Add Investment Modal */}
            <Modal isOpen={showAddForm} onClose={resetForm} title={editingId ? "Edit investment" : "Add investment"}>
                <form onSubmit={handleAddSubmit} className="space-y-4">
                    <Input label="Name" placeholder="e.g. Apple Inc." value={name} onChange={e => setName(e.target.value)} />
                    <Select label="Type" value={type} onChange={e => setType(e.target.value as InvestmentType)}>
                        {Object.values(InvestmentType).map(t => <option key={t} value={t}>{t}</option>)}
                    </Select>
                    <Select label="Paid from (optional)" placeholder="No account" value={accountId} onChange={e => setAccountId(e.target.value)}>
                        {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                    </Select>
                    <div className="flex flex-col sm:flex-row gap-4">
                        <Input label="Invested amount (₹)" type="number" containerClassName="flex-1" value={invested} onChange={e => setInvested(e.target.value)} />
                        <Input label="Current value (₹)" type="number" containerClassName="flex-1" value={current} onChange={e => setCurrent(e.target.value)} />
                    </div>
                    <div className="flex flex-col sm:flex-row gap-4">
                        <Input label="Quantity (optional)" type="number" containerClassName="flex-1" value={quantity} onChange={e => setQuantity(e.target.value)} />
                        <Input label="Date" type="date" containerClassName="flex-1" value={date} onChange={e => setDate(e.target.value)} />
                    </div>
                    <div className="flex justify-end gap-3 mt-6">
                        <Button variant="secondary" onClick={resetForm}>Cancel</Button>
                        <Button type="submit" variant="primary">Save</Button>
                    </div>
                </form>
            </Modal>

            <ConfirmDialog
                isOpen={!!deleteId}
                onClose={() => setDeleteId(null)}
                onConfirm={() => {
                    if (deleteId) {
                        deleteTransaction(deleteId);
                        setDeleteId(null);
                    }
                }}
                title="Delete investment"
                message="Are you sure you want to delete this investment? This action cannot be undone."
            />
        </div>
    );
};
