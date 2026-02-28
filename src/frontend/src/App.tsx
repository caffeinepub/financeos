import { useState, useEffect } from 'react';
import { Toaster } from '@/components/ui/sonner';
import { getSettings, setSettings } from './lib/finance';
import Sidebar from './components/Sidebar';
import BottomNav from './components/BottomNav';
import Dashboard from './pages/Dashboard';
import Transactions from './pages/Transactions';
import CreditCards from './pages/CreditCards';
import Accounts from './pages/Accounts';
import People from './pages/People';
import Goals from './pages/Goals';
import Investments from './pages/Investments';
import RecurringPayments from './pages/RecurringPayments';
import Reports from './pages/Reports';
import Settings from './pages/Settings';

export type PageId =
  | 'dashboard'
  | 'transactions'
  | 'creditcards'
  | 'accounts'
  | 'people'
  | 'goals'
  | 'investments'
  | 'recurring'
  | 'reports'
  | 'settings';

export default function App() {
  const [activePage, setActivePage] = useState<PageId>('dashboard');
  const [darkMode, setDarkMode] = useState(() => getSettings().darkMode);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [darkMode]);

  const handleDarkModeChange = (val: boolean) => {
    setDarkMode(val);
    const s = getSettings();
    setSettings({ ...s, darkMode: val });
  };

  const renderPage = () => {
    switch (activePage) {
      case 'dashboard': return <Dashboard onNavigate={setActivePage} />;
      case 'transactions': return <Transactions />;
      case 'creditcards': return <CreditCards />;
      case 'accounts': return <Accounts />;
      case 'people': return <People />;
      case 'goals': return <Goals />;
      case 'investments': return <Investments />;
      case 'recurring': return <RecurringPayments />;
      case 'reports': return <Reports />;
      case 'settings': return <Settings darkMode={darkMode} onDarkModeChange={handleDarkModeChange} />;
      default: return <Dashboard onNavigate={setActivePage} />;
    }
  };

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      {/* Desktop Sidebar */}
      <div className="hidden md:flex">
        <Sidebar activePage={activePage} onNavigate={setActivePage} />
      </div>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto scrollbar-thin pb-16 md:pb-0">
          {renderPage()}
        </div>
        {/* Mobile Bottom Nav */}
        <div className="md:hidden fixed bottom-0 left-0 right-0 z-50">
          <BottomNav activePage={activePage} onNavigate={setActivePage} />
        </div>
      </main>

      <Toaster position="top-right" richColors />
    </div>
  );
}
