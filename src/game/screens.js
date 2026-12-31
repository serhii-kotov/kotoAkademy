import { $ } from '../shared/util.js';
import { app } from './app.js';
import { CATS, renderCatSVG } from './cats.js';

const SCREENS = ['screen-home', 'screen-game', 'screen-result', 'screen-shop'];

export const isScreen = (id) => !$(id).classList.contains('hidden');

export function showScreen(id) {
    SCREENS.forEach((s) => $(s).classList.toggle('hidden', s !== id));
    window.scrollTo(0, 0);
}

export const starsLabel = (catId) => '⭐'.repeat(app.progress.catStars[catId] || 0);

export function updateHeader() {
    const p = app.progress;
    $('header-fish').textContent = String(p.fish);
    $('header-cats-count').textContent = `${p.unlockedCats.length}/${CATS.length}`;
    $('btn-sound').textContent = p.soundOn ? '🔊' : '🔇';
    $('btn-sound').title = p.soundOn ? 'Звуки включены' : 'Звуки выключены';
    $('btn-sound').setAttribute('aria-pressed', String(p.soundOn));
    $('header-cat-mini').innerHTML = renderCatSVG(p.activeCat, 'normal');
}
