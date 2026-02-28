import { cn } from '@/lib/utils';
import { formatINR } from '../lib/finance';

interface PageHeaderProps {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}

export function PageHeader({ title, description, actions }: PageHeaderProps) {
  return (
    <div className="flex items-start justify-between gap-4 mb-6">
      <div>
        <h1 className="text-xl font-semibold text-foreground">{title}</h1>
        {description && <p className="text-sm text-muted-foreground mt-0.5">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 flex-shrink-0">{actions}</div>}
    </div>
  );
}

interface StatCardProps {
  label: string;
  value: number | string;
  isCurrency?: boolean;
  trend?: 'up' | 'down' | 'neutral';
  trendValue?: string;
  icon?: React.ReactNode;
  className?: string;
  valueClassName?: string;
}

export function StatCard({ label, value, isCurrency, icon, className, valueClassName }: StatCardProps) {
  const displayValue = isCurrency && typeof value === 'number' ? formatINR(value) : value;
  return (
    <div className={cn('stat-card', className)}>
      <div className="flex items-start justify-between">
        <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">{label}</p>
        {icon && <div className="text-muted-foreground">{icon}</div>}
      </div>
      <p className={cn('text-2xl font-semibold mt-2 font-mono tracking-tight', valueClassName)}>
        {String(displayValue)}
      </p>
    </div>
  );
}

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      {icon && <div className="text-muted-foreground mb-4 opacity-50">{icon}</div>}
      <h3 className="text-sm font-medium text-foreground">{title}</h3>
      {description && <p className="text-sm text-muted-foreground mt-1 max-w-sm">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

interface BadgeStatusProps {
  status: string;
  className?: string;
}

const STATUS_STYLES: Record<string, string> = {
  pending: 'bg-warning/10 text-warning border-warning/30',
  credited: 'bg-success/10 text-success border-success/30',
  adjusted: 'bg-info/10 text-info border-info/30',
  not_received: 'bg-destructive/10 text-destructive border-destructive/30',
  claimed: 'bg-info/10 text-info border-info/30',
  reimbursed: 'bg-success/10 text-success border-success/30',
  none: 'bg-muted text-muted-foreground border-border',
  active: 'bg-success/10 text-success border-success/30',
  overdue: 'bg-destructive/10 text-destructive border-destructive/30',
  paid: 'bg-success/10 text-success border-success/30',
};

const STATUS_LABELS: Record<string, string> = {
  pending: 'Pending',
  credited: 'Credited',
  adjusted: 'Adjusted',
  not_received: 'Not Received',
  claimed: 'Claimed',
  reimbursed: 'Reimbursed',
  none: 'N/A',
  active: 'Active',
  overdue: 'Overdue',
  paid: 'Paid',
};

export function StatusBadge({ status, className }: BadgeStatusProps) {
  const style = STATUS_STYLES[status] || 'bg-muted text-muted-foreground border-border';
  const label = STATUS_LABELS[status] || status;
  return (
    <span className={cn('inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border', style, className)}>
      {label}
    </span>
  );
}

export function SectionCard({ title, children, actions }: { title?: string; children: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="finance-card overflow-hidden">
      {title && (
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </div>
  );
}

export function AmountDisplay({
  amount,
  className,
  compact = false,
}: {
  amount: number;
  className?: string;
  compact?: boolean;
}) {
  const formatted = compact
    ? (Math.abs(amount) >= 1000 ? `₹${(amount / 1000).toFixed(1)}K` : formatINR(amount))
    : formatINR(amount);
  return (
    <span
      className={cn(
        'font-mono font-medium',
        amount > 0 ? 'text-success' : amount < 0 ? 'text-destructive' : 'text-foreground',
        className,
      )}
    >
      {formatted}
    </span>
  );
}
