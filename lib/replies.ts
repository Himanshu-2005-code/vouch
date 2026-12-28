/*
  The supplier loop: you ask a supplier to fix an invoice, they send a corrected one, and Vouch
  links the new invoice to your request and says which problems are fixed and which are not.
*/
import type { Finding, Invoice } from "./schema.js";

export interface SupplierRequest {
  id: string;
  /** The invoice record you asked about */
  recordId: string;
  supplier: string;
  taxId: string | null;
  number: string;
  /** Problems you asked them to fix (finding codes and titles) */
  codes: string[];
  titles: string[];
  to: string;
  via: "gmail" | "outlook" | "mail" | "whatsapp" | "other";
  at: string;
  status: "waiting" | "answered";
  replyId?: string;
  replyNumber?: string;
  replyAt?: string;
  fixed?: string[];
  stillOpen?: string[];
}

const norm = (s: string | null | undefined) => (s ?? "").toUpperCase().replace(/\s+/g, "");
const sameSupplier = (inv: Invoice, r: SupplierRequest) =>
  r.taxId && inv.supplier.taxId ? norm(inv.supplier.taxId) === norm(r.taxId) : norm(inv.supplier.name) === norm(r.supplier);

/**
  Find the open request that a newly audited invoice answers. It must come from the same supplier and
  either carry the same invoice number, a revised one (DSU/1187-R1), or arrive in an e-mail that names it.
*/
export function findRequest(inv: Invoice, recordId: string, requests: SupplierRequest[], emailText = ""): SupplierRequest | undefined {
  const num = norm(inv.invoiceNumber);
  const mail = norm(emailText);
  return requests
    .filter((r) => r.status === "waiting" && r.recordId !== recordId && sameSupplier(inv, r))
    .find((r) => {
      const asked = norm(r.number);
      if (!asked) return false;
      return num === asked || (num.startsWith(asked) && /^[-/_.](R|REV|C|CORR|A)?\d*$/.test(num.slice(asked.length))) || mail.includes(asked);
    });
}

/** Which of the problems you asked about are gone on the new invoice. */
export function compareFix(r: SupplierRequest, findings: Finding[]) {
  const now = new Set(findings.filter((f) => f.severity !== "info").map((f) => f.code));
  return { fixed: r.titles.filter((_, i) => !now.has(r.codes[i])), stillOpen: r.titles.filter((_, i) => now.has(r.codes[i])) };
}
