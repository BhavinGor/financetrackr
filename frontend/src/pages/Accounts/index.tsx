import React, { useState } from 'react';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Account, AccountType } from '../../types/index';
import { Card, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Plus, Edit2, Trash2 } from 'lucide-react';
import { useAccountStore } from '../../stores/accountStore';
import { generateId } from '../../utils/id';

export const AccountsPage = () => {
    const { accounts, addAccount, updateAccount, deleteAccount } = useAccountStore();
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [formError, setFormError] = useState('');
    const [editingAccount, setEditingAccount] = useState<Partial<Account> | null>(null);
    const [deleteId, setDeleteId] = useState<string | null>(null);

    const totalBalance = accounts.reduce((sum, acc) => sum + acc.balance, 0);

    const handleSave = async () => {
        if (!editingAccount?.name?.trim()) { setFormError('Give the account a name.'); return; }
        if (!Number.isFinite(editingAccount.balance)) { setFormError('Enter the current balance, or 0.'); return; }
        setFormError('');

        if (editingAccount.id) {
            await updateAccount(editingAccount as Account);
        } else {
            const newAcc = {
                ...editingAccount,
                id: generateId('acc'),
                type: editingAccount.type || AccountType.SAVINGS
            } as Account;
            await addAccount(newAcc);
        }
        setIsModalOpen(false);
        setEditingAccount(null);
    };

    const openEdit = (acc: Account) => {
        setEditingAccount(acc);
        setFormError('');
        setIsModalOpen(true);
    };

    const openNew = () => {
        setEditingAccount({ type: AccountType.SAVINGS, balance: 0, currency: 'INR' });
        setFormError('');
        setIsModalOpen(true);
    };

    const typeLabel = (type: string) => {
        switch (type) {
            case AccountType.CREDIT_CARD: return 'Credit card';
            case AccountType.INVESTMENT: return 'Investment';
            case AccountType.WALLET: return 'Wallet or cash';
            case AccountType.CHECKING: return 'Checking account';
            default: return 'Savings account';
        }
    };

    return (
        <div className="space-y-10 animate-in max-w-6xl mx-auto">
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-end gap-4">
                <div>
                    <h1 className="page-title">Accounts</h1>
                    <p className="page-sub">Your bank accounts, credit cards and wallets.</p>
                </div>
                <Button variant="primary" leftIcon={<Plus size={16} />} onClick={openNew}>
                    Add account
                </Button>
            </div>

            <div>
                <p className="text-sm text-[var(--muted)]">Total balance across {accounts.length} {accounts.length === 1 ? 'account' : 'accounts'}</p>
                <p className="figure text-5xl sm:text-6xl mt-1 text-[var(--text)]">₹{totalBalance.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</p>
            </div>

            {accounts.length === 0 && (
                <p className="text-sm text-[var(--muted)]">No accounts yet. Add one to start tracking balances.</p>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 stagger">
                {accounts.map(acc => (
                    <Card key={acc.id}>
                        <CardContent className="p-6">
                            <div className="flex justify-between items-start gap-3">
                                <div className="min-w-0">
                                    <h3 className="font-medium text-[var(--text)] truncate">{acc.name}</h3>
                                    <p className="text-sm text-[var(--muted)]">{typeLabel(acc.type)}</p>
                                </div>
                                <div className="flex gap-1 -mr-2 -mt-2 shrink-0">
                                    <button onClick={() => openEdit(acc)} aria-label={`Edit ${acc.name}`} className="p-2 text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--raised)] rounded-md focus-ring">
                                        <Edit2 size={16} />
                                    </button>
                                    <button onClick={() => setDeleteId(acc.id)} aria-label={`Delete ${acc.name}`} className="p-2 text-[var(--muted)] hover:text-[var(--negative)] hover:bg-[var(--raised)] rounded-md focus-ring">
                                        <Trash2 size={16} />
                                    </button>
                                </div>
                            </div>
                            <p className={`figure text-3xl mt-6 ${acc.balance === 0 ? 'text-[var(--muted)]' : 'text-[var(--text)]'}`}>₹{acc.balance.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</p>
                        </CardContent>
                    </Card>
                ))}
            </div>

            <Modal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                title={editingAccount?.id ? 'Edit account' : 'Add new account'}
            >
                <div className="space-y-4">
                    <Input
                        label="Account name"
                        value={editingAccount?.name || ''}
                        onChange={e => setEditingAccount({ ...editingAccount, name: e.target.value })}
                        placeholder="e.g. HDFC Savings"
                    />
                    <Select
                        label="Account type"
                        value={editingAccount?.type}
                        onChange={e => setEditingAccount({ ...editingAccount, type: e.target.value as AccountType })}
                    >
                        <option value={AccountType.SAVINGS}>Savings</option>
                        <option value={AccountType.CREDIT_CARD}>Credit card</option>
                        <option value={AccountType.WALLET}>Wallet or cash</option>
                        <option value={AccountType.INVESTMENT}>Investment</option>
                    </Select>
                    <Input
                        label="Current balance"
                        type="number"
                        value={editingAccount?.balance || ''}
                        onChange={e => setEditingAccount({ ...editingAccount, balance: parseFloat(e.target.value) })}
                        placeholder="0.00"
                    />
                    {formError && <p role="alert" className="text-sm text-[var(--negative)]">{formError}</p>}
                    <div className="flex justify-end gap-2 mt-6">
                        <Button variant="secondary" onClick={() => setIsModalOpen(false)}>Cancel</Button>
                        <Button variant="primary" onClick={handleSave}>Save account</Button>
                    </div>
                </div>
            </Modal>

            <ConfirmDialog
                isOpen={!!deleteId}
                onClose={() => setDeleteId(null)}
                onConfirm={() => {
                    if (deleteId) {
                        deleteAccount(deleteId);
                        setDeleteId(null);
                    }
                }}
                title="Delete Account"
                message="Are you sure you want to delete this account? WARNING: All transactions associated with this account will also be deleted. This action cannot be undone."
                variant="danger"
            />
        </div>
    );
};
