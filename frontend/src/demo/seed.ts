/**
 * Dev-only sample data. Opening the app with `?demo` on the dev server fills
 * the stores from here and skips Supabase, so every screen can be reviewed
 * without an account. Never bundled into a production code path.
 */
import { Account, Category, Transaction, TransactionType, Vehicle } from '../types';
import { useAuthStore } from '../stores/authStore';
import { useTransactionStore } from '../stores/transactionStore';
import { useAccountStore } from '../stores/accountStore';
import { useBudgetStore } from '../stores/budgetStore';
import { useVehicleStore } from '../stores/vehicleStore';

export const isDemo = () => import.meta.env.DEV && new URLSearchParams(window.location.search).has('demo');

const accounts: Account[] = [
    { id: 'a1', name: 'Salary account', type: 'Checking' as any, bankName: 'HDFC Bank', balance: 148230, currency: 'INR' },
    { id: 'a2', name: 'Emergency fund', type: 'Savings' as any, bankName: 'ICICI Bank', balance: 312500, currency: 'INR' },
    { id: 'a3', name: 'Regalia card', type: 'Credit Card' as any, bankName: 'HDFC Bank', balance: -18420, currency: 'INR', limit: 200000, dueDate: '2026-11-04' },
    { id: 'a4', name: 'Zerodha', type: 'Investment' as any, bankName: 'Zerodha', balance: 524800, currency: 'INR' },
    { id: 'a5', name: 'Paytm wallet', type: 'Wallet' as any, bankName: 'Paytm', balance: 2150, currency: 'INR' },
];

const rows: [number, string, TransactionType, string, string, string][] = [
    [1, 'Salary, Armakuni', TransactionType.INCOME, Category.SALARY, 'a1', '165000'],
    [2, 'Rent, Koramangala', TransactionType.EXPENSE, Category.RENT, 'a1', '38000'],
    [3, 'BigBasket order', TransactionType.EXPENSE, Category.GROCERIES, 'a3', '3120'],
    [4, 'Shell petrol, Activa', TransactionType.EXPENSE, Category.FUEL, 'a1', '1200'],
    [6, 'Swiggy, Truffles', TransactionType.EXPENSE, Category.FOOD, 'a3', '640'],
    [7, 'Airtel fibre', TransactionType.EXPENSE, Category.UTILITIES, 'a1', '1179'],
    [9, 'Freelance, logo work', TransactionType.INCOME, Category.FREELANCE, 'a1', '22000'],
    [10, 'Amazon, headphones', TransactionType.EXPENSE, Category.SHOPPING, 'a3', '6499'],
    [12, 'BESCOM electricity', TransactionType.EXPENSE, Category.UTILITIES, 'a1', '1840'],
    [14, 'PVR, Orion mall', TransactionType.EXPENSE, Category.ENTERTAINMENT, 'a3', '980'],
    [15, 'SIP, Parag Parikh Flexi Cap', TransactionType.EXPENSE, Category.SAVINGS, 'a1', '15000'],
    [17, 'Zomato', TransactionType.EXPENSE, Category.FOOD, 'a3', '520'],
    [19, 'Star Health premium', TransactionType.EXPENSE, Category.INSURANCE, 'a1', '2450'],
    [21, 'Namma Yatri', TransactionType.EXPENSE, Category.TRANSPORT, 'a5', '310'],
    [23, 'DMart', TransactionType.EXPENSE, Category.GROCERIES, 'a1', '2890'],
    [25, 'Shell petrol, Activa', TransactionType.EXPENSE, Category.FUEL, 'a1', '1100'],
];

const pad = (n: number) => String(n).padStart(2, '0');
const transactions: Transaction[] = [];
for (let m = 0; m < 4; m++) {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - m);
    rows.forEach(([day, description, type, category, accountId, amt], i) => {
        const nudge = ((m * 7 + i * 3) % 9) / 10 + 0.9;
        const amount = type === TransactionType.INCOME && category === Category.SALARY ? Number(amt) : Math.round(Number(amt) * nudge);
        transactions.push({
            id: `t${m}-${i}`,
            date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(day)}`,
            amount,
            type,
            category,
            description,
            accountId,
            source: 'manual',
        });
    });
}

const vehicles: Vehicle[] = [
    { id: 'v1', name: 'Activa', make: 'Honda', model: 'Activa 6G', year: 2022, licensePlate: 'KA 03 NA 4821', mileage: 18420, type: 'Scooter' },
    { id: 'v2', name: 'City', make: 'Honda', model: 'City ZX', year: 2020, licensePlate: 'KA 01 MQ 7710', mileage: 41200, type: 'Sedan' },
];

export const seedDemo = () => {
    useAuthStore.setState({ session: { user: { email: 'asha.rao@fastmail.com' } }, loading: false });
    useAccountStore.setState({ accounts, loading: false });
    useTransactionStore.setState({ transactions, loading: false });
    useVehicleStore.setState({ vehicles, loading: false });
    const spentBy = (c: string) =>
        transactions.filter((t) => t.type === TransactionType.EXPENSE && t.category === c && t.date.startsWith(new Date().toISOString().slice(0, 7))).reduce((s, t) => s + t.amount, 0);
    useBudgetStore.setState({
        budgets: [
            [Category.FOOD, 8000],
            [Category.GROCERIES, 10000],
            [Category.TRANSPORT, 4000],
            [Category.FUEL, 3500],
            [Category.UTILITIES, 5000],
            [Category.SHOPPING, 6000],
            [Category.ENTERTAINMENT, 3000],
        ].map(([category, limit]) => ({ category: category as string, limit: limit as number, spent: spentBy(category as string), period: 'monthly' as const })),
        loading: false,
    });
};

// `?demo&tab=budget` opens that screen directly (dev only).
if (isDemo()) {
    const tab = new URLSearchParams(window.location.search).get('tab');
    if (tab) localStorage.setItem('financeTrackr_activeTab', tab);
}
