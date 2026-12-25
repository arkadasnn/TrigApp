// js/app.js — логика TrigApp: навигация, таблицы, окружность, приведение, тренажёр.
// ES-модуль; данные импортируются из ./data.js и НЕ изменяются на месте.
// Палитра берётся только из CSS-переменных css/tokens.css (см. svgPaint()).

import { ANGLES_TABLE, INVERSE_TABLE, REDUCTION_RULES, CORE_FORMULAS } from './data.js';

const PI = Math.PI;
const SVG_NS = 'http://www.w3.org/2000/svg';

// ── Утилиты ──────────────────────────────────────────────────────────────
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function svgEl(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

// Краска из CSS-переменных токенов: без захардкоженных hex в JS.
function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// ── Хранилище (опциональное, безопасное) ─────────────────────────────────
// Прогресс тренажёра: { streak, best, errors: [id, ...] }.
const STORAGE_KEY = 'trigapp:progress:v1';

function loadProgress() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { streak: 0, best: 0, errors: [] };
    const parsed = JSON.parse(raw);
    return {
      streak: Number.isInteger(parsed.streak) ? parsed.streak : 0,
      best: Number.isInteger(parsed.best) ? parsed.best : 0,
      errors: Array.isArray(parsed.errors) ? parsed.errors.filter((x) => typeof x === 'string') : [],
    };
  } catch {
    return { streak: 0, best: 0, errors: [] };
  }
}

function saveProgress(progress) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // localStorage недоступен (приватный режим и т.п.) — работаем без сохранения.
  }
}

const progress = loadProgress();

// ── Состояние приложения ─────────────────────────────────────────────────
const state = {
  screen: 'screen-tables',
  angleId: 'pi4',          // текущий угол по умолчанию (π/4)
  hideAnswers: false,
  reductionFilter: 'all',
  trainerMode: 'mixed',
  quiz: null,              // { question, options, correctIndex, explanation, answered }
};

// ── Словарь экранов: заголовок и подзаголовок шапки ──────────────────────
const SCREEN_META = {
  'screen-tables': { title: 'Таблицы', subtitle: 'радианы · sin cos tg ctg' },
  'screen-circle': { title: 'Окружность', subtitle: 'единичная окружность' },
  'screen-reduction': { title: 'Приведение', subtitle: 'формулы приведения' },
  'screen-trainer': { title: 'Тренажёр', subtitle: 'квиз · серия · ошибки' },
};

// ── Навигация по 4 вкладкам ──────────────────────────────────────────────
const tabButtons = $$('#bottom-bar .tab-item');
const screens = $$('.app-main .screen');

function showScreen(screenId, { focusTab = false } = {}) {
  if (!SCREEN_META[screenId]) return;
  state.screen = screenId;
  for (const screen of screens) {
    screen.classList.toggle('active', screen.id === screenId);
  }
  for (const tab of tabButtons) {
    const active = tab.dataset.screen === screenId;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', active ? 'true' : 'false');
    tab.setAttribute('tabindex', active ? '0' : '-1');
    if (active && focusTab) tab.focus();
  }
  const meta = SCREEN_META[screenId];
  $('#app-title').textContent = meta.title;
  $('#app-subtitle').textContent = meta.subtitle;
  $('#app-main').scrollTop = 0;
}

function initNavigation() {
  for (const tab of tabButtons) {
    tab.addEventListener('click', () => showScreen(tab.dataset.screen));
  }
  // Стрелки по табу (роуминг-фокус как в tablist).
  $('#bottom-bar').addEventListener('keydown', (event) => {
    const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
    if (!keys.includes(event.key)) return;
    const current = tabButtons.findIndex((t) => t.dataset.screen === state.screen);
    let next = current;
    if (event.key === 'ArrowLeft') next = (current - 1 + tabButtons.length) % tabButtons.length;
    if (event.key === 'ArrowRight') next = (current + 1) % tabButtons.length;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = tabButtons.length - 1;
    event.preventDefault();
    showScreen(tabButtons[next].dataset.screen, { focusTab: true });
  });
}

// ── Безопасная математическая вёрстка (без innerHTML) ─────────────────────
// Простые дроби («√3/2», «-1/2», «2π/3», «−π/6») в тексте заменяются на
// .frac-узлы (числитель/знаменатель) из css/app.css. Все фрагменты создаются
// через createElement/textContent — данные никогда не парсятся как HTML.
// Допустимые числители: «√n», «nπ», «π», «n»; знаменатель — только цифры.
const FRAC_TOKEN_RE = /[−-]?(?:√\d+|\d*π|π|\d+)\/\d+/g;

function fracNode(token) {
  const slash = token.indexOf('/');
  const frac = el('span', 'frac');
  frac.append(el('span', 'num', token.slice(0, slash)), el('span', 'den', token.slice(slash + 1)));
  return frac;
}

// Заполняет node «математическим» текстом: дроби → .frac, остальное — текст.
function mathText(node, text) {
  node.textContent = '';
  const source = String(text);
  FRAC_TOKEN_RE.lastIndex = 0;
  let lastIndex = 0;
  for (const match of source.matchAll(FRAC_TOKEN_RE)) {
    if (match.index > lastIndex) node.append(source.slice(lastIndex, match.index));
    node.append(fracNode(match[0]));
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < source.length) node.append(source.slice(lastIndex));
}

// Ячейка «Угол» таблицы: дробь или обычный текст (через безопасный helper).
function angleCell(entry) {
  if (!entry.label.includes('/')) return el('span', 'angle', entry.label);
  const cell = el('span', 'angle');
  mathText(cell, entry.label);
  return cell;
}

// Значение функции для ячейки таблицы: точная строка или «—» (асимптота).
function valueText(value) {
  return value === null || value === undefined ? '—' : value;
}

// Приближённое значение с префиксом «≈» (U+2248) для неточных углов;
// не-число/бесконечность — «—». Префикс делает подсказку «Приближённые
// значения помечены «≈»» буквально честной (таблица и карточка угла).
function approxValue(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  return `\u2248 ${approx(value)}`;
}

// Ячейка значения функции таблицы: точная строка (valueText) либо «≈ <число>»
// для неточных углов (displayValue). Асимптоты/пропуски помечаем классом dim.
function tableCellValue(entry, key) {
  return entry.isNonStandard ? displayValue(entry, key) : valueText(entry[key]);
}

// ── Экран «Таблицы» ──────────────────────────────────────────────────────
function renderAnglesTable() {
  const body = $('#angles-table-body');
  body.textContent = '';
  for (const entry of ANGLES_TABLE) {
    const row = el('tr');
    row.dataset.angleId = entry.id;
    row.tabIndex = 0; // строка таблицы — тач-зона ≥ 48px (.table td height)
    row.setAttribute('aria-label', `Угол ${entry.label}, ${entry.deg}°, открыть на окружности`);

    const angleTd = el('td');
    angleTd.append(angleCell(entry));
    row.append(angleTd);

    row.append(el('td', 'dim', String(entry.deg)));

    for (const key of ['sin', 'cos', 'tan', 'cot']) {
      const td = el('td', 'value');
      const text = tableCellValue(entry, key);
      mathText(td, text);
      if (text === '—') td.classList.add('dim');
      row.append(td);
    }

    const select = () => {
      selectAngle(entry.id);
      showScreen('screen-circle');
    };
    row.addEventListener('click', select);
    row.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        select();
      }
    });
    body.append(row);
  }
}

function renderInverseTable() {
  const body = $('#inverse-table-body');
  body.textContent = '';
  const sections = [
    { name: 'arcsin', data: INVERSE_TABLE.arcsin },
    { name: 'arccos', data: INVERSE_TABLE.arccos },
  ];
  for (const { name, data } of sections) {
    data.values.forEach((row, index) => {
      const tr = el('tr');
      if (index === 0) {
        const nameTd = el('td', null, name);
        nameTd.rowSpan = data.values.length;
        tr.append(nameTd);
      }
      const xTd = el('td');
      mathText(xTd, row.xLabel);
      const yTd = el('td');
      mathText(yTd, row.yLabel);
      tr.append(xTd, yTd, el('td', 'dim', String(row.deg)));
      body.append(tr);
    });
  }
  mathText($('#inverse-domain-note'),
    `arcsin: ${INVERSE_TABLE.arcsin.domain} · arccos: ${INVERSE_TABLE.arccos.domain}`);
}

function initHideAnswersToggle() {
  const toggle = $('#hide-answers-toggle');
  const wrap = $('#angles-table-wrap');
  const apply = () => {
    wrap.classList.toggle('answers-hidden', state.hideAnswers);
    toggle.setAttribute('aria-pressed', state.hideAnswers ? 'true' : 'false');
    toggle.classList.toggle('selected', state.hideAnswers);
    toggle.textContent = state.hideAnswers ? 'Показать ответы' : 'Скрыть ответы';
  };
  toggle.addEventListener('click', () => {
    state.hideAnswers = !state.hideAnswers;
    apply();
  });
  apply();
}

// ── Экран «Окружность» ───────────────────────────────────────────────────
// Геометрия: viewBox 0 0 320 320, центр (160, 160), радиус 105.
const CIRCLE = { cx: 160, cy: 160, r: 105 };

// Текущий объект угла из ANGLES_TABLE (данные не мутируем — только читаем).
function getAngle(id) {
  return ANGLES_TABLE.find((entry) => entry.id === id) || ANGLES_TABLE[0];
}

// Приближённое число с знаком «−» (U+2212) для неточных углов.
function approx(value) {
  const rounded = Math.round(value * 10000) / 10000;
  const text = String(rounded);
  return text.startsWith('-') ? `\u2212${text.slice(1)}` : text;
}

// Текст значения функции для карточки и чипов: точная строка, «≈ <число>»
// (неточные углы) или «—» для асимптот. tg/ctg для неточных углов выводятся
// из sinNum/cosNum с защитой от деления на ноль.
function displayValue(entry, key) {
  if (entry.isNonStandard) {
    if (key === 'sin') return approxValue(entry.sinNum);
    if (key === 'cos') return approxValue(entry.cosNum);
    if (key === 'tan') {
      if (entry.cosNum === 0) return '—';
      return approxValue(entry.sinNum / entry.cosNum);
    }
    if (key === 'cot') {
      if (entry.sinNum === 0) return '—';
      return approxValue(entry.cosNum / entry.sinNum);
    }
    return '—';
  }
  return valueText(entry[key]);
}

// Формат радиан для карточки: «nπ/d» либо десятичное приближение с «≈».
function radiansText(entry) {
  if (entry.isNonStandard) return approxValue(entry.value);
  return entry.label;
}

// Подсказка под окружностью: четверть и знаки функций.
function quadrantHint(entry) {
  const quarter = entry.quadrant;
  if (quarter === 'axis') {
    return `Угол ${entry.label} лежит на оси — не принадлежит ни одной четверти.`;
  }
  const signs = {
    1: 'sin +, cos +, tg +, ctg +',
    2: 'sin +, cos \u2212, tg \u2212, ctg \u2212',
    3: 'sin \u2212, cos \u2212, tg +, ctg +',
    4: 'sin \u2212, cos +, tg \u2212, ctg \u2212',
  };
  return `Конечная сторона в ${quarter}-й четверти: ${signs[quarter]}.`;
}

// Дуга от 0 до angleVal (радианы) вокруг центра; SVG-ось Y направлена вниз,
// поэтому экранной дуге соответствует угол с противоположным знаком.
function arcPath(cx, cy, radius, angleVal) {
  if (angleVal === 0) return '';
  const full = Math.abs(Math.abs(angleVal) - 2 * PI) < 1e-9;
  const sweep = angleVal > 0 && !full ? 0 : 1;
  const ex = cx + radius * Math.cos(angleVal);
  const ey = cy - radius * Math.sin(angleVal);
  const absAngle = full ? 2 * PI : Math.abs(angleVal);
  const largeArc = absAngle > PI ? 1 : 0;
  return `M ${cx + radius} ${cy} A ${radius} ${radius} 0 ${largeArc} ${sweep} ${ex.toFixed(2)} ${ey.toFixed(2)}`;
}

let circleParts = null; // создаётся один раз в initCircle(), обновляется точечно

function initCircle() {
  const svg = $('#circle-svg');
  svg.textContent = '';

  const paint = {
    axis: cssVar('--border-subtle'),
    grid: cssVar('--border-subtle'),
    circle: cssVar('--text-secondary'),
    accent: cssVar('--accent'),
    soft: cssVar('--accent-soft'),
    text: cssVar('--text-primary'),
    textDim: cssVar('--text-secondary'),
    success: cssVar('--success'),
    danger: cssVar('--danger'),
  };

  // Осевые линии.
  const axes = svgEl('g', { stroke: paint.axis, 'stroke-width': 1 });
  axes.append(
    svgEl('line', { x1: 8, y1: CIRCLE.cy, x2: 312, y2: CIRCLE.cy }),
    svgEl('line', { x1: CIRCLE.cx, y1: 8, x2: CIRCLE.cx, y2: 312 }),
  );
  svg.append(axes);

  // Подписи осей (радианы на осях).
  const axisLabels = svgEl('g', {
    fill: paint.textDim, 'font-size': 11, 'text-anchor': 'middle',
  });
  const axisLabelData = [
    ['0', CIRCLE.cx + CIRCLE.r, CIRCLE.cy + 16],
    ['\u03c0/2', CIRCLE.cx + 16, CIRCLE.cy - CIRCLE.r + 4],
    ['\u03c0', CIRCLE.cx - CIRCLE.r, CIRCLE.cy + 16],
    ['3\u03c0/2', CIRCLE.cx + 16, CIRCLE.cy + CIRCLE.r - 4],
  ];
  for (const [text, x, y] of axisLabelData) {
    const t = svgEl('text', { x, y });
    t.textContent = text;
    axisLabels.append(t);
  }
  svg.append(axisLabels);

  // Окружность.
  svg.append(svgEl('circle', {
    cx: CIRCLE.cx, cy: CIRCLE.cy, r: CIRCLE.r,
    fill: 'none', stroke: paint.circle, 'stroke-width': 1.5,
  }));

  // Подписи четвертей по диагоналям.
  const diag = CIRCLE.r / Math.SQRT2;
  const roman = ['I', 'II', 'III', 'IV'];
  const diagPos = [
    [CIRCLE.cx + diag, CIRCLE.cy - diag],
    [CIRCLE.cx - diag, CIRCLE.cy - diag],
    [CIRCLE.cx - diag, CIRCLE.cy + diag],
    [CIRCLE.cx + diag, CIRCLE.cy + diag],
  ];
  const qLabels = svgEl('g', { fill: paint.textDim, 'font-size': 12, 'text-anchor': 'middle' });
  diagPos.forEach(([x, y], i) => {
    const t = svgEl('text', { x, y: y + 4 });
    t.textContent = roman[i];
    qLabels.append(t);
  });
  svg.append(qLabels);

  // Дуга угла (акцент).
  const arc = svgEl('path', { fill: 'none', stroke: paint.accent, 'stroke-width': 3 });
  svg.append(arc);

  // Проекция cos (на оси Ox) и sin (на оси Oy) + радиус + точка.
  const cosLeg = svgEl('line', {
    stroke: paint.success, 'stroke-width': 4, 'stroke-linecap': 'round',
  });
  const sinLeg = svgEl('line', {
    stroke: paint.danger, 'stroke-width': 4, 'stroke-linecap': 'round',
  });
  const radius = svgEl('line', {
    stroke: paint.accent, 'stroke-width': 2.5, 'stroke-linecap': 'round',
  });
  const point = svgEl('circle', { r: 6, fill: paint.accent, stroke: paint.text, 'stroke-width': 1.5 });
  svg.append(cosLeg, sinLeg, radius, point);

  circleParts = { svg, arc, cosLeg, sinLeg, radius, point };
}

function renderCircle() {
  if (!circleParts) return;
  const entry = getAngle(state.angleId);
  const { cx, cy, r } = CIRCLE;
  const px = cx + r * Math.cos(entry.value);
  const py = cy - r * Math.sin(entry.value);
  const { arc, cosLeg, sinLeg, radius, point } = circleParts;

  arc.setAttribute('d', arcPath(cx, cy, 26, entry.value) || 'M 0 0');
  radius.setAttribute('x1', cx);
  radius.setAttribute('y1', cy);
  radius.setAttribute('x2', px.toFixed(2));
  radius.setAttribute('y2', py.toFixed(2));
  point.setAttribute('cx', px.toFixed(2));
  point.setAttribute('cy', py.toFixed(2));
  // cos-катет: от центра вдоль Ox до проекции точки; sin-катет: перпендикуляр к Ox.
  cosLeg.setAttribute('x1', cx);
  cosLeg.setAttribute('y1', cy);
  cosLeg.setAttribute('x2', px.toFixed(2));
  cosLeg.setAttribute('y2', cy);
  sinLeg.setAttribute('x1', px.toFixed(2));
  sinLeg.setAttribute('y1', cy);
  sinLeg.setAttribute('x2', px.toFixed(2));
  sinLeg.setAttribute('y2', py.toFixed(2));

  mathText($('#angle-radians'), radiansText(entry));
  $('#angle-degrees').textContent = `${entry.deg}\u00b0`;
  $('#angle-quadrant').textContent =
    entry.quadrant === 'axis' ? 'на оси' : `${entry.quadrant}-я четверть`;
  mathText($('#angle-sin'), displayValue(entry, 'sin'));
  mathText($('#angle-cos'), displayValue(entry, 'cos'));
  mathText($('#angle-tan'), displayValue(entry, 'tan'));
  mathText($('#angle-cot'), displayValue(entry, 'cot'));
  let hintText = quadrantHint(entry);
  if (entry.isNonStandard) {
    hintText += ` ${entry.reductionHint} Приближённые значения помечены «≈».`;
  }
  mathText($('#quadrant-hint'), hintText);

  renderAngleChips();
  markSelectedRow();
}

// Чипы углов: стандартные углы + 4 неточных; выбранный получает .selected.
function renderAngleChips() {
  const row = $('#angle-chips');
  row.textContent = '';
  const chipIds = [
    ...ANGLES_TABLE.filter((e) => e.kind === 'standard').map((e) => e.id),
    ...ANGLES_TABLE.filter((e) => e.kind === 'nonstandard').map((e) => e.id),
  ];
  for (const id of chipIds) {
    const entry = getAngle(id);
    const chip = el('button', 'chip');
    mathText(chip, entry.label);
    chip.type = 'button';
    chip.dataset.angleId = id;
    chip.classList.toggle('selected', id === state.angleId);
    chip.setAttribute('aria-pressed', id === state.angleId ? 'true' : 'false');
    chip.addEventListener('click', () => selectAngle(id));
    row.append(chip);
  }
}

function markSelectedRow() {
  for (const row of $$('#angles-table-body tr')) {
    row.classList.toggle('selected', row.dataset.angleId === state.angleId);
  }
}

function selectAngle(id) {
  state.angleId = id;
  renderCircle();
}
// ── Экран «Приведение» ───────────────────────────────────────────────────
// Соответствие кнопки-фильтра и id правила из REDUCTION_RULES.
const FILTER_PREFIXES = {
  all: null, // все правила
  pi2: ['pi2'],                                  // pi2sub-*, pi2add-*
  pi: ['piSub', 'piAdd'],                        // π ± α
  '3pi2': ['3pi2Sub', '3pi2Add'],                // 3π/2 ± α
  other: ['2piSub', 'neg'],                      // 2π − α и −α
};

function ruleMatchesFilter(ruleId, filter) {
  const prefixes = FILTER_PREFIXES[filter];
  if (!prefixes) return true;
  return prefixes.some((prefix) => ruleId.startsWith(prefix));
}

function renderReductionRules() {
  const list = $('#reduction-rules-list');
  list.textContent = '';
  for (const rule of REDUCTION_RULES) {
    if (!ruleMatchesFilter(rule.id, state.reductionFilter)) continue;

    const row = el('div', 'rule-row');
    row.append(el('span', 'rule-base', `${rule.baseAngle} · ${rule.func}`));

    const sign = el('span', 'rule-sign', rule.signRule === '+' ? '+' : '\u2212');
    if (rule.signRule === '+') sign.classList.add('positive');
    else if (rule.signRule === '-') sign.classList.add('negative');
    row.append(sign);

    row.append(el('span', 'rule-result', rule.resultExpr));
    row.append(el('span', 'rule-explanation', rule.shortExplanation));
    list.append(row);
  }
  if (!list.childElementCount) {
    list.append(el('p', 'hint', 'Для выбранного фильтра правил нет.'));
  }
}

function initReductionFilters() {
  const row = $('#reduction-filters');
  for (const chip of $$('.chip', row)) {
    chip.addEventListener('click', () => {
      state.reductionFilter = chip.dataset.filter;
      for (const other of $$('.chip', row)) {
        const selected = other === chip;
        other.classList.toggle('selected', selected);
        other.setAttribute('aria-pressed', selected ? 'true' : 'false');
      }
      renderReductionRules();
    });
  }
}

function renderCoreFormulas() {
  const list = $('#core-formulas-list');
  list.textContent = '';
  for (const group of CORE_FORMULAS) {
    const wrap = el('div');
    const title = el('p', 'card-caption', group.group);
    title.style.margin = 'var(--space-3) 0 var(--space-2)';
    wrap.append(title);
    for (const item of group.items) {
      wrap.append(el('div', 'formula', item.expr));
      if (item.text && item.text !== item.expr) {
        wrap.append(el('p', 'card-caption', item.text));
      }
    }
    list.append(wrap);
  }
}
// ── Экран «Тренажёр» ─────────────────────────────────────────────────────
// Режимы: mixed | table | inverse | reduction | errors.
// Каждый вопрос: { question, options: [4 строк], correctIndex, explanation, errorKey }.
// errorKey — ключ для «работы над ошибками» (null, если вопрос не про ошибку).

const FUNC_KEYS = ['sin', 'cos', 'tan', 'cot'];
const FUNC_NAMES = { sin: 'sin', cos: 'cos', tan: 'tg', cot: 'ctg' };
const QUADRANT_WORDS = ['I', 'II', 'III', 'IV'];

// Углы, пригодные для квиза по таблице: только standard ( точные значения).
const QUIZ_ANGLES = ANGLES_TABLE.filter((e) => e.kind === 'standard');

// Все уникальные точные значения функций среди стандартных углов (для
// генерации «правдоподобных» неверных вариантов — берём соседние значения).
const ALL_VALUES = (() => {
  const set = new Set();
  for (const entry of QUIZ_ANGLES) {
    for (const key of FUNC_KEYS) {
      if (entry[key] !== null) set.add(entry[key]);
    }
  }
  return Array.from(set);
})();

// Собрать 4 уникальных варианта ответа: правильный + 3 «правдоподобных»
// неверных из пула candidates (резерв — reserve). Пулы не мутируются:
// shuffle/filter работают с копиями. Если уникальных строк не хватает
// (< 4 во всех пулах), возвращается меньше 4 — вызывающий код это учитывает.
function buildOptions(correct, candidates, reserve = []) {
  const options = [correct];
  const seen = new Set([correct]);
  for (const source of [candidates, reserve]) {
    for (const value of shuffle(source)) {
      if (options.length >= 4) break;
      if (!seen.has(value)) {
        seen.add(value);
        options.push(value);
      }
    }
    if (options.length >= 4) break;
  }
  return shuffle(options);
}

// Вопрос «чему равно f(угол)?» с 4 вариантами из реальных значений таблицы.
function makeTableQuestion() {
  const entry = pick(QUIZ_ANGLES);
  const key = pick(FUNC_KEYS);
  const answer = entry[key];
  const display = answer === null ? '\u2014 (\u043d\u0435 \u043e\u043f\u0440\u0435\u0434\u0435\u043b\u0435\u043d\u043e)' : answer;
  const options = buildOptions(display, ALL_VALUES);
  const quadrantText = entry.quadrant === 'axis'
    ? '\u043e\u0441\u044c'
    : `${QUADRANT_WORDS[entry.quadrant - 1]} \u0447\u0435\u0442\u0432\u0435\u0440\u0442\u044c`;
  return {
    question: `${FUNC_NAMES[key]}(${entry.label}) = ?`,
    options,
    correctIndex: options.indexOf(display),
    explanation: `${entry.label} (${entry.deg}\u00b0) \u2014 ${quadrantText}; ${FUNC_NAMES[key]} = ${display}.`,
    errorKey: `table:${entry.id}:${key}`,
  };
}

// Вопрос «какой угол имеет значение f = V?» — вариант ответа: угол из таблицы.
function makeReverseTableQuestion() {
  const entry = pick(QUIZ_ANGLES);
  const key = pick(FUNC_KEYS);
  const value = entry[key];
  if (value === null) return makeTableQuestion();
  const labels = QUIZ_ANGLES.filter((e) => e.id !== entry.id).map((e) => e.label);
  const options = buildOptions(entry.label, labels);
  return {
    question: `${FUNC_NAMES[key]}(\u03b1) = ${value}. \u041d\u0430\u0439\u0434\u0438 \u043e\u0434\u0438\u043d \u0438\u0437 \u0432\u043e\u0437\u043c\u043e\u0436\u043d\u044b\u0445 \u0443\u0433\u043b\u043e\u0432 \u03b1.`,
    options,
    correctIndex: options.indexOf(entry.label),
    explanation: `${FUNC_NAMES[key]}(${entry.label}) = ${value} (${entry.deg}\u00b0).`,
    errorKey: `table-rev:${entry.id}:${key}`,
  };
}

// Вопрос по обратной функции: значение -> угол (arcsin/arccos).
function makeInverseQuestion(funcName) {
  const name = funcName || pick(['arcsin', 'arccos']);
  const data = INVERSE_TABLE[name];
  const row = pick(data.values);
  const labels = data.values.filter((v) => v.yLabel !== row.yLabel).map((v) => v.yLabel);
  const options = buildOptions(row.yLabel, labels);
  return {
    question: `${name}(${row.xLabel}) = ?`,
    options,
    correctIndex: options.indexOf(row.yLabel),
    explanation: `${name}(${row.xLabel}) = ${row.yLabel} = ${row.deg}\u00b0.`,
    errorKey: `inverse:${name}:${row.deg}`,
  };
}

// Вопрос по формулам приведения: результат для базового угла и функции.
// Неверные варианты — результаты других правил той же функции (тоже уником,
// поэтому дедупликация в buildOptions гарантированно даёт 4 варианта).
function makeReductionQuestion(ruleId) {
  const rule = ruleId
    ? REDUCTION_RULES.find((r) => r.id === ruleId)
    : pick(REDUCTION_RULES);
  if (!rule) return makeReductionQuestion();
  const sameFuncExprs = REDUCTION_RULES
    .filter((r) => r.func === rule.func && r.id !== rule.id)
    .map((r) => r.resultExpr);
  const otherExprs = REDUCTION_RULES
    .filter((r) => r.id !== rule.id)
    .map((r) => r.resultExpr);
  const options = buildOptions(rule.resultExpr, sameFuncExprs, otherExprs);
  return {
    question: `${rule.baseAngle} \u00b7 ${FUNC_NAMES[rule.func]} \u2192 ?`,
    options,
    correctIndex: options.indexOf(rule.resultExpr),
    explanation: rule.shortExplanation,
    errorKey: `reduction:${rule.id}`,
  };
}

// Собрать вопрос по режиму. Режим «errors» перебирает сохранённые ключи
// ошибок в случайном порядке; если ни один не восстанавливается (или
// список пуст), возвращаем null — renderQuiz покажет пустое состояние.
function buildQuestion(mode) {
  if (mode === 'errors') {
    for (const key of shuffle(progress.errors)) {
      const restored = restoreQuestionFromErrorKey(key);
      if (restored) return restored;
    }
    return null; // нет ошибок или все ключи устарели — квиз не запускается
  }
  if (mode === 'table') return Math.random() < 0.5 ? makeTableQuestion() : makeReverseTableQuestion();
  if (mode === 'inverse') return makeInverseQuestion();
  if (mode === 'reduction') return makeReductionQuestion();
  // mixed: случайный из трёх «нормальных» источников.
  const roll = Math.random();
  if (roll < 0.4) return makeTableQuestion();
  if (roll < 0.7) return makeInverseQuestion();
  return makeReductionQuestion();
}

// Восстановить вопрос по ключу ошибки (ключ формата mode:...).
// Возвращает null, если ключ устарел/повреждён — источник данных не меняем.
function restoreQuestionFromErrorKey(key) {
  const [kind, ...rest] = key.split(':');
  if (kind === 'table' || kind === 'table-rev') {
    const [id, funcKey] = rest;
    const entry = QUIZ_ANGLES.find((e) => e.id === id);
    if (!entry || !FUNC_KEYS.includes(funcKey)) return null;
    return kind === 'table' ? makeTableQuestionFor(entry, funcKey) : makeReverseTableQuestionFor(entry, funcKey);
  }
  if (kind === 'inverse') {
    const [funcName] = rest;
    if (!INVERSE_TABLE[funcName]) return null;
    return makeInverseQuestion(funcName);
  }
  if (kind === 'reduction') {
    const rule = REDUCTION_RULES.find((r) => r.id === rest.join(':'));
    if (!rule) return null;
    return makeReductionQuestion(rule.id);
  }
  return null;
}

// Версии табличных вопросов для конкретного угла/функции (восстановление
// ошибки). Логика полностью совпадает с makeTable/makeReverseTable.
function makeTableQuestionFor(entry, key) {
  const answer = entry[key];
  const display = answer === null ? '\u2014 (\u043d\u0435 \u043e\u043f\u0440\u0435\u0434\u0435\u043b\u0435\u043d\u043e)' : answer;
  const options = buildOptions(display, ALL_VALUES);
  return {
    question: `${FUNC_NAMES[key]}(${entry.label}) = ?`,
    options,
    correctIndex: options.indexOf(display),
    explanation: `${entry.label} (${entry.deg}\u00b0): ${FUNC_NAMES[key]} = ${display}.`,
    errorKey: `table:${entry.id}:${key}`,
  };
}

function makeReverseTableQuestionFor(entry, key) {
  const value = entry[key];
  if (value === null) return makeTableQuestionFor(entry, key);
  const labels = QUIZ_ANGLES.filter((e) => e.id !== entry.id).map((e) => e.label);
  const options = buildOptions(entry.label, labels);
  return {
    question: `${FUNC_NAMES[key]}(\u03b1) = ${value}. \u041d\u0430\u0439\u0434\u0438 \u043e\u0434\u0438\u043d \u0438\u0437 \u0432\u043e\u0437\u043c\u043e\u0436\u043d\u044b\u0445 \u0443\u0433\u043b\u043e\u0432 \u03b1.`,
    options,
    correctIndex: options.indexOf(entry.label),
    explanation: `${FUNC_NAMES[key]}(${entry.label}) = ${value} (${entry.deg}\u00b0).`,
    errorKey: `table-rev:${entry.id}:${key}`,
  };
}
// ── Отрисовка квиза ──────────────────────────────────────────────────────
// Единственная точка управления кнопкой «Следующий вопрос»: включена только
// когда есть что показывать следующим (исключает «залипание» disabled).
function quizNextEnabled(enabled) {
  $('#quiz-next').disabled = !enabled;
}

function renderQuiz() {
  const questionEl = $('#quiz-question');
  const optionsEl = $('#quiz-options');
  const explanationEl = $('#quiz-explanation');

  const quiz = state.quiz;
  if (!quiz) {
    questionEl.textContent = 'Ошибок нет — чистый лист!';
    optionsEl.textContent = '';
    explanationEl.textContent = 'Выберите другой режим или порешайте в «Смешанном».';
    quizNextEnabled(false);
    return;
  }
  quizNextEnabled(false); // активируется после ответа
  mathText(questionEl, quiz.question);
  explanationEl.textContent = '';
  optionsEl.textContent = '';
  quiz.options.forEach((option, index) => {
    const btn = el('button', 'option');
    mathText(btn, option);
    btn.type = 'button';
    btn.addEventListener('click', () => answerQuiz(index));
    optionsEl.append(btn);
  });
}

function answerQuiz(index) {
  const quiz = state.quiz;
  if (!quiz || quiz.answered) return;
  quiz.answered = true;

  const optionsEls = $$('#quiz-options .option');
  const correct = index === quiz.correctIndex;
  for (const [i, btn] of optionsEls.entries()) {
    btn.disabled = true;
    if (i === quiz.correctIndex) btn.classList.add('correct');
    else if (i === index) btn.classList.add('wrong');
  }

  let prefix;
  if (correct) {
    progress.streak += 1;
    progress.best = Math.max(progress.best, progress.streak);
    prefix = 'Верно!';
    // Если ответ был в режиме «ошибки» и он верный — убираем ключ из ошибок.
    if (state.trainerMode === 'errors' && quiz.errorKey) {
      const pos = progress.errors.indexOf(quiz.errorKey);
      if (pos >= 0) progress.errors.splice(pos, 1);
    }
  } else {
    progress.streak = 0;
    prefix = 'Неверно.';
    if (quiz.errorKey && !progress.errors.includes(quiz.errorKey)) {
      progress.errors.push(quiz.errorKey);
    }
  }

  saveProgress(progress);
  renderStreak();
  renderErrorsList();
  mathText($('#quiz-explanation'), `${prefix} ${quiz.explanation}`);
  quizNextEnabled(true);
}

function nextQuestion() {
  state.quiz = buildQuestion(state.trainerMode);
  renderQuiz();
}

function renderStreak() {
  $('#streak-count').textContent = String(progress.streak);
}

// Список ошибок: текст вопроса без перегенерации вариантов (restore может
// вернуть null для устаревшего ключа — тогда показываем сам ключ).
function renderErrorsList() {
  const empty = $('#errors-empty');
  const list = $('#errors-list');
  list.textContent = '';
  if (!progress.errors.length) {
    empty.hidden = false;
    list.hidden = true;
    return;
  }
  empty.hidden = true;
  list.hidden = false;
  for (const key of progress.errors) {
    const restored = restoreQuestionFromErrorKey(key);
    const item = el('li', 'errors-list-item');
    mathText(item, restored ? restored.question : key);
    list.append(item);
  }
}

function initTrainer() {
  const modeRow = $('#trainer-modes');
  for (const chip of $$('.chip', modeRow)) {
    chip.addEventListener('click', () => {
      state.trainerMode = chip.dataset.mode;
      for (const other of $$('.chip', modeRow)) {
        const selected = other === chip;
        other.classList.toggle('selected', selected);
        other.setAttribute('aria-pressed', selected ? 'true' : 'false');
      }
      nextQuestion();
    });
  }
  $('#quiz-next').addEventListener('click', nextQuestion);
  renderStreak();
  renderErrorsList();
  nextQuestion();
}

// ── Диалог сброса прогресса ──────────────────────────────────────────────
function initResetDialog() {
  const overlay = $('#reset-confirm');
  const cancelBtn = $('#reset-cancel');
  const okBtn = $('#reset-confirm-ok');
  let lastFocused = null;

  const open = () => {
    lastFocused = document.activeElement;
    overlay.classList.add('open');
    overlay.setAttribute('aria-hidden', 'false');
    cancelBtn.focus();
    document.addEventListener('keydown', onKeydown, true);
  };

  const close = () => {
    overlay.classList.remove('open');
    overlay.setAttribute('aria-hidden', 'true');
    document.removeEventListener('keydown', onKeydown, true);
    if (lastFocused && typeof lastFocused.focus === 'function') lastFocused.focus();
  };

  // Ловим Tab внутри диалога (фокус-ловушка) и Esc (закрытие).
  function onKeydown(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }
    if (event.key !== 'Tab') return;
    const focusables = [cancelBtn, okBtn];
    const index = focusables.indexOf(document.activeElement);
    event.preventDefault();
    const delta = event.shiftKey ? -1 : 1;
    // Если фокус вне списка (index === -1), стартуем с первого/последнего.
    const from = index === -1 ? (delta === 1 ? 0 : focusables.length - 1) : index;
    focusables[(from + delta + focusables.length) % focusables.length].focus();
  }

  $('#reset-progress').addEventListener('click', open);
  cancelBtn.addEventListener('click', close);
  okBtn.addEventListener('click', () => {
    progress.streak = 0;
    progress.best = 0;
    progress.errors = [];
    saveProgress(progress);
    renderStreak();
    renderErrorsList();
    // Пересобираем вопрос для текущего режима: состояние кнопки
    // «Следующий вопрос» выводится заново (в режиме «ошибки» с пустым
    // список она остаётся disabled вместе с пустым состоянием квиза).
    nextQuestion();
    close();
  });
}

// ── Инициализация ────────────────────────────────────────────────────────
function init() {
  initNavigation();
  renderAnglesTable();
  renderInverseTable();
  initHideAnswersToggle();
  initCircle();
  selectAngle(state.angleId);
  initReductionFilters();
  renderReductionRules();
  renderCoreFormulas();
  initTrainer();
  initResetDialog();
  // Атрибуты aria-pressed для фильтров/режимов (стартовое состояние).
  for (const chip of $$('#reduction-filters .chip, #trainer-modes .chip')) {
    chip.setAttribute('aria-pressed', chip.classList.contains('selected') ? 'true' : 'false');
  }
  // HTML-атрибут autofocus на невидимом диалоге перехватывает фокус при
  // загрузке — снимаем его, пока оверлей закрыт (иначе фокус «уходит» в
  // скрытые кнопки и sr-читалки ругаются на aria-hidden + focus).
  const overlay = $('#reset-confirm');
  if (!overlay.classList.contains('open') && overlay.contains(document.activeElement)) {
    document.activeElement.blur();
  }
}

init();
