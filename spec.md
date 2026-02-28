# FinanceOS

## Current State
New project. No existing code.

## Requested Changes (Diff)

### Add
- Full personal finance management web app with the following modules:
  1. **Accounts & Payment Methods** -- Cash, UPI, Credit Card support; transactions with full metadata (date, amount, category, payment method, bank account, person, reimbursable flag, notes, cashback fields, discount)
  2. **Credit Card Billing** -- Billing cycle tracking, billing/due dates, credit limit, current/previous cycle spending, outstanding, available credit, bill payment marking, cashback status (Credited/Adjusted/Pending/Not received), net bill calculation
  3. **UPI Cashback & Discount Tracker** -- Per-transaction discount and cashback fields, monthly savings summary
  4. **Recurring Payments** -- Name, category, amount, payment method, frequency (weekly/monthly/quarterly/half-yearly/yearly/custom), start/next/end dates, upcoming dues (30/60 day view), mark-as-paid with auto transaction creation
  5. **People Accounts** -- Grandma (owes me tracking), Mother (fixed monthly base with deductions), Friends (lending/repayment), Office (reimbursable expense tracking with pending/claimed/reimbursed states); running balance per person, partial settlements, settlement history
  6. **Multi-Account Bank Tracking** -- Opening balance, calculated vs actual balance, reconciliation with discrepancy detection, adjustment entries, reconciliation history, inter-account transfers
  7. **Savings Goals** -- Named goals (Travel, Emergency Fund, Gadget, Investment, Custom), virtual allocation within bank accounts, allocated vs unallocated balance display
  8. **Investment Tracking** -- FDs, SIPs, Mutual Funds, Other; principal, current value, linked account, dates, frequency; maturity/SIP reminders; Net Worth calculation
  9. **Monthly Dashboard** -- Income, expenses, CC spending, CC due net cashback, cashback earned/pending, upcoming payments, net savings, savings rate, person balances, goal progress, net worth, MoM comparison
  10. **Reports & Analytics** -- Category pie chart, CC usage trend, cashback trend, reimbursement trend, savings growth, recurring payments summary, monthly comparison, person-wise outstanding
  11. **Smart Insights & Alerts** -- CC limit alerts, savings rate alerts, unclaimed cashback alerts, heavy upcoming month, unclaimed reimbursements; Financial Health Score
  12. **Cash Flow Forecast** -- Projected end-of-month balance from recurring payments, CC dues, fixed obligations, expected income
  13. **Advanced Features** -- Transaction splitting (category/person), partial settlements, notes, receipt image attachment placeholder, search/filter, export to CSV, data backup/restore (localStorage)

### Modify
- Nothing (new project)

### Remove
- Nothing (new project)

## Implementation Plan
1. Write spec.md (this file)
2. Generate Motoko backend covering:
   - Bank accounts CRUD with balance tracking
   - Transactions CRUD with all metadata fields
   - Credit cards CRUD with billing cycle logic
   - Recurring payments CRUD with due date calculation
   - People accounts CRUD with balance tracking
   - Savings goals CRUD with allocations
   - Investments CRUD
   - Transfers between accounts
   - Reconciliation entries
3. Build React frontend with 10 navigation tabs:
   - Dashboard, Transactions, Credit Cards, Accounts, People, Goals, Investments, Recurring Payments, Reports, Settings
4. Implement dark mode, mobile-responsive layout
5. Deploy

## UX Notes
- Clean, minimal UI with dark mode support
- Mobile-friendly responsive layout
- Navigation via top/side tabs
- Currency displayed in INR (₹)
- Charts using recharts library
- Color-coded statuses (green=good, yellow=pending, red=overdue)
