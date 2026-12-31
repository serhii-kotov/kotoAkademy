import { LEVELS, levelByKey, topicsOf } from '../shared/dictionary.js';
import { shuffle } from '../shared/util.js';
import { mathKey, pickByWeakness, wordKey } from './stats.js';

export const ROUND_SIZE = 10;
export const BASE_TABLES = [4, 5, 6, 7, 8, 9];
export const ALL_TABLES = [2, 3, 4, 5, 6, 7, 8, 9, 10];

export const MATH_MODES = [
    { id: 'mix', icon: '🎲', title: 'Микс', desc: 'Все задания' },
    { id: 'tricky', icon: '🎯', title: 'Хитрые ответы', desc: 'Похожие числа' },
    { id: 'type', icon: '⌨️', title: 'Напиши ответ', desc: 'Без подсказок' },
    { id: 'find_error', icon: '🕵️', title: 'Найди ошибку', desc: '1 из 3 неверный' },
    { id: 'missing', icon: '🧩', title: 'Спрятанное', desc: '6 × ? = 42' },
    { id: 'battle', icon: '⚔️', title: 'Битва котиков', desc: 'Знаки <, =, >' }
];

export const EN_MODES = [
    { id: 'mix', icon: '🎲', title: 'Микс', desc: 'Все задания' },
    { id: 'en_to_ru', icon: '📖', title: 'EN → RU', desc: 'Прочитай и переведи' },
    { id: 'listen', icon: '🎧', title: 'На слух', desc: 'Послушай и выбери' },
    { id: 'ru_to_en', icon: '🇬🇧', title: 'RU → EN', desc: 'Выбери перевод' },
    { id: 'en_error', icon: '🕵️', title: 'Найди ошибку', desc: '1 из 3 пар' },
    { id: 'spell', icon: '🔤', title: 'Собери', desc: 'Буквы / слова' }
];

const typesOf = (modes) => modes.map((m) => m.id).filter((id) => id !== 'mix');

/* ===== Умножение ===== */

export function trickyValues(a, b) {
    const ans = a * b;
    const min = ans >= 16 ? 13 : 2;
    const max = ans > 81 ? 120 : 99;
    const near = [a * (b - 1), a * (b + 1), (a - 1) * b, (a + 1) * b, ans - 1, ans + 1, ans - 2, ans + 2, ans - 10, ans + 10];
    const digits = String(ans);
    if (digits.length === 2) near.push(Number(digits[1] + digits[0]));
    return shuffle([...new Set(near)].filter((v) => v >= min && v <= max && v !== ans));
}

const withAnswer = (answer, wrong) => {
    const options = shuffle([answer, ...wrong]);
    return { options, answerIndex: options.indexOf(answer) };
};

const swapRandomly = ([a, b]) => (Math.random() < 0.5 ? [a, b] : [b, a]);

export function mathPairs(numbers, range) {
    const pairs = new Map();
    numbers.forEach((a) => range.forEach((b) => pairs.set(mathKey(a, b), [a, b])));
    return [...pairs.values()];
}

/** pairs — примеры задания: первый проверяется, остальные нужны для «Найди ошибку» и «Битвы». */
export function createMathTask(type, pairs, range) {
    const [a, b] = pairs[0];
    const ans = a * b;
    const base = { subject: 'math', type, reward: 3, pairs, keys: [mathKey(a, b)], summary: `${a} × ${b} = ${ans}` };

    if (type === 'tricky') {
        return {
            ...base, a, b, badge: '🎯 Хитрые ответы', instruction: 'Выбери правильный ответ среди похожих!',
            ...withAnswer(ans, trickyValues(a, b).slice(0, 3))
        };
    }
    if (type === 'type') {
        return { ...base, a, b, reward: 4, answer: String(ans), badge: '⌨️ Напиши ответ', instruction: 'Посчитай и набери ответ!' };
    }
    if (type === 'missing') {
        const hideFirst = Math.random() < 0.5;
        const hidden = hideFirst ? a : b;
        return {
            ...base, a, b, prod: ans, hideFirst, badge: '🧩 Спрятанное число', instruction: 'Какое число спряталось под лапкой?',
            ...withAnswer(hidden, shuffle(range.filter((n) => n !== hidden)).slice(0, 3))
        };
    }
    if (type === 'find_error') {
        const rows = shuffle(pairs.slice(0, 3).map(([x, y], i) => ({ a: x, b: y, wrong: i === 0, shown: i === 0 ? trickyValues(x, y)[0] : x * y })));
        return {
            ...base, rows, answerIndex: rows.findIndex((r) => r.wrong),
            badge: '🕵️ Найди ошибку', instruction: 'Один котик ошибся! Найди НЕПРАВИЛЬНЫЙ пример:'
        };
    }
    const [a2, b2] = pairs[1];
    const right = a2 * b2;
    const sign = ans < right ? '<' : ans > right ? '>' : '=';
    const options = ['<', '=', '>'];
    return {
        // По ошибке в сравнении нельзя понять, какой из двух примеров не выучен, поэтому keys пуст.
        ...base, type: 'battle', keys: [], a1: a, b1: b, a2, b2, options, answerIndex: options.indexOf(sign),
        badge: '⚔️ Битва котиков', instruction: 'Сравни два примера и выбери знак <, = или >',
        summary: `${a}×${b} (${ans}) ${sign} ${a2}×${b2} (${right})`
    };
}

export function buildMathRound({ numbers, extraTables, mode, items, now }) {
    const range = extraTables ? ALL_TABLES : BASE_TABLES;
    const all = mathPairs(numbers, range);
    const types = typesOf(MATH_MODES);
    const targets = pickByWeakness(all, ROUND_SIZE, ([a, b]) => mathKey(a, b), items, now);
    return shuffle(targets.map((target, i) => {
        const type = mode === 'mix' ? types[i % types.length] : mode;
        const others = shuffle(all.filter((p) => p !== target)).slice(0, 2);
        return createMathTask(type, [target, ...others].map(swapRandomly), range);
    }));
}

/* ===== Английский ===== */

const itemsOf = (topics) => topics.flatMap((t) => t.items);

export function wordPool(dict, level, selectedTopics) {
    const topics = topicsOf(dict, level);
    const chosen = itemsOf(topics.filter((t) => selectedTopics[level]?.includes(t.id)));
    return chosen.length ? chosen : itemsOf(topics);
}

/** Варианты не совпадают ни по-английски, ни по-русски, иначе верных ответов будет несколько. */
export function distractors(word, { dict, level, selectedTopics }, needed) {
    const seenEn = new Set([word.en.toLowerCase()]);
    const seenRu = new Set([word.ru.toLowerCase()]);
    const result = [];
    const sources = [
        wordPool(dict, level, selectedTopics),
        itemsOf(topicsOf(dict, level)),
        LEVELS.flatMap((l) => itemsOf(topicsOf(dict, l.key)))
    ];
    for (const source of sources) {
        for (const w of shuffle(source)) {
            if (result.length >= needed) return result;
            const en = w.en.toLowerCase();
            const ru = w.ru.toLowerCase();
            if (seenEn.has(en) || seenRu.has(ru)) continue;
            seenEn.add(en);
            seenRu.add(ru);
            result.push(w);
        }
    }
    return result;
}

function shuffledTiles(parts) {
    const tiles = shuffle(parts);
    return tiles.join('\n') === parts.join('\n') ? tiles.reverse() : tiles;
}

export function createEnTask(type, word, context) {
    const others = distractors(word, context, 3);
    const tokens = word.en.split(' ');
    const isPhrase = tokens.length > 1;
    const base = {
        subject: 'english', type, level: context.level, reward: levelByKey(context.level).reward, word,
        keys: [wordKey(word.en)], summary: `${word.en} — ${word.ru} ${word.emoji}`
    };
    if (type === 'spell' || !others.length) {
        const parts = isPhrase ? tokens : word.en.toUpperCase().split('');
        return {
            ...base, type: 'spell', isPhrase, answer: parts.join(isPhrase ? ' ' : ''), size: parts.length, tiles: shuffledTiles(parts),
            badge: isPhrase ? '🔤 Собери фразу' : '🔤 Собери слово',
            instruction: isPhrase ? 'Собери английскую фразу из слов по порядку:' : 'Собери английское слово из букв:'
        };
    }
    if (type === 'en_error') {
        const right = others.slice(0, 2);
        const fake = others[2] || right[0];
        const rows = shuffle([
            { en: word.en, emoji: word.emoji, shownRu: fake.ru, wrong: true },
            ...right.map((w) => ({ en: w.en, emoji: w.emoji, shownRu: w.ru, wrong: false }))
        ]);
        return {
            ...base, rows, answerIndex: rows.findIndex((r) => r.wrong),
            badge: '🕵️ Найди ошибку', instruction: 'Одна пара переведена НЕПРАВИЛЬНО! Найди её:'
        };
    }
    if (type === 'ru_to_en') {
        return {
            ...base, badge: '🇬🇧 RU → EN',
            instruction: isPhrase ? 'Выбери правильный перевод на английский:' : 'Выбери правильное английское слово:',
            ...withAnswer(word.en, others.map((w) => w.en))
        };
    }
    const listen = type === 'listen';
    return {
        ...base, badge: listen ? '🎧 На слух' : '📖 EN → RU',
        instruction: listen ? 'Послушай и выбери перевод:' : (isPhrase ? 'Как переводится эта фраза?' : 'Как переводится это слово?'),
        ...withAnswer(word.ru, others.map((w) => w.ru))
    };
}

export function buildEnRound({ mode, canListen, items, now, ...context }) {
    const types = typesOf(EN_MODES).filter((t) => t !== 'listen' || canListen);
    const pool = wordPool(context.dict, context.level, context.selectedTopics);
    const words = pickByWeakness(pool, ROUND_SIZE, (w) => wordKey(w.en), items, now);
    return shuffle(words.map((word, i) => createEnTask(mode === 'mix' ? types[i % types.length] : mode, word, context)));
}

/** То же задание с теми же числами или словом, но с новыми вариантами ответа. */
export function rebuildTask(task, { dict, selectedTopics, extraTables }) {
    if (task.subject === 'math') return createMathTask(task.type, task.pairs, extraTables ? ALL_TABLES : BASE_TABLES);
    return createEnTask(task.type, task.word, { dict, selectedTopics, level: task.level });
}

