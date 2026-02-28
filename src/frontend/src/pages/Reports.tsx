import { useMemo, useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend, LineChart, Line, AreaChart, Area,
} from 'recharts';
import { useAllData } from '../hooks/useQueries';
import {
  formatINR, formatINRCompact, fromNanoSeconds, getMonthKey,
  getTransactionsExtended,
} from '../lib/finance';
import { SectionCard } from '../components/shared';

const CHART_COLORS = ['#0ea5e9', '#22c55e', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#f97316', '#ec4899'];

function MonthLabel(date: Date): string {
  return date.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
}

export default function Reports() {
  const { data } = useAllData();
  const txExt = getTransactionsExtended();
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const transactions = useMemo(() => {
    if (!data?.transactions) return [];
    return data.transactions.filter((t) => {
      const d = fromNanoSeconds(t.date);
      const ds = d.toISOString().split('T')[0];
      if (dateFrom && ds < dateFrom) return false;
      if (dateTo && ds > dateTo) return false;
      return true;
    });
  }, [data?.transactions, dateFrom, dateTo]);

  // Category pie chart data
  const categoryData = useMemo(() => {
    const map: Record<string, number> = {};
    transactions
      .filter((t) => t.transactionType === 'Expense')
      .forEach((t) => {
        map[t.category] = (map[t.category] || 0) + t.amount;
      });
    return Object.entries(map)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 8);
  }, [transactions]);

  // Monthly income vs expense (last 6 months)
  const monthlyData = useMemo(() => {
    const months: Record<string, { month: string; income: number; expense: number }> = {};
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = getMonthKey(d);
      months[key] = { month: MonthLabel(d), income: 0, expense: 0 };
    }
    transactions.forEach((t) => {
      const key = getMonthKey(fromNanoSeconds(t.date));
      if (!months[key]) return;
      if (t.transactionType === 'Income') months[key].income += t.amount;
      else if (t.transactionType === 'Expense') months[key].expense += t.amount;
    });
    return Object.values(months);
  }, [transactions]);

  // Savings rate trend
  const savingsRateData = useMemo(() => {
    return monthlyData.map((m) => ({
      month: m.month,
      rate: m.income > 0 ? ((m.income - m.expense) / m.income) * 100 : 0,
    }));
  }, [monthlyData]);

  // Cashback trend
  const cashbackData = useMemo(() => {
    const months: Record<string, { month: string; expected: number; received: number }> = {};
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = getMonthKey(d);
      months[key] = { month: MonthLabel(d), expected: 0, received: 0 };
    }
    transactions.forEach((t) => {
      const key = getMonthKey(fromNanoSeconds(t.date));
      if (!months[key]) return;
      const ext = txExt[t.id.toString()];
      if (ext?.expectedCashback) months[key].expected += ext.expectedCashback;
      if (ext?.cashbackReceived) months[key].received += ext.cashbackReceived;
    });
    return Object.values(months);
  }, [transactions, txExt]);

  // Person-wise outstanding
  const personData = useMemo(() => {
    return (data?.people ?? [])
      .filter((p) => p.balance !== 0)
      .map((p) => ({ name: p.name, balance: Math.abs(p.balance), direction: p.balance > 0 ? 'receivable' : 'payable' }))
      .sort((a, b) => b.balance - a.balance)
      .slice(0, 8);
  }, [data?.people]);

  // CC usage
  const ccData = useMemo(() => {
    return (data?.creditCards ?? []).map((cc) => {
      const ccTxns = transactions.filter((t) => {
        const ext = txExt[t.id.toString()];
        return ext?.creditCardId === cc.id.toString() && t.transactionType === 'Expense';
      });
      const spent = ccTxns.reduce((s, t) => s + t.amount, 0);
      return { name: cc.name, spent, limit: cc.creditLimit, available: cc.creditLimit - spent };
    });
  }, [data?.creditCards, transactions, txExt]);

  const formatTooltipValue = (value: number) => formatINR(value);

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-5">
      <div className="flex items-center justify-between mb-2">
        <h1 className="text-xl font-semibold">Reports</h1>
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="h-8 text-xs px-2 border border-border rounded-lg bg-background text-foreground"
          />
          <span className="text-xs text-muted-foreground">to</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="h-8 text-xs px-2 border border-border rounded-lg bg-background text-foreground"
          />
        </div>
      </div>

      {/* Category Pie */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <SectionCard title="Expense by Category">
          <div className="p-4 h-64">
            {categoryData.length === 0 ? (
              <div className="flex items-center justify-center h-full text-sm text-muted-foreground">No data</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={categoryData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false}>
                    {categoryData.map((_, i) => (
                      <Cell key={`cell-${i}`} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: number) => formatINR(v)} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </SectionCard>

        {/* Monthly Income vs Expense */}
        <SectionCard title="Income vs Expense (6 months)">
          <div className="p-4 h-64">
            {monthlyData.every((m) => m.income === 0 && m.expense === 0) ? (
              <div className="flex items-center justify-center h-full text-sm text-muted-foreground">No data</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyData} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="oklch(var(--border))" />
                  <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                  <YAxis tickFormatter={(v) => formatINRCompact(v)} tick={{ fontSize: 10 }} />
                  <Tooltip formatter={(v: number) => formatINR(v)} />
                  <Legend />
                  <Bar dataKey="income" name="Income" fill={CHART_COLORS[1]} radius={[3, 3, 0, 0]} />
                  <Bar dataKey="expense" name="Expense" fill={CHART_COLORS[3]} radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </SectionCard>
      </div>

      {/* Savings Rate & Cashback */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <SectionCard title="Savings Rate Trend">
          <div className="p-4 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={savingsRateData} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(var(--border))" />
                <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                <YAxis tickFormatter={(v) => `${v.toFixed(0)}%`} tick={{ fontSize: 10 }} />
                <Tooltip formatter={(v: number) => `${v.toFixed(1)}%`} />
                <Line type="monotone" dataKey="rate" name="Savings Rate" stroke={CHART_COLORS[0]} strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>

        <SectionCard title="Cashback: Expected vs Received">
          <div className="p-4 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={cashbackData} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(var(--border))" />
                <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                <YAxis tickFormatter={(v) => formatINRCompact(v)} tick={{ fontSize: 10 }} />
                <Tooltip formatter={(v: number) => formatINR(v)} />
                <Legend />
                <Bar dataKey="expected" name="Expected" fill={CHART_COLORS[2]} radius={[3, 3, 0, 0]} />
                <Bar dataKey="received" name="Received" fill={CHART_COLORS[1]} radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>
      </div>

      {/* CC Usage & Person Balances */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {ccData.length > 0 && (
          <SectionCard title="Credit Card Usage">
            <div className="p-4 h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={ccData} layout="vertical" margin={{ top: 5, right: 40, left: 10, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="oklch(var(--border))" />
                  <XAxis type="number" tickFormatter={(v) => formatINRCompact(v)} tick={{ fontSize: 10 }} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 10 }} width={80} />
                  <Tooltip formatter={(v: number) => formatINR(v)} />
                  <Legend />
                  <Bar dataKey="spent" name="Spent" fill={CHART_COLORS[3]} radius={[0, 3, 3, 0]} />
                  <Bar dataKey="available" name="Available" fill={CHART_COLORS[1]} radius={[0, 3, 3, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </SectionCard>
        )}

        {personData.length > 0 && (
          <SectionCard title="Person-wise Outstanding">
            <div className="p-4 h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={personData} layout="vertical" margin={{ top: 5, right: 40, left: 10, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="oklch(var(--border))" />
                  <XAxis type="number" tickFormatter={(v) => formatINRCompact(v)} tick={{ fontSize: 10 }} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 10 }} width={70} />
                  <Tooltip formatter={(v: number) => formatINR(v)} />
                  <Bar dataKey="balance" name="Balance" fill={CHART_COLORS[0]} radius={[0, 3, 3, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </SectionCard>
        )}
      </div>

      {/* Savings Growth */}
      <SectionCard title="Monthly Savings Growth">
        <div className="p-4 h-56">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={monthlyData} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="oklch(var(--border))" />
              <XAxis dataKey="month" tick={{ fontSize: 10 }} />
              <YAxis tickFormatter={(v) => formatINRCompact(v)} tick={{ fontSize: 10 }} />
              <Tooltip formatter={(v: number) => formatINR(v)} />
              <Area
                type="monotone"
                dataKey="income"
                name="Income"
                stroke={CHART_COLORS[1]}
                fill={`${CHART_COLORS[1]}20`}
                strokeWidth={2}
              />
              <Area
                type="monotone"
                dataKey="expense"
                name="Expense"
                stroke={CHART_COLORS[3]}
                fill={`${CHART_COLORS[3]}20`}
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </SectionCard>

      <footer className="text-center text-xs text-muted-foreground py-4">
        © 2026. Built with love using{' '}
        <a href="https://caffeine.ai" className="underline hover:text-foreground" target="_blank" rel="noopener noreferrer">
          caffeine.ai
        </a>
      </footer>
    </div>
  );
}
