// Данные дублируются в localStorage и IndexedDB; при чтении побеждает более свежая копия.
export const PROGRESS_KEY = 'koto_academy_v2';
export const LEGACY_PROGRESS_KEYS = ['koto_academy_v1', 'koto_umnozhator_v2', 'koto_umnozhator_v3'];
export const DICT_KEY = 'koto_academy_custom_en_v1';
export const IDB_PROGRESS_KEY = 'progress_v2';
export const IDB_DICT_KEY = 'custom_en_v1';

const IDB_NAME = 'KotoAcademyDB';
const IDB_STORE = 'kv';
const IDB_TIMEOUT_MS = 800;

function openIDB() {
    return new Promise((resolve, reject) => {
        let settled = false;
        const settle = (fn, value) => {
            if (settled) return false;
            settled = true;
            clearTimeout(timer);
            fn(value);
            return true;
        };
        const timer = setTimeout(() => settle(reject, new Error('IndexedDB timeout')), IDB_TIMEOUT_MS);
        try {
            const req = indexedDB.open(IDB_NAME, 1);
            req.onupgradeneeded = () => {
                if (!req.result.objectStoreNames.contains(IDB_STORE)) req.result.createObjectStore(IDB_STORE);
            };
            req.onsuccess = () => { if (!settle(resolve, req.result)) req.result.close(); };
            req.onerror = () => settle(reject, req.error);
            req.onblocked = () => settle(reject, new Error('IndexedDB blocked'));
        } catch (err) {
            settle(reject, err);
        }
    });
}

async function withStore(mode, action) {
    const db = await openIDB();
    try {
        return await new Promise((resolve, reject) => {
            const tx = db.transaction(IDB_STORE, mode);
            const req = action(tx.objectStore(IDB_STORE));
            tx.oncomplete = () => resolve(req.result);
            tx.onerror = () => reject(tx.error);
            tx.onabort = () => reject(tx.error);
        });
    } finally {
        db.close();
    }
}

const succeeded = (promise) => promise.then(() => true, () => false);

export function readLocal(key) {
    try {
        const parsed = JSON.parse(localStorage.getItem(key));
        return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
        return null;
    }
}

function writeLocal(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
        return true;
    } catch {
        return false;
    }
}

const timestamp = (value) => Number(value?.updatedAt) || 0;

export async function loadNewest(localKeys, idbKey) {
    const idb = await withStore('readonly', (s) => s.get(idbKey)).catch(() => null);
    const local = localKeys.map(readLocal).find(Boolean) || null;
    if (idb && typeof idb === 'object' && (!local || timestamp(idb) > timestamp(local))) return idb;
    return local;
}

// IndexedDB пишется первой: событие storage от localStorage сообщает другой вкладке, что обе копии готовы.
export async function saveBoth(localKey, idbKey, value) {
    const idbOk = await succeeded(withStore('readwrite', (s) => s.put(value, idbKey)));
    return { idbOk, localOk: writeLocal(localKey, value) };
}

export async function removeBoth(localKey, idbKey) {
    await succeeded(withStore('readwrite', (s) => s.delete(idbKey)));
    try { localStorage.removeItem(localKey); } catch { /* хранилище недоступно */ }
}

// Прогресс сначала пишется синхронно, чтобы не потеряться при закрытии вкладки.
export function saveProgressNow(value, cookieValue) {
    const localOk = writeLocal(PROGRESS_KEY, value);
    writeCookie(cookieValue);
    const idb = succeeded(withStore('readwrite', (s) => s.put(value, IDB_PROGRESS_KEY)));
    return idb.then((idbOk) => localOk || idbOk);
}

function writeCookie(value) {
    try {
        document.cookie = `${PROGRESS_KEY}=${encodeURIComponent(JSON.stringify(value))}; max-age=31536000; path=/; SameSite=Lax`;
    } catch { /* cookie недоступны */ }
}

export function readProgressCookie() {
    try {
        const entry = document.cookie.split('; ').find((c) => c.startsWith(`${PROGRESS_KEY}=`));
        return entry ? JSON.parse(decodeURIComponent(entry.slice(PROGRESS_KEY.length + 1))) : null;
    } catch {
        return null;
    }
}
