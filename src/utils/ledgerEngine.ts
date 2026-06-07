import { DayComputation, Transaction, DayNozzleReadings, DayConfig } from '../types';

export const SEED_DATE = '2026-05-14';
export const SEED_CASH = 963179.96;
export const SEED_BANK = 1246117.63;
export const SEED_PETROL = 10332.00;
export const SEED_DIESEL = 25184.00;
export const SEED_NOC_DEBT = 2433839.83;

export const DEFAULT_METER_READINGS: { [nozzleId: string]: number } = {
  'Petrol I': 1328664,
  'Petrol II': 1780996,
  'Diesel I': 925719,
  'Diesel II': 6901885,
  'Diesel III': 4932858,
};

export const NOZZLES_CONFIG = [
  { id: 'Petrol I', type: 'petrol' },
  { id: 'Petrol II', type: 'petrol' },
  { id: 'Diesel I', type: 'diesel' },
  { id: 'Diesel II', type: 'diesel' },
  { id: 'Diesel III', type: 'diesel' },
];

export function getDatesRange(startStr: string, endStr: string): string[] {
  const dates: string[] = [];
  const start = parseDate(startStr);
  const end = parseDate(endStr);
  
  let current = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const limit = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  
  while (current <= limit) {
    const yyyy = current.getFullYear();
    const mm = String(current.getMonth() + 1).padStart(2, '0');
    const dd = String(current.getDate()).padStart(2, '0');
    dates.push(`${yyyy}-${mm}-${dd}`);
    current.setDate(current.getDate() + 1);
  }
  return dates;
}

export function parseDate(dateStr: string): Date {
  const [yyyy, mm, dd] = dateStr.split('-').map(Number);
  return new Date(yyyy, mm - 1, dd);
}

export function calculateAllDays(options: {
  transactions: Transaction[];
  nozzleReadings: { [date: string]: DayNozzleReadings };
  dayConfigs: { [date: string]: DayConfig };
  maxDate: string;
  startDate?: string;
  initialBalances?: {
    cash?: number;
    bank?: number;
    petrol?: number;
    diesel?: number;
    nocDebt?: number;
    nozzleMeters?: { [id: string]: number };
  };
}): { [date: string]: DayComputation } {
  const { transactions, nozzleReadings, dayConfigs, maxDate, startDate, initialBalances } = options;
  
  const effectiveStartDate = startDate || SEED_DATE;

  // Clean dates range from effectiveStartDate to MaxDate
  const allDates = getDatesRange(effectiveStartDate, maxDate);
  const computations: { [date: string]: DayComputation } = {};
  
  // Track continuous opening balances using initials or default SEED value
  let runningCash = initialBalances?.cash !== undefined ? initialBalances.cash : SEED_CASH;
  let runningBank = initialBalances?.bank !== undefined ? initialBalances.bank : SEED_BANK;
  let runningPetrol = initialBalances?.petrol !== undefined ? initialBalances.petrol : SEED_PETROL;
  let runningDiesel = initialBalances?.diesel !== undefined ? initialBalances.diesel : SEED_DIESEL;
  let runningNocDebt = initialBalances?.nocDebt !== undefined ? initialBalances.nocDebt : SEED_NOC_DEBT;
  
  // Track continuous nozzle closing states
  const runningNozzleCloses = initialBalances?.nozzleMeters 
    ? { ...initialBalances.nozzleMeters } 
    : { ...DEFAULT_METER_READINGS };
  
  // Track previous fuel rates
  let lastPetrolRate = 220.30;
  let lastDieselRate = 208.30;

  for (let i = 0; i < allDates.length; i++) {
    const date = allDates[i];
    
    // 1. Determine rates & out nozzle adjustments
    const config = dayConfigs[date] || {
      date,
      petrolRate: lastPetrolRate,
      dieselRate: lastDieselRate,
      outPetrolLtr: 0,
      outDieselLtr: 0,
    };
    
    const pRate = config.petrolRate || lastPetrolRate;
    const dRate = config.dieselRate || lastDieselRate;
    
    // Save rates for future carrying
    lastPetrolRate = pRate;
    lastDieselRate = dRate;

    // 2. Setup nozzle reading computations
    const nozzleLits: { [nozzleId: string]: number } = {};
    const nozzleAmts: { [nozzleId: string]: number } = {};
    let calcPetrolLtr = 0;
    let calcDieselLtr = 0;
    const dayReadings = nozzleReadings[date] || {};

    const warnings: string[] = [];
    const nozzleOpenReadings: { [id: string]: number } = {};
    const nozzleCloseReadings: { [id: string]: number } = {};

    NOZZLES_CONFIG.forEach(noz => {
      const openRead = runningNozzleCloses[noz.id];
      // User specifies the closing reading. Default to openRead if unspecified
      let closeRead = openRead;
      if (dayReadings[noz.id] !== undefined) {
        const savedClose = dayReadings[noz.id].close;
        const isLegacyPlaceholder = savedClose === DEFAULT_METER_READINGS[noz.id] && openRead > DEFAULT_METER_READINGS[noz.id];
        if (!isLegacyPlaceholder) {
          closeRead = savedClose;
        }
      }

      let ltr = closeRead - openRead;
      if (ltr < 0) {
        warnings.push(`⚠️ Nozzle ${noz.id} has closing reading (${closeRead}) less than opening reading (${openRead}).`);
        ltr = 0; // Prevent negative math
      }

      nozzleOpenReadings[noz.id] = openRead;
      nozzleCloseReadings[noz.id] = closeRead;

      nozzleLits[noz.id] = ltr;
      const rate = noz.type === 'petrol' ? pRate : dRate;
      nozzleAmts[noz.id] = ltr * rate;

      if (noz.type === 'petrol') {
        calcPetrolLtr += ltr;
      } else {
        calcDieselLtr += ltr;
      }

      // Update the continuous running nozzle closing value for the next day
      runningNozzleCloses[noz.id] = closeRead;
    });

    // Add manual out nozzle liters
    const outPet = config.outPetrolLtr || 0;
    const outDies = config.outDieselLtr || 0;
    
    const totalPetrolSalesLtr = calcPetrolLtr + outPet;
    const totalDieselSalesLtr = calcDieselLtr + outDies;
    const petrolSalesAmt = totalPetrolSalesLtr * pRate;
    const dieselSalesAmt = totalDieselSalesLtr * dRate;
    const totalSalesAmt = petrolSalesAmt + dieselSalesAmt;

    // 3. Collect transactions for this date
    const dayTx = transactions.filter(t => t.date === date);
    
    const totalCredits = dayTx.filter(t => t.type === 'credit_sale').reduce((s, t) => s + t.amount, 0);
    const totalCollections = dayTx.filter(t => t.type === 'collection').reduce((s, t) => s + t.amount, 0);
    
    // 2246-Collection of type expense counts as inflow/income, and is NOT a cash expense deduction.
    const rawExpenses = dayTx.filter(t => t.type === 'expense');
    
    const totalExpensesOnly = rawExpenses.filter(t => 
      t.amount >= 0 && 
      !t.name.toLowerCase().includes('2246-collection') && 
      !(t.name.toLowerCase().includes('2246') && t.name.toLowerCase().includes('collect'))
    ).reduce((s, t) => s + t.amount, 0);

    const income2246 = rawExpenses.filter(t => 
      t.amount < 0 || 
      t.name.toLowerCase().includes('2246-collection') || 
      (t.name.toLowerCase().includes('2246') && t.name.toLowerCase().includes('collect'))
    ).reduce((s, t) => s + Math.abs(t.amount), 0);
    
    const totalExpenses = totalExpensesOnly; // Standard expenses display
    
    const totalDeposits = dayTx.filter(t => t.type === 'deposit').reduce((s, t) => s + t.amount, 0);
    const totalWithdrawals = dayTx.filter(t => t.type === 'withdrawal').reduce((s, t) => s + t.amount, 0);
    
    // Include plain withdrawal/cash to cash register inflows, and exclude NOC payments to supplier
    const cashWithdrawals = dayTx.filter(t => 
      t.type === 'withdrawal' && 
      (t.name.toLowerCase().includes('cash') || t.name.toLowerCase().includes('withdrawal')) &&
      !t.name.toLowerCase().includes('noc')
    ).reduce((s, t) => s + t.amount, 0);

    const totalCharges = dayTx.filter(t => t.type === 'charge').reduce((s, t) => s + t.amount, 0);
    
    const purchases = dayTx.filter(t => t.type === 'purchase');
    
    // Include transactions representing direct or manual payment to NOC
    const directPayAmt = dayTx.filter(t => t.type === 'payment').reduce((s, t) => s + t.amount, 0);
    
    // Also include any withdrawal whose label/name contains 'NOC' (case-insensitive),
    // but exclude the auto-generated matching withdrawal so we do not double count.
    const customNocPayAmt = dayTx.filter(t => 
      t.type === 'withdrawal' &&
      t.name.toLowerCase().includes('noc') &&
      !t.name.toLowerCase().includes('cheque/draft issued to noc')
    ).reduce((s, t) => s + t.amount, 0);

    const paymentAmt = directPayAmt + customNocPayAmt;

    const purchPetrol = purchases.reduce((s, t) => s + (t.petrolLitres || 0), 0);
    const purchDiesel = purchases.reduce((s, t) => s + (t.dieselLitres || 0), 0);
    const purchAmt = purchases.reduce((s, t) => s + t.amount, 0);

    // 4. Calculate Cash Closing
    // opening balance + total sales during the day + collection from debtors - expenses - credit saled + income if any (2246 collection/negative expenses)
    // plus withdrawal (adds cash), minus deposit (always cash deposit, reduces cash)
    const netCashInflow = totalSalesAmt - totalCredits + totalCollections + cashWithdrawals + income2246;
    const netCashOutflow = totalExpensesOnly + totalDeposits;
    const netCashChange = netCashInflow - netCashOutflow;

    const openingCash = runningCash;
    const closingCash = openingCash + netCashChange;

    // 5. Calculate Bank Closing
    const openingBank = runningBank;
    const closingBank = openingBank + totalDeposits - totalWithdrawals - totalCharges;

    // 6. Calculate Stock & NOC balances
    const openingPetrol = runningPetrol;
    const closingPetrol = openingPetrol + purchPetrol - totalPetrolSalesLtr;

    const openingDiesel = runningDiesel;
    const closingDiesel = openingDiesel + purchDiesel - totalDieselSalesLtr;

    const openingNocDebt = runningNocDebt;
    const closingNocDebt = openingNocDebt + purchAmt - paymentAmt;

    if (closingCash < 0) {
      warnings.push(`⚠️ Cash balance on this day went negative: ${closingCash.toFixed(2)}`);
    }
    if (closingBank < 0) {
      warnings.push(`⚠️ Bank account went overdrawn: ${closingBank.toFixed(2)}`);
    }
    if (closingPetrol < 0) {
      warnings.push(`⚠️ Petrol stock levels are negative by ${Math.abs(closingPetrol).toFixed(2)} Ltr.`);
    }
    if (closingDiesel < 0) {
      warnings.push(`⚠️ Diesel stock levels are negative by ${Math.abs(closingDiesel).toFixed(2)} Ltr.`);
    }

    computations[date] = {
      date,
      openingCash,
      closingCash,
      openingBank,
      closingBank,
      openingPetrol,
      closingPetrol,
      openingDiesel,
      closingDiesel,
      openingNocDebt,
      closingNocDebt,
      
      nozzleLitres: nozzleLits,
      nozzleAmounts: nozzleAmts,
      nozzleOpenReadings,
      nozzleCloseReadings,
      petrolSalesLtr: totalPetrolSalesLtr,
      dieselSalesLtr: totalDieselSalesLtr,
      petrolSalesAmt,
      dieselSalesAmt,
      totalSalesAmt,

      totalCredits,
      totalCollections,
      income2246,
      totalExpenses,
      totalDeposits,
      totalWithdrawals,
      cashWithdrawals,
      totalCharges,

      purchPetrol,
      purchDiesel,
      purchAmt,
      paymentAmt,

      warnings,
    };

    // Roll balances forward to the next day
    runningCash = closingCash;
    runningBank = closingBank;
    runningPetrol = closingPetrol;
    runningDiesel = closingDiesel;
    runningNocDebt = closingNocDebt;
  }

  return computations;
}
