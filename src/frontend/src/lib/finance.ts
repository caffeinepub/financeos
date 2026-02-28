// Extended types for localStorage data
export interface TransactionExtended {
  id: string; // backend bigint as string
  personId?: string;
  creditCardId?: string;
  isReimbursable: boolean;
  reimbursementStatus: 'none' | 'pending' | 'claimed' | 'reimbursed';
  expectedCashback?: number;
  cashbackReceived?: number;
  cashbackStatus: 'credited' | 'adjusted' | 'pending' | 'not_received';
  cashbackDate?: string;
  discountApplied?: number;
  splitEntries?: SplitEntry[];
}

export interface SplitEntry {
  category: string;
  amount: number;
  personId?: string;
}

export interface CreditCardExtended {
  id: string;
  paidCycles: PaidCycle[];
  cashbackRecords: CashbackRecord[];
}

export interface PaidCycle {
  cycleMonth: string; // YYYY-MM
  paidDate: string;
  amountPaid: number;
}

export interface CashbackRecord {
  transactionId: string;
  expectedAmount: number;
  receivedAmount: number;
  status: 'credited' | 'adjusted' | 'pending' | 'not_received';
  date?: string;
}

export interface PersonExtended {
  id: string;
  settlements: Settlement[];
  motherConfig?: MotherConfig;
}

export interface Settlement {
  id: string;
  date: string;
  amount: number;
  notes: string;
  direction: 'paid_to_them' | 'received_from_them';
}

export interface MotherConfig {
  monthlyBase: number;
  deductions: MotherDeduction[];
}

export interface MotherDeduction {
  id: string;
  month: string; // YYYY-MM
  amount: number;
  description: string;
  transactionId?: string;
}

export interface Reconciliation {
  id: string;
  accountId: string;
  date: string;
  calculatedBalance: number;
  actualBalance: number;
  discrepancy: number;
  adjustmentNote: string;
  adjustmentAmount: number;
}

export interface Transfer {
  id: string;
  date: string;
  fromAccountId: string;
  toAccountId: string;
  amount: number;
  notes: string;
}

export interface InvestmentExtended {
  id: string;
  maturityDate?: string;
  sipFrequency?: string;
  notes?: string;
  renewalDate?: string;
}

export interface GoalExtended {
  id: string;
  deadline?: string;
  notes?: string;
  color?: string;
}

export interface AppSettings {
  darkMode: boolean;
  savingsRateTarget: number;
  ccUtilizationAlert: number;
  cashbackReminderDays: number;
  reimbursementReminderDays: number;
}

export const DEFAULT_CATEGORIES = [
  'Food & Dining',
  'Groceries',
  'Transportation',
  'Shopping',
  'Entertainment',
  'Health & Medical',
  'Utilities',
  'Rent & Housing',
  'Education',
  'Travel',
  'Personal Care',
  'Insurance',
  'Subscriptions',
  'Investment',
  'Savings',
  'Salary',
  'Freelance',
  'Business',
  'Gifts',
  'Miscellaneous',
];

// Currency formatting
export const formatINR = (amount: number): string => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
};

export const formatINRCompact = (amount: number): string => {
  if (Math.abs(amount) >= 10000000) {
    return `₹${(amount / 10000000).toFixed(2)}Cr`;
  } else if (Math.abs(amount) >= 100000) {
    return `₹${(amount / 100000).toFixed(2)}L`;
  } else if (Math.abs(amount) >= 1000) {
    return `₹${(amount / 1000).toFixed(1)}K`;
  }
  return `₹${amount.toFixed(2)}`;
};

// Date utilities
export const toNanoSeconds = (date: Date): bigint => {
  return BigInt(date.getTime()) * BigInt(1_000_000);
};

export const fromNanoSeconds = (ns: bigint): Date => {
  return new Date(Number(ns / BigInt(1_000_000)));
};

export const formatDate = (date: Date | string): string => {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

export const formatDateISO = (date: Date): string => {
  return date.toISOString().split('T')[0];
};

export const today = (): string => formatDateISO(new Date());

export const getMonthKey = (date: Date): string => {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
};

export const getCurrentMonthKey = (): string => getMonthKey(new Date());

export const addMonths = (date: Date, months: number): Date => {
  const d = new Date(date);
  d.setMonth(d.getMonth() + months);
  return d;
};

export const addDays = (date: Date, days: number): Date => {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
};

export const daysUntil = (dateStr: string): number => {
  const target = new Date(dateStr);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  target.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
};

// Next due date calculation
export const calcNextDueDate = (currentDue: string, frequency: string, customDays?: number): string => {
  const date = new Date(currentDue);
  switch (frequency) {
    case 'Weekly': return formatDateISO(addDays(date, 7));
    case 'Monthly': return formatDateISO(addMonths(date, 1));
    case 'Quarterly': return formatDateISO(addMonths(date, 3));
    case 'HalfYearly': return formatDateISO(addMonths(date, 6));
    case 'Yearly': return formatDateISO(addMonths(date, 12));
    case 'Custom': return formatDateISO(addDays(date, customDays || 30));
    default: return formatDateISO(addMonths(date, 1));
  }
};

// localStorage helpers
const LS_KEYS = {
  TRANSACTIONS_EXTENDED: 'fo_transactions_extended',
  CREDIT_CARDS_EXTENDED: 'fo_credit_cards_extended',
  PEOPLE_EXTENDED: 'fo_people_extended',
  RECONCILIATIONS: 'fo_reconciliations',
  TRANSFERS: 'fo_transfers',
  INVESTMENTS_EXTENDED: 'fo_investments_extended',
  GOALS_EXTENDED: 'fo_goals_extended',
  CATEGORIES: 'fo_categories',
  SETTINGS: 'fo_settings',
};

function lsGet<T>(key: string, defaultValue: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return defaultValue;
    return JSON.parse(raw) as T;
  } catch {
    return defaultValue;
  }
}

function lsSet<T>(key: string, value: T): void {
  localStorage.setItem(key, JSON.stringify(value));
}

// Typed accessors
export const getTransactionsExtended = (): Record<string, TransactionExtended> =>
  lsGet(LS_KEYS.TRANSACTIONS_EXTENDED, {});

export const setTransactionsExtended = (data: Record<string, TransactionExtended>) =>
  lsSet(LS_KEYS.TRANSACTIONS_EXTENDED, data);

export const getCreditCardsExtended = (): Record<string, CreditCardExtended> =>
  lsGet(LS_KEYS.CREDIT_CARDS_EXTENDED, {});

export const setCreditCardsExtended = (data: Record<string, CreditCardExtended>) =>
  lsSet(LS_KEYS.CREDIT_CARDS_EXTENDED, data);

export const getPeopleExtended = (): Record<string, PersonExtended> =>
  lsGet(LS_KEYS.PEOPLE_EXTENDED, {});

export const setPeopleExtended = (data: Record<string, PersonExtended>) =>
  lsSet(LS_KEYS.PEOPLE_EXTENDED, data);

export const getReconciliations = (): Reconciliation[] =>
  lsGet(LS_KEYS.RECONCILIATIONS, []);

export const setReconciliations = (data: Reconciliation[]) =>
  lsSet(LS_KEYS.RECONCILIATIONS, data);

export const getTransfers = (): Transfer[] =>
  lsGet(LS_KEYS.TRANSFERS, []);

export const setTransfers = (data: Transfer[]) =>
  lsSet(LS_KEYS.TRANSFERS, data);

export const getInvestmentsExtended = (): Record<string, InvestmentExtended> =>
  lsGet(LS_KEYS.INVESTMENTS_EXTENDED, {});

export const setInvestmentsExtended = (data: Record<string, InvestmentExtended>) =>
  lsSet(LS_KEYS.INVESTMENTS_EXTENDED, data);

export const getGoalsExtended = (): Record<string, GoalExtended> =>
  lsGet(LS_KEYS.GOALS_EXTENDED, {});

export const setGoalsExtended = (data: Record<string, GoalExtended>) =>
  lsSet(LS_KEYS.GOALS_EXTENDED, data);

export const getCategories = (): string[] =>
  lsGet(LS_KEYS.CATEGORIES, DEFAULT_CATEGORIES);

export const setCategories = (data: string[]) =>
  lsSet(LS_KEYS.CATEGORIES, data);

export const getSettings = (): AppSettings =>
  lsGet(LS_KEYS.SETTINGS, {
    darkMode: false,
    savingsRateTarget: 20,
    ccUtilizationAlert: 70,
    cashbackReminderDays: 30,
    reimbursementReminderDays: 14,
  });

export const setSettings = (data: AppSettings) =>
  lsSet(LS_KEYS.SETTINGS, data);

// Generate ID
export const generateId = (): string => 
  `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

// Financial Health Score
export const calcHealthScore = (params: {
  savingsRate: number;
  expenseGrowth: number;
  ccUtilization: number;
  goalsFunded: number;
}): number => {
  let score = 0;
  if (params.savingsRate >= 20) score += 25;
  else score += Math.max(0, Math.round(params.savingsRate / 20 * 25));
  
  if (params.expenseGrowth < 10) score += 25;
  else score += Math.max(0, Math.round((1 - (params.expenseGrowth - 10) / 90) * 25));
  
  if (params.ccUtilization < 30) score += 25;
  else score += Math.max(0, Math.round((1 - (params.ccUtilization - 30) / 70) * 25));
  
  if (params.goalsFunded >= 50) score += 25;
  else score += Math.round(params.goalsFunded / 50 * 25);
  
  return Math.min(100, Math.max(0, score));
};

export const getHealthScoreLabel = (score: number): { label: string; color: string } => {
  if (score >= 80) return { label: 'Excellent', color: 'text-success' };
  if (score >= 60) return { label: 'Good', color: 'text-chart-1' };
  if (score >= 40) return { label: 'Fair', color: 'text-warning' };
  return { label: 'Needs Work', color: 'text-destructive' };
};
