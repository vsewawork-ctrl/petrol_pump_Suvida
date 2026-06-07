export interface NozzleReading {
  open: number;
  close: number;
}

export interface DayNozzleReadings {
  [nozzleId: string]: NozzleReading;
}

export interface Transaction {
  id: string;
  date: string; // YYYY-MM-DD
  type: 'credit_sale' | 'collection' | 'expense' | 'deposit' | 'withdrawal' | 'charge' | 'purchase' | 'payment';
  name: string; // Debtor, Expense Category, Bank Description, Particular etc.
  amount: number;
  petrolLitres?: number; // Only for purchases
  dieselLitres?: number; // Only for purchases
  timestamp?: string;
  lastEdited?: string;
  isEdited?: boolean;
  isOpeningBalance?: boolean;
}

export interface DayConfig {
  date: string;
  petrolRate: number;
  dieselRate: number;
  outPetrolLtr: number;
  outDieselLtr: number;
}

export interface DayComputation {
  date: string;
  openingCash: number;
  closingCash: number;
  openingBank: number;
  closingBank: number;
  openingPetrol: number;
  closingPetrol: number;
  openingDiesel: number;
  closingDiesel: number;
  openingNocDebt: number;
  closingNocDebt: number;
  
  // Fuels
  nozzleLitres: { [nozzleId: string]: number };
  nozzleAmounts: { [nozzleId: string]: number };
  nozzleOpenReadings?: { [nozzleId: string]: number };
  nozzleCloseReadings?: { [nozzleId: string]: number };
  petrolSalesLtr: number;
  dieselSalesLtr: number;
  petrolSalesAmt: number;
  dieselSalesAmt: number;
  totalSalesAmt: number;

  // Ledger summary
  totalCredits: number;
  totalCollections: number;
  income2246: number;
  totalExpenses: number;
  totalDeposits: number;
  totalWithdrawals: number;
  cashWithdrawals: number;
  totalCharges: number;
  
  // NOC
  purchPetrol: number;
  purchDiesel: number;
  purchAmt: number;
  paymentAmt: number;

  // Warnings
  warnings: string[];
}
