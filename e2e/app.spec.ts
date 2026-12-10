import { expect, test, type Page } from '@playwright/test';

const progress = {
  xpByDate: {}, goalMetDays: {}, completedLessons: {}, cards: {}, hearts: { count: 5, date: '2026-12-10' },
  listened: {}, questDays: {}, events: {},
};
const settings = {
  onboarded: true, dailyGoal: 20, heartsEnabled: false, theme: 'light', showUnverified: false,
  name: '', avatar: 'seal', sound: false, reminderHour: null, pathView: 'map',
};
const state = JSON.stringify({ version: 7, state: { settings, progress } });
async function seed(page: Page, values: Record<string, string>) {
  await page.addInitScript((values) => {
    if (sessionStorage.getItem('test-seeded')) return;
    for (const [key, value] of Object.entries(values)) localStorage.setItem(key, value);
    sessionStorage.setItem('test-seeded', '1');
  }, values);
}

test('onboarding, lesson and saved continuation survive reload', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('./');
  await page.getByRole('textbox', { name: 'Имя', exact: true }).fill('Тест');
  await page.getByRole('button', { name: 'Начать', exact: true }).click();
  await page.getByRole('button', { name: 'Следующий шаг', exact: true }).click();
  await expect(page.getByText('Сайн байна!', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Дальше', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Здравствуйте!', exact: true })).toBeVisible();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('buryat-mvp/sessions'))).toContain('route-l1');
  await page.reload();
  await page.getByRole('button', { name: 'Продолжить', exact: true }).click();
  await page.getByRole('button', { name: 'Здравствуйте!', exact: true }).click();
  await expect(page.getByText('Верно', { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test('a stale review with no due cards displays an actionable empty state', async ({ page }) => {
  await seed(page, { 'buryat-mvp/v1': state, 'buryat-mvp/sessions': JSON.stringify({ version: 1, state: { saved: { review: { stamp: 'old-course', session: {}, savedAt: 1 } } } }) });
  await page.goto('review-session');
  await expect(page.getByText('Сейчас нечего повторять', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Назад', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Следующий шаг', exact: true })).toBeVisible();
});

test('corrupt storage can be restored from backup without losing the original bytes', async ({ page }) => {
  await seed(page, { 'buryat-mvp/v1': '{broken-json' });
  await page.goto('./');
  await expect(page.getByText('Не удалось открыть сохранение', { exact: true })).toBeVisible();
  const backup = JSON.stringify({ app: 'buryat-mvp', version: 1, exportedAt: new Date().toISOString(), progress });
  await page.getByRole('textbox', { name: 'Резервная копия прогресса' }).fill(backup);
  await page.getByRole('button', { name: 'Восстановить из текста', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Следующий шаг', exact: true })).toBeVisible();
  const original = await page.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => k.startsWith('buryat-mvp/v1/recovery-'));
    return key ? localStorage.getItem(key) : null;
  });
  expect(original).toBe('{broken-json');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Следующий шаг', exact: true })).toBeVisible();
});

test('invalid backup is rejected and cannot replace the damaged save', async ({ page }) => {
  await seed(page, { 'buryat-mvp/v1': '{broken-json' });
  await page.goto('./');
  await page.getByRole('textbox', { name: 'Резервная копия прогресса' }).fill('{"wrong": true}');
  await page.getByRole('button', { name: 'Восстановить из текста', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Файл не от этого приложения');
  expect(await page.evaluate(() => localStorage.getItem('buryat-mvp/v1'))).toBe('{broken-json');
});

test('write failures are visible instead of silently losing progress', async ({ page }) => {
  await page.addInitScript(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'buryat-mvp/v1') throw new DOMException('test quota', 'QuotaExceededError');
      return original.call(this, key, value);
    };
  });
  await page.goto('./');
  await page.getByRole('button', { name: 'Начать', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Не удалось сохранить изменения');
  await expect(page.getByRole('button', { name: 'Следующий шаг', exact: true })).toBeVisible();
});
