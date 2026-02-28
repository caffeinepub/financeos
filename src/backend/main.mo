import Map "mo:core/Map";
import Array "mo:core/Array";
import Time "mo:core/Time";
import Int "mo:core/Int";
import Float "mo:core/Float";
import Order "mo:core/Order";
import Runtime "mo:core/Runtime";

actor {
  // BANK ACCOUNTS
  type BankAccountId = Nat;
  type BankAccount = {
    id : BankAccountId;
    name : Text;
    accountType : Text;
    openingBalance : Float;
    currentBalance : Float;
    purposeTag : Text;
    creationDate : Int;
  };

  module BankAccount {
    public func compare(account1 : BankAccount, account2 : BankAccount) : Order.Order {
      Int.compare(account1.id, account2.id);
    };

    public func credit(account : BankAccount, amount : Float) : BankAccount {
      {
        id = account.id;
        name = account.name;
        accountType = account.accountType;
        openingBalance = account.openingBalance;
        currentBalance = account.currentBalance + amount;
        purposeTag = account.purposeTag;
        creationDate = account.creationDate;
      };
    };

    public func debit(account : BankAccount, amount : Float) : BankAccount {
      {
        id = account.id;
        name = account.name;
        accountType = account.accountType;
        openingBalance = account.openingBalance;
        currentBalance = account.currentBalance - amount;
        purposeTag = account.purposeTag;
        creationDate = account.creationDate;
      };
    };
  };

  let bankAccounts = Map.empty<BankAccountId, BankAccount>();
  var nextBankAccountId = 0;

  public shared ({ caller }) func createBankAccount(name : Text, accountType : Text, openingBalance : Float, purposeTag : Text) : async BankAccountId {
    let id = nextBankAccountId;
    let account : BankAccount = {
      id;
      name;
      accountType;
      openingBalance;
      currentBalance = openingBalance;
      purposeTag;
      creationDate = Time.now();
    };
    bankAccounts.add(id, account);
    nextBankAccountId += 1;
    id;
  };

  public query ({ caller }) func getBankAccount(id : BankAccountId) : async BankAccount {
    switch (bankAccounts.get(id)) {
      case (null) { Runtime.trap("Bank account does not exist") };
      case (?account) { account };
    };
  };

  public shared ({ caller }) func updateBankAccount(id : BankAccountId, name : Text, accountType : Text, purposeTag : Text) : async () {
    switch (bankAccounts.get(id)) {
      case (null) { Runtime.trap("Bank account does not exist") };
      case (?account) {
        let updatedAccount : BankAccount = {
          id;
          name;
          accountType;
          openingBalance = account.openingBalance;
          currentBalance = account.currentBalance;
          purposeTag;
          creationDate = account.creationDate;
        };
        bankAccounts.add(id, updatedAccount);
      };
    };
  };

  public shared ({ caller }) func deleteBankAccount(id : BankAccountId) : async () {
    if (not bankAccounts.containsKey(id)) {
      Runtime.trap("Bank account does not exist");
    };
    bankAccounts.remove(id);
  };

  public query ({ caller }) func getAllBankAccounts() : async [BankAccount] {
    bankAccounts.values().toArray().sort();
  };

  // TRANSACTIONS
  type TransactionId = Nat;
  type Transaction = {
    id : TransactionId;
    date : Int;
    amount : Float;
    category : Text;
    paymentMethod : Text; // Cash/UPI/CreditCard
    bankAccountId : ?BankAccountId;
    notes : Text;
    transactionType : Text; // Income/Expense/Transfer
  };

  module Transaction {
    public func compare(transaction1 : Transaction, transaction2 : Transaction) : Order.Order {
      Int.compare(transaction1.id, transaction2.id);
    };
  };

  let transactions = Map.empty<TransactionId, Transaction>();
  var nextTransactionId = 0;

  public shared ({ caller }) func createTransaction(
    date : Int,
    amount : Float,
    category : Text,
    paymentMethod : Text,
    bankAccountId : ?BankAccountId,
    notes : Text,
    transactionType : Text,
  ) : async TransactionId {
    let id = nextTransactionId;
    let transaction : Transaction = {
      id;
      date;
      amount;
      category;
      paymentMethod;
      bankAccountId;
      notes;
      transactionType;
    };
    transactions.add(id, transaction);
    nextTransactionId += 1;

    // Update bank account balance
    switch (bankAccountId) {
      case (null) {};
      case (?accountId) {
        switch (bankAccounts.get(accountId)) {
          case (null) {};
          case (?account) {
            let updatedAccount = if (transactionType == "Income") {
              BankAccount.credit(account, amount);
            } else if (transactionType == "Expense") {
              BankAccount.debit(account, amount);
            } else { account };
            bankAccounts.add(accountId, updatedAccount);
          };
        };
      };
    };
    id;
  };

  // CREDIT CARDS
  type CreditCardId = Nat;
  type CreditCard = {
    id : CreditCardId;
    name : Text;
    creditLimit : Float;
    billingDate : Int;
    dueDate : Int;
    bankAccountId : BankAccountId;
  };

  let creditCards = Map.empty<CreditCardId, CreditCard>();
  var nextCreditCardId = 0;

  public shared ({ caller }) func createCreditCard(
    name : Text,
    creditLimit : Float,
    billingDate : Int,
    dueDate : Int,
    bankAccountId : BankAccountId,
  ) : async CreditCardId {
    let id = nextCreditCardId;
    let card : CreditCard = {
      id;
      name;
      creditLimit;
      billingDate;
      dueDate;
      bankAccountId;
    };
    creditCards.add(id, card);
    nextCreditCardId += 1;
    id;
  };

  // RECURRING PAYMENTS
  type RecurringPaymentId = Nat;
  type RecurringPayment = {
    id : RecurringPaymentId;
    name : Text;
    category : Text;
    amount : Float;
    paymentMethod : Text;
    bankAccountId : BankAccountId;
    frequency : Text; // Weekly/Monthly/Quarterly etc.
    startDate : Int;
    nextDueDate : Int;
    isActive : Bool;
  };

  let recurringPayments = Map.empty<RecurringPaymentId, RecurringPayment>();
  var nextRecurringPaymentId = 0;

  public shared ({ caller }) func createRecurringPayment(
    name : Text,
    category : Text,
    amount : Float,
    paymentMethod : Text,
    bankAccountId : BankAccountId,
    frequency : Text,
    startDate : Int,
    nextDueDate : Int,
  ) : async RecurringPaymentId {
    let id = nextRecurringPaymentId;
    let payment : RecurringPayment = {
      id;
      name;
      category;
      amount;
      paymentMethod;
      bankAccountId;
      frequency;
      startDate;
      nextDueDate;
      isActive = true;
    };
    recurringPayments.add(id, payment);
    nextRecurringPaymentId += 1;
    id;
  };

  // PEOPLE ACCOUNTS
  type PersonId = Nat;
  type Person = {
    id : PersonId;
    name : Text;
    personType : Text;
    balance : Float;
  };

  let people = Map.empty<PersonId, Person>();
  var nextPersonId = 0;

  public shared ({ caller }) func createPerson(name : Text, personType : Text) : async PersonId {
    let id = nextPersonId;
    let person : Person = {
      id;
      name;
      personType;
      balance = 0.0;
    };
    people.add(id, person);
    nextPersonId += 1;
    id;
  };

  // SAVINGS GOALS
  type SavingsGoalId = Nat;
  type SavingsGoal = {
    id : SavingsGoalId;
    name : Text;
    targetAmount : Float;
    allocatedAmount : Float;
    bankAccountId : BankAccountId;
  };

  let savingsGoals = Map.empty<SavingsGoalId, SavingsGoal>();
  var nextSavingsGoalId = 0;

  public shared ({ caller }) func createSavingsGoal(
    name : Text,
    targetAmount : Float,
    allocatedAmount : Float,
    bankAccountId : BankAccountId,
  ) : async SavingsGoalId {
    let id = nextSavingsGoalId;
    let goal : SavingsGoal = {
      id;
      name;
      targetAmount;
      allocatedAmount;
      bankAccountId;
    };
    savingsGoals.add(id, goal);
    nextSavingsGoalId += 1;
    id;
  };

  // INVESTMENTS
  type InvestmentId = Nat;
  type Investment = {
    id : InvestmentId;
    name : Text;
    investmentType : Text;
    principalAmount : Float;
    currentValue : Float;
    bankAccountId : BankAccountId;
    startDate : Int;
  };

  let investments = Map.empty<InvestmentId, Investment>();
  var nextInvestmentId = 0;

  public shared ({ caller }) func createInvestment(
    name : Text,
    investmentType : Text,
    principalAmount : Float,
    currentValue : Float,
    bankAccountId : BankAccountId,
    startDate : Int,
  ) : async InvestmentId {
    let id = nextInvestmentId;
    let investment : Investment = {
      id;
      name;
      investmentType;
      principalAmount;
      currentValue;
      bankAccountId;
      startDate;
    };
    investments.add(id, investment);
    nextInvestmentId += 1;
    id;
  };

  // EXPORT ALL DATA
  type ExportData = {
    bankAccounts : [BankAccount];
    transactions : [Transaction];
    creditCards : [CreditCard];
    recurringPayments : [RecurringPayment];
    people : [Person];
    savingsGoals : [SavingsGoal];
    investments : [Investment];
  };

  public query ({ caller }) func exportData() : async ExportData {
    {
      bankAccounts = bankAccounts.values().toArray();
      transactions = transactions.values().toArray();
      creditCards = creditCards.values().toArray();
      recurringPayments = recurringPayments.values().toArray();
      people = people.values().toArray();
      savingsGoals = savingsGoals.values().toArray();
      investments = investments.values().toArray();
    };
  };

  // IMPORT DATA (replace all existing data)
  public shared ({ caller }) func importData(data : ExportData) : async () {
    bankAccounts.clear();
    for (account in data.bankAccounts.values()) {
      bankAccounts.add(account.id, account);
    };

    transactions.clear();
    for (transaction in data.transactions.values()) {
      transactions.add(transaction.id, transaction);
    };

    creditCards.clear();
    for (card in data.creditCards.values()) {
      creditCards.add(card.id, card);
    };

    recurringPayments.clear();
    for (payment in data.recurringPayments.values()) {
      recurringPayments.add(payment.id, payment);
    };

    people.clear();
    for (person in data.people.values()) {
      people.add(person.id, person);
    };

    savingsGoals.clear();
    for (goal in data.savingsGoals.values()) {
      savingsGoals.add(goal.id, goal);
    };

    investments.clear();
    for (investment in data.investments.values()) {
      investments.add(investment.id, investment);
    };
  };
};
