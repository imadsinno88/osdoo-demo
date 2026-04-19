import { test, expect } from '@playwright/test';

test('register + login flow', async ({ page }) => {
  const email = `test${Date.now()}@osdoo.com`;
  const password = '12345678';

  await page.goto('http://localhost:5173/register');

  await page.fill('input[name="name"]', 'Test User');
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', password);

  const confirm = page.locator('input[name="password_confirmation"]');
  if (await confirm.count()) {
    await confirm.fill(password);
  }

  await page.click('button[type="submit"]');

  await page.waitForTimeout(2000);

  await page.goto('http://localhost:5173/login');
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', password);
  await page.click('button[type="submit"]');

  await expect(page).toHaveURL(/dashboard|admin/);
});