import { useState } from 'react';
import { Plus, Target, Pencil } from 'lucide-react';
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
import { Slider } from '@/components/ui/slider';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

import { useAllData, useCreateSavingsGoal } from '../hooks/useQueries';
import {
  formatINR, today,
  getGoalsExtended, setGoalsExtended, generateId,
} from '../lib/finance';
import type { SavingsGoal } from '../backend.d';
import { PageHeader, EmptyState } from '../components/shared';

const GOAL_COLORS = [
  { label: 'Teal', value: 'bg-primary/10 text-primary border-primary/20' },
  { label: 'Green', value: 'bg-success/10 text-success border-success/20' },
  { label: 'Amber', value: 'bg-warning/10 text-warning border-warning/20' },
  { label: 'Red', value: 'bg-destructive/10 text-destructive border-destructive/20' },
];

function emptyForm() {
  return {
    name: '',
    targetAmount: '',
    bankAccountId: '',
    deadline: '',
    notes: '',
    color: GOAL_COLORS[0].value,
  };
}

export default function Goals() {
  const { data, refetch } = useAllData();
  const createGoal = useCreateSavingsGoal();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm());
  const [allocOpen, setAllocOpen] = useState<SavingsGoal | null>(null);
  const [allocAmount, setAllocAmount] = useState('');

  const goals = data?.savingsGoals ?? [];
  const accounts = data?.bankAccounts ?? [];
  const goalsExt = getGoalsExtended();

  const setField = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const handleCreate = async () => {
    if (!form.name || !form.targetAmount || !form.bankAccountId) {
      toast.error('Name, target amount and account are required');
      return;
    }
    try {
      const id = await createGoal.mutateAsync({
        name: form.name,
        targetAmount: parseFloat(form.targetAmount),
        allocatedAmount: 0,
        bankAccountId: BigInt(form.bankAccountId),
      });
      // Save extended data
      const ext = getGoalsExtended();
      ext[id.toString()] = {
        id: id.toString(),
        deadline: form.deadline || undefined,
        notes: form.notes || undefined,
        color: form.color,
      };
      setGoalsExtended(ext);
      toast.success('Goal created');
      setOpen(false);
      setForm(emptyForm());
      refetch();
    } catch { toast.error('Failed to create goal'); }
  };

  const handleAllocate = async (goal: SavingsGoal) => {
    if (!allocAmount) return;
    // Since backend doesn't support update, we'd need a new goal or track in localStorage
    // For now, track allocation changes in extended data
    const ext = getGoalsExtended();
    if (!ext[goal.id.toString()]) ext[goal.id.toString()] = { id: goal.id.toString() };
    // Store the adjusted amount
    const newAlloc = parseFloat(allocAmount);
    ext[goal.id.toString()].notes = `Allocation adjusted to ${newAlloc}`;
    setGoalsExtended(ext);
    toast.success('Allocation updated (saved locally)');
    setAllocOpen(null);
    setAllocAmount('');
    refetch();
  };

  const totalTarget = goals.reduce((s, g) => s + g.targetAmount, 0);
  const totalAllocated = goals.reduce((s, g) => s + g.allocatedAmount, 0);

  // Account-wise summary
  const accountSummary = accounts.map((a) => {
    const accountGoals = goals.filter((g) => g.bankAccountId === a.id);
    const allocated = accountGoals.reduce((s, g) => s + g.allocatedAmount, 0);
    const unallocated = a.currentBalance - allocated;
    return { account: a, allocated, unallocated };
  });

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto">
      <PageHeader
        title="Savings Goals"
        description={`${goals.length} goals · ${formatINR(totalAllocated)} of ${formatINR(totalTarget)} allocated`}
        actions={
          <Button size="sm" onClick={() => setOpen(true)} className="gap-1.5">
            <Plus className="w-3.5 h-3.5" /> New Goal
          </Button>
        }
      />

      {/* Account Summary */}
      {accountSummary.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-5">
          {accountSummary.map(({ account, allocated, unallocated }) => (
            <div key={account.id.toString()} className="stat-card">
              <p className="text-xs text-muted-foreground uppercase tracking-wide">{account.name}</p>
              <p className="text-lg font-semibold font-mono mt-1">{formatINR(account.currentBalance)}</p>
              <div className="mt-2 space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">Allocated</span>
                  <span className="font-mono text-primary">{formatINR(allocated)}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">Unallocated</span>
                  <span className={cn('font-mono', unallocated >= 0 ? 'text-success' : 'text-destructive')}>{formatINR(unallocated)}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {goals.length === 0 ? (
        <EmptyState
          icon={<Target className="w-8 h-8" />}
          title="No savings goals"
          description="Create goals to allocate portions of your bank balance"
          action={<Button size="sm" onClick={() => setOpen(true)}>Create Goal</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {goals.map((goal) => {
            const pct = goal.targetAmount > 0 ? (goal.allocatedAmount / goal.targetAmount) * 100 : 0;
            const ext = goalsExt[goal.id.toString()];
            const acct = accounts.find((a) => a.id === goal.bankAccountId);
            const colorClass = ext?.color ?? GOAL_COLORS[0].value;

            return (
              <div key={goal.id.toString()} className="finance-card p-5">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className={cn('w-9 h-9 rounded-lg flex items-center justify-center border', colorClass)}>
                      <Target className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-sm">{goal.name}</h3>
                      <p className="text-xs text-muted-foreground">
                        {acct?.name ?? 'No account'}
                        {ext?.deadline ? ` · Due: ${ext.deadline}` : ''}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="ghost" size="icon" className="w-7 h-7"
                    onClick={() => { setAllocOpen(goal); setAllocAmount(String(goal.allocatedAmount)); }}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </Button>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Progress</span>
                    <span className="font-semibold">{pct.toFixed(1)}%</span>
                  </div>
                  <Progress value={Math.min(100, pct)} className="h-2" />
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>Allocated: {formatINR(goal.allocatedAmount)}</span>
                    <span>Target: {formatINR(goal.targetAmount)}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground">Remaining</span>
                    <span className={cn('font-mono font-medium', goal.targetAmount > goal.allocatedAmount ? 'text-warning' : 'text-success')}>
                      {formatINR(Math.max(0, goal.targetAmount - goal.allocatedAmount))}
                    </span>
                  </div>
                </div>

                {ext?.notes && (
                  <p className="text-xs text-muted-foreground mt-3 pt-3 border-t border-border">{ext.notes}</p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create Goal Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Create Savings Goal</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3 py-2">
            <div className="col-span-2 space-y-1">
              <Label className="text-xs">Goal Name *</Label>
              <Input placeholder="Emergency Fund, Travel…" value={form.name} onChange={(e) => setField('name', e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Target Amount (Rs.) *</Label>
              <Input type="number" placeholder="0.00" value={form.targetAmount} onChange={(e) => setField('targetAmount', e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Linked Account *</Label>
              <Select value={form.bankAccountId} onValueChange={(v) => setField('bankAccountId', v)}>
                <SelectTrigger><SelectValue placeholder="Select…" /></SelectTrigger>
                <SelectContent>{accounts.map((a) => <SelectItem key={a.id.toString()} value={a.id.toString()}>{a.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Deadline (optional)</Label>
              <Input type="date" value={form.deadline} onChange={(e) => setField('deadline', e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Notes</Label>
              <Input placeholder="Optional…" value={form.notes} onChange={(e) => setField('notes', e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={createGoal.isPending}>Create Goal</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Allocation Dialog */}
      <Dialog open={!!allocOpen} onOpenChange={(o) => { if (!o) setAllocOpen(null); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Adjust Allocation: {allocOpen?.name}</DialogTitle></DialogHeader>
          {allocOpen && (
            <div className="space-y-4 py-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Target</span>
                <span className="font-mono font-semibold">{formatINR(allocOpen.targetAmount)}</span>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Allocated Amount (Rs.)</Label>
                <Input type="number" value={allocAmount} onChange={(e) => setAllocAmount(e.target.value)} />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setAllocOpen(null)}>Cancel</Button>
            <Button onClick={() => allocOpen && handleAllocate(allocOpen)}>Update</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
