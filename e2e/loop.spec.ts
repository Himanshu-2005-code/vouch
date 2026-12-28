import { expect, runDemo, test } from "./fixture";

test("supplier loop: send the request with Gmail, the corrected reply is linked and re-checked", async ({ page, context }) => {
  await runDemo(page);
  await page.goto("/#/inbox");
  await page.locator(".itable tbody tr", { hasText: "Deccan Steel" }).click();
  await page.getByRole("button", { name: "Ask supplier to fix" }).click();
  const dlg = page.getByRole("dialog", { name: /Ask Deccan/ });
  await dlg.getByLabel("To").fill("accounts@deccansteel.example");
  await expect(dlg.getByLabel("Subject")).toHaveValue(/DSU\/1187/);
  const gmail = dlg.getByRole("link", { name: "Send with Gmail" });
  const href = await gmail.getAttribute("href");
  expect(href).toContain("https://mail.google.com/mail/?view=cm");
  expect(decodeURIComponent(href!)).toContain("accounts@deccansteel.example");
  await context.route("https://mail.google.com/**", (r) => r.fulfill({ body: "compose" }));
  const popup = context.waitForEvent("page");
  await gmail.click();
  await (await popup).close();
  const note = page.getByRole("note").filter({ hasText: "Waiting for the supplier" });
  await expect(note).toContainText("Gmail");
  await note.getByRole("button", { name: /sample reply/ }).click();
  await expect(page.getByText(/replied with DSU\/1187-R1: 2 of 2 problems fixed/).first()).toBeVisible({ timeout: 30_000 });
  await page.goto("/#/inbox");
  await page.locator(".itable tbody tr", { hasText: "DSU/1187-R1" }).first().click();
  await expect(page.getByRole("note").filter({ hasText: "Corrected invoice" })).toContainText("Every problem you asked about is fixed");
  await page.getByRole("button", { name: "View the original invoice" }).click();
  await expect(page.getByRole("note").filter({ hasText: "The supplier replied" })).toContainText("won't be paid");
});

test("team chat: approvals and holds are posted to the webhook", async ({ page }) => {
  const sent: string[] = [];
  await page.route("**/api/notify", async (route) => {
    sent.push(JSON.parse(route.request().postData() ?? "{}").text);
    await route.fulfill({ json: { ok: true, kind: "slack" } });
  });
  await page.goto("/#/settings");
  await page.getByLabel(/Webhook link/).fill("https://evil.example/hook");
  await expect(page.getByText("doesn't look like a Slack")).toBeVisible();
  await page.getByLabel(/Webhook link/).fill("https://hooks.slack.com/services/T0/B0/test");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("button", { name: "Send a test message" }).click();
  await expect.poll(() => sent.length).toBe(1);
  await runDemo(page);
  await expect.poll(() => sent.some((t) => t.includes("Audit finished"))).toBe(true);
  await page.goto("/#/inbox");
  await page.locator(".itable tbody tr", { hasText: "Berliner" }).click();
  await page.getByRole("button", { name: "Approve to pay" }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: "Approve to pay" }).click();
  await expect.poll(() => sent.some((t) => t.includes("Approved to pay: Berliner"))).toBe(true);
});
