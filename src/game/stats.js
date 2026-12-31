// Интервальное повторение: у каждого примера или слова есть ступень 0–5. Чем она выше, тем реже задание появляется.
const DAY_MS = 86400000;
const BOX_DAYS = [0, 0, 1, 3, 7, 21];
const MAX_BOX = BOX_DAYS.length - 1;
// По этим записям считается и серия дней, поэтому запас большой.
const KEEP_DAYS = 1000;

export const DAILY_BONUS = 20;
export const mathKey = (a, b) => `m:${Math.min(a, b)}x${Math.max(a, b)}`;
export const wordKey = (en) => `e:${en.toLowerCase()}`;

export function dayKey(time) {
    const d = new Date(time);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function shiftDay(time, days) {
    const d = new Date(time);
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() + days);
    return d.getTime();
}

const isDue = (entry, now) => now - entry.t >= BOX_DAYS[entry.b] * DAY_MS;

export function recordItem(items, key, ok, now) {
    const entry = items[key] || { n: 0, c: 0, b: 0, t: 0 };
    // Ступень растёт только в срок, иначе её можно «накрутить» за один день.
    const box = ok ? (isDue(entry, now) ? Math.min(MAX_BOX, entry.b + 1) : entry.b) : (entry.b > 2 ? 1 : 0);
    // После ошибки ступень не выше первой, поэтому забытое задание снова появится сразу.
    // Ранний верный ответ не сдвигает срок повторения.
    const time = ok && !isDue(entry, now) ? entry.t : now;
    items[key] = { n: entry.n + 1, c: entry.c + (ok ? 1 : 0), b: box, t: time };
}

/** Засчитывает ответ за сегодня. Возвращает true, когда именно этот ответ завершил цель дня. */
export function recordDay(days, ok, goal, now) {
    const key = dayKey(now);
    const day = days[key] || (days[key] = { n: 0, c: 0, g: false });
    day.n++;
    if (ok) day.c++;
    Object.keys(days).sort().slice(0, -KEEP_DAYS).forEach((k) => delete days[k]);
    if (day.g || day.c < goal) return false;
    day.g = true;
    return true;
}

export function goalStreak(days, now) {
    let streak = 0;
    let time = days[dayKey(now)]?.g ? now : shiftDay(now, -1);
    while (days[dayKey(time)]?.g) {
        streak++;
        time = shiftDay(time, -1);
    }
    return streak;
}

export function lastDays(days, count, now) {
    return Array.from({ length: count }, (_, i) => {
        const time = shiftDay(now, i - count + 1);
        return { time, ...(days[dayKey(time)] || { n: 0, c: 0, g: false }) };
    });
}

export function weightOf(entry, now) {
    if (!entry) return 4;
    return isDue(entry, now) ? 3 + (MAX_BOX - entry.b) * 2 : 1;
}

/** Взвешенная выборка без повторов; если элементов меньше, чем нужно, выборка повторяется по кругу. */
export function pickByWeakness(list, count, keyOf, items, now) {
    if (!list.length) return [];
    const result = [];
    while (result.length < count) {
        const ranked = list
            .map((value) => ({ value, rank: Math.random() ** (1 / weightOf(items[keyOf(value)], now)) }))
            .sort((x, y) => y.rank - x.rank);
        result.push(...ranked.slice(0, count - result.length).map((r) => r.value));
    }
    return result;
}

export function mastery(entry) {
    if (!entry) return 'new';
    if (entry.b >= 3) return 'strong';
    return entry.c / entry.n < 0.6 ? 'weak' : 'learning';
}

export function weakest(items, limit) {
    return Object.entries(items)
        .map(([key, e]) => ({ key, ...e, accuracy: e.c / e.n }))
        .filter((e) => e.c < e.n && e.b < 3)
        .sort((x, y) => x.b - y.b || x.accuracy - y.accuracy || y.n - x.n)
        .slice(0, limit);
}
