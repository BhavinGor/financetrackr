import { describe, it, expect, vi, afterEach } from 'vitest';

vi.mock('../../services/supabase/database', () => ({
  fetchBudgets: async () => [],
  saveBudgetsToDb: async () => {},
}));

import { calculateBudgetSpent } from '../budgetStore';
import { TransactionType } from '../../types';

afterEach(() => vi.useRealTimers());

const tx = (over: Record<string, unknown>) => ({
  id: 'x', date: '2026-10-05', amount: 100, type: TransactionType.EXPENSE,
  category: 'Food', description: '', accountId: 'a', ...over,
}) as any;

describe('calculateBudgetSpent', () => {
  it('counts only this month\'s expenses in the category', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-20T10:00:00'));
    const spent = calculateBudgetSpent('Food', [
      tx({ amount: 525 }),
      tx({ amount: 999, category: 'Fuel' }),
      tx({ amount: 80000, type: TransactionType.INCOME }),
      tx({ amount: 300, date: '2026-09-28' }),
    ]);
    expect(spent).toBe(525);
  });
});
