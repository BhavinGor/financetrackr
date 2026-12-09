import React, { useEffect } from 'react';
import { Sidebar, MobileBar } from './components/layout/Sidebar';
import { Dashboard } from './pages/Dashboard';
import { TransactionsPage } from './pages/Transactions';
import { AccountsPage } from './pages/Accounts';
import { BudgetPage } from './pages/Budget';
import { VehiclesPage } from './pages/Vehicles';
import { SavingsPage } from './pages/Savings';
import { SettingsPage } from './pages/Profile';
import { LoginPage } from './pages/Login';
import { LandingPage } from './pages/Landing';
import { isDemo, seedDemo } from './demo/seed';
import { supabase } from './services/supabase/client';
import { Mark } from './components/brand/Mark';
import { ViewState } from './types/index';
import { useAuthStore } from './stores/authStore';
import { useTransactionStore } from './stores/transactionStore';
import { useAccountStore } from './stores/accountStore';
import { useBudgetStore } from './stores/budgetStore';
import { useVehicleStore } from './stores/vehicleStore';

const App = () => {
  const [currentView, setCurrentView] = React.useState<ViewState>(() => {
    return (localStorage.getItem('financeTrackr_activeTab') as ViewState) || 'dashboard';
  });

  const [menuOpen, setMenuOpen] = React.useState(false);
  const [authMode, setAuthMode] = React.useState<'signin' | 'signup' | null>(null);
  const [prefillEmail, setPrefillEmail] = React.useState('');

  const { session, loading: authLoading, setSession, signOut } = useAuthStore();
  const { transactions, loading: txLoading, load: loadTransactions } = useTransactionStore();
  const { accounts, loading: accLoading, load: loadAccounts } = useAccountStore();
  const { budgets, loading: budLoading, load: loadBudgets } = useBudgetStore();
  const { vehicles, loading: vehLoading, load: loadVehicles } = useVehicleStore();

  useEffect(() => {
    localStorage.setItem('financeTrackr_activeTab', currentView);
  }, [currentView]);

  const [loadError, setLoadError] = React.useState<string | null>(null);

  const loadAll = React.useCallback(async (showLoading = false) => {
    setLoadError(null);
    if (showLoading) {
      useTransactionStore.setState({ loading: true });
      useAccountStore.setState({ loading: true });
      useVehicleStore.setState({ loading: true });
      useBudgetStore.setState({ loading: true });
    }
    try {
      await Promise.all([
        loadTransactions(),
        loadAccounts(),
        loadVehicles(),
      ]);
      await loadBudgets(useTransactionStore.getState().transactions);
    } catch (e: any) {
      console.error('Could not load your data', e);
      setLoadError(e?.message || 'Request failed');
    } finally {
      // A failed load must not leave the app on the loading screen.
      useBudgetStore.setState({ loading: false });
    }
  }, []);

  useEffect(() => {
    if (isDemo()) {
      seedDemo();
      return;
    }
    const init = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setSession(session);
      if (!session) {
        useTransactionStore.setState({ loading: false });
        useAccountStore.setState({ loading: false });
        useVehicleStore.setState({ loading: false });
        useBudgetStore.setState({ loading: false });
        return;
      }
      await loadAll();
    };

    init();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) {
        init();
      } else {
        useTransactionStore.setState({ transactions: [], fuelLogs: [], investments: [], loading: false });
        useAccountStore.setState({ accounts: [], loading: false });
        useVehicleStore.setState({ vehicles: [], loading: false });
        useBudgetStore.setState({ budgets: [], loading: false });
      }
    });

    return () => { subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!isDemo()) {
      useBudgetStore.getState().refreshSpent(transactions);
    }
  }, [transactions]);

  const loading = authLoading || txLoading || accLoading || budLoading || vehLoading;

  if (!loading && session && loadError) {
    return (
      <div className="min-h-screen bg-[var(--soot)] flex items-center justify-center px-6">
        <div role="alert" className="max-w-sm text-center">
          <Mark size={44} className="mx-auto" />
          <p className="font-display text-2xl text-white mt-5">We could not reach your ledger</p>
          <p className="text-sm text-white/60 mt-2">{loadError}. Check your connection and that the server is running, then try again.</p>
          <div className="flex justify-center gap-3 mt-6">
            <button onClick={() => loadAll(true)} className="h-10 px-4 rounded-md bg-[var(--lime)] text-[var(--ink)] text-sm font-medium focus-ring">Try again</button>
            <button onClick={signOut} className="h-10 px-4 rounded-md border border-white/20 text-white text-sm focus-ring">Sign out</button>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--soot)] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Mark size={44} className="animate-pulse" />
          <p className="font-display text-xl text-white/80">Opening your ledger</p>
        </div>
      </div>
    );
  }

  if (!session) {
    if (authMode) {
      return <LoginPage initialMode={authMode} initialEmail={prefillEmail} onBack={() => setAuthMode(null)} />;
    }
    return <LandingPage onSignIn={() => setAuthMode('signin')} onSignUp={(email) => { setPrefillEmail(email ?? ''); setAuthMode('signup'); }} />;
  }

  const renderContent = () => {
    switch (currentView) {
      case 'dashboard':
        return <Dashboard accounts={accounts} transactions={transactions} budgets={budgets} onSyncGmail={async () => {}} />;
      case 'transactions':
        return <TransactionsPage />;
      case 'accounts':
        return <AccountsPage />;
      case 'vehicles':
        return <VehiclesPage />;
      case 'budget':
        return <BudgetPage />;
      case 'savings':
        return <SavingsPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <Dashboard accounts={accounts} transactions={transactions} budgets={budgets} onSyncGmail={async () => {}} />;
    }
  };

  return (
    <div className="flex h-screen bg-ground overflow-hidden font-sans text-[var(--text)]">
      <Sidebar
        currentView={currentView}
        onViewChange={setCurrentView}
        onLogout={signOut}
        isOpen={menuOpen}
        onClose={() => setMenuOpen(false)}
      />
      <div className="flex-1 min-w-0 flex flex-col">
        <MobileBar currentView={currentView} onOpen={() => setMenuOpen(true)} />
        <main className="flex-1 overflow-auto">
          <div key={currentView} className="px-4 py-6 md:px-10 md:pt-10 md:pb-16 max-w-[1240px] mx-auto min-h-full animate-in">
            {renderContent()}
          </div>
        </main>
      </div>
    </div>
  );
};

export default App;
