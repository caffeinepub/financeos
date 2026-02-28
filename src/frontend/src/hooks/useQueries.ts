import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useActor } from './useActor';
import type {
  BankAccount,
  CreditCard,
  Transaction,
  RecurringPayment,
  Person,
  SavingsGoal,
  Investment,
  ExportData,
} from '../backend.d';
import {
  toNanoSeconds,
  fromNanoSeconds,
  formatDateISO,
  getTransactionsExtended,
} from '../lib/finance';

// ─── Bank Accounts ────────────────────────────────────────────────────────────

export function useBankAccounts() {
  const { actor, isFetching } = useActor();
  return useQuery<BankAccount[]>({
    queryKey: ['bankAccounts'],
    queryFn: async () => {
      if (!actor) return [];
      return actor.getAllBankAccounts();
    },
    enabled: !!actor && !isFetching,
    staleTime: 30_000,
  });
}

export function useCreateBankAccount() {
  const { actor } = useActor();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (params: {
      name: string;
      accountType: string;
      openingBalance: number;
      purposeTag: string;
    }) => {
      if (!actor) throw new Error('No actor');
      return actor.createBankAccount(
        params.name,
        params.accountType,
        params.openingBalance,
        params.purposeTag,
      );
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['bankAccounts'] }),
  });
}

export function useUpdateBankAccount() {
  const { actor } = useActor();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (params: {
      id: bigint;
      name: string;
      accountType: string;
      purposeTag: string;
    }) => {
      if (!actor) throw new Error('No actor');
      return actor.updateBankAccount(params.id, params.name, params.accountType, params.purposeTag);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['bankAccounts'] }),
  });
}

export function useDeleteBankAccount() {
  const { actor } = useActor();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: bigint) => {
      if (!actor) throw new Error('No actor');
      return actor.deleteBankAccount(id);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['bankAccounts'] }),
  });
}

// ─── Transactions ─────────────────────────────────────────────────────────────

export function useTransactions() {
  const { actor, isFetching } = useActor();
  return useQuery<Transaction[]>({
    queryKey: ['transactions'],
    queryFn: async () => {
      if (!actor) return [];
      return actor.exportData().then((d) => d.transactions);
    },
    enabled: !!actor && !isFetching,
    staleTime: 15_000,
  });
}

export function useCreateTransaction() {
  const { actor } = useActor();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (params: {
      date: string;
      amount: number;
      category: string;
      paymentMethod: string;
      bankAccountId: bigint | null;
      notes: string;
      transactionType: string;
    }) => {
      if (!actor) throw new Error('No actor');
      return actor.createTransaction(
        toNanoSeconds(new Date(params.date)),
        params.amount,
        params.category,
        params.paymentMethod,
        params.bankAccountId,
        params.notes,
        params.transactionType,
      );
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['transactions'] });
      qc.invalidateQueries({ queryKey: ['allData'] });
      qc.invalidateQueries({ queryKey: ['bankAccounts'] });
    },
  });
}

// ─── Credit Cards ─────────────────────────────────────────────────────────────

export function useCreditCards() {
  const { actor, isFetching } = useActor();
  return useQuery<CreditCard[]>({
    queryKey: ['creditCards'],
    queryFn: async () => {
      if (!actor) return [];
      return actor.exportData().then((d) => d.creditCards);
    },
    enabled: !!actor && !isFetching,
    staleTime: 30_000,
  });
}

export function useCreateCreditCard() {
  const { actor } = useActor();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (params: {
      name: string;
      creditLimit: number;
      billingDate: string;
      dueDate: string;
      bankAccountId: bigint;
    }) => {
      if (!actor) throw new Error('No actor');
      return actor.createCreditCard(
        params.name,
        params.creditLimit,
        toNanoSeconds(new Date(params.billingDate)),
        toNanoSeconds(new Date(params.dueDate)),
        params.bankAccountId,
      );
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['creditCards'] }),
  });
}

// ─── People ───────────────────────────────────────────────────────────────────

export function usePeople() {
  const { actor, isFetching } = useActor();
  return useQuery<Person[]>({
    queryKey: ['people'],
    queryFn: async () => {
      if (!actor) return [];
      return actor.exportData().then((d) => d.people);
    },
    enabled: !!actor && !isFetching,
    staleTime: 30_000,
  });
}

export function useCreatePerson() {
  const { actor } = useActor();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (params: { name: string; personType: string }) => {
      if (!actor) throw new Error('No actor');
      return actor.createPerson(params.name, params.personType);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['people'] }),
  });
}

// ─── Savings Goals ────────────────────────────────────────────────────────────

export function useSavingsGoals() {
  const { actor, isFetching } = useActor();
  return useQuery<SavingsGoal[]>({
    queryKey: ['savingsGoals'],
    queryFn: async () => {
      if (!actor) return [];
      return actor.exportData().then((d) => d.savingsGoals);
    },
    enabled: !!actor && !isFetching,
    staleTime: 30_000,
  });
}

export function useCreateSavingsGoal() {
  const { actor } = useActor();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (params: {
      name: string;
      targetAmount: number;
      allocatedAmount: number;
      bankAccountId: bigint;
    }) => {
      if (!actor) throw new Error('No actor');
      return actor.createSavingsGoal(
        params.name,
        params.targetAmount,
        params.allocatedAmount,
        params.bankAccountId,
      );
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['savingsGoals'] }),
  });
}

// ─── Investments ──────────────────────────────────────────────────────────────

export function useInvestments() {
  const { actor, isFetching } = useActor();
  return useQuery<Investment[]>({
    queryKey: ['investments'],
    queryFn: async () => {
      if (!actor) return [];
      return actor.exportData().then((d) => d.investments);
    },
    enabled: !!actor && !isFetching,
    staleTime: 30_000,
  });
}

export function useCreateInvestment() {
  const { actor } = useActor();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (params: {
      name: string;
      investmentType: string;
      principalAmount: number;
      currentValue: number;
      bankAccountId: bigint;
      startDate: string;
    }) => {
      if (!actor) throw new Error('No actor');
      return actor.createInvestment(
        params.name,
        params.investmentType,
        params.principalAmount,
        params.currentValue,
        params.bankAccountId,
        toNanoSeconds(new Date(params.startDate)),
      );
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['investments'] }),
  });
}

// ─── Recurring Payments ───────────────────────────────────────────────────────

export function useRecurringPayments() {
  const { actor, isFetching } = useActor();
  return useQuery<RecurringPayment[]>({
    queryKey: ['recurringPayments'],
    queryFn: async () => {
      if (!actor) return [];
      return actor.exportData().then((d) => d.recurringPayments);
    },
    enabled: !!actor && !isFetching,
    staleTime: 30_000,
  });
}

export function useCreateRecurringPayment() {
  const { actor } = useActor();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (params: {
      name: string;
      category: string;
      amount: number;
      paymentMethod: string;
      bankAccountId: bigint;
      frequency: string;
      startDate: string;
      nextDueDate: string;
    }) => {
      if (!actor) throw new Error('No actor');
      return actor.createRecurringPayment(
        params.name,
        params.category,
        params.amount,
        params.paymentMethod,
        params.bankAccountId,
        params.frequency,
        toNanoSeconds(new Date(params.startDate)),
        toNanoSeconds(new Date(params.nextDueDate)),
      );
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['recurringPayments'] }),
  });
}

// ─── Export / Import ──────────────────────────────────────────────────────────

export function useExportData() {
  const { actor } = useActor();
  return useMutation({
    mutationFn: async () => {
      if (!actor) throw new Error('No actor');
      return actor.exportData();
    },
  });
}

export function useImportData() {
  const { actor } = useActor();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: ExportData) => {
      if (!actor) throw new Error('No actor');
      return actor.importData(data);
    },
    onSuccess: () => qc.invalidateQueries(),
  });
}

// ─── All Data Combined ────────────────────────────────────────────────────────

export function useAllData() {
  const { actor, isFetching } = useActor();
  return useQuery<ExportData>({
    queryKey: ['allData'],
    queryFn: async () => {
      if (!actor) {
        return {
          bankAccounts: [],
          creditCards: [],
          transactions: [],
          recurringPayments: [],
          people: [],
          savingsGoals: [],
          investments: [],
        };
      }
      return actor.exportData();
    },
    enabled: !!actor && !isFetching,
    staleTime: 15_000,
  });
}

// Helper: enrich transactions with extension data
export function useEnrichedTransactions() {
  const { data: txns = [] } = useTransactions();
  const extended = getTransactionsExtended();
  return txns.map((t) => ({
    ...t,
    ext: extended[t.id.toString()] ?? {
      id: t.id.toString(),
      isReimbursable: false,
      reimbursementStatus: 'none' as const,
      cashbackStatus: 'pending' as const,
    },
    dateStr: formatDateISO(fromNanoSeconds(t.date)),
  }));
}

export { fromNanoSeconds, toNanoSeconds, formatDateISO };
