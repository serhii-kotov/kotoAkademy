import { loadDictionary } from '../shared/dictionary-store.js';
import { LEGACY_PROGRESS_KEYS, IDB_PROGRESS_KEY, PROGRESS_KEY, loadNewest, readProgressCookie, saveProgressNow } from '../shared/storage.js';
import { speechSupported } from '../shared/speech.js';
import { clampFish, cookieBackup, normalizeProgress, syncTopics } from './progress.js';

export const app = { progress: null, dict: null, isCustomDict: false, round: null };

export async function loadApp() {
    const [dictionary, stored] = await Promise.all([
        loadDictionary(),
        loadNewest([PROGRESS_KEY, ...LEGACY_PROGRESS_KEYS], IDB_PROGRESS_KEY)
    ]);
    app.dict = dictionary.dict;
    app.isCustomDict = dictionary.isCustom;
    app.progress = normalizeProgress(stored || readProgressCookie(), app.dict);
}

export function save() {
    app.progress.updatedAt = Date.now();
    return saveProgressNow(app.progress, cookieBackup(app.progress));
}

export function setDictionary(dict, isCustom) {
    app.dict = dict;
    app.isCustomDict = isCustom;
    app.progress.selectedTopics = syncTopics(app.progress.selectedTopics, dict);
}

export function addFish(amount) {
    app.progress.fish = clampFish(app.progress.fish + amount);
}

export const canListen = () => app.progress.speechOn && speechSupported();
