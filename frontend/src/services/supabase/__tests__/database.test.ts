import { describe, it, expect, vi, beforeEach } from 'vitest';

// A chainable stand-in for the Supabase query builder: every method returns the builder, awaiting it
// yields the rows queued for that table, and `range` records the pages asked for.
const state = vi.hoisted(() => ({
  rows: {} as Record<string, any[][]>,   // table -> queue of pages
  ranges: [] as Array<[number, number]>,
  rpcCalls: [] as Array<{ fn: string; args: any }>,
}));

vi.mock('../client', () => {
  const builder = (table: string) => {
    const b: any = {};
    for (const m of ['select', 'order', 'eq', 'insert', 'update', 'delete', 'upsert']) b[m] = () => b;
    b.range = (from: number, to: number) => { state.ranges.push([from, to]); return b; };
    b.then = (resolve: any) => resolve({ data: (state.rows[table] || []).shift() ?? [], error: null });
    return b;
  };
  return {
    supabase: {
      from: (table: string) => builder(table),
      rpc: async (fn: string, args: any) => { state.rpcCalls.push({ fn, args }); return { data: args.tx?.id ?? null, error: null }; },
    },
  };
});

import { fetchTransactions, fetchAllInvestmentTransactions, addTransactionWithExtensions, fetchAllFuelTransactions } from '../database';

beforeEach(() => { state.rows = {}; state.ranges = []; state.rpcCalls = []; });

describe('fetchTransactions', () => {
  it('maps account_id to accountId and folds fuel details into metadata', async () => {
    state.rows.transactions = [[
      { id: 'tx_1', date: '2026-10-01', amount: 10, type: 'Expense', category: 'Fuel', description: 'a', account_id: 'acc_1',
        fuel_extensions: { vehicle_id: 'veh_1', liters: 4, mileage: 1200 }, investment_extensions: null },
      { id: 'tx_2', date: '2026-09-01', amount: 5, type: 'Expense', category: 'Food', description: 'b', account_id: null,
        fuel_extensions: null, investment_extensions: null },
    ]];
    const [a, b] = await fetchTransactions();
    expect(a.accountId).toBe('acc_1');
    expect(a.metadata).toMatchObject({ vehicleId: 'veh_1', liters: 4, odometer: 1200 });
    expect(b.accountId).toBe('');
    expect(b.metadata).toBeUndefined();
  });

  it('keeps paging while full pages (1000 rows) come back', async () => {
    const page = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `tx_${n}_${i}`, date: '2026-01-01', amount: 1, type: 'Expense', category: 'Food', description: '', account_id: null }));
    state.rows.transactions = [page(1000), page(250)];
    const all = await fetchTransactions();
    expect(all).toHaveLength(1250);
    expect(state.ranges).toEqual([[0, 999], [1000, 1999]]);
  });
});

describe('fetchAllInvestmentTransactions', () => {
  it('uses the stored current value, falling back to the amount, newest first', async () => {
    state.rows.investment_extensions = [[
      { transaction_id: 'b', asset_name: 'Gold', investment_type: 'Gold', current_value: null, quantity: null, transactions: { amount: 50, date: '2026-08-01', account_id: null } },
      { transaction_id: 'a', asset_name: 'Nifty', investment_type: 'Mutual Fund (IN)', current_value: 118, quantity: 2, transactions: { amount: 100, date: '2026-09-10', account_id: 'acc_1' } },
    ]];
    const [a, b] = await fetchAllInvestmentTransactions();
    expect([a.id, b.id]).toEqual(['a', 'b']);
    expect(a.currentValue).toBe(118);
    expect(a.accountId).toBe('acc_1');
    expect(b.currentValue).toBe(50);
    expect(b.accountId).toBe('');
  });
});

describe('fetchAllFuelTransactions', () => {
  it('joins the cost and date from the parent transaction', async () => {
    state.rows.fuel_extensions = [[{ transaction_id: 't', vehicle_id: 'v', liters: 5, mileage: null, transactions: { date: '2026-02-02', amount: 500 } }]];
    expect(await fetchAllFuelTransactions()).toEqual([{ id: 't', vehicleId: 'v', date: '2026-02-02', liters: 5, cost: 500, mileage: 0 }]);
  });
});

describe('saving transactions', () => {
  const base = { id: 'tx_9', date: '2026-10-02', amount: 900, type: 'Expense', accountId: 'acc_1', description: 'x' } as any;

  it('sends fuel details from metadata and strips metadata from the row', async () => {
    await addTransactionWithExtensions({ ...base, category: 'Fuel', metadata: { vehicleId: 'veh_1', liters: '9', odometer: '5000' } });
    const { fn, args } = state.rpcCalls[0];
    expect(fn).toBe('save_transaction');
    expect(args.fuel).toEqual({ vehicleId: 'veh_1', liters: 9, mileage: 5000 });
    expect(args.inv).toBeNull();
    expect(args.tx.metadata).toBeUndefined();
  });

  it('sends investment details and defaults the current value to the amount in the database', async () => {
    await addTransactionWithExtensions({ ...base, category: 'Savings', metadata: { assetName: 'Nifty', investmentType: 'Mutual Fund (IN)', units: '3' } });
    expect(state.rpcCalls[0].args.inv).toMatchObject({ assetName: 'Nifty', investmentType: 'Mutual Fund (IN)', quantity: 3 });
  });

  it('sends no details for an ordinary transaction, so stale ones are cleared', async () => {
    await addTransactionWithExtensions({ ...base, category: 'Food' });
    expect(state.rpcCalls[0].args).toMatchObject({ fuel: null, inv: null });
  });

  it('gives a new transaction a tx_ id', async () => {
    await addTransactionWithExtensions({ ...base, id: 'import_1', category: 'Food' });
    expect(state.rpcCalls[0].args.tx.id).toMatch(/^tx_/);
  });
});
