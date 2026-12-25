// js/storage.js — персистентность прогресса тренажёра TrigApp.
// Чистый ES-модуль: ноль обращений к DOM, ноль внешних зависимостей.
// Все операции с localStorage обёрнуты в try/catch (приватный режим WebView,
// отказ в доступе, повреждённый JSON) — модуль никогда не бросает исключений.
// Функции-хелперы возвращают НОВЫЕ объекты и не мутируют аргументы вызывающего.

/** Ключ записи прогресса в localStorage. */
export const STORAGE_KEY = 'trigapp:progress:v1';

// Прогресс: { streak: number, best: number, errors: string[] }.

/**
 * Привести значение счётчика к неотрицательному целому:
 * не-числа, NaN, Infinity и отрицательные → 0; дробные числа округляются.
 */
function toCount(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.round(value));
}

/**
 * Санитизировать список ключей ошибок: только строки, без дубликатов,
 * исходный порядок сохраняется. Не-массив → [].
 */
function toErrorKeys(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  const result = [];
  for (const item of value) {
    if (typeof item !== 'string' || seen.has(item)) continue;
    seen.add(item);
    result.push(item);
  }
  return result;
}

/** Собрать валидный объект прогресса из произвольных (возможно, битых) полей. */
function normalizeProgress(source) {
  const src = (source !== null && typeof source === 'object') ? source : {};
  return {
    streak: toCount(src.streak),
    best: toCount(src.best),
    errors: toErrorKeys(src.errors),
  };
}

/** Значение прогресса по умолчанию. */
export function createDefaultProgress() {
  return { streak: 0, best: 0, errors: [] };
}

/**
 * Ленивый доступ к localStorage без top-level-ссылок на window/document:
 * в отсутствие хранилища (приватный режим, Node-окружение) вернётся null.
 */
function storage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * Прочитать прогресс из localStorage. Никогда не бросает: отсутствующая,
 * пустая, повреждённая или частичная запись → значения по умолчанию;
 * валидные поля нормализуются (счётчики ≥ 0 целые, ошибки — уникальные строки).
 */
export function loadProgress() {
  try {
    const store = storage();
    if (!store) return createDefaultProgress();
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return createDefaultProgress();
    return normalizeProgress(JSON.parse(raw));
  } catch {
    return createDefaultProgress();
  }
}

/**
 * Записать прогресс в localStorage. Пишет сериализованную копию — объект
 * вызывающего не мутируется и не хранится по ссылке. При недоступности
 * хранилища или ошибке записи — тихий no-op.
 */
export function saveProgress(progress) {
  try {
    const store = storage();
    if (!store) return;
    store.setItem(STORAGE_KEY, JSON.stringify(normalizeProgress(progress)));
  } catch {
    // localStorage недоступен (приватный режим и т.п.) — работаем без сохранения.
  }
}

/**
 * Удалить запись прогресса из localStorage (безопасно, никогда не бросает).
 * После вызова loadProgress() вернёт значение по умолчанию.
 */
export function clearProgress() {
  try {
    const store = storage();
    if (!store) return;
    store.removeItem(STORAGE_KEY);
  } catch {
    // нет хранилища или нет прав — сбрасывать нечего.
  }
}

/**
 * Новая копия прогресса с добавленным ключом ошибки (без дубликатов).
 * Не-строковый ключ → копия без изменений. Аргумент не мутируется.
 */
export function addErrorKey(progress, key) {
  const base = normalizeProgress(progress);
  if (typeof key !== 'string') return base;
  return {
    streak: base.streak,
    best: base.best,
    errors: base.errors.includes(key) ? base.errors : [...base.errors, key],
  };
}

/**
 * Новая копия прогресса без указанного ключа ошибки.
 * Аргумент не мутируется; отсутствующий ключ → копия без изменений.
 */
export function removeErrorKey(progress, key) {
  const base = normalizeProgress(progress);
  return {
    streak: base.streak,
    best: base.best,
    errors: base.errors.filter((item) => item !== key),
  };
}
