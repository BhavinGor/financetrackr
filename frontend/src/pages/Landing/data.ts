/**
 * Sample data for the homepage's interface fragments. Totals are computed
 * from the rows so every card that shows the same fact shows the same number.
 */
export const inr = (n: number) => `₹${Math.abs(Math.round(n)).toLocaleString('en-IN')}`;
export const signed = (n: number) => `${n < 0 ? '−' : '+'}${inr(n)}`;

export type Row = { date: string; raw: string; clean: string; category: string; amount: number };

export const statement: Row[] = [
    { date: '01 Oct', raw: 'NEFT/KORAMANGALA HSG SOC', clean: 'Rent, Koramangala', category: 'Rent', amount: -38000 },
    { date: '02 Oct', raw: 'UPI/ZOMATO*8821/BLR', clean: 'Zomato', category: 'Food', amount: -640 },
    { date: '04 Oct', raw: 'POS 4412 BIGBASKET', clean: 'BigBasket', category: 'Groceries', amount: -3120 },
    { date: '06 Oct', raw: 'POS SHELL PETROL HSR', clean: 'Shell petrol', category: 'Fuel', amount: -1200 },
    { date: '07 Oct', raw: 'ACH D- AIRTEL BROADBAND', clean: 'Airtel fibre', category: 'Utilities', amount: -1179 },
    { date: '09 Oct', raw: 'NEFT-ARMAKUNI-SALARY', clean: 'Salary', category: 'Salary', amount: 165000 },
    { date: '12 Oct', raw: 'UPI/AMAZON PAY INDIA', clean: 'Amazon', category: 'Shopping', amount: -6499 },
];

export const spentOct = statement.filter((r) => r.amount < 0).reduce((s, r) => s + -r.amount, 0);
export const earnedOct = statement.filter((r) => r.amount > 0).reduce((s, r) => s + r.amount, 0);
export const keptOct = earnedOct - spentOct;
export const spentIn = (category: string) => statement.filter((r) => r.category === category).reduce((s, r) => s + -r.amount, 0);

export const months = [
    { m: 'May', spent: 41200 },
    { m: 'Jun', spent: 46850 },
    { m: 'Jul', spent: 43300 },
    { m: 'Aug', spent: 52100 },
    { m: 'Sep', spent: 47900 },
    { m: 'Oct', spent: spentOct },
];

export const budgets = [
    { category: 'Food', limit: 8000 },
    { category: 'Groceries', limit: 5000 },
    { category: 'Fuel', limit: 3500 },
    { category: 'Utilities', limit: 2000 },
    { category: 'Shopping', limit: 6000 },
].map((b) => ({ ...b, spent: spentIn(b.category) }));

export const accounts = [
    { name: 'Zerodha', kind: 'Investments', balance: 524800 },
    { name: 'ICICI emergency fund', kind: 'Savings', balance: 312500 },
    { name: 'HDFC salary account', kind: 'Checking', balance: 148230 },
    { name: 'Paytm wallet', kind: 'Wallet', balance: 2150 },
    { name: 'HDFC Regalia', kind: 'Credit card', balance: -18420 },
];
export const netWorth = accounts.reduce((s, a) => s + a.balance, 0);

export const goal = { name: 'Goa trip, December', target: 60000, saved: 42500, monthsLeft: 2 };
export const goalLeft = goal.target - goal.saved;
export const goalPerMonth = Math.ceil(goalLeft / goal.monthsLeft);

export const fuel = [
    { date: '04 Sep', litres: 11.2, cost: 1176, km: 508 },
    { date: '19 Sep', litres: 10.8, cost: 1134, km: 486 },
    { date: '06 Oct', litres: 11.4, cost: 1200, km: 524 },
].map((f) => ({ ...f, kmpl: f.km / f.litres, perKm: f.cost / f.km }));

// A sample year of savings for the stats chart (income minus spend, in rupees).
export const savedByMonth = [
    { m: 'Nov', v: 84200 },
    { m: 'Dec', v: 61500 },
    { m: 'Jan', v: 97800 },
    { m: 'Feb', v: 90400 },
    { m: 'Mar', v: 72300 },
    { m: 'Apr', v: 102600 },
    { m: 'May', v: 118900 },
    { m: 'Jun', v: 108100 },
    { m: 'Jul', v: 121700 },
    { m: 'Aug', v: 98000 },
    { m: 'Sep', v: 111300 },
    { m: 'Oct', v: keptOct },
];
export const savedYear = savedByMonth.reduce((s, x) => s + x.v, 0);
export const bestMonth = savedByMonth.reduce((a, b) => (b.v > a.v ? b : a));

if (import.meta.env.DEV) {
    console.assert(spentOct === 50638, 'statement spend should be 50,638');
    console.assert(netWorth === 969260, 'net worth should be 9,69,260');
    console.assert(budgets.find((b) => b.category === 'Shopping')!.spent === 6499, 'shopping spend');
}

export const features = [
    { name: 'Import a bank statement', key: 'I', line: 'Drop in a PDF. Every line is read, dated, given an amount and sorted by AI.' },
    { name: 'Track every transaction', key: 'T', line: 'Search, filter and edit entries. Categories and notes stay yours to change.' },
    { name: 'See all your accounts', key: 'A', line: 'Salary account, cards, wallets and demat in one net worth.' },
    { name: 'Set category budgets', key: 'B', line: 'A monthly limit for each category, with what is left shown beside it.' },
    { name: 'Save toward goals', key: 'G', line: 'Name a goal, set the date, and see what to put aside each month.' },
    { name: 'Follow your investments', key: 'N', line: 'Stocks, mutual funds, gold and fixed deposits: invested against current value.' },
    { name: 'Log fuel for each vehicle', key: 'F', line: 'Every fill-up gives you kilometres per litre and the cost of each kilometre.' },
    { name: 'Ask for a monthly read', key: 'R', line: 'An AI summary of what changed this month and where to look first.' },
];

export const stages = [
    { word: 'First, drop in a statement', short: 'Drop in' },
    { word: 'Then every line is read', short: 'Read' },
    { word: 'Next, check what it sorted', short: 'Review' },
    { word: 'Finally, the month adds up', short: 'Settle' },
];
