import { openDialog, showToast } from '../shared/ui.js';
import { $, pick, randInt } from '../shared/util.js';
import { addFish, app, save } from './app.js';
import { CATS, RARITY_LABELS, renderCatSVG } from './cats.js';
import { goHome } from './home.js';
import { STAR_COSTS } from './progress.js';
import { showScreen, starsLabel, updateHeader } from './screens.js';
import { playSound } from './sound.js';

const FILTERS = [
    ['all', `Все (${CATS.length})`], ['common', 'Обычные'], ['rare', 'Редкие'], ['epic', 'Эпические'], ['legendary', 'Легендарные']
];
const CONFETTI = ['#F59E0B', '#10B981', '#3B82F6', '#EC4899', '#8B5CF6', '#EF4444'];
const view = { filter: 'all', catId: 'ginger', mood: 'normal' };

export function openShop() {
    app.round = null;
    renderShop();
    showScreen('screen-shop');
}

export function renderShop() {
    const p = app.progress;
    updateHeader();
    $('shop-filters').innerHTML = FILTERS.map(([key, label]) =>
        `<button type="button" data-filter="${key}" aria-pressed="${view.filter === key}" class="btn filter-btn ${view.filter === key ? 'active' : ''}">${label}</button>`
    ).join('');
    $('shop-grid').innerHTML = CATS.filter((c) => view.filter === 'all' || c.rarity === view.filter).map((cat) => {
        const unlocked = p.unlockedCats.includes(cat.id);
        const active = p.activeCat === cat.id;
        const status = active ? ['active', '✓ Выбран'] : unlocked ? ['open', 'Открыт'] : [p.fish >= cat.cost ? 'can-buy' : 'locked', `🐟 ${cat.cost}`];
        return `
            <button type="button" data-cat-id="${cat.id}" class="cat-card rarity-${cat.rarity} ${active ? 'selected' : ''}">
                ${unlocked ? '' : '<span class="lock-badge" aria-label="Закрыт">🔒</span>'}
                <span class="badge-pill rarity-badge rbadge-${cat.rarity}">${RARITY_LABELS[cat.rarity]}</span>
                <span class="cat-svg-wrap">${renderCatSVG(cat, active ? 'happy' : 'normal')}</span>
                <span class="cat-name">${cat.name}</span>
                <span class="cat-card-stars">${starsLabel(cat.id)}</span>
                <span class="cat-status status-${status[0]}">${status[1]}</span>
            </button>`;
    }).join('');
}

/** Следующая покупка для котика: сам котик, затем звёзды. null — всё куплено. */
function nextPurchase(cat) {
    const p = app.progress;
    if (!p.unlockedCats.includes(cat.id)) return { cost: cat.cost, act: 'buy', label: `Купить за ${cat.cost} 🐟` };
    const cost = STAR_COSTS[p.catStars[cat.id] || 0];
    return cost ? { cost, act: 'star', label: `Добавить звезду ⭐ за ${cost} 🐟` } : null;
}

export function renderSkinModal() {
    const p = app.progress;
    const cat = CATS.find((c) => c.id === view.catId);
    const purchase = nextPurchase(cat);
    $('modal-rarity-badge').textContent = RARITY_LABELS[cat.rarity];
    $('modal-rarity-badge').className = `badge-pill rbadge-${cat.rarity}`;
    $('modal-cat-svg').innerHTML = renderCatSVG(cat, view.mood);
    $('modal-cat-name').textContent = `${cat.name} ${starsLabel(cat.id)}`.trim();
    $('modal-cat-desc').textContent = cat.desc;
    document.querySelectorAll('#modal-mood-row .mood-btn').forEach((b) => {
        const on = b.dataset.mood === view.mood;
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', String(on));
    });

    const buttons = [];
    if (p.activeCat === cat.id) buttons.push('<div class="cat-chosen">✓ Этот котик выбран</div>');
    else if (p.unlockedCats.includes(cat.id)) buttons.push('<button type="button" data-act="select" class="btn btn-green wide-btn">Выбрать котика 🐱</button>');
    if (purchase) {
        const left = Math.max(0, purchase.cost - p.fish);
        $('modal-prog-label').textContent = `Накоплено: ${p.fish} / ${purchase.cost} 🐟`;
        $('modal-prog-left').textContent = left ? `Ещё ${left} 🐟` : 'Хватает! 🎉';
        $('modal-prog-bar').style.width = `${Math.min(100, (p.fish / purchase.cost) * 100)}%`;
        buttons.push(`<button type="button" data-act="${purchase.act}" class="btn wide-btn ${left ? 'cant-buy' : 'btn-primary'}">${purchase.label}</button>`);
    }
    $('modal-progress-wrap').classList.toggle('hidden', !purchase);
    $('modal-action-wrap').innerHTML = buttons.join('');
}

function launchConfetti() {
    const box = $('modal-confetti');
    box.innerHTML = Array.from({ length: 34 }, () =>
        `<div class="confetti-piece" style="left:${randInt(8, 92)}%; top:${randInt(4, 22)}%; background:${pick(CONFETTI)}; animation-delay:${Math.random() * 0.25}s"></div>`
    ).join('');
    setTimeout(() => { box.innerHTML = ''; }, 1500);
}

function act(kind) {
    const p = app.progress;
    const cat = CATS.find((c) => c.id === view.catId);
    if (kind === 'select') {
        p.activeCat = cat.id;
        playSound('click');
        showToast(`Котик «${cat.name}» выбран! 🐱`);
    } else {
        const purchase = nextPurchase(cat);
        if (!purchase || purchase.act !== kind) return;
        if (p.fish < purchase.cost) {
            playSound('wrong');
            showToast(`Нужно ещё ${purchase.cost - p.fish} 🐟!`);
            return;
        }
        addFish(-purchase.cost);
        if (kind === 'buy') {
            p.unlockedCats.push(cat.id);
            p.activeCat = cat.id;
        } else {
            p.catStars[cat.id] = (p.catStars[cat.id] || 0) + 1;
        }
        view.mood = 'happy';
        playSound('win');
        launchConfetti();
        showToast(kind === 'buy' ? `Ура! Котик «${cat.name}» теперь твой! 🎉` : `У котика «${cat.name}» новая звезда! ⭐`);
    }
    save();
    renderShop();
    renderSkinModal();
    document.querySelector('#modal-action-wrap button, #skin-modal [data-close]')?.focus();
}

export function bindShop() {
    $('btn-home-shop').addEventListener('click', () => { playSound('click'); openShop(); });
    $('btn-shop-back').addEventListener('click', () => { playSound('click'); goHome(); });
    $('shop-filters').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-filter]');
        if (!btn) return;
        view.filter = btn.dataset.filter;
        playSound('click');
        renderShop();
        document.querySelector(`[data-filter="${view.filter}"]`).focus();
    });
    $('shop-grid').addEventListener('click', (e) => {
        const card = e.target.closest('[data-cat-id]');
        if (!card) return;
        Object.assign(view, { catId: card.dataset.catId, mood: 'normal' });
        playSound('click');
        renderSkinModal();
        openDialog('skin-modal', { onClose: () => document.querySelector(`[data-cat-id="${view.catId}"]`)?.focus() });
    });
    $('modal-mood-row').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-mood]');
        if (!btn) return;
        view.mood = btn.dataset.mood;
        playSound('click');
        renderSkinModal();
    });
    $('modal-action-wrap').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-act]');
        if (btn) act(btn.dataset.act);
    });
}
