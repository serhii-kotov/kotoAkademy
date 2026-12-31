import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const DIST = new URL('../dist/', import.meta.url);
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', png: 'image/png', webmanifest: 'application/manifest+json' };
const PROGRESS = 'koto_academy_v2';
const DICT = 'koto_academy_custom_en_v1';
const A2 = fileURLToPath(new URL('../data/a2-expressions.json', import.meta.url));

let server;
let browser;
let base;

before(async () => {
    server = createServer(async (req, res) => {
        const name = new URL(req.url, 'http://x').pathname.slice(1) || 'index.html';
        if (name === 'blank') { res.setHeader('content-type', 'text/html'); res.end('blank'); return; }
        try {
            const body = await readFile(new URL(name, DIST));
            res.setHeader('content-type', TYPES[name.split('.').pop()]);
            res.end(body);
        } catch {
            res.statusCode = 404;
            res.end();
        }
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${server.address().port}/`;
    // CHROME_CHANNEL=msedge позволяет запустить тесты в другом установленном браузере.
    browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' });
});

after(async () => {
    await browser?.close();
    server?.close();
});

async function session(t, seed = {}, options = {}) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', reducedMotion: 'reduce', ...options });
    const errors = [];
    context.on('weberror', (e) => errors.push(e.error().message));
    t.after(async () => {
        await context.close();
        assert.deepEqual(errors, []);
    });
    const page = await context.newPage();
    await page.goto(`${base}blank`);
    await page.evaluate((s) => Object.entries(s).forEach(([k, v]) => localStorage.setItem(k, JSON.stringify(v))), seed);
    return { context, page };
}

async function game(page, query = '') {
    await page.goto(`${base}index.html${query}`);
    await page.waitForSelector('body.ready');
}

async function editor(page) {
    await page.goto(`${base}koto_words_editor.html`);
    await page.waitForSelector('.entry-row');
}

const saved = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), PROGRESS);
const topicIds = (page) => page.$$eval('#en-topics-grid [data-topic]', (list) => list.map((b) => b.dataset.topic));
const factors = async (page) => (await page.textContent('.prompt-box')).match(/\d+/g).map(Number);

async function openParent(page) {
    await page.click('#btn-parent-open');
    const [a, b] = (await page.textContent('#gate-question')).match(/\d+/g).map(Number);
    await page.fill('#gate-input', String(a * b));
    await page.keyboard.press('Enter');
    await page.waitForSelector('#parent-modal:not(.hidden)');
}

const dictOf = (items, version = 2, name = 'Тест') => ({ version, updatedAt: 1, levels: { 1: { topics: [{ id: 'q', name, items }] }, 2: { topics: [] }, 3: { topics: [] } } });

test('a tap before loading finishes does not erase progress', async (t) => {
    const { page } = await session(t, { [PROGRESS]: { fish: 500, unlockedCats: ['ginger', 'snow'], updatedAt: 1 } });
    await page.addInitScript(() => {
        const open = IDBFactory.prototype.open;
        IDBFactory.prototype.open = function (...args) {
            const real = open.apply(this, args);
            const slow = {};
            real.onupgradeneeded = () => { slow.result = real.result; slow.onupgradeneeded?.(); };
            real.onsuccess = () => setTimeout(() => { slow.result = real.result; slow.onsuccess?.(); }, 300);
            return slow;
        };
        addEventListener('DOMContentLoaded', () => setTimeout(() => document.getElementById('tab-english').click(), 0));
    });
    await game(page);
    assert.equal(await page.textContent('#header-fish'), '500');
    await page.click('#tab-english');
    const data = await saved(page);
    assert.deepEqual([data.fish, data.unlockedCats, data.subject], [500, ['ginger', 'snow'], 'english']);
});

test('a malformed dictionary neither blocks nor erases progress', async (t) => {
    const { page } = await session(t, { [PROGRESS]: { fish: 500, updatedAt: 1 }, [DICT]: dictOf([{ en: 'one', ru: 'один', emoji: 1 }, null], 1) });
    await game(page);
    await page.click('#tab-english');
    assert.equal((await saved(page)).fish, 500);
    assert.ok((await topicIds(page)).includes('q'));
});

test('maths round: mistakes are repeated exactly, for a small reward', async (t) => {
    const { page } = await session(t, { [PROGRESS]: { mathMode: 'tricky', updatedAt: 1 } });
    await game(page);
    await page.click('#btn-start');
    const missed = [];
    for (let i = 0; i < 10; i++) {
        const [a, b] = await factors(page);
        const right = i >= 4;
        const texts = await page.$$eval('.answer-btn', (list) => list.map((x) => Number(x.textContent)));
        await page.click(`[data-answer="${texts.findIndex((v) => (v === a * b) === right)}"]`);
        assert.equal(await page.isVisible('.feedback-box.ok'), right);
        if (!right) missed.push(`${a}x${b}`);
        await page.click('#btn-next');
    }
    const before = (await saved(page)).fish;
    await page.click('#btn-fix-mistakes');
    const repeated = [];
    for (let i = 0; i < 4; i++) {
        const [a, b] = await factors(page);
        repeated.push(`${a}x${b}`);
        await page.locator('.answer-btn', { hasText: new RegExp(`^${a * b}$`) }).click();
        await page.click('#btn-next');
    }
    assert.deepEqual(repeated, missed);
    const data = await saved(page);
    assert.equal(data.fish - before, 4);
    assert.equal(Object.values(data.items).reduce((n, e) => n + e.n, 0), 14);
});

test('typed answers work from the keyboard, Enter moves on', async (t) => {
    const { page } = await session(t, { [PROGRESS]: { mathMode: 'type', updatedAt: 1 } });
    await game(page);
    await page.click('#btn-start');
    const [a, b] = await factors(page);
    await page.keyboard.type(`${a * b}5`);
    await page.keyboard.press('Backspace');
    await page.keyboard.press('Enter');
    assert.ok(await page.isVisible('.feedback-box.ok'));
    await page.keyboard.press('Enter');
    assert.equal(await page.textContent('#game-progress-text'), '2 / 10');
    assert.equal(await page.textContent('#typed-answer'), '');
    await page.click('#btn-sound');
    const [c, d] = await factors(page);
    await page.keyboard.type(String(c * d));
    await page.keyboard.press('Enter');
    assert.ok(await page.isVisible('.feedback-box.ok'));
});

test('dictionary text is shown as text, and quotes do not break answers', async (t) => {
    const items = [{ en: 'ship', ru: 'корабль "Мир" <b>' }, { en: 'a', ru: 'а' }, { en: 'b', ru: 'б' }, { en: 'c', ru: 'в' }];
    const { page } = await session(t, {
        [PROGRESS]: { subject: 'english', enMode: 'en_to_ru', updatedAt: 1 },
        [DICT]: dictOf(items, 2, '<img src=x onerror="window.hacked=1">')
    });
    await game(page);
    await page.click('#btn-start');
    for (let i = 0; i < 10; i++) {
        const en = await page.textContent('.prompt-box [lang="en"]');
        assert.ok(await page.isHidden('[data-reveal]'), 'emoji must not hint the answer');
        const index = await page.$$eval('.answer-btn', (list, ru) => list.findIndex((x) => x.textContent === ru), items.find((x) => x.en === en).ru);
        await page.click(`[data-answer="${index}"]`);
        assert.ok(await page.isVisible('.feedback-box.ok'));
        await page.click('#btn-next');
    }
    assert.equal(await page.evaluate(() => window.hacked), undefined);
});

test('every English mode can be played through', async (t) => {
    const { page } = await session(t, { [PROGRESS]: { subject: 'english', enLevel: 'phrases', updatedAt: 1 } });
    await game(page);
    await page.click('#btn-start');
    const seen = new Set();
    for (let i = 0; i < 10; i++) {
        seen.add(await page.textContent('#game-badge'));
        if (await page.isVisible('.spell-tiles')) {
            while (await page.locator('[data-tile]:not(:disabled)').count()) await page.locator('[data-tile]:not(:disabled)').first().click();
            await page.click('[data-spell="check"]');
        } else await page.click('[data-answer="0"]');
        await page.click('#btn-next');
    }
    assert.equal(seen.size, 5);
    assert.ok(await page.isVisible('#screen-result'));
});

test('editor: opening changes nothing, deletions reach the game, A2 file imports', async (t) => {
    const { context, page } = await session(t);
    await game(page);
    await page.click('#tab-english');
    const initial = await topicIds(page);
    const edit = await context.newPage();
    await editor(edit);
    assert.equal(await edit.evaluate((k) => localStorage.getItem(k), DICT), null);
    assert.equal(await edit.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);

    await edit.click('[data-topic-delete="animals"]');
    await edit.click('#btn-confirm-yes');
    await page.waitForFunction(() => !document.querySelector('[data-topic="animals"]'));
    await page.reload();
    await page.waitForSelector('body.ready');
    assert.deepEqual(await topicIds(page), initial.filter((id) => id !== 'animals'));

    await edit.click('#btn-import');
    await edit.setInputFiles('#import-file-input', A2);
    await edit.waitForFunction(() => document.getElementById('import-textarea').value);
    await edit.click('#btn-import-merge');
    await edit.click('[data-level="2"]');
    assert.ok(await edit.isVisible('[data-topic-id="a2_hobbies"]'));
    assert.ok(await edit.isVisible('[data-topic-id="everyday"]'));

    await edit.click('#btn-reset');
    await edit.click('#btn-confirm-yes');
    await page.waitForFunction(() => document.querySelector('[data-topic="animals"]'));
});

test('parent panel: gate, extra tables, A2 pack, transfer to another device', async (t) => {
    const { page } = await session(t, { [PROGRESS]: { fish: 77, updatedAt: 1 } });
    await game(page, '?addFish=5000&fish=9000');
    assert.equal(await page.textContent('#header-fish'), '77');
    await page.click('#btn-parent-open');
    await page.fill('#gate-input', '1');
    await page.keyboard.press('Enter');
    assert.ok(await page.isHidden('#parent-modal'));
    await page.keyboard.press('Escape');

    await openParent(page);
    await page.check('#set-extra');
    assert.equal(await page.locator('.heatmap tr').count(), 10);
    await page.click('summary:has(#dict-status)');
    await page.click('#btn-dict-a2');
    await page.waitForSelector('#btn-dict-a2:disabled');
    const code = await page.inputValue('#parent-code');

    const other = await session(t);
    await game(other.page);
    await openParent(other.page);
    await other.page.click('summary:has-text("Перенос")');
    await other.page.fill('#parent-code', code);
    await other.page.click('#btn-parent-import');
    await other.page.click('#btn-confirm-yes');
    await other.page.waitForSelector('#btn-dict-a2:disabled', { state: 'attached' });
    await other.page.reload();
    await other.page.waitForSelector('body.ready');
    const data = await saved(other.page);
    assert.deepEqual([data.fish, data.extraTables, data.enLevel], [77, true, 'phrases']);
    await other.page.click('#tab-english');
    assert.ok((await topicIds(other.page)).includes('a2_hobbies'));
});

test('shop: buying, stars and keyboard control', async (t) => {
    const { page } = await session(t, { [PROGRESS]: { fish: 200, updatedAt: 1 } });
    await game(page);
    await page.click('#btn-header-shop');
    await page.focus('[data-cat-id="snow"]');
    await page.keyboard.press('Enter');
    await page.click('[data-act="buy"]');
    await page.click('[data-act="star"]');
    await page.keyboard.press('Escape');
    assert.ok(await page.isHidden('#skin-modal'));
    assert.equal(await page.evaluate(() => document.activeElement.dataset.catId), 'snow');
    const data = await saved(page);
    assert.deepEqual([data.fish, data.activeCat, data.catStars], [10, 'snow', { snow: 1 }]);
});

test('A2 button restores missing topics without touching edited ones', async (t) => {
    const mine = { id: 'a2_hobbies', name: 'Моё', items: [{ en: 'my own phrase', ru: 'моя фраза' }] };
    const { page } = await session(t, { [DICT]: { version: 2, updatedAt: 1, levels: { 1: { topics: [] }, 2: { topics: [mine] }, 3: { topics: [] } } } });
    await game(page);
    await openParent(page);
    await page.click('summary:has(#dict-status)');
    await page.click('#btn-dict-a2');
    await page.waitForSelector('#btn-dict-a2:disabled');
    const topics = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).levels[2].topics, DICT);
    assert.equal(topics.length, 4);
    assert.equal(topics.find((x) => x.id === 'a2_hobbies').items[0].en, 'my own phrase');
});

test('a second open tab does not overwrite newer progress', async (t) => {
    const { context, page } = await session(t, { [PROGRESS]: { fish: 100, mathMode: 'type', updatedAt: 1 } });
    await game(page);
    const second = await context.newPage();
    await game(second);
    await second.click('#btn-start');
    const [a, b] = await factors(second);
    await second.keyboard.type(String(a * b));
    await second.keyboard.press('Enter');
    await page.waitForFunction(() => document.getElementById('header-fish').textContent === '104');
    await page.click('#tab-english');
    const data = await saved(page);
    assert.deepEqual([data.fish, Object.keys(data.items).length], [104, 1]);
});

test('leaving a round asks first', async (t) => {
    const { page } = await session(t);
    await game(page);
    assert.ok((await page.locator('#btn-start').boundingBox()).y < 800, 'start button is on the first screen');
    await page.click('#btn-start');
    await page.click('#btn-home');
    await page.click('#btn-confirm-cancel');
    assert.ok(await page.isVisible('#screen-game'));
    await page.click('#btn-home');
    await page.click('#btn-confirm-yes');
    assert.ok(await page.isVisible('#screen-home'));
});

test('works offline after the first visit, and directly from a file', async (t) => {
    const { page } = await session(t, {}, { serviceWorkers: 'allow' });
    await game(page);
    await page.evaluate(() => navigator.serviceWorker.ready);
    // Последний тест файла: сервер выключается по-настоящему, чтобы проверить именно кеш.
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    await game(page);
    await editor(page);
    await page.goto(new URL('index.html', DIST).href);
    await page.waitForSelector('body.ready');
    await page.click('#btn-start');
    assert.ok(await page.isVisible('#screen-game'));
});
