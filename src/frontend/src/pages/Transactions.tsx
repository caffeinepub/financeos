import { useState, useMemo } from 'react';
import { Plus, Search, Filter, Download, Pencil, Trash2, ArrowLeftRight, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

import { useAllData, useCreateTransaction } from '../hooks/useQueries';
import {
  formatINR, formatDate, fromNanoSeconds, toNanoSeconds, today,
  getCategories, getTransactionsExtended, setTransactionsExtended,
  generateId,
} from '../lib/finance';
import type { TransactionExtended } from '../lib/finance';
import { PageHeader, EmptyState, StatusBadge } from '../components/shared';

const PAYMENT_METHODS = ['Cash', 'UPI', 'CreditCard'];
const TRANSACTION_TYPES = ['Expense', 'Income', 'Transfer'];
const CASHBACK_STATUSES = ['pending', 'credited', 'adjusted', 'not_received'] as const;
const REIMB_STATUSES = ['none', 'pending', 'claimed', 'reimbursed'] as const;

const PM_COLORS: Record<string, string> = {
  Cash: 'bg-success/10 text-success border-success/30',
  UPI: 'bg-info/10 text-info border-info/30',
  CreditCard: 'bg-warning/10 text-warning border-warning/30',
};

const TYPE_COLORS: Record<string, string> = {
  Income: 'bg-success/10 text-success border-success/30',
  Expense: 'bg-destructive/10 text-destructive border-destructive/30',
  Transfer: 'bg-muted text-muted-foreground border-border',
};

function emptyForm() {
  return {
    date: today(),
    amount: '',
    category: '',
    paymentMethod: 'UPI',
    transactionType: 'Expense',
    bankAccountId: '',
    creditCardId: '',
    personId: '',
    isReimbursable: false,
    reimbursementStatus: 'none' as TransactionExtended['reimbursementStatus'],
    notes: '',
    expectedCashback: '',
    cashbackReceived: '',
    cashbackStatus: 'pending' as TransactionExtended['cashbackStatus'],
    discountApplied: '',
  };
}

export default function Transactions() {
  const { data, refetch } = useAllData();
  const createTxn = useCreateTransaction();
  const categories = getCategories();

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm());
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('All');
  const [filterMethod, setFilterMethod] = useState('All');
  const [filterCategory, setFilterCategory] = useState('All');
  const [filterAccount, setFilterAccount] = useState('All');
  const [filterDateFrom, setFilterDateFrom] = useState('');
  const [filterDateTo, setFilterDateTo] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const txExt = getTransactionsExtended();

  const transactions = useMemo(() => {
    if (!data?.transactions) return [];
    return [...data.transactions].sort((a, b) => Number(b.date - a.date));
  }, [data?.transactions]);

  const accounts = data?.bankAccounts ?? [];
  const creditCards = data?.creditCards ?? [];
  const people = data?.people ?? [];

  const filtered = useMemo(() => {
    return transactions.filter((t) => {
      const d = fromNanoSeconds(t.date);
      const dateStr = d.toISOString().split('T')[0];
      const ext = txExt[t.id.toString()];

      if (search) {
        const q = search.toLowerCase();
        if (!t.notes.toLowerCase().includes(q) && !t.category.toLowerCase().includes(q)) return false;
      }
      if (filterType !== 'All' && t.transactionType !== filterType) return false;
      if (filterMethod !== 'All' && t.paymentMethod !== filterMethod) return false;
      if (filterCategory !== 'All' && t.category !== filterCategory) return false;
      if (filterAccount !== 'All' && t.bankAccountId?.toString() !== filterAccount) return false;
      if (filterDateFrom && dateStr < filterDateFrom) return false;
      if (filterDateTo && dateStr > filterDateTo) return false;
      return true;
    });
  }, [transactions, search, filterType, filterMethod, filterCategory, filterAccount, filterDateFrom, filterDateTo, txExt]);

  const setField = (k: string, v: unknown) => setForm((f) => ({ ...f, [k]: v }));

  const handleSubmit = async () => {
    if (!form.amount || !form.category || !form.date) {
      toast.error('Date, amount and category are required');
      return;
    }
    try {
      const bankId = form.bankAccountId ? BigInt(form.bankAccountId) : null;
      const id = await createTxn.mutateAsync({
        date: form.date,
        amount: parseFloat(form.amount),
        category: form.category,
        paymentMethod: form.paymentMethod,
        bankAccountId: bankId,
        notes: form.notes,
        transactionType: form.transactionType,
      });

      // Save extended data
      const ext = getTransactionsExtended();
      ext[id.toString()] = {
        id: id.toString(),
        personId: form.personId || undefined,
        creditCardId: form.creditCardId || undefined,
        isReimbursable: form.isReimbursable,
        reimbursementStatus: form.reimbursementStatus,
        expectedCashback: form.expectedCashback ? parseFloat(form.expectedCashback) : undefined,
        cashbackReceived: form.cashbackReceived ? parseFloat(form.cashbackReceived) : undefined,
        cashbackStatus: form.cashbackStatus,
        discountApplied: form.discountApplied ? parseFloat(form.discountApplied) : undefined,
      };
      setTransactionsExtended(ext);

      toast.success('Transaction added');
      setOpen(false);
      setForm(emptyForm());
      refetch();
    } catch (e) {
      toast.error('Failed to add transaction');
    }
  };

  const handleExportCSV = () => {
    const rows = [
      ['Date', 'Type', 'Amount', 'Category', 'Payment Method', 'Account', 'Notes', 'Cashback', 'Reimbursable'],
      ...filtered.map((t) => {
        const ext = txExt[t.id.toString()];
        const acct = accounts.find((a) => a.id === t.bankAccountId);
        return [
          formatDate(fromNanoSeconds(t.date)),
          t.transactionType,
          t.amount,
          t.category,
          t.paymentMethod,
          acct?.name ?? '',
          t.notes,
          ext?.cashbackReceived ?? 0,
          ext?.isReimbursable ? 'Yes' : 'No',
        ];
      }),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `transactions_${today()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const totalIncome = filtered
    .filter((t) => t.transactionType === 'Income')
    .reduce((s, t) => s + t.amount, 0);
  const totalExpense = filtered
    .filter((t) => t.transactionType === 'Expense')
    .reduce((s, t) => s + t.amount, 0);

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto">
      <PageHeader
        title="Transactions"
        description={`${filtered.length} transactions`}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={handleExportCSV} className="gap-1.5">
              <Download className="w-3.5 h-3.5" /> CSV
            </Button>
            <Button size="sm" onClick={() => setOpen(true)} className="gap-1.5">
              <Plus className="w-3.5 h-3.5" /> Add
            </Button>
          </>
        }
      />

      {/* Summary Row */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        <div className="stat-card">
          <p className="text-xs text-muted-foreground uppercase tracking-wide">Income</p>
          <p className="text-lg font-semibold font-mono text-success mt-1">{formatINR(totalIncome)}</p>
        </div>
        <div className="stat-card">
          <p className="text-xs text-muted-foreground uppercase tracking-wide">Expenses</p>
          <p className="text-lg font-semibold font-mono text-destructive mt-1">{formatINR(totalExpense)}</p>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex gap-2 mb-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <Input
            placeholder="Search by notes or category…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-9"
          />
        </div>
        <Button variant="outline" size="sm" onClick={() => setShowFilters(!showFilters)} className={cn('gap-1.5 h-9', showFilters && 'bg-accent')}>
          <Filter className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Filters</span>
        </Button>
      </div>

      {showFilters && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-4 p-3 bg-muted/40 rounded-lg border border-border">
          <Select value={filterType} onValueChange={setFilterType}>
            <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Type" /></SelectTrigger>
            <SelectContent>
              {['All', ...TRANSACTION_TYPES].map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={filterMethod} onValueChange={setFilterMethod}>
            <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Method" /></SelectTrigger>
            <SelectContent>
              {['All', ...PAYMENT_METHODS].map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={filterCategory} onValueChange={setFilterCategory}>
            <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Category" /></SelectTrigger>
            <SelectContent>
              {['All', ...categories].map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={filterAccount} onValueChange={setFilterAccount}>
            <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Account" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="All">All Accounts</SelectItem>
              {accounts.map((a) => <SelectItem key={a.id.toString()} value={a.id.toString()}>{a.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <div className="col-span-2 flex gap-2">
            <Input type="date" value={filterDateFrom} onChange={(e) => setFilterDateFrom(e.target.value)} className="h-8 text-xs" />
            <Input type="date" value={filterDateTo} onChange={(e) => setFilterDateTo(e.target.value)} className="h-8 text-xs" />
          </div>
          <Button
            variant="ghost" size="sm" className="col-span-2 md:col-span-2 h-8 text-xs"
            onClick={() => { setFilterType('All'); setFilterMethod('All'); setFilterCategory('All'); setFilterAccount('All'); setFilterDateFrom(''); setFilterDateTo(''); }}
          >
            <X className="w-3 h-3 mr-1" /> Clear Filters
          </Button>
        </div>
      )}

      {/* Transaction List */}
      <div className="finance-card overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            icon={<ArrowLeftRight className="w-8 h-8" />}
            title="No transactions found"
            description="Add your first transaction or adjust filters"
            action={<Button size="sm" onClick={() => setOpen(true)}>Add Transaction</Button>}
          />
        ) : (
          <div className="divide-y divide-border">
            {filtered.map((t) => {
              const ext = txExt[t.id.toString()];
              const acct = accounts.find((a) => a.id === t.bankAccountId);
              const person = ext?.personId ? people.find((p) => p.id.toString() === ext.personId) : null;
              return (
                <div key={t.id.toString()} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/30 transition-colors">
                  <div className={cn(
                    'w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold flex-shrink-0',
                    t.transactionType === 'Income' ? 'bg-success/10 text-success' :
                    t.transactionType === 'Expense' ? 'bg-destructive/10 text-destructive' :
                    'bg-muted text-muted-foreground'
                  )}>
                    {t.category[0]?.toUpperCase() ?? '?'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium truncate">{t.category}</span>
                      <span className={cn('text-[10px] px-1.5 py-0.5 rounded-full border', PM_COLORS[t.paymentMethod] ?? 'bg-muted text-muted-foreground')}>
                        {t.paymentMethod}
                      </span>
                      {ext?.isReimbursable && (
                        <StatusBadge status={ext.reimbursementStatus} />
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground truncate">
                      {formatDate(fromNanoSeconds(t.date))}
                      {acct ? ` · ${acct.name}` : ''}
                      {person ? ` · ${person.name}` : ''}
                      {t.notes ? ` · ${t.notes}` : ''}
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className={cn(
                      'text-sm font-semibold font-mono',
                      t.transactionType === 'Income' ? 'text-success' :
                      t.transactionType === 'Expense' ? 'text-destructive' : 'text-foreground'
                    )}>
                      {t.transactionType === 'Income' ? '+' : t.transactionType === 'Expense' ? '-' : ''}
                      {formatINR(t.amount)}
                    </p>
                    {ext?.expectedCashback ? (
                      <p className="text-[10px] text-muted-foreground">CB: {formatINR(ext.expectedCashback)}</p>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add Transaction Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add Transaction</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3 py-2">
            <div className="space-y-1">
              <Label className="text-xs">Date *</Label>
              <Input type="date" value={form.date} onChange={(e) => setField('date', e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Amount (₹) *</Label>
              <Input type="number" placeholder="0.00" value={form.amount} onChange={(e) => setField('amount', e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Type *</Label>
              <Select value={form.transactionType} onValueChange={(v) => setField('transactionType', v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{TRANSACTION_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Category *</Label>
              <Select value={form.category} onValueChange={(v) => setField('category', v)}>
                <SelectTrigger><SelectValue placeholder="Select…" /></SelectTrigger>
                <SelectContent>{categories.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Payment Method</Label>
              <Select value={form.paymentMethod} onValueChange={(v) => setField('paymentMethod', v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{PAYMENT_METHODS.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Bank Account</Label>
              <Select value={form.bankAccountId} onValueChange={(v) => setField('bankAccountId', v)}>
                <SelectTrigger><SelectValue placeholder="Select…" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="">None</SelectItem>
                  {accounts.map((a) => <SelectItem key={a.id.toString()} value={a.id.toString()}>{a.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {form.paymentMethod === 'CreditCard' && (
              <div className="space-y-1 col-span-2">
                <Label className="text-xs">Credit Card</Label>
                <Select value={form.creditCardId} onValueChange={(v) => setField('creditCardId', v)}>
                  <SelectTrigger><SelectValue placeholder="Select card…" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">None</SelectItem>
                    {creditCards.map((c) => <SelectItem key={c.id.toString()} value={c.id.toString()}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-1">
              <Label className="text-xs">Person (optional)</Label>
              <Select value={form.personId} onValueChange={(v) => setField('personId', v)}>
                <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="">None</SelectItem>
                  {people.map((p) => <SelectItem key={p.id.toString()} value={p.id.toString()}>{p.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-2 mt-4">
              <Switch checked={form.isReimbursable} onCheckedChange={(v) => setField('isReimbursable', v)} id="reimb" />
              <Label htmlFor="reimb" className="text-xs cursor-pointer">Reimbursable</Label>
            </div>
            {form.isReimbursable && (
              <div className="space-y-1">
                <Label className="text-xs">Reimbursement Status</Label>
                <Select value={form.reimbursementStatus} onValueChange={(v) => setField('reimbursementStatus', v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{REIMB_STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            )}
            <div className="col-span-2 space-y-1">
              <Label className="text-xs">Notes</Label>
              <Textarea rows={2} value={form.notes} onChange={(e) => setField('notes', e.target.value)} placeholder="Optional notes…" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Expected Cashback (₹)</Label>
              <Input type="number" placeholder="0.00" value={form.expectedCashback} onChange={(e) => setField('expectedCashback', e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Cashback Received (₹)</Label>
              <Input type="number" placeholder="0.00" value={form.cashbackReceived} onChange={(e) => setField('cashbackReceived', e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Cashback Status</Label>
              <Select value={form.cashbackStatus} onValueChange={(v) => setField('cashbackStatus', v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{CASHBACK_STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Discount Applied (₹)</Label>
              <Input type="number" placeholder="0.00" value={form.discountApplied} onChange={(e) => setField('discountApplied', e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={handleSubmit} disabled={createTxn.isPending}>
              {createTxn.isPending ? 'Adding…' : 'Add Transaction'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
