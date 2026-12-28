import { describe, expect, it } from "vitest";
import { chatKind, chatPayload } from "./notify";
import { compareFix, findRequest, type SupplierRequest } from "./replies";
import { REPLIES, SAMPLES } from "./samples";
import type { Finding } from "./schema";

const req = (o: Partial<SupplierRequest> = {}): SupplierRequest => ({
  id: "Q1", recordId: "A1:02-deccan-wrong-tax-type.pdf", supplier: "Deccan Steel Utensils LLP", taxId: SAMPLES[1].invoice.supplier.taxId ?? null, number: "DSU/1187",
  codes: ["wrong-tax-type"], titles: ["CGST + SGST charged on an inter-state sale"], to: "", via: "gmail", at: "2026-12-20T10:00:00Z", status: "waiting", ...o,
});

describe("supplier replies", () => {
  const reply = REPLIES[0].invoice;
  it("links a revised invoice number to the request", () => {
    expect(findRequest(reply, "A2:x", [req()])?.id).toBe("Q1");
  });
  it("links by the e-mail subject when the number is new", () => {
    const inv = { ...reply, invoiceNumber: "DSU/1301" };
    expect(findRequest(inv, "A2:x", [req()])).toBeUndefined();
    expect(findRequest(inv, "A2:x", [req()], "Re: Correction needed: invoice DSU/1187")?.id).toBe("Q1");
  });
  it("ignores other suppliers, answered requests, unrelated numbers and the original itself", () => {
    expect(findRequest({ ...reply, supplier: { ...reply.supplier, taxId: "07AAFFK7310D1ZQ" } }, "A2:x", [req()])).toBeUndefined();
    expect(findRequest(reply, "A2:x", [req({ status: "answered" })])).toBeUndefined();
    expect(findRequest({ ...reply, invoiceNumber: "DSU/11870" }, "A2:x", [req()])).toBeUndefined();
    expect(findRequest(reply, "A1:02-deccan-wrong-tax-type.pdf", [req()])).toBeUndefined();
  });
  it("says which problems are fixed", () => {
    const still: Finding[] = [{ invoice: "x", code: "wrong-tax-type", severity: "error", title: "t", detail: "d", source: "rule" }];
    expect(compareFix(req(), [])).toEqual({ fixed: ["CGST + SGST charged on an inter-state sale"], stillOpen: [] });
    expect(compareFix(req(), still)).toEqual({ fixed: [], stillOpen: ["CGST + SGST charged on an inter-state sale"] });
  });
  it("the sample reply really fixes the tax type (IGST, same goods)", () => {
    expect(reply.lines.every((l) => (l.igst ?? 0) > 0 && !l.cgst)).toBe(true);
    expect(reply.totals.taxableValue).toBe(SAMPLES[1].invoice.totals.taxableValue);
  });
});

describe("team chat webhooks", () => {
  it("allows only Slack, Teams and Discord webhook links", () => {
    expect(chatKind("https://hooks.slack.com/services/T0/B0/xyz")).toBe("slack");
    expect(chatKind("https://discord.com/api/webhooks/1/abc")).toBe("discord");
    expect(chatKind("https://prod-12.westeurope.logic.azure.com/workflows/abc/triggers/manual/paths/invoke?sig=x")).toBe("teams");
    expect(chatKind("https://contoso.webhook.office.com/webhookb2/abc")).toBe("teams");
    for (const bad of ["http://hooks.slack.com/services/x", "https://hooks.slack.com.evil.com/services/x", "https://evil.com/?u=hooks.slack.com", "https://hooks.slack.com:8443/services/x", "https://user:pw@hooks.slack.com/services/x", "https://hooks.slack.com/other", "not a url", "https://169.254.169.254/"]) expect(chatKind(bad), bad).toBeNull();
  });
  it("builds each service's message format", () => {
    expect(chatPayload("slack", "hi")).toEqual({ text: "hi" });
    expect(chatPayload("discord", "hi")).toMatchObject({ content: "hi", allowed_mentions: { parse: [] } });
    expect(JSON.stringify(chatPayload("teams", "hi"))).toContain("AdaptiveCard");
  });
});
