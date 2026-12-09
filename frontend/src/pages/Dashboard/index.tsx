import React, { useState, useMemo } from 'react';
import { Account, Transaction, TransactionType, Budget } from '../../types/index';
import { KPICard } from './components/KPICard';
import { SpendingChart } from './components/SpendingChart';
import { IncomeExpenseChart } from './components/IncomeExpenseChart';
import { CategoryBreakdown } from './components/CategoryBreakdown';
import { SavingsWidget } from './components/SavingsWidget';
import { UpcomingBillsWidget } from './components/UpcomingBillsWidget';
import { Sparkles, Mail, CheckCircle } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Select } from '../../components/ui/Select';
import { getFinancialInsights } from '../../services/external/bedrock';
import ReactMarkdown from 'react-markdown';

interface DashboardProps {
    accounts: Account[];
    transactions: Transaction[];
    budgets: Budget[];
    onSyncGmail: () => Promise<void>;
}

export const Dashboard = ({ accounts, transactions, budgets, onSyncGmail }: DashboardProps) => {
    const [timeRange, setTimeRange] = useState('monthly');
    const [insight, setInsight] = useState<string | null>(null);
    const [loadingInsight, setLoadingInsight] = useState(false);
    const [question, setQuestion] = useState('');
    const [syncingGmail, setSyncingGmail] = useState(false);
    const [gmailSynced, setGmailSynced] = useState(false);

    // --- Calculations ---

    // 1. Filter Transactions based on time range
    const [customMonth, setCustomMonth] = useState('');

    // --- Calculations ---

    // 1. Filter Transactions based on time range
    const filteredTransactions = useMemo(() => {
        const now = new Date();
        const currentYear = now.getFullYear();
        const currentMonth = now.getMonth();

        return transactions.filter(t => {
            const tDate = new Date(t.date);

            if (timeRange === 'monthly') {
                return tDate.getMonth() === currentMonth && tDate.getFullYear() === currentYear;
            } else if (timeRange === 'last_month') {
                const lastMonthDate = new Date(currentYear, currentMonth - 1, 1);
                return tDate.getMonth() === lastMonthDate.getMonth() && tDate.getFullYear() === lastMonthDate.getFullYear();
            } else if (timeRange === 'yearly') {
                return tDate.getFullYear() === currentYear;
            } else if (timeRange === 'custom' && customMonth) {
                return t.date.startsWith(customMonth);
            }
            return true; // All Time or when custom is empty (show all or none? show all for now)
        });
    }, [transactions, timeRange, customMonth]);

    // 2. KPIs
    const totalNetWorth = accounts.reduce((sum, acc) => sum + acc.balance, 0);

    const totalIncome = filteredTransactions
        .filter(t => t.type === TransactionType.INCOME)
        .reduce((sum, t) => sum + t.amount, 0);

    const totalExpense = filteredTransactions
        .filter(t => t.type === TransactionType.EXPENSE)
        .reduce((sum, t) => sum + t.amount, 0);

    const budgetLimit = budgets.reduce((sum, b) => sum + b.limit, 0);
    const savingsRate = totalIncome > 0 ? ((totalIncome - totalExpense) / totalIncome) * 100 : 0;

    // 3. Chart Data: Spending Trend (Daily)
    const spendingTrendData = useMemo(() => {
        // Keyed by a sortable string (YYYY-MM-DD for the month view, YYYY-MM otherwise) so the axis
        // always runs oldest to newest, whatever order the transactions arrive in.
        const buckets = new Map<string, { day: string; spent: number }>();
        const pad = (n: number) => String(n).padStart(2, '0');

        if (timeRange === 'monthly') {
            const now = new Date();
            const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
            for (let i = 1; i <= daysInMonth; i++) {
                buckets.set(`${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(i)}`,
                    { day: `${now.toLocaleString('default', { month: 'short' })} ${i}`, spent: 0 });
            }
        }

        filteredTransactions
            .filter(t => t.type === TransactionType.EXPENSE)
            .forEach(t => {
                const [y, m, dd] = t.date.split('-').map(Number);
                const d = new Date(y, m - 1, dd);
                const monthly = timeRange === 'monthly';
                const key = monthly ? t.date.slice(0, 10) : t.date.slice(0, 7);
                const label = monthly
                    ? `${d.toLocaleString('default', { month: 'short' })} ${d.getDate()}`
                    : d.toLocaleString('default', { month: 'short', year: 'numeric' });
                const bucket = buckets.get(key) ?? { day: label, spent: 0 };
                bucket.spent += t.amount;
                buckets.set(key, bucket);
            });

        return Array.from(buckets.entries())
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([, v]) => v);
    }, [filteredTransactions, timeRange]);

    // 4. Chart Data: Income vs Expense (Monthly - last 6 months)
    const incomeVsExpenseData = useMemo(() => {
        const data = [];
        for (let i = 5; i >= 0; i--) {
            // First of the month, in local time: setMonth on e.g. the 31st skips months, and toISOString is UTC.
            const now = new Date();
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const monthStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            const monthName = d.toLocaleString('default', { month: 'short' });

            const inc = transactions
                .filter(t => t.date.startsWith(monthStr) && t.type === TransactionType.INCOME)
                .reduce((sum, t) => sum + t.amount, 0);

            const exp = transactions
                .filter(t => t.date.startsWith(monthStr) && t.type === TransactionType.EXPENSE)
                .reduce((sum, t) => sum + t.amount, 0);

            data.push({ name: monthName, income: inc, expense: exp });
        }
        return data;
    }, [transactions]);

    // 5. Chart Data: Category Breakdown
    const categoryData = useMemo(() => {
        const catMap = new Map<string, number>();
        filteredTransactions
            .filter(t => t.type === TransactionType.EXPENSE)
            .forEach(t => {
                catMap.set(t.category, (catMap.get(t.category) || 0) + t.amount);
            });

        return Array.from(catMap.entries())
            .map(([name, value]) => ({ name, value }))
            .sort((a, b) => b.value - a.value);
    }, [filteredTransactions]);


    // --- Handlers ---
    const handleGenerateInsight = async (ask?: string) => {
        setLoadingInsight(true);
        try {
            const result = await getFinancialInsights(transactions, totalNetWorth, ask);
            setInsight(result);
        } catch (e) { console.error(e) }
        setLoadingInsight(false);
    };

    const handleGmailSync = async () => {
        setSyncingGmail(true);
        try {
            await onSyncGmail();
            setGmailSynced(true);
            setTimeout(() => setGmailSynced(false), 3000);
        } catch (e) { console.error(e) }
        setSyncingGmail(false);
    };

    const rangeLabel =
        timeRange === 'monthly' ? 'this month' : timeRange === 'last_month' ? 'last month' : timeRange === 'yearly' ? 'this year' : timeRange === 'custom' && customMonth ? customMonth : 'all time';
    // Budgets are monthly and per category, so only this month's spending in
    // budgeted categories counts against them, whatever range is selected.
    const budgetSpent = budgets.reduce((sum, b) => sum + (b.spent || 0), 0);
    const budgetLeft = budgetLimit - budgetSpent;
    const budgetUsed = budgetLimit > 0 ? Math.round((budgetSpent / budgetLimit) * 100) : null;

    return (
        <div className="space-y-6 pb-10">

            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
                <div>
                    <h1 className="page-title">Overview</h1>
                    <p className="page-sub">Where your money stands {rangeLabel}.</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <div className="w-44"><Select
                        value={timeRange}
                        onChange={(e) => {
                            setTimeRange(e.target.value);
                            if (e.target.value !== 'custom') setCustomMonth('');
                        }}
                        aria-label="Time range"
                    >
                        <option value="monthly">This month</option>
                        <option value="last_month">Last month</option>
                        <option value="yearly">This year</option>
                        <option value="all">All time</option>
                        <option value="custom">Select month</option>
                    </Select></div>

                    {timeRange === 'custom' && (
                        <input
                            type="month"
                            aria-label="Month"
                            className="h-9 bg-white border border-[var(--control)] text-sm rounded-md px-3 focus-ring"
                            value={customMonth}
                            onChange={(e) => setCustomMonth(e.target.value)}
                        />
                    )}

                    <Button
                        variant="secondary"
                        onClick={handleGmailSync}
                        isLoading={syncingGmail}
                        leftIcon={!syncingGmail && (gmailSynced ? <CheckCircle size={16} className="text-[var(--positive)]" /> : <Mail size={16} />)}
                    >
                        {gmailSynced ? 'Synced' : 'Sync Gmail'}
                    </Button>

                    <Button variant="primary" onClick={() => handleGenerateInsight()} isLoading={loadingInsight} leftIcon={<Sparkles size={16} />}>
                        Monthly read
                    </Button>
                </div>
            </div>

            {/* AI insight */}
            {insight && (
                <div className="bg-white rounded-lg border-l-[3px] border-l-[var(--data)] p-6 animate-scale-in">
                    <h3 className="font-display text-xl mb-3">What the numbers say</h3>
                    <div className="prose prose-sm max-w-none text-[var(--text)] leading-relaxed">
                        <ReactMarkdown>{insight}</ReactMarkdown>
                    </div>
                    <form
                        className="flex gap-2 mt-5"
                        onSubmit={(e) => { e.preventDefault(); if (question.trim()) handleGenerateInsight(question.trim()); }}
                    >
                        <input
                            value={question}
                            onChange={(e) => setQuestion(e.target.value)}
                            maxLength={500}
                            aria-label="Ask a question about your money"
                            placeholder="Ask about your spending, e.g. what was my biggest expense?"
                            className="flex-1 h-9 px-3 rounded-md border border-[var(--control)] bg-white text-sm focus-ring"
                        />
                        <Button type="submit" variant="secondary" isLoading={loadingInsight} disabled={!question.trim()}>Ask</Button>
                    </form>
                </div>
            )}

            {/* The strip: balances and the period's totals */}
            <Card>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 sm:divide-x divide-[var(--line)] max-sm:divide-y stagger">
                    <KPICard title="Net worth" value={totalNetWorth} subValue={`${accounts.length} ${accounts.length === 1 ? 'account' : 'accounts'}`} />
                    <KPICard title="Income" value={totalIncome} subValue={rangeLabel} />
                    <KPICard
                        title="Expenses"
                        value={totalExpense}
                        trend={totalIncome > 0 ? `${savingsRate.toFixed(0)}% of income saved` : undefined}
                        trendUp={totalIncome > 0 ? savingsRate >= 20 : undefined}
                    />
                    <KPICard
                        title="Budget left"
                        value={budgetLimit > 0 ? Math.max(0, budgetLeft) : 0}
                        trend={budgetUsed !== null ? (budgetLeft < 0 ? `₹${Math.abs(budgetLeft).toLocaleString('en-IN', { maximumFractionDigits: 0 })} over the limit` : `${budgetUsed}% used`) : undefined}
                        trendUp={budgetUsed !== null ? budgetLeft >= 0 : undefined}
                        subValue={budgetLimit > 0 ? `of ₹${budgetLimit.toLocaleString('en-IN', { maximumFractionDigits: 0 })}` : 'No budgets set'}
                    />
                </div>
            </Card>

            {/* Main charts */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <SpendingChart data={spendingTrendData} />
                <CategoryBreakdown data={categoryData} totalExpense={totalExpense} />
            </div>

            {/* Secondary */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <IncomeExpenseChart data={incomeVsExpenseData} />
                <div className="lg:col-span-1 grid gap-6 content-start">
                    <UpcomingBillsWidget />
                    <SavingsWidget />
                </div>
            </div>

        </div>
    );
};
