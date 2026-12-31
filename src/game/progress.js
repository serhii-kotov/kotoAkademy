import { LEVELS, parseDictionary, topicsOf } from '../shared/dictionary.js';
import { CATS } from './cats.js';
import { ALL_TABLES, BASE_TABLES, EN_MODES, MATH_MODES } from './tasks.js';

export const PROGRESS_VERSION = 3;
export const GOALS = [10, 20, 30, 50];
export const STAR_COSTS = [150, 300, 500];
const MAX_FISH = 9999999;

const isObject = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const bool = (value, fallback) => (typeof value === 'boolean' ? value : fallback);
const count = (value) => (Number.isFinite(value) && value > 0 ? Math.floor(value) : 0);
const known = (value, list, fallback) => (list.includes(value) ? value : fallback);

export const clampFish = (value) => Math.min(MAX_FISH, count(value));
export const tablesFor = (extraTables) => (extraTables ? ALL_TABLES : BASE_TABLES);

/** Оставляет только существующие темы; если не осталось ни одной — выбирает все. */
export function syncTopics(selected, dict) {
    const result = {};
    for (const { key } of LEVELS) {
        const all = topicsOf(dict, key).map((t) => t.id);
        const kept = Array.isArray(selected?.[key]) ? all.filter((id) => selected[key].includes(id)) : [];
        result[key] = kept.length ? kept : all;
    }
    return result;
}

function normalizeItems(raw) {
    const items = {};
    if (!isObject(raw)) return items;
    for (const [key, e] of Object.entries(raw)) {
        if (!/^[me]:/.test(key) || !isObject(e) || !count(e.n)) continue;
        items[key] = { n: count(e.n), c: Math.min(count(e.c), count(e.n)), b: Math.min(5, count(e.b)), t: count(e.t) };
    }
    return items;
}

function normalizeDays(raw) {
    const days = {};
    if (!isObject(raw)) return days;
    for (const [key, d] of Object.entries(raw)) {
        if (/^\d{4}-\d\d-\d\d$/.test(key) && isObject(d)) days[key] = { n: count(d.n), c: count(d.c), g: d.g === true };
    }
    return days;
}

/** Принимает сохранение любой версии (или null) и всегда возвращает полный корректный прогресс. */
export function normalizeProgress(raw, dict) {
    const d = isObject(raw) ? raw : {};
    const catIds = CATS.map((c) => c.id);
    const owned = new Set(Array.isArray(d.unlockedCats) ? d.unlockedCats : []);
    const unlockedCats = catIds.filter((id) => id === 'ginger' || owned.has(id));
    const catStars = {};
    if (isObject(d.catStars)) {
        unlockedCats.forEach((id) => {
            const n = Math.min(STAR_COSTS.length, count(d.catStars[id]));
            if (n) catStars[id] = n;
        });
    }
    const extraTables = bool(d.extraTables, false);
    const tables = tablesFor(extraTables);
    const numbers = Array.isArray(d.selectedNumbers) ? tables.filter((n) => d.selectedNumbers.map(Number).includes(n)) : [];
    const soundOn = bool(d.soundOn, true);
    return {
        version: PROGRESS_VERSION,
        updatedAt: count(d.updatedAt),
        fish: clampFish(d.fish),
        unlockedCats,
        catStars,
        activeCat: known(d.activeCat, unlockedCats, 'ginger'),
        soundOn,
        // Раньше озвучка выключалась вместе со звуками.
        speechOn: bool(d.speechOn, soundOn),
        subject: known(d.subject, ['math', 'english'], 'math'),
        extraTables,
        selectedNumbers: numbers.length ? numbers : [...tables],
        mathMode: known(d.mathMode, MATH_MODES.map((m) => m.id), 'mix'),
        enLevel: known(d.enLevel || d.englishLevel, LEVELS.map((l) => l.key), 'words'),
        selectedTopics: syncTopics(d.selectedTopics || d.selectedTopicsByLevel, dict),
        enMode: known(d.enMode || d.englishMode, EN_MODES.map((m) => m.id), 'mix'),
        dailyGoal: known(d.dailyGoal, GOALS, 20),
        items: normalizeItems(d.items),
        days: normalizeDays(d.days)
    };
}

/** Статистика не помещается в cookie, поэтому там хранится только самое ценное. */
export const cookieBackup = (p) => ({
    updatedAt: p.updatedAt, fish: p.fish, unlockedCats: p.unlockedCats, catStars: p.catStars, activeCat: p.activeCat
});

export function encodeTransfer(progress, dictionary) {
    const bytes = new TextEncoder().encode(JSON.stringify({ format: 'koto-transfer', progress, dictionary }));
    let bin = '';
    bytes.forEach((b) => { bin += String.fromCharCode(b); });
    return btoa(bin);
}

/** Понимает и старые коды, в которых был только прогресс. */
export function decodeTransfer(code) {
    const bin = atob(code.trim());
    const data = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (ch) => ch.charCodeAt(0))));
    const progress = data?.format === 'koto-transfer' ? data.progress : data;
    if (!isObject(progress) || typeof progress.fish !== 'number') throw new Error('Unknown transfer code');
    return { progress, dictionary: parseDictionary(data.dictionary)?.dict || null };
}
