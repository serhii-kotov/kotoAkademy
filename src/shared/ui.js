import { $ } from './util.js';

let toastTimer = null;
export function showToast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

const FOCUSABLE = 'button:not(:disabled), a[href], input:not(:disabled), textarea, select, summary, [tabindex="0"]';
const stack = [];
const visibleFocusable = (el) => [...el.querySelectorAll(FOCUSABLE)].filter((x) => x.offsetParent !== null);

export function openDialog(id, { focus, onClose } = {}) {
    const el = $(id);
    if (stack.some((d) => d.el === el)) return;
    stack.push({ el, onClose, returnTo: document.activeElement });
    el.classList.remove('hidden');
    ((focus && $(focus)) || visibleFocusable(el)[0])?.focus();
}

export function closeDialog(id) {
    const at = stack.findIndex((d) => d.el.id === id);
    if (at < 0) return;
    const [{ el, onClose, returnTo }] = stack.splice(at, 1);
    el.classList.add('hidden');
    if (returnTo?.isConnected) returnTo.focus();
    onClose?.();
}

export const isDialogOpen = () => stack.length > 0;

/** Esc, клик по фону, кнопки [data-close] и удержание фокуса — для всех .modal-backdrop на странице. */
export function initDialogs() {
    document.querySelectorAll('.modal-backdrop').forEach((el) => {
        el.addEventListener('click', (e) => {
            if (e.target === el || e.target.closest('[data-close]')) closeDialog(el.id);
        });
    });
    document.addEventListener('keydown', (e) => {
        const top = stack[stack.length - 1];
        if (!top) return;
        if (e.key === 'Escape') {
            e.preventDefault();
            closeDialog(top.el.id);
        } else if (e.key === 'Tab') {
            const items = visibleFocusable(top.el);
            if (!items.length) return;
            const first = items[0];
            const last = items[items.length - 1];
            const inside = top.el.contains(document.activeElement);
            if (e.shiftKey && (!inside || document.activeElement === first)) { e.preventDefault(); last.focus(); }
            else if (!e.shiftKey && (!inside || document.activeElement === last)) { e.preventDefault(); first.focus(); }
        }
    });
}

let confirmAction = null;
export function askConfirm({ title, message, yes = 'Подтвердить', onYes }) {
    $('confirm-title').textContent = title;
    $('confirm-message').textContent = message;
    $('btn-confirm-yes').textContent = yes;
    confirmAction = onYes;
    openDialog('confirm-modal', { focus: 'btn-confirm-cancel', onClose: () => { confirmAction = null; } });
}

export function initConfirm() {
    $('btn-confirm-yes').addEventListener('click', () => {
        const action = confirmAction;
        closeDialog('confirm-modal');
        action?.();
    });
}

export function readJSONFile(file) {
    return file.text().then(JSON.parse);
}
