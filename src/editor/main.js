import { defaultDictionary, loadDictionary, removeDictionary, saveDictionary } from '../shared/dictionary-store.js';
import { LEVELS, countItems, mergeDictionaries, parseDictionary } from '../shared/dictionary.js';
import { speak, speechSupported } from '../shared/speech.js';
import { DICT_KEY } from '../shared/storage.js';
import { askConfirm, closeDialog, initConfirm, initDialogs, openDialog, showToast } from '../shared/ui.js';
import { $, escapeHTML } from '../shared/util.js';

const EMOJI_PRESETS = ['🐾', '🍎', '🎨', '🎒', '✨', '🏃', '❤️', '☀️', '⚽', '🎵', '🌍', '🚀', '📚', '🐱'];
const state = { dict: null, level: '1', topicId: null, search: '', editing: -1, renameId: null };

const topics = () => state.dict.levels[state.level].topics;
const activeTopic = () => topics().find((t) => t.id === state.topicId) || null;
const countLevel = (num) => topicsCount(state.dict.levels[num].topics);
const topicsCount = (list) => list.reduce((n, t) => n + t.items.length, 0);
const sameText = (a, b) => a.toLowerCase() === b.toLowerCase();

function showSaved({ localOk, idbOk }) {
    const ok = localOk || idbOk;
    $('save-status').classList.toggle('err', !ok);
    $('save-text').textContent = ok ? '✓ Сохранено' : '⚠️ Не сохранено — сделайте экспорт';
}

async function commit(message) {
    render();
    $('save-text').textContent = '⏳ Сохранение...';
    showSaved(await saveDictionary(state.dict));
    if (message) showToast(message);
}

/* ===== Отрисовка ===== */

function render() {
    if (!activeTopic()) state.topicId = topics()[0]?.id ?? null;
    $('global-stats').innerHTML = [...LEVELS.map((l) => [l.title, countLevel(l.num)]), ['Всего', countItems(state.dict)]]
        .map(([name, n]) => `<span class="stat-pill">${name}: <strong>${n}</strong></span>`).join('');
    $('level-tabs').innerHTML = LEVELS.map((l) => `
        <button type="button" data-level="${l.num}" aria-pressed="${l.num === state.level}" class="btn level-tab ${l.num === state.level ? 'active' : ''}">
            <span>${l.icon} Уровень ${l.num}: ${l.title}</span><span class="level-count">${countLevel(l.num)}</span>
        </button>`).join('');
    renderTopics();
    renderItems();
}

function renderTopics() {
    $('topics-list').innerHTML = topics().map((t) => `
        <div class="topic-item ${t.id === state.topicId ? 'active' : ''}">
            <button type="button" data-topic-id="${escapeHTML(t.id)}" aria-pressed="${t.id === state.topicId}" class="topic-main">
                <span class="topic-icon">${escapeHTML(t.icon)}</span>
                <span class="topic-name" title="${escapeHTML(t.name)}">${escapeHTML(t.name)}</span>
                <span class="topic-badge">${t.items.length}</span>
            </button>
            <div class="topic-actions">
                <button type="button" data-topic-rename="${escapeHTML(t.id)}" class="mini-btn" title="Переименовать тему" aria-label="Переименовать тему">✏️</button>
                <button type="button" data-topic-delete="${escapeHTML(t.id)}" class="mini-btn" title="Удалить тему" aria-label="Удалить тему">🗑️</button>
            </div>
        </div>`).join('') || '<div class="empty-state">Нет тем.<br>Нажмите «+ Новая тема»</div>';
}

const editRow = (item, idx) => `
    <form data-edit-form="${idx}" class="entry-row editing">
        <div class="edit-inline-grid">
            <input id="edit-en" type="text" class="input" value="${escapeHTML(item.en)}" placeholder="Английский (EN)" aria-label="Английский">
            <input id="edit-ru" type="text" class="input" value="${escapeHTML(item.ru)}" placeholder="Перевод (RU)" aria-label="Перевод">
            <input id="edit-emoji" type="text" class="input emoji-input" value="${escapeHTML(item.emoji)}" placeholder="Эмодзи" aria-label="Эмодзи" maxlength="12">
            <button type="submit" class="btn btn-green">✓ Сохранить</button>
            <button type="button" data-cancel-edit class="btn btn-soft">Отмена</button>
        </div>
    </form>`;

const itemRow = (item, idx) => `
    <div class="entry-row">
        <div class="entry-info">
            <div class="entry-emoji">${escapeHTML(item.emoji || '📝')}</div>
            <div class="entry-texts">
                <div class="entry-en" lang="en">${escapeHTML(item.en)}</div>
                <div class="entry-ru">${escapeHTML(item.ru)}</div>
            </div>
        </div>
        <div class="entry-actions">
            <button type="button" data-speak="${idx}" class="btn btn-soft btn-icon" title="Озвучить" aria-label="Озвучить">🔊</button>
            <button type="button" data-edit="${idx}" class="btn btn-soft btn-icon" title="Редактировать" aria-label="Редактировать">✏️</button>
            <button type="button" data-delete="${idx}" class="btn btn-soft btn-icon" title="Удалить" aria-label="Удалить">🗑️</button>
        </div>
    </div>`;

function renderItems() {
    const topic = activeTopic();
    ['quick-add-form', 'btn-toggle-bulk', 'search-bar'].forEach((id) => $(id).classList.toggle('hidden', !topic));
    if (!topic) {
        $('bulk-box').classList.add('hidden');
        $('active-topic-title').textContent = '📂 Создайте тему';
        $('items-list').innerHTML = '<div class="empty-state">На этом уровне пока нет тем. Нажмите <strong>«+ Новая тема»</strong>.</div>';
        return;
    }
    $('active-topic-title').textContent = `${topic.icon} ${topic.name}`;
    const q = state.search.trim().toLowerCase();
    const found = topic.items.map((item, idx) => ({ item, idx }))
        .filter(({ item }) => !q || item.en.toLowerCase().includes(q) || item.ru.toLowerCase().includes(q));
    $('search-count').textContent = q ? `Найдено: ${found.length} из ${topic.items.length}` : `Записей: ${topic.items.length}`;
    $('items-list').innerHTML = found.map(({ item, idx }) => (idx === state.editing ? editRow : itemRow)(item, idx)).join('')
        || `<div class="empty-state">${q ? 'По вашему запросу ничего не найдено.' : 'В этой теме пока пусто. Добавьте первую запись выше!'}</div>`;
}

function resetView() {
    state.search = '';
    state.editing = -1;
    $('in-search').value = '';
}

/* ===== Действия ===== */

function speakOrWarn(text) {
    if (!text.trim()) showToast('Сначала введите английский текст');
    else if (!speechSupported() || !speak(text)) showToast('Озвучка не поддерживается этим браузером');
}

function parseBulkLines(raw) {
    const separators = ['\t', ';', '=', '—', '–', ' - '];
    return raw.split(/\r?\n/).map((line) => {
        const separator = separators.find((s) => line.includes(s));
        const dash = line.indexOf('-');
        const parts = separator ? line.split(separator) : dash > 0 ? [line.slice(0, dash), line.slice(dash + 1)] : [];
        const [en = '', ru = '', emoji = ''] = parts.map((p) => p.trim());
        return { en, ru, emoji: emoji.slice(0, 12) || '📝' };
    }).filter((x) => x.en && x.ru);
}

function openTopicDialog(topic) {
    state.renameId = topic?.id ?? null;
    $('topic-modal-title').textContent = topic ? 'Переименовать тему' : 'Новая тема';
    $('topic-name-input').value = topic?.name || '';
    $('topic-icon-input').value = topic?.icon || '📚';
    openDialog('topic-modal', { focus: 'topic-name-input' });
}

function saveTopic(e) {
    e.preventDefault();
    const name = $('topic-name-input').value.trim();
    const icon = $('topic-icon-input').value.trim() || '📚';
    if (!name) { showToast('Введите название темы'); return; }
    const existing = topics().find((t) => t.id === state.renameId);
    if (existing) Object.assign(existing, { name, icon });
    else {
        const id = `topic_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
        topics().push({ id, name, icon, items: [] });
        state.topicId = id;
        resetView();
    }
    closeDialog('topic-modal');
    commit(existing ? 'Тема переименована' : `Тема «${name}» создана`);
}

function deleteTopic(topic) {
    const level = state.dict.levels[state.level];
    askConfirm({
        title: 'Удалить тему?',
        message: `Тема «${topic.name}» (записей: ${topic.items.length}) будет удалена и из игры.`,
        yes: 'Удалить',
        onYes: () => {
            level.topics = level.topics.filter((t) => t !== topic);
            commit(`Тема «${topic.name}» удалена`);
        }
    });
}

function addOne(e) {
    e.preventDefault();
    const [en, ru, emoji] = ['in-en', 'in-ru', 'in-emoji'].map((id) => $(id).value.trim());
    const items = activeTopic().items;
    if (!en || !ru) { showToast('Заполните оба поля: Английский и Перевод'); return; }
    if (items.some((it) => sameText(it.en, en))) { showToast('Такая запись уже есть в этой теме'); return; }
    items.unshift({ en, ru, emoji: emoji || '📝' });
    ['in-en', 'in-ru', 'in-emoji'].forEach((id) => { $(id).value = ''; });
    state.editing = -1;
    $('in-en').focus();
    commit(`Добавлено: ${en}`);
}

function addBulk() {
    const items = activeTopic().items;
    const parsed = parseBulkLines($('bulk-textarea').value);
    if (!parsed.length) { $('bulk-report').textContent = 'Не найдено ни одной корректной строки.'; return; }
    let added = 0;
    parsed.forEach((entry) => {
        if (items.some((it) => sameText(it.en, entry.en))) return;
        items.push(entry);
        added++;
    });
    $('bulk-textarea').value = '';
    $('bulk-report').textContent = `Добавлено: ${added}, пропущено дубликатов: ${parsed.length - added}`;
    if (added) commit();
}

function onItemClick(e) {
    const btn = e.target.closest('button');
    const items = activeTopic()?.items;
    if (!btn || !items) return;
    if (btn.dataset.speak) speakOrWarn(items[btn.dataset.speak].en);
    else if (btn.dataset.edit) {
        state.editing = Number(btn.dataset.edit);
        renderItems();
        $('edit-en').focus();
    } else if ('cancelEdit' in btn.dataset) {
        state.editing = -1;
        renderItems();
    } else if (btn.dataset.delete) {
        const [removed] = items.splice(Number(btn.dataset.delete), 1);
        state.editing = -1;
        commit(`Удалено: ${removed.en}`);
    }
}

function saveEdit(e) {
    e.preventDefault();
    const [en, ru, emoji] = ['edit-en', 'edit-ru', 'edit-emoji'].map((id) => $(id).value.trim());
    if (!en || !ru) { showToast('Поля EN и RU не могут быть пустыми'); return; }
    activeTopic().items[Number(e.target.dataset.editForm)] = { en, ru, emoji: emoji || '📝' };
    state.editing = -1;
    commit('Запись обновлена');
}

function exportJSON() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(state.dict, null, 2)], { type: 'application/json' }));
    Object.assign(document.createElement('a'), { href: url, download: 'koto_academy_dictionary.json' }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Словарь экспортирован в JSON 📤');
}

function importJSON(replace) {
    let parsed = null;
    try { parsed = parseDictionary(JSON.parse($('import-textarea').value)); } catch { /* сообщение ниже */ }
    if (!parsed?.itemCount) { showToast('Не удалось найти слова: проверьте формат JSON'); return; }
    state.dict = replace ? parsed.dict : mergeDictionaries(state.dict, parsed.dict);
    if (!topics().length) state.level = LEVELS.find((l) => state.dict.levels[l.num].topics.length).num;
    resetView();
    closeDialog('import-modal');
    commit(`Импортировано: тем ${parsed.topicCount}, записей ${parsed.itemCount}${parsed.skipped ? `, пропущено ${parsed.skipped}` : ''} 🎉`);
}

function bindEvents() {
    $('emoji-presets').innerHTML = EMOJI_PRESETS.map((e) => `<button type="button" data-emoji="${e}" class="emoji-pick">${e}</button>`).join('');
    $('emoji-presets').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-emoji]');
        if (btn) $('topic-icon-input').value = btn.dataset.emoji;
    });
    $('level-tabs').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-level]');
        if (!btn) return;
        state.level = btn.dataset.level;
        resetView();
        render();
    });
    $('topics-list').addEventListener('click', (e) => {
        const { topicId, topicRename, topicDelete } = e.target.closest('button')?.dataset || {};
        const find = (id) => topics().find((t) => t.id === id);
        if (topicRename) openTopicDialog(find(topicRename));
        else if (topicDelete) deleteTopic(find(topicDelete));
        else if (topicId) {
            state.topicId = topicId;
            resetView();
            render();
        }
    });
    $('btn-new-topic').addEventListener('click', () => openTopicDialog(null));
    $('topic-form').addEventListener('submit', saveTopic);
    $('btn-preview-speak').addEventListener('click', () => speakOrWarn($('in-en').value));
    $('quick-add-form').addEventListener('submit', addOne);
    $('btn-toggle-bulk').addEventListener('click', () => {
        $('bulk-box').classList.toggle('hidden');
        $('bulk-report').textContent = '';
    });
    $('btn-bulk-cancel').addEventListener('click', () => $('bulk-box').classList.add('hidden'));
    $('btn-bulk-add').addEventListener('click', addBulk);
    $('in-search').addEventListener('input', (e) => {
        state.search = e.target.value;
        state.editing = -1;
        renderItems();
    });
    $('items-list').addEventListener('click', onItemClick);
    $('items-list').addEventListener('submit', saveEdit);
    $('btn-export').addEventListener('click', exportJSON);
    $('btn-import').addEventListener('click', () => {
        $('import-file-input').value = '';
        $('import-textarea').value = '';
        openDialog('import-modal', { focus: 'import-file-input' });
    });
    $('import-file-input').addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (file) $('import-textarea').value = await file.text();
    });
    $('btn-import-merge').addEventListener('click', () => importJSON(false));
    $('btn-import-replace').addEventListener('click', () => importJSON(true));
    $('btn-reset').addEventListener('click', () => askConfirm({
        title: 'Сбросить к базовому словарю?',
        message: 'Все ваши слова, фразы и темы будут заменены на базовый словарь.',
        yes: 'Сбросить',
        onYes: async () => {
            state.dict = defaultDictionary();
            resetView();
            render();
            await removeDictionary();
            showToast('Базовый словарь восстановлен');
        }
    }));
    // Игра в соседней вкладке могла изменить словарь: берём свежую версию, чтобы не затереть её.
    window.addEventListener('storage', async (e) => {
        if (e.key !== DICT_KEY) return;
        state.dict = (await loadDictionary()).dict;
        state.editing = -1;
        render();
    });
}

async function start() {
    $('file-protocol-notice').classList.toggle('hidden', location.protocol !== 'file:');
    state.dict = (await loadDictionary()).dict;
    initDialogs();
    initConfirm();
    bindEvents();
    render();
}

start();
