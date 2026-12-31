import { LEVELS, levelByKey, topicsOf } from '../shared/dictionary.js';
import { speechSupported } from '../shared/speech.js';
import { showToast } from '../shared/ui.js';
import { $, escapeHTML, pick } from '../shared/util.js';
import { app, canListen, save } from './app.js';
import { renderCatSVG } from './cats.js';
import { tablesFor } from './progress.js';
import { isScreen, showScreen, starsLabel, updateHeader } from './screens.js';
import { playSound } from './sound.js';
import { dayKey, goalStreak } from './stats.js';
import { EN_MODES, MATH_MODES } from './tasks.js';

const PET_SPEECHES = [
    'Муррр! Спасибо, мне приятно!',
    'Погнали ловить рыбки умом!',
    'Ты сегодня просто супер!',
    'Давай откроем нового котика в магазине!'
];

const toggleButton = (attr, value, active, className, content) =>
    `<button type="button" data-${attr}="${escapeHTML(value)}" aria-pressed="${active}" class="btn ${className}">${content}</button>`;

const modeButtons = (modes, attr, current) => modes.map((m) => toggleButton(attr, m.id, m.id === current, `mode-btn ${m.id === current ? 'active' : ''}`, `
    <span class="mode-icon" aria-hidden="true">${m.icon}</span>
    <span class="mode-title">${m.title}</span>
    <span class="mode-desc">${m.desc}</span>`)).join('');

function dayWord(n) {
    const tens = n % 100;
    const ones = n % 10;
    if (tens >= 11 && tens <= 14) return 'дней';
    return ones === 1 ? 'день' : ones >= 2 && ones <= 4 ? 'дня' : 'дней';
}

function renderGoal() {
    const { days, dailyGoal } = app.progress;
    const now = Date.now();
    const done = days[dayKey(now)]?.c || 0;
    const reached = days[dayKey(now)]?.g;
    const streak = goalStreak(days, now);
    $('goal-label').textContent = reached ? 'Цель дня выполнена! 🎉' : `Цель дня: ${done} из ${dailyGoal}`;
    $('goal-streak').textContent = streak ? `🔥 ${streak} ${dayWord(streak)} подряд` : '';
    $('goal-bar').style.width = `${reached ? 100 : Math.min(100, (done / dailyGoal) * 100)}%`;
}

export function renderHome() {
    const p = app.progress;
    updateHeader();
    renderGoal();
    $('home-cat-avatar').innerHTML = renderCatSVG(p.activeCat, 'normal') + `<span class="cat-stars">${starsLabel(p.activeCat)}</span>`;

    const isMath = p.subject === 'math';
    $('tab-math').className = `btn subject-tab ${isMath ? 'active-math' : ''}`;
    $('tab-english').className = `btn subject-tab ${isMath ? '' : 'active-english'}`;
    $('tab-math').setAttribute('aria-pressed', String(isMath));
    $('tab-english').setAttribute('aria-pressed', String(!isMath));
    $('panel-math').classList.toggle('hidden', !isMath);
    $('panel-english').classList.toggle('hidden', isMath);

    const tables = tablesFor(p.extraTables);
    const first = tables[0];
    const last = tables[tables.length - 1];
    $('math-range').textContent = `от ${first}×${first} до ${last}×${last}`;
    $('sum-nums').textContent = p.selectedNumbers.length === tables.length ? 'все' : p.selectedNumbers.map((n) => `×${n}`).join(' ');
    $('btn-all-nums').classList.toggle('hidden', p.selectedNumbers.length === tables.length);
    $('math-nums-grid').innerHTML = tables.map((n) => {
        const on = p.selectedNumbers.includes(n);
        return toggleButton('num', n, on, `chip-btn ${on ? 'active-amber' : ''}`, `×${n}`);
    }).join('');
    $('sum-math-mode').textContent = MATH_MODES.find((m) => m.id === p.mathMode).title;
    $('math-modes-grid').innerHTML = modeButtons(MATH_MODES, 'math-mode', p.mathMode);

    const level = levelByKey(p.enLevel);
    $('sum-level').textContent = level.title;
    $('en-levels-grid').innerHTML = LEVELS.map((l) => toggleButton('en-level', l.key, l === level, `level-btn ${l === level ? 'active' : ''}`, `
        <span class="mode-icon" aria-hidden="true">${l.icon}</span>
        <span class="level-text">
            <span class="level-top"><span class="level-name">${l.title}</span><span class="level-reward">+${l.reward} 🐟</span></span>
            <span class="level-desc">${l.badge} • ${l.desc}</span>
        </span>`)).join('');

    const topics = topicsOf(app.dict, p.enLevel);
    const chosen = p.selectedTopics[p.enLevel];
    $('sum-topics').textContent = `${chosen.length} из ${topics.length}`;
    $('btn-all-topics').classList.toggle('hidden', chosen.length === topics.length);
    $('en-topics-grid').innerHTML = topics.map((t) => {
        const on = chosen.includes(t.id);
        return toggleButton('topic', t.id, on, `chip-btn topic-btn ${on ? 'active-blue' : ''}`, `${escapeHTML(t.icon)} ${escapeHTML(t.name)}`);
    }).join('') || '<p class="muted small">На этом уровне пока нет тем.</p>';

    $('sum-en-mode').textContent = EN_MODES.find((m) => m.id === p.enMode).title;
    $('en-modes-grid').innerHTML = modeButtons(EN_MODES, 'en-mode', p.enMode);

    $('btn-speech').textContent = canListen() ? '🗣️ Озвучка английского включена' : '🔇 Озвучка английского выключена';
    $('btn-speech').setAttribute('aria-pressed', String(canListen()));
    $('btn-speech').classList.toggle('hidden', !speechSupported());
}

export function goHome() {
    app.round = null;
    renderHome();
    showScreen('screen-home');
}

function toggleInList(list, value, emptyMessage) {
    if (!list.includes(value)) return [...list, value];
    if (list.length > 1) return list.filter((x) => x !== value);
    playSound('wrong');
    showToast(emptyMessage);
    return null;
}

function update(changes) {
    Object.assign(app.progress, changes);
    save();
    renderHome();
    playSound('click');
}

/** Сетка перерисовывается целиком, поэтому фокус возвращается на ту же кнопку. */
function onGrid(gridId, attr, handler) {
    $(gridId).addEventListener('click', (e) => {
        const btn = e.target.closest(`[data-${attr}]`);
        if (!btn) return;
        const value = btn.getAttribute(`data-${attr}`);
        handler(value);
        [...$(gridId).querySelectorAll(`[data-${attr}]`)].find((b) => b.getAttribute(`data-${attr}`) === value)?.focus({ preventScroll: true });
    });
}

export function bindHome() {
    $('home-cat-avatar').addEventListener('click', () => {
        const stars = `<span class="cat-stars">${starsLabel(app.progress.activeCat)}</span>`;
        playSound('correct');
        $('home-cat-avatar').innerHTML = renderCatSVG(app.progress.activeCat, 'happy') + stars;
        $('home-cat-speech').textContent = pick(PET_SPEECHES);
        setTimeout(() => {
            if (isScreen('screen-home')) $('home-cat-avatar').innerHTML = renderCatSVG(app.progress.activeCat, 'normal') + stars;
        }, 900);
    });
    $('tab-math').addEventListener('click', () => update({ subject: 'math' }));
    $('tab-english').addEventListener('click', () => update({ subject: 'english' }));

    onGrid('math-nums-grid', 'num', (value) => {
        const list = toggleInList(app.progress.selectedNumbers, Number(value), 'Нужно оставить хотя бы одно число!');
        if (list) update({ selectedNumbers: list.sort((a, b) => a - b) });
    });
    $('btn-all-nums').addEventListener('click', () => update({ selectedNumbers: [...tablesFor(app.progress.extraTables)] }));
    onGrid('math-modes-grid', 'math-mode', (mathMode) => update({ mathMode }));

    onGrid('en-levels-grid', 'en-level', (enLevel) => update({ enLevel }));
    const setTopics = (list) => update({ selectedTopics: { ...app.progress.selectedTopics, [app.progress.enLevel]: list } });
    onGrid('en-topics-grid', 'topic', (id) => {
        const list = toggleInList(app.progress.selectedTopics[app.progress.enLevel], id, 'Нужно оставить хотя бы одну тему!');
        if (list) setTopics(list);
    });
    $('btn-all-topics').addEventListener('click', () => setTopics(topicsOf(app.dict, app.progress.enLevel).map((t) => t.id)));
    onGrid('en-modes-grid', 'en-mode', (enMode) => {
        // Режим «На слух» без озвучки не имеет смысла, поэтому включаем её сразу.
        update(enMode === 'listen' ? { enMode, speechOn: true } : { enMode });
        if (enMode === 'listen' && !speechSupported()) showToast('Этот браузер не умеет озвучивать слова');
    });
    $('btn-speech').addEventListener('click', () => update({ speechOn: !app.progress.speechOn }));
}
