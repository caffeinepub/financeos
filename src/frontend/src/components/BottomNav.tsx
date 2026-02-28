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
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { PageId } from '../App';

const NAV_ITEMS: { id: PageId; label: string; icon: React.ElementType }[] = [
  { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
  { id: 'transactions', label: 'Txns', icon: ArrowLeftRight },
  { id: 'creditcards', label: 'Cards', icon: CreditCard },
  { id: 'accounts', label: 'Accts', icon: Building2 },
  { id: 'people', label: 'People', icon: Users },
  { id: 'goals', label: 'Goals', icon: Target },
  { id: 'investments', label: 'Invest', icon: TrendingUp },
  { id: 'recurring', label: 'Recur', icon: RefreshCw },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'settings', label: 'Config', icon: Settings },
];

interface BottomNavProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
}

export default function BottomNav({ activePage, onNavigate }: BottomNavProps) {
  return (
    <nav className="bg-sidebar border-t border-sidebar-border">
      <div className="flex items-center justify-around overflow-x-auto scrollbar-thin">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={cn(
                'flex flex-col items-center gap-0.5 px-2 py-2 min-w-[52px] text-[10px] font-medium transition-colors flex-shrink-0',
                isActive
                  ? 'text-sidebar-primary'
                  : 'text-sidebar-foreground/60',
              )}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
