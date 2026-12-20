import { test, expect } from "@playwright/test";

const landing = "https://chatplace.io/";

async function openLanding(page: import("@playwright/test").Page) {
  const response = await page.goto(landing, { waitUntil: "domcontentloaded" });
  expect(response?.status()).toBe(200);
  await expect(page).toHaveURL(landing);
}

test("конечная страница гайда открывается на узком экране", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openLanding(page);
  const heading = page.getByRole("heading", { level: 1 });
  await expect(heading).toBeVisible();
  await expect(heading).toHaveText(/content and chats/i);
  await expect.poll(() => page.evaluate(() =>
    document.documentElement.scrollWidth <= window.innerWidth + 1
  )).toBe(true);
});

test("кнопка регистрации ведёт в приложение ChatPlace", async ({ page }) => {
  await openLanding(page);
  const action = page.getByRole("banner").getByRole("link", { name: /try it for free/i });
  await expect(action).toBeVisible();
  await expect(action).toHaveAttribute("href", /^https:\/\/app\.chatplace\.io\/auth\/sign-up\/(?:\?|$)/);
});

test("переход к тарифам из главного меню", async ({ page }) => {
  await openLanding(page);
  const pricing = page.getByRole("banner").getByRole("link", { name: "Pricing" });
  await pricing.click();
  await expect(page).toHaveURL("https://chatplace.io/pricing/");
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
});
