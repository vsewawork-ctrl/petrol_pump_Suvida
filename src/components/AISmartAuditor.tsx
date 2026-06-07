import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Sparkles, 
  RefreshCw, 
  Send, 
  CheckCircle, 
  AlertTriangle, 
  TrendingUp, 
  Coins, 
  MessageSquare, 
  HelpCircle,
  Clock,
  ChevronRight,
  ShieldAlert,
  Bot
} from "lucide-react";
import Markdown from "react-markdown";
import { DayComputation } from "../types";

interface AISmartAuditorProps {
  date: string;
  currentComputation: DayComputation;
  yesterdayComputation: DayComputation | null;
  transactionsCount: number;
  nozzlesCount: number;
  computations?: { [date: string]: DayComputation };
}

interface Message {
  role: "user" | "model";
  content: string;
}

export const AISmartAuditor: React.FC<AISmartAuditorProps> = ({
  date,
  currentComputation,
  yesterdayComputation,
  transactionsCount,
  nozzlesCount,
  computations,
}) => {
  const [auditMode, setAuditMode] = useState<"single" | "range">("single");
  const [startDateRange, setStartDateRange] = useState<string>(date);
  const [endDateRange, setEndDateRange] = useState<string>(date);

  const [auditReport, setAuditReport] = useState<string>("");
  const [isAuditing, setIsAuditing] = useState<boolean>(false);
  const [auditError, setAuditError] = useState<string>("");

  const [messages, setMessages] = useState<Message[]>([
    {
      role: "model",
      content: `Hello! I am your AI Ledger Advisor. I have loaded context for **${date}**. You can ask me to analyze transactions, help debug stock differences, or draft daily operational updates. How can I assist you today?`
    }
  ]);
  const [userInput, setUserInput] = useState<string>("");
  const [isChatting, setIsChatting] = useState<boolean>(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Suggested prompt templates
  const SUGGESTIONS = [
    { label: "Analyze cash flow", prompt: "Summarize today's cash flow in detailed, bulleted numbers." },
    { label: "Check fuel stock discrepancies", prompt: "Explain the current Petrol and Diesel stocks. Are there negative balances?" },
    { label: "Draft update for Owner", prompt: "Draft a concise daily status update for the petroleum store owner." },
    { label: "Compare with yesterday", prompt: "Contrast today's opening with yesterday's closing cash and bank figures." }
  ];

  // Auto-scroll chat to bottom
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isChatting]);

  // Handle running the audit report for single day
  const handleRunAudit = async () => {
    setIsAuditing(true);
    setAuditError("");
    setAuditReport("");

    try {
      const response = await fetch("/api/gemini/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date,
          currentComputation,
          yesterdayComputation,
          transactionsCount,
          nozzlesCount,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to contact the server auditor service.");
      }

      const data = await response.json();
      if (data.error) {
        throw new Error(data.error);
      }

      setAuditReport(data.text);
    } catch (err: any) {
      console.error(err);
      setAuditError(err.message || "Something went wrong while executing the AI audit.");
    } finally {
      setIsAuditing(false);
    }
  };

  // Handle Range Audit Calculation & Querying
  const handleRunRangeAudit = async (start: string, end: string) => {
    if (!computations) return;
    setIsAuditing(true);
    setAuditError("");
    setAuditReport("");

    // Calculate metrics across the range safely in chronological order
    const dates = [];
    let curr = new Date(start);
    const stop = new Date(end);
    while (curr <= stop) {
      const yStr = curr.getFullYear() + "-" + String(curr.getMonth() + 1).padStart(2, '0') + "-" + String(curr.getDate()).padStart(2, '0');
      dates.push(yStr);
      curr.setDate(curr.getDate() + 1);
    }

    let initialCash = 0;
    let finalCash = 0;
    let initialBank = 0;
    let finalBank = 0;
    let totalSales = 0;
    let totalCreditSales = 0;
    let totalCollections = 0;
    let cashWithdrawals = 0;
    let totalDeposits = 0;
    let totalExpenses = 0;
    let startPetrol = 0;
    let endPetrol = 0;
    let startDiesel = 0;
    let endDiesel = 0;

    if (dates.length > 0) {
      const firstComp = computations[dates[0]];
      const lastComp = computations[dates[dates.length - 1]];

      initialCash = firstComp ? firstComp.openingCash : 0;
      finalCash = lastComp ? lastComp.closingCash : 0;
      initialBank = firstComp ? firstComp.openingBank : 0;
      finalBank = lastComp ? lastComp.closingBank : 0;

      startPetrol = firstComp ? firstComp.openingPetrol : 0;
      endPetrol = lastComp ? lastComp.closingPetrol : 0;
      startDiesel = firstComp ? firstComp.openingDiesel : 0;
      endDiesel = lastComp ? lastComp.closingDiesel : 0;

      dates.forEach(d => {
        const comp = computations[d];
        if (comp) {
          totalSales += comp.totalSalesAmt || 0;
          totalCreditSales += comp.totalCredits || 0;
          totalCollections += comp.totalCollections || 0;
          cashWithdrawals += comp.cashWithdrawals || 0;
          totalDeposits += comp.totalDeposits || 0;
          totalExpenses += comp.totalExpenses || 0;
        }
      });
    }

    try {
      const response = await fetch("/api/gemini/range_audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startDate: start,
          endDate: end,
          metrics: {
            initialCash,
            finalCash,
            netCashChange: finalCash - initialCash,
            initialBank,
            finalBank,
            totalSales,
            totalCreditSales,
            totalCollections,
            cashWithdrawals,
            totalDeposits,
            totalExpenses,
            startPetrol,
            endPetrol,
            startDiesel,
            endDiesel,
          },
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to contact the server range auditor service.");
      }

      const data = await response.json();
      if (data.error) {
        throw new Error(data.error);
      }

      setAuditReport(data.text);
    } catch (err: any) {
      console.error(err);
      setAuditError(err.message || "Failed to generate range audit analysis.");
    } finally {
      setIsAuditing(false);
    }
  };

  // Run initial audit on load
  useEffect(() => {
    if (auditMode === "single") {
      handleRunAudit();
    } else {
      handleRunRangeAudit(startDateRange, endDateRange);
    }
  }, [date, auditMode, currentComputation?.closingCash]); // Recalculate/reload when key values change Or mode changes

  // Send a custom message in standard chat
  const handleSendMessage = async (textToSend?: string) => {
    const text = textToSend || userInput;
    if (!text.trim()) return;

    if (!textToSend) {
      setUserInput("");
    }

    const newMessages = [...messages, { role: "user" as const, content: text }];
    setMessages(newMessages);
    setIsChatting(true);

    try {
      const response = await fetch("/api/gemini/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: newMessages,
          ledgerContext: {
            date,
            currentComputation,
          }
        }),
      });

      if (!response.ok) {
        throw new Error("Chat service is currently offline.");
      }

      const data = await response.json();
      if (data.error) {
        throw new Error(data.error);
      }

      setMessages(prev => [...prev, { role: "model" as const, content: data.text }]);
    } catch (err: any) {
      setMessages(prev => [...prev, { role: "model" as const, content: `⚠️ **Error**: ${err.message || "Failed to communicate with AI helper. Check your internet connection or server configurations."}` }]);
    } finally {
      setIsChatting(false);
    }
  };

  // Dynamic quick-audits derived on client-side to enrich preview
  const openingMatchesYesterday = yesterdayComputation 
    ? Math.abs(currentComputation.openingCash - yesterdayComputation.closingCash) < 0.01
    : true;

  const negativeStockPetrol = currentComputation.closingPetrol < 0;
  const negativeStockDiesel = currentComputation.closingDiesel < 0;

  return (
    <div className="space-y-6">
      {/* Banner introduction card */}
      <div className="bg-gradient-to-r from-slate-900 via-[#0f2b4a] to-slate-900 rounded-2xl p-6 text-white shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-12 -translate-y-12 w-64 h-64 rounded-full bg-blue-500/10 blur-3xl pointer-events-none"></div>
        <div className="relative z-10 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="bg-gradient-to-r from-blue-400 to-indigo-400 text-transparent bg-clip-text font-bold text-xs uppercase tracking-widest px-2.5 py-1 rounded-md bg-white/5 border border-white/10 flex items-center gap-1.5 shadow-sm">
                  <Sparkles className="w-3.5 h-3.5 text-blue-400" /> Executive AI Auditor
                </span>
              </div>
              <h2 className="text-2xl font-black tracking-tight font-sans">
                PHATKESHWARI AI LEDGER EXPERT
              </h2>
            </div>

            {/* Selector mode */}
            <div className="flex bg-white/10 p-1 rounded-xl border border-white/10 text-xs font-bold shrink-0">
              <button
                type="button"
                onClick={() => {
                  setAuditMode("single");
                  setAuditReport("");
                }}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${auditMode === "single" ? "bg-white text-[#0f2b4a]" : "text-slate-300 hover:text-white"}`}
              >
                Single Day Ledger
              </button>
              <button
                type="button"
                disabled={!computations}
                onClick={() => {
                  setAuditMode("range");
                  setAuditReport("");
                }}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer disabled:opacity-40 ${auditMode === "range" ? "bg-white text-[#0f2b4a]" : "text-slate-300 hover:text-white"}`}
              >
                Periodic Range Audit
              </button>
            </div>
          </div>

          <div className="border-t border-white/10 pt-4 flex flex-col md:flex-row md:items-end justify-between gap-4 text-xs">
            {auditMode === "single" ? (
              <div className="space-y-1 text-left">
                <p className="text-slate-300 font-semibold">Active Audit Focus: Single Calendar Day</p>
                <div className="bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-white font-mono font-bold inline-block">
                  📅 {date}
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-end gap-3 text-left">
                <div>
                  <label className="text-slate-300 font-bold block mb-1">Start Date</label>
                  <input
                    type="date"
                    value={startDateRange}
                    onChange={(e) => setStartDateRange(e.target.value)}
                    className="bg-white/10 border border-white/20 rounded-lg px-3 py-1.5 text-white focus:ring-1 focus:ring-blue-400 focus:outline-none font-bold cursor-pointer"
                  />
                </div>
                <div>
                  <label className="text-slate-300 font-bold block mb-1">End Date</label>
                  <input
                    type="date"
                    value={endDateRange}
                    min={startDateRange}
                    onChange={(e) => setEndDateRange(e.target.value)}
                    className="bg-white/10 border border-white/20 rounded-lg px-3 py-1.5 text-white focus:ring-1 focus:ring-blue-400 focus:outline-none font-bold cursor-pointer"
                  />
                </div>
              </div>
            )}

            <button
              onClick={() => {
                if (auditMode === "single") {
                  handleRunAudit();
                } else {
                  handleRunRangeAudit(startDateRange, endDateRange);
                }
              }}
              disabled={isAuditing}
              className="flex items-center gap-2 bg-gradient-to-r from-blue-500 to-emerald-500 hover:from-blue-600 hover:to-emerald-600 text-white font-extrabold text-xs px-5 py-3 rounded-xl transition-all shadow-md active:scale-95 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isAuditing ? 'animate-spin' : ''}`} />
              {isAuditing 
                ? "Securing Audit..." 
                : auditMode === "single" 
                  ? "Audit Current Day" 
                  : "Audit Selected Period"}
            </button>
          </div>
        </div>
      </div>

      {/* Grid: Audit Report (Left) + AI Assistant Chat (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* LEFT COLUMN: ACTIVE AUDIT REPORT */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col overflow-hidden h-[680px]">
          <div className="border-b border-slate-100 bg-slate-50/50 px-5 py-4 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="bg-blue-100 p-2 rounded-lg text-blue-800">
                <Bot className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-slate-800 uppercase tracking-wider">Audit Executive Report</h3>
                <p className="text-[10px] text-slate-500">Automated ledger validation for {date}</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-xs font-mono font-bold">
              <span className={`w-2.5 h-2.5 rounded-full ${isAuditing ? 'bg-amber-400 animate-pulse' : 'bg-emerald-500'}`}></span>
              <span className="text-slate-600">{isAuditing ? 'Processing...' : 'Live Ready'}</span>
            </div>
          </div>

          <div className="p-5 overflow-y-auto flex-1 space-y-4 text-justify scrollbar-thin">
            {/* Warning list blocks (Dynamic frontend verification) */}
            <div className="space-y-2">
              {!openingMatchesYesterday && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex gap-3">
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div className="text-xs">
                    <p className="font-bold text-amber-800">Opening Balance Mismatch Warning</p>
                    <p className="text-amber-700/90 mt-0.5">
                      Today's Opening Cash Book Balance (Rs {currentComputation.openingCash.toLocaleString('en-IN')}) does not match yesterday's Closing Cash Book Balance (Rs {yesterdayComputation?.closingCash.toLocaleString('en-IN') || 0}). This might indicate uncommitted transactions or editing past dates.
                    </p>
                  </div>
                </div>
              )}

              {(negativeStockPetrol || negativeStockDiesel) && (
                <div className="bg-rose-50 border border-rose-250 rounded-xl p-3 flex gap-3">
                  <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  <div className="text-xs">
                    <p className="font-bold text-rose-800">Negative Stock In Hand Alert</p>
                    <p className="text-rose-700/90 mt-0.5">
                      {negativeStockPetrol && `Petrol physical stock in hand is negative (${currentComputation.closingPetrol.toLocaleString('en-IN')} Ltr). `}
                      {negativeStockDiesel && `Diesel physical stock in hand is negative (${currentComputation.closingDiesel.toLocaleString('en-IN')} Ltr). `}
                      Please confirm that all recent purchases from NOC with valid fuel liters are loaded correctly, or verify pump nozzle readings.
                    </p>
                  </div>
                </div>
              )}

              {openingMatchesYesterday && !negativeStockPetrol && !negativeStockDiesel && (
                <div className="bg-emerald-50/50 border border-emerald-100 rounded-xl p-3 flex items-center gap-3">
                  <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
                  <div className="text-xs">
                    <p className="font-bold text-emerald-800">Fundamental Balances Match</p>
                    <p className="text-emerald-700/90">
                      Opening cash perfectly matches yesterday's closing registers. Stocks levels are in positive thresholds.
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* AI Generated Detailed Analysis content container */}
            <div className="bg-slate-50 border border-slate-100 rounded-xl p-4 min-h-[300px]">
              {isAuditing && (
                <div className="flex flex-col items-center justify-center py-20 space-y-4">
                  <RefreshCw className="w-10 h-10 text-[#0f2b4a] animate-spin" />
                  <div className="text-center">
                    <p className="text-[#0f2b4a] font-bold text-sm">Reviewing Daily Registers...</p>
                    <p className="text-[10px] text-slate-500 mt-1 max-w-sm">
                      Gemini is auditing credit sales, nozzle meter differences, collections, bank transactions, and ledger balance sheets.
                    </p>
                  </div>
                </div>
              )}

              {auditError && (
                <div className="text-center py-16 space-y-3">
                  <div className="text-xs text-rose-600 font-bold bg-rose-50 p-3 rounded-lg border border-red-100 inline-block">
                    {auditError}
                  </div>
                  <div>
                    <button 
                      onClick={handleRunAudit}
                      className="bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs px-4 py-2 rounded-lg cursor-pointer"
                    >
                      Retry Audit
                    </button>
                  </div>
                </div>
              )}

              {!isAuditing && !auditError && auditReport && (
                <div className="markdown-body text-xs leading-relaxed text-slate-700 space-y-3">
                  <Markdown>{auditReport}</Markdown>
                </div>
              )}

              {!isAuditing && !auditError && !auditReport && (
                <div className="text-center py-20">
                  <p className="text-slate-400 text-xs">No audit loaded yet. Click Re-Run Complete Audit above to generate.</p>
                </div>
              )}
            </div>

            {/* Quick Metrics highlights */}
            <div className="grid grid-cols-2 gap-3 mt-4">
              <div className="border border-slate-100 p-3 rounded-xl bg-white flex items-center gap-3">
                <Coins className="w-5 h-5 text-blue-500 shrink-0" />
                <div>
                  <span className="text-[9px] text-slate-400 font-bold block uppercase">Net Daily Cash Flow</span>
                  <span className={`text-xs font-mono font-bold ${(currentComputation.closingCash - currentComputation.openingCash) >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                    Rs {(currentComputation.closingCash - currentComputation.openingCash).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>

              <div className="border border-slate-100 p-3 rounded-xl bg-white flex items-center gap-3">
                <TrendingUp className="w-5 h-5 text-emerald-500 shrink-0" />
                <div>
                  <span className="text-[9px] text-slate-400 font-bold block uppercase">Fuel Sales Volumes</span>
                  <span className="text-xs font-mono font-bold text-[#0f2b4a]">
                    {(currentComputation.petrolSalesLtr + currentComputation.dieselSalesLtr).toLocaleString('en-IN', { maximumFractionDigits: 2 })} Litres
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: AI ASSISTANT CHAT PANEL */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col overflow-hidden h-[680px]">
          <div className="border-b border-slate-100 bg-slate-50/50 px-5 py-4">
            <div className="flex items-center gap-2">
              <div className="bg-[#0f2b4a] p-2 rounded-lg text-white">
                <Sparkles className="w-4 h-4 text-blue-300" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-slate-800 uppercase tracking-wider">Accounting Co-Pilot</h3>
                <p className="text-[10px] text-slate-500">Interactive financial analyst & term navigator</p>
              </div>
            </div>
          </div>

          {/* Messages stream */}
          <div className="flex-1 p-4 overflow-y-auto space-y-4 scrollbar-thin bg-slate-50/30">
            {messages.map((m, idx) => (
              <div 
                key={idx} 
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs leading-relaxed shadow-sm ${
                  m.role === 'user' 
                    ? 'bg-[#0f2b4a] text-white rounded-br-none' 
                    : 'bg-white border border-slate-100 text-slate-800 rounded-bl-none'
                }`}>
                  <div className="markdown-body">
                    <Markdown>{m.content}</Markdown>
                  </div>
                </div>
              </div>
            ))}

            {isChatting && (
              <div className="flex justify-start">
                <div className="bg-white border border-slate-100 rounded-2xl rounded-bl-none px-4 py-3 text-xs text-slate-500 flex items-center gap-2 shadow-sm">
                  <span className="flex gap-1">
                    <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce"></span>
                    <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce [animation-delay:0.2s]"></span>
                    <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce [animation-delay:0.4s]"></span>
                  </span>
                  <span>Co-Pilot is analyzing...</span>
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Quick template triggers */}
          <div className="border-t border-slate-100 p-3 bg-slate-50/50">
            <p className="text-[9px] text-slate-400 font-bold uppercase mb-2 tracking-wider flex items-center gap-1.5">
              <HelpCircle className="w-3 h-3 text-slate-400" /> Suggested Audit Questions
            </p>
            <div className="flex flex-wrap gap-1.5">
              {SUGGESTIONS.map((s, index) => (
                <button
                  key={index}
                  onClick={() => handleSendMessage(s.prompt)}
                  disabled={isChatting}
                  className="bg-white hover:bg-[#0f2b4a]/5 border border-slate-200 font-bold text-[10.5px] text-slate-700 px-2.5 py-1.5 rounded-lg text-left transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-0.5"
                >
                  {s.label}
                  <ChevronRight className="w-3 h-3 text-slate-400" />
                </button>
              ))}
            </div>
          </div>

          {/* Text Input area */}
          <div className="border-t border-slate-100 p-3 flex gap-2 bg-white">
            <input
              type="text"
              value={userInput}
              onChange={(e) => setUserInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSendMessage()}
              disabled={isChatting}
              placeholder="Ask anything about today's sheet..."
              className="flex-1 border border-slate-250 text-[#0f2b4a] rounded-xl px-4 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 font-bold bg-slate-50 placeholder-slate-400 disabled:opacity-60"
            />
            <button
              onClick={() => handleSendMessage()}
              disabled={isChatting || !userInput.trim()}
              className="bg-[#0f2b4a] hover:bg-slate-800 disabled:bg-slate-300 text-white font-bold p-3 rounded-xl transition-all shrink-0 shadow-sm cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
