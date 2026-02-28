import { useState, useMemo } from 'react';
import { Plus, CreditCard as CCIcon, ChevronDown, ChevronUp, CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

import { useAllData, useCreateCreditCard } from '../hooks/useQueries';
import {
  formatINR, fromNanoSeconds, toNanoSeconds, today, formatDateISO,
  getTransactionsExtended, setTransactionsExtended,
  getCreditCardsExtended, setCreditCardsExtended,
  getMonthKey, getCurrentMonthKey, generateId,
} from '../lib/finance';
import type { TransactionExtended } from '../lib/finance';
import { PageHeader, EmptyState, StatusBadge } from '../components/shared';

const CASHBACK_STATUSES = ['pending', 'credited', 'adjusted', 'not_received'] as const;

function emptyForm() {
  return {
    name: '',
    creditLimit: '',
    billingDate: today(),
    dueDate: today(),
    bankAccountId: '',
  };
}

export default function CreditCards() {
  const { data, refetch } = useAllData();
  const createCC = useCreateCreditCard();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm());
  const [expanded, setExpanded] = useState<string | null>(null);

  const setField = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const cards = data?.creditCards ?? [];
  const accounts = data?.bankAccounts ?? [];
  const transactions = data?.transactions ?? [];
  const txExt = getTransactionsExtended();
  const ccExt = getCreditCardsExtended();

  const cardStats = useMemo(() => {
    return cards.map((cc) => {
      const ccExtData = ccExt[cc.id.toString()];
      const paidMonths = ccExtData?.paidCycles?.map((p) => p.cycleMonth) ?? [];

      const currentMonth = getCurrentMonthKey();

      // All CC transactions for this card
      const allCCTxns = transactions.filter((t) => {
        const ext = txExt[t.id.toString()];
        return ext?.creditCardId === cc.id.toString() && t.transactionType === 'Expense';
      });

      // Current cycle (current month, unpaid)
      const currentCycleTxns = allCCTxns.filter((t) => {
        const month = getMonthKey(fromNanoSeconds(t.date));
        return month === currentMonth && !paidMonths.includes(month);
      });

      // Previous cycle (last month, unpaid)
      const lastMonthDate = new Date();
      lastMonthDate.setMonth(lastMonthDate.getMonth() - 1);
      const lastMonth = getMonthKey(lastMonthDate);
      const prevCycleTxns = allCCTxns.filter((t) => {
        const month = getMonthKey(fromNanoSeconds(t.date));
        return month === lastMonth && !paidMonths.includes(month);
      });

      const currentCycleSpend = currentCycleTxns.reduce((s, t) => s + t.amount, 0);
      const prevCycleOutstanding = prevCycleTxns.reduce((s, t) => s + t.amount, 0);
      const totalOutstanding = currentCycleSpend + prevCycleOutstanding;
      const availableCredit = cc.creditLimit - totalOutstanding;
      const utilization = cc.creditLimit > 0 ? (totalOutstanding / cc.creditLimit) * 100 : 0;

      // Cashback
      let expectedCashback = 0;
      let receivedCashback = 0;
      let adjustedCashback = 0;
      let pendingCashback = 0;

      currentCycleTxns.forEach((t) => {
        const ext = txExt[t.id.toString()];
        if (ext?.expectedCashback) expectedCashback += ext.expectedCashback;
        if (ext?.cashbackReceived) {
          if (ext.cashbackStatus === 'credited') receivedCashback += ext.cashbackReceived;
          else if (ext.cashbackStatus === 'adjusted') adjustedCashback += ext.cashbackReceived;
        }
        if (ext?.cashbackStatus === 'pending' && ext.expectedCashback) {
          pendingCashback += ext.expectedCashback;
        }
      });

      const netBillDue = totalOutstanding - receivedCashback - adjustedCashback;

      return {
        cc, currentCycleSpend, prevCycleOutstanding, totalOutstanding,
        availableCredit, utilization, expectedCashback, receivedCashback,
        adjustedCashback, pendingCashback, netBillDue, currentCycleTxns,
      };
    });
  }, [cards, transactions, txExt, ccExt]);

  const handleCreate = async () => {
    if (!form.name || !form.creditLimit || !form.bankAccountId) {
      toast.error('Name, credit limit and bank account are required');
      return;
    }
    try {
      await createCC.mutateAsync({
        name: form.name,
        creditLimit: parseFloat(form.creditLimit),
        billingDate: form.billingDate,
        dueDate: form.dueDate,
        bankAccountId: BigInt(form.bankAccountId),
      });
      toast.success('Credit card added');
      setOpen(false);
      setForm(emptyForm());
      refetch();
    } catch {
      toast.error('Failed to add credit card');
    }
  };

  const handleMarkPaid = (ccId: string, amount: number) => {
    const ext = getCreditCardsExtended();
    if (!ext[ccId]) ext[ccId] = { id: ccId, paidCycles: [], cashbackRecords: [] };
    ext[ccId].paidCycles.push({
      cycleMonth: getCurrentMonthKey(),
      paidDate: today(),
      amountPaid: amount,
    });
    setCreditCardsExtended(ext);
    toast.success('Marked as paid for current cycle');
    refetch();
  };

  const handleCashbackStatusChange = (txId: string, status: TransactionExtended['cashbackStatus']) => {
    const ext = getTransactionsExtended();
    if (!ext[txId]) {
      ext[txId] = { id: txId, isReimbursable: false, reimbursementStatus: 'none', cashbackStatus: status };
    } else {
      ext[txId].cashbackStatus = status;
    }
    setTransactionsExtended(ext);
    refetch();
  };

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto">
      <PageHeader
        title="Credit Cards"
        description={`${cards.length} card${cards.length !== 1 ? 's' : ''}`}
        actions={
          <Button size="sm" onClick={() => setOpen(true)} className="gap-1.5">
            <Plus className="w-3.5 h-3.5" /> Add Card
          </Button>
        }
      />

      {cards.length === 0 ? (
        <EmptyState
          icon={<CCIcon className="w-8 h-8" />}
          title="No credit cards added"
          description="Add your credit cards to track spending and cashback"
          action={<Button size="sm" onClick={() => setOpen(true)}>Add Credit Card</Button>}
        />
      ) : (
        <div className="space-y-4">
          {cardStats.map((cs) => {
            const isExpanded = expanded === cs.cc.id.toString();
            const acct = accounts.find((a) => a.id === cs.cc.bankAccountId);
            const utilizationColor =
              cs.utilization > 80 ? 'text-destructive' :
              cs.utilization > 50 ? 'text-warning' : 'text-success';

            return (
              <div key={cs.cc.id.toString()} className="finance-card overflow-hidden">
                {/* Card Header */}
                <div className="p-5">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-warning/10 flex items-center justify-center">
                        <CCIcon className="w-5 h-5 text-warning" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-sm">{cs.cc.name}</h3>
                        <p className="text-xs text-muted-foreground">{acct?.name ?? 'No account'} · Limit: {formatINR(cs.cc.creditLimit)}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setExpanded(isExpanded ? null : cs.cc.id.toString())}
                      className="p-1.5 rounded-lg hover:bg-muted transition-colors"
                    >
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                  </div>

                  {/* Key stats row */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <div>
                      <p className="text-xs text-muted-foreground">This Cycle</p>
                      <p className="text-base font-semibold font-mono text-destructive">{formatINR(cs.currentCycleSpend)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Outstanding</p>
                      <p className="text-base font-semibold font-mono text-destructive">{formatINR(cs.totalOutstanding)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Net Due</p>
                      <p className="text-base font-semibold font-mono text-warning">{formatINR(cs.netBillDue)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Available</p>
                      <p className={cn('text-base font-semibold font-mono', utilizationColor)}>{formatINR(cs.availableCredit)}</p>
                    </div>
                  </div>

                  {/* Utilization bar */}
                  <div className="mt-3">
                    <div className="flex justify-between text-xs text-muted-foreground mb-1">
                      <span>Utilization</span>
                      <span className={utilizationColor}>{cs.utilization.toFixed(1)}%</span>
                    </div>
                    <Progress value={Math.min(100, cs.utilization)} className="h-1.5" />
                  </div>
                </div>

                {/* Expanded detail */}
                {isExpanded && (
                  <div className="border-t border-border">
                    {/* Cashback Summary */}
                    <div className="p-5 bg-muted/30">
                      <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-3">Cashback Summary</h4>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                        <div>
                          <p className="text-xs text-muted-foreground">Expected</p>
                          <p className="text-sm font-semibold font-mono">{formatINR(cs.expectedCashback)}</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Received</p>
                          <p className="text-sm font-semibold font-mono text-success">{formatINR(cs.receivedCashback)}</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Adjusted</p>
                          <p className="text-sm font-semibold font-mono text-info">{formatINR(cs.adjustedCashback)}</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Pending</p>
                          <p className="text-sm font-semibold font-mono text-warning">{formatINR(cs.pendingCashback)}</p>
                        </div>
                      </div>
                      <div className="mt-3 pt-3 border-t border-border flex items-center justify-between">
                        <div>
                          <span className="text-xs text-muted-foreground">Net Bill Due = </span>
                          <span className="text-sm font-semibold font-mono text-destructive">{formatINR(cs.netBillDue)}</span>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          className="gap-1.5 text-success border-success/30 hover:bg-success/10"
                          onClick={() => handleMarkPaid(cs.cc.id.toString(), cs.netBillDue)}
                        >
                          <CheckCircle className="w-3.5 h-3.5" />
                          Mark Paid
                        </Button>
                      </div>
                    </div>

                    {/* Transactions */}
                    <div>
                      <div className="px-5 py-3 border-t border-border">
                        <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Current Cycle Transactions</h4>
                      </div>
                      {cs.currentCycleTxns.length === 0 ? (
                        <p className="text-sm text-muted-foreground text-center py-6">No transactions this cycle</p>
                      ) : (
                        <div className="divide-y divide-border">
                          {cs.currentCycleTxns.map((t) => {
                            const ext = txExt[t.id.toString()];
                            const d = fromNanoSeconds(t.date);
                            return (
                              <div key={t.id.toString()} className="flex items-center gap-3 px-5 py-3">
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-medium">{t.category}</p>
                                  <p className="text-xs text-muted-foreground">
                                    {d.getDate().toString().padStart(2, '0')}/
                                    {(d.getMonth() + 1).toString().padStart(2, '0')}/
                                    {d.getFullYear()}
                                    {t.notes ? ` · ${t.notes}` : ''}
                                  </p>
                                </div>
                                <div className="text-right flex-shrink-0 mr-3">
                                  <p className="text-sm font-semibold font-mono text-destructive">{formatINR(t.amount)}</p>
                                  {ext?.expectedCashback ? (
                                    <p className="text-xs text-muted-foreground">CB: {formatINR(ext.expectedCashback)}</p>
                                  ) : null}
                                </div>
                                {ext && (
                                  <Select
                                    value={ext.cashbackStatus}
                                    onValueChange={(v) => handleCashbackStatusChange(t.id.toString(), v as TransactionExtended['cashbackStatus'])}
                                  >
                                    <SelectTrigger className="w-32 h-7 text-xs">
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {CASHBACK_STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                                    </SelectContent>
                                  </Select>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Add CC Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Add Credit Card</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3 py-2">
            <div className="col-span-2 space-y-1">
              <Label className="text-xs">Card Name *</Label>
              <Input placeholder="HDFC Regalia" value={form.name} onChange={(e) => setField('name', e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Credit Limit (₹) *</Label>
              <Input type="number" placeholder="100000" value={form.creditLimit} onChange={(e) => setField('creditLimit', e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Linked Bank Account *</Label>
              <Select value={form.bankAccountId} onValueChange={(v) => setField('bankAccountId', v)}>
                <SelectTrigger><SelectValue placeholder="Select…" /></SelectTrigger>
                <SelectContent>
                  {accounts.map((a) => <SelectItem key={a.id.toString()} value={a.id.toString()}>{a.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Billing Date</Label>
              <Input type="date" value={form.billingDate} onChange={(e) => setField('billingDate', e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Due Date</Label>
              <Input type="date" value={form.dueDate} onChange={(e) => setField('dueDate', e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={createCC.isPending}>
              {createCC.isPending ? 'Adding…' : 'Add Card'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
