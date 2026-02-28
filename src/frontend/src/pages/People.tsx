import { useState, useMemo } from 'react';
import { Plus, Users, ChevronDown, ChevronUp, HandCoins, Briefcase } from 'lucide-react';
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

import { useAllData, useCreatePerson } from '../hooks/useQueries';
import {
  formatINR, fromNanoSeconds, today,
  getPeopleExtended, setPeopleExtended,
  getTransactionsExtended, generateId,
} from '../lib/finance';
import { PageHeader, EmptyState } from '../components/shared';

const PERSON_TYPES = ['Grandma', 'Mother', 'Friend', 'Office', 'Custom'];

function emptyForm() {
  return { name: '', personType: 'Custom' };
}

export default function People() {
  const { data, refetch } = useAllData();
  const createPerson = useCreatePerson();

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm());
  const [expanded, setExpanded] = useState<string | null>(null);
  const [settlementOpen, setSettlementOpen] = useState<string | null>(null);
  const [settlementForm, setSettlementForm] = useState({ amount: '', direction: 'received_from_them' as 'paid_to_them' | 'received_from_them', notes: '', date: today() });
  const [motherBaseOpen, setMotherBaseOpen] = useState(false);
  const [motherBase, setMotherBase] = useState('');

  const people = data?.people ?? [];
  const transactions = data?.transactions ?? [];
  const txExt = getTransactionsExtended();

  const setField = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const handleCreate = async () => {
    if (!form.name) { toast.error('Name is required'); return; }
    try {
      await createPerson.mutateAsync({ name: form.name, personType: form.personType });
      toast.success('Person added');
      setOpen(false);
      setForm(emptyForm());
      refetch();
    } catch { toast.error('Failed to add person'); }
  };

  const handleSettlement = (personId: string) => {
    if (!settlementForm.amount) { toast.error('Amount is required'); return; }
    const ext = getPeopleExtended();
    if (!ext[personId]) ext[personId] = { id: personId, settlements: [] };
    ext[personId].settlements.push({
      id: generateId(),
      date: settlementForm.date,
      amount: parseFloat(settlementForm.amount),
      direction: settlementForm.direction,
      notes: settlementForm.notes,
    });
    setPeopleExtended(ext);
    toast.success('Settlement recorded');
    setSettlementOpen(null);
    setSettlementForm({ amount: '', direction: 'received_from_them', notes: '', date: today() });
  };

  const handleSetMotherBase = (personId: string) => {
    if (!motherBase) return;
    const ext = getPeopleExtended();
    if (!ext[personId]) ext[personId] = { id: personId, settlements: [] };
    if (!ext[personId].motherConfig) {
      ext[personId].motherConfig = { monthlyBase: 0, deductions: [] };
    }
    ext[personId].motherConfig!.monthlyBase = parseFloat(motherBase);
    setPeopleExtended(ext);
    toast.success('Monthly base updated');
    setMotherBaseOpen(false);
    setMotherBase('');
  };

  const personDetails = useMemo(() => {
    const ext = getPeopleExtended();
    return people.map((p) => {
      const pExt = ext[p.id.toString()];
      const personTxns = transactions.filter((t) => {
        const txE = txExt[t.id.toString()];
        return txE?.personId === p.id.toString();
      });

      // Office: reimbursement breakdown
      const reimbursable = personTxns.filter((t) => txExt[t.id.toString()]?.isReimbursable);
      const pending = reimbursable.filter((t) => txExt[t.id.toString()]?.reimbursementStatus === 'pending');
      const claimed = reimbursable.filter((t) => txExt[t.id.toString()]?.reimbursementStatus === 'claimed');
      const reimbursed = reimbursable.filter((t) => txExt[t.id.toString()]?.reimbursementStatus === 'reimbursed');

      return { p, pExt, personTxns, reimbursable, pending, claimed, reimbursed };
    });
  }, [people, transactions, txExt]);

  const totalReceivable = people.filter((p) => p.balance > 0).reduce((s, p) => s + p.balance, 0);
  const totalPayable = people.filter((p) => p.balance < 0).reduce((s, p) => s + Math.abs(p.balance), 0);

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto">
      <PageHeader
        title="People"
        description={`${people.length} people · You receive: ${formatINR(totalReceivable)} · You owe: ${formatINR(totalPayable)}`}
        actions={
          <Button size="sm" onClick={() => setOpen(true)} className="gap-1.5">
            <Plus className="w-3.5 h-3.5" /> Add Person
          </Button>
        }
      />

      {people.length === 0 ? (
        <EmptyState
          icon={<Users className="w-8 h-8" />}
          title="No people added"
          description="Track money owed to/from family, friends, and colleagues"
          action={<Button size="sm" onClick={() => setOpen(true)}>Add Person</Button>}
        />
      ) : (
        <div className="space-y-3">
          {personDetails.map(({ p, pExt, personTxns, pending, claimed, reimbursed }) => {
            const isExpanded = expanded === p.id.toString();
            const settlements = pExt?.settlements ?? [];
            const motherConfig = pExt?.motherConfig;

            return (
              <div key={p.id.toString()} className="finance-card overflow-hidden">
                <div className="flex items-center gap-3 px-5 py-4">
                  <div className={cn(
                    'w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0',
                    p.balance > 0 ? 'bg-success/10 text-success' :
                    p.balance < 0 ? 'bg-destructive/10 text-destructive' :
                    'bg-muted text-muted-foreground'
                  )}>
                    {p.name[0].toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm">{p.name}</span>
                      <span className="text-xs px-1.5 py-0.5 rounded bg-muted text-muted-foreground">{p.personType}</span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {p.balance > 0 ? `Owes you ${formatINR(p.balance)}` :
                       p.balance < 0 ? `You owe ${formatINR(Math.abs(p.balance))}` :
                       'Settled'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={cn('text-sm font-semibold font-mono', p.balance > 0 ? 'text-success' : p.balance < 0 ? 'text-destructive' : 'text-muted-foreground')}>
                      {formatINR(Math.abs(p.balance))}
                    </span>
                    <button
                      type="button"
                      onClick={() => setExpanded(isExpanded ? null : p.id.toString())}
                      className="p-1.5 rounded-lg hover:bg-muted transition-colors"
                    >
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="border-t border-border">
                    {/* Actions */}
                    <div className="px-5 py-3 flex gap-2 flex-wrap bg-muted/20">
                      <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={() => { setSettlementOpen(p.id.toString()); }}>
                        <HandCoins className="w-3.5 h-3.5" /> Record Settlement
                      </Button>
                      {p.personType === 'Mother' && (
                        <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={() => setMotherBaseOpen(true)}>
                          Set Monthly Base
                        </Button>
                      )}
                    </div>

                    {/* Mother special section */}
                    {p.personType === 'Mother' && motherConfig && (
                      <div className="px-5 py-3 bg-info/5 border-b border-border">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">Monthly Payment</p>
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">Fixed Base</span>
                          <span className="font-mono font-semibold">{formatINR(motherConfig.monthlyBase)}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">Deductions</span>
                          <span className="font-mono text-success">
                            -{formatINR(motherConfig.deductions.reduce((s, d) => s + d.amount, 0))}
                          </span>
                        </div>
                        <div className="flex justify-between text-sm font-semibold border-t border-border mt-2 pt-2">
                          <span>Net Payable</span>
                          <span className="font-mono">
                            {formatINR(motherConfig.monthlyBase - motherConfig.deductions.reduce((s, d) => s + d.amount, 0))}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Office reimbursement breakdown */}
                    {p.personType === 'Office' && (
                      <div className="px-5 py-3 bg-warning/5 border-b border-border">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">
                          <Briefcase className="w-3 h-3 inline mr-1" />
                          Reimbursements
                        </p>
                        <div className="grid grid-cols-3 gap-3 text-sm">
                          <div>
                            <p className="text-xs text-muted-foreground">Pending</p>
                            <p className="font-semibold font-mono text-warning">{formatINR(pending.reduce((s, t) => s + t.amount, 0))}</p>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground">Claimed</p>
                            <p className="font-semibold font-mono text-info">{formatINR(claimed.reduce((s, t) => s + t.amount, 0))}</p>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground">Reimbursed</p>
                            <p className="font-semibold font-mono text-success">{formatINR(reimbursed.reduce((s, t) => s + t.amount, 0))}</p>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Transaction history */}
                    {personTxns.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground px-5 py-3 border-b border-border">
                          Transactions ({personTxns.length})
                        </p>
                        <div className="divide-y divide-border max-h-48 overflow-y-auto">
                          {[...personTxns].sort((a, b) => Number(b.date - a.date)).slice(0, 10).map((t) => (
                            <div key={t.id.toString()} className="flex justify-between px-5 py-2.5 text-sm">
                              <div>
                                <span className="font-medium">{t.category}</span>
                                <span className="text-xs text-muted-foreground ml-2">{fromNanoSeconds(t.date).toLocaleDateString('en-IN')}</span>
                              </div>
                              <span className={cn('font-mono', t.transactionType === 'Income' ? 'text-success' : 'text-destructive')}>
                                {t.transactionType === 'Income' ? '+' : '-'}{formatINR(t.amount)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Settlement history */}
                    {settlements.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground px-5 py-3 border-t border-border">
                          Settlements ({settlements.length})
                        </p>
                        <div className="divide-y divide-border max-h-32 overflow-y-auto">
                          {[...settlements].reverse().slice(0, 5).map((s) => (
                            <div key={s.id} className="flex justify-between px-5 py-2 text-sm">
                              <div>
                                <span className="text-xs text-muted-foreground">{s.date}</span>
                                {s.notes ? <span className="text-xs text-muted-foreground ml-2">· {s.notes}</span> : null}
                              </div>
                              <span className={cn('font-mono', s.direction === 'received_from_them' ? 'text-success' : 'text-destructive')}>
                                {s.direction === 'received_from_them' ? '+' : '-'}{formatINR(s.amount)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Add Person Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Add Person</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label className="text-xs">Name *</Label>
              <Input placeholder="Person name" value={form.name} onChange={(e) => setField('name', e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Type</Label>
              <Select value={form.personType} onValueChange={(v) => setField('personType', v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{PERSON_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={createPerson.isPending}>Add Person</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Settlement Dialog */}
      <Dialog open={!!settlementOpen} onOpenChange={(o) => { if (!o) setSettlementOpen(null); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Record Settlement</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label className="text-xs">Amount (Rs.) *</Label>
              <Input type="number" placeholder="0.00" value={settlementForm.amount} onChange={(e) => setSettlementForm((f) => ({ ...f, amount: e.target.value }))} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Direction</Label>
              <Select value={settlementForm.direction} onValueChange={(v) => setSettlementForm((f) => ({ ...f, direction: v as 'paid_to_them' | 'received_from_them' }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="received_from_them">Received from them</SelectItem>
                  <SelectItem value="paid_to_them">Paid to them</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Date</Label>
              <Input type="date" value={settlementForm.date} onChange={(e) => setSettlementForm((f) => ({ ...f, date: e.target.value }))} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Notes</Label>
              <Input placeholder="Optional…" value={settlementForm.notes} onChange={(e) => setSettlementForm((f) => ({ ...f, notes: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSettlementOpen(null)}>Cancel</Button>
            <Button onClick={() => settlementOpen && handleSettlement(settlementOpen)}>Record</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Mother Base Dialog */}
      <Dialog open={motherBaseOpen} onOpenChange={setMotherBaseOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Set Monthly Base Payment</DialogTitle></DialogHeader>
          <div className="py-2">
            <Label className="text-xs">Monthly Base Amount (Rs.)</Label>
            <Input type="number" className="mt-1" placeholder="0.00" value={motherBase} onChange={(e) => setMotherBase(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMotherBaseOpen(false)}>Cancel</Button>
            <Button onClick={() => {
              const motherId = people.find((p) => p.personType === 'Mother')?.id.toString();
              if (motherId) handleSetMotherBase(motherId);
            }}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
