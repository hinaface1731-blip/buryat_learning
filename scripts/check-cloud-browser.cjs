// Run only against the locally built site with dedicated smoke accounts.
// No traces, screenshots, browser profile, request bodies or credentials are persisted.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const base = 'http://127.0.0.1:3000/buryat_learning/';
const endpoint = 'https://ktkfegiiuzulertjlquw.supabase.co';
const marker = 'cloud-smoke-browser-' + Date.now();
let stage = 'configuration';

async function check() {
  assert.equal(process.env.CLOUD_SYNC_ALLOW_TEST_WRITES, '1');
  assert.equal(process.env.EXPO_PUBLIC_SUPABASE_URL, endpoint);
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
  try {
    const context = await browser.newContext({ viewport: { width: 360, height: 760 } });
    const page = await context.newPage();
    let writes = 0;
    page.on('response', res => {
      if (res.url().startsWith(endpoint + '/rest/v1/progress') && res.request().method() === 'PATCH' && res.ok()) writes++;
    });
    const click = name => page.getByRole('button', { name, exact: true }).click();
    const synced = () => page.getByText(/^Синхронизировано /).waitFor();
    const containsMarker = () => page.evaluate(id =>
      !!JSON.parse(localStorage.getItem('buryat-mvp/v1')).state.progress.completedLessons[id], marker);
    async function login(suffix) {
      stage = 'password login ' + suffix;
      await page.getByLabel('Почта', { exact: true }).fill(process.env['CLOUD_TEST_EMAIL_' + suffix]);
      await page.getByLabel('Пароль', { exact: true }).fill(process.env['CLOUD_TEST_PASSWORD_' + suffix]);
      await click('Войти по паролю');
      await synced();
      console.log('PASS', stage);
    }
    async function logout() {
      stage = 'logout';
      await click('Выйти');
      await page.getByLabel('Почта', { exact: true }).waitFor();
      assert(!await containsMarker());
    }
    stage = 'guest import';
    await page.goto(base + 'backup');
    const today = new Date().toISOString().slice(0, 10);
    await page.getByLabel('Текст прогресса').fill(JSON.stringify({
      app: 'buryat-mvp', version: 1, exportedAt: new Date().toISOString(),
      progress: { xpByDate: {}, cards: {}, hearts: { date: today, count: 5 },
        completedLessons: { [marker]: { bestAccuracy: 1, lastCompleted: today } } },
    }));
    await click('Загрузить и объединить');
    await page.getByText(/Готово: прогресс объединён/).waitFor();
    await page.goto(base + 'account');
    await login('A');
    assert(await containsMarker());
    stage = 'offline';
    await context.setOffline(true);
    await click('Синхронизировать');
    await page.getByText(/Изменения остались/).waitFor();
    stage = 'online';
    const before = writes;
    await context.setOffline(false);
    await page.getByText(/Изменения остались/).waitFor({ state: 'hidden' });
    await synced();
    await page.waitForTimeout(6000);
    assert.equal(writes, before + 1);
    console.log('PASS offline error, reconnect, one successful update in 6s');
    await logout();
    await login('B');
    assert(!await containsMarker());
    console.log('PASS account isolation');
    await logout();
    await context.clearCookies();
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await login('A');
    assert(await containsMarker());
    console.log('PASS guest import retrieved after clearing storage');
    await logout();
  } finally {
    await browser.close();
  }
}
check().catch(() => { console.error('FAIL', stage); process.exitCode = 1; });
