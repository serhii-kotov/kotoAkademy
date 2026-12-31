import defaultsRaw from '../../data/default-dictionary.json';
import a2Raw from '../../data/a2-expressions.json';
import { DICT_VERSION, cloneDict, parseDictionary, resolveDictionary } from './dictionary.js';
import { DICT_KEY, IDB_DICT_KEY, loadNewest, removeBoth, saveBoth } from './storage.js';

const DEFAULTS = parseDictionary(defaultsRaw).dict;

export const defaultDictionary = () => cloneDict(DEFAULTS);
export const a2Pack = () => parseDictionary(a2Raw).dict;

export async function loadDictionary() {
    return resolveDictionary(await loadNewest([DICT_KEY], IDB_DICT_KEY), DEFAULTS);
}

export function saveDictionary(dict) {
    dict.version = DICT_VERSION;
    dict.updatedAt = Date.now();
    return saveBoth(DICT_KEY, IDB_DICT_KEY, dict);
}

export const removeDictionary = () => removeBoth(DICT_KEY, IDB_DICT_KEY);
