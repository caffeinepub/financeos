import { useState, useMemo } from 'react';
import { Plus, RefreshCw, CheckCircle, Calendar } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

import { useAllData, useCreateRecurringPayment, useCreateTransaction } from '../hooks/useQueries';
import {
  formatINR, fromNanoSeconds, today, formatDateISO, getMonthKey, getCurrentMonthKey,
  calcNextDueDate, daysUntil, getCategories,
} from '../lib/finance';
import { PageHeader, EmptyState } from '../components/shared';

const PAYMENT_METHODS = ['Cash', 'UPI', 'CreditCard'];
const FREQUENCIES = ['Weekly', 'Monthly', 'Quarterly', 'HalfYearly', 'Yearly', 'Custom'];

function emptyForm() {
  return {
    name: '',
    category: '',
    amount: '',
    paymentMethod: 'UPI',
    bankAccountId: '',
    frequency: 'Monthly',
    customDays: '30',
    startDate: today(),
    nextDueDate: today(),
  };
}

export default function RecurringPayments() {
  const { data, refetch } = useAllData();
  const createRec = useCreateRecurringPayment();
  const createTxn = useCreateTransaction();

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm());
  const [viewDays, setViewDays] = useState(30);

  const categories = getCategories();
  const payments = data?.recurringPayments ?? [];
  const accounts = data?.bankAccounts ?? [];

  const setField = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const handleCreate = async () => {
    if (!form.name || !form.amount || !form.bankAccountId) {
      toast.error('Name, amount and bank account are required');
      return;
    }
    try {
      await createRec.mutateAsync({
        name: form.name,
        category: form.category || 'Miscellaneous',
        amount: parseFloat(form.amount),
        paymentMethod: form.paymentMethod,
        bankAccountId: BigInt(form.bankAccountId),
        frequency: form.frequency,
        startDate: form.startDate,
        nextDueDate: form.nextDueDate,
      });
      toast.success('Recurring payment added');
      setOpen(false);
      setForm(emptyForm());
      refetch();
    } catch {
      toast.error('Failed to add recurring payment');
    }
  };

  const handleMarkPaid = async (rp: { id: bigint; name: string; amount: number; category: string; paymentMethod: string; bankAccountId: bigint; frequency: string; nextDueDate: bigint }) => {
    try {
      const dueDateStr = formatDateISO(fromNanoSeconds(rp.nextDueDate));
      // Create a transaction
      await createTxn.mutateAsync({
        date: today(),
        amount: rp.amount,
        category: rp.category,
        paymentMethod: rp.paymentMethod,
        bankAccountId: rp.bankAccountId,
        notes: `Recurring: ${rp.name}`,
        transactionType: 'Expense',
      });
      toast.success(`Paid ${rp.name} - ${formatINR(rp.amount)}`);
      refetch();
    } catch {
      toast.error('Failed to record payment');
    }
  };

  const enriched = useMemo(() => {
    return payments.map((rp) => {
      const dueDateStr = formatDateISO(fromNanoSeconds(rp.nextDueDate));
      const days = daysUntil(dueDateStr);
      return { ...rp, dueDateStr, days };
    });
  }, [payments]);

  const upcoming = useMemo(() => {
    return enriched
      .filter((rp) => rp.isActive && rp.days <= viewDays)
      .sort((a, b) => a.days - b.days);
  }, [enriched, viewDays]);

  const thisMonthTotal = useMemo(() => {
    return payments
      .filter((rp) => {
        if (!rp.isActive) return false;
        const d = fromNanoSeconds(rp.nextDueDate);
        return getMonthKey(d) === getCurrentMonthKey();
      })
      .reduce((s, rp) => s + rp.amount, 0);
  }, [payments]);

  const dueDateColor = (days: number) => {
    if (days < 0) return 'bg-destructive/10 text-destructive border-destructive/30';
    if (days <= 3) return 'bg-warning/10 text-warning border-warning/30';
    return 'bg-success/10 text-success border-success/30';
  };

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto">
      <PageHeader
        title="Recurring Payments"
        description={`${payments.length} payments · This month: ${formatINR(thisMonthTotal)}`}
        actions={
          <Button size="sm" onClick={() => setOpen(true)} className="gap-1.5">
            <Plus className="w-3.5 h-3.5" /> Add Payment
          </Button>
        }
      />

      {/* Month Total */}
      {payments.length > 0 && (
        <div className="grid grid-cols-2 gap-3 mb-5">
          <div className="stat-card">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">This Month Due</p>
            <p className="text-xl font-semibold font-mono text-warning mt-1">{formatINR(thisMonthTotal)}</p>
          </div>
          <div className="stat-card">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Active Payments</p>
            <p className="text-xl font-semibold font-mono mt-1">{payments.filter((p) => p.isActive).length}</p>
          </div>
        </div>
      )}

      {/* View Toggle */}
      {payments.length > 0 && (
        <div className="flex items-center gap-2 mb-4">
          <span className="text-xs text-muted-foreground">Upcoming:</span>
          {[30, 60].map((d) => (
            <button
              type="button"
              key={d}
              onClick={() => setViewDays(d)}
              className={cn(
                'text-xs px-3 py-1.5 rounded-lg border transition-colors',
                viewDays === d ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground hover:bg-muted',
              )}
            >
              {d} days
            </button>
          ))}
        </div>
      )}

      {payments.length === 0 ? (
        <EmptyState
          icon={<RefreshCw className="w-8 h-8" />}
          title="No recurring payments"
          description="Track subscriptions, EMIs, rent and other regular payments"
          action={<Button size="sm" onClick={() => setOpen(true)}>Add Payment</Button>}
        />
      ) : (
        <div className="finance-card overflow-hidden">
          {upcoming.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              No payments due in the next {viewDays} days
            </div>
          ) : (
            <div className="divide-y divide-border">
              {upcoming.map((rp) => {
                const acct = accounts.find((a) => a.id === rp.bankAccountId);
                return (
                  <div key={rp.id.toString()} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/20 transition-colors">
                    <div className={cn('w-1.5 h-10 rounded-full flex-shrink-0', rp.days < 0 ? 'bg-destructive' : rp.days <= 3 ? 'bg-warning' : 'bg-success')} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium">{rp.name}</span>
                        <span className="text-xs text-muted-foreground">{rp.frequency}</span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {rp.category} · {acct?.name ?? ''} · {rp.paymentMethod}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 flex-shrink-0">
                      <div className="text-right">
                        <p className="text-sm font-semibold font-mono">{formatINR(rp.amount)}</p>
                        <span className={cn('text-xs px-1.5 py-0.5 rounded-full border', dueDateColor(rp.days))}>
                          {rp.days < 0 ? `${Math.abs(rp.days)}d overdue` : rp.days === 0 ? 'Today' : rp.days === 1 ? 'Tomorrow' : `${rp.days}d`}
                        </span>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        className="gap-1 text-xs h-7"
                        onClick={() => handleMarkPaid(rp)}
                        disabled={createTxn.isPending}
                      >
                        <CheckCircle className="w-3 h-3" /> Paid
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* All payments table */}
      {payments.length > 0 && (
        <div className="mt-5">
          <h2 className="text-sm font-semibold mb-3">All Recurring Payments</h2>
          <div className="finance-card overflow-hidden">
            <div className="divide-y divide-border">
              {enriched.map((rp) => {
                const acct = accounts.find((a) => a.id === rp.bankAccountId);
                return (
                  <div key={rp.id.toString()} className="flex items-center gap-3 px-4 py-2.5">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium">{rp.name}</p>
                      <p className="text-xs text-muted-foreground">{rp.category} · {rp.frequency} · {acct?.name}</p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-sm font-mono font-semibold">{formatINR(rp.amount)}</p>
                      <p className="text-xs text-muted-foreground">Next: {rp.dueDateStr}</p>
                    </div>
                    <div className={cn('text-xs px-1.5 py-0.5 rounded-full border flex-shrink-0', rp.isActive ? 'bg-success/10 text-success border-success/30' : 'bg-muted text-muted-foreground border-border')}>
                      {rp.isActive ? 'Active' : 'Inactive'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Add Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add Recurring Payment</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3 py-2">
            <div className="col-span-2 space-y-1">
              <Label className="text-xs">Name *</Label>
              <Input placeholder="Netflix, Rent, EMI..." value={form.name} onChange={(e) => setField('name', e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Category</Label>
              <Select value={form.category} onValueChange={(v) => setField('category', v)}>
                <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
                <SelectContent>{categories.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Amount (Rs.) *</Label>
              <Input type="number" placeholder="0.00" value={form.amount} onChange={(e) => setField('amount', e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Payment Method</Label>
              <Select value={form.paymentMethod} onValueChange={(v) => setField('paymentMethod', v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{PAYMENT_METHODS.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Bank Account *</Label>
              <Select value={form.bankAccountId} onValueChange={(v) => setField('bankAccountId', v)}>
                <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
                <SelectContent>{accounts.map((a) => <SelectItem key={a.id.toString()} value={a.id.toString()}>{a.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Frequency</Label>
              <Select value={form.frequency} onValueChange={(v) => setField('frequency', v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{FREQUENCIES.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            {form.frequency === 'Custom' && (
              <div className="space-y-1">
                <Label className="text-xs">Interval (days)</Label>
                <Input type="number" placeholder="30" value={form.customDays} onChange={(e) => setField('customDays', e.target.value)} />
              </div>
            )}
            <div className="space-y-1">
              <Label className="text-xs">Start Date</Label>
              <Input type="date" value={form.startDate} onChange={(e) => setField('startDate', e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Next Due Date</Label>
              <Input type="date" value={form.nextDueDate} onChange={(e) => setField('nextDueDate', e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={createRec.isPending}>
              {createRec.isPending ? 'Adding...' : 'Add Payment'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
