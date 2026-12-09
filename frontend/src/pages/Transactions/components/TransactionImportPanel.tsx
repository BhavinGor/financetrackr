import React, { useState } from 'react';
import { Card, CardContent } from '../../../components/ui/Card';
import { Button } from '../../../components/ui/Button';
import { Badge } from '../../../components/ui/Badge';
import { PDFViewer } from './PDFViewer';
import { TransactionCategoryExtras } from './TransactionCategoryExtras';
import { TransactionCard } from './TransactionCard';
import { Transaction, Account, Vehicle, Investment } from '../../../types/index';
import { Check, X, ArrowLeft, Loader2, Plus, AlertCircle } from 'lucide-react';

interface TransactionImportPanelProps {
    pdfUrl: string;
    transactions: any[];
    accounts: any[];
    vehicles?: Vehicle[];
    investments?: Investment[];
    onConfirm: (txs: any[]) => void;
    onCancel: () => void;
    accountInfo?: any;
    onAddAccount?: (account: any) => Promise<any>;
    onAddVehicle?: (vehicle: Vehicle) => void;
    onAddInvestment?: (investment: Investment) => void;
}

export const TransactionImportPanel = (props: TransactionImportPanelProps) => {
    const { pdfUrl, transactions: initialTransactions, accounts, onConfirm, onCancel, accountInfo, onAddAccount } = props;
    const [transactions, setTransactions] = useState(initialTransactions);
    const [isProcessing, setIsProcessing] = useState(false);

    // Calculate totals
    const totalCount = transactions.length;
    const totalAmount = transactions.reduce((sum, t) => sum + (typeof t.amount === 'number' ? t.amount : 0), 0);

    const handleTransactionUpdate = (id: string, updates: any) => {
        setTransactions(prev => prev.map((t: any, idx: number) =>
            // Using index as ID if no ID present (should use real IDs ideally)
            (t.id === id || (!t.id && `pdf_tx_${idx}` === id)) ? { ...t, ...updates } : t
        ));
    };

    const handleTransactionDelete = (id: string) => {
        setTransactions(prev => prev.filter((t: any, idx: number) =>
            (t.id !== id && `pdf_tx_${idx}` !== id)
        ));
    };

    const handleFinalConfirm = async () => {
        setIsProcessing(true);
        try {
            await onConfirm(transactions);
        } finally {
            setIsProcessing(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 bg-[var(--ground)] flex flex-col h-screen animate-in fade-in">

            {/* Top Bar */}
            <div className="min-h-16 bg-white border-b border-[var(--line)] flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-2 flex-shrink-0 z-20">
                <div className="flex items-center gap-4">
                    <Button variant="ghost" size="sm" onClick={onCancel} leftIcon={<ArrowLeft size={18} />}>
                        Back
                    </Button>
                    <div className="h-6 w-px bg-[var(--line)]" />
                    <div>
                        <h2 className="text-lg font-semibold text-[var(--text)] flex items-center gap-2">
                            Import Transactions
                            <Badge variant="info" size="sm">PDF</Badge>
                        </h2>
                        <p className="text-[13px] text-[var(--muted)]">
                            {accountInfo?.bankName} • {accountInfo?.accountNumber ? `****${accountInfo.accountNumber.slice(-4)}` : 'Account'} • {totalCount} transactions found
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-4">
                    <div className="text-right hidden md:block">
                        <p className="text-[13px] text-[var(--muted)]">Total value</p>
                        <p className="text-lg font-semibold tabular-nums text-[var(--text)]">₹{totalAmount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</p>
                    </div>

                    <Button
                        variant="primary"
                        size="lg"
                        leftIcon={<Check size={18} />}
                        onClick={handleFinalConfirm}
                        isLoading={isProcessing}
                    >
                        Confirm import
                    </Button>
                </div>
            </div>

            {/* Main Content Split View */}
            <div className="flex-1 flex overflow-hidden">

                {/* Left Panel: PDF Viewer */}
                <PDFViewer pdfUrl={pdfUrl} initialWidth={600} />

                {/* Right Panel: Transactions List */}
                <div className="flex-1 overflow-y-auto bg-[var(--ground)] p-4 sm:p-6">
                    <div className="max-w-3xl mx-auto space-y-4">

                        {/* Extraction Quality Banner */}
                        {accountInfo?.extractionQuality && (
                            <div className={`mb-4 rounded-lg p-3 flex items-start gap-2 ${accountInfo.extractionQuality.confidence === 'high' ? 'bg-[var(--data-soft)] text-[#14573a]' :
                                accountInfo.extractionQuality.confidence === 'medium' ? 'bg-[#fff4d6] text-[#7a4a05]' :
                                    'bg-[#ffedea] text-[#831c1e]'
                                }`}>
                                {accountInfo.extractionQuality.confidence === 'high' ? <Check size={18} className="mt-0.5" /> : <AlertCircle size={18} className="mt-0.5" />}
                                <div>
                                    <p className="text-sm font-medium mb-0.5">
                                        Extraction confidence: {accountInfo.extractionQuality.confidence}
                                    </p>
                                    <p className="text-[13px]">{accountInfo.extractionQuality.notes}</p>
                                </div>
                            </div>
                        )}

                        {/* Detected Accounts Card (Multi-Account Support) */}
                        {accountInfo && accountInfo.parsedAccounts && (
                            <Card className="bg-white mb-4 overflow-hidden">
                                <div className="bg-[var(--ground)] px-4 py-2 flex justify-between items-center">
                                    <h4 className="font-medium text-[var(--text)] text-sm">Detected accounts</h4>
                                    <span className="text-[13px] text-[var(--muted)]">{accountInfo.parsedAccounts.length} found</span>
                                </div>
                                <div className="divide-y divide-[var(--line)]">
                                    {accountInfo.parsedAccounts.map((acc: any, idx: number) => {
                                        const isLinked = accounts.some(a =>
                                            // Simple matching logic: fuzzy match name or exact match number if available
                                            (a.accountNumber && acc.accountNumber && a.accountNumber.endsWith(acc.accountNumber.slice(-4))) ||
                                            a.name.toLowerCase() === acc.name.toLowerCase()
                                        );

                                        return (
                                            <div key={idx} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                                <div className="flex items-center gap-3">
                                                    <div className={`w-10 h-10 rounded-full flex items-center justify-center bg-[var(--raised)] text-[var(--text)]`}>
                                                        <span className="font-medium text-[13px]">{acc.bankName?.substring(0, 2).toUpperCase() || 'BK'}</span>
                                                    </div>
                                                    <div>
                                                        <h4 className="font-medium text-[var(--text)] flex items-center gap-2">
                                                            {acc.name}
                                                            {isLinked && <Badge variant="success" size="sm">Linked</Badge>}
                                                            {acc.isLinked && <Badge variant="secondary" size="sm">Nested</Badge>}
                                                        </h4>
                                                        <p className="text-sm text-[var(--muted)]">
                                                            {acc.accountNumber ? `****${acc.accountNumber.slice(-4)}` : 'No number'}
                                                            {acc.balance != null && acc.balance !== '0' && ` • Balance: ₹${parseFloat(String(acc.balance).replace(/,/g, '')).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`}
                                                        </p>
                                                    </div>
                                                </div>

                                                {!isLinked && onAddAccount && (
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={async () => {
                                                            try {
                                                                const newAcc = {
                                                                    name: acc.name, // Name already includes last 4 digits "Bank - 1234"
                                                                    bankName: acc.bankName,
                                                                    type: acc.type || 'Savings',
                                                                    balance: parseFloat(String(acc.balance ?? '0').replace(/,/g, '') || '0'),
                                                                    currency: 'INR'
                                                                    // accountNumber not in DB schema, omitting. Name has specific info.
                                                                };
                                                                await onAddAccount(newAcc);
                                                            } catch (err) {
                                                                console.error("Failed to add account", err);
                                                            }
                                                        }}
                                                        leftIcon={<Plus size={14} />}
                                                    >
                                                        Save account
                                                    </Button>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </Card>
                        )}

                        {/* Bulk Actions & Account Link */}
                        <div className="flex flex-wrap items-center justify-between mb-4 gap-2 bg-white p-3 rounded-lg">
                            <div className="flex items-center gap-2">
                                <span className="text-sm font-medium text-[var(--text)]">Link all to</span>
                                <select
                                    aria-label="Link all transactions to account"
                                    className="h-9 rounded-md border border-[var(--control)] bg-white text-sm focus-ring"
                                    onChange={(e) => {
                                        const accId = e.target.value;
                                        if (accId) {
                                            setTransactions(prev => prev.map((t: any) => ({ ...t, accountId: accId })));
                                        }
                                    }}
                                    defaultValue=""
                                >
                                    <option value="" disabled>Select account</option>
                                    {accounts.map(a => (
                                        <option key={a.id} value={a.id}>{a.name}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="text-sm text-[var(--muted)]">
                                {transactions.filter(t => t.category && t.category !== 'Other').length > 0
                                    ? `Auto-categorised ${transactions.filter(t => t.category && t.category !== 'Other').length} items`
                                    : 'No categories detected automatically'
                                }
                            </div>
                        </div>

                        <h3 className="font-medium text-[var(--text)] mb-4 px-1">Detected transactions</h3>

                        <div className="space-y-3">
                            {transactions.map((tx: any, idx: number) => (
                                <TransactionCard
                                    key={tx.id || `pdf_tx_${idx}`}
                                    transaction={{ ...tx, id: tx.id || `pdf_tx_${idx}` }}
                                    accounts={accounts}
                                    onUpdate={(id, updates) => handleTransactionUpdate(id, updates)}
                                    onDelete={(id) => handleTransactionDelete(id)}
                                    isExpanded={idx === 0} // Expand first one by default for onboarding
                                    vehicles={props.vehicles}
                                    investments={props.investments}
                                />
                            ))}
                        </div>

                        {/* Empty State */}
                        {transactions.length === 0 && (
                            <div className="text-center py-20 text-[var(--muted)]">
                                <p>No transactions to display.</p>
                            </div>
                        )}

                        {/* Bottom Spacer */}
                        <div className="h-20" />
                    </div>
                </div>
            </div>
        </div>
    );
};
