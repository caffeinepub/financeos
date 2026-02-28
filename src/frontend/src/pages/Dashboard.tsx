import { useMemo } from 'react';
import {
  TrendingUp, TrendingDown, CreditCard, Wallet, Target,
  AlertTriangle, Calendar, Users, ArrowRight, Activity,
} from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import {
  useAllData,
} from '../hooks/useQueries';
import {
  formatINR,
  formatINRCompact,
  fromNanoSeconds,
  getMonthKey,
  getCurrentMonthKey,
  daysUntil,
  formatDate,
  calcHealthScore,
  getHealthScoreLabel,
  getTransactionsExtended,
  getCreditCardsExtended,
  getPeopleExtended,
} from '../lib/finance';
import { StatCard, SectionCard, EmptyState } from '../components/shared';
import type { PageId } from '../App';
import { cn } from '@/lib/utils';

interface DashboardProps {
  onNavigate: (page: PageId) => void;
}

export default function Dashboard({ onNavigate }: DashboardProps) {
  const { data, isLoading } = useAllData();

  const stats = useMemo(() => {
    if (!data) return null;

    const currentMonth = getCurrentMonthKey();
    const txExt = getTransactionsExtended();
    const ccExt = getCreditCardsExtended();

    // Monthly transactions
    const monthlyTxns = data.transactions.filter((t) => {
      const d = fromNanoSeconds(t.date);
      return getMonthKey(d) === currentMonth;
    });

    const income = monthlyTxns
      .filter((t) => t.transactionType === 'Income')
      .reduce((s, t) => s + t.amount, 0);

    const expenses = monthlyTxns
      .filter((t) => t.transactionType === 'Expense' && t.paymentMethod !== 'CreditCard')
      .reduce((s, t) => s + t.amount, 0);

    const ccSpending = monthlyTxns
      .filter((t) => t.paymentMethod === 'CreditCard' && t.transactionType === 'Expense')
      .reduce((s, t) => s + t.amount, 0);

    const netSavings = income - expenses - ccSpending;
    const savingsRate = income > 0 ? (netSavings / income) * 100 : 0;

    // Total cashback
    let totalCashback = 0;
    let pendingCashback = 0;
    data.transactions.forEach((t) => {
      const ext = txExt[t.id.toString()];
      if (ext) {
        if (ext.cashbackReceived) totalCashback += ext.cashbackReceived;
        if (ext.cashbackStatus === 'pending' && ext.expectedCashback) {
          pendingCashback += ext.expectedCashback;
        }
      }
    });

    // CC outstanding
    let ccOutstanding = 0;
    data.creditCards.forEach((cc) => {
      const ccExtData = ccExt[cc.id.toString()];
      const paidMonths = ccExtData?.paidCycles?.map((p) => p.cycleMonth) ?? [];
      const currentCycleSpend = data.transactions
        .filter((t) => {
          const ext = txExt[t.id.toString()];
          return (
            ext?.creditCardId === cc.id.toString() &&
            t.transactionType === 'Expense' &&
            !paidMonths.includes(getMonthKey(fromNanoSeconds(t.date)))
          );
        })
        .reduce((s, t) => s + t.amount, 0);
      ccOutstanding += currentCycleSpend;
    });

    // Net worth
    const bankBalance = data.bankAccounts.reduce((s, a) => s + a.currentBalance, 0);
    const investmentValue = data.investments.reduce((s, i) => s + i.currentValue, 0);
    const receivables = data.people
      .filter((p) => p.balance > 0)
      .reduce((s, p) => s + p.balance, 0);
    const netWorth = bankBalance + investmentValue + receivables - ccOutstanding;

    // Goals funding
    const totalGoals = data.savingsGoals.reduce((s, g) => s + g.targetAmount, 0);
    const totalAllocated = data.savingsGoals.reduce((s, g) => s + g.allocatedAmount, 0);
    const goalsFundedPct = totalGoals > 0 ? (totalAllocated / totalGoals) * 100 : 0;

    // Previous month
    const prevDate = new Date();
    prevDate.setMonth(prevDate.getMonth() - 1);
    const prevMonth = getMonthKey(prevDate);
    const prevMonthExpenses = data.transactions
      .filter((t) => {
        const d = fromNanoSeconds(t.date);
        return getMonthKey(d) === prevMonth && t.transactionType === 'Expense';
      })
      .reduce((s, t) => s + t.amount, 0);
    const expenseGrowth = prevMonthExpenses > 0
      ? ((expenses + ccSpending - prevMonthExpenses) / prevMonthExpenses) * 100
      : 0;

    // CC utilization
    const totalCreditLimit = data.creditCards.reduce((s, c) => s + c.creditLimit, 0);
    const ccUtilization = totalCreditLimit > 0 ? (ccOutstanding / totalCreditLimit) * 100 : 0;

    const healthScore = calcHealthScore({
      savingsRate,
      expenseGrowth,
      ccUtilization,
      goalsFunded: goalsFundedPct,
    });

    // Upcoming payments (next 7 days)
    const upcoming7 = data.recurringPayments
      .filter((rp) => rp.isActive)
      .map((rp) => ({
        ...rp,
        daysLeft: daysUntil(
          new Date(Number(rp.nextDueDate / BigInt(1_000_000))).toISOString().split('T')[0],
        ),
      }))
      .filter((rp) => rp.daysLeft >= 0 && rp.daysLeft <= 7)
      .sort((a, b) => a.daysLeft - b.daysLeft);

    // Upcoming month total
    const thisMonthDue = data.recurringPayments
      .filter((rp) => {
        if (!rp.isActive) return false;
        const d = new Date(Number(rp.nextDueDate / BigInt(1_000_000)));
        return getMonthKey(d) === currentMonth;
      })
      .reduce((s, rp) => s + rp.amount, 0);

    // Projected EOD balance
    const projectedBalance = bankBalance - thisMonthDue - ccOutstanding + income;

    return {
      income, expenses, ccSpending, netSavings, savingsRate,
      totalCashback, pendingCashback, ccOutstanding,
      bankBalance, investmentValue, receivables, netWorth,
      goalsFundedPct, healthScore, upcoming7, thisMonthDue,
      projectedBalance, expenseGrowth,
    };
  }, [data]);

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          {['s1','s2','s3','s4','s5','s6','s7','s8'].map((k) => (
            <div key={k} className="stat-card animate-pulse">
              <div className="h-3 bg-muted rounded w-2/3 mb-3" />
              <div className="h-7 bg-muted rounded w-1/2" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  const healthLabel = stats ? getHealthScoreLabel(stats.healthScore) : { label: 'N/A', color: '' };

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            {new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
          </p>
        </div>
        <div className={cn(
          'flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-semibold border',
          stats?.healthScore && stats.healthScore >= 80 ? 'bg-success/10 text-success border-success/30' :
          stats?.healthScore && stats.healthScore >= 60 ? 'bg-chart-1/10 text-chart-1 border-chart-1/30' :
          stats?.healthScore && stats.healthScore >= 40 ? 'bg-warning/10 text-warning border-warning/30' :
          'bg-destructive/10 text-destructive border-destructive/30'
        )}>
          <Activity className="w-3.5 h-3.5" />
          <span>Health: {stats?.healthScore ?? 0}/100</span>
          <span className="font-normal opacity-70">·</span>
          <span>{healthLabel.label}</span>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard
          label="Income"
          value={stats?.income ?? 0}
          isCurrency
          valueClassName="text-success"
          icon={<TrendingUp className="w-4 h-4" />}
        />
        <StatCard
          label="Expenses"
          value={stats?.expenses ?? 0}
          isCurrency
          valueClassName="text-destructive"
          icon={<TrendingDown className="w-4 h-4" />}
        />
        <StatCard
          label="CC Spending"
          value={stats?.ccSpending ?? 0}
          isCurrency
          valueClassName="text-warning"
          icon={<CreditCard className="w-4 h-4" />}
        />
        <StatCard
          label="Net Savings"
          value={stats?.netSavings ?? 0}
          isCurrency
          valueClassName={stats?.netSavings && stats.netSavings > 0 ? 'text-success' : 'text-destructive'}
          icon={<Wallet className="w-4 h-4" />}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Net Worth Card */}
        <div className="finance-card p-5 md:col-span-1">
          <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium mb-4">Net Worth</p>
          <p className="text-3xl font-semibold font-mono text-foreground">
            {formatINRCompact(stats?.netWorth ?? 0)}
          </p>
          <div className="mt-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Bank Balances</span>
              <span className="font-mono font-medium text-success">{formatINRCompact(stats?.bankBalance ?? 0)}</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Investments</span>
              <span className="font-mono font-medium text-success">{formatINRCompact(stats?.investmentValue ?? 0)}</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Receivables</span>
              <span className="font-mono font-medium text-success">{formatINRCompact(stats?.receivables ?? 0)}</span>
            </div>
            <div className="flex items-center justify-between text-xs border-t border-border pt-2 mt-2">
              <span className="text-muted-foreground">CC Outstanding</span>
              <span className="font-mono font-medium text-destructive">-{formatINRCompact(stats?.ccOutstanding ?? 0)}</span>
            </div>
          </div>
        </div>

        {/* Savings & Cash Flow */}
        <div className="finance-card p-5">
          <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium mb-4">Savings</p>
          <div className="flex items-end gap-2 mb-3">
            <p className="text-2xl font-semibold font-mono">{stats?.savingsRate?.toFixed(1) ?? '0.0'}%</p>
            <p className="text-xs text-muted-foreground mb-1">savings rate</p>
          </div>
          <Progress
            value={Math.min(100, stats?.savingsRate ?? 0)}
            className="h-1.5 mb-4"
          />
          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">Cashback Earned</span>
              <span className="text-success font-mono">{formatINR(stats?.totalCashback ?? 0)}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">Pending Cashback</span>
              <span className="text-warning font-mono">{formatINR(stats?.pendingCashback ?? 0)}</span>
            </div>
          </div>
        </div>

        {/* Cash Flow Forecast */}
        <div className="finance-card p-5">
          <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium mb-4">Forecast</p>
          <p className="text-2xl font-semibold font-mono text-foreground">
            {formatINRCompact(stats?.projectedBalance ?? 0)}
          </p>
          <p className="text-xs text-muted-foreground mt-1 mb-4">Projected end-of-month</p>
          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">Current Balance</span>
              <span className="font-mono">{formatINRCompact(stats?.bankBalance ?? 0)}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">Monthly Dues</span>
              <span className="text-destructive font-mono">-{formatINR(stats?.thisMonthDue ?? 0)}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">CC Due</span>
              <span className="text-destructive font-mono">-{formatINR(stats?.ccOutstanding ?? 0)}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Upcoming Payments */}
        <SectionCard
          title="Due in 7 Days"
          actions={
            <Button variant="ghost" size="sm" onClick={() => onNavigate('recurring')} className="text-xs h-7 gap-1">
              View All <ArrowRight className="w-3 h-3" />
            </Button>
          }
        >
          {!stats?.upcoming7?.length ? (
            <EmptyState
              icon={<Calendar className="w-8 h-8" />}
              title="No upcoming payments"
              description="Nothing due in the next 7 days"
            />
          ) : (
            <div className="divide-y divide-border">
              {stats.upcoming7.map((rp) => (
                <div key={rp.id.toString()} className="flex items-center justify-between px-5 py-3">
                  <div className="flex items-center gap-3">
                    <div className={cn(
                      'w-1.5 h-8 rounded-full',
                      rp.daysLeft === 0 ? 'bg-destructive' :
                      rp.daysLeft <= 2 ? 'bg-warning' : 'bg-success'
                    )} />
                    <div>
                      <p className="text-sm font-medium">{rp.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {rp.daysLeft === 0 ? 'Today' : rp.daysLeft === 1 ? 'Tomorrow' : `In ${rp.daysLeft} days`}
                      </p>
                    </div>
                  </div>
                  <span className="text-sm font-mono font-medium">{formatINR(rp.amount)}</span>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        {/* People Balances */}
        <SectionCard
          title="People Balances"
          actions={
            <Button variant="ghost" size="sm" onClick={() => onNavigate('people')} className="text-xs h-7 gap-1">
              View All <ArrowRight className="w-3 h-3" />
            </Button>
          }
        >
          {!data?.people?.length ? (
            <EmptyState
              icon={<Users className="w-8 h-8" />}
              title="No people added"
              description="Track money owed to/from people"
            />
          ) : (
            <div className="divide-y divide-border">
              {data.people.slice(0, 5).map((p) => (
                <div key={p.id.toString()} className="flex items-center justify-between px-5 py-3">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-xs font-semibold">
                      {p.name[0].toUpperCase()}
                    </div>
                    <div>
                      <p className="text-sm font-medium">{p.name}</p>
                      <p className="text-xs text-muted-foreground">{p.personType}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className={cn('text-sm font-mono font-medium', p.balance > 0 ? 'text-success' : p.balance < 0 ? 'text-destructive' : 'text-muted-foreground')}>
                      {formatINR(Math.abs(p.balance))}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {p.balance > 0 ? 'owes me' : p.balance < 0 ? 'I owe' : 'settled'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>

      {/* Goals Progress */}
      {data?.savingsGoals?.length ? (
        <SectionCard
          title="Savings Goals"
          actions={
            <Button variant="ghost" size="sm" onClick={() => onNavigate('goals')} className="text-xs h-7 gap-1">
              View All <ArrowRight className="w-3 h-3" />
            </Button>
          }
        >
          <div className="p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.savingsGoals.map((goal) => {
              const pct = goal.targetAmount > 0 ? (goal.allocatedAmount / goal.targetAmount) * 100 : 0;
              return (
                <div key={goal.id.toString()} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Target className="w-3.5 h-3.5 text-muted-foreground" />
                      <span className="text-sm font-medium">{goal.name}</span>
                    </div>
                    <span className="text-xs text-muted-foreground">{pct.toFixed(0)}%</span>
                  </div>
                  <Progress value={Math.min(100, pct)} className="h-1.5" />
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>{formatINR(goal.allocatedAmount)}</span>
                    <span>{formatINR(goal.targetAmount)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </SectionCard>
      ) : null}

      {/* Alerts */}
      <AlertsSection stats={stats} data={data} />

      {/* Footer */}
      <footer className="text-center text-xs text-muted-foreground py-4">
        © 2026. Built with ❤️ using{' '}
        <a href="https://caffeine.ai" className="underline hover:text-foreground" target="_blank" rel="noopener noreferrer">
          caffeine.ai
        </a>
      </footer>
    </div>
  );
}

import type { ExportData } from '../backend.d';

type StatsType = {
  income: number;
  expenses: number;
  ccSpending: number;
  netSavings: number;
  savingsRate: number;
  totalCashback: number;
  pendingCashback: number;
  ccOutstanding: number;
  bankBalance: number;
  investmentValue: number;
  receivables: number;
  netWorth: number;
  goalsFundedPct: number;
  healthScore: number;
  upcoming7: Array<{ id: bigint; name: string; amount: number; daysLeft: number }>;
  thisMonthDue: number;
  projectedBalance: number;
  expenseGrowth: number;
};

function AlertsSection({
  stats,
  data,
}: {
  stats: StatsType | null;
  data: ExportData | undefined;
}) {
  if (!stats || !data) return null;

  const alerts: { type: 'warning' | 'error' | 'info'; message: string }[] = [];

  if (stats.savingsRate < 10 && stats.income > 0) {
    alerts.push({ type: 'warning', message: `Low savings rate: ${stats.savingsRate.toFixed(1)}% (target 20%)` });
  }
  if (stats.ccOutstanding > 0 && data.creditCards.length > 0) {
    const totalLimit = data.creditCards.reduce((s, c) => s + c.creditLimit, 0);
    const util = (stats.ccOutstanding / totalLimit) * 100;
    if (util > 70) {
      alerts.push({ type: 'error', message: `High CC utilization: ${util.toFixed(0)}% of limit used` });
    }
  }
  if (stats.pendingCashback > 0) {
    alerts.push({ type: 'info', message: `₹${stats.pendingCashback.toFixed(0)} cashback pending collection` });
  }

  if (!alerts.length) return null;

  return (
    <div className="space-y-2">
      {alerts.map((alert) => (
        <div
          key={alert.message}
          className={cn(
            'flex items-center gap-3 px-4 py-3 rounded-lg border text-sm',
            alert.type === 'error' ? 'bg-destructive/10 border-destructive/30 text-destructive' :
            alert.type === 'warning' ? 'bg-warning/10 border-warning/30 text-warning' :
            'bg-info/10 border-info/30 text-info',
          )}
        >
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          {alert.message}
        </div>
      ))}
    </div>
  );
}
