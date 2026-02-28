import type { Principal } from "@icp-sdk/core/principal";
export interface Some<T> {
    __kind__: "Some";
    value: T;
}
export interface None {
    __kind__: "None";
}
export type Option<T> = Some<T> | None;
export interface BankAccount {
    id: BankAccountId;
    purposeTag: string;
    currentBalance: number;
    name: string;
    creationDate: bigint;
    accountType: string;
    openingBalance: number;
}
export type InvestmentId = bigint;
export interface ExportData {
    bankAccounts: Array<BankAccount>;
    recurringPayments: Array<RecurringPayment>;
    people: Array<Person>;
    creditCards: Array<CreditCard>;
    investments: Array<Investment>;
    transactions: Array<Transaction>;
    savingsGoals: Array<SavingsGoal>;
}
export interface RecurringPayment {
    id: RecurringPaymentId;
    paymentMethod: string;
    bankAccountId: BankAccountId;
    nextDueDate: bigint;
    name: string;
    isActive: boolean;
    category: string;
    frequency: string;
    amount: number;
    startDate: bigint;
}
export type CreditCardId = bigint;
export type PersonId = bigint;
export interface Investment {
    id: InvestmentId;
    bankAccountId: BankAccountId;
    name: string;
    currentValue: number;
    investmentType: string;
    principalAmount: number;
    startDate: bigint;
}
export interface Transaction {
    id: TransactionId;
    paymentMethod: string;
    transactionType: string;
    bankAccountId?: BankAccountId;
    date: bigint;
    notes: string;
    category: string;
    amount: number;
}
export type TransactionId = bigint;
export interface CreditCard {
    id: CreditCardId;
    bankAccountId: BankAccountId;
    name: string;
    dueDate: bigint;
    creditLimit: number;
    billingDate: bigint;
}
export type RecurringPaymentId = bigint;
export type BankAccountId = bigint;
export type SavingsGoalId = bigint;
export interface Person {
    id: PersonId;
    balance: number;
    name: string;
    personType: string;
}
export interface SavingsGoal {
    id: SavingsGoalId;
    bankAccountId: BankAccountId;
    name: string;
    targetAmount: number;
    allocatedAmount: number;
}
export interface backendInterface {
    createBankAccount(name: string, accountType: string, openingBalance: number, purposeTag: string): Promise<BankAccountId>;
    createCreditCard(name: string, creditLimit: number, billingDate: bigint, dueDate: bigint, bankAccountId: BankAccountId): Promise<CreditCardId>;
    createInvestment(name: string, investmentType: string, principalAmount: number, currentValue: number, bankAccountId: BankAccountId, startDate: bigint): Promise<InvestmentId>;
    createPerson(name: string, personType: string): Promise<PersonId>;
    createRecurringPayment(name: string, category: string, amount: number, paymentMethod: string, bankAccountId: BankAccountId, frequency: string, startDate: bigint, nextDueDate: bigint): Promise<RecurringPaymentId>;
    createSavingsGoal(name: string, targetAmount: number, allocatedAmount: number, bankAccountId: BankAccountId): Promise<SavingsGoalId>;
    createTransaction(date: bigint, amount: number, category: string, paymentMethod: string, bankAccountId: BankAccountId | null, notes: string, transactionType: string): Promise<TransactionId>;
    deleteBankAccount(id: BankAccountId): Promise<void>;
    exportData(): Promise<ExportData>;
    getAllBankAccounts(): Promise<Array<BankAccount>>;
    getBankAccount(id: BankAccountId): Promise<BankAccount>;
    importData(data: ExportData): Promise<void>;
    updateBankAccount(id: BankAccountId, name: string, accountType: string, purposeTag: string): Promise<void>;
}
