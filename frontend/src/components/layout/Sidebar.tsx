import React from 'react';
import {
    LayoutDashboard,
    ReceiptIndianRupee,
    WalletCards,
    Car,
    PiggyBank,
    Target,
    LogOut,
    Settings,
    Menu,
    X,
} from 'lucide-react';
import { ViewState } from '../../types';
import { useAuthStore } from '../../stores/authStore';
import { Mark, Wordmark } from '../brand/Mark';

interface SidebarProps {
    currentView: ViewState;
    onViewChange: (view: ViewState) => void;
    onLogout: () => void;
    isOpen?: boolean;
    onClose?: () => void;
}

type NavItem = { id: ViewState; label: string; icon: React.ReactNode };

const groups: { label?: string; items: NavItem[] }[] = [
    { items: [{ id: 'dashboard', label: 'Overview', icon: <LayoutDashboard size={17} strokeWidth={1.6} /> }] },
    {
        label: 'Money',
        items: [
            { id: 'transactions', label: 'Transactions', icon: <ReceiptIndianRupee size={17} strokeWidth={1.6} /> },
            { id: 'accounts', label: 'Accounts', icon: <WalletCards size={17} strokeWidth={1.6} /> },
            { id: 'budget', label: 'Budget', icon: <PiggyBank size={17} strokeWidth={1.6} /> },
        ],
    },
    {
        label: 'Growth and goals',
        items: [
            { id: 'savings', label: 'Savings and goals', icon: <Target size={17} strokeWidth={1.6} /> },
            { id: 'vehicles', label: 'Vehicles', icon: <Car size={17} strokeWidth={1.6} /> },
        ],
    },
];

const titles: Record<string, string> = {
    dashboard: 'Overview',
    transactions: 'Transactions',
    accounts: 'Accounts',
    budget: 'Budget',
    savings: 'Savings and goals',
    vehicles: 'Vehicles',
    settings: 'Settings',
    profile: 'Settings',
};

export const MobileBar = ({ currentView, onOpen }: { currentView: ViewState; onOpen: () => void }) => (
    <div className="md:hidden sticky top-0 z-30 h-12 px-4 flex items-center justify-between bg-[var(--soot)] text-white">
        <div className="flex items-center gap-2.5">
            <Mark size={22} />
            <span className="font-display text-lg tracking-[-0.01em]">{titles[currentView] ?? 'FinanceTrackr'}</span>
        </div>
        <button onClick={onOpen} aria-label="Open menu" className="p-2 -mr-2 text-white/80 hover:text-white">
            <Menu size={20} />
        </button>
    </div>
);

export const Sidebar = ({ currentView, onViewChange, onLogout, isOpen = true, onClose }: SidebarProps) => {
    const { session } = useAuthStore();
    const email = session?.user?.email || 'user@example.com';
    const name = (session?.user?.user_metadata?.full_name as string | undefined) || email.split('@')[0];

    const go = (view: ViewState) => {
        onViewChange(view);
        onClose?.();
    };

    const itemClass = (active: boolean) =>
        `w-full flex items-center gap-3 h-9 px-3 rounded-md text-sm transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lime)] ${
            active ? 'bg-white/10 text-white' : 'text-[#a7abb3] hover:text-white hover:bg-white/5'
        }`;

    return (
        <>
            {isOpen && <div className="md:hidden fixed inset-0 z-30 bg-black/60" onClick={onClose} aria-hidden="true" />}
            <aside
                className={`fixed md:static inset-y-0 left-0 z-40 w-[248px] flex-shrink-0 bg-[var(--soot)] text-white flex flex-col transition-transform duration-300 ease-out ${
                    isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
                }`}
            >
                <div className="h-16 flex items-center justify-between pl-5 pr-3">
                    <div className="flex items-center gap-3">
                        <Mark size={28} />
                        <Wordmark className="text-white text-[21px]" />
                    </div>
                    <button onClick={onClose} aria-label="Close menu" className="md:hidden p-2 text-white/70 hover:text-white">
                        <X size={18} />
                    </button>
                </div>

                <nav className="flex-1 px-3 pt-4 overflow-y-auto" aria-label="Main">
                    {groups.map((g, i) => (
                        <div key={i} className={i === 0 ? '' : 'mt-7'}>
                            {g.label && <p className="px-3 mb-2 text-[13px] text-[#9096a2]">{g.label}</p>}
                            <div className="space-y-0.5">
                                {g.items.map((item) => {
                                    const active = currentView === item.id;
                                    return (
                                        <button
                                            key={item.id}
                                            onClick={() => go(item.id)}
                                            aria-current={active ? 'page' : undefined}
                                            className={itemClass(active)}
                                        >
                                            <span className={active ? 'text-[var(--lime)]' : ''}>{item.icon}</span>
                                            <span>{item.label}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    ))}
                </nav>

                <div className="px-3 pb-3 space-y-0.5">
                    <button
                        onClick={() => go('settings')}
                        aria-current={currentView === 'settings' || currentView === 'profile' ? 'page' : undefined}
                        className={itemClass(currentView === 'settings' || currentView === 'profile')}
                    >
                        <Settings size={17} strokeWidth={1.6} />
                        <span>Settings</span>
                    </button>
                    <button onClick={onLogout} className={itemClass(false)}>
                        <LogOut size={17} strokeWidth={1.6} />
                        <span>Sign out</span>
                    </button>
                </div>

                <div className="mx-3 mb-4 mt-1 flex items-center gap-3 rounded-md bg-white/5 p-3">
                    <div className="w-8 h-8 rounded-full bg-[var(--lime)] text-[var(--soot)] flex items-center justify-center text-[13px] font-semibold">
                        {name.substring(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                        <p className="text-sm text-white truncate">{name}</p>
                        <p className="text-[13px] text-[#8b909b] truncate">{email}</p>
                    </div>
                </div>
            </aside>
        </>
    );
};
