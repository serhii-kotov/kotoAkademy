import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LEVELS, countItems, mergeDictionaries, parseDictionary, resolveDictionary, topicsOf } from '../src/shared/dictionary.js';
import { ALL_TABLES, BASE_TABLES, EN_MODES, MATH_MODES, buildEnRound, buildMathRound, createEnTask, createMathTask, rebuildTask } from '../src/game/tasks.js';
import { goalStreak, mathKey, pickByWeakness, recordDay, recordItem, weakest, weightOf } from '../src/game/stats.js';
import { decodeTransfer, encodeTransfer, normalizeProgress } from '../src/game/progress.js';

const load = (name) => JSON.parse(readFileSync(new URL(`../data/${name}`, import.meta.url)));
const defaults = parseDictionary(load('default-dictionary.json')).dict;
const a2 = load('a2-expressions.json');
const DAY = 86400000;
const NOW = new Date(2026, 5, 15, 12).getTime();
const topicIds = (dict, key) => topicsOf(dict, key).map((t) => t.id);
const small = (items) => parseDictionary({ words: [{ id: 't', name: 'T', items }] }).dict;
const numericEmoji = { levels: { 1: { topics: [{ id: 'x', name: 5, items: [{ en: 'one', ru: 'один', emoji: 1 }, null, { en: '' }] }] } } };

test('dictionary: both file formats parse, malformed fields are repaired or skipped', () => {
    assert.equal(parseDictionary(a2).itemCount, 96);
    const res = parseDictionary(numericEmoji);
    assert.deepEqual(res.dict.levels['1'].topics[0], { id: 'x', name: '5', icon: '📚', items: [{ en: 'one', ru: 'один', emoji: '1' }] });
    assert.equal(res.skipped, 2);
    assert.equal(parseDictionary({ hello: 1 }), null);
    assert.equal(parseDictionary([]), null);
});

test('dictionary: v2 is authoritative, v1 is merged with defaults, garbage falls back', () => {
    const stored = small([{ en: 'one', ru: 'один' }]);
    assert.deepEqual(topicIds(resolveDictionary(stored, defaults).dict, 'words'), ['t']);
    const v1 = resolveDictionary({ ...stored, version: 1 }, defaults).dict;
    assert.deepEqual(topicIds(v1, 'words'), [...topicIds(defaults, 'words'), 't']);
    assert.deepEqual(resolveDictionary({ nope: true }, defaults), { dict: defaults, isCustom: false });
});

test('dictionary: importing topics without ids does not replace other topics', () => {
    const topic = (name) => parseDictionary({ words: [{ name, items: [{ en: name, ru: name }] }] }).dict;
    const merged = mergeDictionaries(mergeDictionaries(topic('Sport'), topic('School')), topic('Sport'));
    assert.deepEqual(topicsOf(merged, 'words').map((t) => t.name), ['Sport', 'School']);
});

test('built-in data has no ambiguous translations within a level', () => {
    for (const dict of [defaults, parseDictionary(a2).dict]) {
        for (const { key } of LEVELS) {
            const items = topicsOf(dict, key).flatMap((t) => t.items);
            for (const field of ['en', 'ru']) {
                const values = items.map((x) => x[field].toLowerCase());
                assert.deepEqual(values.filter((v, i) => values.indexOf(v) !== i), []);
            }
        }
    }
});

test('maths: every generated task has exactly one right answer', () => {
    for (const [numbers, extraTables] of [[[4], false], [BASE_TABLES, false], [[2], true], [ALL_TABLES, true]]) {
        for (const { id: mode } of MATH_MODES) {
            for (let i = 0; i < 40; i++) {
                const round = buildMathRound({ numbers, extraTables, mode, items: {}, now: NOW });
                assert.equal(round.length, 10);
                for (const t of round) {
                    if (t.type === 'tricky') {
                        assert.equal(new Set(t.options).size, 4);
                        assert.equal(t.options[t.answerIndex], t.a * t.b);
                    } else if (t.type === 'missing') {
                        assert.equal(new Set(t.options).size, 4);
                        assert.equal(t.options[t.answerIndex] * (t.hideFirst ? t.b : t.a), t.prod);
                    } else if (t.type === 'find_error') {
                        assert.deepEqual(t.rows.map((r) => r.a * r.b !== r.shown), t.rows.map((_, j) => j === t.answerIndex));
                        assert.equal(new Set(t.rows.map((r) => mathKey(r.a, r.b))).size, 3);
                    } else if (t.type === 'battle') {
                        const diff = Math.sign(t.a1 * t.b1 - t.a2 * t.b2);
                        assert.equal(t.options[t.answerIndex], ['<', '=', '>'][diff + 1]);
                    }
                }
            }
        }
    }
});

test('fixing mistakes repeats the same examples and words', () => {
    const context = { dict: defaults, selectedTopics: {}, level: 'words' };
    for (const type of MATH_MODES.map((m) => m.id).filter((id) => id !== 'mix')) {
        const task = createMathTask(type, [[7, 8], [4, 9], [5, 5]], BASE_TABLES);
        assert.equal(rebuildTask(task, context).summary, task.summary);
    }
    const word = topicsOf(defaults, 'words')[0].items[0];
    for (const type of EN_MODES.map((m) => m.id).filter((id) => id !== 'mix')) {
        const again = rebuildTask(createEnTask(type, word, context), context);
        assert.equal(again.word.en, word.en);
        if (type === 'en_error') assert.equal(again.rows[again.answerIndex].en, word.en);
    }
});

test('english: same translations never appear as two right options; tiny dictionaries still work', () => {
    const synonyms = small([{ en: 'big', ru: 'большой' }, { en: 'large', ru: 'Большой' }, { en: 'cat', ru: 'кот' }]);
    const context = { dict: synonyms, selectedTopics: {}, level: 'words' };
    const word = topicsOf(synonyms, 'words')[0].items[0];
    assert.deepEqual([...createEnTask('ru_to_en', word, context).options].sort(), ['big', 'cat']);
    const pair = createEnTask('en_error', word, context);
    assert.equal(pair.rows[pair.answerIndex].shownRu, 'кот');
    const single = small([{ en: 'ice cream', ru: 'мороженое' }]);
    const round = buildEnRound({ dict: single, selectedTopics: {}, level: 'words', mode: 'mix', canListen: true, items: {}, now: NOW });
    assert.ok(round.every((t) => t.type === 'spell' && t.answer === 'ice cream' && t.size === 2));
    const empty = buildEnRound({ dict: single, selectedTopics: {}, level: 'phrases', mode: 'mix', canListen: true, items: {}, now: NOW });
    assert.deepEqual(empty, []);
});

test('listening tasks are left out of the mix when speech is off', () => {
    const round = (canListen) => buildEnRound({ dict: defaults, selectedTopics: {}, level: 'words', mode: 'mix', canListen, items: {}, now: NOW });
    assert.ok(round(true).some((t) => t.type === 'listen'));
    assert.ok(!round(false).some((t) => t.type === 'listen'));
});

test('stats: steps grow only when due, mistakes lower them', () => {
    const items = {};
    for (let i = 0; i < 6; i++) recordItem(items, 'k', true, NOW + i);
    assert.equal(items.k.b, 2);
    recordItem(items, 'k', true, NOW + DAY + 10);
    assert.equal(items.k.b, 3);
    recordItem(items, 'k', false, NOW + DAY + 20);
    assert.deepEqual([items.k.n, items.k.c, items.k.b], [8, 7, 1]);
});

test('stats: a forgotten item comes back at once, whatever its step was', () => {
    for (let b = 0; b <= 5; b++) {
        const items = { k: { n: 9, c: 9, b, t: NOW - 30 * DAY } };
        recordItem(items, 'k', false, NOW);
        assert.ok(weightOf(items.k, NOW + 1000) > 4, `step ${b}`);
        assert.equal(weakest(items, 5).length, 1);
    }
});

test('stats: weak items are picked far more often than recently learned ones', () => {
    const items = { weak: { n: 4, c: 0, b: 0, t: NOW - 1000 }, known: { n: 4, c: 4, b: 4, t: NOW - 1000 } };
    let weak = 0;
    for (let i = 0; i < 1000; i++) if (pickByWeakness(['weak', 'known'], 1, (x) => x, items, NOW)[0] === 'weak') weak++;
    assert.ok(weak > 850, `weak picked ${weak}/1000`);
    assert.equal(pickByWeakness(['a', 'b', 'c'], 10, (x) => x, {}, NOW).length, 10);
});

test('daily goal is rewarded once a day and builds a streak', () => {
    const days = {};
    const reached = [1, 2, 3].map(() => recordDay(days, true, 2, NOW));
    assert.deepEqual(reached, [false, true, false]);
    assert.equal(goalStreak(days, NOW + DAY), 1);
    recordDay(days, true, 1, NOW + DAY);
    assert.equal(goalStreak(days, NOW + DAY), 2);
    assert.equal(goalStreak(days, NOW + 3 * DAY), 0);
    for (let i = 2; i < 100; i++) recordDay(days, true, 1, NOW + i * DAY);
    assert.equal(goalStreak(days, NOW + 99 * DAY), 100);
});

test('progress: old saves load, damaged values are repaired', () => {
    const old = normalizeProgress({ fish: 500, soundOn: false, unlockedCats: ['snow', 'hacker'], activeCat: 'snow', englishLevel: 'phrases', selectedNumbers: [7, 99] }, defaults);
    assert.deepEqual([old.fish, old.unlockedCats, old.activeCat, old.enLevel, old.selectedNumbers, old.speechOn], [500, ['ginger', 'snow'], 'snow', 'phrases', [7], false]);
    const bad = normalizeProgress({ fish: -5, activeCat: 'king', items: { 'm:4x5': 'x' }, days: [], catStars: { king: 3, ginger: 9 } }, defaults);
    assert.deepEqual([bad.fish, bad.activeCat, bad.items, bad.days, bad.catStars], [0, 'ginger', {}, {}, { ginger: 3 }]);
});

test('transfer code carries the dictionary and still accepts old codes', () => {
    const progress = normalizeProgress({ fish: 42 }, defaults);
    const custom = small([{ en: 'one', ru: 'один' }]);
    const res = decodeTransfer(encodeTransfer(progress, custom));
    assert.deepEqual([res.progress, countItems(res.dictionary)], [progress, 1]);
    const legacy = Buffer.from(JSON.stringify({ fish: 7, activeCat: 'ginger' })).toString('base64');
    assert.deepEqual(decodeTransfer(legacy), { progress: { fish: 7, activeCat: 'ginger' }, dictionary: null });
    assert.throws(() => decodeTransfer(Buffer.from('{"a":1}').toString('base64')));
});
