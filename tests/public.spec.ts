import { test, expect } from "@playwright/test";

import { landing, app } from "./urls";

async function openLanding(page: import("@playwright/test").Page) {
  const response = await page.goto("/", { waitUntil: "domcontentloaded" });
  expect(response?.status()).toBe(200);
  await expect(page).toHaveURL(landing);
}

test.describe("Публичный сайт", () => {
  test("конечная страница гайда открывается на узком экране", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openLanding(page);
    const heading = page.getByRole("heading", { level: 1 });
    await expect(heading).toBeVisible();
    await expect(heading).toHaveText(/\S/);
    await expect.poll(() => page.evaluate(() =>
      document.documentElement.scrollWidth <= window.innerWidth + 1
    )).toBe(true);
  });

  test("кнопка регистрации ведёт в приложение ChatPlace", async ({ page }) => {
    await openLanding(page);
    const action = page.getByRole("banner").getByRole("link", { name: /try it for free/i });
    await expect(action).toBeVisible();
    const target = new URL((await action.getAttribute("href")) ?? "", landing);
    expect(target.origin).toBe(app);
    expect(target.pathname).toBe("/auth/sign-up/");
  });

  test("переход к тарифам из главного меню", async ({ page }) => {
    await openLanding(page);
    const pricing = page.getByRole("banner").getByRole("link", { name: "Pricing" });
    await pricing.click();
    await expect(page).toHaveURL(landing + "pricing/");
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  });
});
