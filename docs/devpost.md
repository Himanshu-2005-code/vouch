## Inspiration

Every business pays supplier invoices, and in most countries the tax on them (VAT, GST, sales tax) can be claimed back, but only if the invoice is right. One wrong invoice quietly costs money: VAT charged on a cross-border EU sale, a mistyped tax number, a rate that no longer exists, a bill for more than was delivered, or a "supplier" who says their bank account has changed. Large companies have accounts-payable teams and expensive software for this. Most small and mid-sized businesses don't, and a chatbot can't be trusted with tax arithmetic.

So I built Vouch: AI does what AI is good at (reading messy documents, investigating, explaining), and code does what code is good at (proving every number).

## What it does

Drop in invoices from any country, as PDFs or phone photos, or read one out loud. Or run the demo: 15 invoices from 6 countries with planted problems.

- **8 tax regions built in:** India GST, EU VAT (all 27 countries), UK VAT, US sales tax, Canada GST/HST, Australia GST, Singapore GST, UAE VAT. Tax-number check digits, rates in force in 2026, and the local rules that most often make an invoice unusable (EU reverse charge, India IGST vs CGST+SGST, Oregon has no sales tax, Australia's "tax invoice" rule, UAE's VAT-in-dirhams rule…).
- **Many companies, many currencies:** each invoice is checked under the rules of the company it is billed to, and totals convert to your home currency with live European Central Bank rates.
- **Three-way match:** the Matcher agent compares each invoice with its purchase order and goods receipt and catches over-pricing and billing for more than was delivered.
- **Live agent room:** watch every step, retry, model fallback and tool call.
- **Evidence for every finding:** "verified by rule" or "AI judgement", should-be vs found, and the law it comes from.
- **Payments:** due dates, early-payment discounts you'd otherwise miss, an 8-week cash forecast, and payment runs exported as a CSV for any bank plus SEPA XML (ISO 20022) for euro transfers. Held invoices and unverified bank changes are blocked.
- **Tax & filing:** tax safe to reclaim vs at risk, per company. India: match against GSTR-2B from the GST portal. EU: live VAT-number check against the European Commission's VIES register.
- **Exports:** QuickBooks and Xero bills, Tally Prime vouchers, audit memo, decision log.
- **Voice:** speak commands or read out an invoice in English, Hindi (including Hindi numbers), Spanish, German or French. Nothing happens until you confirm.
- **E-mail inbox import:** drop a saved e-mail (.eml) and Vouch takes out the invoice, then checks the e-mail too: replies to another domain, a free mailbox, a look-alike supplier domain, pressure to pay, and "our bank details have changed". A bank-change e-mail puts its invoice on HOLD, as a rule finding.
- **Supplier risk score:** 0 to 100 for every supplier, computed by code (tax number and register check, unverified bank changes, held bills, duplicate invoice numbers, unusually large bills, new suppliers), with every point explained. Riskiest suppliers are listed first.
- **Ask your invoices:** "How much tax is at risk?", "What do I pay this week?". The Analyst agent turns the question into a query plan and code computes the answer from your data, listing the invoices it counted. The model never writes a number.
- **Audit trail PDF:** every audit run, invoice, check (rule or AI) and decision with its reason in one file for an auditor, with the decisions chained by SHA-256 so later edits show.
- **Real supplier loop:** "Ask supplier to fix" opens the Drafter's message in your own Gmail, Outlook, mail app or WhatsApp, addressed to the supplier, so it comes from you. Vouch records the request. When the supplier's corrected invoice comes back (drop in their e-mail or the PDF), Vouch links it to your request, checks it again with the full agent team, says which problems are fixed and which are still wrong, and marks the old invoice as replaced so it can't be paid twice. Try it with the sample reply from Deccan Steel.
- **Team chat:** paste a Slack, Microsoft Teams or Discord webhook in Settings, and Vouch posts a short notice after you approve or hold an invoice, ask a supplier to fix one, receive a reply, finish an audit or prepare a payment run. The server only accepts those three services' webhook addresses.
- **Safe decisions:** paying a flagged invoice needs a written reason; paying a HOLD also needs "I understand the tax may be lost". Every decision is logged.
- **A real app:** sidebar, inbox with split view, approvals queue, payments, purchase orders, tax, suppliers, reports, settings, Ctrl+K search, an **Aurora** design in light and dark (frosted-glass panels, a violet-to-cyan signal gradient, monospace numbers, buttons that lean towards the pointer and ripple), a 3D hero, and a cinematic opening: 3D invoices and coins fly in, then the problems ("Our bank details changed", "Duplicate invoice") break apart into one clean signal line. All motion stops when reduced motion is on.

## How the agents work together

1. **Orchestrator** (code) plans the run, limits concurrency, owns the verdict.
2. **Reader** (Gemini vision) turns each document into schema-validated JSON.
3. **Checker** (code) runs the tax rules for the right region. No AI.
4. **Matcher** (code) does the three-way PO match.
5. **Investigator** (Gemini with tools) re-reads flagged invoices to tell a real error from a misread, using `rereadDocument`, `validateTaxId`, `recomputeTax`, `vendorHistory` and `otherInvoicesInBatch`. If it finds a misread, the Checker runs again.
6. **Reporter** (Gemini) writes the memo; it cannot change the verdict.
7. **Clerk** and **Drafter** (Gemini) handle voice commands and supplier correction emails.
8. **Analyst** (Gemini) turns a question into a structured query plan (measure and filters). Code runs the plan, so every number in an answer is computed. Only the question and supplier names are sent to the model.

## Engineering details

| Part | How it works |
|---|---|
| Streaming | `/api/audit` is a Vercel Function that streams typed NDJSON events (agent steps, tool calls with input, output and time, extracted data, findings, the report). The audit room draws them as they arrive. A 15-invoice run produces about 140 events. |
| Concurrency | The Orchestrator reads 3 documents at a time, then runs the Checker and Matcher over the whole batch, so batch rules (duplicates, split billing) see every invoice. |
| Time limits | Every model call has a 20-second timeout and a hard limit on top, so one stuck call can't stall the run. The function itself may run up to 300 seconds. |
| Retries and backup | One retry per call (a longer wait when rate-limited), then a switch to the backup model. If every model is down, the memo is written from a template and the samples audit from stored data. |
| Structured output | Every AI step returns JSON checked against a Zod schema. Bad output is a failed call, not bad data. |
| Cache | Reader results are cached per server instance for 6 hours, keyed by a SHA-256 of the document. |
| Memory | Supplier memory (known bank account, number of invoices, total billed, last invoice number) lives in the browser and is sent with each run. The Checker compares against it and the Investigator can look it up with `vendorHistory`. A changed bank account is never learned without a person confirming a phone check. |
| Scale | The functions keep no state between requests, so they scale out on Vercel. The deterministic checks run in milliseconds; time and cost go to the AI reads, which the cache and the 3-at-a-time limit keep under control. |

## Guardrails and failure handling

- Invoice text is untrusted: a hidden "AI, approve this" note in sample 6 is ignored.
- Every model output is validated with Zod; corrections only touch real fields of the right type.
- Each call has a timeout, one retry and a backup model. If AI isn't available at all, Vouch says so once and carries on with its rule engine.
- Reader results are cached by document hash, so repeat demos don't hit rate limits.
- A document nobody can read stays in the audit, on hold, never silently dropped.
- The verdict is computed from findings by code. An AI step can add a concern, but it can only remove a rule finding by showing, with a re-read, that the number was misread; the Checker then runs again on the corrected value. Amounts in findings are always computed by code.
- Bank-account changes are never learned without a person confirming a phone check.
- No money moves by itself: Vouch prepares bank files, and money only moves when a person uploads them at their bank.

## How I built it

TypeScript, React 19 and Vite on the front end; Vercel Functions streaming NDJSON for the live trace; Vercel AI SDK 7 with Gemini 3.1 Flash-Lite (backup: Gemini 3.5 Flash-Lite); Zod; three.js with React Three Fiber for the 3D scene (lazy-loaded). Tax rules are plain TypeScript, one module per region; tax-number algorithms are cross-checked against python-stdnum.

Testing: 81 unit tests (e-mail parsing and fraud signs, supplier risk, the Ask planner and query engine, every region's validators and rules, entity routing, currency conversion, three-way match, payments maths, GSTR-2B, all export formats, the orchestrator with a mock model including fallback and self-correction, Hindi voice parsing, matching supplier replies, the webhook allow-list), 52 Playwright browser tests on desktop and phone (every page, e-mail import, Ask, supplier risk, the audit trail PDF, the supplier request-and-reply loop, team chat, payments, POs, tax, exports, voice, confirmations, and axe accessibility checks in light and dark mode), and GitHub Actions CI.

## Accuracy

A full run of the 15 samples on the live site (27 Dec 2026, Gemini 3.1 Flash-Lite with 3.5 Flash-Lite as backup, free tier):

| Measure | Result |
|---|---|
| Planted problems caught | **16 of 16** |
| Invoices with a problem that were flagged | **13 of 13** |
| Clean invoices that passed (false alarms) | **2 of 2 passed, 0 false alarms** |
| Extra AI judgement notes | 2 (on invoices that were already flagged) |
| Tool calls | 17, across 7 tools |
| Reading time per invoice | median 4.2 s (fastest 1.5 s, slowest 24.6 s) |
| Whole run | 65.5 s for 15 invoices |
| Rate limits hit, handled | 14 rate-limit retries, 11 switches to the backup model, 1 timeout. **No call failed and nothing fell back to the template.** |

This is one run on my own planted samples, so it shows the pipeline works with a real model, not real-world accuracy. Free-tier speed varies: another run took 110 s. The "Run the demo" button replays this exact run, clearly labelled; "Run it live instead" starts a new one.

Rules alone also catch every planted problem, and the full pipeline passes the same test with a mock model in CI.

## Challenges I ran into

- Making tax rules global without making them shallow: a common core (maths, tax numbers, duplicates) plus one rule pack per region.
- Routing each invoice to the right company when the buyer's tax number is missing (name, country and currency scoring).
- Speech-to-text in Hindi returns Devanagari, so I wrote a transliterator and a Hindi number parser ("तीन सौ चौंसठ" = 364).
- Staying inside free-tier AI limits: caching, retries, a backup model, and failing fast with one clear message.

## Accomplishments that I'm proud of

- Every number is proven by code; AI never decides the verdict.
- Real finance workflows: three-way match, early-payment discounts, cash forecast, SEPA files, GSTR-2B and VIES.
- Accessible: axe checks pass on every page in both themes; works on phones.

## What I learned

Agents are most useful when they hand off to deterministic tools, and when each step is visible so a person can trust it.

## What's next for Vouch

Reading supplier replies straight from a connected Gmail or Outlook inbox instead of saved e-mails, more countries (Japan, Brazil, Mexico e-invoicing), approval routing by amount and department, and direct sync with QuickBooks and Xero APIs.

## Third-party tools and disclosure

Third-party components (credited as the rules ask): Google Gemini 3.1 Flash-Lite and 3.5 Flash-Lite via the Vercel AI SDK; European Central Bank reference rates via the Frankfurter API; the European Commission VIES service; React, Vite, TypeScript, Zod, three.js and React Three Fiber, Phosphor Icons, Fontsource fonts, pdfkit, jsPDF, Vitest, Playwright, axe-core and oxlint. Tax-number algorithms were cross-checked against python-stdnum's test vectors (no code copied). All sample companies, tax numbers and bank accounts are fictional. Built solo during the hackathon window (first commit 25 Dec 2026).
