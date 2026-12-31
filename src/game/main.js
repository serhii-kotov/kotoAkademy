import { loadDictionary } from '../shared/dictionary-store.js';
import { DICT_KEY, PROGRESS_KEY } from '../shared/storage.js';
import { askConfirm, initConfirm, initDialogs } from '../shared/ui.js';
import { $ } from '../shared/util.js';
import { adoptNewerProgress, app, loadApp, save, setDictionary } from './app.js';
import { bindHome, goHome, renderHome } from './home.js';
import { bindParent } from './parent.js';
import { isRoundActive, bindRound } from './round.js';
import { isScreen, updateHeader } from './screens.js';
import { bindShop, openShop, renderShop } from './shop.js';
import { playSound } from './sound.js';

function leaveRound(next) {
    playSound('click');
    if (!isRoundActive()) { next(); return; }
    askConfirm({
        title: 'Выйти из тренировки?',
        message: 'Пойманные рыбки останутся, но раунд не будет закончен.',
        yes: 'Выйти',
        onYes: next
    });
}

function setupOffline() {
    if (!location.protocol.startsWith('http')) return;
    for (const [rel, href] of [['manifest', './manifest.webmanifest'], ['apple-touch-icon', './apple-touch-icon.png'], ['icon', './icon-192.png']]) {
        document.head.append(Object.assign(document.createElement('link'), { rel, href }));
    }
    navigator.serviceWorker?.register('./sw.js').catch(() => {});
}

async function start() {
    // Кнопки подключаются только после загрузки, иначе раннее нажатие сохранит пустой прогресс поверх настоящего.
    await loadApp();
    initDialogs();
    initConfirm();
    bindHome();
    bindRound();
    bindShop();
    bindParent();
    $('btn-home').addEventListener('click', () => leaveRound(goHome));
    $('btn-header-shop').addEventListener('click', () => leaveRound(openShop));
    $('btn-sound').addEventListener('click', () => {
        app.progress.soundOn = !app.progress.soundOn;
        save();
        updateHeader();
        playSound('click');
    });
    const syncProgress = () => {
        if (!adoptNewerProgress()) return;
        renderHome();
        if (isScreen('screen-shop')) renderShop();
    };
    // Приостановленная вкладка может пропустить событие storage, поэтому проверяем и при возвращении к ней.
    document.addEventListener('visibilitychange', () => { if (!document.hidden) syncProgress(); });
    window.addEventListener('pageshow', syncProgress);
    window.addEventListener('storage', async (e) => {
        if (e.key === PROGRESS_KEY) syncProgress();
        if (e.key !== DICT_KEY) return;
        const { dict, isCustom } = await loadDictionary();
        setDictionary(dict, isCustom);
        renderHome();
    });
    goHome();
    document.body.classList.add('ready');
}

setupOffline();
start();
