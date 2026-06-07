import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { 
  Fuel, 
  Coins, 
  Landmark, 
  Calendar, 
  ArrowLeft, 
  ArrowRight, 
  Lock, 
  Unlock, 
  Database, 
  RefreshCw, 
  Plus, 
  Trash2, 
  Search, 
  Printer, 
  CheckCircle, 
  AlertTriangle, 
  BookOpen, 
  Download, 
  Upload, 
  X, 
  FileText, 
  Layers,
  ChevronDown,
  Calculator,
  Flame,
  UserCheck,
  Pencil
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

import { Transaction, DayNozzleReadings, DayConfig, DayComputation } from './types';
import { DEFAULT_DEBTORS, DEFAULT_EXPENSE_CATEGORIES } from './constants';
import { 
  calculateAllDays, 
  getDatesRange, 
  parseDate,
  SEED_DATE, 
  DEFAULT_METER_READINGS, 
  NOZZLES_CONFIG,
  SEED_CASH,
  SEED_BANK,
  SEED_PETROL,
  SEED_DIESEL,
  SEED_NOC_DEBT
} from './utils/ledgerEngine';
import Autocomplete from './components/Autocomplete';
import { AISmartAuditor } from './components/AISmartAuditor';
import { supabase } from './supabaseClient';
import { migrateOldToNew, migrateNewToOld } from './utils/supabaseSync';

export default function App() {
  // -----------------------------------------
  // CORE STATES (Loaded from Local Storage)
  // -----------------------------------------
  const [currentDate, setCurrentDate] = useState<string>(() => {
    const saved = localStorage.getItem('phatkeshwari_current_date');
    if (saved) return saved;
    return SEED_DATE;
  });

  const [transactions, setTransactions] = useState<Transaction[]>(() => {
    const saved = localStorage.getItem('phatkeshwari_transactions');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error(e);
      }
    }
    return [];
  });

  const [nozzleReadings, setNozzleReadings] = useState<{ [date: string]: DayNozzleReadings }>(() => {
    const saved = localStorage.getItem('phatkeshwari_nozzle_readings');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error(e);
      }
    }
    return {};
  });

  const [dayConfigs, setDayConfigs] = useState<{ [date: string]: DayConfig }>(() => {
    const saved = localStorage.getItem('phatkeshwari_day_configs');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error(e);
      }
    }
    return {};
  });

  const [lockedDates, setLockedDates] = useState<string[]>(() => {
    const saved = localStorage.getItem('phatkeshwari_locked_dates');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error(e);
      }
    }
    return [];
  });

  const [actualStartDate, setActualStartDate] = useState<string>(() => {
    return localStorage.getItem('phatkeshwari_actual_start_date') || SEED_DATE;
  });

  const [initialCash, setInitialCash] = useState<number>(() => {
    const saved = localStorage.getItem('phatkeshwari_initial_cash');
    return saved !== null ? parseFloat(saved) : SEED_CASH;
  });

  const [initialBank, setInitialBank] = useState<number>(() => {
    const saved = localStorage.getItem('phatkeshwari_initial_bank');
    return saved !== null ? parseFloat(saved) : SEED_BANK;
  });

  const [initialPetrol, setInitialPetrol] = useState<number>(() => {
    const saved = localStorage.getItem('phatkeshwari_initial_petrol');
    return saved !== null ? parseFloat(saved) : SEED_PETROL;
  });

  const [initialDiesel, setInitialDiesel] = useState<number>(() => {
    const saved = localStorage.getItem('phatkeshwari_initial_diesel');
    if (saved !== null) {
      const val = parseFloat(saved);
      return val === 37184 ? SEED_DIESEL : val;
    }
    return SEED_DIESEL;
  });

  const [initialNocDebt, setInitialNocDebt] = useState<number>(() => {
    const saved = localStorage.getItem('phatkeshwari_initial_noc_debt');
    return saved !== null ? parseFloat(saved) : SEED_NOC_DEBT;
  });

  const [initialNozzleMeters, setInitialNozzleMeters] = useState<{ [id: string]: number }>(() => {
    const saved = localStorage.getItem('phatkeshwari_initial_nozzle_meters');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {}
    }
    return { ...DEFAULT_METER_READINGS };
  });

  const [debtors, setDebtors] = useState<string[]>(() => {
    const saved = localStorage.getItem('phatkeshwari_debtors_list');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return Array.from(new Set(parsed.map(d => d.trim()))).filter(Boolean);
        }
      } catch (e) {}
    }
    return Array.from(new Set(DEFAULT_DEBTORS.map(d => d.trim()))).filter(Boolean);
  });

  const [expenseCategories, setExpenseCategories] = useState<string[]>(() => {
    const saved = localStorage.getItem('phatkeshwari_expense_categories_list');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return Array.from(new Set(parsed.map(c => c.trim()))).filter(Boolean);
        }
      } catch (e) {}
    }
    return Array.from(new Set(DEFAULT_EXPENSE_CATEGORIES.map(c => c.trim()))).filter(Boolean);
  });

  // UI view tabs
  const [activeTab, setActiveTab ] = useState<'ledger' | 'stock' | 'reporting'>('ledger');
  const [activeSubTab, setActiveSubTab] = useState<'standard' | 'ai'>('standard');
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState<boolean>(() => {
    return localStorage.getItem('phatkeshwari_admin_logged_in') === 'true';
  });
  const [adminUsernameInput, setAdminUsernameInput] = useState('');
  const [adminPasswordInput, setAdminPasswordInput] = useState('');
  const [adminLoginError, setAdminLoginError] = useState('');
  const [ledgerSearchQuery, setLedgerSearchQuery] = useState<string>('');

  // Starting Settings & Opening Balances Temp Editor States
  const [isLaunchSettingsExpanded, setIsLaunchSettingsExpanded] = useState(false);
  const [tempLaunchDate, setTempLaunchDate] = useState(actualStartDate);
  const [tempInitCash, setTempInitCash] = useState(initialCash);
  const [tempInitBank, setTempInitBank] = useState(initialBank);
  const [tempInitPetrol, setTempInitPetrol] = useState(initialPetrol);
  const [tempInitDiesel, setTempInitDiesel] = useState(initialDiesel);
  const [tempInitNocDebt, setTempInitNocDebt] = useState(initialNocDebt);
  const [tempInitNozzleMeters, setTempInitNozzleMeters] = useState({ ...initialNozzleMeters });

  useEffect(() => {
    setTempLaunchDate(actualStartDate);
    setTempInitCash(initialCash);
    setTempInitBank(initialBank);
    setTempInitPetrol(initialPetrol);
    setTempInitDiesel(initialDiesel);
    setTempInitNocDebt(initialNocDebt);
    setTempInitNozzleMeters({ ...initialNozzleMeters });
  }, [actualStartDate, initialCash, initialBank, initialPetrol, initialDiesel, initialNocDebt, initialNozzleMeters]);
  
  // Undo/Redo historical states
  const [history, setHistory] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);

  // Local inputs in Daily Ledger fields
  const [creditName, setCreditName] = useState('');
  const [creditAmount, setCreditAmount] = useState('');
  const [creditDiesel, setCreditDiesel] = useState('');
  const [creditPetrol, setCreditPetrol] = useState('');
  const [collectName, setCollectName] = useState('');
  const [collectAmount, setCollectAmount] = useState('');
  const [expenseName, setExpenseName] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');

  // Local inputs for Bank Area
  const [bankDepDesc, setBankDepDesc] = useState('');
  const [bankDepAmt, setBankDepAmt] = useState('');
  const [bankWitDesc, setBankWitDesc] = useState('');
  const [bankWitAmt, setBankWitAmt] = useState('');
  const [bankChgDesc, setBankChgDesc] = useState('');
  const [bankChgAmt, setBankChgAmt] = useState('');

  // Local inputs in Stock & Purchases panel
  const [purchPetrol, setPurchPetrol] = useState('');
  const [purchDiesel, setPurchDiesel] = useState('');
  const [purchPetrolCost, setPurchPetrolCost] = useState('');
  const [purchDieselCost, setPurchDieselCost] = useState('');
  const [nocPayAmount, setNocPayAmount] = useState('');

  const purchAmount = String((parseFloat(purchPetrolCost) || 0) + (parseFloat(purchDieselCost) || 0));

  const isNocPaymentTransaction = (t: Transaction) => {
    return t.type === 'payment' || (
      t.type === 'withdrawal' &&
      t.name.toLowerCase().includes('noc') &&
      !t.name.toLowerCase().includes('cheque/draft issued to noc')
    );
  };

  // Stock Dates range
  const [stockStartDate, setStockStartDate] = useState(actualStartDate);
  const [stockEndDate, setStockEndDate] = useState(currentDate);

  // Day Book Range Output modal
  const [showDayBookModal, setShowDayBookModal] = useState(false);
  const [dayBookStart, setDayBookStart] = useState(actualStartDate);
  const [dayBookEnd, setDayBookEnd] = useState(currentDate);

  // Directory Management States
  const [showDirectoryModal, setShowDirectoryModal] = useState(false);
  const [directoryTab, setDirectoryTab] = useState<'debtors' | 'expenses'>('debtors');
  const [directorySearch, setDirectorySearch] = useState('');

  // Opening Balance Entry States for Ledgers
  const [openingBalanceDebtor, setOpeningBalanceDebtor] = useState('');
  const [openingBalanceDate, setOpeningBalanceDate] = useState('');
  const [openingBalanceAmount, setOpeningBalanceAmount] = useState('');

  // Ledger date range filters
  const [ledgerStartDate, setLedgerStartDate] = useState('');
  const [ledgerEndDate, setLedgerEndDate] = useState('');

  // Transaction Editing State
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [editName, setEditName] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editPetrol, setEditPetrol] = useState('');
  const [editPetrolCost, setEditPetrolCost] = useState('');
  const [editDiesel, setEditDiesel] = useState('');
  const [editDieselCost, setEditDieselCost] = useState('');

  // Synchronize Edit fields when target transaction loads
  useEffect(() => {
    if (editingTransaction) {
      setEditName(editingTransaction.name);
      setEditAmount(editingTransaction.amount.toString());
      if (editingTransaction.type === 'purchase' || editingTransaction.type === 'credit_sale') {
        setEditPetrol(editingTransaction.petrolLitres?.toString() || '');
        setEditDiesel(editingTransaction.dieselLitres?.toString() || '');
        
        if (editingTransaction.type === 'purchase') {
          const petrolCostMatch = editingTransaction.name.match(/Petrol \(Rs ([0-9,.]+)\)/);
          const dieselCostMatch = editingTransaction.name.match(/Diesel \(Rs ([0-9,.]+)\)/);
          const pCost = petrolCostMatch ? parseFloat(petrolCostMatch[1].replace(/,/g, '')) : 0;
          const dCost = dieselCostMatch ? parseFloat(dieselCostMatch[1].replace(/,/g, '')) : 0;
          
          setEditPetrolCost(pCost ? pCost.toString() : '');
          setEditDieselCost(dCost ? dCost.toString() : '');
        } else {
          setEditPetrolCost('');
          setEditDieselCost('');
        }
      } else {
        setEditPetrol('');
        setEditPetrolCost('');
        setEditDiesel('');
        setEditDieselCost('');
      }
    }
  }, [editingTransaction]);

  // Toast message
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'warn' | 'info' } | null>(null);
  
  // Cloud Sync state
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'synced' | 'syncing' | 'error' | 'loading'>('loading');

  const showToast = (message: string, type: 'success' | 'warn' | 'info' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 3000);
  };

  // Keyboard navigation shortcuts
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (
        target?.tagName === 'INPUT' || 
        target?.tagName === 'TEXTAREA' || 
        target?.isContentEditable
      ) {
        return;
      }

      if (e.ctrlKey || e.metaKey) {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          navigateDay('prev');
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          navigateDay('next');
        }
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [currentDate, transactions, nozzleReadings, dayConfigs, lockedDates, debtors, expenseCategories]);

  // -----------------------------------------
  // CLOUD SYNC & LOCAL PERSISTENCE
  // -----------------------------------------
  const saveStateToLocalStorage = useCallback((
    curTransactions: Transaction[],
    curReadings: { [date: string]: DayNozzleReadings },
    curConfigs: { [date: string]: DayConfig },
    curLocked: string[],
    curDebtors: string[],
    curCategories: string[]
  ) => {
    localStorage.setItem('phatkeshwari_transactions', JSON.stringify(curTransactions));
    localStorage.setItem('phatkeshwari_nozzle_readings', JSON.stringify(curReadings));
    localStorage.setItem('phatkeshwari_day_configs', JSON.stringify(curConfigs));
    localStorage.setItem('phatkeshwari_locked_dates', JSON.stringify(curLocked));
    localStorage.setItem('phatkeshwari_debtors_list', JSON.stringify(curDebtors));
    localStorage.setItem('phatkeshwari_expense_categories_list', JSON.stringify(curCategories));
  }, []);

  const saveHistoryState = useCallback((
    tx: Transaction[],
    readings: { [date: string]: DayNozzleReadings },
    configs: { [date: string]: DayConfig },
    locked: string[]
  ) => {
    const snapshot = JSON.stringify({ tx, readings, configs, locked });
    setHistory(prev => [...prev.slice(-30), snapshot]); // cap history at 30 entries
    setRedoStack([]);
  }, []);

  // Async function to push state transitions to Supabase database
  const saveToCloud = useCallback(async (
    txs: Transaction[],
    readings: { [date: string]: DayNozzleReadings },
    configs: { [date: string]: DayConfig },
    locked: string[],
    debts: string[],
    cats: string[],
    curDate: string,
    settingsOverride?: {
      actualStartDate?: string;
      initialCash?: number;
      initialBank?: number;
      initialPetrol?: number;
      initialDiesel?: number;
      initialNocDebt?: number;
      initialNozzleMeters?: { [id: string]: number };
    }
  ) => {
    setCloudSyncStatus('syncing');
    try {
      const targetStartDate = settingsOverride?.actualStartDate || actualStartDate;
      const targetCash = settingsOverride?.initialCash !== undefined ? settingsOverride.initialCash : initialCash;
      const targetBank = settingsOverride?.initialBank !== undefined ? settingsOverride.initialBank : initialBank;
      const targetPetrol = settingsOverride?.initialPetrol !== undefined ? settingsOverride.initialPetrol : initialPetrol;
      const targetDiesel = settingsOverride?.initialDiesel !== undefined ? settingsOverride.initialDiesel : initialDiesel;
      const targetNocDebt = settingsOverride?.initialNocDebt !== undefined ? settingsOverride.initialNocDebt : initialNocDebt;
      const targetNozzleMeters = settingsOverride?.initialNozzleMeters || initialNozzleMeters;

      // Calculate active day computations for the payload's backward compatibility
      const computedAllDays = calculateAllDays({
        transactions: txs,
        nozzleReadings: readings,
        dayConfigs: configs,
        maxDate: curDate,
        startDate: targetStartDate,
        initialBalances: {
          cash: targetCash,
          bank: targetBank,
          petrol: targetPetrol,
          diesel: targetDiesel,
          nocDebt: targetNocDebt,
          nozzleMeters: targetNozzleMeters
        }
      });

      const oldPayload = migrateNewToOld(
        curDate,
        txs,
        readings,
        configs,
        locked,
        debts,
        cats,
        computedAllDays,
        {
          actualStartDate: targetStartDate,
          initialCash: targetCash,
          initialBank: targetBank,
          initialPetrol: targetPetrol,
          initialDiesel: targetDiesel,
          initialNocDebt: targetNocDebt,
          initialNozzleMeters: targetNozzleMeters
        }
      );

      const { error } = await supabase
        .from('ledger_data')
        .upsert({ id: 1, data: oldPayload });

      if (error) throw error;
      setCloudSyncStatus('synced');
    } catch (err) {
      console.error('Failed to save to Supabase cloud', err);
      setCloudSyncStatus('error');
    }
  }, [actualStartDate, initialCash, initialBank, initialPetrol, initialDiesel, initialNocDebt, initialNozzleMeters]);

  // Initialize Supabase download effect on app boot
  useEffect(() => {
    async function initCloudSync() {
      setCloudSyncStatus('loading');
      try {
        const { data, error } = await supabase
          .from('ledger_data')
          .select('data')
          .eq('id', 1)
          .single();

        if (error) {
          if (error.code === 'PGRST116') {
            console.info('No row with id=1 in ledger_data. Creating initial seed record.');
            await saveToCloud(transactions, nozzleReadings, dayConfigs, lockedDates, debtors, expenseCategories, currentDate);
            setCloudSyncStatus('synced');
            return;
          }
          throw error;
        }

        if (data && data.data && Object.keys(data.data).length > 0) {
          const migrated = migrateOldToNew(data.data);
          if (migrated) {
            const uniqueDebtorsList = Array.from(new Set(migrated.debtors.map((d: string) => d.trim()))).filter(Boolean);
            const uniqueCategoriesList = Array.from(new Set(migrated.expenseCategories.map((c: string) => c.trim()))).filter(Boolean);

            setTransactions(migrated.transactions);
            setNozzleReadings(migrated.nozzleReadings);
            setDayConfigs(migrated.dayConfigs);
            setLockedDates(migrated.lockedDates);
            setDebtors(uniqueDebtorsList);
            setExpenseCategories(uniqueCategoriesList);
            setCurrentDate(migrated.currentDate);

            // Restore general launching settings if loaded from cloud payload
            if (migrated.actualStartDate) {
              setActualStartDate(migrated.actualStartDate);
              localStorage.setItem('phatkeshwari_actual_start_date', migrated.actualStartDate);
            }
            if (migrated.initialCash !== null) {
              setInitialCash(migrated.initialCash);
              localStorage.setItem('phatkeshwari_initial_cash', String(migrated.initialCash));
            }
            if (migrated.initialBank !== null) {
              setInitialBank(migrated.initialBank);
              localStorage.setItem('phatkeshwari_initial_bank', String(migrated.initialBank));
            }
            if (migrated.initialPetrol !== null) {
              setInitialPetrol(migrated.initialPetrol);
              localStorage.setItem('phatkeshwari_initial_petrol', String(migrated.initialPetrol));
            }
            if (migrated.initialDiesel !== null) {
              const val = migrated.initialDiesel === 37184 ? 25184 : migrated.initialDiesel;
              setInitialDiesel(val);
              localStorage.setItem('phatkeshwari_initial_diesel', String(val));
            }
            if (migrated.initialNocDebt !== null) {
              setInitialNocDebt(migrated.initialNocDebt);
              localStorage.setItem('phatkeshwari_initial_noc_debt', String(migrated.initialNocDebt));
            }
            if (migrated.initialNozzleMeters) {
              setInitialNozzleMeters(migrated.initialNozzleMeters);
              localStorage.setItem('phatkeshwari_initial_nozzle_meters', JSON.stringify(migrated.initialNozzleMeters));
            }

            // Sync down into localStorage
            saveStateToLocalStorage(
              migrated.transactions,
              migrated.nozzleReadings,
              migrated.dayConfigs,
              migrated.lockedDates,
              uniqueDebtorsList,
              uniqueCategoriesList
            );
            localStorage.setItem('phatkeshwari_current_date', migrated.currentDate);

            setCloudSyncStatus('synced');
            showToast('🟢 Successfully loaded previous data from Supabase!', 'success');
          }
        } else {
          // Empty remote data, push current local state to cloud as seed
          await saveToCloud(transactions, nozzleReadings, dayConfigs, lockedDates, debtors, expenseCategories, currentDate);
          setCloudSyncStatus('synced');
        }
      } catch (err: any) {
        console.warn('Cloud pull failed. Running in cached offline storage mode.', err);
        setCloudSyncStatus('error');
        showToast('⚠️ Supabase connection offline. Operating on local cache.', 'warn');
      }
    }
    initCloudSync();
  }, []);

  const triggerStateUpdate = (
    nextTx: Transaction[],
    nextReadings: { [date: string]: DayNozzleReadings },
    nextConfigs: { [date: string]: DayConfig },
    nextLocked: string[] = lockedDates,
    nextDebtors: string[] = debtors,
    nextCategories: string[] = expenseCategories
  ) => {
    // Deduplicate to prevent duplicate key rendering issues
    const uniqueDebtors = Array.from(new Set(nextDebtors.map(d => d.trim()))).filter(Boolean);
    const uniqueCategories = Array.from(new Set(nextCategories.map(c => c.trim()))).filter(Boolean);

    // Save history prior to change
    saveHistoryState(transactions, nozzleReadings, dayConfigs, lockedDates);

    setTransactions(nextTx);
    setNozzleReadings(nextReadings);
    setDayConfigs(nextConfigs);
    setLockedDates(nextLocked);
    setDebtors(uniqueDebtors);
    setExpenseCategories(uniqueCategories);

    saveStateToLocalStorage(nextTx, nextReadings, nextConfigs, nextLocked, uniqueDebtors, uniqueCategories);
    
    // Asynchronously push to Supabase table
    saveToCloud(nextTx, nextReadings, nextConfigs, nextLocked, uniqueDebtors, uniqueCategories, currentDate);
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const previous = history[history.length - 1];
    const currentSnapshot = JSON.stringify({ tx: transactions, readings: nozzleReadings, configs: dayConfigs, locked: lockedDates });

    setRedoStack(prev => [...prev, currentSnapshot]);
    setHistory(prev => prev.slice(0, prev.length - 1));

    const parsed = JSON.parse(previous);
    setTransactions(parsed.tx);
    setNozzleReadings(parsed.readings);
    setDayConfigs(parsed.configs);
    setLockedDates(parsed.locked);

    saveStateToLocalStorage(parsed.tx, parsed.readings, parsed.configs, parsed.locked, debtors, expenseCategories);
    saveToCloud(parsed.tx, parsed.readings, parsed.configs, parsed.locked, debtors, expenseCategories, currentDate);
    showToast('Undo performed successfully', 'info');
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    const currentSnapshot = JSON.stringify({ tx: transactions, readings: nozzleReadings, configs: dayConfigs, locked: lockedDates });

    setHistory(prev => [...prev, currentSnapshot]);
    setRedoStack(prev => prev.slice(0, prev.length - 1));

    const parsed = JSON.parse(next);
    setTransactions(parsed.tx);
    setNozzleReadings(parsed.readings);
    setDayConfigs(parsed.configs);
    setLockedDates(parsed.locked);

    saveStateToLocalStorage(parsed.tx, parsed.readings, parsed.configs, parsed.locked, debtors, expenseCategories);
    saveToCloud(parsed.tx, parsed.readings, parsed.configs, parsed.locked, debtors, expenseCategories, currentDate);
    showToast('Redo performed successfully', 'info');
  };

  // -----------------------------------------
  // CORE DYNAMIC LEDGER COMPUTATION
  // -----------------------------------------
  // Determine the max calculated date bound so calculations cover everything up to the furthest point
  const maxCalculatedDate = useMemo(() => {
    const dates = [currentDate, actualStartDate];
    transactions.forEach(t => {
      if (t.date > currentDate) dates.push(t.date);
    });
    return dates.reduce((a, b) => (a > b ? a : b), actualStartDate);
  }, [currentDate, transactions, actualStartDate]);

  const computations = useMemo(() => {
    const calcStartDate = actualStartDate < currentDate ? actualStartDate : currentDate;
    const calcMaxDate = maxCalculatedDate > currentDate ? maxCalculatedDate : currentDate;

    return calculateAllDays({
      transactions,
      nozzleReadings,
      dayConfigs,
      maxDate: calcMaxDate,
      startDate: calcStartDate,
      initialBalances: {
        cash: initialCash,
        bank: initialBank,
        petrol: initialPetrol,
        diesel: initialDiesel,
        nocDebt: initialNocDebt,
        nozzleMeters: initialNozzleMeters
      }
    });
  }, [transactions, nozzleReadings, dayConfigs, maxCalculatedDate, actualStartDate, currentDate, initialCash, initialBank, initialPetrol, initialDiesel, initialNocDebt, initialNozzleMeters]);

  // Find the latest date with any transaction, locked record, or populated meter reading
  const lastActiveDateWithData = useMemo(() => {
    let latest = actualStartDate;
    transactions.forEach(t => {
      if (t.date > latest) latest = t.date;
    });
    Object.keys(nozzleReadings).forEach(d => {
      const reads = nozzleReadings[d] || {};
      const hasRead = Object.values(reads).some(r => r && r.close > r.open);
      if (hasRead && d > latest) latest = d;
    });
    lockedDates.forEach(d => {
      if (d > latest) latest = d;
    });
    return latest;
  }, [transactions, nozzleReadings, lockedDates, actualStartDate]);

  // Active Day's computed results
  const currentComputation = useMemo<DayComputation>(() => {
    return computations[currentDate] || {
      date: currentDate,
      openingCash: initialCash,
      closingCash: initialCash,
      openingBank: initialBank,
      closingBank: initialBank,
      openingPetrol: initialPetrol,
      closingPetrol: initialPetrol,
      openingDiesel: initialDiesel,
      closingDiesel: initialDiesel,
      openingNocDebt: initialNocDebt,
      closingNocDebt: initialNocDebt,
      nozzleLitres: {},
      nozzleAmounts: {},
      petrolSalesLtr: 0,
      dieselSalesLtr: 0,
      petrolSalesAmt: 0,
      dieselSalesAmt: 0,
      totalSalesAmt: 0,
      totalCredits: 0,
      totalCollections: 0,
      income2246: 0,
      totalExpenses: 0,
      totalDeposits: 0,
      totalWithdrawals: 0,
      cashWithdrawals: 0,
      totalCharges: 0,
      purchPetrol: 0,
      purchDiesel: 0,
      purchAmt: 0,
      paymentAmt: 0,
      warnings: [],
    };
  }, [computations, currentDate]);

  const yesterdayComputation = useMemo<DayComputation | null>(() => {
    const dates = getDatesRange(actualStartDate, currentDate);
    if (dates.length > 1) {
      const yesterdayDate = dates[dates.length - 2];
      return computations[yesterdayDate] || null;
    }
    return null;
  }, [computations, currentDate, actualStartDate]);

  const isCurrentLocked = useMemo(() => {
    return lockedDates.includes(currentDate);
  }, [lockedDates, currentDate]);

  const getTransactionStyles = (t: Transaction) => {
    const isOriginal = t.type === 'expense' 
      ? DEFAULT_EXPENSE_CATEGORIES.includes(t.name) 
      : (t.type === 'credit_sale' || t.type === 'collection') 
        ? DEFAULT_DEBTORS.includes(t.name) 
        : true;

    const isEdited = !!t.isEdited;

    let rowClass = 'border-b border-slate-100 hover:bg-slate-100/50 transition-colors ';
    let nameClass = 'font-semibold ';
    let amountClass = 'font-mono text-right font-bold ';

    if (!isOriginal) {
      rowClass += 'bg-red-50 text-red-950 hover:bg-red-100/50 ';
      nameClass += 'text-red-900 ';
    } else {
      nameClass += 'text-slate-800 ';
    }

    if (isEdited) {
      nameClass += 'text-amber-800 font-extrabold ';
      amountClass += 'text-amber-800 font-extrabold ';
    } else {
      if (t.type === 'credit_sale') amountClass += 'text-amber-700 ';
      else if (t.type === 'collection') amountClass += 'text-emerald-700 ';
      else if (t.type === 'expense') amountClass += 'text-rose-700 ';
      else if (t.type === 'deposit') amountClass += 'text-emerald-700 ';
      else if (t.type === 'withdrawal') amountClass += 'text-amber-700 ';
      else if (t.type === 'charge') amountClass += 'text-rose-750 ';
      else if (t.type === 'purchase') amountClass += 'text-emerald-700 ';
      else if (t.type === 'payment') amountClass += 'text-sky-700 ';
    }

    return { isOriginal, isEdited, rowClass, nameClass, amountClass };
  };

  // -----------------------------------------
  // DATE NAVIGATION HANDLERS
  // -----------------------------------------
  const navigateDay = (direction: 'next' | 'prev') => {
    const dateObj = parseDate(currentDate);
    if (direction === 'next') {
      dateObj.setDate(dateObj.getDate() + 1);
    } else {
      dateObj.setDate(dateObj.getDate() - 1);
    }
    const yyyy = dateObj.getFullYear();
    const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
    const dd = String(dateObj.getDate()).padStart(2, '0');
    const newDateStr = `${yyyy}-${mm}-${dd}`;
    if (newDateStr < actualStartDate) {
      showToast('Date cannot be set prior to start date ' + actualStartDate, 'warn');
      return;
    }
    setCurrentDate(newDateStr);
    localStorage.setItem('phatkeshwari_current_date', newDateStr);
    saveToCloud(transactions, nozzleReadings, dayConfigs, lockedDates, debtors, expenseCategories, newDateStr);
  };

  const handleDateInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.value;
    if (selected < actualStartDate) {
      showToast('Date cannot be set prior to start date ' + actualStartDate, 'warn');
      return;
    }
    setCurrentDate(selected);
    localStorage.setItem('phatkeshwari_current_date', selected);
    saveToCloud(transactions, nozzleReadings, dayConfigs, lockedDates, debtors, expenseCategories, selected);
  };

  // Sync date configs on date change
  const currentDayConfig = useMemo<DayConfig>(() => {
    return dayConfigs[currentDate] || {
      date: currentDate,
      petrolRate: 220.30,
      dieselRate: 208.30,
      outPetrolLtr: 0,
      outDieselLtr: 0,
    };
  }, [dayConfigs, currentDate]);

  // Auto-calculate credit_sale amount when input litres or rates change
  useEffect(() => {
    const dLitres = parseFloat(creditDiesel) || 0;
    const pLitres = parseFloat(creditPetrol) || 0;
    if (dLitres > 0 || pLitres > 0) {
      const dRate = currentDayConfig?.dieselRate || 0;
      const pRate = currentDayConfig?.petrolRate || 0;
      const calc = (dLitres * dRate) + (pLitres * pRate);
      if (calc > 0) {
        setCreditAmount(calc.toFixed(2));
      }
    }
  }, [creditDiesel, creditPetrol, currentDayConfig]);

  const updateDayConfig = (key: keyof DayConfig, val: number) => {
    if (isCurrentLocked) return;
    const nextConfigs = {
      ...dayConfigs,
      [currentDate]: {
        ...currentDayConfig,
        [key]: val,
      },
    };
    triggerStateUpdate(transactions, nozzleReadings, nextConfigs);
  };

  // -----------------------------------------
  // HANDLERS FOR TRANSACTION WRITING
  // -----------------------------------------
  const registerTransaction = (payload: Omit<Transaction, 'id' | 'date'>) => {
    if (isCurrentLocked) {
      showToast('This date is locked. Cannot write transactions.', 'warn');
      return;
    }
    const newTx: Transaction = {
      ...payload,
      id: crypto.randomUUID(),
      date: currentDate,
      timestamp: new Date().toISOString(),
    };
    const nextTx = [...transactions, newTx];
    triggerStateUpdate(nextTx, nozzleReadings, dayConfigs);
    showToast(`${payload.type.toUpperCase().replace('_', ' ')} recorded successfully!`);
  };

  const removeTransaction = (id: string, label: string) => {
    if (isCurrentLocked) {
      showToast('This date is locked. Cannot delete transactions.', 'warn');
      return;
    }
    if (!window.confirm(`Are you sure you want to delete this "${label}" entry?`)) return;
    const nextTx = transactions.filter(t => t.id !== id);
    triggerStateUpdate(nextTx, nozzleReadings, dayConfigs);
    showToast('Entry removed.');
  };

  const handleSaveEdit = () => {
    if (!editingTransaction) return;

    // Reject editing on historical locked sheet dates
    if (lockedDates.includes(editingTransaction.date)) {
      showToast('This transaction is on a locked date. Cannot write edits.', 'warn');
      return;
    }

    // Validation for expense categories and debtors
    if (editingTransaction.type === 'expense' && !expenseCategories.includes(editName)) {
      showToast('Please select a valid expense category from the provided list.', 'warn');
      return;
    }
    if ((editingTransaction.type === 'credit_sale' || editingTransaction.type === 'collection') && !debtors.includes(editName)) {
      showToast('Please select a valid debtor background account from the list.', 'warn');
      return;
    }

    const nextTx = transactions.map(t => {
      if (t.id === editingTransaction.id) {
        const numAmt = parseFloat(editAmount) || 0;
        const updated: Transaction = {
          ...t,
          name: editName,
          amount: numAmt,
          isEdited: true,
          lastEdited: new Date().toISOString(),
        };

        if (t.type === 'purchase' || t.type === 'credit_sale') {
          updated.petrolLitres = parseFloat(editPetrol) || undefined;
          updated.dieselLitres = parseFloat(editDiesel) || undefined;
        }

        return updated;
      }
      return t;
    });

    triggerStateUpdate(nextTx, nozzleReadings, dayConfigs);
    setEditingTransaction(null);
    showToast('Entry edited successfully.');
  };

  // Autocomplete Custom creation triggers
  const handleCreateDebtor = (name: string) => {
    if (!debtors.includes(name)) {
      const updated = [...debtors, name].sort();
      triggerStateUpdate(transactions, nozzleReadings, dayConfigs, lockedDates, updated);
      showToast(`Added custom debtor "${name}" to directory.`);
    }
  };

  const handleCreateExpenseCat = (name: string) => {
    if (!expenseCategories.includes(name)) {
      const updated = [...expenseCategories, name].sort();
      triggerStateUpdate(transactions, nozzleReadings, dayConfigs, lockedDates, debtors, updated);
      showToast(`Added custom category "${name}" to directory.`);
    }
  };

  const handleRemoveDebtor = (name: string) => {
    const isUsed = transactions.some(t => t.name === name);
    if (isUsed) {
      showToast(`Cannot delete "${name}" because it has active transaction records (credit sales, collections, or opening balances).`, 'warn');
      return;
    }
    const updated = debtors.filter(d => d !== name);
    triggerStateUpdate(transactions, nozzleReadings, dayConfigs, lockedDates, updated, expenseCategories);
    showToast(`Removed debtor "${name}" from directory successfully.`, 'success');
  };

  const handleRemoveExpenseCat = (name: string) => {
    const isUsed = transactions.some(t => t.name === name);
    if (isUsed) {
      showToast(`Cannot delete "${name}" because it has active recorded expenses.`, 'warn');
      return;
    }
    const updated = expenseCategories.filter(c => c !== name);
    triggerStateUpdate(transactions, nozzleReadings, dayConfigs, lockedDates, debtors, updated);
    showToast(`Removed expense category "${name}" from directory successfully.`, 'success');
  };

  // Handle updates to specific nozzle readings
  const handleNozzleChange = (nozzleId: string, closingVal: number) => {
    if (isCurrentLocked) return;
    const existingReadings = nozzleReadings[currentDate] || {};
    const updatedReadings = {
      ...nozzleReadings,
      [currentDate]: {
        ...existingReadings,
        [nozzleId]: {
          open: computations[currentDate]?.openingCash ?? DEFAULT_METER_READINGS[nozzleId], // placeholder, open is computed cascadingly
          close: closingVal,
        },
      },
    };
    triggerStateUpdate(transactions, updatedReadings, dayConfigs);
  };

  // Toggle lock mode
  const handleToggleLock = () => {
    if (isCurrentLocked) {
      // Prompt unlock
      if (window.confirm('🔓 Unlock this date? This allows editing transactions and nozzle readings. Cascade balances will run in real-time.')) {
        const nextLocked = lockedDates.filter(d => d !== currentDate);
        triggerStateUpdate(transactions, nozzleReadings, dayConfigs, nextLocked);
        showToast('Date unlocked.');
      }
    } else {
      // Prompt lock
      if (window.confirm('🔒 Lock and post this date? This will finalize transactions and balances. It will cascade to all next days automatically.')) {
        const nextLocked = [...lockedDates, currentDate];
        triggerStateUpdate(transactions, nozzleReadings, dayConfigs, nextLocked);
        showToast('Day registered & locked.', 'success');
      }
    }
  };

  const handleUnlockAllPriorDates = () => {
    if (window.confirm('🔓 UNLOCK ALL PREVIOUS DATES?\n\nAre you sure you want to unlock all past ledger sheets? This will let you edit nozzle readings, credit entries, and purchases for any date back to the initial launch. All subsequent balances will cascade recalculate automatically.')) {
      triggerStateUpdate(transactions, nozzleReadings, dayConfigs, []);
      showToast('🟢 Successfully unlocked all prior dates! You can now edit any previous ledger sheet.', 'success');
    }
  };

  // -----------------------------------------
  // STATEMENTS REPORT GENERATING ENGINE
  // -----------------------------------------
  const computedLedgerStatement = useMemo(() => {
    if (!ledgerSearchQuery) return null;
    const item = ledgerSearchQuery;
    const isDebtor = debtors.includes(item);
    const isExpense = expenseCategories.includes(item);

    if (isDebtor) {
      // Step A: filter all transactions for this debtor and sort them across all time
      const related = transactions
        .filter(t => t.name === item && (t.type === 'credit_sale' || t.type === 'collection'))
        .sort((a, b) => a.date.localeCompare(b.date));

      // Map transactions with real or estimated fuel
      const resolvedList = related.map(t => {
        let dLtr = t.dieselLitres || 0;
        let pLtr = t.petrolLitres || 0;
        let isEstimated = false;

        // If it's a credit sale (debit) and does NOT have explicit fuel recorded, we estimate!
        if (t.type === 'credit_sale' && !t.isOpeningBalance && dLtr === 0 && pLtr === 0 && t.amount > 0) {
          const rate = dayConfigs[t.date]?.dieselRate || 208.30;
          dLtr = t.amount / rate;
          isEstimated = true;
        }

        return {
          id: t.id,
          date: t.date,
          type: t.type,
          amount: t.amount,
          dieselLitres: dLtr,
          petrolLitres: pLtr,
          isEstimatedDiesel: isEstimated,
          isOpeningBalance: t.isOpeningBalance,
        };
      });

      // Filter by period selection
      const filteredList = resolvedList.filter(t => {
        if (ledgerStartDate && t.date < ledgerStartDate) return false;
        if (ledgerEndDate && t.date > ledgerEndDate) return false;
        return true;
      });

      const priorList = resolvedList.filter(t => {
        if (ledgerStartDate && t.date < ledgerStartDate) return true;
        return false;
      });

      // Compute opening balance values of previous history
      const priorDebits = priorList.filter(t => t.type === 'credit_sale').reduce((s, t) => s + t.amount, 0);
      const priorCredits = priorList.filter(t => t.type === 'collection').reduce((s, t) => s + t.amount, 0);
      const openingBalance = priorDebits - priorCredits;

      const priorDiesel = priorList.reduce((s, t) => s + t.dieselLitres, 0);
      const priorPetrol = priorList.reduce((s, t) => s + t.petrolLitres, 0);

      // Compute running balance specifically for filtered range
      let running = openingBalance;
      const ledgerRows = filteredList.map(t => {
        const debit = t.type === 'credit_sale' ? t.amount : 0;
        const credit = t.type === 'collection' ? t.amount : 0;
        running += debit - credit;
        return {
          id: t.id,
          date: t.date,
          type: t.type,
          debit,
          credit,
          balance: running,
          dieselLitres: t.dieselLitres,
          petrolLitres: t.petrolLitres,
          isEstimatedDiesel: t.isEstimatedDiesel,
          isOpeningBalance: t.isOpeningBalance,
        };
      });

      // Period Aggregated Totals
      const totalDebits = filteredList.filter(t => t.type === 'credit_sale').reduce((s, t) => s + t.amount, 0);
      const totalCredits = filteredList.filter(t => t.type === 'collection').reduce((s, t) => s + t.amount, 0);
      const totalDieselLitres = filteredList.reduce((s, t) => s + t.dieselLitres, 0);
      const totalPetrolLitres = filteredList.reduce((s, t) => s + t.petrolLitres, 0);

      // Grand Totals across all dates
      const grandDebits = resolvedList.filter(t => t.type === 'credit_sale').reduce((s, t) => s + t.amount, 0);
      const grandCredits = resolvedList.filter(t => t.type === 'collection').reduce((s, t) => s + t.amount, 0);
      const grandDieselLitres = resolvedList.reduce((s, t) => s + t.dieselLitres, 0);
      const grandPetrolLitres = resolvedList.reduce((s, t) => s + t.petrolLitres, 0);

      const hasEstimatesInPeriod = filteredList.some(t => t.isEstimatedDiesel);

      return {
        name: item,
        type: 'debtor' as const,
        rows: ledgerRows,

        openingBalance,
        priorDiesel,
        priorPetrol,

        totalDebits,
        totalCredits,
        totalDieselLitres,
        totalPetrolLitres,
        balance: totalDebits - totalCredits,
        periodBalance: totalDebits - totalCredits,
        cumulativeBalance: running,
        
        grandDebits,
        grandCredits,
        grandBalance: grandDebits - grandCredits,
        grandDiesel: grandDieselLitres,
        grandPetrol: grandPetrolLitres,
        hasEstimates: hasEstimatesInPeriod,
      };
    } else if (isExpense) {
      const allRelated = transactions
        .filter(t => t.name === item && t.type === 'expense')
        .sort((a, b) => a.date.localeCompare(b.date));

      const filteredList = allRelated.filter(t => {
        if (ledgerStartDate && t.date < ledgerStartDate) return false;
        if (ledgerEndDate && t.date > ledgerEndDate) return false;
        return true;
      });

      const total = filteredList.reduce((s, t) => s + t.amount, 0);
      const grandTotal = allRelated.reduce((s, t) => s + t.amount, 0);

      return {
        name: item,
        type: 'expense' as const,
        rows: filteredList,
        total,
        grandTotal,
      };
    }
    return null;
  }, [transactions, ledgerSearchQuery, debtors, expenseCategories, ledgerStartDate, ledgerEndDate, dayConfigs]);

  const handleDownloadLedgerExcel = () => {
    if (!computedLedgerStatement) return;
    const name = computedLedgerStatement.name;
    const type = computedLedgerStatement.type;

    let csvContent = '\uFEFF'; // Excel UTF-8 BOM
    const periodStr = `${ledgerStartDate || 'Beginning'} to ${ledgerEndDate || 'Latest'}`;

    if (type === 'debtor') {
      csvContent += `DEBTOR ACCOUNT STATEMENT\n`;
      csvContent += `Account Title,"${name.replace(/"/g, '""')}"\n`;
      csvContent += `Type,Debtor/Customer\n`;
      csvContent += `Statement Period,${periodStr}\n`;
      csvContent += `Generated Date,${new Date().toLocaleDateString()}\n\n`;
      
      csvContent += `PERIOD SUMMARY (${periodStr})\n`;
      csvContent += `Opening Balance (Prior to Period),Rs ${computedLedgerStatement.openingBalance.toFixed(2)}\n`;
      csvContent += `Total Sales Debit (In Period),Rs ${computedLedgerStatement.totalDebits.toFixed(2)}\n`;
      csvContent += `Total Cash Credit (In Period),Rs ${computedLedgerStatement.totalCredits.toFixed(2)}\n`;
      csvContent += `Net Period Balance Change,Rs ${computedLedgerStatement.periodBalance.toFixed(2)}\n`;
      csvContent += `Final Period Outstanding,Rs ${computedLedgerStatement.cumulativeBalance.toFixed(2)}\n`;
      csvContent += `Total Diesel Litres Sold (In Period),${computedLedgerStatement.totalDieselLitres?.toFixed(1) || '0.0'} Ltr ${computedLedgerStatement.hasEstimates ? '(includes estimates)' : ''}\n`;
      csvContent += `Total Petrol Litres Sold (In Period),${computedLedgerStatement.totalPetrolLitres?.toFixed(1) || '0.0'} Ltr\n\n`;

      csvContent += `GRAND TOTAL HISTORIC SUMMARY\n`;
      csvContent += `Overall Credit Sales (All-time),Rs ${computedLedgerStatement.grandDebits.toFixed(2)}\n`;
      csvContent += `Overall Collections (All-time),Rs ${computedLedgerStatement.grandCredits.toFixed(2)}\n`;
      csvContent += `Overall Outstanding Balance (All-time),Rs ${computedLedgerStatement.grandBalance.toFixed(2)}\n`;
      csvContent += `Overall Diesel Litres (All-time),${computedLedgerStatement.grandDiesel.toFixed(1)} Ltr\n`;
      csvContent += `Overall Petrol Litres (All-time),${computedLedgerStatement.grandPetrol.toFixed(1)} Ltr\n\n`;
      
      csvContent += `TRANSACTION LEDGER DETAILS\n`;
      csvContent += `Date,Particulars/Type,Diesel Litres,Diesel Rate (Rs),Debit (Sale Rs),Credit (Collection Rs),Running Outstanding (Rs)\n`;
      
      // If there is an opening balance, output it explicitly
      if (ledgerStartDate && computedLedgerStatement.openingBalance !== 0) {
        csvContent += `Prior to ${ledgerStartDate},"Opening Balance",${computedLedgerStatement.priorDiesel?.toFixed(1) || ''},,,,,${computedLedgerStatement.openingBalance.toFixed(2)}\n`;
      }

      computedLedgerStatement.rows.forEach((row: any) => {
        let particulars = row.isOpeningBalance ? 'System Opening Balance' : 'Credit Sale';
        if (row.type === 'collection') {
          particulars = 'Cash Collection Inflow';
        }
        const dLtrStr = row.dieselLitres > 0 ? `${row.dieselLitres.toFixed(1)}` : '';
        const rowRate = row.isOpeningBalance ? 0 : (dayConfigs[row.date]?.dieselRate || (row.debit > 0 && row.dieselLitres > 0 ? row.debit / row.dieselLitres : 226.30));
        const rateStr = row.type === 'credit_sale' && rowRate > 0 ? `${rowRate.toFixed(2)}` : '';
        csvContent += `${row.date},"${particulars}",${dLtrStr},${rateStr},${row.debit || 0},${row.credit || 0},${row.balance.toFixed(2)}\n`;
      });
    } else {
      csvContent += `EXPENSE CATEGORY FLOW STATEMENT\n`;
      csvContent += `Expense Sub-category,"${name.replace(/"/g, '""')}"\n`;
      csvContent += `Type,Expense Head\n`;
      csvContent += `Statement Period,${periodStr}\n`;
      csvContent += `Generated Date,${new Date().toLocaleDateString()}\n\n`;
      
      csvContent += `SUMMARY\n`;
      csvContent += `Period Outflow Sum,Rs ${computedLedgerStatement.total.toFixed(2)}\n`;
      csvContent += `Cumulative Grand Total Sum,Rs ${computedLedgerStatement.grandTotal.toFixed(2)}\n\n`;
      
      csvContent += `TRANSACTION OUTFLOWS\n`;
      csvContent += `Date,Amount (Rs)\n`;
      
      computedLedgerStatement.rows.forEach((row: any) => {
        csvContent += `${row.date},${row.amount}\n`;
      });
    }

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ledger_${name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_statement.csv`;
    a.click();
    showToast(`Excel-compatible Ledger Statement downloaded for "${name}".`, 'success');
  };

  // -----------------------------------------
  // DATA ACTIONS AND BACKUPS
  // -----------------------------------------
  const exportFullBackup = () => {
    const backupData = {
      transactions,
      nozzleReadings,
      dayConfigs,
      lockedDates,
      debtors,
      expenseCategories,
      _exportedAt: new Date().toISOString(),
      _version: '2.0.0',
    };
    const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `phatkeshwari_ledger_backup_${currentDate}.json`;
    a.click();
    showToast('Download started.', 'success');
  };

  const importFullBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const r = new FileReader();
    r.onload = (event) => {
      try {
        const payload = JSON.parse(event.target?.result as string);
        if (payload.transactions && payload.nozzleReadings) {
          triggerStateUpdate(
            payload.transactions,
            payload.nozzleReadings,
            payload.dayConfigs || {},
            payload.lockedDates || [],
            payload.debtors || DEFAULT_DEBTORS,
            payload.expenseCategories || DEFAULT_EXPENSE_CATEGORIES
          );
          showToast('Database backup loaded securely!', 'success');
        } else {
          showToast('Invalid backup file formatting', 'warn');
        }
      } catch (err) {
        showToast('Failed to parse backup JSON', 'warn');
      }
    };
    r.readAsText(file);
  };

  const handleExportCSV = () => {
    const activeTx = transactions.filter(t => t.date === currentDate);
    if (!activeTx.length) {
      showToast('No transaction data found for ' + currentDate, 'info');
      return;
    }
    const headers = ['ID', 'Date', 'Type', 'Account/Particular', 'Amount', 'Petrol Litres', 'Diesel Litres'];
    const rows = activeTx.map(t => [
      t.id,
      t.date,
      t.type,
      `"${t.name}"`,
      t.amount,
      t.petrolLitres || '',
      t.dieselLitres || ''
    ]);

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `phatkeshwari_ledger_${currentDate}.csv`;
    a.click();
    showToast('CSV sheet downloaded.');
  };

  // Generate beautiful Day Book Report inside print window
  const printDayBookReport = () => {
    const range = getDatesRange(dayBookStart, dayBookEnd);
    
    let htmlContent = `
      <html>
      <head>
        <title>Phatkeshwari Oil Stores - Day Book Statement</title>
        <style>
          body { font-family: 'Inter', system-ui, sans-serif; background: #fff; padding: 40px; color: #1e293b; font-size: 13px; }
          .headline { text-align: center; margin-bottom: 30px; border-bottom: 2px solid #0f172a; padding-bottom: 15px; }
          .headline h1 { margin: 0 0 5px 0; font-size: 20px; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; color: #0f172a; }
          .headline p { margin: 0; font-size: 13px; color: #64748b; }
          .day-card { border: 1px solid #e2e8f0; border-radius: 12px; padding: 25px; margin-bottom: 30px; page-break-inside: avoid; background: #fafafa; }
          .day-title { font-size: 15px; font-weight: 700; color: #0f172a; border-bottom: 1px solid #cbd5e1; padding-bottom: 8px; margin-bottom: 15px; display: flex; justify-content: space-between; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 15px; font-size: 12px; }
          th, td { border-bottom: 1px solid #e2e8f0; padding: 8px 10px; text-align: left; }
          th { background: #f1f5f9; font-weight: 600; color: #344054; text-transform: uppercase; font-size: 10px; letter-spacing: 0.5px; }
          .amount { text-align: right; font-family: monospace; }
          .badge { padding: 3px 8px; border-radius: 6px; font-size: 10px; font-weight: 600; text-transform: uppercase; }
          .badge-locked { background: #fee2e2; color: #991b1b; }
          .badge-open { background: #fef3c7; color: #92400e; }
          .summary-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 20px; margin-top: 15px; background: #fff; padding: 15px; border-radius: 8px; border: 1px dashed #cbd5e1; }
          .summary-group { line-height: 1.6; }
          .summary-group strong { color: #0f172a; }
          .footer-note { text-align: center; margin-top: 50px; color: #94a3b8; font-size: 11px; }
          @media print {
            body { padding: 0; background: none; }
            .day-card { border: 1px solid #cbd5e1; background: none; margin-bottom: 20px; }
            .no-print { display: none; }
          }
        </style>
      </head>
      <body>
        <div class="headline">
          <h1>Phatkeshwari Oil Stores</h1>
          <p>Zero Kilo, Kavre</p>
          <p style="font-weight: 600; color: #0f172a; margin-top: 4px;">Day Book Report: ${dayBookStart} to ${dayBookEnd}</p>
        </div>
    `;

    range.forEach(date => {
      const comp = computations[date] || {
        date,
        openingCash: 0,
        closingCash: 0,
        openingBank: 0,
        closingBank: 0,
        openingPetrol: 0,
        closingPetrol: 0,
        openingDiesel: 0,
        closingDiesel: 0,
        openingNocDebt: 0,
        closingNocDebt: 0,
        nozzleLitres: {},
        nozzleAmounts: {},
        petrolSalesLtr: 0,
        dieselSalesLtr: 0,
        petrolSalesAmt: 0,
        dieselSalesAmt: 0,
        totalSalesAmt: 0,
        totalCredits: 0,
        totalCollections: 0,
        totalExpenses: 0,
        totalDeposits: 0,
        totalWithdrawals: 0,
        totalCharges: 0,
        purchPetrol: 0,
        purchDiesel: 0,
        purchAmt: 0,
        paymentAmt: 0,
        warnings: [],
      };

      const dayTx = transactions.filter(t => t.date === date);
      const isLocked = lockedDates.includes(date);

      htmlContent += `
        <div class="day-card">
          <div class="day-title">
            <span>📅 Day Sheet: ${date}</span>
            <span class="badge ${isLocked ? 'badge-locked' : 'badge-open'}">${isLocked ? '🔒 Locked' : '📄 Draft'}</span>
          </div>
          
          <h3>⛽ Fuel Nozzle Sales</h3>
          <table>
            <thead>
              <tr>
                <th>Nozzle ID</th>
                <th class="amount">Ltr Sold</th>
                <th class="amount">Fuel Sales (Rupees)</th>
              </tr>
            </thead>
            <tbody>
              ${NOZZLES_CONFIG.map(noz => `
                <tr>
                  <td>${noz.id} (${noz.type.toUpperCase()})</td>
                  <td class="amount">${(comp.nozzleLitres[noz.id] || 0).toFixed(3)} Ltr</td>
                  <td class="amount">Rs ${(comp.nozzleAmounts[noz.id] || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                </tr>
              `).join('')}
              <tr style="font-weight:bold; background:#f8fafc;">
                <td>Grand Total Fuel Sales</td>
                <td class="amount">${(comp.petrolSalesLtr + comp.dieselSalesLtr).toFixed(2)} Ltr</td>
                <td class="amount">Rs ${comp.totalSalesAmt.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
              </tr>
            </tbody>
          </table>

          ${dayTx.length > 0 ? `
            <h3>💼 Dynamic Day Transactions</h3>
            <table>
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Particulars / Account</th>
                  <th class="amount">Amount</th>
                </tr>
              </thead>
              <tbody>
                ${dayTx.map(t => `
                  <tr>
                    <td style="text-transform: capitalize;">${t.type.replace('_', ' ')}</td>
                    <td>${t.name}</td>
                    <td class="amount">Rs ${t.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          ` : '<p style="color:#94a3b8; font-style:italic; font-size:11px;">No extra cash register / bank book entries recorded for this day.</p>'}

          <div class="summary-grid">
            <div class="summary-group">
              <strong>💵 CASH BOOK STATUS:</strong><br/>
              Opening Cash: Rs ${comp.openingCash.toLocaleString('en-IN', { minimumFractionDigits: 2 })}<br/>
              Inflows (Sales + Collections): Rs ${(comp.totalSalesAmt - comp.totalCredits + comp.totalCollections).toLocaleString('en-IN', { minimumFractionDigits: 2 })}<br/>
              Outflows (Cr. Sales + Exp + Dep): Rs ${(comp.totalCredits + comp.totalExpenses + comp.totalDeposits).toLocaleString('en-IN', { minimumFractionDigits: 2 })}<br/>
              <strong>Closing Cash: Rs ${comp.closingCash.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong>
            </div>
            <div class="summary-group">
              <strong>🏦 PRABHU BANK LIMITED DETAILS:</strong><br/>
              Opening Balance: Rs ${comp.openingBank.toLocaleString('en-IN', { minimumFractionDigits: 2 })}<br/>
              Deposits: Rs ${comp.totalDeposits.toLocaleString('en-IN', { minimumFractionDigits: 2 })}<br/>
              Withdraws & Bank Charges: Rs ${(comp.totalWithdrawals + comp.totalCharges).toLocaleString('en-IN', { minimumFractionDigits: 2 })}<br/>
              <strong>Closing Balance: Rs ${comp.closingBank.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong>
            </div>
          </div>
        </div>
      `;
    });

    htmlContent += `
        <div class="footer-note">
          <p>Generated dynamically on ${new Date().toLocaleDateString()}</p>
          <p>Phatkeshwari Daily Accounting Ledger System</p>
        </div>
      </body>
      </html>
    `;

    const win = window.open('', '_blank');
    if (win) {
      win.document.write(htmlContent);
      win.document.close();
      win.focus();
    } else {
      showToast('Popups blocked! Please allow popups to print report.', 'warn');
    }
  };

  // Convert raw pasted fuel text to structure
  const handlePasteNocPurchase = () => {
    const raw = window.prompt("Paste Tab-separated or raw purchase invoice text here (Date, product, qty, total etc.):");
    if (!raw) return;

    let addedLines = 0;
    const items = raw.split('\n').filter(line => line.trim());
    const nextTx = [...transactions];

    items.forEach(line => {
      const parts = line.split(/\t|\s{2,}/);
      if (parts.length < 8) return;
      
      const dateStr = parts[1].trim(); // MM/DD/YYYY
      const product = parts[2].trim();
      const qtyStr = parts[4].replace(/,/g, '');
      const totalStr = parts[7].replace(/,/g, '');

      const qty = parseFloat(qtyStr);
      const total = parseFloat(totalStr);

      if (isNaN(qty) || isNaN(total)) return;

      const dp = dateStr.split('/');
      if (dp.length !== 3) return;
      const isoDate = `${dp[2]}-${dp[1].padStart(2, '0')}-${dp[0].padStart(2, '0')}`; // YYYY-MM-DD format (NOC invoices can be typed, let's fix year order)

      let pet = 0;
      let dies = 0;
      if (product.toLowerCase().includes('petrol')) {
        pet = qty;
      } else if (product.toLowerCase().includes('diesel') || product.toLowerCase().includes('hsd')) {
        dies = qty;
      } else {
        return;
      }

      const pInvoice: Transaction = {
        id: crypto.randomUUID(),
        date: isoDate,
        type: 'purchase',
        name: `NOC fuel purchase: ${product}`,
        amount: total,
        petrolLitres: pet,
        dieselLitres: dies,
        timestamp: new Date().toISOString()
      };
      nextTx.push(pInvoice);
      addedLines++;
    });

    if (addedLines > 0) {
      triggerStateUpdate(nextTx, nozzleReadings, dayConfigs);
      showToast(`Pasted successfully: ${addedLines} purchase invoice items registered across relevant dates!`);
    } else {
      showToast('Format mismatch. Unable to paste NOC data.', 'warn');
    }
  };

  const netCashChange = currentComputation.closingCash - currentComputation.openingCash;

  return (
    <div className="min-h-screen bg-[#eef2f5] text-slate-800 font-sans p-3 lg:p-6 overflow-x-hidden selection:bg-sky-500 selection:text-white">
      {/* Dynamic Floating Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            className={`fixed top-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-xl shadow-2xl ${
              toast.type === 'warn' 
                ? 'bg-amber-100 text-amber-950 border border-amber-300' 
                : toast.type === 'info'
                ? 'bg-sky-100 text-sky-950 border border-sky-300'
                : 'bg-emerald-100 text-[#0f2b4a] border border-emerald-300'
            }`}
          >
            {toast.type === 'warn' ? (
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
            ) : (
              <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
            )}
            <span className="text-sm font-semibold tracking-wide font-sans">{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="max-w-[1700px] mx-auto space-y-4">
        {/* ================= HEADER SECTION ================= */}
        <header className="bg-white border border-slate-200 rounded-2xl p-4 lg:p-6 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4 relative overflow-hidden text-slate-800">
          <div className="absolute top-0 right-0 w-80 h-80 bg-slate-50 rounded-full blur-3xl pointer-events-none"></div>
          
          <div className="space-y-1">
            <div className="flex items-center gap-3">
              <div className="bg-slate-100 text-[#0f2b4a] p-2 rounded-xl border border-slate-250">
                <Fuel className="w-6 h-6" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="text-xl lg:text-2xl font-extrabold tracking-tight text-[#0f2b4a] text-justify">
                    PHATKESHWARI OIL STORES
                  </h1>
                  
                  {/* Cloud Sync Status Badge */}
                  <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wider uppercase border font-mono shadow-sm transition-all duration-300 ${
                    cloudSyncStatus === 'synced'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : cloudSyncStatus === 'syncing'
                      ? 'bg-sky-50 text-sky-700 border-sky-200 animate-pulse'
                      : cloudSyncStatus === 'loading'
                      ? 'bg-amber-50 text-amber-700 border-amber-200 animate-pulse'
                      : 'bg-rose-50 text-rose-700 border-rose-200'
                  }`}>
                    <Database className="w-3.5 h-3.5" />
                    <span>
                      {cloudSyncStatus === 'synced' && 'Cloud Sync: Active'}
                      {cloudSyncStatus === 'syncing' && 'Saving...'}
                      {cloudSyncStatus === 'loading' && 'Syncing ledger...'}
                      {cloudSyncStatus === 'error' && 'Cloud Offline'}
                    </span>
                    {cloudSyncStatus === 'syncing' && (
                      <RefreshCw className="w-3 h-3 animate-spin text-sky-700" />
                    )}
                  </div>
                </div>
                <p className="text-xs text-slate-500 tracking-wider uppercase font-bold">
                  Zero Kilo, Kavre • Daily Balanced Ledger Sheet Engine
                </p>
              </div>
            </div>

            {/* Date selector controllers */}
            <div className="pt-3 flex flex-wrap items-center gap-2">
              <button
                onClick={() => navigateDay('prev')}
                className="bg-slate-100 hover:bg-slate-200 text-slate-700 p-1.5 rounded-lg border border-slate-200 transition-colors cursor-pointer"
                title="Previous Day"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>

              <div className="relative">
                <input
                  type="date"
                  value={currentDate}
                  min={actualStartDate}
                  onChange={handleDateInput}
                  className="bg-white hover:bg-slate-50 text-slate-900 font-bold border border-slate-250 rounded-lg px-3 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-sky-550 cursor-pointer transition-colors"
                />
              </div>

              <button
                onClick={() => navigateDay('next')}
                className="bg-slate-100 hover:bg-slate-200 text-slate-700 p-1.5 rounded-lg border border-slate-200 transition-colors cursor-pointer"
                title="Next Day"
              >
                <ArrowRight className="w-4 h-4" />
              </button>

              <span className="text-xs text-slate-500 ml-2 font-mono font-medium">
                [Ctrl + Left/Right Arrow] Navigation supported • Starting 2026-05-14
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto shrink-0">
            {/* Lock / Unlock State Controller */}
            <button
              onClick={handleToggleLock}
              className={`flex items-center gap-2 px-3 py-1.5 text-xs font-bold rounded-xl border tracking-wide uppercase transition-all cursor-pointer ${
                isCurrentLocked
                  ? 'bg-rose-100 text-rose-800 border-rose-200 hover:bg-rose-200/60'
                  : 'bg-emerald-100 text-emerald-800 border-emerald-200 hover:bg-emerald-200/60'
              }`}
            >
              {isCurrentLocked ? (
                <>
                  <Lock className="w-3.5 h-3.5" />
                  <span>Locked • Unlock</span>
                </>
              ) : (
                <>
                  <Unlock className="w-3.5 h-3.5" />
                  <span>Draft • Lock & Post</span>
                </>
              )}
            </button>

            {/* Quick action triggers */}
            <div className="flex items-center bg-slate-100 border border-slate-200 p-1 rounded-xl">
              <button
                onClick={() => handleUndo()}
                disabled={history.length === 0}
                className="px-2 py-1 text-xs text-slate-600 hover:text-slate-900 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                title="Undo Action"
              >
                Undo
              </button>
              <div className="w-px h-3 bg-slate-300"></div>
              <button
                onClick={() => handleRedo()}
                disabled={redoStack.length === 0}
                className="px-2 py-1 text-xs text-slate-600 hover:text-slate-900 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                title="Redo Action"
              >
                Redo
              </button>
            </div>

            {/* Sync Indicators */}
            <div className="flex items-center gap-1.5 bg-slate-100 border border-slate-200 px-3 py-1.5 rounded-xl text-xs font-mono text-emerald-700">
              <div className="w-2 h-2 rounded-full bg-emerald-555 animate-pulse"></div>
              <span>Foolproof Engine Active</span>
            </div>
          </div>
        </header>

        {/* Global Warnings Banner */}
        {currentComputation.warnings.length > 0 && (
          <div className="bg-amber-950/40 border border-amber-900/60 text-amber-200 text-xs px-4 py-3 rounded-xl flex flex-col gap-1 shadow-md">
            <span className="font-bold tracking-wider uppercase text-[10px] text-amber-400 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-500" /> SYSTEM HEALTH WARNINGS FOR {currentDate}:
            </span>
            <ul className="list-disc list-inside space-y-1 font-sans pl-1">
              {currentComputation.warnings.map((w, idx) => (
                <li key={idx}>{w}</li>
              ))}
            </ul>
          </div>
        )}

        {/* ================= NAVIGATION TABS ================= */}
        <div className="flex border-b border-slate-200">
          <button
            onClick={() => setActiveTab('ledger')}
            className={`px-5 py-2.5 text-sm font-semibold tracking-wide border-b-2 transition-all ${
              activeTab === 'ledger'
                ? 'border-[#0f2b4a] text-[#0f2b4a] bg-white rounded-t-xl font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-200/50'
            }`}
          >
            📋 Daily Ledger & Reconcile
          </button>
          <button
            onClick={() => setActiveTab('stock')}
            className={`px-5 py-2.5 text-sm font-semibold tracking-wide border-b-2 transition-all ${
              activeTab === 'stock'
                ? 'border-[#0f2b4a] text-[#0f2b4a] bg-white rounded-t-xl font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-200/50'
            }`}
          >
            📦 Stock Inventory & NOC Ledger
          </button>
          <button
            onClick={() => setActiveTab('reporting')}
            className={`px-5 py-2.5 text-sm font-semibold tracking-wide border-b-2 transition-all ${
              activeTab === 'reporting'
                ? 'border-[#0f2b4a] text-[#0f2b4a] bg-white rounded-t-xl font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-200/50'
            }`}
          >
            📒 Customer Statement & Reports
          </button>
        </div>

        {/* ================= TAB 1: DAILY LEDGER SHEET ================= */}
        {activeTab === 'ledger' && (
          <div className="space-y-4">
            
            {/* ALERT BOX if current date has no transaction or meter entries */}
            {currentComputation.totalSalesAmt === 0 && transactions.filter(t => t.date === currentDate).length === 0 && lastActiveDateWithData && currentDate !== lastActiveDateWithData && (
              <div className="bg-sky-50 border border-sky-200 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
                <div className="space-y-1">
                  <h4 className="text-xs font-black text-sky-800 uppercase tracking-wider flex items-center gap-1.5">
                    ℹ️ Showing Empty Ledger Sheet
                  </h4>
                  <p className="text-xs text-sky-705 font-medium leading-relaxed">
                    No transactions or meter readings are registered yet for the selected date <strong>{currentDate}</strong>. All previous historical sheets are completely secure!
                  </p>
                </div>
                <button
                  onClick={() => {
                    setCurrentDate(lastActiveDateWithData);
                    localStorage.setItem('phatkeshwari_current_date', lastActiveDateWithData);
                  }}
                  className="bg-sky-605 hover:bg-sky-705 text-white font-bold text-[11px] px-3.5 py-2 rounded-xl transition-all shadow-sm shrink-0 cursor-pointer"
                >
                  📅 Jump to Last Active Day ({lastActiveDateWithData})
                </button>
              </div>
            )}

            {/* Core Row balances row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="bg-white border border-slate-200 p-4 rounded-xl shadow-sm">
                <span className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Opening Cash Book Balance</span>
                <p className="text-xl font-mono font-bold text-slate-800 mt-1">
                  Rs {currentComputation.openingCash.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </p>
              </div>
              <div className="bg-white border border-slate-200 p-4 rounded-xl shadow-sm">
                <span className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Closing Cash Book Balance</span>
                <p className="text-xl font-mono font-bold mt-1 text-emerald-600">
                  Rs {currentComputation.closingCash.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </p>
              </div>
              <div className="bg-white border border-slate-200 p-4 rounded-xl shadow-sm">
                <span className="text-[10px] text-slate-550 uppercase tracking-widest font-bold">Net Change in Cash Today</span>
                <p className={`text-xl font-mono font-bold mt-1 ${
                  netCashChange >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}>
                  {netCashChange > 0 ? '+' : ''}{netCashChange.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </p>
              </div>
              <div className="bg-white border border-slate-200 p-4 rounded-xl shadow-sm">
                <span className="text-[10px] text-slate-505 uppercase tracking-widest font-bold">Opening Bank Balance</span>
                <p className="text-xl font-mono font-bold text-slate-800 mt-1">
                  Rs {currentComputation.openingBank.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </p>
              </div>
              <div className="bg-white border border-slate-200 p-4 rounded-xl shadow-sm">
                <span className="text-[10px] text-slate-505 uppercase tracking-widest font-bold">Closing Bank Balance</span>
                <p className="text-xl font-mono font-bold mt-1 text-[#0f2b4a] font-black">
                  Rs {currentComputation.closingBank.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </p>
              </div>
            </div>

            {/* Stock in Hand Balances Rows / Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 p-4 rounded-xl shadow-sm relative overflow-hidden">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-[10px] text-slate-500 uppercase tracking-widest font-bold block">Petrol Opening Stock</span>
                    <p className="text-xl font-mono font-bold text-slate-800 mt-1">
                      {currentComputation.openingPetrol.toLocaleString('en-IN', { minimumFractionDigits: 2 })} Ltr
                    </p>
                  </div>
                  <span className="text-xs bg-slate-50 text-slate-600 px-2 py-0.5 rounded-lg border border-slate-200 font-bold uppercase">Opening</span>
                </div>
              </div>

              <div className={`bg-white border p-4 rounded-xl shadow-sm relative overflow-hidden transition-all duration-300 ${
                currentComputation.closingPetrol < 0 
                  ? 'border-rose-300 bg-rose-50/30' 
                  : 'border-slate-200'
              }`}>
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-[10px] text-slate-500 uppercase tracking-widest font-bold block">Petrol Stock in Hand (Closing)</span>
                    <p className={`text-xl font-mono font-bold mt-1 ${
                      currentComputation.closingPetrol < 0 ? 'text-rose-600' : 'text-[#0f2b4a]'
                    }`}>
                      {currentComputation.closingPetrol.toLocaleString('en-IN', { minimumFractionDigits: 2 })} Ltr
                    </p>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-lg font-bold uppercase border ${
                    currentComputation.closingPetrol < 0 
                      ? 'bg-rose-100 text-rose-800 border-rose-250 animate-pulse' 
                      : 'bg-emerald-50 text-emerald-800 border-emerald-250'
                  }`}>
                    {currentComputation.closingPetrol < 0 ? 'Negative Stock' : 'In Hand'}
                  </span>
                </div>
                {currentComputation.closingPetrol < 0 && (
                  <p className="text-[10.5px] text-rose-600 font-semibold mt-1 animate-pulse">
                    ⚠️ Petrol stock went negative today!
                  </p>
                )}
              </div>

              <div className="bg-white border border-slate-200 p-4 rounded-xl shadow-sm relative overflow-hidden">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-[10px] text-slate-500 uppercase tracking-widest font-bold block">Diesel Opening Stock</span>
                    <p className="text-xl font-mono font-bold text-slate-800 mt-1">
                      {currentComputation.openingDiesel.toLocaleString('en-IN', { minimumFractionDigits: 2 })} Ltr
                    </p>
                  </div>
                  <span className="text-xs bg-slate-50 text-slate-600 px-2 py-0.5 rounded-lg border border-slate-200 font-bold uppercase">Opening</span>
                </div>
              </div>

              <div className={`bg-white border p-4 rounded-xl shadow-sm relative overflow-hidden transition-all duration-300 ${
                currentComputation.closingDiesel < 0 
                  ? 'border-rose-300 bg-rose-50/30' 
                  : 'border-slate-200'
              }`}>
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-[10px] text-slate-500 uppercase tracking-widest font-bold block">Diesel Stock in Hand (Closing)</span>
                    <p className={`text-xl font-mono font-bold mt-1 ${
                      currentComputation.closingDiesel < 0 ? 'text-rose-600' : 'text-[#0f2b4a]'
                    }`}>
                      {currentComputation.closingDiesel.toLocaleString('en-IN', { minimumFractionDigits: 2 })} Ltr
                    </p>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-lg font-bold uppercase border ${
                    currentComputation.closingDiesel < 0 
                      ? 'bg-rose-100 text-rose-800 border-rose-250 animate-pulse' 
                      : 'bg-emerald-50 text-emerald-800 border-emerald-250'
                  }`}>
                    {currentComputation.closingDiesel < 0 ? 'Negative Stock' : 'In Hand'}
                  </span>
                </div>
                {currentComputation.closingDiesel < 0 && (
                  <p className="text-[10.5px] text-rose-600 font-semibold mt-1 animate-pulse">
                    ⚠️ Diesel stock went negative today!
                  </p>
                )}
              </div>
            </div>

            {/* Core 2 Column Ledger Layout */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
              
              {/* LEFT COLUMN: FUEL METER SHEET (6/12 width) */}
              <div className="xl:col-span-6 bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-4">
                <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                  <div className="flex items-center gap-2">
                    <Fuel className="w-5 h-5 text-sky-600" />
                    <h2 className="text-sm font-bold uppercase tracking-wide text-[#0f2b4a]">FUEL SALES SHEET</h2>
                  </div>
                  
                  {/* Rates inputs form inline */}
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1.5 bg-slate-50 px-2 py-1 rounded-lg border border-slate-200">
                      <span className="text-[10px] text-slate-500 font-bold uppercase">Petrol Rate</span>
                      <input
                        type="number"
                        step="0.01"
                        disabled={isCurrentLocked}
                        value={currentDayConfig.petrolRate}
                        onChange={(e) => updateDayConfig('petrolRate', parseFloat(e.target.value) || 0)}
                        className="w-16 bg-transparent text-slate-800 font-mono text-xs font-bold focus:outline-none text-right disabled:text-slate-400"
                      />
                    </div>
                    <div className="flex items-center gap-1.5 bg-slate-50 px-2 py-1 rounded-lg border border-slate-200">
                      <span className="text-[10px] text-slate-500 font-bold uppercase">Diesel Rate</span>
                      <input
                        type="number"
                        step="0.01"
                        disabled={isCurrentLocked}
                        value={currentDayConfig.dieselRate}
                        onChange={(e) => updateDayConfig('dieselRate', parseFloat(e.target.value) || 0)}
                        className="w-16 bg-transparent text-slate-800 font-mono text-xs font-bold focus:outline-none text-right disabled:text-slate-400"
                      />
                    </div>
                  </div>
                </div>

                {/* Nozzles list layout */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse font-sans text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-semibold text-[10px] uppercase">
                        <th className="py-2 px-2">Nozzle ID</th>
                        <th className="py-2 text-right">Opening Read</th>
                        <th className="py-2 text-right w-36">Closing Read</th>
                        <th className="py-2 text-right">Ltrs Sold</th>
                        <th className="py-2 px-2 text-right">Rupee Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {NOZZLES_CONFIG.map(noz => {
                        const openRead = computations[currentDate]?.nozzleLitres[noz.id] !== undefined
                          ? runningNozzleClosesForToday(noz.id, currentDate)
                          : DEFAULT_METER_READINGS[noz.id]; // we'll use a dynamic helper to resolve open meter correctly

                        const savedCloses = nozzleReadings[currentDate]?.[noz.id]?.close;
                        const defaultClose = openRead;
                        const closingVal = savedCloses !== undefined ? savedCloses : defaultClose;
                        const diff = Math.max(0, closingVal - openRead);

                        return (
                          <tr key={noz.id} className="border-b border-slate-100 hover:bg-slate-50/50 text-slate-700">
                            <td className="py-3 px-2 font-semibold text-slate-950">
                              {noz.id} <span className="text-[10px] text-slate-400 uppercase">({noz.type})</span>
                            </td>
                            <td className="py-3 text-right font-mono text-slate-550">
                              {openRead.toLocaleString('en-IN')}
                            </td>
                            <td className="py-3 text-right">
                              <input
                                type="number"
                                disabled={isCurrentLocked}
                                value={savedCloses !== undefined ? savedCloses : ''}
                                placeholder={openRead.toString()}
                                onFocus={(e) => e.target.select()}
                                onChange={(e) => {
                                  const val = e.target.value === '' ? openRead : parseFloat(e.target.value);
                                  handleNozzleChange(noz.id, isNaN(val) ? openRead : val);
                                }}
                                className={`w-full max-w-28 text-right font-mono border rounded px-2 py-1 text-xs focus:outline-none focus:ring-1 disabled:bg-slate-50 disabled:text-slate-400 font-bold transition-colors ${
                                  savedCloses !== undefined
                                    ? 'bg-amber-55/35 text-amber-900 border-amber-600 focus:ring-amber-500'
                                    : 'bg-white text-slate-900 border-slate-200 focus:ring-sky-500'
                                }`}
                              />
                            </td>
                            <td className="py-3 text-right font-mono text-slate-600">
                              {diff.toFixed(3)} Ltr
                            </td>
                            <td className="py-3 px-2 text-right font-mono font-bold text-slate-900">
                              Rs {(currentComputation.nozzleAmounts[noz.id] || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Litres adjustment cards */}
                <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 space-y-3">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block font-sans">Out-Of-Nozzle Manual Sales Adjustments</span>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] text-slate-550 font-bold uppercase transition-all">Out Petrol (Ltrs)</label>
                      <input
                        type="number"
                        step="any"
                        disabled={isCurrentLocked}
                        value={currentDayConfig.outPetrolLtr || ''}
                        placeholder="0"
                        onChange={(e) => updateDayConfig('outPetrolLtr', parseFloat(e.target.value) || 0)}
                        className="w-full mt-1 bg-white border border-slate-200 rounded-lg p-2 font-mono text-xs focus:outline-none focus:ring-1 focus:ring-sky-500 disabled:bg-slate-50 disabled:text-slate-400 text-slate-950 font-semibold"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-550 font-bold uppercase transition-all">Out Diesel (Ltrs)</label>
                      <input
                        type="number"
                        step="any"
                        disabled={isCurrentLocked}
                        value={currentDayConfig.outDieselLtr || ''}
                        placeholder="0"
                        onChange={(e) => updateDayConfig('outDieselLtr', parseFloat(e.target.value) || 0)}
                        className="w-full mt-1 bg-white border border-slate-200 rounded-lg p-2 font-mono text-xs focus:outline-none focus:ring-1 focus:ring-sky-500 disabled:bg-slate-50 disabled:text-slate-400 text-slate-950 font-semibold"
                      />
                    </div>
                  </div>
                </div>

                {/* Subtotals indicators */}
                <div className="pt-2 flex flex-col md:flex-row justify-between md:items-center gap-3 border-t border-slate-100">
                  <div className="space-y-1 font-mono text-xs text-slate-500">
                    <p>Total Petrol: <span className="font-extrabold text-slate-900">{currentComputation.petrolSalesLtr.toFixed(2)} Ltr</span> (Rs {currentComputation.petrolSalesAmt.toLocaleString('en-IN', { minimumFractionDigits: 2 })})</p>
                    <p>Total Diesel: <span className="font-extrabold text-slate-900">{currentComputation.dieselSalesLtr.toFixed(2)} Ltr</span> (Rs {currentComputation.dieselSalesAmt.toLocaleString('en-IN', { minimumFractionDigits: 2 })})</p>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Grand Total Nozzle Sales</span>
                    <strong className="text-xl font-bold font-mono text-[#0f2b4a]">
                      Rs {currentComputation.totalSalesAmt.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </strong>
                  </div>
                </div>
              </div>

              {/* RIGHT COLUMN: TRANSACTIONS BOOK (6/12 width) */}
              <div className="xl:col-span-6 space-y-4">
                
                {/* CREDIT SALES CONTAINER */}
                <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-4">
                  <div className="flex justify-between items-center border-b border-slate-250 pb-2">
                    <div className="flex items-center gap-2">
                      <Coins className="w-5 h-5 text-amber-600" />
                      <h2 className="text-sm font-bold uppercase tracking-wide text-[#0f2b4a]">Daily Credit Sales & Collections</h2>
                    </div>
                    <span className="text-xs text-slate-550 font-bold font-mono">
                      Today Outstanding Credits: Rs {currentComputation.totalCredits.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </span>
                  </div>

                  {/* Add Credit Sale & Collection side-by-side forms */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Add Credit Sale Form */}
                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-3">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-amber-700 block">Record Credit Sales Out</span>
                      <form onSubmit={(e) => {
                        e.preventDefault();
                        if (!creditName || !creditAmount) return;
                        registerTransaction({
                          type: 'credit_sale',
                          name: creditName,
                          amount: parseFloat(creditAmount) || 0,
                          dieselLitres: parseFloat(creditDiesel) || undefined,
                          petrolLitres: parseFloat(creditPetrol) || undefined
                        });
                        setCreditName('');
                        setCreditAmount('');
                        setCreditDiesel('');
                        setCreditPetrol('');
                      }} className="space-y-2">
                        <Autocomplete
                          suggestions={debtors}
                          placeholder="Select Debtor Account..."
                          value={creditName}
                          disabled={isCurrentLocked}
                          onChange={(val) => setCreditName(val)}
                          onCreateCustom={handleCreateDebtor}
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="number"
                            step="any"
                            value={creditDiesel}
                            disabled={isCurrentLocked}
                            onChange={(e) => setCreditDiesel(e.target.value)}
                            placeholder="Diesel (Ltr) Optional"
                            className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-[11px] font-mono focus:outline-none text-slate-900 focus:ring-1 focus:ring-amber-500 disabled:bg-slate-50 disabled:text-slate-400 font-bold"
                          />
                          <input
                            type="number"
                            step="any"
                            value={creditPetrol}
                            disabled={isCurrentLocked}
                            onChange={(e) => setCreditPetrol(e.target.value)}
                            placeholder="Petrol (Ltr) Optional"
                            className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-[11px] font-mono focus:outline-none text-slate-900 focus:ring-1 focus:ring-amber-500 disabled:bg-slate-50 disabled:text-slate-400 font-bold"
                          />
                        </div>
                        <div className="flex gap-2">
                          <input
                            type="number"
                            step="any"
                            value={creditAmount}
                            disabled={isCurrentLocked}
                            onChange={(e) => setCreditAmount(e.target.value)}
                            placeholder="Sale Amount (Rs)"
                            className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono focus:outline-none text-slate-900 focus:ring-1 focus:ring-amber-500 disabled:bg-slate-50 disabled:text-slate-400 font-bold"
                          />
                          <button
                            type="submit"
                            disabled={isCurrentLocked || !creditName || !creditAmount}
                            className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold px-4 py-2 rounded-lg text-xs leading-none shrink-0 transition-colors disabled:opacity-30 cursor-pointer"
                          >
                            + Sale
                          </button>
                        </div>
                      </form>
                    </div>

                    {/* Add Credit Collection Form */}
                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-3">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-700 block">Record Debtor Cash Inflow</span>
                      <form onSubmit={(e) => {
                        e.preventDefault();
                        if (!collectName || !collectAmount) return;
                        registerTransaction({
                          type: 'collection',
                          name: collectName,
                          amount: parseFloat(collectAmount) || 0
                        });
                        setCollectName('');
                        setCollectAmount('');
                      }} className="space-y-2">
                        <Autocomplete
                          suggestions={debtors}
                          placeholder="Select Debtor Account..."
                          value={collectName}
                          disabled={isCurrentLocked}
                          onChange={(val) => setCollectName(val)}
                          onCreateCustom={handleCreateDebtor}
                        />
                        <div className="flex gap-2">
                          <input
                            type="number"
                            step="any"
                            value={collectAmount}
                            disabled={isCurrentLocked}
                            onChange={(e) => setCollectAmount(e.target.value)}
                            placeholder="Collection Amount (Rs)"
                            className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono focus:outline-none text-slate-900 focus:ring-1 focus:ring-emerald-500 disabled:bg-slate-50 disabled:text-slate-400 font-bold"
                          />
                          <button
                            type="submit"
                            disabled={isCurrentLocked || !collectName || !collectAmount}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 rounded-lg text-xs leading-none shrink-0 transition-colors disabled:opacity-30 cursor-pointer"
                          >
                            + Collect
                          </button>
                        </div>
                      </form>
                    </div>
                  </div>

                  {/* Dedicated separate tables for Credit Sales & Collections */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Dedicated Table 1: Today's Credit Sales */}
                    <div className="space-y-2">
                      <div className="flex justify-between items-center bg-amber-500/5 px-3 py-1.5 rounded-lg border border-amber-500/15">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-800">Credit Sales Out</span>
                        <span className="text-[11px] font-mono font-extrabold text-amber-700">
                          Total: Rs {currentComputation.totalCredits.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                      <div className="max-h-48 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50">
                        <table className="w-full border-collapse text-xs font-sans">
                          <thead>
                            <tr className="bg-slate-100 border-b border-slate-200 text-slate-650 font-bold uppercase text-[9px] tracking-wider">
                              <th className="p-2 text-left font-semibold">Debtor/Account head</th>
                              <th className="p-2 text-right font-semibold">Amount</th>
                              <th className="p-2 text-center font-semibold w-16">Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {transactions.filter(t => t.date === currentDate && t.type === 'credit_sale').length === 0 ? (
                              <tr>
                                <td colSpan={3} className="p-4 text-center text-slate-400 font-sans italic text-[11px]">
                                  No credit sales logged today.
                                </td>
                              </tr>
                            ) : (
                              transactions
                                .filter(t => t.date === currentDate && t.type === 'credit_sale')
                                .map(t => {
                                  const { isOriginal, isEdited, rowClass, nameClass, amountClass } = getTransactionStyles(t);
                                  return (
                                    <tr key={t.id} className={rowClass}>
                                      <td className={`${nameClass} p-2 break-words max-w-[120px]`}>
                                        {t.name}
                                        {!isOriginal && (
                                          <span className="ml-1 text-[8px] bg-red-100 text-red-800 px-1 py-0.5 rounded font-bold inline-block">
                                            Unlisted
                                          </span>
                                        )}
                                        {isEdited && (
                                          <span className="ml-1 text-[8px] bg-amber-100 text-amber-800 px-1 py-0.5 rounded font-bold inline-block">
                                            Edited
                                          </span>
                                        )}
                                      </td>
                                      <td className={`${amountClass} p-2`}>
                                        Rs {t.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                      </td>
                                      <td className="p-1 text-center whitespace-nowrap">
                                        <button
                                          onClick={() => setEditingTransaction(t)}
                                          disabled={isCurrentLocked}
                                          className="text-slate-400 hover:text-amber-700 p-1 rounded transition-colors disabled:opacity-20 cursor-pointer inline-flex items-center justify-center"
                                          title="Edit transaction"
                                        >
                                          <Pencil className="w-3.5 h-3.5 mr-1" />
                                        </button>
                                        <button
                                          onClick={() => removeTransaction(t.id, t.name)}
                                          disabled={isCurrentLocked}
                                          className="text-slate-400 hover:text-rose-650 p-1 rounded transition-colors disabled:opacity-20 cursor-pointer inline-flex items-center justify-center"
                                          title="Delete transaction"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </td>
                                    </tr>
                                  );
                                })
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Dedicated Table 2: Today's Collections */}
                    <div className="space-y-2">
                      <div className="flex justify-between items-center bg-emerald-500/5 px-3 py-1.5 rounded-lg border border-emerald-500/15">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800">Collections Cash In</span>
                        <span className="text-[11px] font-mono font-extrabold text-[#006e40]">
                          Total: Rs {currentComputation.totalCollections.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                      <div className="max-h-48 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50">
                        <table className="w-full border-collapse text-xs font-sans">
                          <thead>
                            <tr className="bg-slate-100 border-b border-slate-200 text-slate-650 font-bold uppercase text-[9px] tracking-wider">
                              <th className="p-2 text-left font-semibold">Debtor/Account head</th>
                              <th className="p-2 text-right font-semibold">Amount</th>
                              <th className="p-2 text-center font-semibold w-16">Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {transactions.filter(t => t.date === currentDate && t.type === 'collection').length === 0 ? (
                              <tr>
                                <td colSpan={3} className="p-4 text-center text-slate-400 font-sans italic text-[11px]">
                                  No collections logged today.
                                </td>
                              </tr>
                            ) : (
                              transactions
                                .filter(t => t.date === currentDate && t.type === 'collection')
                                .map(t => {
                                  const { isOriginal, isEdited, rowClass, nameClass, amountClass } = getTransactionStyles(t);
                                  return (
                                    <tr key={t.id} className={rowClass}>
                                      <td className={`${nameClass} p-2 break-words max-w-[120px]`}>
                                        {t.name}
                                        {!isOriginal && (
                                          <span className="ml-1 text-[8px] bg-red-100 text-red-800 px-1 py-0.5 rounded font-bold inline-block">
                                            Unlisted
                                          </span>
                                        )}
                                        {isEdited && (
                                          <span className="ml-1 text-[8px] bg-amber-100 text-amber-800 px-1 py-0.5 rounded font-bold inline-block">
                                            Edited
                                          </span>
                                        )}
                                      </td>
                                      <td className={`${amountClass} p-2`}>
                                        Rs {t.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                      </td>
                                      <td className="p-1 text-center whitespace-nowrap">
                                        <button
                                          onClick={() => setEditingTransaction(t)}
                                          disabled={isCurrentLocked}
                                          className="text-slate-400 hover:text-amber-700 p-1 rounded transition-colors disabled:opacity-20 cursor-pointer inline-flex items-center justify-center mr-1"
                                          title="Edit transaction"
                                        >
                                          <Pencil className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          onClick={() => removeTransaction(t.id, t.name)}
                                          disabled={isCurrentLocked}
                                          className="text-slate-400 hover:text-rose-650 p-1 rounded transition-colors disabled:opacity-20 cursor-pointer inline-flex items-center justify-center"
                                          title="Delete transaction"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </td>
                                    </tr>
                                  );
                                })
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                </div>

                {/* DAILY EXPENSES PANEL */}
                <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-4">
                  <div className="flex justify-between items-center border-b border-slate-250 pb-2">
                    <div className="flex items-center gap-2">
                      <FileText className="w-5 h-5 text-red-650" />
                      <h2 className="text-sm font-bold uppercase tracking-wide text-[#0f2b4a]">Daily Cash & Miscellaneous Expenses</h2>
                    </div>
                    <span className="text-xs text-slate-550 font-bold font-mono">
                      Expense Cash Total: Rs {currentComputation.totalExpenses.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </span>
                  </div>

                  {/* Add expense inline form */}
                  <form onSubmit={(e) => {
                    e.preventDefault();
                    if (!expenseName || !expenseAmount) return;
                    registerTransaction({
                      type: 'expense',
                      name: expenseName,
                      amount: parseFloat(expenseAmount) || 0
                    });
                    setExpenseName('');
                    setExpenseAmount('');
                  }} className="bg-slate-50 p-3 rounded-xl border border-slate-200 flex flex-col md:flex-row gap-3">
                    <div className="flex-1">
                      <Autocomplete
                        suggestions={expenseCategories}
                        placeholder="Expense Sub-Category..."
                        value={expenseName}
                        disabled={isCurrentLocked}
                        onChange={(val) => setExpenseName(val)}
                        onCreateCustom={handleCreateExpenseCat}
                      />
                    </div>
                    <div className="flex gap-2 shrink-0 md:w-56">
                      <input
                        type="number"
                        step="any"
                        value={expenseAmount}
                        disabled={isCurrentLocked}
                        onChange={(e) => setExpenseAmount(e.target.value)}
                        placeholder="Cost (Rs) / Net Income Negative"
                        className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono focus:outline-none text-slate-900 focus:ring-1 focus:ring-red-500 disabled:bg-slate-50 disabled:text-slate-400 font-bold"
                      />
                      <button
                        type="submit"
                        disabled={isCurrentLocked || !expenseName || !expenseAmount}
                        className="bg-rose-500 hover:bg-rose-600 text-white font-bold px-4 py-2 rounded-lg text-xs leading-none shrink-0 transition-colors disabled:opacity-30 cursor-pointer"
                      >
                        + Log
                      </button>
                    </div>
                  </form>

                  {/* Expense items table list */}
                  <div className="max-h-48 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50">
                    <table className="w-full border-collapse text-xs font-sans">
                      <thead>
                        <tr className="bg-slate-100 border-b border-slate-200 text-slate-650 font-bold uppercase text-[9px] tracking-wider">
                          <th className="p-2.5 text-left font-semibold">Expense Category</th>
                          <th className="p-2.5 text-right font-semibold">Debit Outflow</th>
                          <th className="p-2.5 text-center font-semibold w-16">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {transactions.filter(t => t.date === currentDate && t.type === 'expense').length === 0 ? (
                          <tr>
                            <td colSpan={3} className="p-4 text-center text-slate-500 font-sans italic">
                              No expense transaction elements listed on this day.
                            </td>
                          </tr>
                        ) : (
                          transactions
                            .filter(t => t.date === currentDate && t.type === 'expense')
                            .map(t => {
                              const { isOriginal, isEdited, rowClass, nameClass, amountClass } = getTransactionStyles(t);
                              return (
                                <tr key={t.id} className={rowClass}>
                                  <td className={`${nameClass} p-2`}>
                                    {t.name}
                                    {!isOriginal && (
                                      <span className="ml-1 text-[8px] bg-red-100 text-red-800 px-1 py-0.5 rounded font-bold inline-block">
                                        Unlisted
                                      </span>
                                    )}
                                    {isEdited && (
                                      <span className="ml-1 text-[8px] bg-amber-100 text-amber-800 px-1 py-0.5 rounded font-bold inline-block">
                                        Edited
                                      </span>
                                    )}
                                  </td>
                                  <td className={`${amountClass} p-2`}>
                                    Rs {t.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                  </td>
                                  <td className="p-1 text-center whitespace-nowrap">
                                    <button
                                      onClick={() => setEditingTransaction(t)}
                                      disabled={isCurrentLocked}
                                      className="text-slate-400 hover:text-amber-700 p-1 rounded transition-colors disabled:opacity-20 cursor-pointer inline-flex items-center justify-center mr-1"
                                      title="Edit transaction"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      onClick={() => removeTransaction(t.id, t.name)}
                                      disabled={isCurrentLocked}
                                      className="text-slate-400 hover:text-rose-650 p-1 rounded transition-colors disabled:opacity-20 cursor-pointer inline-flex items-center justify-center"
                                      title="Delete expense"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </td>
                                </tr>
                              );
                            })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

              </div>
            </div>

            {/* ================= BANK BOOK (Deposits, Withdrawals, Charges) ================= */}
            <section className="bg-white border border-slate-200 rounded-2xl p-4 lg:p-6 shadow-sm space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                <Landmark className="w-5 h-5 text-sky-600" />
                <h2 className="text-md font-bold uppercase text-[#0f2b4a] tracking-wide">🏦 Prabhu Bank Limited Transactions</h2>
              </div>

              {/* Add form row */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                {/* Add Deposit column card */}
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-3">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block font-sans">Record Cash Deposit Inflow (Cash register → Bank)</span>
                  <form onSubmit={(e) => {
                    e.preventDefault();
                    if (!bankDepDesc || !bankDepAmt) return;
                    registerTransaction({
                      type: 'deposit',
                      name: bankDepDesc,
                      amount: parseFloat(bankDepAmt) || 0
                    });
                    setBankDepDesc('');
                    setBankDepAmt('');
                  }} className="space-y-2">
                    <input
                      type="text"
                      disabled={isCurrentLocked}
                      value={bankDepDesc}
                      onChange={(e) => setBankDepDesc(e.target.value)}
                      placeholder="Bank Account Name / Deposit slip..."
                      className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-900 font-bold focus:outline-none"
                    />
                    <div className="flex gap-2">
                      <input
                        type="number"
                        disabled={isCurrentLocked}
                        value={bankDepAmt}
                        onChange={(e) => setBankDepAmt(e.target.value)}
                        placeholder="Deposit (Rs)"
                        className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-900 font-mono font-bold focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={isCurrentLocked || !bankDepDesc || !bankDepAmt}
                        className="bg-sky-600 hover:bg-sky-700 text-white font-bold px-3 py-1.5 rounded-lg text-xs leading-none shrink-0 transition-colors disabled:opacity-30 cursor-pointer"
                      >
                        + Deposit
                      </button>
                    </div>
                  </form>

                  {/* List of Deposits */}
                  <div className="max-h-32 overflow-y-auto text-xs space-y-1">
                    {transactions.filter(t => t.date === currentDate && t.type === 'deposit').map(t => {
                      const { isEdited, nameClass, amountClass } = getTransactionStyles(t);
                      return (
                        <div key={t.id} className="flex justify-between items-center bg-white p-2 rounded border border-slate-200 font-sans">
                          <div>
                            <strong className={`${nameClass} block`}>
                              {t.name}
                              {isEdited && (
                                <span className="ml-1 text-[8px] bg-amber-100 text-amber-800 px-1 py-0.2 rounded font-bold inline-block">
                                  Edited
                                </span>
                              )}
                            </strong>
                            <span className="text-[9px] text-slate-400 uppercase font-bold">In-Transit</span>
                          </div>
                          <div className="flex items-center gap-1.5 font-mono">
                            <span className={amountClass}>Rs {t.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                            <button
                              onClick={() => setEditingTransaction(t)}
                              disabled={isCurrentLocked}
                              className="text-slate-400 hover:text-amber-700 transition-colors disabled:opacity-20 cursor-pointer p-0.5 shrink-0"
                              title="Edit deposit"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => removeTransaction(t.id, t.name)}
                              disabled={isCurrentLocked}
                              className="text-slate-400 hover:text-rose-600 transition-colors disabled:opacity-20 cursor-pointer p-0.5 shrink-0"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Add Withdrawal column card */}
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-3">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block font-sans">Record Bank Cash Withdrawal (Bank → Cash register)</span>
                  <form onSubmit={(e) => {
                    e.preventDefault();
                    if (!bankWitDesc || !bankWitAmt) return;
                    registerTransaction({
                      type: 'withdrawal',
                      name: bankWitDesc,
                      amount: parseFloat(bankWitAmt) || 0
                    });
                    setBankWitDesc('');
                    setBankWitAmt('');
                  }} className="space-y-2">
                    <input
                      type="text"
                      disabled={isCurrentLocked}
                      value={bankWitDesc}
                      onChange={(e) => setBankWitDesc(e.target.value)}
                      placeholder="Cheque description..."
                      className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-900 font-bold focus:outline-none"
                    />
                    <div className="flex gap-2">
                      <input
                        type="number"
                        disabled={isCurrentLocked}
                        value={bankWitAmt}
                        onChange={(e) => setBankWitAmt(e.target.value)}
                        placeholder="Withdrawal (Rs)"
                        className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-900 font-mono font-bold focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={isCurrentLocked || !bankWitDesc || !bankWitAmt}
                        className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold px-3 py-1.5 rounded-lg text-xs leading-none shrink-0 transition-colors disabled:opacity-30 cursor-pointer"
                      >
                        + Withdraw
                      </button>
                    </div>
                  </form>

                  {/* List of Withdrawals */}
                  <div className="max-h-32 overflow-y-auto text-xs space-y-1">
                    {transactions.filter(t => t.date === currentDate && t.type === 'withdrawal').map(t => {
                      const { isEdited, nameClass, amountClass } = getTransactionStyles(t);
                      return (
                        <div key={t.id} className="flex justify-between items-center bg-white p-2 rounded border border-slate-200 font-sans">
                          <div>
                            <strong className={`${nameClass} block`}>
                              {t.name}
                              {isEdited && (
                                <span className="ml-1 text-[8px] bg-amber-100 text-amber-800 px-1 py-0.2 rounded font-bold inline-block">
                                  Edited
                                </span>
                              )}
                            </strong>
                            <span className="text-[9px] text-slate-500 uppercase font-bold">NOC</span>
                          </div>
                          <div className="flex items-center gap-1.5 font-mono">
                            <span className={amountClass}>Rs {t.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                            <button
                              onClick={() => setEditingTransaction(t)}
                              disabled={isCurrentLocked}
                              className="text-slate-400 hover:text-amber-700 transition-colors disabled:opacity-20 cursor-pointer p-0.5 shrink-0"
                              title="Edit withdrawal"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => removeTransaction(t.id, t.name)}
                              disabled={isCurrentLocked}
                              className="text-slate-400 hover:text-rose-600 transition-colors disabled:opacity-20 cursor-pointer p-0.5 shrink-0"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Add Charges / Interest card */}
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-3">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block font-sans">Record Bank Fees, Charges or Interest Costs</span>
                  <form onSubmit={(e) => {
                    e.preventDefault();
                    if (!bankChgDesc || !bankChgAmt) return;
                    registerTransaction({
                      type: 'charge',
                      name: bankChgDesc,
                      amount: parseFloat(bankChgAmt) || 0
                    });
                    setBankChgDesc('');
                    setBankChgAmt('');
                  }} className="space-y-2">
                    <input
                      type="text"
                      disabled={isCurrentLocked}
                      value={bankChgDesc}
                      onChange={(e) => setBankChgDesc(e.target.value)}
                      placeholder="VAT/Charge detail..."
                      className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-900 font-bold focus:outline-none"
                    />
                    <div className="flex gap-2">
                      <input
                        type="number"
                        disabled={isCurrentLocked}
                        value={bankChgAmt}
                        onChange={(e) => setBankChgAmt(e.target.value)}
                        placeholder="Charges Cost (Rs)"
                        className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-900 font-mono font-bold focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={isCurrentLocked || !bankChgDesc || !bankChgAmt}
                        className="bg-rose-500 hover:bg-rose-600 text-white font-bold px-3 py-1.5 rounded-lg text-xs leading-none shrink-0 transition-colors disabled:opacity-30 cursor-pointer"
                      >
                        + Charge
                      </button>
                    </div>
                  </form>

                  {/* List of Charges */}
                  <div className="max-h-32 overflow-y-auto text-xs space-y-1">
                    {transactions.filter(t => t.date === currentDate && t.type === 'charge').map(t => {
                      const { isEdited, nameClass, amountClass } = getTransactionStyles(t);
                      return (
                        <div key={t.id} className="flex justify-between items-center bg-white p-2 rounded border border-slate-200 font-sans">
                          <div>
                            <strong className={`${nameClass} block`}>
                              {t.name}
                              {isEdited && (
                                <span className="ml-1 text-[8px] bg-amber-100 text-amber-800 px-1 py-0.2 rounded font-bold inline-block">
                                  Edited
                                </span>
                              )}
                            </strong>
                            <span className="text-[9px] text-rose-700 bg-rose-50 border border-rose-100 px-1 py-0.5 rounded uppercase font-bold">Deduction</span>
                          </div>
                          <div className="flex items-center gap-1.5 font-mono">
                            <span className={amountClass}>Rs {t.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                            <button
                              onClick={() => setEditingTransaction(t)}
                              disabled={isCurrentLocked}
                              className="text-slate-400 hover:text-amber-700 transition-colors disabled:opacity-20 cursor-pointer p-0.5 shrink-0"
                              title="Edit charge"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => removeTransaction(t.id, t.name)}
                              disabled={isCurrentLocked}
                              className="text-slate-400 hover:text-rose-600 transition-colors disabled:opacity-20 cursor-pointer p-0.5 shrink-0"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

              </div>
            </section>
          </div>
        )}

        {/* ================= TAB 2: INVENTORY & NOC SUPPLIER LEDGER ================= */}
        {activeTab === 'stock' && (
          <div className="space-y-4">
            {/* Header info bar */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4 lg:p-6 shadow-sm flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
              <div className="space-y-1">
                <h2 className="text-lg font-black tracking-tight flex items-center gap-2 text-[#0f2b4a]">
                  <Layers className="w-5 h-5 text-sky-600" /> STOCK MANAGEMENT & NOC SUPPLIER LEDGERS
                </h2>
                <p className="text-xs text-slate-500">
                  Track continuous fuel reserves, purchases from supplier corporation (NOC), and payments records.
                </p>
              </div>

              {/* Date filtering ranges */}
              <div className="flex items-center gap-2">
                <div className="flex items-center bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl text-xs gap-2 text-slate-900 font-bold">
                  <span className="text-slate-500 uppercase font-bold text-[10px]">Date From</span>
                  <input
                    type="date"
                    value={stockStartDate}
                    onChange={(e) => setStockStartDate(e.target.value)}
                    className="bg-transparent text-slate-900 focus:outline-none cursor-pointer font-bold"
                  />
                  <span className="text-slate-500 uppercase font-bold text-[10px] ml-2">To</span>
                  <input
                    type="date"
                    value={stockEndDate}
                    onChange={(e) => setStockEndDate(e.target.value)}
                    className="bg-transparent text-slate-900 focus:outline-none cursor-pointer font-bold"
                  />
                </div>
                <button
                  onClick={pasteNocPurchaseData}
                  className="bg-[#0f2b4a] hover:bg-[#1e4675] text-white font-bold px-3 py-1.5 rounded-xl text-xs transition-colors cursor-pointer"
                >
                  📋 Paste NOC Data
                </button>
              </div>
            </div>

            {/* Bento-styled inventory grid */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
              
              {/* FUEL STOCK LEDGER (7/12 width) */}
              <div className="xl:col-span-7 bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-4">
                <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                  <span className="text-sm font-bold uppercase tracking-wide text-[#0f2b4a] block font-sans">⛽ Continuous Fuel Reserves Ledger</span>
                  <span className="text-xs text-slate-500 font-bold font-mono">
                    Calculated for range bounds specified
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-4 font-mono text-xs">
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2 text-slate-800">
                    <span className="text-[13px] text-slate-900 uppercase font-black tracking-wide block">PETROL LTR</span>
                    <strong className="text-3xl font-black text-emerald-800 block font-mono leading-none py-1">{currentComputation.closingPetrol.toFixed(2)} Ltr</strong>
                    <div className="text-[10px] text-slate-500 font-mono font-bold mt-1">
                      As of {currentDate} (Day Close)
                    </div>
                    <div className="text-[10px] text-slate-650 space-y-1 font-semibold pt-1.5 border-t border-slate-200">
                      <p>Opening: {currentComputation.openingPetrol.toFixed(2)} Ltr</p>
                      <p>Purchases range: {transactions.filter(t => t.date === currentDate && t.type === 'purchase').reduce((s,t)=>s+(t.petrolLitres||0), 0).toFixed(2)} Ltr</p>
                      <p>Today Sales: {currentComputation.petrolSalesLtr.toFixed(2)} Ltr</p>
                    </div>
                  </div>
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2 text-slate-800">
                    <span className="text-[13px] text-slate-900 uppercase font-black tracking-wide block">DIESEL LTR</span>
                    <strong className="text-3xl font-black text-indigo-800 block font-mono leading-none py-1">{currentComputation.closingDiesel.toFixed(2)} Ltr</strong>
                    <div className="text-[10px] text-slate-500 font-mono font-bold mt-1">
                      As of {currentDate} (Day Close)
                    </div>
                    <div className="text-[10px] text-slate-650 space-y-1 font-semibold pt-1.5 border-t border-slate-200">
                      <p>Opening: {currentComputation.openingDiesel.toFixed(2)} Ltr</p>
                      <p>Purchases range: {transactions.filter(t => t.date === currentDate && t.type === 'purchase').reduce((s,t)=>s+(t.dieselLitres||0), 0).toFixed(2)} Ltr</p>
                      <p>Today Sales: {currentComputation.dieselSalesLtr.toFixed(2)} Ltr</p>
                    </div>
                  </div>
                </div>

                {/* Purchase invoices recording box */}
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-3 text-slate-800">
                  <span className="text-[10px] font-bold text-[#0f2b4a] uppercase tracking-widest block font-sans">Record New Fuel Purchase Invoice (NOC)</span>
                  <form onSubmit={(e) => {
                    e.preventDefault();
                    const pLitres = parseFloat(purchPetrol) || 0;
                    const dLitres = parseFloat(purchDiesel) || 0;
                    const pCost = parseFloat(purchPetrolCost) || 0;
                    const dCost = parseFloat(purchDieselCost) || 0;
                    const totalCost = pCost + dCost;
                    
                    if (totalCost <= 0) return;
                    
                    registerTransaction({
                      type: 'purchase',
                      name: `NOC Purchase: ${pLitres || 0}L Petrol (Rs ${pCost.toLocaleString('en-IN')}), ${dLitres || 0}L Diesel (Rs ${dCost.toLocaleString('en-IN')})`,
                      amount: totalCost,
                      petrolLitres: pLitres,
                      dieselLitres: dLitres
                    });
                    setPurchPetrol('');
                    setPurchDiesel('');
                    setPurchPetrolCost('');
                    setPurchDieselCost('');
                  }} className="grid grid-cols-2 md:grid-cols-5 gap-3 items-end">
                    <div>
                      <label className="text-[10px] text-slate-500 font-bold uppercase block">Petrol Ltrs</label>
                      <input
                        type="number"
                        disabled={isCurrentLocked}
                        value={purchPetrol}
                        onChange={(e) => setPurchPetrol(e.target.value)}
                        placeholder="0.00"
                        className="w-full mt-1 bg-white border border-slate-200 rounded px-2 py-1 text-xs text-slate-900 font-bold focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-500 font-bold uppercase block">Petrol Cost (Rs)</label>
                      <input
                        type="number"
                        disabled={isCurrentLocked}
                        value={purchPetrolCost}
                        onChange={(e) => setPurchPetrolCost(e.target.value)}
                        placeholder="0.00"
                        className="w-full mt-1 bg-white border border-slate-200 rounded px-2 py-1 text-xs text-slate-900 font-bold focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-500 font-bold uppercase block">Diesel Ltrs</label>
                      <input
                        type="number"
                        disabled={isCurrentLocked}
                        value={purchDiesel}
                        onChange={(e) => setPurchDiesel(e.target.value)}
                        placeholder="0.00"
                        className="w-full mt-1 bg-white border border-slate-200 rounded px-2 py-1 text-xs text-slate-900 font-bold focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-500 font-bold uppercase block">Diesel Cost (Rs)</label>
                      <input
                        type="number"
                        disabled={isCurrentLocked}
                        value={purchDieselCost}
                        onChange={(e) => setPurchDieselCost(e.target.value)}
                        placeholder="0.00"
                        className="w-full mt-1 bg-white border border-slate-200 rounded px-2 py-1 text-xs text-slate-900 font-bold focus:outline-none"
                      />
                    </div>
                    <div className="col-span-2 md:col-span-1">
                      <button
                        type="submit"
                        disabled={isCurrentLocked || ((parseFloat(purchPetrolCost) || 0) + (parseFloat(purchDieselCost) || 0)) <= 0}
                        className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-1.5 rounded text-xs transition-colors disabled:opacity-30 cursor-pointer"
                      >
                        + Purchase
                      </button>
                    </div>
                  </form>
                </div>

                {/* Purchase list in range */}
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block pt-2 font-sans">Purchased invoices records list</span>
                <div className="max-h-60 overflow-y-auto rounded-lg border border-slate-200">
                  <table className="w-full border-collapse text-xs font-sans text-left">
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-200 text-slate-650 font-bold uppercase text-[9px] tracking-wider">
                        <th className="p-2.5">Date</th>
                        <th className="p-2.5">Product Litres</th>
                        <th className="p-2.5 text-right font-bold text-slate-700">Invoice Sum</th>
                        <th className="p-2.5 text-center w-12">Cancel</th>
                      </tr>
                    </thead>
                    <tbody>
                      {transactions.filter(t => t.date >= stockStartDate && t.date <= stockEndDate && t.type === 'purchase').length === 0 ? (
                        <tr>
                          <td colSpan={4} className="p-4 text-center text-slate-500 font-sans italic">
                            No purchases registered in this date range.
                          </td>
                        </tr>
                      ) : (
                        transactions
                          .filter(t => t.date >= stockStartDate && t.date <= stockEndDate && t.type === 'purchase')
                          .map(t => {
                            const { isEdited, rowClass, amountClass } = getTransactionStyles(t);
                            return (
                              <tr key={t.id} className={rowClass}>
                                <td className="p-2 font-mono text-slate-700 font-bold">
                                  {t.date}
                                  {isEdited && (
                                    <span className="ml-1 text-[8px] bg-amber-100 text-amber-800 px-1 py-0.5 rounded font-bold inline-block">
                                      Edited
                                    </span>
                                  )}
                                </td>
                                <td className="p-2 italic text-slate-600 font-semibold leading-tight text-[11px]">
                                  {t.petrolLitres ? `${t.petrolLitres.toFixed(1)}L Petrol ` : ''}
                                  {t.dieselLitres ? `${t.dieselLitres.toFixed(1)}L Diesel` : ''}
                                </td>
                                <td className={`${amountClass} p-2`}>
                                  Rs {t.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                </td>
                                <td className="p-1 text-center whitespace-nowrap">
                                  <button
                                    onClick={() => setEditingTransaction(t)}
                                    disabled={lockedDates.includes(t.date)}
                                    className="text-slate-400 hover:text-amber-700 p-1 rounded transition-colors disabled:opacity-20 cursor-pointer inline-flex items-center justify-center mr-1"
                                    title="Edit purchase"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => removeTransaction(t.id, t.name)}
                                    disabled={lockedDates.includes(t.date)}
                                    className="text-slate-400 hover:text-rose-650 p-1 rounded transition-colors disabled:opacity-20 cursor-pointer inline-flex items-center justify-center"
                                    title="Delete purchase"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              </tr>
                            );
                          })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* NOC LEDGER BOOK (5/12 width) */}
              <div className="xl:col-span-5 bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-4">
                <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                  <span className="text-sm font-bold uppercase tracking-wide text-[#0f2b4a] block font-sans">🚨 NOC Supplier Outstanding Account</span>
                  <span className="text-xs text-slate-550 font-bold font-mono">
                    Outstanding: Rs {currentComputation.closingNocDebt.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </span>
                </div>

                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs text-slate-700">
                  <div className="flex justify-between py-1.5 border-b border-slate-150 font-medium">
                    <span className="text-slate-550 font-semibold">Supplier Seed Outstanding:</span>
                    <strong className="text-slate-900 font-mono font-bold">Rs {SEED_NOC_DEBT.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-150 font-medium">
                    <span className="text-slate-550 font-semibold">Selected Net Purchases increment:</span>
                    <strong className="text-emerald-700 font-mono font-bold">
                      + Rs {transactions.filter(t => t.date >= stockStartDate && t.date <= stockEndDate && t.type === 'purchase').reduce((s,t)=>s+t.amount, 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </strong>
                  </div>
                  <div className="flex justify-between py-1.5 font-medium border-b border-slate-150">
                    <span className="text-slate-550 font-semibold">Selected Net Payments debit:</span>
                    <strong className="text-sky-700 font-mono font-bold">
                      - Rs {transactions.filter(t => t.date >= stockStartDate && t.date <= stockEndDate && isNocPaymentTransaction(t)).reduce((s,t)=>s+t.amount, 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </strong>
                  </div>
                </div>

                {/* Make NOC Payment Form */}
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-3">
                  <span className="text-[10px] font-bold text-[#0f2b4a] uppercase tracking-widest block font-sans">Record Bank Payment to NOC Supplier</span>
                  <form onSubmit={(e) => {
                    e.preventDefault();
                    if (!nocPayAmount) return;
                    // register transaction representing NOC payment
                    registerTransaction({
                      type: 'payment',
                      name: 'Payment to NOC Supplier Account',
                      amount: parseFloat(nocPayAmount) || 0
                    });
                    // automatically register a matching Bank Withdrawal transaction too!
                    registerTransaction({
                      type: 'withdrawal',
                      name: 'Cheque/Draft issued to NOC Supplier',
                      amount: parseFloat(nocPayAmount) || 0
                    });
                    setNocPayAmount('');
                  }} className="flex gap-2">
                    <input
                      type="number"
                      disabled={isCurrentLocked}
                      value={nocPayAmount}
                      onChange={(e) => setNocPayAmount(e.target.value)}
                      placeholder="Payment amount (Rs)"
                      className="w-full bg-white border border-slate-200 rounded px-3 py-1.5 text-xs text-slate-900 font-bold focus:outline-none focus:ring-1 focus:ring-sky-500 disabled:bg-slate-100 disabled:text-slate-400 font-bold"
                    />
                    <button
                      type="submit"
                      disabled={isCurrentLocked || !nocPayAmount}
                      className="bg-sky-600 hover:bg-sky-700 text-white font-bold px-4 py-1.5 rounded text-xs transition-colors disabled:opacity-30 cursor-pointer shrink-0"
                    >
                      + Save Pay
                    </button>
                  </form>
                </div>

                {/* NOC Account actions list in range */}
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block pt-2 font-sans">Registered payments range records</span>
                <div className="max-h-52 overflow-y-auto rounded-lg border border-slate-200">
                  <table className="w-full border-collapse text-xs font-sans text-left">
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-200 text-slate-650 font-bold uppercase text-[9px] tracking-wider">
                        <th className="p-2.5">Date</th>
                        <th className="p-2.5">Description</th>
                        <th className="p-2.5 text-right font-bold text-slate-700">Payment Debit</th>
                        <th className="p-2.5 text-center w-12">Cancel</th>
                      </tr>
                    </thead>
                    <tbody>
                      {transactions.filter(t => t.date >= stockStartDate && t.date <= stockEndDate && isNocPaymentTransaction(t)).length === 0 ? (
                        <tr>
                          <td colSpan={4} className="p-4 text-center text-slate-500 font-sans italic">
                            No payments registered in this date range.
                          </td>
                        </tr>
                      ) : (
                        transactions
                          .filter(t => t.date >= stockStartDate && t.date <= stockEndDate && isNocPaymentTransaction(t))
                          .map(t => {
                            const { isEdited, nameClass, amountClass, rowClass } = getTransactionStyles(t);
                            return (
                              <tr key={t.id} className={rowClass}>
                                <td className="p-2 font-mono text-slate-700 font-bold whitespace-nowrap">
                                  {t.date}
                                </td>
                                <td className={`${nameClass} p-2 text-[11px] leading-tight`}>
                                  {t.name}
                                  {isEdited && (
                                    <span className="ml-1 text-[8px] bg-amber-100 text-amber-805 px-1 py-0.5 rounded font-bold inline-block">
                                      Edited
                                    </span>
                                  )}
                                </td>
                                <td className={`${amountClass} p-2 whitespace-nowrap`}>
                                  Rs {t.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                </td>
                                <td className="p-1 text-center whitespace-nowrap">
                                  <button
                                    onClick={() => setEditingTransaction(t)}
                                    disabled={lockedDates.includes(t.date)}
                                    className="text-slate-400 hover:text-amber-700 p-1 rounded transition-colors disabled:opacity-20 cursor-pointer inline-flex items-center justify-center mr-1"
                                    title="Edit payment"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => removeTransaction(t.id, t.name)}
                                    disabled={lockedDates.includes(t.date)}
                                    className="text-slate-400 hover:text-rose-650 p-1 rounded transition-colors disabled:opacity-20 cursor-pointer inline-flex items-center justify-center"
                                    title="Delete payment"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              </tr>
                            );
                          })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

            </div>
          </div>
        )}

        {/* ================= TAB 3: CUSTOMER STATEMENT & GENERAL REPORTING ================= */}
        {activeTab === 'reporting' && (
          <div className="space-y-5">
            {/* Sub-Navigation Controls inside Reporting section */}
            <div className="flex bg-slate-100 p-1 rounded-xl self-start max-w-md text-xs font-bold gap-1 border border-slate-200">
              <button
                type="button"
                onClick={() => setActiveSubTab('standard')}
                className={`px-4 py-2 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeSubTab === 'standard'
                    ? 'bg-[#0f2b4a] text-white shadow-xs'
                    : 'text-slate-650 hover:text-slate-850 hover:bg-slate-200/40'
                }`}
              >
                📒 Standard Reports & Books
              </button>
              <button
                type="button"
                onClick={() => setActiveSubTab('ai')}
                className={`px-4 py-2 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeSubTab === 'ai'
                    ? 'bg-[#0f2b4a] text-white shadow-xs'
                    : 'text-slate-650 hover:text-slate-850 hover:bg-slate-200/40'
                }`}
              >
                ✨ AI Auditor Specialist (Admin)
              </button>
            </div>

            {activeSubTab === 'standard' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              
              {/* LEDGER SHEETS VIEWER PANEL (6/12 width) */}
              <div className="lg:col-span-12 xl:col-span-7 bg-white border border-slate-200 rounded-2xl p-4 lg:p-6 shadow-sm space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <BookOpen className="w-5 h-5 text-amber-600" />
                    <h2 className="text-md font-bold text-[#0f2b4a] uppercase tracking-wider">Dynamic Ledgers Books Statement</h2>
                  </div>
                  <p className="text-xs text-slate-500 font-medium">
                    Search for any Debtor outstanding ledger statement or individual cost sub-category flow report.
                  </p>
                </div>

                <div className="flex gap-2">
                  <Autocomplete
                    suggestions={[...debtors, ...expenseCategories]}
                    placeholder="Search Debtor name or Expense title..."
                    value={ledgerSearchQuery}
                    onChange={(val) => setLedgerSearchQuery(val)}
                  />
                  {ledgerSearchQuery && (
                    <button
                      onClick={() => {
                        setLedgerSearchQuery('');
                        setLedgerStartDate('');
                        setLedgerEndDate('');
                      }}
                      className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-2 rounded-lg text-xs font-bold leading-none shrink-0 border border-slate-200 cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>

                {/* Ledger Period date filters */}
                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block font-sans">
                      Filter Ledger Statement Period (Optional)
                    </span>
                    {(ledgerStartDate || ledgerEndDate) && (
                      <span className="text-[9px] bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded font-extrabold uppercase animate-pulse">
                        Active Period Cutoff
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                      <label className="text-[9px] font-bold text-slate-500 uppercase block mb-1">Start Date</label>
                      <input
                        type="date"
                        value={ledgerStartDate}
                        onChange={(e) => setLedgerStartDate(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-amber-500 font-mono text-slate-700 font-bold"
                      />
                    </div>
                    <div>
                      <label className="text-[9px] font-bold text-slate-500 uppercase block mb-1">End Date</label>
                      <input
                        type="date"
                        value={ledgerEndDate}
                        onChange={(e) => setLedgerEndDate(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-amber-500 font-mono text-slate-700 font-bold"
                      />
                    </div>
                    <div className="flex items-end gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          const end = new Date();
                          const start = new Date();
                          start.setDate(end.getDate() - 30);
                          const formatDate = (d: Date) => d.toISOString().split('T')[0];
                          setLedgerStartDate(formatDate(start));
                          setLedgerEndDate(formatDate(end));
                        }}
                        className="flex-1 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 py-1.5 px-1 rounded-lg text-[10px] font-extrabold transition-all cursor-pointer text-center h-[28px] flex items-center justify-center shadow-xs text-nowrap"
                      >
                        📅 Last 30 Days
                      </button>
                      {(ledgerStartDate || ledgerEndDate) && (
                        <button
                          type="button"
                          onClick={() => {
                            setLedgerStartDate('');
                            setLedgerEndDate('');
                          }}
                          className="bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-extrabold py-1.5 px-2.5 rounded-lg text-[10px] transition-all cursor-pointer h-[28px] flex items-center justify-center shrink-0 shadow-xs"
                          title="Reset dates to all-time"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Ledger dynamic rendering */}
                <AnimatePresence mode="wait">
                  {computedLedgerStatement ? (
                    <motion.div
                      key={computedLedgerStatement.name}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className="border border-slate-200 rounded-xl p-4 bg-slate-50 space-y-4 font-sans text-xs text-slate-800"
                    >
                      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 border-b border-slate-200 pb-3">
                        <div className="flex items-center justify-between sm:justify-start gap-4 flex-1">
                          <div>
                            <span className="text-[10px] text-slate-500 font-bold uppercase tracking-widest block font-sans">Account Title</span>
                            <strong className="text-md text-[#0f2b4a] font-extrabold">{computedLedgerStatement.name}</strong>
                          </div>
                          <button
                            type="button"
                            onClick={handleDownloadLedgerExcel}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] py-1.5 px-3 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs shrink-0"
                          >
                            <Download className="w-3.5 h-3.5" />
                            Download Excel
                          </button>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="text-[10px] text-slate-500 font-bold uppercase tracking-widest block font-sans">Ledger Classification</span>
                          <span className="px-2.5 py-0.5 bg-[#0f2b4a] text-white rounded-full border border-slate-350 font-bold tracking-wider uppercase text-[8px]">
                            {computedLedgerStatement.type}
                          </span>
                        </div>
                      </div>

                      {computedLedgerStatement.type === 'debtor' ? (
                        <>
                          {/* Active Period Label */}
                          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center bg-white p-2.5 rounded-xl border border-slate-200 text-[10px] text-slate-600 font-bold gap-2">
                            <span className="flex items-center gap-1">
                              📅 STATEMENT PERIOD: <strong className="text-indigo-900 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-150">{ledgerStartDate || 'All Time'}</strong> to <strong className="text-indigo-900 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-150">{ledgerEndDate || 'Present'}</strong>
                            </span>
                            {computedLedgerStatement.hasEstimates && (
                              <span className="text-[9px] bg-amber-50 text-amber-700 px-2 py-0.5 rounded border border-amber-250 flex items-center gap-1 font-semibold">
                                💡 Contains Estimated historical fuel quantites
                              </span>
                            )}
                          </div>

                          {/* Bento Box Summaries Card Grid */}
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                            {/* Card 1: Opening Balance Prior to Period */}
                            <div className="p-3 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-1">
                              <span className="text-[8px] text-slate-400 uppercase font-black tracking-widest block font-sans">Opening Balance</span>
                              <p className="text-xs font-bold font-mono text-slate-700 leading-snug">
                                Rs {computedLedgerStatement.openingBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                              </p>
                              <span className="text-[8px] text-slate-400 block font-medium leading-none">
                                {ledgerStartDate ? `Accumulated before ${ledgerStartDate}` : 'No previous offset'}
                              </span>
                            </div>

                            {/* Card 2: Period Debits (Sales) */}
                            <div className="p-3 bg-white rounded-xl border border-slate-205 shadow-2xs space-y-1 border-l-3 border-l-amber-500">
                              <span className="text-[8px] text-amber-600 uppercase font-black tracking-widest block font-sans">Period Sales Debit</span>
                              <p className="text-xs font-bold font-mono text-amber-700 leading-snug">
                                + Rs {computedLedgerStatement.totalDebits.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                              </p>
                              <span className="text-[8px] text-slate-400 block font-medium leading-none">
                                Credit purchases in period
                              </span>
                            </div>

                            {/* Card 3: Period Credits (Cash Received) */}
                            <div className="p-3 bg-white rounded-xl border border-slate-205 shadow-2xs space-y-1 border-l-3 border-l-emerald-500">
                              <span className="text-[8px] text-emerald-600 uppercase font-black tracking-widest block font-sans">Period Cash Credit</span>
                              <p className="text-xs font-bold font-mono text-emerald-700 leading-snug">
                                - Rs {computedLedgerStatement.totalCredits.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                              </p>
                              <span className="text-[8px] text-slate-400 block font-medium leading-none">
                                Debt payments cleared
                              </span>
                            </div>

                            {/* Card 4: Net/Ending Outstanding Balance */}
                            <div className="p-3 bg-[#0f2b4a] text-white rounded-xl border border-[#091e34] shadow-xs space-y-1">
                              <span className="text-[8px] text-indigo-200 uppercase font-black tracking-widest block font-sans">Outstanding Balance</span>
                              <p className="text-xs font-extrabold font-mono text-amber-350 leading-snug">
                                Rs {computedLedgerStatement.cumulativeBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                              </p>
                              <span className="text-[8px] text-indigo-200/70 block font-medium leading-none">
                                Net liability at the period end
                              </span>
                            </div>
                          </div>

                          {/* Litres Volume Period Panel */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[10px] font-bold text-slate-650 bg-white border border-slate-200 p-2.5 rounded-xl">
                            <span className="flex items-center gap-1.5 justify-center sm:justify-start">
                              ⛽ Diesel Volume Sold in Period: <strong className="text-amber-800 text-xs font-mono">{computedLedgerStatement.totalDieselLitres?.toFixed(1) || '0.0'} Ltr</strong>
                              {computedLedgerStatement.hasEstimates && (
                                <span className="text-[8px] font-medium text-slate-400 italic">(*Includes Estimates)</span>
                              )}
                            </span>
                            <span className="flex items-center gap-1.5 justify-center sm:justify-end border-t sm:border-t-0 border-slate-100 pt-1.5 sm:pt-0">
                              ⛽ Petrol Volume Sold in Period: <strong className="text-sky-700 text-xs font-mono">{computedLedgerStatement.totalPetrolLitres?.toFixed(1) || '0.0'} Ltr</strong>
                            </span>
                          </div>

                          {/* Detailed accounts listing */}
                          <div className="space-y-1.5">
                            <div className="flex justify-between items-center text-[10px] font-bold uppercase text-slate-500 tracking-wider px-1">
                              <span>Statement Transactions Logs</span>
                              <span>Showing {computedLedgerStatement.rows.length} records</span>
                            </div>
                            <div className="max-h-72 overflow-y-auto rounded-xl border border-slate-200 bg-white">
                              <table className="w-full text-left border-collapse text-xs font-sans">
                                <thead>
                                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[9px] tracking-wider whitespace-nowrap">
                                    <th className="py-2 px-3">Date</th>
                                    <th className="py-2 px-3">Type / Particulars</th>
                                    <th className="py-2 px-3 text-right">Fuel Qty (Ltr)</th>
                                    <th className="py-2 px-3 text-right">Diesel Rate (Rs)</th>
                                    <th className="py-2 px-3 text-right">Debit (Sale Rs)</th>
                                    <th className="py-2 px-3 text-right">Credit (Collect Rs)</th>
                                    <th className="py-2 px-3 text-right pr-4">Balance (Rs)</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {/* Opening balance row from history */}
                                  {ledgerStartDate && computedLedgerStatement.openingBalance !== 0 && (
                                    <tr className="border-b border-slate-100 bg-amber-50/20 italic text-slate-650 font-medium">
                                      <td className="py-2.5 px-3 font-mono text-slate-450 font-bold">Prior to {ledgerStartDate}</td>
                                      <td className="py-2.5 px-3 text-slate-500">
                                        <span className="px-2 py-0.5 bg-slate-100 border border-slate-200 rounded text-[9px] font-bold text-slate-600 uppercase">
                                          Opening Balance
                                        </span>
                                      </td>
                                      <td className="py-2.5 px-3 text-right font-mono text-slate-600 font-semibold text-[10px]">
                                        {computedLedgerStatement.priorDiesel > 0 ? `${computedLedgerStatement.priorDiesel.toFixed(1)} Ltr` : '—'}
                                      </td>
                                      <td className="py-2.5 px-3 text-right font-mono text-slate-400">—</td>
                                      <td className="py-2.5 px-3 text-right font-mono text-slate-400">—</td>
                                      <td className="py-2.5 px-3 text-right font-mono text-slate-400">—</td>
                                      <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-605 pr-4">
                                        Rs {computedLedgerStatement.openingBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                      </td>
                                    </tr>
                                  )}

                                  {computedLedgerStatement.rows.length === 0 ? (
                                    <tr>
                                      <td colSpan={7} className="py-8 text-center text-slate-400 italic">
                                        No transactions recorded within selected date cutoff period.
                                      </td>
                                    </tr>
                                  ) : (
                                    computedLedgerStatement.rows.map(row => {
                                      const isSale = row.type === 'credit_sale';
                                      const rowRate = row.isOpeningBalance ? 0 : (dayConfigs[row.date]?.dieselRate || (row.debit > 0 && row.dieselLitres > 0 ? row.debit / row.dieselLitres : 226.30));

                                      return (
                                        <tr key={row.id} className="border-b border-slate-100 hover:bg-slate-50/80 transition-colors">
                                          <td className="py-2 px-3 font-mono text-slate-700 font-bold">{row.date}</td>
                                          <td className="py-2 px-3">
                                            {row.isOpeningBalance ? (
                                              <span className="px-1.5 py-0.5 bg-blue-55 text-blue-800 border border-blue-250/50 rounded-md text-[9px] font-bold uppercase">
                                                Opening Balance Base
                                              </span>
                                            ) : row.type === 'credit_sale' ? (
                                              <span className="px-1.5 py-0.5 bg-amber-50 text-amber-800 border border-amber-250/50 rounded-md text-[9px] font-bold uppercase">
                                                Credit Sale
                                              </span>
                                            ) : (
                                              <span className="px-1.5 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-250/50 rounded-md text-[9px] font-bold uppercase">
                                                Collection
                                              </span>
                                            )}
                                          </td>
                                          <td className="py-2 px-3 text-right font-mono text-slate-600 font-semibold text-[10px]">
                                            {row.dieselLitres > 0 ? `${row.dieselLitres.toFixed(1)} Ltr` : '—'}
                                          </td>
                                          <td className="py-2 px-3 text-right font-mono text-slate-600 font-semibold text-[10px]">
                                            {isSale && rowRate > 0 ? `Rs ${rowRate.toFixed(2)}` : '—'}
                                          </td>
                                          <td className="py-2 px-3 text-right font-mono text-rose-700 font-semibold">
                                            {row.debit > 0 ? `Rs ${row.debit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '—'}
                                          </td>
                                          <td className="py-2 px-3 text-right font-mono text-emerald-700 font-semibold">
                                            {row.credit > 0 ? `Rs ${row.credit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '—'}
                                          </td>
                                          <td className="py-2 px-3 text-right font-mono font-bold text-slate-900 pr-4">
                                            Rs {row.balance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                          </td>
                                        </tr>
                                      );
                                    })
                                  )}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        </>
                      ) : (
                        <>
                          {/* Active Period Label */}
                          <div className="flex justify-between items-center bg-white p-2.5 rounded-xl border border-slate-200 text-[10px] text-slate-600 font-bold">
                            <span className="flex items-center gap-1">
                              📅 STATEMENT PERIOD: <strong className="text-indigo-900 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-150">{ledgerStartDate || 'All Time'}</strong> to <strong className="text-indigo-900 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-150">{ledgerEndDate || 'Present'}</strong>
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            <div className="p-3 bg-white rounded-xl border border-slate-200 text-center shadow-2xs">
                              <span className="text-[9px] text-slate-450 uppercase font-black block font-sans">Period Outflow Sum</span>
                              <p className="text-md font-bold font-mono text-red-600 mt-1">
                                Rs {computedLedgerStatement.total.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                              </p>
                            </div>
                            <div className="p-3 bg-[#0f2b4a] text-white rounded-xl border border-slate-800 text-center shadow-2xs">
                              <span className="text-[9px] text-indigo-200 uppercase font-black block font-sans font-semibold">Cumulative Outflow (All-Time)</span>
                              <p className="text-md font-bold font-mono text-amber-350 mt-1">
                                Rs {computedLedgerStatement.grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                              </p>
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <span className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">Expense Outflows list</span>
                            <div className="max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-white">
                              <table className="w-full text-left border-collapse text-xs font-sans">
                                <thead>
                                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[9px] tracking-wider">
                                    <th className="py-2.5 px-3">Date</th>
                                    <th className="py-2.5 px-3">Particular Classification</th>
                                    <th className="py-2.5 px-3 text-right pr-4">Outflow Amount (Rs)</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {computedLedgerStatement.rows.length === 0 ? (
                                    <tr>
                                      <td colSpan={3} className="py-6 text-center text-slate-400 italic">
                                        No expenses registered in selected period.
                                      </td>
                                    </tr>
                                  ) : (
                                    computedLedgerStatement.rows.map(row => (
                                      <tr key={row.id} className="border-b border-slate-100 hover:bg-slate-50/80 transition-colors">
                                        <td className="py-2 px-3 font-mono text-slate-705 font-bold">{row.date}</td>
                                        <td className="py-2 px-3 text-slate-600">Cost registered and debited</td>
                                        <td className="py-2 px-3 text-right font-mono text-red-700 font-extrabold pr-4">
                                          Rs {row.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                        </td>
                                      </tr>
                                    ))
                                  )}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        </>
                      )}
                    </motion.div>
                  ) : (
                    <div className="border border-dashed border-slate-250 rounded-xl p-8 text-center text-slate-500 font-sans italic text-xs">
                      No customer account or charge sub-category currently queried. Type a name above to parse historical reports instantly.
                    </div>
                  )}
                </AnimatePresence>
              </div>

              {/* CONTROLS & REPORTING DOWNLOAD (5/12 width) */}
              <div className="lg:col-span-12 xl:col-span-5 bg-white border border-slate-200 rounded-2xl p-4 lg:p-6 shadow-sm space-y-6">
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-[#0f2b4a] uppercase tracking-wider font-sans">Reports & Data Sync Systems</h3>
                  <p className="text-xs text-slate-500 font-medium">
                    Export offline CSV ledgers, download backups or restore database state seamlessly.
                  </p>
                </div>

                <div className="space-y-3">
                  {/* CSV Export Current Sheet */}
                  <button
                    onClick={handleExportCSV}
                    className="w-full bg-slate-50 hover:bg-slate-100 border border-slate-205 text-slate-800 hover:text-slate-950 rounded-xl p-3 flex items-center justify-between transition-colors text-xs font-semibold cursor-pointer"
                  >
                    <div className="flex items-center gap-2 text-left">
                      <FileText className="w-5 h-5 text-emerald-700 shrink-0" />
                      <div>
                        <span className="font-bold">Export CSV Sheet</span>
                        <span className="text-[10px] text-slate-500 block">Download current unposted/posted sheet</span>
                      </div>
                    </div>
                    <Download className="w-4 h-4 text-slate-550 shrink-0" />
                  </button>

                  {/* Day Book export modal button */}
                  <button
                    onClick={() => setShowDayBookModal(true)}
                    className="w-full bg-slate-50 hover:bg-slate-100 border border-slate-205 text-slate-800 hover:text-slate-950 rounded-xl p-3 flex items-center justify-between transition-colors text-xs font-semibold cursor-pointer"
                  >
                    <div className="flex items-center gap-2 text-left">
                      <BookOpen className="w-5 h-5 text-amber-600 shrink-0" />
                      <div>
                        <span className="font-bold">Generate HTML Day Book PDF</span>
                        <span className="text-[10px] text-slate-500 block">Create formatted printable statement books</span>
                      </div>
                    </div>
                    <Printer className="w-4 h-4 text-slate-550 shrink-0" />
                  </button>

                  {/* Manage Directories modal button */}
                  <button
                    onClick={() => {
                      setDirectorySearch('');
                      setOpeningBalanceDebtor('');
                      setOpeningBalanceDate(currentDate);
                      setOpeningBalanceAmount('');
                      setShowDirectoryModal(true);
                    }}
                    className="w-full bg-slate-50 hover:bg-slate-100 border border-slate-205 text-slate-800 hover:text-slate-950 rounded-xl p-3 flex items-center justify-between transition-colors text-xs font-semibold cursor-pointer animate-pulse"
                    id="manage-directories-btn"
                  >
                    <div className="flex items-center gap-2 text-left">
                      <UserCheck className="w-5 h-5 text-indigo-700 shrink-0" />
                      <div>
                        <span className="font-bold">Manage Directories & Ledgers</span>
                        <span className="text-[10px] text-slate-500 block">Delete misspelled or mistaken debtor name or expense head</span>
                      </div>
                    </div>
                    <Layers className="w-4 h-4 text-indigo-500 shrink-0" />
                  </button>

                  <div className="h-px bg-slate-200"></div>

                  {/* Full Backup Download */}
                  <button
                    onClick={exportFullBackup}
                    className="w-full bg-slate-50 hover:bg-slate-100 border border-slate-205 text-slate-800 hover:text-slate-950 rounded-xl p-3 flex items-center justify-between transition-colors text-xs font-semibold cursor-pointer"
                  >
                    <div className="flex items-center gap-2 text-left">
                      <Database className="w-5 h-5 text-sky-700 shrink-0" />
                      <div>
                        <span className="font-bold">Download Full Database Backup</span>
                        <span className="text-[10px] text-slate-500 block">Save transactions and settings as JSON file</span>
                      </div>
                    </div>
                    <Download className="w-4 h-4 text-slate-550 shrink-0" />
                  </button>

                  {/* Restore database */}
                  <div className="relative">
                    <input
                      type="file"
                      accept=".json"
                      id="data-import-input"
                      onChange={importFullBackup}
                      className="hidden"
                    />
                    <label
                      htmlFor="data-import-input"
                      className="w-full bg-slate-50 hover:bg-slate-100 border border-slate-205 text-slate-800 hover:text-slate-950 rounded-xl p-3 flex items-center justify-between transition-all cursor-pointer text-xs font-semibold"
                    >
                      <div className="flex items-center gap-2 text-left">
                        <Upload className="w-5 h-5 text-rose-650 shrink-0" />
                        <div>
                          <span className="font-bold">Restore Database Backup</span>
                          <span className="text-[10px] text-slate-500 block">Load transactions from a saved JSON file</span>
                        </div>
                      </div>
                      <Plus className="w-4 h-4 text-slate-550 shrink-0" />
                    </label>
                  </div>
                </div>
              </div>

            </div>

            {/* FULL-WIDTH HISTORICAL DATA INTEGRATION GUIDE */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 lg:p-8 shadow-sm space-y-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-150 pb-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="bg-[#0f2b4a]/5 text-[#0f2b4a] font-bold text-[10px] uppercase tracking-widest px-2.5 py-1 rounded-md border border-[#0f2b4a]/10">
                      Operator Guidelines
                    </span>
                    <span className="bg-emerald-50 text-emerald-800 font-bold text-[10px] uppercase tracking-widest px-2.5 py-1 rounded-md border border-emerald-100 flex items-center gap-1">
                      👑 Tally & CSV Integration Active
                    </span>
                  </div>
                  <h3 className="text-lg font-black text-[#0f2b4a] tracking-tight mt-1 font-sans">
                    Historical Data Backfilling & Tally/Excel Lodgement Guide
                  </h3>
                  <p className="text-xs text-slate-500 font-semibold">
                    Step-by-step documentation to migrate your historical bookkeeping, Tally XML sheets, or offline spreadsheets into this real-time ledger.
                  </p>
                </div>

                {/* Primary Admin Date Unlocker Action Button in Header */}
                <div className="shrink-0 bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-2 max-w-xs">
                  <div className="flex items-start gap-2">
                    <Unlock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <span className="text-[10px] font-black text-amber-900 block uppercase tracking-wider">Prior Dates Lock status</span>
                      <p className="text-[9px] text-amber-700 leading-normal font-semibold">
                        Currently: <strong>{lockedDates.length}</strong> dates are locked. Clear locks to allow past data entries.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleUnlockAllPriorDates}
                    className="w-full bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-[11px] py-1.5 px-3 rounded-lg transition-colors shadow-sm cursor-pointer flex items-center justify-center gap-1 focus:outline-none"
                  >
                    <Unlock className="w-3 h-3" /> Unlock All Prior Dates
                  </button>
                </div>
              </div>

              {/* Steps or Information Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-justify">
                
                {/* COLUMN 1: MECHANICS OF CASCADING */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-slate-805">
                    <div className="bg-blue-100 text-blue-800 p-2 rounded-lg font-black text-xs shrink-0 w-8 h-8 flex items-center justify-center">
                      1
                    </div>
                    <h4 className="font-extrabold text-sm text-[#0f2b4a]">Underpinning Balance Cascades</h4>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed font-semibold">
                    This accounting ledger is designed with physical balance-cascading. When you enter historical data on a given day (for example, Rs 10,000 cash balance or 500 liters of diesel fuel), <strong>you only write changes for that calendar date.</strong>
                  </p>
                  <p className="text-xs text-slate-600 leading-relaxed font-semibold">
                    Our database compilation engine automatically rolls over and recalculates all subsequent days' Opening Cash Book, Bank balances, and physical Petrol/Diesel Stock reserves. This ensures zero double-entry and error-free chronological progression.
                  </p>
                </div>

                {/* COLUMN 2: TALLY XML ENTRY TECHNIQUE */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-slate-850">
                    <div className="bg-amber-100 text-amber-800 p-2 rounded-lg font-black text-xs shrink-0 w-8 h-8 flex items-center justify-center">
                      2
                    </div>
                    <h4 className="font-extrabold text-sm text-[#0f2b4a]">Tally XML Data Mapping</h4>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed font-semibold">
                    If you maintain books of accounts on <strong>Tally ERP / TallyPrime</strong>, follow these mappings to transfer logs into our system:
                  </p>
                  <ul className="text-xs text-slate-600 space-y-2 font-semibold font-mono">
                    <li className="flex items-start gap-1.5">
                      <span className="text-amber-650 font-black mt-0.5">•</span>
                      <span><strong className="text-amber-900">Nozzle meter:</strong> Input the cumulative closing physical readings. System calculates value differences vs cash totals.</span>
                    </li>
                    <li className="flex items-start gap-1.5">
                      <span className="text-amber-650 font-black mt-0.5">•</span>
                      <span><strong className="text-amber-900">Ledger Credits:</strong> Pull Debit Voucher summaries for custom debtors (e.g. Basnet, Tara Dai) and save under Credit Sales.</span>
                    </li>
                    <li className="flex items-start gap-1.5">
                      <span className="text-amber-650 font-black mt-0.5">•</span>
                      <span><strong className="text-amber-900">Bank Transfers:</strong> contra-vouchers mapping to bank deposits (Cash-to-Bank) or ATM withdrawals (Bank-to-Cash).</span>
                    </li>
                    <li className="flex items-start gap-1.5">
                      <span className="text-amber-650 font-black mt-0.5">•</span>
                      <span><strong className="text-amber-900">NOC Purchases:</strong> Create purchase records with accurate liters and bill totals to increment fuel stock.</span>
                    </li>
                  </ul>
                </div>

                {/* COLUMN 3: SEQUENTIAL BACKFILLING PROTOCOL */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-slate-850">
                    <div className="bg-emerald-100 text-emerald-800 p-2 rounded-lg font-black text-xs shrink-0 w-8 h-8 flex items-center justify-center">
                      3
                    </div>
                    <h4 className="font-extrabold text-sm text-[#0f2b4a]">Chronological Entry Order</h4>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed font-semibold">
                    To prevent discrepancy leaks, enter historical dates in chronological sequence (past oldest to newest):
                  </p>
                  <ol className="text-xs text-slate-600 space-y-1.5 font-bold list-decimal pl-4 leading-relaxed">
                    <li>Select historical target date in header date-picker.</li>
                    <li>Verify sales rates of Petrol/Diesel match Tally records for that date.</li>
                    <li>Update nozzle meter limits under the 'Stock Inventory' tab.</li>
                    <li>Input credits, collections, bank records, and fuel purchases.</li>
                    <li>Review cash book balance on bottom summary bar.</li>
                    <li>Click <strong>Draft • Lock & Post</strong>, then move forward to the next day.</li>
                  </ol>
                </div>

              </div>
              
              {/* Note callout */}
              <div className="bg-slate-50 rounded-xl p-4 border border-slate-150 flex items-center gap-3">
                <div className="bg-[#0f2b4a] text-white p-2.5 rounded-lg shrink-0">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div className="text-xs">
                  <p className="font-black text-[#0f2b4a]">💡 Need Custom Automated Imports?</p>
                  <p className="text-slate-500 leading-normal font-semibold text-justify">
                    If you have raw offline <code>.csv</code> sheets or Tally XML backup fragments, you can export our schema configuration by clicking <strong>Export CSV Sheet</strong> above to match columns, or prepare a merged file for direct import using database recovery.
                  </p>
                </div>
              </div>
            </div>
            {/* End of activeSubTab standard */}
              </div>
            )}

            {activeSubTab === 'ai' && (
              <div className="space-y-4">
                {!isAdminLoggedIn ? (
                  <div className="max-w-md mx-auto bg-white border border-slate-200 rounded-2xl p-6 shadow-md mt-6 space-y-6">
                    <div className="text-center space-y-2">
                      <div className="mx-auto w-12 h-12 bg-amber-50 rounded-full flex items-center justify-center border border-amber-200">
                        <Unlock className="w-6 h-6 text-amber-600 animate-pulse" />
                      </div>
                      <h4 className="text-md font-black text-slate-800 uppercase tracking-tight">Admin Authentication Required</h4>
                      <p className="text-xs text-slate-500 leading-relaxed font-semibold text-center">
                        Please enter the administrator credentials of Prakash to access the AI Auditor panel.
                      </p>
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        setAdminLoginError('');
                        if (adminUsernameInput === 'Prakash' && adminPasswordInput === 'Vsewa@98510') {
                          setIsAdminLoggedIn(true);
                          localStorage.setItem('phatkeshwari_admin_logged_in', 'true');
                          showToast('Admin authentication successful!', 'success');
                        } else {
                          setAdminLoginError('Invalid username or password. Check credentials and retry.');
                          showToast('Authentication failed!', 'warn');
                        }
                      }}
                      className="space-y-4"
                    >
                      <div>
                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest block mb-1 text-left">Username</label>
                        <input
                          type="text"
                          required
                          value={adminUsernameInput}
                          onChange={(e) => setAdminUsernameInput(e.target.value)}
                          placeholder="e.g. Prakash"
                          className="w-full bg-slate-50 border border-slate-250 text-slate-900 rounded-xl px-3 py-2 text-xs font-bold focus:ring-1 focus:ring-sky-500 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest block mb-1 text-left">Password</label>
                        <input
                          type="password"
                          required
                          value={adminPasswordInput}
                          onChange={(e) => setAdminPasswordInput(e.target.value)}
                          placeholder="••••••••••••••"
                          className="w-full bg-slate-50 border border-slate-250 text-slate-900 rounded-xl px-3 py-2 text-xs font-bold focus:ring-1 focus:ring-sky-500 focus:outline-none"
                        />
                      </div>

                      {adminLoginError && (
                        <div className="bg-rose-50 border border-rose-200 text-rose-700 text-[11px] p-2.5 rounded-lg font-bold text-left">
                          ⚠️ {adminLoginError}
                        </div>
                      )}

                      <button
                        type="submit"
                        className="w-full bg-[#0f2b4a] hover:bg-slate-800 text-white font-extrabold text-xs py-2.5 px-4 rounded-xl transition-all shadow-sm cursor-pointer"
                      >
                        Authenticate Admin
                      </button>
                    </form>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex justify-end">
                      <button
                        onClick={() => {
                          setIsAdminLoggedIn(false);
                          localStorage.removeItem('phatkeshwari_admin_logged_in');
                          showToast('Admin logged out successfully', 'info');
                        }}
                        className="text-xs text-rose-650 hover:text-rose-750 font-bold flex items-center gap-1 cursor-pointer bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg hover:bg-slate-100 transition-colors"
                      >
                        🔒 Logout Admin Panel
                      </button>
                    </div>
                    
                    {/* Collapsible System Setup / Seed Configurations Section */}
                    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-left">
                      <button
                        onClick={() => setIsLaunchSettingsExpanded(!isLaunchSettingsExpanded)}
                        className="w-full flex items-center justify-between font-bold text-slate-800 text-xs text-left cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          ⚙️ System Launch Settings & Opening Balances
                        </span>
                        <span className="text-sky-600 font-extrabold">{isLaunchSettingsExpanded ? '▲ Hide' : '▼ Expand & Edit'}</span>
                      </button>

                      {isLaunchSettingsExpanded && (
                        <div className="mt-4 pt-4 border-t border-slate-200 space-y-4">
                          <p className="text-[11px] text-slate-500 font-medium">
                            Set the initial ledger launch date and starting balance sheets here. All subsequent days' cash, bank, stock, and NOC balances will automatically cascade re-calculate.
                          </p>
                          
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div>
                              <p className="text-[10px] font-black text-[#0f2b4a] uppercase mb-1">Ledger Start Date</p>
                              <input
                                type="date"
                                value={tempLaunchDate}
                                onChange={(e) => setTempLaunchDate(e.target.value)}
                                className="w-full bg-white border border-slate-250 text-slate-900 rounded-lg px-2.5 py-1.5 text-xs font-bold focus:ring-1 focus:ring-sky-505 focus:outline-none"
                              />
                            </div>
                            <div>
                              <p className="text-[10px] font-black text-[#0f2b4a] uppercase mb-1">Opening Cash Balance (Rs.)</p>
                              <input
                                type="number"
                                step="0.01"
                                value={tempInitCash}
                                onChange={(e) => setTempInitCash(parseFloat(e.target.value) || 0)}
                                className="w-full bg-white border border-slate-250 text-slate-900 rounded-lg px-2.5 py-1.5 text-xs font-bold focus:ring-1 focus:ring-sky-505 focus:outline-none font-mono"
                              />
                            </div>
                            <div>
                              <p className="text-[10px] font-black text-[#0f2b4a] uppercase mb-1">Opening Bank Balance (Rs.)</p>
                              <input
                                type="number"
                                step="0.01"
                                value={tempInitBank}
                                onChange={(e) => setTempInitBank(parseFloat(e.target.value) || 0)}
                                className="w-full bg-white border border-slate-250 text-slate-900 rounded-lg px-2.5 py-1.5 text-xs font-bold focus:ring-1 focus:ring-sky-505 focus:outline-none font-mono"
                              />
                            </div>
                            <div>
                              <p className="text-[10px] font-black text-[#0f2b4a] uppercase mb-1">Opening NOC Debt Balance (Rs.)</p>
                              <input
                                type="number"
                                step="0.01"
                                value={tempInitNocDebt}
                                onChange={(e) => setTempInitNocDebt(parseFloat(e.target.value) || 0)}
                                className="w-full bg-white border border-slate-250 text-slate-900 rounded-lg px-2.5 py-1.5 text-xs font-bold focus:ring-1 focus:ring-sky-505 focus:outline-none font-mono"
                              />
                            </div>
                            <div>
                              <p className="text-[10px] font-black text-[#0f2b4a] uppercase mb-1">Opening Petrol Stock (Ltrs)</p>
                              <input
                                type="number"
                                step="0.01"
                                value={tempInitPetrol}
                                onChange={(e) => setTempInitPetrol(parseFloat(e.target.value) || 0)}
                                className="w-full bg-white border border-slate-250 text-slate-900 rounded-lg px-2.5 py-1.5 text-xs font-bold focus:ring-1 focus:ring-sky-505 focus:outline-none font-mono"
                              />
                            </div>
                            <div>
                              <p className="text-[10px] font-black text-[#0f2b4a] uppercase mb-1">Opening Diesel Stock (Ltrs)</p>
                              <input
                                type="number"
                                step="0.01"
                                value={tempInitDiesel}
                                onChange={(e) => setTempInitDiesel(parseFloat(e.target.value) || 0)}
                                className="w-full bg-white border border-slate-250 text-slate-900 rounded-lg px-2.5 py-1.5 text-xs font-bold focus:ring-1 focus:ring-sky-505 focus:outline-none font-mono"
                              />
                            </div>
                          </div>

                          <div className="border-t border-slate-200 pt-3">
                            <span className="text-[10px] font-black text-[#0f2b4a] uppercase tracking-wider block mb-2">Opening Nozzle Meter Readings</span>
                            <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
                              {Object.keys(tempInitNozzleMeters).map(nozId => (
                                <div key={nozId}>
                                  <label className="text-[9px] text-slate-500 font-black block mb-0.5 truncate">{nozId}</label>
                                  <input
                                    type="number"
                                    step="0.01"
                                    value={tempInitNozzleMeters[nozId] || 0}
                                    onChange={(e) => {
                                      const val = parseFloat(e.target.value) || 0;
                                      setTempInitNozzleMeters(prev => ({ ...prev, [nozId]: val }));
                                    }}
                                    className="w-full bg-white border border-slate-250 text-slate-900 rounded-lg px-1.5 py-1 text-[11px] font-bold focus:ring-1 focus:ring-sky-505 focus:outline-none font-mono"
                                  />
                                </div>
                              ))}
                            </div>
                          </div>

                          <div className="flex justify-end gap-2 pt-2">
                            <button
                              onClick={() => {
                                setTempLaunchDate(actualStartDate);
                                setTempInitCash(initialCash);
                                setTempInitBank(initialBank);
                                setTempInitPetrol(initialPetrol);
                                setTempInitDiesel(initialDiesel);
                                setTempInitNocDebt(initialNocDebt);
                                setTempInitNozzleMeters({ ...initialNozzleMeters });
                                setIsLaunchSettingsExpanded(false);
                                showToast('Settings changes discarded', 'info');
                              }}
                              className="bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer"
                            >
                              Discard
                            </button>
                            <button
                              onClick={() => {
                                if (!tempLaunchDate) {
                                  showToast('Please specify a valid start date', 'warn');
                                  return;
                                }
                                setActualStartDate(tempLaunchDate);
                                setInitialCash(tempInitCash);
                                setInitialBank(tempInitBank);
                                setInitialPetrol(tempInitPetrol);
                                setInitialDiesel(tempInitDiesel);
                                setInitialNocDebt(tempInitNocDebt);
                                setInitialNozzleMeters(tempInitNozzleMeters);

                                let targetDate = currentDate;
                                if (currentDate < tempLaunchDate) {
                                  targetDate = tempLaunchDate;
                                  setCurrentDate(tempLaunchDate);
                                  localStorage.setItem('phatkeshwari_current_date', tempLaunchDate);
                                }

                                localStorage.setItem('phatkeshwari_actual_start_date', tempLaunchDate);
                                localStorage.setItem('phatkeshwari_initial_cash', String(tempInitCash));
                                localStorage.setItem('phatkeshwari_initial_bank', String(tempInitBank));
                                localStorage.setItem('phatkeshwari_initial_petrol', String(tempInitPetrol));
                                localStorage.setItem('phatkeshwari_initial_diesel', String(tempInitDiesel));
                                localStorage.setItem('phatkeshwari_initial_noc_debt', String(tempInitNocDebt));
                                localStorage.setItem('phatkeshwari_initial_nozzle_meters', JSON.stringify(tempInitNozzleMeters));

                                showToast('🚀 Launch configuration updated successfully! Recalculating all days...', 'success');
                                setIsLaunchSettingsExpanded(false);

                                // Push freshest configs directly to database
                                saveToCloud(
                                  transactions,
                                  nozzleReadings,
                                  dayConfigs,
                                  lockedDates,
                                  debtors,
                                  expenseCategories,
                                  targetDate,
                                  {
                                    actualStartDate: tempLaunchDate,
                                    initialCash: tempInitCash,
                                    initialBank: tempInitBank,
                                    initialPetrol: tempInitPetrol,
                                    initialDiesel: tempInitDiesel,
                                    initialNocDebt: tempInitNocDebt,
                                    initialNozzleMeters: tempInitNozzleMeters
                                  }
                                );
                              }}
                              className="bg-[#0f2b4a] hover:bg-slate-800 text-white font-extrabold px-4 py-1.5 rounded-lg text-xs transition-all cursor-pointer"
                            >
                              Save & Cascade Recalculate
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    <AISmartAuditor
                      date={currentDate}
                      currentComputation={currentComputation}
                      yesterdayComputation={yesterdayComputation}
                      transactionsCount={transactions.filter(t => t.date === currentDate).length}
                      nozzlesCount={Object.keys(currentComputation.nozzleLitres).length}
                      computations={computations}
                    />
                  </div>
                )}
              </div>
            )}

          </div>
        )}

      </div>

      {/* ================= MODAL: PRINT DAY BOOK DURATION CONFIGS ================= */}
      <AnimatePresence>
        {showDayBookModal && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white border border-slate-200 rounded-2xl w-full max-w-md p-6 relative shadow-2xl font-sans"
            >
              <button
                onClick={() => setShowDayBookModal(false)}
                className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="space-y-4">
                <div className="space-y-1">
                  <h3 className="text-md font-bold text-[#0f2b4a] flex items-center gap-2">
                    <Printer className="w-5 h-5 text-sky-605" />
                    Day Book Range Configuration
                  </h3>
                  <p className="text-xs text-slate-500 font-medium">
                    Specify the date range bounds to compile. This outputs a beautiful, separate printing-optimized tab page.
                  </p>
                </div>

                <div className="space-y-3 pt-2">
                  <div>
                    <label className="text-[10px] font-bold text-slate-550 uppercase tracking-widest block mb-1">Start Date Range</label>
                    <input
                      type="date"
                      value={dayBookStart}
                      min={actualStartDate}
                      onChange={(e) => setDayBookStart(e.target.value)}
                      className="w-full bg-white border border-slate-250 text-slate-900 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-sky-500 font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-550 uppercase tracking-widest block mb-1">End Date Range</label>
                    <input
                      type="date"
                      value={dayBookEnd}
                      min={dayBookStart}
                      onChange={(e) => setDayBookEnd(e.target.value)}
                      className="w-full bg-white border border-slate-250 text-slate-900 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-sky-500 font-bold"
                    />
                  </div>
                </div>

                <div className="pt-4 flex gap-3 justify-end">
                  <button
                    onClick={() => setShowDayBookModal(false)}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs px-4 py-2 rounded-lg transition-colors border border-slate-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => {
                      printDayBookReport();
                      setShowDayBookModal(false);
                    }}
                    className="bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs px-5 py-2 rounded-lg shadow-sm transition-colors cursor-pointer"
                  >
                    Generate Report
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ================= MODAL: EDIT INDIVIDUAL TRANSACTION ================= */}
      <AnimatePresence>
        {editingTransaction && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg p-6 relative shadow-2xl font-sans text-slate-800"
            >
              <button
                onClick={() => setEditingTransaction(null)}
                className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="space-y-4">
                <div className="space-y-1">
                  <h3 className="text-md font-bold text-[#0f2b4a] flex items-center gap-2">
                    <Pencil className="w-5 h-5 text-amber-600" />
                    Edit Transaction Entry
                  </h3>
                  <p className="text-xs text-slate-550 font-medium leading-relaxed">
                    Modify the selected transaction properties. This automatically updates your cash balances, stock records, and supplier outstandings across all cascading dates in real-time.
                  </p>
                </div>

                <div className="space-y-3 pt-2">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-1">Transaction Type</label>
                      <input
                        type="text"
                        disabled
                        value={editingTransaction.type.toUpperCase().replace('_', ' ')}
                        className="w-full bg-slate-50 border border-slate-200 text-slate-500 rounded-lg px-3 py-2 text-xs font-bold focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-1">Entry Date</label>
                      <input
                        type="date"
                        disabled
                        value={editingTransaction.date}
                        className="w-full bg-slate-50 border border-slate-200 text-slate-500 rounded-lg px-3 py-2 text-xs font-mono font-bold focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-1">
                      {editingTransaction.type === 'expense'
                        ? 'Expense Category / Sub-head'
                        : (editingTransaction.type === 'credit_sale' || editingTransaction.type === 'collection')
                        ? 'Debtor / Customer Account Name'
                        : 'Particulars / Description'}
                    </label>
                    {editingTransaction.type === 'expense' ? (
                      <Autocomplete
                        value={editName}
                        onChange={setEditName}
                        suggestions={expenseCategories}
                        onCreateCustom={handleCreateExpenseCat}
                        placeholder="Select or type expense category..."
                      />
                    ) : (editingTransaction.type === 'credit_sale' || editingTransaction.type === 'collection') ? (
                      <Autocomplete
                        value={editName}
                        onChange={setEditName}
                        suggestions={debtors}
                        onCreateCustom={handleCreateDebtor}
                        placeholder="Select or type customer account..."
                      />
                    ) : (
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        placeholder="Enter label..."
                        className="w-full bg-white border border-slate-250 text-slate-900 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-sky-500 font-bold"
                      />
                    )}
                  </div>

                  {editingTransaction.type === 'purchase' ? (
                    <div className="space-y-3 p-3 bg-amber-50/40 rounded-xl border border-amber-200/50">
                      <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wider block">Purchase Invoice Breakdown</span>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-1">Petrol Litres Purchased</label>
                          <input
                            type="number"
                            step="any"
                            value={editPetrol}
                            onChange={(e) => setEditPetrol(e.target.value)}
                            className="w-full bg-white border border-slate-250 text-slate-900 rounded-lg px-3 py-1.5 text-xs font-mono focus:ring-1 focus:ring-sky-500 font-bold"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-1">Diesel Litres Purchased</label>
                          <input
                            type="number"
                            step="any"
                            value={editDiesel}
                            onChange={(e) => setEditDiesel(e.target.value)}
                            className="w-full bg-white border border-slate-250 text-slate-900 rounded-lg px-3 py-1.5 text-xs font-mono focus:ring-1 focus:ring-sky-500 font-bold"
                          />
                        </div>
                      </div>
                    </div>
                  ) : null}

                  {editingTransaction.type === 'credit_sale' ? (
                    <div className="space-y-3 p-3 bg-indigo-50/40 rounded-xl border border-indigo-200/50">
                      <span className="text-[10px] font-bold text-indigo-800 uppercase tracking-wider block">Credit Fuel Sale Details</span>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-1">Petrol Litres Sold</label>
                          <input
                            type="number"
                            step="any"
                            value={editPetrol}
                            onChange={(e) => setEditPetrol(e.target.value)}
                            className="w-full bg-white border border-slate-250 text-slate-900 rounded-lg px-3 py-1.5 text-xs font-mono focus:ring-1 focus:ring-sky-500 font-bold"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-1">Diesel Litres Sold</label>
                          <input
                            type="number"
                            step="any"
                            value={editDiesel}
                            onChange={(e) => setEditDiesel(e.target.value)}
                            className="w-full bg-white border border-slate-250 text-slate-900 rounded-lg px-3 py-1.5 text-xs font-mono focus:ring-1 focus:ring-sky-500 font-bold"
                          />
                        </div>
                      </div>
                    </div>
                  ) : null}

                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-1">Rupee Amount (Rs)</label>
                    <input
                      type="number"
                      step="any"
                      value={editAmount}
                      onChange={(e) => setEditAmount(e.target.value)}
                      placeholder="Cost / Money value"
                      className="w-full bg-white border border-slate-250 text-slate-900 rounded-lg px-3 py-2 text-xs font-mono focus:ring-1 focus:ring-sky-500 font-bold"
                    />
                  </div>
                </div>

                <div className="pt-4 flex gap-3 justify-end border-t border-slate-100">
                  <button
                    onClick={() => setEditingTransaction(null)}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs px-4 py-2 rounded-lg transition-colors border border-slate-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSaveEdit}
                    disabled={
                      !editName || 
                      !editAmount ||
                      (editingTransaction.type === 'expense' && !expenseCategories.includes(editName)) ||
                      ((editingTransaction.type === 'credit_sale' || editingTransaction.type === 'collection') && !debtors.includes(editName))
                    }
                    className="bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs px-5 py-2 rounded-lg shadow-sm transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    Save Changes
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ================= MODAL: DIRECTORY DIRECTIVES MANAGEMENT ================= */}
      <AnimatePresence>
        {showDirectoryModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white border border-slate-200 rounded-2xl w-full max-w-xl p-6 relative shadow-2xl font-sans text-slate-800"
            >
              <button
                onClick={() => setShowDirectoryModal(false)}
                className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="space-y-4">
                <div className="space-y-1">
                  <h3 className="text-md font-bold text-[#0f2b4a] flex items-center gap-2">
                    <UserCheck className="w-5 h-5 text-indigo-700" />
                    Manage Directories & custom Ledgers
                  </h3>
                  <p className="text-xs text-slate-550 font-medium leading-relaxed">
                    View active directory registers. Delete misspelled, mistaken, or obsolete debtor accounts and custom expense heads to clean up your search dropdowns.
                  </p>
                </div>

                {/* Tabs selection */}
                <div className="flex border-b border-slate-200 justify-start">
                  <button
                    type="button"
                    onClick={() => {
                      setDirectoryTab('debtors');
                      setDirectorySearch('');
                    }}
                    className={`flex-1 py-1.5 text-xs font-bold border-b-2 transition-all cursor-pointer text-center ${
                      directoryTab === 'debtors'
                        ? 'border-indigo-600 text-indigo-600 bg-indigo-50/10'
                        : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Debtor Accounts ({debtors.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDirectoryTab('expenses');
                      setDirectorySearch('');
                    }}
                    className={`flex-1 py-1.5 text-xs font-bold border-b-2 transition-all cursor-pointer text-center ${
                      directoryTab === 'expenses'
                        ? 'border-indigo-600 text-indigo-600 bg-indigo-50/10'
                        : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Expense Sub-Categories ({expenseCategories.length})
                  </button>
                </div>

                {/* Search Bar */}
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                  <input
                    type="text"
                    value={directorySearch}
                    onChange={(e) => setDirectorySearch(e.target.value)}
                    placeholder={
                      directoryTab === 'debtors'
                        ? "Search debtor account names..."
                        : "Search expense titles..."
                    }
                    className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:bg-white font-semibold"
                  />
                </div>

                {/* List View with deletion action */}
                <div className="border border-slate-150 rounded-xl overflow-hidden bg-slate-50/30">
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-150">
                    {(() => {
                      const itemsList = directoryTab === 'debtors' ? debtors : expenseCategories;
                      const filteredList = itemsList.filter(item =>
                        item.toLowerCase().includes(directorySearch.toLowerCase())
                      );

                      if (filteredList.length === 0) {
                        return (
                          <div className="p-8 text-center text-xs text-slate-400 font-medium">
                            No matching items found in directory.
                          </div>
                        );
                      }

                      return filteredList.map(item => {
                        const isSystemDefault =
                          directoryTab === 'debtors'
                            ? DEFAULT_DEBTORS.includes(item)
                            : DEFAULT_EXPENSE_CATEGORIES.includes(item);

                        const isUsed = transactions.some(t => t.name === item);

                        return (
                          <div
                            key={item}
                            className="bg-white px-3.5 py-2 flex items-center justify-between hover:bg-slate-50/50 transition-colors group"
                          >
                            <div className="flex items-center gap-2 min-w-0 pr-2 col-span-1">
                              <span className="text-xs font-bold text-slate-800 truncate">
                                {item}
                              </span>
                              {!isSystemDefault ? (
                                <span className="text-[8px] font-extrabold bg-[#e0f2fe] text-[#0369a1] px-1.5 py-0.5 rounded tracking-wider uppercase shrink-0">
                                  Custom
                                </span>
                              ) : (
                                <span className="text-[8px] font-bold bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded shrink-0">
                                  System
                                </span>
                              )}
                              {isUsed && (
                                <span className="text-[8px] font-bold bg-amber-55 text-amber-800 border border-amber-200/50 px-1.5 py-0.5 rounded shrink-0 flex items-center gap-0.5" title="This ledger has transactions recorded and cannot be deleted to prevent vacant rows">
                                  <Lock className="w-2.5 h-2.5 text-amber-600" />
                                  In Use
                                </span>
                              )}
                            </div>

                            {isUsed ? (
                              <span 
                                className="text-[9px] font-bold text-slate-400 bg-slate-50 border border-slate-150 px-1.5 py-0.5 rounded-md cursor-not-allowed select-none flex items-center gap-1"
                                title="Cannot delete: this ledger has logged transactions"
                              >
                                <Lock className="w-2.5 h-2.5 text-slate-450" />
                                Locked (In Use)
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  if (window.confirm(`Are you sure you want to remove "${item}" from the directory list?`)) {
                                    if (directoryTab === 'debtors') {
                                      handleRemoveDebtor(item);
                                    } else {
                                      handleRemoveExpenseCat(item);
                                    }
                                  }
                                }}
                                className="text-slate-400 hover:text-red-600 transition-colors p-1.5 hover:bg-red-50 rounded-lg cursor-pointer shrink-0"
                                title={`Remove ${item}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        );
                      });
                    })()}
                  </div>
                </div>

                {/* Debtor accounts setup section for opening balance */}
                {directoryTab === 'debtors' && (
                  <div className="border border-slate-200/80 rounded-xl bg-slate-50 p-4 space-y-4">
                    <div className="space-y-1">
                      <h4 className="text-xs font-bold text-indigo-950 flex items-center gap-1.5 uppercase tracking-wider">
                        <Calendar className="w-4 h-4 text-indigo-700" />
                        📅 Ledger Opening Balances Setup
                      </h4>
                      <p className="text-[10px] text-slate-500 font-medium">
                        Manually inject or edit a starting liability/credit sale opening balance for a debtor to any date of choice. This cascades into all future running ledgers automatically.
                      </p>
                    </div>

                    {/* Add opening balance Form */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                      <div className="sm:col-span-4">
                        <label className="text-[9px] font-bold text-slate-500 uppercase block mb-1">Debtor Account</label>
                        <select
                          value={openingBalanceDebtor}
                          onChange={(e) => setOpeningBalanceDebtor(e.target.value)}
                          className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-700 font-sans"
                        >
                          <option value="">-- Select Debtor --</option>
                          {debtors.map(d => (
                            <option key={d} value={d}>{d}</option>
                          ))}
                        </select>
                      </div>

                      <div className="sm:col-span-3">
                        <label className="text-[9px] font-bold text-slate-500 uppercase block mb-1">Date of Choice</label>
                        <input
                          type="date"
                          value={openingBalanceDate}
                          onChange={(e) => setOpeningBalanceDate(e.target.value)}
                          className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-xs font-bold focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono text-slate-700 h-[32px]"
                        />
                      </div>

                      <div className="sm:col-span-3">
                        <label className="text-[9px] font-bold text-slate-500 uppercase block mb-1">Balance (Rs.)</label>
                        <input
                          type="number"
                          placeholder="Amount in Rs."
                          value={openingBalanceAmount}
                          onChange={(e) => setOpeningBalanceAmount(e.target.value)}
                          className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-xs font-bold focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-700 font-sans h-[32px]"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (!openingBalanceDebtor) {
                              showToast('Please select a debtor account.', 'warn');
                              return;
                            }
                            if (!openingBalanceDate) {
                              showToast('Please select a starting date of choice.', 'warn');
                              return;
                            }
                            const amt = parseFloat(openingBalanceAmount);
                            if (isNaN(amt) || amt <= 0) {
                              showToast('Please enter a valid balance amount greater than zero.', 'warn');
                              return;
                            }

                            // Create a custom opening balance transaction
                            const newOpBal: Transaction = {
                              id: crypto.randomUUID(),
                              date: openingBalanceDate,
                              type: 'credit_sale',
                              name: openingBalanceDebtor,
                              amount: amt,
                              isOpeningBalance: true,
                              timestamp: new Date().toISOString()
                            };

                            // Double check if there's already an opening balance for this debtor on that date
                            const exists = transactions.some(t => t.name === openingBalanceDebtor && t.date === openingBalanceDate && t.isOpeningBalance);
                            if (exists) {
                              if (!window.confirm(`An opening balance already exists for ${openingBalanceDebtor} on ${openingBalanceDate}. Do you want to add another one?`)) {
                                return;
                              }
                            }

                            triggerStateUpdate([...transactions, newOpBal], nozzleReadings, dayConfigs);
                            setOpeningBalanceAmount('');
                            showToast(`Opening balance set for ${openingBalanceDebtor} on ${openingBalanceDate} successfully.`, 'success');
                          }}
                          className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs py-2 px-1.5 rounded-lg shadow-sm transition-all cursor-pointer h-[32px] flex items-center justify-center text-center leading-none"
                        >
                          Add Balance
                        </button>
                      </div>
                    </div>

                    {/* Listing of set opening balances */}
                    <div className="space-y-1.5">
                      <span className="text-[9px] font-black tracking-widest text-[#0f2b4a] uppercase block font-sans">
                        Configured Opening Balances ({transactions.filter(t => t.type === 'credit_sale' && t.isOpeningBalance).length})
                      </span>
                      {(() => {
                        const ops = transactions.filter(t => t.type === 'credit_sale' && t.isOpeningBalance);
                        if (ops.length === 0) {
                          return (
                            <p className="text-[10px] text-slate-400 font-medium italic">
                              No historical opening balances are injected yet. The ledger defaults to 0 prior to any recorded days.
                            </p>
                          );
                        }

                        return (
                          <div className="max-h-36 overflow-y-auto rounded-lg border border-slate-200/60 bg-white divide-y divide-slate-100">
                            {ops.map(op => (
                              <div key={op.id} className="flex justify-between items-center py-2 px-3 text-xs">
                                <div className="space-y-0.5">
                                  <span className="font-extrabold text-slate-800">{op.name}</span>
                                  <div className="flex gap-2 text-[9px] font-bold text-slate-450 font-mono">
                                    <span>🗓️ {op.date}</span>
                                    <span>•</span>
                                    <span className="text-indigo-600 uppercase">Opening Offset</span>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2.5">
                                  <span className="font-bold text-slate-900 font-mono">
                                    Rs {op.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (window.confirm(`Delete the opening balance of Rs ${op.amount} for ${op.name} on ${op.date}?`)) {
                                        const filtered = transactions.filter(t => t.id !== op.id);
                                        triggerStateUpdate(filtered, nozzleReadings, dayConfigs);
                                        showToast(`Deleted opening balance successfully.`, 'success');
                                      }
                                    }}
                                    className="text-slate-400 hover:text-rose-650 p-1.5 hover:bg-rose-50 rounded-lg cursor-pointer shrink-0 transition-colors"
                                    title="Delete this offset"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                )}

                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setShowDirectoryModal(false)}
                    className="bg-[#0f2b4a] hover:bg-slate-800 text-white font-bold text-xs px-5 py-2 rounded-lg shadow-sm transition-colors cursor-pointer"
                  >
                    Done Managing
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );

  // -----------------------------------------
  // PRIVATE INTERNALS / HELPERS
  // -----------------------------------------
  
  // Paste NOC Purchase invoice text helper
  function pasteNocPurchaseData() {
    handlePasteNocPurchase();
  }

  // Dynamic helper to resolve nozzle closing value of previous day
  // Opening nozzle meter read of Day T must equal closing read of Day T-1
  function runningNozzleClosesForToday(nozzleId: string, activeDateStr: string): number {
    const dates = getDatesRange(actualStartDate, activeDateStr);
    let lastKnownVal = initialNozzleMeters[nozzleId] !== undefined ? initialNozzleMeters[nozzleId] : DEFAULT_METER_READINGS[nozzleId];
    
    // Scan chronological days before active date, locating the latest specified closing value
    for (let i = 0; i < dates.length; i++) {
      const d = dates[i];
      if (d === activeDateStr) break;
      const read = nozzleReadings[d]?.[nozzleId];
      if (read !== undefined) {
        lastKnownVal = read.close;
      }
    }
    return lastKnownVal;
  }
}
