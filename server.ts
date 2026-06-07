import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Initialize Gemini Client
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || "",
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

// API routes
// 1. Audit endpoint for single date
app.post("/api/gemini/audit", async (req: express.Request, res: express.Response) => {
  try {
    const { date, currentComputation, yesterdayComputation, transactionsCount, nozzlesCount } = req.body;
    
    const openingCash = currentComputation?.openingCash ?? 0;
    const closingCash = currentComputation?.closingCash ?? 0;
    const netCashChange = closingCash - openingCash;
    const openingBank = currentComputation?.openingBank ?? 0;
    const closingBank = currentComputation?.closingBank ?? 0;
    const totalSales = currentComputation?.totalSales ?? 0;
    const totalCreditSales = currentComputation?.totalCreditSales ?? 0;
    const totalCollections = currentComputation?.totalCollections ?? 0;
    const cashWithdrawals = currentComputation?.cashWithdrawals ?? 0;
    const totalDeposits = currentComputation?.totalDeposits ?? 0;
    const totalExpenses = currentComputation?.totalExpenses ?? 0;
    const closingPetrol = currentComputation?.closingPetrol ?? 0;
    const closingDiesel = currentComputation?.closingDiesel ?? 0;

    const prompt = `
You are a highly analytical Oil Store Auditor & Financial Expert reviewing the daily ledger for "Phatkeshwari Oil Stores" at Kavre, Nepal.

Please analyze the daily ledger figures for date ${date || 'Active Date'}:

DAILY FIGURES OVERVIEW:
- Opening Cash Book Balance: Rs ${openingCash.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
- Closing Cash Book Balance: Rs ${closingCash.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
- Net Cash Flow Change Today: Rs ${netCashChange.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
- Opening Bank Balance: Rs ${openingBank.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
- Closing Bank Balance: Rs ${closingBank.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
- Total Daily Sales: Rs ${totalSales.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
- Total Daily Credit Sales (Debtors): Rs ${totalCreditSales.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
- Total Collections from Debtors: Rs ${totalCollections.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
- Total Cash Withdrawals from Bank (to Cash Register): Rs ${cashWithdrawals.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
- Total Bank Deposits (Cash to Bank): Rs ${totalDeposits.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
- Total Cash & Misc Expenses: Rs ${totalExpenses.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
- Petrol Closing Stock: ${closingPetrol.toLocaleString('en-IN', { minimumFractionDigits: 2 })} Ltr
- Diesel Closing Stock: ${closingDiesel.toLocaleString('en-IN', { minimumFractionDigits: 2 })} Ltr
- Active Transactions count: ${transactionsCount || 0}
- Active Nozzles checked: ${nozzlesCount || 0}

YESTERDAY CONTEXT:
- Yesterday Cash Book Balance: Rs ${(yesterdayComputation?.closingCash ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
- Yesterday Bank Balance: Rs ${(yesterdayComputation?.closingBank ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}

Let's do a professional auditor's analysis. Create a neat, clean review. Mention:
1. Out-of-balance entries or discrepancies (if opening cash matches yesterday's closing cash).
2. Negative fuel stock: If Petrol or Diesel stock in hand is negative, flag this as an extremely critical operational issue and suggest confirming purchase logs or nozzle readings.
3. Cash Flow Health: evaluate direct sales/cash inflows vs credit/expense outflows.
4. Core highlights & actionable ledger recommendations.

Write using structured typography, clear header styles (Markdown headings like '## Summary'), and write in a reassuring, objective, professional tone. Keep it concise (approx 300 words). Do not leak internal environment variables, database fields, or technical configurations.
`;

    if (!process.env.GEMINI_API_KEY) {
      res.json({ text: "### ⚠️ Configuration Required\n\nNo `GEMINI_API_KEY` was found in your secrets settings. Please add the `GEMINI_API_KEY` in the **Settings > Secrets** panel in the AI Studio sidebar to activate real-time Gemini AI auditing." });
      return;
    }

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
    });

    res.json({ text: response.text });
  } catch (err: any) {
    console.error("Gemini Audit Error:", err);
    res.status(500).json({ error: err.message || "Failed to generate AI Audit." });
  }
});

// 1.5 Range Audit endpoint for user defined date ranges
app.post("/api/gemini/range_audit", async (req: express.Request, res: express.Response) => {
  try {
    const { startDate, endDate, metrics } = req.body;

    const prompt = `
You are a highly analytical Oil Store Auditor & Financial Expert reviewing the MULTI-DATE ledger analysis for "Phatkeshwari Oil Stores" at Kavre, Nepal.
Date Range Selected: From ${startDate} to ${endDate}

BUSINESS PERFORMANCE METRICS SUMMARY OVER THE RANGE:
- Initial Cash balance (at start): Rs ${(metrics.initialCash ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
- Final Cash balance (at end): Rs ${(metrics.finalCash ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
- Total Net Cash Flow Change: Rs ${(metrics.netCashChange ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
- Initial Bank balance (at start): Rs ${(metrics.initialBank ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
- Final Bank balance (at end): Rs ${(metrics.finalBank ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
- Cumulative Sales Revenue Generated: Rs ${(metrics.totalSales ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
- Total Credit Sales (Debt Given): Rs ${(metrics.totalCreditSales ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
- Total Collections from Debtors: Rs ${(metrics.totalCollections ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
- Cash Withdrawals to Registers: Rs ${(metrics.cashWithdrawals ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
- Cash Deposits into Bank: Rs ${(metrics.totalDeposits ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
- Cumulative Operational Expenses: Rs ${(metrics.totalExpenses ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
- Fuel Stocks (Start vs End):
  * Petrol: Started at ${(metrics.startPetrol ?? 0).toLocaleString('en-IN')} L, Ended at ${(metrics.endPetrol ?? 0).toLocaleString('en-IN')} L (Change: ${(metrics.endPetrol - metrics.startPetrol).toLocaleString('en-IN')} L)
  * Diesel: Started at ${(metrics.startDiesel ?? 0).toLocaleString('en-IN')} L, Ended at ${(metrics.endDiesel ?? 0).toLocaleString('en-IN')} L (Change: ${(metrics.endDiesel - metrics.startDiesel).toLocaleString('en-IN')} L)

Please conduct a high-level periodic review. Highlight:
1. Operational Highlights: overall fuel sales volumetrics and cash velocity.
2. Debt Collection Health: Contrast Credit Sales given vs Cash Collections received in this range (Are we recovering debt fast enough?).
3. Liquidity & Banking: Bank balances progression and physical cash deposits vs ATM withdrawals.
4. Strategic auditor recommendations for the manager.

Write in a highly professional, clinical, objective tone using clear markdown headings (e.g., '## Strategic Evaluation'). Keep it concise (approx 350 words). Do not leak parameters, codes, or secrets.
`;

    if (!process.env.GEMINI_API_KEY) {
      res.json({ text: "### ⚠️ Configuration Required\n\nNo `GEMINI_API_KEY` was found. Provide the key in the settings to run range audits." });
      return;
    }

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
    });

    res.json({ text: response.text });
  } catch (err: any) {
    console.error("Gemini Range Audit Error:", err);
    res.status(500).json({ error: err.message || "Failed to generate range audit." });
  }
});

// 2. Chat endpoint
app.post("/api/gemini/chat", async (req: express.Request, res: express.Response) => {
  try {
    const { messages, ledgerContext } = req.body;
    
    const contextPrompt = `
You are the custom "AI Ledger Advisor" built into the "Phatkeshwari Daily Accounting Ledger Book" to assist fuel pump operators and owners.
Location: Kavre, Nepal.

TERMS & CONVENTIONS EXPLAINED:
- NOC: Nepal Oil Corporation (the state supplier of fuel). Payments to NOC represent supplier procurement payments.
- Nozzle sales: Physical meter differences on fuel pumps.
- Debtors: Customers buying fuel on credit (e.g. Tara Dai, Basnet, Lamsal, 3G Crusher, Mel Kancha, unique, etc.). 
- Closing cash of yesterday automatically rolls over as Opening cash of today.

ACTIVE SHEET METRICS AT THE MOMENT:
- Date selected: ${ledgerContext?.date || 'Unknown'}
- Closing Cash Book Balance: Rs ${(ledgerContext?.currentComputation?.closingCash ?? 0).toLocaleString('en-IN')}
- Closing Bank Balance: Rs ${(ledgerContext?.currentComputation?.closingBank ?? 0).toLocaleString('en-IN')}
- Petrol Opening Stock: ${(ledgerContext?.currentComputation?.openingPetrol ?? 0).toLocaleString('en-IN')} L, Closing: ${(ledgerContext?.currentComputation?.closingPetrol ?? 0).toLocaleString('en-IN')} L
- Diesel Opening Stock: ${(ledgerContext?.currentComputation?.openingDiesel ?? 0).toLocaleString('en-IN')} L, Closing: ${(ledgerContext?.currentComputation?.closingDiesel ?? 0).toLocaleString('en-IN')} L

Give concise, accurate, and deeply insightful accounting answers in clean Markdown. Act like a helpful financial co-pilot who understands the mechanics of Nepali daily gas station operations. Keep answers within 150-200 words.
`;

    if (!process.env.GEMINI_API_KEY) {
      res.json({ text: "⚠️ **Gemini API Key is missing.** Please set up `GEMINI_API_KEY` in **Settings > Secrets** so the AI Advisor can answer your queries with full ledger intelligence." });
      return;
    }

    // Convert messages for GoogleGenAI SDK format: { role: 'user' | 'model', parts: [{ text: '...' }] }
    const contents = messages.map((m: any) => ({
      role: m.role === 'user' ? 'user' : 'model',
      parts: [{ text: m.content }]
    }));

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: contents,
      config: {
        systemInstruction: contextPrompt,
      }
    });

    res.json({ text: response.text });
  } catch (err: any) {
    console.error("Gemini Chat Error:", err);
    res.status(500).json({ error: err.message || "Failed to converse with AI." });
  }
});

// Start server and handle Vite static or development bundle
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: express.Request, res: express.Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
