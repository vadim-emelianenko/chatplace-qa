import { homedir } from "node:os";
import { join } from "node:path";
import { test, expect, chromium, type BrowserContext, type Response } from "@playwright/test";

const app = "https://app.chatplace.io";
let context: BrowserContext;
let id: string;



test.beforeAll(async () => {
  test.setTimeout(180000);
  id = process.env.AUTOMATION_ID ?? "";
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)) {
    throw new Error("Укажите AUTOMATION_ID из адреса карточки");
  }
  context = await chromium.launchPersistentContext(join(homedir(), ".chatplace-qa-profile"), {
    channel: "chrome", headless: false, locale: "en-US"
  });
  const page = await context.newPage();
  await page.goto(app + "/automations/", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("button", { name: "New", exact: true }),
    "Проверьте вход в тестовом профиле и язык English").toBeVisible({ timeout: 30000 });
  await page.close();
});

test.afterAll(async () => { await context?.close(); });

test("форма переключается между проверкой подписки и ключевым словом", async () => {
  const page = await context.newPage();
  await page.goto(app + "/automations/create/keyword/", { waitUntil: "domcontentloaded" });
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
    return response.request().method() === "GET" && url.origin === "https://api.chatplace.io"
      && url.pathname.endsWith("/automations/" + path);
  };
}

test("счётчики воронки в UI совпадают с ответом API", async () => {
  const page = await context.newPage();
  const [detail, report] = await Promise.all([
    page.waitForResponse(endpoint(id)),
    page.waitForResponse(endpoint("quick-setup/" + id + "/analytics")),
    page.goto(app + "/automations/" + id + "/", { waitUntil: "domcontentloaded" })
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
  await page.goto(app + "/automations/", { waitUntil: "domcontentloaded" });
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
  console.log({ conversion, clients, sent, clicks, totalClients: summary.totalClients,
    totalConversions: summary.totalConversions, ctr: data.ctr });
});
