import React, { useState } from 'react';
import { Budget } from '../../types/index';
import { Card, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Plus, Edit2, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { useBudgetStore, calculateBudgetSpent } from '../../stores/budgetStore';
import { useTransactionStore } from '../../stores/transactionStore';

export const BudgetPage = () => {
    const { budgets, saveBudgets } = useBudgetStore();
    const transactions = useTransactionStore(s => s.transactions);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingBudget, setEditingBudget] = useState<Partial<Budget> | null>(null);
    const [isEditing, setIsEditing] = useState(false);
    const [deleteCategory, setDeleteCategory] = useState<string | null>(null);
    const [formError, setFormError] = useState('');

    // Spending is derived from the live transaction list so a new budget, or a
    // new expense, shows up straight away instead of after the next reload.
    const rows = budgets.map(b => ({ ...b, spent: calculateBudgetSpent(b.category as string, transactions) }));

    const openNew = () => { setEditingBudget({}); setIsEditing(false); setFormError(''); setIsModalOpen(true); };
    const openEdit = (b: Budget) => { setEditingBudget({ category: b.category, limit: b.limit }); setIsEditing(true); setFormError(''); setIsModalOpen(true); };

    const handleSaveBudget = async () => {
        if (!editingBudget?.category) { setFormError('Pick a category.'); return; }
        if (!editingBudget.limit || !(editingBudget.limit > 0)) { setFormError('Enter a monthly limit above 0.'); return; }

        const exists = budgets.some(b => b.category === editingBudget.category);
        const next = exists
            ? budgets.map(b => b.category === editingBudget.category ? { ...b, limit: editingBudget.limit! } : b)
            : [...budgets, { category: editingBudget.category!, limit: editingBudget.limit!, spent: 0, period: 'monthly' as const }];

        await saveBudgets(next);
        setIsModalOpen(false);
    };

    const categories = ['Food', 'Groceries', 'Shopping', 'Transport', 'Fuel', 'Utilities', 'Bills', 'Rent', 'Insurance', 'Entertainment', 'Health', 'Education'];

    return (
        <div className="space-y-10 animate-in max-w-4xl mx-auto">
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-end gap-4">
                <div>
                    <h1 className="page-title">Budgets</h1>
                    <p className="page-sub">Set monthly limits and see how spending compares.</p>
                </div>
                <Button variant="primary" leftIcon={<Plus size={16} />} onClick={openNew}>
                    Create budget
                </Button>
            </div>

            {rows.length === 0 && (
                <p className="text-sm text-[var(--muted)]">No budgets yet. Create one to set a monthly limit for a category.</p>
            )}

            <div className="space-y-4 stagger">
                {rows.map((budget) => {
                    const rawPercent = Math.round((budget.spent / budget.limit) * 100);
                    const percent = Math.min(100, rawPercent);
                    const isOver = budget.spent > budget.limit;

                    return (
                        <Card key={budget.category}>
                            <CardContent className="p-6">
                                <div className="flex justify-between items-end gap-4">
                                    <div>
                                        <h3 className="font-medium text-[var(--text)]">{budget.category}</h3>
                                        <p className="text-sm text-[var(--muted)]">Monthly budget</p>
                                        <div className="flex gap-1 -ml-2 mt-2">
                                            <button onClick={() => openEdit(budget)} aria-label={`Edit ${budget.category} budget`} className="p-2 text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--raised)] rounded-md focus-ring">
                                                <Edit2 size={16} />
                                            </button>
                                            <button onClick={() => setDeleteCategory(budget.category as string)} aria-label={`Delete ${budget.category} budget`} className="p-2 text-[var(--muted)] hover:text-[var(--negative)] hover:bg-[var(--raised)] rounded-md focus-ring">
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    </div>
                                    <p className="figure text-2xl text-right">
                                        <span className={budget.spent === 0 ? 'text-[var(--muted)]' : ''}>₹{budget.spent.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
                                        <span className="text-[var(--muted)] text-sm font-sans"> of ₹{budget.limit.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
                                    </p>
                                </div>

                                <div
                                    className="h-1.5 w-full bg-[var(--raised)] rounded-full overflow-hidden mt-5"
                                    role="progressbar"
                                    aria-label={`${budget.category} budget used`}
                                    aria-valuenow={percent}
                                    aria-valuemin={0}
                                    aria-valuemax={100}
                                >
                                    <div
                                        className={`h-full rounded-full transition-[width] duration-700 ${isOver ? 'bg-[var(--negative)]' : 'bg-data'}`}
                                        style={{ width: `${percent}%` }}
                                    />
                                </div>
                                <div className="flex justify-between mt-2 text-[13px]">
                                    <span className="text-[var(--muted)]">{rawPercent}% used</span>
                                    <span className={isOver ? 'text-[var(--negative)]' : 'text-[var(--muted)]'}>{isOver ? `Over by ₹${(budget.spent - budget.limit).toLocaleString('en-IN', { maximumFractionDigits: 0 })}` : `₹${(budget.limit - budget.spent).toLocaleString('en-IN', { maximumFractionDigits: 0 })} left`}</span>
                                </div>
                            </CardContent>
                        </Card>
                    );
                })}
            </div>

            <Modal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                title={isEditing ? 'Edit budget' : 'Set budget'}
            >
                <div className="space-y-4">
                    <Select
                        label="Category"
                        placeholder="Select a category"
                        value={editingBudget?.category || ''}
                        disabled={isEditing}
                        onChange={e => setEditingBudget({ ...editingBudget, category: e.target.value })}
                    >
                        {categories.map(c => <option key={c} value={c}>{c}</option>)}
                    </Select>
                    <Input
                        label="Monthly limit"
                        type="number"
                        value={editingBudget?.limit || ''}
                        onChange={e => setEditingBudget({ ...editingBudget, limit: parseFloat(e.target.value) })}
                        placeholder="5000"
                    />
                    {formError && <p role="alert" className="text-sm text-[var(--negative)]">{formError}</p>}
                    <div className="flex justify-end gap-2 mt-6">
                        <Button variant="secondary" onClick={() => setIsModalOpen(false)}>Cancel</Button>
                        <Button variant="primary" onClick={handleSaveBudget}>Save budget</Button>
                    </div>
                </div>
            </Modal>

            <ConfirmDialog
                isOpen={!!deleteCategory}
                onClose={() => setDeleteCategory(null)}
                onConfirm={async () => {
                    if (deleteCategory) await saveBudgets(budgets.filter(b => b.category !== deleteCategory));
                    setDeleteCategory(null);
                }}
                title="Delete budget"
                message={`Remove the ${deleteCategory ?? ''} budget? Your transactions are not affected.`}
                variant="danger"
            />
        </div>
    );
};
