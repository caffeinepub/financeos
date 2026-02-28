import { useState } from 'react';
import { Plus, Building2, ArrowLeftRight, SlidersHorizontal, Pencil, Trash2 } from 'lucide-react';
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

import {
  useAllData, useCreateBankAccount, useUpdateBankAccount, useDeleteBankAccount,
} from '../hooks/useQueries';
import {
  formatINR, today, getReconciliations, setReconciliations,
  getTransfers, setTransfers, generateId,
} from '../lib/finance';
import type { BankAccount } from '../backend.d';
import { PageHeader, EmptyState } from '../components/shared';

const ACCOUNT_TYPES = ['Savings', 'Current', 'Wallet'];

function emptyForm() {
  return { name: '', accountType: 'Savings', openingBalance: '', purposeTag: '' };
}

export default function Accounts() {
  const { data, refetch } = useAllData();
  const createAcct = useCreateBankAccount();
  const updateAcct = useUpdateBankAccount();
  const deleteAcct = useDeleteBankAccount();

  const [open, setOpen] = useState(false);
  const [editAcct, setEditAcct] = useState<BankAccount | null>(null);
  const [form, setForm] = useState(emptyForm());
  const [openTransfer, setOpenTransfer] = useState(false);
  const [transferForm, setTransferForm] = useState({ from: '', to: '', amount: '', notes: '', date: today() });
  const [openRecon, setOpenRecon] = useState<BankAccount | null>(null);
  const [reconForm, setReconForm] = useState({ actualBalance: '', adjustmentNote: '' });

  const accounts = data?.bankAccounts ?? [];
  const reconciliations = getReconciliations();
  const transfers = getTransfers();

  const setField = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const setTF = (k: string, v: string) => setTransferForm((f) => ({ ...f, [k]: v }));
  const setRF = (k: string, v: string) => setReconForm((f) => ({ ...f, [k]: v }));

  const handleOpenAdd = () => {
    setEditAcct(null);
    setForm(emptyForm());
    setOpen(true);
  };

  const handleOpenEdit = (a: BankAccount) => {
    setEditAcct(a);
    setForm({ name: a.name, accountType: a.accountType, openingBalance: String(a.openingBalance), purposeTag: a.purposeTag });
    setOpen(true);
  };

  const handleSubmit = async () => {
    if (!form.name) { toast.error('Name is required'); return; }
    try {
      if (editAcct) {
        await updateAcct.mutateAsync({ id: editAcct.id, name: form.name, accountType: form.accountType, purposeTag: form.purposeTag });
        toast.success('Account updated');
      } else {
        await createAcct.mutateAsync({ name: form.name, accountType: form.accountType, openingBalance: parseFloat(form.openingBalance) || 0, purposeTag: form.purposeTag });
        toast.success('Account added');
      }
      setOpen(false);
      refetch();
    } catch { toast.error('Failed to save account'); }
  };

  const handleDelete = async (id: bigint) => {
    if (!confirm('Delete this account?')) return;
    try {
      await deleteAcct.mutateAsync(id);
      toast.success('Account deleted');
      refetch();
    } catch { toast.error('Failed to delete'); }
  };

  const handleTransfer = () => {
    if (!transferForm.from || !transferForm.to || !transferForm.amount) {
      toast.error('From, to and amount are required');
      return;
    }
    const ts = getTransfers();
    ts.push({ id: generateId(), date: transferForm.date, fromAccountId: transferForm.from, toAccountId: transferForm.to, amount: parseFloat(transferForm.amount), notes: transferForm.notes });
    setTransfers(ts);
    toast.success('Transfer recorded');
    setOpenTransfer(false);
    setTransferForm({ from: '', to: '', amount: '', notes: '', date: today() });
  };

  const handleReconcile = (acct: BankAccount) => {
    if (!reconForm.actualBalance) { toast.error('Actual balance is required'); return; }
    const actual = parseFloat(reconForm.actualBalance);
    const diff = actual - acct.currentBalance;
    const recs = getReconciliations();
    recs.push({
      id: generateId(),
      accountId: acct.id.toString(),
      date: today(),
      calculatedBalance: acct.currentBalance,
      actualBalance: actual,
      discrepancy: diff,
      adjustmentNote: reconForm.adjustmentNote,
      adjustmentAmount: diff,
    });
    setReconciliations(recs);
    toast.success(`Reconciled. Discrepancy: ${formatINR(diff)}`);
    setOpenRecon(null);
    setReconForm({ actualBalance: '', adjustmentNote: '' });
  };

  const totalBalance = accounts.reduce((s, a) => s + a.currentBalance, 0);

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto">
      <PageHeader
        title="Accounts"
        description={`${accounts.length} account${accounts.length !== 1 ? 's' : ''} · Total: ${formatINR(totalBalance)}`}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => setOpenTransfer(true)} className="gap-1.5">
              <ArrowLeftRight className="w-3.5 h-3.5" /> Transfer
            </Button>
            <Button size="sm" onClick={handleOpenAdd} className="gap-1.5">
              <Plus className="w-3.5 h-3.5" /> Add Account
            </Button>
          </>
        }
      />

      {accounts.length === 0 ? (
        <EmptyState
          icon={<Building2 className="w-8 h-8" />}
          title="No bank accounts"
          description="Add your bank accounts to start tracking"
          action={<Button size="sm" onClick={handleOpenAdd}>Add Account</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {accounts.map((a) => {
            const acctTransfers = transfers.filter((t) => t.fromAccountId === a.id.toString() || t.toAccountId === a.id.toString());
            const acctRecons = reconciliations.filter((r) => r.accountId === a.id.toString());
            const lastRecon = acctRecons.at(-1);
            return (
              <div key={a.id.toString()} className="finance-card p-5">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                      <Building2 className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-sm">{a.name}</h3>
                      <p className="text-xs text-muted-foreground">{a.accountType} · {a.purposeTag}</p>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="w-7 h-7" onClick={() => handleOpenEdit(a)}>
                      <Pencil className="w-3.5 h-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="w-7 h-7 text-destructive hover:text-destructive" onClick={() => handleDelete(a.id)}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Current Balance</span>
                    <span className="font-semibold font-mono">{formatINR(a.currentBalance)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Opening Balance</span>
                    <span className="font-mono">{formatINR(a.openingBalance)}</span>
                  </div>
                  {lastRecon && (
                    <div className="flex justify-between text-xs text-muted-foreground pt-1 border-t border-border">
                      <span>Last reconciled: {lastRecon.date}</span>
                      <span className={cn('font-mono', lastRecon.discrepancy >= 0 ? 'text-success' : 'text-destructive')}>
                        {lastRecon.discrepancy >= 0 ? '+' : ''}{formatINR(lastRecon.discrepancy)}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex gap-2 mt-4">
                  <Button
                    variant="outline" size="sm" className="flex-1 gap-1.5 text-xs"
                    onClick={() => { setOpenRecon(a); setReconForm({ actualBalance: '', adjustmentNote: '' }); }}
                  >
                    <SlidersHorizontal className="w-3 h-3" /> Reconcile
                  </Button>
                </div>

                {acctTransfers.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-border">
                    <p className="text-xs text-muted-foreground mb-1.5">Recent Transfers</p>
                    {acctTransfers.slice(-3).map((tr) => {
                      const fromAcct = accounts.find((x) => x.id.toString() === tr.fromAccountId);
                      const toAcct = accounts.find((x) => x.id.toString() === tr.toAccountId);
                      const isFrom = tr.fromAccountId === a.id.toString();
                      return (
                        <div key={tr.id} className="flex justify-between text-xs py-1">
                          <span className="text-muted-foreground">
                            {isFrom ? `→ ${toAcct?.name ?? '?'}` : `← ${fromAcct?.name ?? '?'}`}
                            {' · '}{tr.date}
                          </span>
                          <span className={cn('font-mono', isFrom ? 'text-destructive' : 'text-success')}>
                            {isFrom ? '-' : '+'}{formatINR(tr.amount)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Add/Edit Account Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editAcct ? 'Edit Account' : 'Add Account'}</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3 py-2">
            <div className="col-span-2 space-y-1">
              <Label className="text-xs">Account Name *</Label>
              <Input placeholder="SBI Savings" value={form.name} onChange={(e) => setField('name', e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Account Type</Label>
              <Select value={form.accountType} onValueChange={(v) => setField('accountType', v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{ACCOUNT_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            {!editAcct && (
              <div className="space-y-1">
                <Label className="text-xs">Opening Balance (₹)</Label>
                <Input type="number" placeholder="0.00" value={form.openingBalance} onChange={(e) => setField('openingBalance', e.target.value)} />
              </div>
            )}
            <div className="col-span-2 space-y-1">
              <Label className="text-xs">Purpose Tag</Label>
              <Input placeholder="Primary / Emergency / Travel…" value={form.purposeTag} onChange={(e) => setField('purposeTag', e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={handleSubmit} disabled={createAcct.isPending || updateAcct.isPending}>
              {editAcct ? 'Update' : 'Add Account'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Transfer Dialog */}
      <Dialog open={openTransfer} onOpenChange={setOpenTransfer}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Transfer Between Accounts</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3 py-2">
            <div className="space-y-1">
              <Label className="text-xs">From Account *</Label>
              <Select value={transferForm.from} onValueChange={(v) => setTF('from', v)}>
                <SelectTrigger><SelectValue placeholder="Select…" /></SelectTrigger>
                <SelectContent>{accounts.map((a) => <SelectItem key={a.id.toString()} value={a.id.toString()}>{a.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">To Account *</Label>
              <Select value={transferForm.to} onValueChange={(v) => setTF('to', v)}>
                <SelectTrigger><SelectValue placeholder="Select…" /></SelectTrigger>
                <SelectContent>{accounts.map((a) => <SelectItem key={a.id.toString()} value={a.id.toString()}>{a.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Amount (₹) *</Label>
              <Input type="number" placeholder="0.00" value={transferForm.amount} onChange={(e) => setTF('amount', e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Date</Label>
              <Input type="date" value={transferForm.date} onChange={(e) => setTF('date', e.target.value)} />
            </div>
            <div className="col-span-2 space-y-1">
              <Label className="text-xs">Notes</Label>
              <Input placeholder="Optional…" value={transferForm.notes} onChange={(e) => setTF('notes', e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpenTransfer(false)}>Cancel</Button>
            <Button onClick={handleTransfer}>Record Transfer</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reconciliation Dialog */}
      <Dialog open={!!openRecon} onOpenChange={(o) => { if (!o) setOpenRecon(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Reconcile: {openRecon?.name}</DialogTitle>
          </DialogHeader>
          {openRecon && (
            <div className="space-y-4 py-2">
              <div className="grid grid-cols-2 gap-3 p-3 bg-muted/40 rounded-lg text-sm">
                <div>
                  <p className="text-xs text-muted-foreground">Calculated Balance</p>
                  <p className="font-semibold font-mono">{formatINR(openRecon.currentBalance)}</p>
                </div>
                {reconForm.actualBalance && (
                  <div>
                    <p className="text-xs text-muted-foreground">Discrepancy</p>
                    <p className={cn('font-semibold font-mono', parseFloat(reconForm.actualBalance) - openRecon.currentBalance >= 0 ? 'text-success' : 'text-destructive')}>
                      {formatINR(parseFloat(reconForm.actualBalance) - openRecon.currentBalance)}
                    </p>
                  </div>
                )}
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Actual Bank Balance (Rs.) *</Label>
                <Input type="number" placeholder="Enter actual balance" value={reconForm.actualBalance} onChange={(e) => setRF('actualBalance', e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Adjustment Note</Label>
                <Textarea rows={2} placeholder="Reason for discrepancy" value={reconForm.adjustmentNote} onChange={(e) => setRF('adjustmentNote', e.target.value)} />
              </div>
              {reconciliations.filter((r) => r.accountId === openRecon.id.toString()).length > 0 && (
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground mb-2">History</p>
                  <div className="space-y-1.5 max-h-32 overflow-y-auto">
                    {reconciliations
                      .filter((r) => r.accountId === openRecon.id.toString())
                      .slice(-5)
                      .reverse()
                      .map((r) => (
                        <div key={r.id} className="flex justify-between text-xs px-2 py-1.5 bg-muted/40 rounded">
                          <span className="text-muted-foreground">{r.date}</span>
                          <span className={cn('font-mono', r.discrepancy >= 0 ? 'text-success' : 'text-destructive')}>
                            {r.discrepancy >= 0 ? '+' : ''}{formatINR(r.discrepancy)}
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpenRecon(null)}>Cancel</Button>
            <Button onClick={() => openRecon && handleReconcile(openRecon)}>Reconcile</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
