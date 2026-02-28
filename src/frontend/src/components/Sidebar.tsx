import {
  LayoutDashboard,
  ArrowLeftRight,
  CreditCard,
  Building2,
  Users,
  Target,
  TrendingUp,
  RefreshCw,
  BarChart3,
  Settings,
  ChevronLeft,
  ChevronRight,
  Wallet,
} from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';
import type { PageId } from '../App';

const NAV_ITEMS: { id: PageId; label: string; icon: React.ElementType; shortLabel: string }[] = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard },
  { id: 'transactions', label: 'Transactions', shortLabel: 'Txns', icon: ArrowLeftRight },
  { id: 'creditcards', label: 'Credit Cards', shortLabel: 'Cards', icon: CreditCard },
  { id: 'accounts', label: 'Accounts', shortLabel: 'Accts', icon: Building2 },
  { id: 'people', label: 'People', shortLabel: 'People', icon: Users },
  { id: 'goals', label: 'Goals', shortLabel: 'Goals', icon: Target },
  { id: 'investments', label: 'Investments', shortLabel: 'Invest', icon: TrendingUp },
  { id: 'recurring', label: 'Recurring', shortLabel: 'Recur', icon: RefreshCw },
  { id: 'reports', label: 'Reports', shortLabel: 'Reports', icon: BarChart3 },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings },
];

interface SidebarProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
}

export default function Sidebar({ activePage, onNavigate }: SidebarProps) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside
      className={cn(
        'flex flex-col h-screen bg-sidebar border-r border-sidebar-border transition-all duration-300',
        collapsed ? 'w-[64px]' : 'w-[220px]',
      )}
    >
      {/* Logo */}
      <div className={cn('flex items-center gap-3 px-4 py-5 border-b border-sidebar-border', collapsed && 'px-3 justify-center')}>
        <div className="w-8 h-8 rounded-lg bg-sidebar-primary flex items-center justify-center flex-shrink-0">
          <Wallet className="w-4 h-4 text-sidebar-primary-foreground" />
        </div>
        {!collapsed && (
          <div>
            <p className="text-sidebar-foreground font-semibold text-sm leading-none">FinanceOS</p>
            <p className="text-sidebar-accent-foreground/60 text-xs mt-0.5">Personal Finance</p>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 px-2 py-3 space-y-0.5 overflow-y-auto scrollbar-thin">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              title={collapsed ? item.label : undefined}
              type="button"
              className={cn(
                'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                collapsed ? 'justify-center px-2' : '',
                isActive
                  ? 'bg-sidebar-accent text-sidebar-primary'
                  : 'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
              )}
            >
              <Icon className="w-4 h-4 flex-shrink-0" />
              {!collapsed && <span>{item.label}</span>}
            </button>
          );
        })}
      </nav>

      {/* Collapse Toggle */}
      <div className="px-2 pb-4 border-t border-sidebar-border pt-3">
        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          className={cn(
            'w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-colors',
            collapsed ? 'justify-center px-2' : '',
          )}
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : (
            <>
              <ChevronLeft className="w-4 h-4" />
              <span>Collapse</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
}
