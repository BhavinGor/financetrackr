import React, { useEffect, useRef, useState } from 'react';
import { FileText, Check, Fuel, Target } from 'lucide-react';
import {
    accounts, budgets, earnedOct, fuel, goal, goalLeft, goalPerMonth, inr, keptOct, months, netWorth, signed, spentOct, statement,
} from './data';

/** Eases a figure from its last value to the next. */
export const useCount = (target: number, ms = 900) => {
    const [v, setV] = useState(target);
    const from = useRef(target);
    useEffect(() => {
        const start = performance.now();
        const a = from.current;
        if (a === target || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            setV(target);
            from.current = target;
            return;
        }
        let raf = 0;
        const tick = (t: number) => {
            const k = Math.min(1, (t - start) / ms);
            const e = 1 - Math.pow(1 - k, 3);
            setV(a + (target - a) * e);
            if (k < 1) raf = requestAnimationFrame(tick);
            else from.current = target;
        };
        raf = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf);
    }, [target, ms]);
    return v;
};

const Chip = ({ children, on }: { children: React.ReactNode; on: boolean }) => (
    <span className={`fx-chip ${on ? 'is-on' : ''}`} aria-hidden={!on}>{children}</span>
);

/** The pinned hero fragment: a statement that sorts itself. */
export const StatementCard = ({ sorted, settled }: { sorted: number; settled: boolean }) => {
    const spent = useCount(settled ? spentOct : 0);
    const kept = useCount(settled ? keptOct : 0);
    return (
        <div className="fx" data-ui>
            <div className="fx-head">
                <span className="fx-file"><FileText size={15} /> HDFC_Oct2026.pdf</span>
                <span className="fx-note">{sorted >= statement.length ? `${statement.length} lines sorted` : `${statement.length} lines found`}</span>
            </div>
            <ul className="fx-rows">
                {statement.map((r, i) => {
                    const on = i < sorted;
                    return (
                        <li key={r.raw} className={`fx-row ${on ? 'is-sorted' : ''}`}>
                            <span className="fx-date">{r.date}</span>
                            <span className="fx-desc">
                                <span className="fx-raw">{r.raw}</span>
                                <span className="fx-clean">{r.clean}</span>
                            </span>
                            <Chip on={on}>{r.category}</Chip>
                            <span className={`fx-amt ${r.amount > 0 ? 'is-in' : ''}`}>{signed(r.amount)}</span>
                        </li>
                    );
                })}
            </ul>
            <div className={`fx-sum ${settled ? 'is-on' : ''}`}>
                <div>
                    <span className="fx-sum-l">Spent so far</span>
                    <span className="fx-fig">{inr(spent)}</span>
                </div>
                <div>
                    <span className="fx-sum-l">Left after income</span>
                    <span className="fx-fig fx-fig-data">{inr(kept)}</span>
                </div>
            </div>
        </div>
    );
};

/* ---------- carousel panels ---------- */

export const SpendPanel = () => {
    const top = 60000;
    const sep = months[months.length - 2].spent;
    return (
        <div className="fx fx-panel" data-ui>
            <h3 className="fx-title">Spending by month</h3>
            <p className="fx-sub">October is to the 12th</p>
            <div className="fx-chart">
                {[0, 20000, 40000, 60000].map((t) => (
                    <span key={t} className="fx-tick" style={{ bottom: `${(t / top) * 100}%` }}>{t === 0 ? '0' : `${t / 1000}k`}</span>
                ))}
                <div className="fx-bars">
                    {months.map((m, i) => (
                        <div key={m.m} className="fx-bar-col">
                            <div className={`fx-bar ${i === months.length - 1 ? 'is-now' : ''}`} style={{ height: `${(m.spent / top) * 100}%` }} />
                            <span className="fx-bar-l">{m.m}</span>
                        </div>
                    ))}
                </div>
            </div>
            <p className="fx-foot">September closed at {inr(sep)}; October is at {inr(spentOct)}, {inr(spentOct - sep)} more, with 19 days to go.</p>
        </div>
    );
};

export const BudgetPanel = () => (
    <div className="fx fx-panel" data-ui>
        <h3 className="fx-title">October budgets</h3>
        <p className="fx-sub">Monthly limits by category</p>
        <ul className="fx-list">
            {budgets.map((b) => {
                const over = b.spent > b.limit;
                return (
                    <li key={b.category} className="fx-budget">
                        <div className="fx-budget-top">
                            <span>{b.category}</span>
                            <span className={over ? 'fx-neg' : ''}>{over ? `${inr(b.spent - b.limit)} over` : `${inr(b.limit - b.spent)} left`}</span>
                        </div>
                        <div className="fx-track"><div className={`fx-fill ${over ? 'is-over' : ''}`} style={{ width: `${Math.min(100, (b.spent / b.limit) * 100)}%` }} /></div>
                        <div className="fx-budget-bot"><span>{inr(b.spent)} spent</span><span>of {inr(b.limit)}</span></div>
                    </li>
                );
            })}
        </ul>
    </div>
);

export const AccountsPanel = () => (
    <div className="fx fx-panel" data-ui>
        <h3 className="fx-title">Net worth</h3>
        <p className="fx-big">{inr(netWorth)}</p>
        <ul className="fx-list">
            {accounts.map((a) => (
                <li key={a.name} className="fx-acc">
                    <span><b>{a.name}</b><i>{a.kind}</i></span>
                    <span className={a.balance < 0 ? 'fx-neg' : ''}>{a.balance < 0 ? '−' : ''}{inr(a.balance)}</span>
                </li>
            ))}
        </ul>
    </div>
);

export const GoalPanel = () => {
    const pct = Math.round((goal.saved / goal.target) * 100);
    return (
        <div className="fx fx-panel" data-ui>
            <h3 className="fx-title"><Target size={16} /> {goal.name}</h3>
            <p className="fx-big">{inr(goal.saved)} <span className="fx-of">of {inr(goal.target)}</span></p>
            <div className="fx-track fx-track-lg"><div className="fx-fill" style={{ width: `${pct}%` }} /></div>
            <div className="fx-budget-bot"><span>{pct}% saved</span><span>{goal.monthsLeft} months left</span></div>
            <p className="fx-foot">Put aside {inr(goalPerMonth)} a month to reach {inr(goal.target)} by 31 December. {inr(goalLeft)} to go.</p>
        </div>
    );
};

export const FuelPanel = () => (
    <div className="fx fx-panel" data-ui>
        <h3 className="fx-title"><Fuel size={16} /> Activa 6G</h3>
        <p className="fx-big">{fuel[fuel.length - 1].kmpl.toFixed(1)} <span className="fx-of">km per litre, last fill-up</span></p>
        <table className="fx-table">
            <thead><tr><th>Fill-up</th><th>Litres</th><th>Cost</th><th>Per km</th></tr></thead>
            <tbody>
                {fuel.map((f) => (
                    <tr key={f.date}><td>{f.date}</td><td>{f.litres.toFixed(1)}</td><td>{inr(f.cost)}</td><td>₹{f.perKm.toFixed(2)}</td></tr>
                ))}
            </tbody>
        </table>
    </div>
);

export const panels = [
    { node: <SpendPanel />, name: 'Spending, month by month', line: 'See this month against the last five, with the running total as of today.' },
    { node: <BudgetPanel />, name: 'Budgets that say what is left', line: 'Each category shows what remains, and turns red only when you cross the limit.' },
    { node: <AccountsPanel />, name: 'Every account, one net worth', line: 'Banks, cards, wallets and demat, added up. Credit card dues count against you.' },
    { node: <GoalPanel />, name: 'Goals with a monthly figure', line: 'Pick a target and a date. The page works out what to set aside each month.' },
    { node: <FuelPanel />, name: 'What each kilometre costs', line: 'Log fill-ups and see efficiency and rupees per kilometre for every vehicle.' },
];

/* ---------- how-it-works fragment, four stages ---------- */

const shop = budgets.find((b) => b.category === 'Shopping')!;
const shoppingOver = shop.spent - shop.limit;

export const StageFragment = ({ stage }: { stage: number }) => {
    return (
        <div className="fx fx-stage" data-ui>
            <div key={stage} className="fx-stage-in">
                {stage === 0 && (
                    <div className="fx-drop">
                        <FileText size={28} />
                        <b>Drop a bank statement here</b>
                        <span>PDF, up to 20 pages</span>
                        <div className="fx-file-pill"><FileText size={14} /> HDFC_Oct2026.pdf · 214 KB</div>
                    </div>
                )}
                {stage === 1 && (
                    <div>
                        <h3 className="fx-title">Reading HDFC_Oct2026.pdf</h3>
                        <p className="fx-sub">Page 2 of 3</p>
                        <div className="fx-track fx-track-lg"><div className="fx-fill fx-fill-run" /></div>
                        <ul className="fx-read">
                            {statement.slice(0, 5).map((r) => (
                                <li key={r.raw}><span>{r.date}</span><span>{r.raw}</span><span>{signed(r.amount)}</span></li>
                            ))}
                        </ul>
                    </div>
                )}
                {stage === 2 && (
                    <div>
                        <h3 className="fx-title">Check what it found</h3>
                        <p className="fx-sub">Change any category before saving</p>
                        <ul className="fx-rows">
                            {statement.slice(0, 5).map((r, i) => (
                                <li key={r.raw} className="fx-row is-sorted">
                                    <span className="fx-date">{r.date}</span>
                                    <span className="fx-desc"><span className="fx-clean" style={{ position: 'static', opacity: 1 }}>{r.clean}</span></span>
                                    <span className={`fx-chip is-on ${i === 1 ? 'is-pick' : ''}`}>{r.category}</span>
                                    <span className={`fx-amt ${r.amount > 0 ? 'is-in' : ''}`}>{signed(r.amount)}</span>
                                </li>
                            ))}
                        </ul>
                        <button className="fx-save" tabIndex={-1}>Save {statement.length} transactions</button>
                    </div>
                )}
                {stage === 3 && (
                    <div>
                        <h3 className="fx-title">October so far</h3>
                        <div className="fx-two">
                            <div><span className="fx-sum-l">Came in</span><span className="fx-fig">{inr(earnedOct)}</span></div>
                            <div><span className="fx-sum-l">Went out</span><span className="fx-fig">{inr(spentOct)}</span></div>
                        </div>
                        <p className="fx-big fx-big-data">{inr(keptOct)}</p>
                        <p className="fx-foot"><Check size={14} className="inline -mt-0.5" /> Left after {inr(spentOct)} out, {inr(earnedOct)} in. Shopping is {inr(shoppingOver)} over budget.</p>
                    </div>
                )}
            </div>
        </div>
    );
};
