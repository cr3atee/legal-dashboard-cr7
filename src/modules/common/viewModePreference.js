import { getAuthSession, getCurrentUserName } from '../../auth/session.js';

const STORAGE_PREFIX = 'legal-dashboard-user-view-mode-v1';
const VALID_VIEW_MODES = new Set(['cards', 'table']);

function normalizeViewMode(mode, fallback = 'cards') {
  const safeFallback = VALID_VIEW_MODES.has(fallback) ? fallback : 'cards';
  return VALID_VIEW_MODES.has(mode) ? mode : safeFallback;
}

function getCurrentUserKey() {
  const session = getAuthSession();
  const value = session?.id
    || session?.user_id
    || session?.full_name
    || session?.user
    || session?.name
    || getCurrentUserName()
    || 'anonymous';

  return encodeURIComponent(String(value).trim().toLocaleLowerCase('ru-RU') || 'anonymous');
}

function getViewModeStorageKey(sectionKey) {
  return `${STORAGE_PREFIX}:${getCurrentUserKey()}:${sectionKey}`;
}

export function loadUserViewModePreference(sectionKey, fallback = 'cards', legacyKey = '') {
  const safeFallback = normalizeViewMode(fallback);
  try {
    const saved = localStorage.getItem(getViewModeStorageKey(sectionKey));
    if (VALID_VIEW_MODES.has(saved)) return saved;

    const legacy = legacyKey ? localStorage.getItem(legacyKey) : '';
    return normalizeViewMode(legacy, safeFallback);
  } catch {
    return safeFallback;
  }
}

export function saveUserViewModePreference(sectionKey, mode, fallback = 'cards') {
  const normalized = normalizeViewMode(mode, fallback);
  try {
    localStorage.setItem(getViewModeStorageKey(sectionKey), normalized);
  } catch {}
  return normalized;
}
