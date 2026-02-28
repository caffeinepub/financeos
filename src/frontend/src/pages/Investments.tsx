import { useState, useMemo } from 'react';
import { Plus, TrendingUp, AlertCircle, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

import { useAllData, useCreateInvestment } from '../hooks/useQueries';
import {
  formatINR, formatINRCompact, fromNanoSeconds, today,
  getInvestmentsExtended, setInvestmentsExtended, daysUntil, generateId,
} from '../lib/finance';
import type { Investment } from '../backend.d';
import { PageHeader, EmptyState } from '../components/shared';

const INVESTMENT_TYPES = ['FD', 'SIP', 'MutualFund', 'Stocks', 'PPF', 'NPS', 'Other'];
const SIP_FREQUENCIES = ['Monthly', 'Quarterly', 'Weekly'];

function emptyForm() {
  return {
    name: '',
    investmentType: 'FD',
    principalAmount: '',
    currentValue: '',
    bankAccountId: '',
    startDate: today(),
    maturityDate: '',
    sipFrequency: 'Monthly',
    notes: '',
  };
}

export default function Investments() {
  const { data, refetch } = useAllData();
  const createInv = useCreateInvestment();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm());

  const investments = data?.investments ?? [];
  const accounts = data?.bankAccounts ?? [];
  const invExt = getInvestmentsExtended();

  const setField = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const handleCreate = async () => {
    if (!form.name || !form.principalAmount || !form.bankAccountId) {
      toast.error('Name, principal amount and account are required');
      return;
    }
    try {
      const id = await createInv.mutateAsync({
        name: form.name,
        investmentType: form.investmentType,
        principalAmount: parseFloat(form.principalAmount),
        currentValue: parseFloat(form.currentValue || form.principalAmount),
        bankAccountId: BigInt(form.bankAccountId),
        startDate: form.startDate,
      });
      const ext = getInvestmentsExtended();
      ext[id.toString()] = {
        id: id.toString(),
        maturityDate: form.maturityDate || undefined,
        sipFrequency: form.sipFrequency || undefined,
        notes: form.notes || undefined,
      };
      setInvestmentsExtended(ext);
      toast.success('Investment added');
      setOpen(false);
      setForm(emptyForm());
      refetch();
    } catch { toast.error('Failed to add investment'); }
  };

  const grouped = useMemo(() => {
    const groups: Record<string, Investment[]> = {};
    investments.forEach((inv) => {
      if (!groups[inv.investmentType]) groups[inv.investmentType] = [];
      groups[inv.investmentType].push(inv);
    });
    return groups;
  }, [investments]);

  const totalPrincipal = investments.reduce((s, i) => s + i.principalAmount, 0);
  const totalValue = investments.reduce((s, i) => s + i.currentValue, 0);
  const totalGain = totalValue - totalPrincipal;

  // Upcoming reminders (maturity within 30 days)
  const upcomingReminders = useMemo(() => {
    return investments
      .filter((inv) => {
        const ext = invExt[inv.id.toString()];
        if (!ext?.maturityDate) return false;
        const days = daysUntil(ext.maturityDate);
        return days >= 0 && days <= 30;
      })
      .map((inv) => ({
        inv,
        ext: invExt[inv.id.toString()],
        daysLeft: daysUntil(invExt[inv.id.toString()]!.maturityDate!),
      }))
      .sort((a, b) => a.daysLeft - b.daysLeft);
  }, [investments, invExt]);

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto">
      <PageHeader
        title="Investments"
        description={`${investments.length} investments`}
        actions={
          <Button size="sm" onClick={() => setOpen(true)} className="gap-1.5">
            <Plus className="w-3.5 h-3.5" /> Add Investment
          </Button>
        }
      />

      {/* Summary */}
      {investments.length > 0 && (
        <div className="grid grid-cols-3 gap-3 mb-5">
          <div className="stat-card">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Principal</p>
            <p className="text-lg font-semibold font-mono mt-1">{formatINRCompact(totalPrincipal)}</p>
          </div>
          <div className="stat-card">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Current Value</p>
            <p className="text-lg font-semibold font-mono text-primary mt-1">{formatINRCompact(totalValue)}</p>
          </div>
          <div className="stat-card">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Total Gain</p>
            <p className={cn('text-lg font-semibold font-mono mt-1', totalGain >= 0 ? 'text-success' : 'text-destructive')}>
              {totalGain >= 0 ? '+' : ''}{formatINRCompact(totalGain)}
            </p>
          </div>
        </div>
      )}

      {/* Upcoming Reminders */}
      {upcomingReminders.length > 0 && (
        <div className="finance-card p-4 mb-5 border-warning/30 bg-warning/5">
          <div className="flex items-center gap-2 mb-3">
            <AlertCircle className="w-4 h-4 text-warning" />
            <h3 className="text-sm font-semibold text-warning">Upcoming Maturities</h3>
          </div>
          <div className="space-y-2">
            {upcomingReminders.map(({ inv, ext, daysLeft }) => (
              <div key={inv.id.toString()} className="flex justify-between text-sm">
                <span>{inv.name}</span>
                <span className="text-warning font-medium">
                  {daysLeft === 0 ? 'Today' : `${daysLeft}d`} · {formatINR(inv.currentValue)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {investments.length === 0 ? (
        <EmptyState
          icon={<TrendingUp className="w-8 h-8" />}
          title="No investments tracked"
          description="Add FDs, SIPs, mutual funds and other investments"
          action={<Button size="sm" onClick={() => setOpen(true)}>Add Investment</Button>}
        />
      ) : (
        <div className="space-y-4">
          {Object.entries(grouped).map(([type, invList]) => {
            const groupValue = invList.reduce((s, i) => s + i.currentValue, 0);
            const groupPrincipal = invList.reduce((s, i) => s + i.principalAmount, 0);
            const groupGain = groupValue - groupPrincipal;
            return (
              <div key={type} className="finance-card overflow-hidden">
                <div className="px-5 py-3 bg-muted/30 border-b border-border flex items-center justify-between">
                  <h3 className="text-sm font-semibold">{type}</h3>
                  <div className="flex items-center gap-4 text-xs">
                    <span className="text-muted-foreground">{invList.length} items</span>
                    <span className="font-mono font-medium">{formatINR(groupValue)}</span>
                    <span className={cn('font-mono', groupGain >= 0 ? 'text-success' : 'text-destructive')}>
                      {groupGain >= 0 ? '+' : ''}{formatINR(groupGain)}
                    </span>
                  </div>
                </div>
                <div className="divide-y divide-border">
                  {invList.map((inv) => {
                    const ext = invExt[inv.id.toString()];
                    const gain = inv.currentValue - inv.principalAmount;
                    const gainPct = inv.principalAmount > 0 ? (gain / inv.principalAmount) * 100 : 0;
                    const acct = accounts.find((a) => a.id === inv.bankAccountId);
                    return (
                      <div key={inv.id.toString()} className="px-5 py-3">
                        <div className="flex items-start justify-between">
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium">{inv.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {acct?.name ?? ''}
                              {ext?.maturityDate ? ` · Matures: ${ext.maturityDate}` : ''}
                              {ext?.sipFrequency ? ` · ${ext.sipFrequency}` : ''}
                            </p>
                            {ext?.notes && <p className="text-xs text-muted-foreground mt-0.5">{ext.notes}</p>}
                          </div>
                          <div className="text-right flex-shrink-0 ml-4">
                            <p className="text-sm font-semibold font-mono">{formatINR(inv.currentValue)}</p>
                            <p className={cn('text-xs font-mono', gain >= 0 ? 'text-success' : 'text-destructive')}>
                              {gain >= 0 ? '+' : ''}{formatINR(gain)} ({gainPct.toFixed(1)}%)
                            </p>
                          </div>
                        </div>
                        <div className="flex justify-between text-xs text-muted-foreground mt-1.5">
                          <span>Principal: {formatINR(inv.principalAmount)}</span>
                          <span>Started: {fromNanoSeconds(inv.startDate).toLocaleDateString('en-IN')}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Investment Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Add Investment</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3 py-2">
            <div className="col-span-2 space-y-1">
              <Label className="text-xs">Investment Name *</Label>
              <Input placeholder="SBI FD, HDFC Nifty 50…" value={form.name} onChange={(e) => setField('name', e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Type</Label>
              <Select value={form.investmentType} onValueChange={(v) => setField('investmentType', v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{INVESTMENT_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Linked Bank Account *</Label>
              <Select value={form.bankAccountId} onValueChange={(v) => setField('bankAccountId', v)}>
                <SelectTrigger><SelectValue placeholder="Select…" /></SelectTrigger>
                <SelectContent>{accounts.map((a) => <SelectItem key={a.id.toString()} value={a.id.toString()}>{a.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Principal (Rs.) *</Label>
              <Input type="number" placeholder="0.00" value={form.principalAmount} onChange={(e) => setField('principalAmount', e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Current Value (Rs.)</Label>
              <Input type="number" placeholder="Same as principal" value={form.currentValue} onChange={(e) => setField('currentValue', e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Start Date</Label>
              <Input type="date" value={form.startDate} onChange={(e) => setField('startDate', e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Maturity Date</Label>
              <Input type="date" value={form.maturityDate} onChange={(e) => setField('maturityDate', e.target.value)} />
            </div>
            {form.investmentType === 'SIP' && (
              <div className="space-y-1">
                <Label className="text-xs">SIP Frequency</Label>
                <Select value={form.sipFrequency} onValueChange={(v) => setField('sipFrequency', v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{SIP_FREQUENCIES.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            )}
            <div className="col-span-2 space-y-1">
              <Label className="text-xs">Notes</Label>
              <Textarea rows={2} placeholder="Optional notes…" value={form.notes} onChange={(e) => setField('notes', e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={createInv.isPending}>
              {createInv.isPending ? 'Adding…' : 'Add Investment'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
