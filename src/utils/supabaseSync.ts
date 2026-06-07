import { Transaction, DayNozzleReadings, DayConfig } from '../types';
import { DEFAULT_DEBTORS, DEFAULT_EXPENSE_CATEGORIES } from '../constants';
import { SEED_DATE, DEFAULT_METER_READINGS } from './ledgerEngine';

export function migrateOldToNew(oldData: any) {
  if (!oldData) return null;

  const debtors: string[] = Array.isArray(oldData.debtors) ? oldData.debtors : DEFAULT_DEBTORS;
  const expenseCategories: string[] = Array.isArray(oldData.expenseCategories) ? oldData.expenseCategories : DEFAULT_EXPENSE_CATEGORIES;
  const lockedDates: string[] = Array.isArray(oldData.lockedDates) ? oldData.lockedDates : [];
  
  const transactions: Transaction[] = [];
  const nozzleReadings: { [date: string]: DayNozzleReadings } = {};
  const dayConfigs: { [date: string]: DayConfig } = oldData.dayConfigs ? { ...oldData.dayConfigs } : {};

  const draftDate = oldData.currentInputs?.currentDate || SEED_DATE;

  // Helpers to prevent duplicate IDs
  const seenIds = new Set<string>();
  const addTransaction = (tx: Omit<Transaction, 'id'> & { id?: string }) => {
    // Avoid creating identical duplicates across migrations
    const mockHash = `${tx.date}_${tx.type}_${tx.name}_${tx.amount}`;
    if (seenIds.has(mockHash)) return;
    seenIds.add(mockHash);

    const id = tx.id || crypto.randomUUID();
    transactions.push({ ...tx, id });
  };

  // 1. Map root lists (draft & historical values in root format)
  if (Array.isArray(oldData.creditSales)) {
    oldData.creditSales.forEach((item: any) => {
      addTransaction({
        date: item.date || draftDate,
        type: 'credit_sale',
        name: item.debtor || 'Unknown Debtor',
        amount: parseFloat(item.amount) || 0,
        timestamp: item.lastEdited || new Date().toISOString(),
      });
    });
  }

  if (Array.isArray(oldData.collections)) {
    oldData.collections.forEach((item: any) => {
      addTransaction({
        date: item.date || draftDate,
        type: 'collection',
        name: item.debtor || 'Unknown Debtor',
        amount: parseFloat(item.amount) || 0,
        timestamp: item.lastEdited || new Date().toISOString(),
      });
    });
  }

  if (Array.isArray(oldData.expensesList)) {
    oldData.expensesList.forEach((item: any) => {
      addTransaction({
        date: item.date || draftDate,
        type: 'expense',
        name: item.category || 'General',
        amount: parseFloat(item.amount) || 0,
        timestamp: item.lastEdited || new Date().toISOString(),
      });
    });
  }

  if (Array.isArray(oldData.purchases)) {
    oldData.purchases.forEach((item: any) => {
      addTransaction({
        date: item.date || draftDate,
        type: 'purchase',
        name: 'NOC fuel purchase',
        amount: parseFloat(item.amount) || 0,
        petrolLitres: parseFloat(item.petrolLitres) || 0,
        dieselLitres: parseFloat(item.dieselLitres) || 0,
        timestamp: new Date().toISOString(),
      });
    });
  }

  if (Array.isArray(oldData.nocPayments)) {
    oldData.nocPayments.forEach((item: any) => {
      addTransaction({
        date: item.date || draftDate,
        type: 'payment',
        name: item.desc || 'NOC payment',
        amount: parseFloat(item.amount) || 0,
        timestamp: new Date().toISOString(),
      });
    });
  }

  // Active day's draft deposits/withdrawals/charges (from root lists in old app)
  if (Array.isArray(oldData.deposits)) {
    oldData.deposits.forEach((item: any) => {
      addTransaction({
        date: draftDate,
        type: 'deposit',
        name: item.desc || 'Bank Deposit',
        amount: parseFloat(item.amount) || 0,
        timestamp: item.lastEdited || new Date().toISOString(),
      });
    });
  }

  if (Array.isArray(oldData.withdrawals)) {
    oldData.withdrawals.forEach((item: any) => {
      addTransaction({
        date: draftDate,
        type: 'withdrawal',
        name: item.desc || 'Bank Withdrawal',
        amount: parseFloat(item.amount) || 0,
        timestamp: item.lastEdited || new Date().toISOString(),
      });
    });
  }

  if (Array.isArray(oldData.bankCharges)) {
    oldData.bankCharges.forEach((item: any) => {
      addTransaction({
        date: draftDate,
        type: 'charge',
        name: item.desc || 'Bank Charges',
        amount: parseFloat(item.amount) || 0,
        timestamp: item.lastEdited || new Date().toISOString(),
      });
    });
  }

  // 2. Map postedDays (historical posted snapshots)
  if (Array.isArray(oldData.postedDays)) {
    oldData.postedDays.forEach((pDay: any) => {
      const pDate = pDay.date;
      if (!pDate) return;

      // Extract details into dayConfigs if not already set
      if (!dayConfigs[pDate]) {
        dayConfigs[pDate] = {
          date: pDate,
          petrolRate: parseFloat(pDay.petrolRate) || 220.30,
          dieselRate: parseFloat(pDay.dieselRate) || 208.30,
          outPetrolLtr: parseFloat(pDay.outPetrolLtr) || 0,
          outDieselLtr: parseFloat(pDay.outDieselLtr) || 0,
        };
      }

      // Extract nozzle readings
      if (Array.isArray(pDay.nozzles)) {
        pDay.nozzles.forEach((noz: any) => {
          const isDefault = parseFloat(noz.close) === DEFAULT_METER_READINGS[noz.id];
          if (noz.isDraftUnedited || (pDate !== SEED_DATE && isDefault)) {
            return;
          }
          if (!nozzleReadings[pDate]) {
            nozzleReadings[pDate] = {};
          }
          nozzleReadings[pDate][noz.id] = {
            open: parseFloat(noz.open) || DEFAULT_METER_READINGS[noz.id] || 0,
            close: parseFloat(noz.close) || DEFAULT_METER_READINGS[noz.id] || 0,
          };
        });
      }

      // Convert day-specific cash movements
      if (Array.isArray(pDay.deposits)) {
        pDay.deposits.forEach((item: any) => {
          addTransaction({
            date: pDate,
            type: 'deposit',
            name: item.desc || 'Bank Deposit',
            amount: parseFloat(item.amount) || 0,
            timestamp: item.lastEdited || new Date().toISOString(),
          });
        });
      }
      if (Array.isArray(pDay.withdrawals)) {
        pDay.withdrawals.forEach((item: any) => {
          addTransaction({
            date: pDate,
            type: 'withdrawal',
            name: item.desc || 'Bank Withdrawal',
            amount: parseFloat(item.amount) || 0,
            timestamp: item.lastEdited || new Date().toISOString(),
          });
        });
      }
      if (Array.isArray(pDay.charges)) {
        pDay.charges.forEach((item: any) => {
          addTransaction({
            date: pDate,
            type: 'charge',
            name: item.desc || 'Bank Charges',
            amount: parseFloat(item.amount) || 0,
            timestamp: item.lastEdited || new Date().toISOString(),
          });
        });
      }
      if (Array.isArray(pDay.purchases)) {
        pDay.purchases.forEach((item: any) => {
          addTransaction({
            date: pDate,
            type: 'purchase',
            name: 'NOC fuel purchase',
            amount: parseFloat(item.amount) || 0,
            petrolLitres: parseFloat(item.petrolLitres) || 0,
            dieselLitres: parseFloat(item.dieselLitres) || 0,
            timestamp: new Date().toISOString(),
          });
        });
      }
      if (Array.isArray(pDay.nocPayments)) {
        pDay.nocPayments.forEach((item: any) => {
          addTransaction({
            date: pDate,
            type: 'payment',
            name: item.desc || 'NOC payment',
            amount: parseFloat(item.amount) || 0,
            timestamp: new Date().toISOString(),
          });
        });
      }
    });
  }

  // Map root nozzles closes if they exist and are not captured
  if (Array.isArray(oldData.nozzles)) {
    oldData.nozzles.forEach((noz: any) => {
      // If the nozzle reading is marked as unedited or is exactly matching the system default values,
      // it was a legacy compatibility placeholder. Do not map it to the active draft date readings.
      const isDefault = parseFloat(noz.close) === DEFAULT_METER_READINGS[noz.id];
      if (noz.isDraftUnedited || isDefault) {
        return;
      }
      if (!nozzleReadings[draftDate]) {
        nozzleReadings[draftDate] = {};
      }
      nozzleReadings[draftDate][noz.id] = {
        open: parseFloat(noz.open) || DEFAULT_METER_READINGS[noz.id] || 0,
        close: parseFloat(noz.close) || DEFAULT_METER_READINGS[noz.id] || 0,
      };
    });
  }

  // Ensure current draft config is populated
  if (!dayConfigs[draftDate]) {
    dayConfigs[draftDate] = {
      date: draftDate,
      petrolRate: parseFloat(oldData.currentInputs?.petrolRate) || 220.30,
      dieselRate: parseFloat(oldData.currentInputs?.dieselRate) || 208.30,
      outPetrolLtr: parseFloat(oldData.currentInputs?.outPetrolLtr) || 0,
      outDieselLtr: parseFloat(oldData.currentInputs?.outDieselLtr) || 0,
    };
  }

  const actualStartDate = oldData.currentInputs?.actualStartDate || oldData.actualStartDate || null;
  const initialCash = oldData.currentInputs?.initialCash !== undefined ? parseFloat(oldData.currentInputs.initialCash) : (oldData.initialCash !== undefined ? parseFloat(oldData.initialCash) : null);
  const initialBank = oldData.currentInputs?.initialBank !== undefined ? parseFloat(oldData.currentInputs.initialBank) : (oldData.initialBank !== undefined ? parseFloat(oldData.initialBank) : null);
  const initialPetrol = oldData.currentInputs?.initialPetrol !== undefined ? parseFloat(oldData.currentInputs.initialPetrol) : (oldData.initialPetrol !== undefined ? parseFloat(oldData.initialPetrol) : null);
  let initialDiesel = oldData.currentInputs?.initialDiesel !== undefined ? parseFloat(oldData.currentInputs.initialDiesel) : (oldData.initialDiesel !== undefined ? parseFloat(oldData.initialDiesel) : null);
  if (initialDiesel === 37184) {
    initialDiesel = 25184;
  }
  const initialNocDebt = oldData.currentInputs?.initialNocDebt !== undefined ? parseFloat(oldData.currentInputs.initialNocDebt) : (oldData.initialNocDebt !== undefined ? parseFloat(oldData.initialNocDebt) : null);
  const initialNozzleMeters = oldData.currentInputs?.initialNozzleMeters || oldData.initialNozzleMeters || null;

  return {
    transactions,
    nozzleReadings,
    dayConfigs,
    lockedDates,
    debtors,
    expenseCategories,
    currentDate: draftDate,
    actualStartDate,
    initialCash,
    initialBank,
    initialPetrol,
    initialDiesel,
    initialNocDebt,
    initialNozzleMeters,
  };
}

export function migrateNewToOld(
  currentDate: string,
  transactions: Transaction[],
  nozzleReadings: { [date: string]: DayNozzleReadings },
  dayConfigs: { [date: string]: DayConfig },
  lockedDates: string[],
  debtors: string[],
  expenseCategories: string[],
  computations: { [date: string]: any },
  settings?: {
    actualStartDate?: string;
    initialCash?: number;
    initialBank?: number;
    initialPetrol?: number;
    initialDiesel?: number;
    initialNocDebt?: number;
    initialNozzleMeters?: { [id: string]: number };
  }
) {
  const currentComputation = computations[currentDate] || {};
  const activeReadings = nozzleReadings[currentDate] || {};
  const nozzlesCompat = Object.keys(DEFAULT_METER_READINGS).map(id => {
    const computedOpen = currentComputation?.nozzleOpenReadings?.[id] ?? DEFAULT_METER_READINGS[id];
    const computedClose = currentComputation?.nozzleCloseReadings?.[id] ?? DEFAULT_METER_READINGS[id];
    return {
      id,
      open: activeReadings[id]?.open ?? computedOpen,
      close: activeReadings[id]?.close ?? computedClose,
      isDraftUnedited: activeReadings[id] === undefined,
    };
  });

  const creditSales = transactions.filter(t => t.type === 'credit_sale').map(t => ({
    date: t.date,
    debtor: t.name,
    amount: t.amount,
    lastEdited: t.timestamp || t.lastEdited,
  }));

  const collections = transactions.filter(t => t.type === 'collection').map(t => ({
    date: t.date,
    debtor: t.name,
    amount: t.amount,
    lastEdited: t.timestamp || t.lastEdited,
  }));

  const expensesList = transactions.filter(t => t.type === 'expense').map(t => ({
    date: t.date,
    category: t.name,
    amount: t.amount,
    lastEdited: t.timestamp || t.lastEdited,
  }));

  const purchases = transactions.filter(t => t.type === 'purchase').map(t => ({
    date: t.date,
    petrolLitres: t.petrolLitres || 0,
    dieselLitres: t.dieselLitres || 0,
    amount: t.amount,
  }));

  const nocPayments = transactions.filter(t => t.type === 'payment').map(t => ({
    date: t.date,
    amount: t.amount,
    desc: t.name,
  }));

  const deposits = transactions.filter(t => t.type === 'deposit' && t.date === currentDate).map(t => ({
    desc: t.name,
    amount: t.amount,
    lastEdited: t.timestamp || t.lastEdited,
  }));

  const withdrawals = transactions.filter(t => t.type === 'withdrawal' && t.date === currentDate).map(t => ({
    desc: t.name,
    amount: t.amount,
    lastEdited: t.timestamp || t.lastEdited,
  }));

  const bankCharges = transactions.filter(t => t.type === 'charge' && t.date === currentDate).map(t => ({
    desc: t.name,
    amount: t.amount,
    lastEdited: t.timestamp || t.lastEdited,
  }));

  const postedDays = lockedDates.map(date => {
    const comp = computations[date] || {};
    const dayRead = nozzleReadings[date] || {};
    const dayNozzles = Object.keys(DEFAULT_METER_READINGS).map(id => {
      const computedOpen = comp?.nozzleOpenReadings?.[id] ?? DEFAULT_METER_READINGS[id];
      const computedClose = comp?.nozzleCloseReadings?.[id] ?? DEFAULT_METER_READINGS[id];
      return {
        id,
        open: dayRead[id]?.open ?? computedOpen,
        close: dayRead[id]?.close ?? computedClose,
        isDraftUnedited: dayRead[id] === undefined,
      };
    });

    return {
      date,
      openingCash: comp.openingCash || 0,
      openingBank: comp.openingBank || 0,
      closingCash: comp.closingCash || 0,
      closingBank: comp.closingBank || 0,
      petrolRate: dayConfigs[date]?.petrolRate ?? 220.30,
      dieselRate: dayConfigs[date]?.dieselRate ?? 208.30,
      outPetrolLtr: dayConfigs[date]?.outPetrolLtr ?? 0,
      outDieselLtr: dayConfigs[date]?.outDieselLtr ?? 0,
      nozzles: dayNozzles,
      deposits: transactions.filter(t => t.type === 'deposit' && t.date === date).map(t => ({ desc: t.name, amount: t.amount })),
      withdrawals: transactions.filter(t => t.type === 'withdrawal' && t.date === date).map(t => ({ desc: t.name, amount: t.amount })),
      charges: transactions.filter(t => t.type === 'charge' && t.date === date).map(t => ({ desc: t.name, amount: t.amount })),
      purchases: transactions.filter(t => t.type === 'purchase' && t.date === date).map(t => ({ date, petrolLitres: t.petrolLitres || 0, dieselLitres: t.dieselLitres || 0, amount: t.amount })),
      nocPayments: transactions.filter(t => t.type === 'payment' && t.date === date).map(t => ({ date, amount: t.amount, desc: t.name })),
    };
  });

  const activeConf = dayConfigs[currentDate] || { petrolRate: 220.3, dieselRate: 208.3, outPetrolLtr: 0, outDieselLtr: 0 };

  return {
    debtors,
    expenseCategories,
    creditSales,
    collections,
    expensesList,
    deposits,
    withdrawals,
    bankCharges,
    postedDays,
    lockedDates,
    purchases,
    nocPayments,
    nozzles: nozzlesCompat,
    currentInputs: {
      openingCash: currentComputation.openingCash || 0,
      openingBank: currentComputation.openingBank || 0,
      petrolRate: activeConf.petrolRate,
      dieselRate: activeConf.dieselRate,
      outPetrolLtr: activeConf.outPetrolLtr,
      outDieselLtr: activeConf.outDieselLtr,
      currentDate,
      actualStartDate: settings?.actualStartDate,
      initialCash: settings?.initialCash,
      initialBank: settings?.initialBank,
      initialPetrol: settings?.initialPetrol,
      initialDiesel: settings?.initialDiesel,
      initialNocDebt: settings?.initialNocDebt,
      initialNozzleMeters: settings?.initialNozzleMeters,
    },
    dayConfigs,
    _lastSyncFrom: 'React_Phatkeshwari_Ledger_3_0',
    _updatedAt: new Date().toISOString(),
  };
}
