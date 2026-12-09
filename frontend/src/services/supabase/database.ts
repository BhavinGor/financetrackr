import { supabase } from './client';
import { Account, Budget, FuelLog, Investment, Transaction, TransactionType, Vehicle } from '../../types';
import { generateId } from '../../utils/id';

/**
 * All app data lives in Supabase Postgres, protected by row-level security: every query below runs as
 * the signed-in user and can only see their own rows (user_id is filled in by the database).
 */

const fail = (error: { message: string } | null): void => {
  if (error) throw new Error(error.message || 'Request failed');
};

const PAGE = 1000; // PostgREST returns at most 1000 rows per request

/** Read every row of a query by paging through it. */
const fetchAll = async <T>(build: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> => {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await build(from, from + PAGE - 1);
    fail(error);
    rows.push(...(data || []));
    if (!data || data.length < PAGE) return rows;
  }
};

type FuelData = { vehicleId: string; liters: number; mileage?: number };
type InvestmentData = { investmentType: string; assetName: string; quantity?: number; pricePerUnit?: number; currentValue?: number };

// ─── Transactions ─────────────────────────────────────────────────

/** Rows come back with their fuel / investment details; fold those into `metadata` as the UI expects. */
const toTransaction = (r: any): Transaction => {
  const tx: any = {
    id: r.id,
    date: r.date,
    amount: r.amount,
    type: r.type,
    category: r.category,
    description: r.description,
    accountId: r.account_id || '',
    source: r.source,
    notes: r.notes ?? undefined,
  };
  const fuel = r.fuel_extensions;
  const inv = r.investment_extensions;
  if (fuel) {
    tx.metadata = { vehicleId: fuel.vehicle_id, liters: fuel.liters, mileage: fuel.mileage, odometer: fuel.mileage };
  } else if (inv) {
    tx.metadata = {
      currentValue: inv.current_value,
      investmentId: r.id,
      investmentType: inv.investment_type,
      assetName: inv.asset_name,
      quantity: inv.quantity,
      units: inv.quantity,
      pricePerUnit: inv.price_per_unit,
      price: inv.price_per_unit,
    };
  }
  return tx as Transaction;
};

export const fetchTransactions = async (): Promise<Transaction[]> => {
  const rows = await fetchAll<any>((from, to) =>
    supabase.from('transactions')
      .select('*, fuel_extensions(*), investment_extensions(*)')
      .order('date', { ascending: false }).order('id').range(from, to));
  return rows.map(toTransaction);
};

/** Work out which detail row (if any) a transaction needs, from explicit data or its metadata. */
const extensionsFor = (tx: Transaction, fuelData?: FuelData, investmentData?: InvestmentData) => {
  const meta: any = tx.metadata || {};
  const category = String(tx.category || '');
  let fuel: FuelData | null = fuelData ?? null;
  let inv: InvestmentData | null = investmentData ?? null;
  if (!fuel && !inv) {
    if (category === 'Fuel' && meta.vehicleId) {
      fuel = { vehicleId: meta.vehicleId, liters: Number(meta.liters) || 0, mileage: Number(meta.odometer || meta.mileage) || undefined };
    } else if ((category === 'Investment' || category === 'Savings') && (meta.investmentId || meta.assetName)) {
      inv = {
        investmentType: meta.investmentType || 'Other',
        assetName: meta.assetName || 'Investment',
        quantity: Number(meta.quantity || meta.units) || undefined,
        pricePerUnit: Number(meta.pricePerUnit || meta.price) || undefined,
        currentValue: meta.currentValue != null ? Number(meta.currentValue) : undefined,
      };
    }
  }
  return { fuel, inv };
};

const saveTransaction = async (transaction: Transaction, fuelData?: FuelData, investmentData?: InvestmentData): Promise<string> => {
  const { fuel, inv } = extensionsFor(transaction, fuelData, investmentData);
  const { metadata, ...tx } = transaction as any;
  const { data, error } = await supabase.rpc('save_transaction', { tx, fuel, inv });
  fail(error);
  return data as string;
};

export const addTransactionToDb = async (transaction: Transaction): Promise<string> => {
  const id = transaction.id?.startsWith('tx_') ? transaction.id : generateId('tx');
  return saveTransaction({ ...transaction, id });
};

export const updateTransactionInDb = async (transaction: Transaction) => {
  await saveTransaction(transaction);
};

export const deleteTransactionFromDb = async (id: string) => {
  const { error } = await supabase.from('transactions').delete().eq('id', id);
  fail(error);
};

export const addTransactionWithExtensions = async (
  transaction: Transaction,
  fuelData?: FuelData,
  investmentData?: InvestmentData
): Promise<string> => {
  const id = transaction.id?.startsWith('tx_') ? transaction.id : generateId('tx');
  return saveTransaction({ ...transaction, id }, fuelData, investmentData);
};

export const updateTransactionWithExtensions = async (transaction: Transaction): Promise<void> => {
  await saveTransaction(transaction);
};

// ─── Fuel Transactions ────────────────────────────────────────────

const fetchFuelRows = async (vehicleId?: string) => {
  const rows = await fetchAll<any>((from, to) => {
    let q = supabase.from('fuel_extensions')
      .select('transaction_id, vehicle_id, liters, mileage, transactions(date, amount)')
      .order('transaction_id').range(from, to);
    if (vehicleId) q = q.eq('vehicle_id', vehicleId);
    return q;
  });
  return rows
    .map(r => ({ transaction_id: r.transaction_id, vehicle_id: r.vehicle_id, liters: r.liters, mileage: r.mileage,
                 date: r.transactions?.date, amount: r.transactions?.amount }))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
};

export const fetchAllFuelTransactions = async (): Promise<FuelLog[]> => {
  const data = await fetchFuelRows();
  return data.map((f: any) => ({
    id: f.transaction_id,
    vehicleId: f.vehicle_id,
    date: f.date,
    liters: f.liters,
    cost: f.amount,
    mileage: f.mileage || 0,
  }));
};

export const fetchFuelTransactionsForVehicle = async (vehicleId: string) => fetchFuelRows(vehicleId);

// ─── Investment Transactions ──────────────────────────────────────

export const fetchAllInvestmentTransactions = async (): Promise<Investment[]> => {
  const rows = await fetchAll<any>((from, to) =>
    supabase.from('investment_extensions')
      .select('transaction_id, investment_type, asset_name, quantity, current_value, transactions(date, amount, account_id)')
      .order('transaction_id').range(from, to));
  return rows
    .map((inv: any) => ({
      id: inv.transaction_id,
      name: inv.asset_name,
      type: inv.investment_type,
      investedAmount: inv.transactions?.amount,
      currentValue: inv.current_value ?? inv.transactions?.amount,
      quantity: inv.quantity ?? undefined,
      date: inv.transactions?.date,
      accountId: inv.transactions?.account_id || '',
    }) as Investment)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
};

export const fetchInvestments = async () => fetchAllInvestmentTransactions();
export const fetchFuelLogs = async () => fetchAllFuelTransactions();

// ─── Accounts ─────────────────────────────────────────────────────

export const fetchAccounts = async (): Promise<Account[]> => {
  const { data, error } = await supabase.from('accounts').select('*').order('created_at');
  fail(error);
  return (data || []).map((a: any) => ({
    id: a.id,
    name: a.name,
    type: a.type,
    bankName: a.bank_name,
    balance: a.balance,
    currency: a.currency,
    limit: a.limit_amount ?? undefined,
    dueDate: a.due_date ?? undefined,
  }));
};

const accountRow = (a: Account) => ({
  name: a.name,
  type: a.type || 'Savings',
  bank_name: a.bankName || '',
  balance: a.balance ?? 0,
  currency: a.currency || 'INR',
  limit_amount: a.limit ?? null,
  due_date: a.dueDate ?? null,
});

export const addAccountToDb = async (account: Account): Promise<string> => {
  const id = account.id?.startsWith('acc_') ? account.id : generateId('acc');
  const { error } = await supabase.from('accounts').insert({ id, ...accountRow(account) });
  fail(error);
  return id;
};

export const updateAccountInDb = async (account: Account) => {
  const { error } = await supabase.from('accounts').update(accountRow(account)).eq('id', account.id);
  fail(error);
};

/** Also deletes the account's transactions. */
export const deleteAccountFromDb = async (id: string) => {
  const { error } = await supabase.rpc('delete_account', { account_id: id });
  fail(error);
};

// ─── Budgets ──────────────────────────────────────────────────────

export const fetchBudgets = async (): Promise<Budget[]> => {
  const { data, error } = await supabase.from('budgets').select('*').order('created_at');
  fail(error);
  return (data || []).map((b: any) => ({
    id: b.id,
    category: b.category,
    limit: b.limit_amount,
    spent: 0,
    period: b.period,
  }));
};

export const saveBudgetsToDb = async (budgets: Budget[]) => {
  const items = budgets.map(b => ({
    id: b.id || generateId('bud'),
    category: b.category,
    limit: b.limit,
    period: b.period,
  }));
  const { error } = await supabase.rpc('save_budgets', { items });
  fail(error);
};

// ─── Vehicles ─────────────────────────────────────────────────────

export const fetchVehicles = async (): Promise<Vehicle[]> => {
  const { data, error } = await supabase.from('vehicles').select('*').order('created_at');
  fail(error);
  return (data || []).map((v: any) => ({
    id: v.id,
    name: v.name,
    make: v.make,
    model: v.model,
    year: v.year,
    licensePlate: v.license_plate,
    mileage: v.mileage,
    type: v.type ?? undefined,
  }));
};

const vehicleRow = (v: Vehicle) => ({
  name: v.name || '',
  make: v.make || '',
  model: v.model || '',
  year: v.year || new Date().getFullYear(),
  license_plate: v.licensePlate || '',
  mileage: v.mileage ?? 0,
  type: v.type ?? null,
});

export const addVehicleToDb = async (vehicle: Vehicle): Promise<string> => {
  const id = vehicle.id?.startsWith('veh_') ? vehicle.id : generateId('veh');
  const { error } = await supabase.from('vehicles').insert({ id, ...vehicleRow(vehicle) });
  fail(error);
  return id;
};

export const updateVehicleInDb = async (vehicle: Vehicle) => {
  const { error } = await supabase.from('vehicles').update(vehicleRow(vehicle)).eq('id', vehicle.id);
  fail(error);
};

export const deleteVehicleFromDb = async (id: string) => {
  const { error } = await supabase.from('vehicles').delete().eq('id', id);
  fail(error);
};

// ─── Fuel log / investment helpers (stored as transactions with details) ──

export const addFuelLogToDb = async (fuelLog: FuelLog): Promise<string> => {
  const transaction: Transaction = {
    id: generateId('tx'),
    date: fuelLog.date,
    amount: fuelLog.cost,
    type: TransactionType.EXPENSE,
    category: 'Fuel',
    description: 'Fuel entry',
    accountId: '',
    source: 'manual',
  };
  return addTransactionWithExtensions(transaction, {
    vehicleId: fuelLog.vehicleId,
    liters: fuelLog.liters,
    mileage: fuelLog.mileage,
  });
};

export const addInvestmentToDb = async (investment: Investment): Promise<string> => {
  const transaction: Transaction = {
    id: generateId('tx'),
    date: investment.date,
    amount: investment.investedAmount,
    type: TransactionType.EXPENSE,
    category: 'Investment',
    description: `Investment in ${investment.name}`,
    accountId: investment.accountId || '',
    source: 'manual',
  };
  return addTransactionWithExtensions(transaction, undefined, {
    investmentType: investment.type,
    assetName: investment.name,
    quantity: investment.quantity,
    pricePerUnit: investment.quantity ? investment.investedAmount / investment.quantity : undefined,
    currentValue: investment.currentValue,
  });
};

export const updateInvestmentInDb = async (investment: Investment) => {
  await saveTransaction(
    {
      id: investment.id,
      date: investment.date,
      amount: investment.investedAmount,
      type: TransactionType.EXPENSE,
      category: 'Investment',
      description: `Investment in ${investment.name}`,
      accountId: investment.accountId || '',
    } as Transaction,
    undefined,
    {
      investmentType: investment.type,
      assetName: investment.name,
      quantity: investment.quantity,
      pricePerUnit: investment.quantity ? investment.investedAmount / investment.quantity : undefined,
      currentValue: investment.currentValue,
    }
  );
};

export const deleteInvestmentFromDb = async (id: string) => {
  await deleteTransactionFromDb(id);
};

// ─── Custom Categories ────────────────────────────────────────────

export const fetchCustomCategories = async (): Promise<string[]> => {
  const { data, error } = await supabase.from('custom_categories').select('name').order('name');
  fail(error);
  return (data || []).map((c: any) => c.name);
};

export const addCustomCategoryToDb = async (categoryName: string): Promise<void> => {
  const trimmed = categoryName.trim();
  if (!trimmed) return;
  const { error } = await supabase.from('custom_categories').upsert({ name: trimmed }, { onConflict: 'user_id,name', ignoreDuplicates: true });
  fail(error);
};

export const deleteCustomCategoryFromDb = async (categoryName: string): Promise<void> => {
  const { error } = await supabase.from('custom_categories').delete().eq('name', categoryName);
  fail(error);
};
