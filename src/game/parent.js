import { a2Pack, defaultDictionary, removeDictionary, saveDictionary } from '../shared/dictionary-store.js';
import { LEVELS, countItems, countTopics, mergeDictionaries, parseDictionary, topicsOf } from '../shared/dictionary.js';
import { askConfirm, closeDialog, openDialog, readJSONFile, showToast } from '../shared/ui.js';
import { $, escapeHTML, randInt } from '../shared/util.js';
import { addFish, app, save, setDictionary } from './app.js';
import { goHome, renderHome } from './home.js';
import { GOALS, clampFish, decodeTransfer, encodeTransfer, normalizeProgress, tablesFor } from './progress.js';
import { isScreen } from './screens.js';
import { renderShop } from './shop.js';
import { playSound } from './sound.js';
import { lastDays, mastery, mathKey, weakest } from './stats.js';

let gateAnswer = 0;

/** Простая защита от случайного входа ребёнка, а не настоящий пароль. */
export function openGate() {
    const a = randInt(13, 19);
    const b = randInt(12, 19);
    gateAnswer = a * b;
    $('gate-question').textContent = `${a} × ${b}`;
    $('gate-input').value = '';
    openDialog('gate-modal', { focus: 'gate-input' });
}

function openParent() {
    renderParent();
    openDialog('parent-modal', { focus: 'parent-title' });
    $('parent-modal').querySelector('.modal-card').scrollTop = 0;
}

function renderReport() {
    const { days, items, extraTables } = app.progress;
    const week = lastDays(days, 7, Date.now());
    const peak = Math.max(1, ...week.map((d) => d.n));
    $('report-days').innerHTML = week.map((d) => {
        const label = new Date(d.time).toLocaleDateString('ru-RU', { weekday: 'short' });
        const height = (n) => Math.round((n / peak) * 64);
        return `
            <div class="day" title="${d.c} верно из ${d.n}">
                <span class="day-num">${d.n ? `${d.c}/${d.n}` : '–'}</span>
                <span class="day-bar" style="height:${height(d.n)}px"><span style="height:${height(d.c)}px"></span></span>
                <span class="day-label">${label}${d.g ? ' ⭐' : ''}</span>
            </div>`;
    }).join('');

    const tables = tablesFor(extraTables);
    $('report-heatmap').innerHTML = `
        <table class="heatmap">
            <tr><th scope="col">×</th>${tables.map((n) => `<th scope="col">${n}</th>`).join('')}</tr>
            ${tables.map((a) => `<tr><th scope="row">${a}</th>${tables.map((b) => {
                const entry = items[mathKey(a, b)];
                const accuracy = entry ? `${Math.round((entry.c / entry.n) * 100)}` : '';
                return `<td class="cell-${mastery(entry)}" title="${a} × ${b}: ${entry ? `${entry.c} верно из ${entry.n}` : 'ещё не было'}">${accuracy}</td>`;
            }).join('')}</tr>`).join('')}
        </table>`;

    const translations = new Map(LEVELS.flatMap((l) => topicsOf(app.dict, l.key).flatMap((t) => t.items)).map((w) => [`e:${w.en.toLowerCase()}`, `${w.en} — ${w.ru}`]));
    $('report-weak').innerHTML = weakest(items, 12).map((e) => {
        const name = e.key.startsWith('m:') ? e.key.slice(2).replace('x', ' × ') : translations.get(e.key) || e.key.slice(2);
        return `<span class="mistake-pill">${escapeHTML(name)} <small>${e.c}/${e.n}</small></span>`;
    }).join('') || '<span class="muted small">Пока ничего: ошибок ещё не было или всё уже выучено.</span>';
}

/** Только недостающие темы набора: уже добавленные взрослый мог изменить. */
function missingA2() {
    const pack = a2Pack();
    LEVELS.forEach(({ num, key }) => {
        const ids = topicsOf(app.dict, key).map((t) => t.id);
        pack.levels[num].topics = topicsOf(pack, key).filter((t) => !ids.includes(t.id));
    });
    return pack;
}

function renderParent() {
    const p = app.progress;
    renderReport();
    $('set-extra').checked = p.extraTables;
    $('set-speech').checked = p.speechOn;
    $('set-goal').innerHTML = GOALS.map((g) => `<option value="${g}" ${g === p.dailyGoal ? 'selected' : ''}>${g}</option>`).join('');
    $('dict-status').textContent = `${app.isCustomDict ? 'свой' : 'базовый'}, записей: ${countItems(app.dict)}`;
    const a2Done = !countTopics(missingA2());
    $('btn-dict-a2').disabled = a2Done;
    $('btn-dict-a2').textContent = a2Done ? '✓ Набор A2 добавлен' : '➕ Набор A2';
    $('parent-fish-now').textContent = `${p.fish} 🐟`;
    $('parent-set-input').value = String(p.fish);
    $('parent-code').value = encodeTransfer(p, app.isCustomDict ? app.dict : null);
}

function refresh() {
    if (isScreen('screen-shop')) renderShop();
    renderHome();
    renderParent();
}

function changed(message, sound = 'correct') {
    save();
    refresh();
    playSound(sound);
    showToast(message);
}

function fail(message) {
    playSound('wrong');
    showToast(message);
}

async function importDictionary(incoming) {
    const dict = mergeDictionaries(app.dict, incoming.dict);
    const stored = await saveDictionary(dict);
    setDictionary(dict, true);
    // Сразу выбираем новые темы, чтобы начать именно с них.
    const filled = LEVELS.filter(({ key }) => topicsOf(incoming.dict, key).some((t) => t.items.length));
    filled.forEach(({ key }) => {
        app.progress.selectedTopics[key] = topicsOf(incoming.dict, key).filter((t) => t.items.length).map((t) => t.id);
    });
    app.progress.enLevel = filled[0].key;
    changed(stored.localOk || stored.idbOk
        ? `Добавлено: тем ${incoming.topicCount}, записей ${incoming.itemCount}${incoming.skipped ? `, пропущено ${incoming.skipped}` : ''} 🎉`
        : 'Словарь добавлен, но браузер не смог его сохранить', 'win');
}

async function importTransfer() {
    let data;
    try {
        data = decodeTransfer($('parent-code').value);
    } catch {
        fail('Неверный код переноса!');
        return;
    }
    if (data.dictionary) {
        await saveDictionary(data.dictionary);
        setDictionary(data.dictionary, true);
    }
    app.progress = normalizeProgress(data.progress, app.dict);
    changed('Прогресс загружен! 🎉', 'win');
}

export function bindParent() {
    let taps = 0;
    let tapTimer = null;
    $('fishCounterBtn').addEventListener('click', () => {
        playSound('click');
        clearTimeout(tapTimer);
        tapTimer = setTimeout(() => { taps = 0; }, 3000);
        if (++taps >= 5) { taps = 0; openGate(); }
    });
    $('btn-parent-open').addEventListener('click', openGate);
    $('gate-form').addEventListener('submit', (e) => {
        e.preventDefault();
        if (Number($('gate-input').value) !== gateAnswer) {
            fail('Неверно. Попробуйте ещё раз');
            $('gate-input').select();
            return;
        }
        closeDialog('gate-modal');
        openParent();
    });

    $('set-extra').addEventListener('change', (e) => {
        const p = app.progress;
        const hadAll = p.selectedNumbers.length === tablesFor(p.extraTables).length;
        p.extraTables = e.target.checked;
        const tables = tablesFor(p.extraTables);
        const kept = tables.filter((n) => p.selectedNumbers.includes(n));
        p.selectedNumbers = hadAll || !kept.length ? [...tables] : kept;
        changed(p.extraTables ? 'Таблицы на 2, 3 и 10 добавлены' : 'Таблицы на 2, 3 и 10 убраны');
    });
    $('set-speech').addEventListener('change', (e) => {
        app.progress.speechOn = e.target.checked;
        changed(e.target.checked ? 'Озвучка включена' : 'Озвучка выключена');
    });
    $('set-goal').addEventListener('change', (e) => {
        app.progress.dailyGoal = Number(e.target.value);
        changed(`Цель дня: ${e.target.value} верных ответов`);
    });

    $('btn-dict-a2').addEventListener('click', () => {
        const dict = missingA2();
        importDictionary({ dict, skipped: 0, topicCount: countTopics(dict), itemCount: countItems(dict) });
    });
    $('btn-dict-import').addEventListener('click', () => {
        $('dict-file-input').value = '';
        $('dict-file-input').click();
    });
    $('dict-file-input').addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const parsed = parseDictionary(await readJSONFile(file).catch(() => null));
        if (!parsed?.itemCount) { fail('В файле нет словаря в подходящем формате'); return; }
        await importDictionary(parsed);
    });
    $('btn-dict-reset').addEventListener('click', () => askConfirm({
        title: 'Вернуть базовый словарь?',
        message: 'Все свои слова и темы, включая набор A2, будут удалены.',
        yes: 'Вернуть',
        onYes: async () => {
            await removeDictionary();
            setDictionary(defaultDictionary(), false);
            changed('Базовый словарь восстановлен');
        }
    }));

    document.querySelectorAll('.parent-add-btn').forEach((btn) => btn.addEventListener('click', () => {
        addFish(Number(btn.dataset.add));
        changed(`Добавлено +${btn.dataset.add} 🐟`);
    }));
    $('btn-parent-set').addEventListener('click', () => {
        const value = $('parent-set-input').value.trim();
        if (!/^\d+$/.test(value)) { fail('Введите число от 0'); return; }
        app.progress.fish = clampFish(Number(value));
        changed(`Баланс: ${app.progress.fish} 🐟`);
    });
    $('btn-parent-copy').addEventListener('click', async () => {
        const area = $('parent-code');
        area.value = encodeTransfer(app.progress, app.isCustomDict ? app.dict : null);
        area.select();
        const copied = await navigator.clipboard?.writeText(area.value).then(() => true, () => false) || document.execCommand('copy');
        if (copied) { playSound('correct'); showToast('Код скопирован! 📋'); } else fail('Скопируйте выделенный код вручную');
    });
    $('btn-parent-import').addEventListener('click', () => askConfirm({
        title: 'Загрузить код?',
        message: 'Текущий прогресс на этом устройстве будет заменён.',
        yes: 'Загрузить',
        onYes: importTransfer
    }));
    $('btn-reset-ask').addEventListener('click', () => askConfirm({
        title: 'Сбросить весь прогресс?',
        message: 'Рыбки, котики, звёзды и вся статистика будут удалены. Словарь и настройки останутся.',
        yes: 'Да, сбросить',
        onYes: () => {
            const { soundOn, speechOn, extraTables, dailyGoal } = app.progress;
            app.progress = normalizeProgress({ soundOn, speechOn, extraTables, dailyGoal }, app.dict);
            closeDialog('parent-modal');
            goHome();
            changed('Прогресс сброшен');
        }
    }));
}
