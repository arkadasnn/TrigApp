// js/app.js — логика TrigApp: навигация, таблицы, окружность, приведение, тренажёр.
// ES-модуль; данные импортируются из ./data.js и НЕ изменяются на месте.
// Палитра берётся только из CSS-переменных css/tokens.css (см. svgPaint()).

import { ANGLES_TABLE, INVERSE_TABLE, REDUCTION_RULES, CORE_FORMULAS } from './data.js';
import { loadProgress, saveProgress, addErrorKey, removeErrorKey, createDefaultProgress } from './storage.js';
import { parseAngleInput, describeAngle, reduceFraction, normalizeUnits } from './circle-angle.js';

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

// ── Хранилище прогресса (js/storage.js) ───────────────────────────────────
// Прогресс тренажёра: { streak, best, errors: [key, ...] }. Чтение/запись —
// из ./storage.js (localStorage под try/catch, валидация на чтении).
// Все обновления идут только через setProgress(): новая копия объекта +
// сразу saveProgress() — мутаций на месте нет.
let progress = loadProgress();

function setProgress(next) {
  progress = next;
  saveProgress(progress);
}

// ── Состояние приложения ─────────────────────────────────────────────────
const state = {
  screen: 'screen-tables',
  angleId: 'pi4',          // текущий угол по умолчанию (π/4)
  customAngle: null,       // { p, q } — сокращённый кастомный угол (q > 0); null = выбран пресет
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
// Защитный фильтр: undefined/null/NaN не должны попадать в DOM-текст (бита-баг
// «π + α · undefined → ?» в тренажёре). Не-строка → пустая строка.
function mathText(node, text) {
  node.textContent = '';
  if (text === undefined || text === null || (typeof text === 'number' && !Number.isFinite(text))) {
    return;
  }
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
// поэтому экранной дуге положительного угла соответствует sweep-flag 0.
// ANGLES_TABLE углы ∈ [0, 2π] — один сегмент (полный оборот = две дуги,
// т.к. SVG-арк из точки в ту же точку вырождается).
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

// Дуга произвольного размаха (для кастомного угла k·π): полный оборот = 360°.
// Размах > 2π разбивается на ПОЛНЫЕ круги (по 360°) + остаток (< 360°);
// точка старта каждого сегмента — (cx + radius, cy) (угол 0), т.к. дуги
// рисуются всегда от оси Ox. Для |размах| = 360°·k остатка нет — только круги.
// angleVal не используется: направление уже задано знаком sweepDeg.
function arcPathSweep(cx, cy, radius, sweepDeg) {
  if (!Number.isFinite(sweepDeg) || Math.abs(sweepDeg) < 1e-9) return '';
  const dir = sweepDeg > 0 ? 0 : 1; // положительный (на экране против часовой) → 0
  const absSweep = Math.abs(sweepDeg);
  const fullTurns = Math.floor((absSweep + 1e-9) / 360);
  const remainder = absSweep - fullTurns * 360; // [0, 360)
  const segments = [];
  for (let i = 0; i < fullTurns; i += 1) {
    // Полный круг: две половины (A-сегмент из точки в ту же точку вырождается).
    segments.push(`M ${cx + radius} ${cy} A ${radius} ${radius} 0 1 ${dir} ${cx - radius} ${cy}`);
    segments.push(`A ${radius} ${radius} 0 1 ${dir} ${cx + radius} ${cy}`);
  }
  if (remainder >= 1e-9) {
    // Конечная точка остатка — в том же направлении, что и дуга:
    // положительный размах → математический угол +remainder,
    // отрицательный → −remainder (экранный поворот по часовой).
    const signedRad = (sweepDeg > 0 ? remainder : -remainder) * PI / 180;
    const ex = cx + radius * Math.cos(signedRad);
    const ey = cy - radius * Math.sin(signedRad);
    const largeArc = remainder > 180 ? 1 : 0;
    segments.push(`M ${cx + radius} ${cy} A ${radius} ${radius} 0 ${largeArc} ${dir} ${ex.toFixed(2)} ${ey.toFixed(2)}`);
  }
  return segments.join(' ');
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

  // Дуга угла (акцент). Для кастомных углов размах может превышать 2π —
  // arcPathSweep() рисует полные круги + остаток (см. выше).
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

  // Метка угла у точки: «7π/3» + бейдж «1 оборот» при |размах| > 360°.
  const angleLabel = svgEl('text', {
    fill: paint.text, 'font-size': 13, 'font-weight': 600, 'text-anchor': 'middle',
  });
  const turnBadge = svgEl('text', {
    fill: paint.textDim, 'font-size': 10.5, 'text-anchor': 'middle',
  });
  svg.append(angleLabel, turnBadge);

  circleParts = { svg, arc, cosLeg, sinLeg, radius, point, angleLabel, turnBadge };
}

// Рендер окружности: пресет (state.angleId) либо кастомный угол k·π
// (state.customAngle = { p, q }, сокращённая дробь). Карточка «Информация об
// угле» и подсказка заполняются в обоих режимах; SVG — точка/радиус/проекции
// по нормализованному углу [0, 2π), дуга — с учётом оборотов и знака.
function renderCircle() {
  if (!circleParts) return;
  const { cx, cy, r } = CIRCLE;
  const { arc, cosLeg, sinLeg, radius, point, angleLabel, turnBadge } = circleParts;
  const custom = state.customAngle;
  const desc = custom ? describeAngle(custom.p, custom.q) : null;

  // Угол для точки/радиуса: нормализованный [0, 2π).
  const theta = desc ? desc.arcInfo.theta : getAngle(state.angleId).value;
  const px = cx + r * Math.cos(theta);
  const py = cy - r * Math.sin(theta);

  // Дуга: пресет — один сегмент от 0; кастом — размах со знаком и оборотами.
  const arcD = desc
    ? arcPathSweep(cx, cy, 26, desc.arcInfo.sweepDeg)
    : arcPath(cx, cy, 26, theta);
  arc.setAttribute('d', arcD || 'M 0 0');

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

  if (desc) {
    renderCustomAngleInfo(desc);
  } else {
    renderPresetAngleInfo(getAngle(state.angleId));
  }

  // Метка угла у точки (кастом) + бейдж оборотов при |размах| > 360°.
  if (desc) {
    const labelPos = pointLabelPos(cx, cy, r, theta);
    angleLabel.setAttribute('x', labelPos.x.toFixed(1));
    angleLabel.setAttribute('y', labelPos.y.toFixed(1));
    angleLabel.textContent = desc.label;
    if (desc.arcInfo.revolutions >= 1) {
      const badgePos = pointLabelPos(cx, cy, r + 26, theta);
      turnBadge.setAttribute('x', badgePos.x.toFixed(1));
      turnBadge.setAttribute('y', badgePos.y.toFixed(1));
      const n = desc.arcInfo.revolutions;
      const word = n === 1 ? 'оборот' : (n >= 2 && n <= 4 ? 'оборота' : 'оборотов');
      turnBadge.textContent = `${n} ${word}`;
    } else {
      turnBadge.textContent = '';
    }
  } else {
    angleLabel.textContent = '';
    turnBadge.textContent = '';
  }

  renderAngleChips();
  markSelectedRow();
}

// Позиция метки у точки на окружности: чуть наружу от радиальной нормали
// (центр → точка), с отступом 18 px; для бейджа оборотов — 30 px.
function pointLabelPos(cx, cy, r, theta) {
  const nx = Math.cos(theta);
  const ny = -Math.sin(theta); // SVG: Oy вниз
  return { x: cx + (r + 18) * nx, y: cy + (r + 18) * ny + 4 };
}

// Карточка «Информация об угле» для пресета (существующее поведение).
function renderPresetAngleInfo(entry) {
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
}

// Карточка «Информация об угле» для кастомного угла (describeAngle).
// Строки уже безопасны (никогда NaN/Infinity/undefined); tg/ctg на осях —
// «не определено». Для нестандартных углов добавляем пометку «≈».
function renderCustomAngleInfo(desc) {
  mathText($('#angle-radians'), desc.label);
  const degText = Number.isFinite(desc.degrees)
    ? `${approx(desc.degrees)}\u00b0`
    : '—';
  $('#angle-degrees').textContent = degText;
  $('#angle-quadrant').textContent =
    desc.quadrant === 'axis' ? 'на оси'
      : desc.quadrant ? `${desc.quadrant}-я четверть`
        : '—';
  mathText($('#angle-sin'), desc.sin);
  mathText($('#angle-cos'), desc.cos);
  mathText($('#angle-tan'), desc.tan);
  mathText($('#angle-cot'), desc.cot);

  const hintParts = [];
  if (desc.quadrant === 'axis') {
    hintParts.push(`Угол ${desc.label} лежит на оси — не принадлежит ни одной четверти.`);
  } else if (desc.quadrant) {
    hintParts.push(`Конечная сторона в ${desc.quadrant}-й четверти.`);
  }
  if (desc.turns !== 0) {
    const n = Math.abs(desc.turns);
    const word = n === 1 ? 'оборот' : (n >= 2 && n <= 4 ? 'оборота' : 'оборотов');
    hintParts.push(`${desc.direction === 'negative' ? 'По часовой' : 'Против часовой'}: ${n} ${word} + остаток.`);
  }
  if (!desc.exact) {
    hintParts.push('Приближённые значения помечены «≈».');
  }
  mathText($('#quadrant-hint'), hintParts.join(' ') || '—');
}

// Чипы углов: стандартные + 4 неточных + чип «Свой угол». Выбранный получает
// .selected. При активном кастомном угле подсвечиваем чип «Свой угол» и
// пресет, совпадающий с нормализованным кастомным углом (например, −5π/4 ≡ 3π/4).
function renderAngleChips() {
  const row = $('#angle-chips');
  row.textContent = '';
  const custom = state.customAngle;
  const customDesc = custom ? describeAngle(custom.p, custom.q) : null;
  // Ключ совпадения с пресетом: НОРМАЛИЗОВАННАЯ дробь кастомного угла
  // (мод 2π): −5π/4 → 3π/4, 7π/3 → π/3 — подсвечиваем совпадающий пресет.
  let matchKey = null;
  if (customDesc && customDesc.valid) {
    const norm = normalizeUnits(customDesc.p, customDesc.q);
    if (norm) matchKey = `${norm.p}/${norm.q}`;
  }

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
    const isMatch = !custom && id === state.angleId;
    const isCustomMatch = !!matchKey && entry.den > 0 &&
      `${entry.num % (2 * entry.den)}/${entry.den}` === matchKey;
    chip.classList.toggle('selected', isMatch || isCustomMatch);
    chip.setAttribute('aria-pressed', isMatch || isCustomMatch ? 'true' : 'false');
    chip.addEventListener('click', () => selectAngle(id));
    row.append(chip);
  }

  // Чип «Свой угол» — активен, когда кастомный угол задан.
  const customChip = el('button', 'chip');
  customChip.textContent = 'Свой угол';
  customChip.type = 'button';
  customChip.dataset.angleId = 'custom';
  customChip.classList.toggle('selected', !!custom);
  customChip.setAttribute('aria-pressed', custom ? 'true' : 'false');
  customChip.addEventListener('click', focusCustomAngleInput);
  row.append(customChip);
}

function markSelectedRow() {
  for (const row of $$('#angles-table-body tr')) {
    row.classList.toggle('selected', row.dataset.angleId === state.angleId);
  }
}

// Выбор пресета: сбрасывает кастомный угол и синхронизирует поля ввода.
function selectAngle(id) {
  state.angleId = id;
  state.customAngle = null;
  syncCustomInputs();
  renderCircle();
}

// ── Кастомный угол k·π: состояние и поля ввода ─────────────────────────────
// Поля: p (числитель), q (знаменатель, по умолчанию 1) и «дробь целиком»
// (angle-frac: «3/4», «−5π/6», «2», «0»). Приоритет — у поля «дробь целиком»,
// если оно непустое. Любое изменение → живая попытка применения; ошибка
// (пустой ввод, q = 0, не-дробь) показывается дружелюбным сообщением, угол не меняется.

const CUSTOM_INPUT_MESSAGES = {
  empty: 'Введите число или дробь, например 3/4 или −5π/6.',
  'zero-denominator': 'Знаменатель не может быть 0.',
  invalid: 'Не удалось распознать угол. Примеры: 2, −3, 3/4, −5π/6, π/3.',
};

function customInputs() {
  return {
    p: $('#angle-p'),
    q: $('#angle-q'),
    frac: $('#angle-frac'),
    error: $('#angle-error'),
    summary: $('#custom-angle-summary'),
  };
}

// Убрать ошибку/подсветку с полей.
function clearCustomError() {
  const { p, q, frac, error } = customInputs();
  for (const input of [p, q, frac]) input.classList.remove('invalid');
  error.hidden = true;
  error.textContent = '';
}

// Синхронизировать поля с текущим состоянием (после выбора пресета/сброса).
function syncCustomInputs() {
  const { p, q, frac } = customInputs();
  const custom = state.customAngle;
  if (custom) {
    p.value = String(custom.p);
    q.value = String(custom.q);
  } else {
    p.value = '';
    q.value = '1';
  }
  frac.value = '';
  clearCustomError();
}

// Показать ошибку на полях ввода.
// field — поле, в которое реально напечатали (подсвечиваем только его);
// без field эвристика: zero-denominator → знаменатель, иначе p и дробь.
function showCustomError(reason, field) {
  const { p, q, frac, error } = customInputs();
  const text = CUSTOM_INPUT_MESSAGES[reason] || CUSTOM_INPUT_MESSAGES.invalid;
  error.textContent = text;
  error.hidden = false;
  if (field) {
    field.classList.add('invalid');
    return;
  }
  if (reason === 'zero-denominator') q.classList.add('invalid');
  else {
    p.classList.add('invalid');
    frac.classList.add('invalid');
  }
}

// Живое применение: читает поля, парсит, обновляет state.customAngle и рендер.
function applyCustomAngle() {
  const { p, q, frac } = customInputs();
  const fracText = frac.value.trim();
  let parsed;
  if (fracText) {
    parsed = parseAngleInput(fracText);
    if (!parsed.ok) {
      showCustomError(parsed.reason, frac);
      return;
    }
  } else {
    const pText = p.value.trim();
    const qText = q.value.trim();
    // Пустой числитель = 0; пустой знаменатель = 1 (placeholder).
    const pNorm = pText === '' ? '0' : pText;
    const qNorm = qText === '' ? '1' : qText;
    // Отдельное поле q — это ЗНАМЕНАТЕЛЬ: принимается только целое число,
    // «0» (включая «+0»/«-0»/«00») — всегда ошибка, даже если
    // parseAngleInput трактует «0» как валидное целое число.
    const qDigits = qNorm.replace(/^[+-]/, '');
    if (!/^\d+$/.test(qDigits) || /^0+$/.test(qDigits)) {
      showCustomError(/^\d+$/.test(qDigits) ? 'zero-denominator' : 'invalid', q);
      return;
    }
    const pRes = parseAngleInput(pNorm);
    const qRes = parseAngleInput(qNorm);
    if (!pRes.ok || !qRes.ok) {
      showCustomError(!pRes.ok ? pRes.reason : qRes.reason, !pRes.ok ? p : q);
      return;
    }
    parsed = { ok: true, p: pRes.p, q: qRes.q };
  }

  clearCustomError();
  const reduced = reduceFraction(parsed.p, parsed.q);
  if (!reduced) {
    showCustomError(parsed.q === 0 ? 'zero-denominator' : 'invalid');
    return;
  }
  state.customAngle = reduced;
  renderCircle();
  updateCustomSummary(reduced);
}

// Живая строка-резюме под полями: «7π/3 = 420° = 1 оборот + 60° (π/3)».
function updateCustomSummary(custom) {
  const { summary } = customInputs();
  const desc = describeAngle(custom.p, custom.q);
  if (!desc.valid) {
    summary.textContent = '';
    return;
  }
  const parts = [`${desc.label} = ${approx(desc.degrees)}\u00b0`];
  if (desc.turns !== 0) {
    const n = Math.abs(desc.turns);
    const word = n === 1 ? 'оборот' : (n >= 2 && n <= 4 ? 'оборота' : 'оборотов');
    parts.push(`= ${n} ${word} + ${desc.normLabel}`);
  } else if (desc.normLabel !== desc.label) {
    parts.push(`= ${desc.normLabel}`);
  }
  summary.textContent = parts.join(' ');
}

// Фокус на поле «дробь целиком» (чип «Свой угол»).
function focusCustomAngleInput() {
  const { frac } = customInputs();
  frac.focus();
  frac.select();
}

// Инициализация полей кастомного угла: живые input-события + кнопка сброса.
function initCustomAngleControls() {
  const { p, q, frac } = customInputs();
  for (const input of [p, q, frac]) {
    input.addEventListener('input', () => applyCustomAngle());
  }
  // Enter в полях — то же применение (без перезагрузки страницы).
  for (const input of [p, q, frac]) {
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        applyCustomAngle();
      }
    });
  }
  $('#angle-reset').addEventListener('click', () => {
    const { p: pInput, q: qInput, frac: fracInput } = customInputs();
    pInput.value = '';
    qInput.value = '1';
    fracInput.value = '';
    clearCustomError();
    // «Сброс / 0» — кастомный угол становится 0.
    state.customAngle = { p: 0, q: 1 };
    renderCircle();
    updateCustomSummary({ p: 0, q: 1 });
  });
  syncCustomInputs();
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
    // Повреждённое правило (невалидный func/baseAngle/resultExpr) не рендерим:
    // лучше пропустить строку, чем показать «undefined» в шпаргалке.
    if (!isValidRule(rule)) continue;
    const name = funcName(rule.func); // гарантированно строка

    const row = el('div', 'rule-row');
    // Естественная запись «f(угол)» вместо «угол · f» (ложное умножение).
    // mathText: дроби в baseAngle (3π/2) верстаются как .frac.
    const base = el('span', 'rule-base');
    mathText(base, `${name}(${rule.baseAngle})`);
    row.append(base);

    const sign = el('span', 'rule-sign', rule.signRule === '+' ? '+' : '\u2212');
    if (rule.signRule === '+') sign.classList.add('positive');
    else if (rule.signRule === '-') sign.classList.add('negative');
    row.append(sign);

    const result = el('span', 'rule-result');
    mathText(result, rule.resultExpr);
    row.append(result);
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
// Отображаемые имена функций. Ключи покрывают ДВЕ схемы именования проекта:
// ключи таблицы (sin/cos/tan/cot — ANGLES_TABLE) и ключи правил приведения
// (sin/cos/tg/ctg — REDUCTION_RULES). Раньше здесь были только ключи таблицы,
// из-за чего FUNC_NAMES['tg'] и FUNC_NAMES['ctg'] давали undefined в вопросе
// («π + α · undefined → ?»). Неизвестный ключ должен возвращать null, а не
// undefined — см. funcName().
const FUNC_NAMES = {
  sin: 'sin', cos: 'cos', tan: 'tg', cot: 'ctg',
  tg: 'tg', ctg: 'ctg',
};
const QUADRANT_WORDS = ['I', 'II', 'III', 'IV'];

// Безопасное отображаемое имя функции: unknown/missing ключ → null (никогда
// не undefined). Вызывающий код обязан проверить результат и не пускать null
// в вопрос/варианты/пояснение.
function funcName(key) {
  return typeof key === 'string' && Object.prototype.hasOwnProperty.call(FUNC_NAMES, key)
    ? FUNC_NAMES[key]
    : null;
}

// Правило приведения пригодно для отображения/квиза, если: id — строка,
// func — известная функция, baseAngle/resultExpr — непустые строки.
// Повреждённое правило (устаревший ключ ошибки, правка данных) не должно
// попадать в UI — вызывающий код заменяет его или пропускает.
function isValidRule(rule) {
  return !!rule
    && typeof rule.id === 'string' && rule.id.length > 0
    && funcName(rule.func) !== null
    && typeof rule.baseAngle === 'string' && rule.baseAngle.length > 0
    && typeof rule.resultExpr === 'string' && rule.resultExpr.length > 0;
}

// Углы, пригодные для квиза по таблице: только standard ( точные значения).
const QUIZ_ANGLES = ANGLES_TABLE.filter((e) => e.kind === 'standard');

// Все уникальные точные значения функций среди стандартных углов (для
// генерации «правдоподобных» неверных вариантов — берём соседние значения).
// В пул попадают только непустые строки: null (асимптота) и повреждённые
// значения (undefined/числа) не должны попадать в варианты ответа.
const ALL_VALUES = (() => {
  const set = new Set();
  for (const entry of QUIZ_ANGLES) {
    for (const key of FUNC_KEYS) {
      if (typeof entry[key] === 'string' && entry[key].length > 0) set.add(entry[key]);
    }
  }
  return Array.from(set);
})();

// Собрать 4 уникальных варианта ответа: правильный + 3 «правдоподобных»
// неверных из пула candidates (резерв — reserve). Пулы не мутируются:
// shuffle/filter работают с копиями. Если уникальных строк не хватает
// (< 4 во всех пулах), возвращается меньше 4 — вызывающий код это учитывает.
// Не-строковые значения (undefined/null/числа из битых данных) отсеиваются:
// в вариантах ответа остаются только непустые строки.
function buildOptions(correct, candidates, reserve = []) {
  const isText = (v) => typeof v === 'string' && v.length > 0;
  const options = isText(correct) ? [correct] : [];
  const seen = new Set(options);
  for (const source of [candidates, reserve]) {
    for (const value of shuffle(Array.isArray(source) ? source : [])) {
      if (options.length >= 4) break;
      if (isText(value) && !seen.has(value)) {
        seen.add(value);
        options.push(value);
      }
    }
    if (options.length >= 4) break;
  }
  return shuffle(options);
}

// Текст ответа табличного вопроса: точная строка, «—» для асимптоты (null)
// или «— (не определено)» для отсутствующего значения (undefined — битые
// данные). undefined не должен протекать в вопрос/варианты/пояснение.
function tableAnswerText(value) {
  if (value === null) return '\u2014 (\u043d\u0435 \u043e\u043f\u0440\u0435\u0434\u0435\u043b\u0435\u043d\u043e)';
  if (value === undefined) return '\u2014 (\u043d\u0435 \u043e\u043f\u0440\u0435\u0434\u0435\u043b\u0435\u043d\u043e)';
  return value;
}

// Вопрос «чему равно f(угол)?» с 4 вариантами из реальных значений таблицы.
function makeTableQuestion() {
  const entry = pick(QUIZ_ANGLES);
  const key = pick(FUNC_KEYS);
  const name = funcName(key);
  if (!name) return null; // ключ функции не из FUNC_NAMES — вопрос не строим
  const answer = entry[key];
  const display = tableAnswerText(answer);
  const options = buildOptions(display, ALL_VALUES);
  const quadrantText = entry.quadrant === 'axis'
    ? '\u043e\u0441\u044c'
    : `${QUADRANT_WORDS[entry.quadrant - 1]} \u0447\u0435\u0442\u0432\u0435\u0440\u0442\u044c`;
  return {
    question: `${name}(${entry.label}) = ?`,
    options,
    correctIndex: options.indexOf(display),
    explanation: `${entry.label} (${entry.deg}\u00b0) \u2014 ${quadrantText}; ${name} = ${display}.`,
    errorKey: `table:${entry.id}:${key}`,
  };
}

// Вопрос «какой угол имеет значение f = V?» — вариант ответа: угол из таблицы.
function makeReverseTableQuestion() {
  const entry = pick(QUIZ_ANGLES);
  const key = pick(FUNC_KEYS);
  const name = funcName(key);
  if (!name) return null;
  const value = entry[key];
  if (value === null || value === undefined) return makeTableQuestion();
  const labels = QUIZ_ANGLES.filter((e) => e.id !== entry.id).map((e) => e.label);
  const options = buildOptions(entry.label, labels);
  return {
    question: `${name}(\u03b1) = ${value}. \u041d\u0430\u0439\u0434\u0438 \u043e\u0434\u0438\u043d \u0438\u0437 \u0432\u043e\u0437\u043c\u043e\u0436\u043d\u044b\u0445 \u0443\u0433\u043b\u043e\u0432 \u03b1.`,
    options,
    correctIndex: options.indexOf(entry.label),
    explanation: `${name}(${entry.label}) = ${value} (${entry.deg}\u00b0).`,
    errorKey: `table-rev:${entry.id}:${key}`,
  };
}

// Вопрос по обратной функции: значение -> угол (arcsin/arccos).
// inverseName — имя из INVERSE_TABLE; невалидное имя → null (вопрос не
// строим, ключ ошибки не восстановим).
function makeInverseQuestion(inverseName) {
  const name = inverseName || pick(['arcsin', 'arccos']);
  const data = INVERSE_TABLE[name];
  if (!data || !Array.isArray(data.values) || !data.values.length) return null;
  const row = pick(data.values);
  if (!row || typeof row.xLabel !== 'string' || typeof row.yLabel !== 'string') return null;
  const labels = data.values
    .filter((v) => v && v.yLabel !== row.yLabel && typeof v.yLabel === 'string')
    .map((v) => v.yLabel);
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
// Формат вопроса — естественная тригонометрическая запись «f(угол) = ?»
// (например «cos(π/2 − α) = ?»); раньше здесь было «угол · f → ?» с ложной
// точкой-умножением между аргументом и функцией («π/2 − α · cos → ?»).
// Неверные варианты — результаты других правил той же функции (тоже уником,
// поэтому дедупликация в buildOptions гарантированно даёт 4 варианта).
// Повреждённые правила (невалидный func/baseAngle/resultExpr) не используются:
// при явном ruleId возвращается null, при случайном выборе правило фильтруется.
function makeReductionQuestion(ruleId) {
  const validRules = REDUCTION_RULES.filter(isValidRule);
  let rule;
  if (ruleId) {
    const found = REDUCTION_RULES.find((r) => r.id === ruleId);
    if (!isValidRule(found)) return null; // устаревший/повреждённый ключ ошибки
    rule = found;
  } else {
    if (!validRules.length) return null; // в данных нет ни одного годного правила
    rule = pick(validRules);
  }
  const name = funcName(rule.func); // гарантированно строка (isValidRule выше)
  const sameFuncExprs = validRules
    .filter((r) => r.func === rule.func && r.id !== rule.id)
    .map((r) => r.resultExpr);
  const otherExprs = validRules
    .filter((r) => r.id !== rule.id)
    .map((r) => r.resultExpr);
  const options = buildOptions(rule.resultExpr, sameFuncExprs, otherExprs);
  return {
    question: `${name}(${rule.baseAngle}) = ?`,
    options,
    correctIndex: options.indexOf(rule.resultExpr),
    explanation: `${name}(${rule.baseAngle}) = ${rule.resultExpr}. ${typeof rule.shortExplanation === 'string' ? rule.shortExplanation : ''}`,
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
  if (typeof key !== 'string') return null;
  const [kind, ...rest] = key.split(':');
  if (kind === 'table' || kind === 'table-rev') {
    const [id, funcKey] = rest;
    const entry = QUIZ_ANGLES.find((e) => e.id === id);
    if (!entry || !FUNC_KEYS.includes(funcKey)) return null;
    return kind === 'table' ? makeTableQuestionFor(entry, funcKey) : makeReverseTableQuestionFor(entry, funcKey);
  }
  if (kind === 'inverse') {
    const [inverseKey] = rest;
    if (typeof inverseKey !== 'string'
      || !Object.prototype.hasOwnProperty.call(INVERSE_TABLE, inverseKey)) return null;
    return makeInverseQuestion(inverseKey);
  }
  if (kind === 'reduction') {
    const rule = REDUCTION_RULES.find((r) => r.id === rest.join(':'));
    if (!rule) return null;
    // makeReductionQuestion вернёт null, если правило найдено, но повреждено.
    return makeReductionQuestion(rule.id);
  }
  return null;
}

// Версии табличных вопросов для конкретного угла/функции (восстановление
// ошибки). Логика полностью совпадает с makeTable/makeReverseTable.
function makeTableQuestionFor(entry, key) {
  const name = funcName(key);
  if (!name) return null; // ключ не из FUNC_NAMES — вопрос не строим
  const display = tableAnswerText(entry[key]);
  const options = buildOptions(display, ALL_VALUES);
  return {
    question: `${name}(${entry.label}) = ?`,
    options,
    correctIndex: options.indexOf(display),
    explanation: `${entry.label} (${entry.deg}\u00b0): ${name} = ${display}.`,
    errorKey: `table:${entry.id}:${key}`,
  };
}

function makeReverseTableQuestionFor(entry, key) {
  const name = funcName(key);
  if (!name) return null;
  const value = entry[key];
  if (value === null || value === undefined) return makeTableQuestionFor(entry, key);
  const labels = QUIZ_ANGLES.filter((e) => e.id !== entry.id).map((e) => e.label);
  const options = buildOptions(entry.label, labels);
  return {
    question: `${name}(\u03b1) = ${value}. \u041d\u0430\u0439\u0434\u0438 \u043e\u0434\u0438\u043d \u0438\u0437 \u0432\u043e\u0437\u043c\u043e\u0436\u043d\u044b\u0445 \u0443\u0433\u043b\u043e\u0432 \u03b1.`,
    options,
    correctIndex: options.indexOf(entry.label),
    explanation: `${name}(${entry.label}) = ${value} (${entry.deg}\u00b0).`,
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
    // Пустое состояние. В режиме «ошибки» это «чистый лист»; в остальных
    // режимах null возможен только при повреждённых данных — показываем
    // нейтральный текст вместо ошибок-специфичного.
    if (state.trainerMode === 'errors') {
      questionEl.textContent = 'Ошибок нет — чистый лист!';
      explanationEl.textContent = 'Выберите другой режим или порешайте в «Смешанном».';
    } else {
      questionEl.textContent = 'Не удалось построить вопрос.';
      explanationEl.textContent = 'Выберите другой режим.';
    }
    optionsEl.textContent = '';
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
  let next;
  if (correct) {
    const streak = progress.streak + 1;
    next = { ...progress, streak, best: Math.max(progress.best, streak) };
    prefix = 'Верно!';
    // Если ответ был в режиме «ошибки» и он верный — убираем ключ из ошибок.
    if (state.trainerMode === 'errors' && quiz.errorKey) {
      next = removeErrorKey(next, quiz.errorKey);
    }
  } else {
    next = { ...progress, streak: 0 };
    prefix = 'Неверно.';
    if (quiz.errorKey) {
      // addErrorKey сам дедуплицирует ключи и фильтрует не-строки.
      next = addErrorKey(next, quiz.errorKey);
    }
  }

  setProgress(next);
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
    // Сброс — новая копия дефолтного прогресса (createDefaultProgress из
    // storage.js); setProgress сразу пишет её в localStorage.
    setProgress(createDefaultProgress());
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
  initCustomAngleControls();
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
