// Единый формат словаря: { version: 2, updatedAt, levels: { '1': { title, topics: [{ id, name, icon, items }] }, '2', '3' } }
export const DICT_VERSION = 2;

export const LEVELS = [
    { num: '1', key: 'words', title: 'Слова', badge: 'Лёгкий', icon: '🌱', reward: 3, desc: 'Отдельные слова' },
    { num: '2', key: 'phrases', title: 'Словосочетания', badge: 'Средний', icon: '⭐', reward: 4, desc: 'Фразы из 2–3 слов' },
    { num: '3', key: 'sentences', title: 'Предложения', badge: 'Сложный', icon: '🚀', reward: 5, desc: 'Живые предложения' }
];

export const levelByKey = (key) => LEVELS.find((l) => l.key === key) || LEVELS[0];
export const topicsOf = (dict, key) => dict.levels[levelByKey(key).num].topics;
export const cloneDict = (dict) => JSON.parse(JSON.stringify(dict));

const text = (value) => (typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '');

function normalizeItem(raw, fallbackEmoji) {
    const en = text(raw?.en).replace(/\s+/g, ' ');
    const ru = text(raw?.ru).replace(/\s+/g, ' ');
    return en && ru ? { en, ru, emoji: text(raw.emoji) || fallbackEmoji } : null;
}

function normalizeTopics(source) {
    const entries = Array.isArray(source)
        ? source.map((t) => [text(t?.id), t])
        : Object.entries(source && typeof source === 'object' ? source : {});
    const used = new Set();
    const topics = [];
    let skipped = 0;
    entries.forEach(([rawId, raw], index) => {
        if (!raw || !Array.isArray(raw.items)) { skipped++; return; }
        // Id из названия: повторный импорт обновит ту же тему, а чужую не заменит.
        const name = text(raw.name) || text(raw.title);
        const base = rawId || `custom_${name.toLowerCase() || index}`;
        let id = base;
        for (let n = 2; used.has(id); n++) id = `${base}_${n}`;
        used.add(id);
        const icon = text(raw.icon) || text(raw.emoji) || '📚';
        const items = raw.items.map((it) => normalizeItem(it, text(raw.emoji) || text(raw.icon) || '📝')).filter(Boolean);
        skipped += raw.items.length - items.length;
        topics.push({ id, name: name || id, icon, items });
    });
    return { topics, skipped };
}

/** Понимает формат редактора ({ levels }) и формат наборов ({ words, phrases, sentences }). Возвращает null, если формат чужой. */
export function parseDictionary(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const hasLevels = raw.levels && typeof raw.levels === 'object';
    if (!hasLevels && !LEVELS.some((l) => raw[l.key] && typeof raw[l.key] === 'object')) return null;
    const dict = { version: DICT_VERSION, updatedAt: Number(raw.updatedAt) || 0, levels: {} };
    let skipped = 0;
    for (const level of LEVELS) {
        const source = hasLevels ? raw.levels[level.num] : raw[level.key];
        const res = normalizeTopics(source?.topics ?? source);
        skipped += res.skipped;
        dict.levels[level.num] = { title: level.title, topics: res.topics };
    }
    return { dict, skipped, topicCount: countTopics(dict), itemCount: countItems(dict) };
}

const sum = (list) => list.reduce((a, b) => a + b, 0);
export const countTopics = (dict) => sum(LEVELS.map((l) => dict.levels[l.num].topics.length));
export const countItems = (dict) => sum(LEVELS.map((l) => sum(dict.levels[l.num].topics.map((t) => t.items.length))));

/** Темы из incoming добавляются к base; тема с тем же id заменяется. */
export function mergeDictionaries(base, incoming) {
    const merged = cloneDict(base);
    for (const { num } of LEVELS) {
        const topics = merged.levels[num].topics;
        for (const topic of cloneDict(incoming).levels[num].topics) {
            const at = topics.findIndex((t) => t.id === topic.id);
            if (at >= 0) topics[at] = topic;
            else topics.push(topic);
        }
    }
    return merged;
}

/**
 * Сохранённый словарь v2 используется как есть: удалённые в редакторе темы не возвращаются.
 * Словарь v1 один раз объединяется со встроенным, как это делала старая версия игры.
 */
export function resolveDictionary(stored, defaults) {
    const parsed = parseDictionary(stored);
    if (!parsed) return { dict: cloneDict(defaults), isCustom: false };
    if (Number(stored.version) >= DICT_VERSION) return { dict: parsed.dict, isCustom: true };
    if (!parsed.itemCount) return { dict: cloneDict(defaults), isCustom: false };
    return { dict: mergeDictionaries(defaults, parsed.dict), isCustom: true };
}
