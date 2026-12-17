import chapters from '../content/path.json';
import course from '../content/course.json';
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

test('direct start, lesson and saved continuation survive reload', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('./');
  await expect(page.getByRole('textbox')).toHaveCount(0);
  await page.getByRole('button', { name: 'Начать', exact: true }).click();
  await page.getByRole('button', { name: 'Продолжить гостем' }).click();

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
  await expect(page.getByRole('button', { name: 'Начать', exact: true })).toBeVisible();
});

test('corrupt storage can be restored from backup without losing the original bytes', async ({ page }) => {
  await seed(page, { 'buryat-mvp/v1': '{broken-json' });
  await page.goto('./');
  await expect(page.getByText('Не удалось открыть сохранение', { exact: true })).toBeVisible();
  const backup = JSON.stringify({ app: 'buryat-mvp', version: 1, exportedAt: new Date().toISOString(), progress });
  await page.getByRole('textbox', { name: 'Резервная копия прогресса' }).fill(backup);
  await page.getByRole('button', { name: 'Восстановить из текста', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Начать', exact: true })).toBeVisible();
  const original = await page.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => k.startsWith('buryat-mvp/v1/recovery-'));
    return key ? localStorage.getItem(key) : null;
  });
  expect(original).toBe('{broken-json');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Начать', exact: true })).toBeVisible();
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
  await page.getByRole('button', { name: 'Продолжить гостем' }).click();
  await expect(page.getByRole('alert')).toContainText('Не удалось сохранить изменения');
  await expect(page.getByText('Сайн байна!', { exact: true })).toBeVisible();
});

test('locked links and all five tabs', async ({ page }) => {
  await page.goto('lesson/route-l2');
  await expect(page.getByText('Сначала завершите предыдущие уроки.')).toBeVisible();
  await page.getByRole('button', { name: 'К урокам' }).click();
  await expect(page.getByRole('button', { name: 'Начать', exact: true })).toBeVisible();
  for (const [tab, title] of [['quests', 'Задания дня'], ['practice', 'Карточек пока нет'], ['dictionary', 'Первые разговоры'], ['profile', 'Цель на день']]) {
    await page.goto(tab);
    await expect(page.getByText(title, { exact: true }).first()).toBeVisible();
  }
});

test('complete three conversations in sequence and retry a mistake', async ({ page }) => {
  test.setTimeout(150000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  const tap = (name: string) => page.getByRole('button', { name, exact: true, disabled: false }).last().click({ timeout: 5000 });
  await page.goto('./');
  await tap('Начать');
  await page.getByRole('button', { name: 'Продолжить гостем' }).click();
  for (let i = 1; i <= 3; i++) {
    await expect(page).toHaveURL(new RegExp('/lesson/route-l' + i + '$'));
    await tap('Дальше');
    for (let step = 0; step < 22; step++) {
      const ex = await page.evaluate((i) => {
        const s = JSON.parse(localStorage.getItem('buryat-mvp/sessions')!).state.saved['route-l' + i]?.session;
        return s?.queue[s.index];
      }, i);
      if (!ex) break;
      if (ex.type === 'match_pairs') {
        for (const item of ex.items) { await tap(item.buryat); await tap(item.russian); }
      } else if (ex.type === 'dialogue') {
        for (const line of ex.lines) if (line.role === 'learner') await tap(line.item.buryat);
      } else if (ex.type === 'build_sentence' || ex.type === 'spell_word') {
        for (const token of ex.type === 'spell_word' ? ex.answer.toLowerCase().replace(/[^\p{L}]/gu, '') : ex.answer) await tap(token);
        await tap('Проверить');
      } else if (ex.type === 'type_answer') {
        await page.getByLabel('Поле ответа').fill(ex.answers[0].toUpperCase());
        await tap('Проверить');
      } else if (ex.type === 'multiple_choice') {
        await tap(i === 3 && step === 0 ? ex.options.find((o: string) => o !== ex.answer) : ex.answer);
      } else expect(ex.type).toBe('intro');
      await tap('Дальше');
    }
    await expect(page).toHaveURL(/\/result$/);
    if (i < 3) await page.getByRole('button', { name: /^Следующий урок/ }).click();
  }
  await page.getByRole('button', { name: 'Повторить ошибки' }).click();
  await expect(page.getByRole('button', { name: 'Закрыть урок' })).toBeVisible();
  await tap('Спасибо!');
  await tap('Дальше');
  await expect(page.getByText('Повторение завершено', { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test('after initial cache, start and resume a lesson offline', async ({ page, context }) => {
  await page.goto('./');
  await expect(page.getByRole('button', { name: 'Начать', exact: true })).toBeVisible();
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('button', { name: 'Начать', exact: true }).click();
  await page.getByRole('button', { name: 'Продолжить гостем' }).click();
  await page.getByRole('button', { name: 'Дальше', exact: true }).click();
  await page.reload();
  await page.getByRole('button', { name: 'Продолжить', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Здравствуйте!', exact: true })).toBeVisible();
});

test('old progress, stale draft, dark theme, export and import', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
  const done = { bestAccuracy: 0.85, lastCompleted: '2026-10-01' };
  const old = { ...progress, completedLessons: { 'route-l1': done, 't-eda-l1': done }, xpByDate: { '2026-10-01': 40 } };
  await seed(page, {
    'buryat-mvp/v1': JSON.stringify({ version: 6, state: { settings: { ...settings, theme: 'dark' }, progress: old } }),
    'buryat-mvp/sessions': JSON.stringify({ version: 1, state: { saved: { 'route-l2': { stamp: 'old', session: {}, savedAt: 1 } } } }),
  });
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Спроси о новостях', exact: true })).toBeVisible();
  await expect(page.getByText(/Задания обновились/)).toBeVisible();
  await page.goto('lesson/t-eda-l1');
  await expect(page.getByRole('button', { name: 'Закрыть урок' })).toBeVisible();
  await page.goto('lesson/t-eda-l2');
  await expect(page.getByText(/Сначала завершите/)).toBeVisible();
  await page.goto('backup');
  const download = page.waitForEvent('download');
  await page.getByText('Скачать JSON-файл').click();
  const file = await download;
  const text = (await import('node:fs/promises')).readFile(await file.path(), 'utf8');
  const backup = JSON.parse(await text);
  expect(backup.progress.completedLessons).toEqual(old.completedLessons);
  backup.progress.xpByDate['2026-10-02'] = 15;
  await page.getByLabel('Текст прогресса').fill(JSON.stringify(backup));
  await page.getByText('Загрузить и объединить').click();
  await expect(page.getByText(/Готово: прогресс объединён/)).toBeVisible();
  await page.reload();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('buryat-mvp/v1')!).state.progress.xpByDate)).toEqual({ '2026-10-01': 40, '2026-10-02': 15 });
});

test('completed course offers practice, the dictionary finds a phrase', async ({ page }) => {
  const { units } = course;
  const completedLessons = Object.fromEntries(units.filter(u => chapters.includes(u.id)).flatMap(u => u.lessons.map(l => [l.id, { bestAccuracy: 1, lastCompleted: '2026-10-01' }])));
  await seed(page, { 'buryat-mvp/v1': JSON.stringify({ version: 7, state: { settings, progress: { ...progress, completedLessons } } }) });
  await page.goto('./');
  await expect(page.getByText('Курс завершён!')).toBeVisible();
  await page.getByText('Открыть повторение').click();
  await page.getByText('Другие тренировки').click();
  await page.getByText('Алфавит и названия букв').click();
  for (const pair of ['Ү ү', 'Ө ө', 'Һ һ']) await expect(page.getByText(pair, { exact: true })).toBeVisible();
  await page.getByText('Скрыть алфавит').click();
  await page.getByRole('button', { name: /^Слова\./ }).click();
  await expect(page.getByRole('button', { name: 'Закрыть урок' })).toBeVisible();
  await page.goto('dictionary');
  await page.getByLabel('Поиск по словарю').fill('Баярлаа');
  await expect(page.getByText('Спасибо!', { exact: true }).first()).toBeVisible();
});

test('legacy cultural stops without beta chapters remain readable', async ({ page }) => {
  for (const id of ['ivolga', 'steppe', 'tunka']) {
    await page.goto('place/' + id);
    await expect(page.getByText('Это интересно')).toBeVisible();
    await expect(page.getByText('К урокам')).toBeVisible();
  }
});

test('audio samples and external synthesis stay separate from grading', async ({ page }) => {
  await page.goto('practice');
  await expect(page.getByText('Баярлаа!', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Прослушать медленно' })).toBeVisible();
  await page.getByRole('button', { name: 'Дальше', exact: true }).click();
  await expect(page.getByText('Уулзатараа баяртай!', { exact: true })).toBeVisible();
  await page.goto('lesson/route-l1');
  const link = page.getByRole('link', { name: /Яндекс · послушать/ });
  await expect(link).toHaveAttribute('href', 'https://translate.yandex.ru/?source_lang=bua&target_lang=ru&text=' + encodeURIComponent('Сайн байна!'));
  await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(page.getByRole('button', { name: 'Прослушать', exact: true })).toHaveCount(0);
});

test('a learner can bookmark a contextual hint and retain it across reloads', async ({ page }) => {
  await page.goto('./');
  const tap = (name: string) => page.getByRole('button', { name, exact: true }).first().click();
  await tap('Поздоровайся');
  await page.getByRole('button', { name: 'Продолжить гостем' }).click();
  await tap('Дальше');
  await tap('Сайн · показать перевод');
  await expect(page.locator('[aria-live="polite"]').getByText('Здравствуйте!', { exact: true })).toBeVisible();
  await tap('В закладки · Сайн байна!');
  await page.reload();
  await tap('Продолжить');
  await tap('Здравствуйте!');
  await expect(page.getByText('Верно с подсказкой')).toBeVisible();
  await page.goto('dictionary');
  await page.getByRole('button', { name: /^Закладки/ }).click();
  await expect(page.getByRole('button', { name: 'Убрать из закладок · Сайн байна!' })).toBeVisible();
  await tap('Тренировать · 1 слово');
  await expect(page.getByRole('button', { name: 'Закрыть урок' })).toBeVisible();
});

test('single path, notebook, clean intro, resume ring and daily tab', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.goto('./');
  const tap = (name: string) => page.getByRole('button', { name, exact: true }).click();
  await expect(page.getByText('Начать', { exact: true })).toBeInViewport();
  await expect(page.getByText(/По Бурятии|Задания дня/)).toHaveCount(0);
  await tap('Слова урока');
  await expect(page.getByText('Амгалан үдэр!', { exact: true })).toBeVisible();
  await tap('Закрыть');
  await tap('Спроси о новостях');
  await expect(page.getByText(/Сначала пройдите/)).toBeVisible();
  await tap('Закрыть');
  await tap('Начать');
  await page.getByRole('button', { name: 'Продолжить гостем' }).click();
  await expect(page.getByText('Здравствуйте!', { exact: true })).toBeVisible();
  await expect(page.getByText(/Нажмите на слово|ваша реплика|разные буквы|ваша очередь/i)).toHaveCount(0);
  await tap('Дальше');
  await tap('Закрыть урок');
  await expect(page.getByRole('progressbar', { name: 'Прогресс урока' })).toHaveAttribute('aria-valuenow', '6');
  await page.getByLabel('Задания', { exact: true }).click();
  await expect(page.getByText('Задания дня')).toBeInViewport();
  await expect(page.getByRole('progressbar', { name: 'Опыт за неделю' })).toHaveAttribute('aria-valuemax', '150');
  await page.getByLabel('Учиться', { exact: true }).click();
  await expect(page.getByText('Продолжить урок')).toBeInViewport();
});

test('returning learner lands on the next step and opens a completed chest', async ({ page }) => {
  const completedLessons = Object.fromEntries(course.units[0].lessons.map(l => [l.id, { bestAccuracy: 1, lastCompleted: '2026-10-01' }]));
  await seed(page, { 'buryat-mvp/v1': JSON.stringify({ version: 7, state: { settings, progress: { ...progress, completedLessons } } }) });
  await page.goto('./');
  await expect(page.getByText('Следующий урок', { exact: true })).toBeInViewport();
  await expect(page.getByText('10/76')).toBeVisible();
  await page.getByRole('button', { name: 'Сундук слов, уроки 1–4' }).click();
  await expect(page.getByText('Сайн байна!', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Закрыть', exact: true }).click();
  await page.getByText('Назови близких', { exact: true }).click();
  await expect(page.getByText('Следующий урок', { exact: true })).toBeInViewport();
});

test('previous beta graduates continue with numbers and keep their first 24 lessons', async ({ page }) => {
  const completedLessons = Object.fromEntries(course.units.slice(0, 7).flatMap(u =>
    u.lessons.map(l => [l.id, { bestAccuracy: 1, lastCompleted: '2026-10-01' }])));
  await seed(page, { 'buryat-mvp/v1': JSON.stringify({ version: 7, state: { settings, progress: { ...progress, completedLessons } } }) });
  await page.goto('./');
  await expect(page.getByText('24/76')).toBeVisible();
  await expect(page.getByText('Сосчитай до пяти', { exact: true }).first()).toBeVisible();
  const next = page.getByText('Следующий урок', { exact: true });
  await expect(next).toBeInViewport();
  await next.click();
  await expect(page).toHaveURL(/lesson\/t-chisla-l1$/);
  await expect(page.getByText('нэгэн', {exact:true})).toBeVisible();
  await expect(page.getByLabel('нэгэн · показать перевод')).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Закрыть урок' })).toBeVisible();
});

test('story hints, correction, library and best score survive reload', async ({ page }) => {
  await seed(page, { 'buryat-mvp/v1': state });
  await page.goto('./practice');
  const tap = (name: string) => page.getByRole('button', { name, exact: true }).click();
  await tap('Все истории');
  await tap('Читать · Чай для двоих');
  await tap('һүтэй · показать перевод');
  await expect(page.getByText('һүтэй — с молоком')).toBeVisible();
  await tap('Скрыть перевод');
  await tap('Чай с молоком');
  await tap('Дальше');
  await tap('Чай');
  await expect(page.getByText('Верный ответ — Воду')).toBeVisible();
  await tap('Дальше');
  await tap('Хлеб');
  await tap('Финал');
  await expect(page.getByText(/2 из 3.*6 XP/)).toBeVisible();
  await tap('Прочитать снова');
  for (const [answer, next] of [['Чай с молоком', 'Дальше'], ['Воду', 'Дальше'], ['Хлеб', 'Финал']]) {
    await tap(answer);
    await tap(next);
  }
  await expect(page.getByText(/3 из 3.*3 XP/)).toBeVisible();
  await tap('Все истории');
  await expect(page.getByText('3/24', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText('3/24', { exact: true })).toBeVisible();
});

test('dictionary examples stay local until the user requests Burlang', async ({ page }) => {
  const calls: string[] = [];
  await page.route('https://burlang.ru/api/v1/**', async route => {
    const url = new URL(route.request().url());
    const word = url.searchParams.get('q')!;
    calls.push(word);
    if (word !== 'нохой') return route.abort();
    await route.fulfill({ json: { translations: url.pathname.includes('buryat-word') ? [{ value: 'собака, пёс.' }] : [] },
      headers: { 'Access-Control-Allow-Origin': '*' } });
  });
  await page.goto('./dictionary');
  await expect(page.getByText('Слово дня')).toBeVisible();
  const search = page.getByLabel('Поиск по словарю');
  await search.fill('нохой');
  await page.getByRole('button', { name: 'Примеры · нохой', exact: true }).click();
  await expect(page.getByRole('button', { name: 'хара · показать перевод', exact: true })).toBeVisible();
  expect(calls).toEqual([]);
  await page.getByRole('button', { name: /Искать «нохой» в Burlang/ }).click();
  await expect(page.getByText('собака, пёс.')).toBeVisible();
  expect(calls).toEqual(['нохой', 'нохой']);
  await search.fill('һү');
  await page.getByRole('button', { name: /Искать «һү» в Burlang/ }).click();
  await expect(page.getByText(/Не удалось связаться с Burlang/)).toBeVisible();
  await expect(page.getByText('собака, пёс.')).toHaveCount(0);
});

test('practice prioritizes a missed word and offers recall on the second visit', async ({ page }) => {
  const cards = { nokhoy: { ease: 1.9, interval: 1, reps: 1, lapses: 1, due: '2026-10-01', lastReviewed: '2026-09-30' } };
  await seed(page, { 'buryat-mvp/v1': JSON.stringify({ version: 7, state: { settings, progress: { ...progress, cards } } }) });
  await page.goto('./practice');
  await page.getByRole('button', { name: 'Работа над ошибками' }).click();
  await expect(page.getByText('Соберите слово из букв')).toBeVisible();
  const tap = (name: string) => page.getByRole('button', { name, exact: true, disabled: false }).last().click();
  for (const letter of 'нохой') await tap(letter);
  await tap('Проверить');
  await tap('Дальше');
  await expect(page.getByText('Повторение завершено', { exact: true })).toBeVisible();
  await page.goto('./practice');
  await expect(page.getByRole('button', { name: 'Все истории' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Работа над ошибками' })).toHaveCount(0);
});

test('onboarding saves character and daily goal before starting a lesson', async ({page}) => {
  const tap = (name:string) => page.getByRole('button',{name,exact:true}).click();
  await page.goto('./');
  await tap('Начать');
  await page.getByLabel('Имя или ник').fill('Арюна');
  await tap('Создать персонажа');
  await tap('Волосы');
  await tap('Два пучка');
  await tap('Детали');
  await tap('Очки');
  await tap('Дальше');
  await page.getByText('15 минут',{exact:true}).click();
  await tap('Начать урок');
  await expect(page.getByText('Сайн байна!',{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:/показать перевод/})).toHaveCount(0);
  await page.goto('./profile');
  await expect(page.getByLabel('Имя',{exact:true})).toHaveValue('Арюна');
  const saved = await page.evaluate(()=>JSON.parse(localStorage['buryat-mvp/v1']).state.settings);
  expect(saved).toMatchObject({name:'Арюна',avatar:'sain-130010',dailyGoal:30,onboarded:true});
});

test('outfits earned, purchased and restored after a reload', async ({page}) => {
  const tap = (name:string) => page.getByRole('button',{name,exact:true}).click();
  const completedLessons = Object.fromEntries([1,2,3,4].map(i=>['route-l'+i,{bestAccuracy:1,lastCompleted:'2026-10-01'}]));
  await seed(page, { 'buryat-mvp/v1': JSON.stringify({version:7,state:{settings,progress:{...progress,completedLessons}}}) });
  await page.goto('./quests');
  await tap('Пазл Байкал');
  for (const i of [1,2,2,4,3,4]) await tap('Деталь '+i);
  await tap('В гардероб');
  await tap('Волны Байкала');
  await expect(page.getByRole('button',{name:'Сохранить образ'})).toBeVisible();
  await tap('Брусника');
  await tap('Купить и надеть за 15 💎');
  await expect(page.getByText('Задания дня',{exact:true})).toBeVisible();
  await page.goto('./wardrobe');
  await expect(page.getByText('Брусника',{exact:true})).toBeVisible();
  await expect(page.getByText('5',{exact:true})).toBeVisible();
  await tap('Тайга');
  await expect(page.getByRole('button',{name:/Не хватает/})).toBeDisabled();
});

test('listening reveals choices after playback and allows an ungraded retry', async ({page}) => {
  test.setTimeout(80000);
  await page.goto('./practice');
  const tap = (name:string) => page.getByRole('button',{name,exact:true}).click();
  await tap('Аудирование');
  await expect(page.getByText('Что звучит?')).toBeVisible();
  for(let i=0;i<5;i++){
    await tap(i===1?'Медленно':'Прослушать');
    const choices = page.getByRole('button').filter({hasNotText:/Пропустить|Медленно/});
    await expect(choices).toHaveCount(5);
    await choices.nth(2).click();
    await expect(page.getByText(/Верно!|Правильный ответ/)).toBeVisible();
    await tap('Дальше');
  }
  await expect(page.getByText(/из 5 верно/)).toBeVisible();
  if (await page.getByRole('button',{name:/Повторить ошибки/}).count()) {
    await page.getByRole('button',{name:/Повторить ошибки/}).click();
    await expect(page.getByRole('button',{name:'Прослушать',exact:true})).toBeVisible();
  }
  const result = await page.evaluate(()=>JSON.parse(localStorage['buryat-mvp/v1']??'null')?.state.progress);
  expect(result?.cards??{}).toEqual({});
  expect(result?.xpByDate??{}).toEqual({});
});
