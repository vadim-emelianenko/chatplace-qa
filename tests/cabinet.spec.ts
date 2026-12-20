import { test, expect, type BrowserContext, type Page, type Response } from "@playwright/test";
import { api } from "./urls";

let context: BrowserContext;
let id: string;
let page: Page;

test.describe("Кабинет @live", () => {
  test.beforeAll(async ({ browser, baseURL }) => {
    test.setTimeout(180000);
    id = process.env.AUTOMATION_ID ?? "";
    if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)) {
      throw new Error("Укажите AUTOMATION_ID из адреса карточки");
    }
    context = await browser.newContext({ baseURL, locale: "en-US" });
    const login = await context.newPage();
    console.log("Войдите в тестовый аккаунт через Email и откройте Automations на английском языке");
    await login.goto("/automations/", { waitUntil: "domcontentloaded" });
    await login.getByRole("button", { name: "New", exact: true }).waitFor({ timeout: 160000 });
    await login.close();
  });

  test.beforeEach(async () => { page = await context.newPage(); });
  test.afterEach(async () => { await page?.close(); });
  test.afterAll(async () => { await context?.close(); });

  test("форма переключается между проверкой подписки и ключевым словом", async () => {
    await page.goto("/automations/create/keyword/", { waitUntil: "domcontentloaded" });
    const subscription = page.getByRole("switch", { name: "Check subscription to Telegram channel" });
    await expect(subscription).toBeChecked();
    const added = page.getByRole("button", { name: "Bot added" });
    await expect(added).toBeVisible();
    await subscription.click();
    await expect(added).toBeHidden();
    await expect(page.getByRole("radio", { name: /Starting the bot/ })).toBeChecked();
    await page.getByText("Message with keyword", { exact: true }).click();
    const input = page.getByRole("textbox", { name: /For example/ });
    await page.getByRole("button", { name: "Next" }).click();
    const required = page.getByText("This field is required", { exact: true });
    await expect(required).toBeVisible();
    await input.fill("CHECK123");
    await input.press("Enter");
    await expect(page.getByText("CHECK123", { exact: true }).first()).toBeVisible();
    await expect(required).toBeHidden();
    await page.getByText("Exact match", { exact: true }).click();
    await expect(page.getByRole("checkbox", { name: "Exact match" })).toBeChecked();
    await expect(page.getByRole("button", { name: "Next" })).toBeEnabled();
  });

  function endpoint(path: string) {
    return (response: Response) => {
      const url = new URL(response.url());
      return response.request().method() === "GET" && url.origin === api
        && url.pathname.endsWith("/automations/" + path);
    };
  }

  test("счётчики воронки в UI совпадают с ответом API", async () => {
    const [detail, report] = await Promise.all([
      page.waitForResponse(endpoint(id)),
      page.waitForResponse(endpoint("quick-setup/" + id + "/analytics")),
      page.goto("/automations/" + id + "/", { waitUntil: "domcontentloaded" })
    ]);
    expect(detail.status()).toBe(200);
    expect(report.status()).toBe(200);
    const project = (r: Response) => new URL(r.url()).pathname.match(/^\/projects\/([^/]+)\//)?.[1];
    expect(Boolean(project(detail)) && project(detail) === project(report)).toBe(true);
    await expect(page.getByRole("button", { name: "7 days", exact: true })).toBeVisible();
    const summary = (await detail.json()).data;
    const data = (await report.json()).data;
    expect(summary.id === id).toBe(true);
    const totals = [data.clientsStatistic.total, data.botMessagesStatistic.total, data.buttonsStatistic.total];
    for (const value of totals) {
      expect(Number.isInteger(value) && value >= 0).toBe(true);
    }
    const [clients, sent, clicks] = totals;
    expect(clients).toBeGreaterThan(0);
    const pattern = new RegExp(String.raw`\b${clients}\s+Launched\s+${sent}\s+Received link\s+${clicks}\s+Opened link`);
    await expect(page.locator("body")).toContainText(pattern, { useInnerText: true });
    await page.goto("/automations/", { waitUntil: "domcontentloaded" });
    const row = page.getByRole("article").filter({
      has: page.locator(`a[href="/automations/${id}/"]`)
    });
    await expect(row).toHaveCount(1);
    await expect(row.getByText("On", { exact: true })).toBeVisible();
    expect(Number.isInteger(summary.totalClients)).toBe(true);
    await expect(row).toContainText(new RegExp(String.raw`Users\s+${summary.totalClients}\s+Conversion`),
      { useInnerText: true });
    const conversion = (await row.innerText()).match(/Conversion\s+([0-9.,]+%)/)?.[1];
    expect(conversion).toBeDefined();
    if (Number(conversion?.replace("%", "").replace(",", ".")) === 0 && clicks > 0) {
      test.info().annotations.push({
        type: "observation",
        description: "CP-01. Есть открытия при 0% в списке. Определение цели требует уточнения."
      });
    }
    console.log({ conversion, clients, sent, clicks, totalClients: summary.totalClients,
      totalConversions: summary.totalConversions, ctr: data.ctr });
  });
});
