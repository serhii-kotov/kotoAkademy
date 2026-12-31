import { speak } from '../shared/speech.js';
import { isDialogOpen, showToast } from '../shared/ui.js';
import { $, escapeHTML, pick } from '../shared/util.js';
import { addFish, app, canListen, save } from './app.js';
import { renderCatSVG } from './cats.js';
import { goHome } from './home.js';
import { isScreen, showScreen, updateHeader } from './screens.js';
import { playSound } from './sound.js';
import { DAILY_BONUS, recordDay, recordItem } from './stats.js';
import { ROUND_SIZE, buildEnRound, buildMathRound, rebuildTask } from './tasks.js';

const PHRASES_OK = ['Мур-молодец!', 'Так держать!', 'Супер-умница!', 'Рыбка твоя!', 'Блестяще!'];
const PHRASES_ERR = ['Ничего, запомни это!', 'В следующий раз получится!', 'Ошибки помогают учиться!'];
const PERFECT_BONUS = 15;
const STREAK_BONUS = 2;
const MISTAKE_ROUND_REWARD = 1;
const MINI_CATS = ['ginger', 'snow', 'coal'];

export const isRoundActive = () => isScreen('screen-game') && Boolean(app.round);

export function startRound(retryTasks) {
    const p = app.progress;
    const common = { items: p.items, now: Date.now() };
    const tasks = retryTasks || (p.subject === 'math'
        ? buildMathRound({ ...common, numbers: p.selectedNumbers, extraTables: p.extraTables, mode: p.mathMode })
        : buildEnRound({ ...common, dict: app.dict, level: p.enLevel, selectedTopics: p.selectedTopics, mode: p.enMode, canListen: canListen() }));
    if (!tasks.length) {
        playSound('wrong');
        showToast('На этом уровне пока нет слов. Выбери другой!');
        return;
    }
    playSound('click');
    app.round = { tasks, idx: 0, correct: 0, streak: 0, fish: 0, mistakes: [], isRetry: Boolean(retryTasks), answered: false, chosen: [], typed: '' };
    showScreen('screen-game');
    renderTask();
}

const answerButton = (index, content, className = '') =>
    `<button type="button" data-answer="${index}" class="btn answer-btn ${className}">${content}</button>`;
const speakButton = (label, className = '') =>
    `<button type="button" data-speak class="btn btn-blue speak-btn ${className}" aria-label="${label}" title="${label}">🔊</button>`;
// Эмодзи подсказывает перевод, поэтому появляется только после ответа.
const hiddenEmoji = (emoji) => `<span data-reveal class="hidden">${escapeHTML(emoji)}</span>`;
const PAW = '<span class="paw" role="img" aria-label="спрятанное число">🐾</span>';

const optionGrid = (task, className = '') =>
    `<div class="options-2 ${task.subject === 'english' ? 'words' : ''}">${task.options.map((o, i) => answerButton(i, escapeHTML(o), className)).join('')}</div>`;

const VIEWS = {
    tricky: (t) => `<div class="prompt-box">${t.a} × ${t.b} = ?</div>${optionGrid(t)}`,
    missing: (t) => `<div class="prompt-box">${t.hideFirst ? `${PAW} × ${t.b}` : `${t.a} × ${PAW}`} = ${t.prod}</div>${optionGrid(t)}`,
    type: (t) => `
        <div class="prompt-box">${t.a} × ${t.b} = <output id="typed-answer" class="typed"></output></div>
        <div class="keypad">
            ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button type="button" data-digit="${n}" class="btn key-btn">${n}</button>`).join('')}
            <button type="button" data-digit="back" class="btn key-btn btn-soft" aria-label="Стереть">⌫</button>
            <button type="button" data-digit="0" class="btn key-btn">0</button>
            <button type="button" data-digit="enter" class="btn key-btn btn-green" aria-label="Проверить">✓</button>
        </div>`,
    find_error: (t) => `<div class="options-1">${t.rows.map((r, i) => answerButton(i,
        `<span class="row-cat">${renderCatSVG(MINI_CATS[i], 'normal')}</span><span>${r.a} × ${r.b} = ${r.shown}</span>`, 'row-btn')).join('')}</div>`,
    battle: (t) => `
        <div class="battle-row">
            <div class="battle-card"><div class="battle-cat">${renderCatSVG(app.progress.activeCat, 'normal')}</div><div class="battle-expr">${t.a1} × ${t.b1}</div></div>
            <div class="battle-q">?</div>
            <div class="battle-card"><div class="battle-cat">${renderCatSVG('pirate', 'normal')}</div><div class="battle-expr">${t.a2} × ${t.b2}</div></div>
        </div>
        <div class="options-3">${t.options.map((o, i) => answerButton(i, escapeHTML(o))).join('')}</div>`,
    en_to_ru: (t) => `
        <div class="prompt-box text-md">${hiddenEmoji(t.word.emoji)}<span lang="en">${escapeHTML(t.word.en)}</span>${speakButton('Озвучить')}</div>
        ${optionGrid(t, 'text-sm')}`,
    listen: (t) => `
        <div class="prompt-box text-md">
            ${speakButton('Послушать ещё раз', 'speak-big')}
            ${hiddenEmoji(t.word.emoji)}<span data-reveal lang="en" class="hidden">${escapeHTML(t.word.en)}</span>
        </div>
        <button type="button" data-show-word class="link-btn">Не слышно? Показать слово</button>
        ${optionGrid(t, 'text-sm')}`,
    ru_to_en: (t) => `
        <div class="prompt-box text-md"><span>${escapeHTML(t.word.emoji)}</span><span>${escapeHTML(t.word.ru)}</span></div>
        ${optionGrid(t, 'text-sm')}`,
    en_error: (t) => `<div class="options-1">${t.rows.map((r, i) => answerButton(i,
        `${hiddenEmoji(r.emoji)}<span><strong lang="en">${escapeHTML(r.en)}</strong> = ${escapeHTML(r.shownRu)}</span>`, 'text-sm row-btn')).join('')}</div>`,
    spell: spellView
};

function spellView(task) {
    const { chosen, answered } = app.round;
    const slots = Array.from({ length: task.size }, (_, pos) => {
        const tile = chosen[pos];
        const filled = tile !== undefined;
        return `<button type="button" data-slot="${pos}" ${!filled || answered ? 'disabled' : ''} class="btn spell-slot ${filled ? 'filled' : ''}"
            aria-label="${filled ? `Убрать: ${escapeHTML(task.tiles[tile])}` : 'Пустое место'}">${filled ? escapeHTML(task.tiles[tile]) : '_'}</button>`;
    }).join('');
    const tiles = task.tiles.map((label, i) => {
        const used = chosen.includes(i);
        return `<button type="button" data-tile="${i}" ${used || answered ? 'disabled' : ''} class="btn spell-tile ${used ? 'used' : ''}">${escapeHTML(label)}</button>`;
    }).join('');
    const off = (condition) => (condition ? 'disabled' : '');
    return `
        <div class="prompt-box text-md"><span>${escapeHTML(task.word.emoji)}</span><span>${escapeHTML(task.word.ru)}</span>${speakButton('Подсказка: озвучить')}</div>
        <div class="spell-slots">${slots}</div>
        <div class="spell-tiles" lang="en">${tiles}</div>
        <div class="spell-controls">
            <button type="button" data-spell="back" ${off(answered || !chosen.length)} class="btn btn-soft">⌫ Стереть</button>
            <button type="button" data-spell="clear" ${off(answered || !chosen.length)} class="btn clear-btn">✕ Очистить</button>
            <button type="button" data-spell="check" ${off(answered || chosen.length < task.size)} class="btn btn-green">✓ Проверить</button>
        </div>`;
}

const currentTask = () => app.round.tasks[app.round.idx];

function renderStreak() {
    $('game-streak').textContent = `🔥 Серия: ${app.round.streak}`;
    $('game-streak').classList.toggle('hidden', app.round.streak < 2);
}

function renderTask() {
    const round = app.round;
    const task = currentTask();
    Object.assign(round, { answered: false, chosen: [], typed: '' });
    $('game-badge').textContent = round.isRetry ? '🛠️ Работа над ошибками' : task.badge;
    $('game-progress-text').textContent = `${round.idx + 1} / ${round.tasks.length}`;
    $('game-progress-bar').style.width = `${(round.idx / round.tasks.length) * 100}%`;
    $('round-fish').textContent = String(round.fish);
    $('task-instruction').textContent = task.instruction;
    $('mascot-phrase').textContent = 'Подумай внимательно — у тебя получится!';
    $('game-mascot').innerHTML = renderCatSVG(app.progress.activeCat, 'normal');
    $('feedback-box').classList.add('hidden');
    $('floating-reward').classList.add('hidden');
    renderStreak();
    $('task-content').innerHTML = VIEWS[task.type](task);
    $('task-instruction').focus({ preventScroll: true });
    window.scrollTo(0, 0);
    if (task.type === 'listen' || (task.type === 'en_to_ru' && app.progress.speechOn)) speak(task.word.en);
}

function restartAnimation(el, className) {
    el.classList.remove(className);
    void el.offsetWidth;
    el.classList.add(className);
}

function answerChoice(index, btn) {
    const task = currentTask();
    const ok = index === task.answerIndex;
    document.querySelectorAll('#task-content .answer-btn').forEach((b) => {
        b.disabled = true;
        if (Number(b.dataset.answer) === task.answerIndex) b.classList.add('correct');
        else if (b === btn) b.classList.add('wrong');
    });
    finishAnswer(ok);
}

function answerTyped() {
    const task = currentTask();
    if (!app.round.typed) return;
    const ok = app.round.typed === task.answer;
    $('typed-answer').classList.add(ok ? 'correct' : 'wrong');
    document.querySelectorAll('.key-btn').forEach((b) => { b.disabled = true; });
    finishAnswer(ok);
}

function pressKey(key) {
    if (app.round.answered) return;
    if (key === 'enter') { answerTyped(); return; }
    if (key === 'back') app.round.typed = app.round.typed.slice(0, -1);
    else if (app.round.typed.length < 3) app.round.typed += key;
    playSound('click');
    $('typed-answer').textContent = app.round.typed;
}

function answerSpell() {
    const task = currentTask();
    const built = app.round.chosen.map((i) => task.tiles[i]).join(task.isPhrase ? ' ' : '');
    app.round.answered = true;
    $('task-content').innerHTML = spellView(task);
    finishAnswer(built === task.answer);
}

function finishAnswer(ok) {
    const round = app.round;
    const task = currentTask();
    const p = app.progress;
    const now = Date.now();
    round.answered = true;
    task.keys.forEach((key) => recordItem(p.items, key, ok, now));
    const goalReached = recordDay(p.days, ok, p.dailyGoal, now);
    if (goalReached) addFish(DAILY_BONUS);

    if (ok) {
        round.correct++;
        round.streak++;
        const inStreak = round.streak >= 3;
        const earned = round.isRetry ? MISTAKE_ROUND_REWARD : task.reward + (inStreak ? STREAK_BONUS : 0);
        round.fish += earned;
        addFish(earned);
        $('floating-reward').textContent = `+${earned} 🐟`;
        $('floating-reward').classList.remove('hidden');
        restartAnimation($('floating-reward'), 'float-up');
        $('feedback-icon').textContent = inStreak ? '🔥' : '🎉';
        $('feedback-title').textContent = `${inStreak ? 'Супер-серия!' : 'Верно!'} +${earned} 🐟`;
    } else {
        round.streak = 0;
        round.mistakes.push(task);
        restartAnimation($('task-card'), 'shake');
        $('feedback-icon').textContent = '🙀';
        $('feedback-title').textContent = 'Почти! Правильный ответ:';
    }
    save();
    updateHeader();
    playSound(ok ? 'correct' : 'wrong');
    if (task.subject === 'english' && p.speechOn && task.type !== 'en_to_ru' && task.type !== 'listen') speak(task.word.en);

    document.querySelectorAll('#task-content [data-reveal]').forEach((el) => el.classList.remove('hidden'));
    document.querySelector('#task-content [data-show-word]')?.classList.add('hidden');
    $('round-fish').textContent = String(round.fish);
    $('game-mascot').innerHTML = renderCatSVG(p.activeCat, ok ? 'happy' : 'surprised');
    $('mascot-phrase').textContent = pick(ok ? PHRASES_OK : PHRASES_ERR);
    $('feedback-box').className = `feedback-box ${ok ? 'ok' : 'err'}`;
    $('feedback-detail').textContent = task.summary;
    $('btn-next').textContent = round.idx + 1 >= round.tasks.length ? 'Итоги 🏁' : 'Дальше ➜';
    renderStreak();
    $('btn-next').focus({ preventScroll: true });
    $('feedback-box').scrollIntoView({ block: 'nearest' });
    if (goalReached) showToast(`Цель дня выполнена! +${DAILY_BONUS} 🐟 🎉`);
}

function showResults() {
    const round = app.round;
    const total = round.tasks.length;
    const accuracy = Math.round((round.correct / total) * 100);
    const perfect = !round.isRetry && !round.mistakes.length && total >= ROUND_SIZE;
    if (perfect) {
        round.fish += PERFECT_BONUS;
        addFish(PERFECT_BONUS);
        save();
        updateHeader();
    }
    playSound('win');
    $('result-cat').innerHTML = renderCatSVG(app.progress.activeCat, accuracy >= 70 ? 'happy' : 'normal');
    $('res-score').textContent = `${round.correct}/${total}`;
    $('res-fish').textContent = `+${round.fish} 🐟`;
    $('res-acc').textContent = `${accuracy}%`;
    const [title, subtitle] = accuracy === 100
        ? ['Идеально! Ни одной ошибки!', perfect ? `Бонус за идеальный раунд: +${PERFECT_BONUS} 🐟!` : 'Котики аплодируют лапками!']
        : accuracy >= 70
            ? ['Отличная тренировка!', 'Котики очень довольны твоими успехами!']
            : ['Хорошая попытка!', 'Повтори сложные задания — и всё получится!'];
    $('result-title').textContent = title;
    $('result-subtitle').textContent = subtitle;
    $('res-mistakes-box').classList.toggle('hidden', !round.mistakes.length);
    $('btn-fix-mistakes').classList.toggle('hidden', !round.mistakes.length);
    $('res-mistakes-list').innerHTML = round.mistakes.map((m) => `<span class="mistake-pill">${escapeHTML(m.summary)}</span>`).join('');
    showScreen('screen-result');
    $('result-title').focus({ preventScroll: true });
}

function onSpellClick(e, task) {
    const round = app.round;
    const slot = e.target.closest('[data-slot]');
    const tile = e.target.closest('[data-tile]');
    const action = e.target.closest('[data-spell]')?.dataset.spell;
    if (action === 'check') { answerSpell(); return; }
    if (slot) round.chosen.splice(Number(slot.dataset.slot), 1);
    else if (tile) round.chosen.push(Number(tile.dataset.tile));
    else if (action === 'back') round.chosen.pop();
    else if (action === 'clear') round.chosen = [];
    else return;
    playSound('click');
    $('task-content').innerHTML = spellView(task);
    const next = round.chosen.length === task.size ? '[data-spell="check"]' : '[data-tile]:not(:disabled)';
    document.querySelector(`#task-content ${next}`)?.focus({ preventScroll: true });
}

export function bindRound() {
    $('btn-start').addEventListener('click', () => startRound());
    $('task-content').addEventListener('click', (e) => {
        const btn = e.target.closest('button');
        if (!btn || btn.disabled || !app.round) return;
        const task = currentTask();
        if ('speak' in btn.dataset) { speak(task.word.en); return; }
        if (app.round.answered) return;
        if ('showWord' in btn.dataset) {
            btn.classList.add('hidden');
            document.querySelector('#task-content [data-reveal][lang="en"]').classList.remove('hidden');
        } else if (btn.dataset.answer) answerChoice(Number(btn.dataset.answer), btn);
        else if (btn.dataset.digit) pressKey(btn.dataset.digit);
        else if (task.type === 'spell') onSpellClick(e, task);
    });
    document.addEventListener('keydown', (e) => {
        if (!isRoundActive() || isDialogOpen() || app.round.answered || currentTask().type !== 'type') return;
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const key = /^\d$/.test(e.key) ? e.key : { Backspace: 'back', Enter: 'enter' }[e.key];
        // Enter на кнопках шапки должен работать как обычно.
        if (!key || (key === 'enter' && (!app.round.typed || e.target.closest('.header')))) return;
        e.preventDefault();
        // Иначе следующий Enter нажмёт кнопку в шапке, а не проверит ответ.
        if (e.target.closest('.header')) $('task-instruction').focus({ preventScroll: true });
        pressKey(key);
    });
    $('btn-next').addEventListener('click', () => {
        playSound('click');
        app.round.idx++;
        if (app.round.idx >= app.round.tasks.length) showResults();
        else renderTask();
    });
    $('btn-fix-mistakes').addEventListener('click', () => {
        const { selectedTopics, extraTables } = app.progress;
        startRound(app.round.mistakes.map((m) => rebuildTask(m, { dict: app.dict, selectedTopics, extraTables })));
    });
    $('btn-play-again').addEventListener('click', () => startRound());
    $('btn-result-home').addEventListener('click', () => { playSound('click'); goHome(); });
}
