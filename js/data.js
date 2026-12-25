// js/data.js — TrigApp статические данные (справочные таблицы, приведение, формулы).
// Чистый ES-модуль без внешних зависимостей. Все значения проверены по
// единичной окружности: знаки четвертей и точные значения сверены вручную.

const PI = Math.PI;

/**
 * Описание записи ANGLES_TABLE:
 *  - id             уникальный строковый ключ
 *  - value          значение угла в радианах (число)
 *  - num / den      числитель и знаменатель вида n*pi/d (для вёрстки дроби)
 *  - label          человекочитаемая строка угла
 *  - deg            градусная мера
 *  - quadrant       1..4 или 'axis'
 *  - sin/cos/tan/cot точные строки или null (undefined/асимптота)
 *  - sinNum/cosNum  приближённые числа (только для неточных углов)
 *  - kind           'standard' | 'alias' | 'extended' | 'nonstandard'
 *  - aliasOf/reducedTo/isAlias/isExtended/isNonStandard/exactAvailable — флаги
 */

export const ANGLES_TABLE = [
  // ── Стандартные углы единичной окружности ────────────────────────────
  {
    id: 'zero', kind: 'standard', num: 0, den: 1, value: 0, label: '0',
    deg: 0, quadrant: 'axis',
    sin: '0', cos: '1', tan: '0', cot: null,
  },
  {
    id: 'pi6', kind: 'standard', num: 1, den: 6, value: PI / 6, label: '\u03c0/6',
    deg: 30, quadrant: 1,
    sin: '1/2', cos: '\u221a3/2', tan: '\u221a3/3', cot: '\u221a3',
  },
  {
    id: 'pi4', kind: 'standard', num: 1, den: 4, value: PI / 4, label: '\u03c0/4',
    deg: 45, quadrant: 1,
    sin: '\u221a2/2', cos: '\u221a2/2', tan: '1', cot: '1',
  },
  {
    id: 'pi3', kind: 'standard', num: 1, den: 3, value: PI / 3, label: '\u03c0/3',
    deg: 60, quadrant: 1,
    sin: '\u221a3/2', cos: '1/2', tan: '\u221a3', cot: '\u221a3/3',
  },
  {
    id: 'pi2', kind: 'standard', num: 1, den: 2, value: PI / 2, label: '\u03c0/2',
    deg: 90, quadrant: 'axis',
    sin: '1', cos: '0', tan: null, cot: '0',
  },
  {
    id: '2pi3', kind: 'standard', num: 2, den: 3, value: (2 * PI) / 3, label: '2\u03c0/3',
    deg: 120, quadrant: 2,
    sin: '\u221a3/2', cos: '-1/2', tan: '-\u221a3', cot: '-\u221a3/3',
  },
  {
    id: '3pi4', kind: 'standard', num: 3, den: 4, value: (3 * PI) / 4, label: '3\u03c0/4',
    deg: 135, quadrant: 2,
    sin: '\u221a2/2', cos: '-\u221a2/2', tan: '-1', cot: '-1',
  },
  {
    id: '5pi6', kind: 'standard', num: 5, den: 6, value: (5 * PI) / 6, label: '5\u03c0/6',
    deg: 150, quadrant: 2,
    sin: '1/2', cos: '-\u221a3/2', tan: '-\u221a3/3', cot: '-\u221a3',
  },
  {
    id: 'pi', kind: 'standard', num: 1, den: 1, value: PI, label: '\u03c0',
    deg: 180, quadrant: 'axis',
    sin: '0', cos: '-1', tan: '0', cot: null,
  },
  {
    id: '7pi6', kind: 'standard', num: 7, den: 6, value: (7 * PI) / 6, label: '7\u03c0/6',
    deg: 210, quadrant: 3,
    sin: '-1/2', cos: '-\u221a3/2', tan: '\u221a3/3', cot: '\u221a3',
  },
  {
    id: '5pi4', kind: 'standard', num: 5, den: 4, value: (5 * PI) / 4, label: '5\u03c0/4',
    deg: 225, quadrant: 3,
    sin: '-\u221a2/2', cos: '-\u221a2/2', tan: '1', cot: '1',
  },
  {
    id: '4pi3', kind: 'standard', num: 4, den: 3, value: (4 * PI) / 3, label: '4\u03c0/3',
    deg: 240, quadrant: 3,
    sin: '-\u221a3/2', cos: '-1/2', tan: '\u221a3', cot: '\u221a3/3',
  },
  {
    id: '3pi2', kind: 'standard', num: 3, den: 2, value: (3 * PI) / 2, label: '3\u03c0/2',
    deg: 270, quadrant: 'axis',
    sin: '-1', cos: '0', tan: null, cot: '0',
  },
  {
    id: '5pi3', kind: 'standard', num: 5, den: 3, value: (5 * PI) / 3, label: '5\u03c0/3',
    deg: 300, quadrant: 4,
    sin: '-\u221a3/2', cos: '1/2', tan: '-\u221a3', cot: '-\u221a3/3',
  },
  {
    id: '7pi4', kind: 'standard', num: 7, den: 4, value: (7 * PI) / 4, label: '7\u03c0/4',
    deg: 315, quadrant: 4,
    sin: '-\u221a2/2', cos: '\u221a2/2', tan: '-1', cot: '-1',
  },
  {
    id: '11pi6', kind: 'standard', num: 11, den: 6, value: (11 * PI) / 6, label: '11\u03c0/6',
    deg: 330, quadrant: 4,
    sin: '-1/2', cos: '\u221a3/2', tan: '-\u221a3/3', cot: '-\u221a3',
  },
  {
    id: '2pi', kind: 'standard', num: 2, den: 1, value: 2 * PI, label: '2\u03c0',
    deg: 360, quadrant: 'axis',
    sin: '0', cos: '1', tan: '0', cot: null,
  },
];

// ── Неприведённые углы-дублёры (выглядят «неполно», но равны стандартным) ──
const ALIASES = [
  { id: '2pi6', num: 2, den: 6, aliasOf: 'pi3' },
  { id: '3pi6', num: 3, den: 6, aliasOf: 'pi2' },
  { id: '4pi6', num: 4, den: 6, aliasOf: '2pi3' },
  { id: '6pi6', num: 6, den: 6, aliasOf: 'pi' },
  { id: '8pi6', num: 8, den: 6, aliasOf: '4pi3' },
  { id: '9pi6', num: 9, den: 6, aliasOf: '3pi2' },
  { id: '10pi6', num: 10, den: 6, aliasOf: '5pi3' },
  { id: '12pi6', num: 12, den: 6, aliasOf: '2pi' },
];
for (const a of ALIASES) {
  const target = ANGLES_TABLE.find((e) => e.id === a.aliasOf);
  ANGLES_TABLE.push({
    id: a.id, kind: 'alias', isAlias: true, aliasOf: a.aliasOf,
    num: a.num, den: a.den, value: (a.num * PI) / a.den,
    label: `${a.num === 1 ? '' : a.num}\u03c0/${a.den}`,
    deg: target.deg, quadrant: target.quadrant,
    sin: target.sin, cos: target.cos, tan: target.tan, cot: target.cot,
  });
}
// ── Отрицательные и «лишние обороты» (сводятся к стандартным) ──────────
const EXTENDED = [
  // Отрицательные: значение −x сводится к положительному x (чётность/период).
  { id: 'neg-pi6', num: -1, den: 6, reducedTo: 'pi6', deg: -30 },
  { id: 'neg-pi4', num: -1, den: 4, reducedTo: 'pi4', deg: -45 },
  { id: 'neg-pi3', num: -1, den: 3, reducedTo: 'pi3', deg: -60 },
  { id: 'neg-pi2', num: -1, den: 2, reducedTo: 'pi2', deg: -90 },
  { id: 'neg-pi', num: -1, den: 1, reducedTo: 'pi', deg: -180 },
  // Лишние обороты (> 2π): вычитаем 2π и получаем стандартный угол.
  { id: '15pi4', num: 15, den: 4, reducedTo: '7pi4', deg: 675 },  // 15π/4 − 2π = 7π/4
  { id: '13pi6', num: 13, den: 6, reducedTo: 'pi6', deg: 390 },   // 13π/6 − 2π = π/6
  { id: '17pi6', num: 17, den: 6, reducedTo: '5pi6', deg: 510 },  // 17π/6 − 2π = 5π/6
];
// Знак для отрицательных углов: sin/tg/ctg — нечётные (знак меняется),
// cos — чётная (знак сохраняется). Для «лишних оборотов» (> 2π) значения
// совпадают со значениями свёрнутого угла.
function flipSign(s) {
  if (s === null || s === '0') return s;
  return s.startsWith('-') ? s.slice(1) : `-${s}`;
}
// Четверть конечной стороны для отрицательных углов: −α симметрично α
// относительно оси Ox (I↔IV, II↔III); координатные оси остаются 'axis'.
const NEG_QUADRANT = { 1: 4, 2: 3, 3: 2, 4: 1, axis: 'axis' };
for (const e of EXTENDED) {
  const target = ANGLES_TABLE.find((x) => x.id === e.reducedTo);
  const neg = e.num < 0;
  ANGLES_TABLE.push({
    id: e.id, kind: 'extended', isExtended: true, reducedTo: e.reducedTo,
    num: e.num, den: e.den, value: (e.num * PI) / e.den,
    label: `${neg ? '\u2212' : ''}${Math.abs(e.num) === 1 ? '' : Math.abs(e.num)}\u03c0${e.den === 1 ? '' : `/${e.den}`}`,
    deg: e.deg, quadrant: neg ? NEG_QUADRANT[target.quadrant] : target.quadrant,
    sin: neg ? flipSign(target.sin) : target.sin,
    cos: target.cos,
    tan: neg ? flipSign(target.tan) : target.tan,
    cot: neg ? flipSign(target.cot) : target.cot,
  });
}
// ── Неточные (тренажёрные) углы: только приближённые числа, без фиктивных строк с радикалами ──
const NONSTANDARD = [
  {
    id: '5pi9', num: 5, den: 9, deg: 100, quadrant: 2,
    reductionHint: 'Симметрия относительно \u03c0/2: sin(5\u03c0/9) = sin(4\u03c0/9), cos(5\u03c0/9) = \u2212cos(4\u03c0/9).',
    sinNum: Math.sin((5 * PI) / 9), cosNum: Math.cos((5 * PI) / 9),
  },
  {
    id: '4pi9', num: 4, den: 9, deg: 80, quadrant: 1,
    reductionHint: 'Не сводится к табличному углу; I четверть — обе функции положительны, 0 < sin < 1 и 0 < cos < 1.',
    sinNum: Math.sin((4 * PI) / 9), cosNum: Math.cos((4 * PI) / 9),
  },
  {
    id: '7pi9', num: 7, den: 9, deg: 140, quadrant: 2,
    reductionHint: 'Дополнение до \u03c0: sin(7\u03c0/9) = sin(2\u03c0/9), cos(7\u03c0/9) = \u2212cos(2\u03c0/9).',
    sinNum: Math.sin((7 * PI) / 9), cosNum: Math.cos((7 * PI) / 9),
  },
  {
    id: '10pi9', num: 10, den: 9, deg: 200, quadrant: 3,
    reductionHint: 'Дополнение до \u03c0: sin(10\u03c0/9) = \u2212sin(\u03c0/9), cos(10\u03c0/9) = \u2212cos(\u03c0/9); III четверть — оба отрицательны.',
    sinNum: Math.sin((10 * PI) / 9), cosNum: Math.cos((10 * PI) / 9),
  },
];
for (const n of NONSTANDARD) {
  ANGLES_TABLE.push({
    id: n.id, kind: 'nonstandard', isNonStandard: true, exactAvailable: false,
    num: n.num, den: n.den, value: (n.num * PI) / n.den,
    label: `${n.num === 1 ? '' : n.num}\u03c0/${n.den}`,
    deg: n.deg, quadrant: n.quadrant,
    reductionHint: n.reductionHint,
    sinNum: n.sinNum, cosNum: n.cosNum,
  });
}
// ── Обратные тригонометрические функции (таблица) ──────────────────────
export const INVERSE_TABLE = {
  arcsin: {
    domain: '[\u2212\u03c0/2; \u03c0/2]',
    domainNote: '[\u2212\u03c0/2; \u03c0/2] — область значений арксинуса',
    // x: значение функции -> y: аргумент (угол).
    values: [
      { x: -1, xLabel: '\u22121', y: -PI / 2, yLabel: '\u2212\u03c0/2', deg: -90 },
      { x: '\u2212\u221a3/2', xLabel: '\u2212\u221a3/2', xNum: -Math.sqrt(3) / 2, y: -(PI / 3), yLabel: '\u2212\u03c0/3', deg: -60 },
      { x: '\u2212\u221a2/2', xLabel: '\u2212\u221a2/2', xNum: -Math.SQRT2 / 2, y: -(PI / 4), yLabel: '\u2212\u03c0/4', deg: -45 },
      { x: '-1/2', xLabel: '\u22121/2', xNum: -0.5, y: -(PI / 6), yLabel: '\u2212\u03c0/6', deg: -30 },
      { x: 0, xLabel: '0', xNum: 0, y: 0, yLabel: '0', deg: 0 },
      { x: '1/2', xLabel: '1/2', xNum: 0.5, y: PI / 6, yLabel: '\u03c0/6', deg: 30 },
      { x: '\u221a2/2', xLabel: '\u221a2/2', xNum: Math.SQRT2 / 2, y: PI / 4, yLabel: '\u03c0/4', deg: 45 },
      { x: '\u221a3/2', xLabel: '\u221a3/2', xNum: Math.sqrt(3) / 2, y: PI / 3, yLabel: '\u03c0/3', deg: 60 },
      { x: 1, xLabel: '1', y: PI / 2, yLabel: '\u03c0/2', deg: 90 },
    ],
  },
  arccos: {
    domain: '[0; \u03c0]',
    domainNote: '[0; \u03c0] — область значений арккосинуса',
    values: [
      { x: -1, xLabel: '\u22121', y: PI, yLabel: '\u03c0', deg: 180 },
      { x: '\u2212\u221a3/2', xLabel: '\u2212\u221a3/2', xNum: -Math.sqrt(3) / 2, y: (5 * PI) / 6, yLabel: '5\u03c0/6', deg: 150 },
      { x: '\u2212\u221a2/2', xLabel: '\u2212\u221a2/2', xNum: -Math.SQRT2 / 2, y: (3 * PI) / 4, yLabel: '3\u03c0/4', deg: 135 },
      { x: '-1/2', xLabel: '\u22121/2', xNum: -0.5, y: (2 * PI) / 3, yLabel: '2\u03c0/3', deg: 120 },
      { x: 0, xLabel: '0', xNum: 0, y: PI / 2, yLabel: '\u03c0/2', deg: 90 },
      { x: '1/2', xLabel: '1/2', xNum: 0.5, y: PI / 3, yLabel: '\u03c0/3', deg: 60 },
      { x: '\u221a2/2', xLabel: '\u221a2/2', xNum: Math.SQRT2 / 2, y: PI / 4, yLabel: '\u03c0/4', deg: 45 },
      { x: '\u221a3/2', xLabel: '\u221a3/2', xNum: Math.sqrt(3) / 2, y: PI / 6, yLabel: '\u03c0/6', deg: 30 },
      { x: 1, xLabel: '1', y: 0, yLabel: '0', deg: 0 },
    ],
  },
};
// ── Формулы приведения (шпаргалка «Знак — Смена функции») ──────────────
// Правило: результат — та же функция или кофункция со знаком исходной
// функции в соответствующей четверти. α — произвольный угол (для α ∈ (0; π/2)
// действуют классические школьные формулы).
function rule(id, baseAngle, func, signRule, swapsCofunc, resultExpr, shortExplanation) {
  return { id, baseAngle, func, signRule, swapsCofunc, resultExpr, shortExplanation };
}

export const REDUCTION_RULES = [
  // π/2 − α  (I четверть при α ∈ (0; π/2): все знаки «+», смена функции)
  rule('pi2sub-sin', '\u03c0/2 \u2212 \u03b1', 'sin', '+', true, 'cos \u03b1',
    'sin переходит в кофункцию cos, знак «+» (I четверть).'),
  rule('pi2sub-cos', '\u03c0/2 \u2212 \u03b1', 'cos', '+', true, 'sin \u03b1',
    'cos \u2192 sin (кофункция), знак «+».'),
  rule('pi2sub-tg', '\u03c0/2 \u2212 \u03b1', 'tg', '+', true, 'ctg \u03b1',
    'tg \u2192 ctg (кофункция), знак «+».'),
  rule('pi2sub-ctg', '\u03c0/2 \u2212 \u03b1', 'ctg', '+', true, 'tg \u03b1',
    'ctg \u2192 tg (кофункция), знак «+».'),

  // π/2 + α  (II четверть: sin «+», остальные «\u2212»; смена функции)
  rule('pi2add-sin', '\u03c0/2 + \u03b1', 'sin', '+', true, 'cos \u03b1',
    'sin \u2192 cos, знак «+» (во II четверти синус положителен).'),
  rule('pi2add-cos', '\u03c0/2 + \u03b1', 'cos', '-', true, '-sin \u03b1',
    'cos \u2192 sin, знак «\u2212» (косинус во II четверти отрицателен).'),
  rule('pi2add-tg', '\u03c0/2 + \u03b1', 'tg', '-', true, '-ctg \u03b1',
    'tg \u2192 ctg, знак «\u2212» (тангенс во II четверти отрицателен).'),
  rule('pi2add-ctg', '\u03c0/2 + \u03b1', 'ctg', '-', true, '-tg \u03b1',
    'ctg \u2192 tg, знак «\u2212».'),

  // π − α  (II четверть: sin «+», cos, tg и ctg «\u2212»; функция НЕ меняется)
  rule('piSub-sin', '\u03c0 \u2212 \u03b1', 'sin', '+', false, 'sin \u03b1',
    'Функция не меняется; sin во II четверти положителен \u2192 «+».'),
  rule('piSub-cos', '\u03c0 \u2212 \u03b1', 'cos', '-', false, '-cos \u03b1',
    'Функция не меняется; cos во II четверти отрицателен \u2192 «\u2212».'),
  rule('piSub-tg', '\u03c0 \u2212 \u03b1', 'tg', '-', false, '-tg \u03b1',
    'Функция не меняется; tg во II четверти отрицателен \u2192 «\u2212».'),
  rule('piSub-ctg', '\u03c0 \u2212 \u03b1', 'ctg', '-', false, '-ctg \u03b1',
    'Функция не меняется; ctg во II четверти отрицателен \u2192 «\u2212».'),

  // π + α  (III четверть: sin и cos «\u2212», tg и ctg «+»; функция НЕ меняется)
  rule('piAdd-sin', '\u03c0 + \u03b1', 'sin', '-', false, '-sin \u03b1',
    'Функция не меняется; sin в III четверти отрицателен \u2192 «\u2212».'),
  rule('piAdd-cos', '\u03c0 + \u03b1', 'cos', '-', false, '-cos \u03b1',
    'Функция не меняется; cos в III четверти отрицателен \u2192 «\u2212».'),
  rule('piAdd-tg', '\u03c0 + \u03b1', 'tg', '+', false, 'tg \u03b1',
    'Функция не меняется; tg в III четверти положителен \u2192 «+».'),
  rule('piAdd-ctg', '\u03c0 + \u03b1', 'ctg', '+', false, 'ctg \u03b1',
    'Функция не меняется; ctg в III четверти положителен \u2192 «+».'),

  // 3π/2 − α  (аргумент в III четверти: смена функции, sin и cos «\u2212», tg и ctg «+»)
  rule('3pi2Sub-sin', '3\u03c0/2 \u2212 \u03b1', 'sin', '-', true, '-cos \u03b1',
    'sin \u2192 cos; аргумент в III четверти \u2192 sin отрицателен, знак «\u2212».'),
  rule('3pi2Sub-cos', '3\u03c0/2 \u2212 \u03b1', 'cos', '-', true, '-sin \u03b1',
    'cos \u2192 sin; cos в III четверти отрицателен \u2192 «\u2212».'),
  rule('3pi2Sub-tg', '3\u03c0/2 \u2212 \u03b1', 'tg', '+', true, 'ctg \u03b1',
    'tg \u2192 ctg; tg в III четверти положителен \u2192 «+».'),
  rule('3pi2Sub-ctg', '3\u03c0/2 \u2212 \u03b1', 'ctg', '+', true, 'tg \u03b1',
    'ctg \u2192 tg; ctg в III четверти положителен \u2192 «+».'),

  // 3π/2 + α  (IV четверть: смена функции, sin «\u2212», cos и tg «+»)
  rule('3pi2Add-sin', '3\u03c0/2 + \u03b1', 'sin', '-', true, '-cos \u03b1',
    'sin \u2192 cos; sin в IV четверти отрицателен \u2192 «\u2212».'),
  rule('3pi2Add-cos', '3\u03c0/2 + \u03b1', 'cos', '+', true, 'sin \u03b1',
    'cos \u2192 sin; cos в IV четверти положителен \u2192 «+».'),
  rule('3pi2Add-tg', '3\u03c0/2 + \u03b1', 'tg', '-', true, '-ctg \u03b1',
    'tg \u2192 ctg; tg в IV четверти отрицателен \u2192 «\u2212».'),
  rule('3pi2Add-ctg', '3\u03c0/2 + \u03b1', 'ctg', '-', true, '-tg \u03b1',
    'ctg \u2192 tg; ctg в IV четверти отрицателен \u2192 «\u2212».'),

  // 2π − α  (IV четверть: функция НЕ меняется, sin и tg «\u2212»)
  rule('2piSub-sin', '2\u03c0 \u2212 \u03b1', 'sin', '-', false, '-sin \u03b1',
    'Функция не меняется; sin в IV четверти отрицателен \u2192 «\u2212».'),
  rule('2piSub-cos', '2\u03c0 \u2212 \u03b1', 'cos', '+', false, 'cos \u03b1',
    'Функция не меняется; cos в IV четверти положителен \u2192 «+».'),
  rule('2piSub-tg', '2\u03c0 \u2212 \u03b1', 'tg', '-', false, '-tg \u03b1',
    'Функция не меняется; tg в IV четверти отрицателен \u2192 «\u2212».'),
  rule('2piSub-ctg', '2\u03c0 \u2212 \u03b1', 'ctg', '-', false, '-ctg \u03b1',
    'Функция не меняется; ctg в IV четверти отрицателен \u2192 «\u2212».'),

  // −α  (IV четверть при α ∈ (0; π/2): sin и tg «\u2212», cos «+»; без смены функции)
  rule('neg-sin', '\u2212\u03b1', 'sin', '-', false, '-sin \u03b1',
    'Нечётная функция: sin(\u2212\u03b1) = \u2212sin \u03b1.'),
  rule('neg-cos', '\u2212\u03b1', 'cos', '+', false, 'cos \u03b1',
    'Чётная функция: cos(\u2212\u03b1) = cos \u03b1.'),
  rule('neg-tg', '\u2212\u03b1', 'tg', '-', false, '-tg \u03b1',
    'Нечётная функция: tg(\u2212\u03b1) = \u2212tg \u03b1.'),
  rule('neg-ctg', '\u2212\u03b1', 'ctg', '-', false, '-ctg \u03b1',
    'Нечётная функция: ctg(\u2212\u03b1) = \u2212ctg \u03b1.'),
];
// ── Основные формулы (компактная шпаргалка, сгруппирована по темам) ────
export const CORE_FORMULAS = [
  {
    group: 'Основное тождество',
    items: [
      { id: 'pythagoras', expr: 'sin\u00b2\u03b1 + cos\u00b2\u03b1 = 1', text: 'sin\u00b2\u03b1 + cos\u00b2\u03b1 = 1' },
      { id: 'tg-ctg', expr: 'tg \u00b7 ctg = 1', text: 'tg \u03b1 \u00b7 ctg \u03b1 = 1 (\u03b1 \u2260 \u03c0k/2)' },
      { id: 'one-plus-tg2', expr: '1 + tg\u00b2\u03b1 = 1/cos\u00b2\u03b1', text: '1 + tg\u00b2\u03b1 = 1 / cos\u00b2\u03b1' },
      { id: 'one-plus-ctg2', expr: '1 + ctg\u00b2\u03b1 = 1/sin\u00b2\u03b1', text: '1 + ctg\u00b2\u03b1 = 1 / sin\u00b2\u03b1' },
    ],
  },
  {
    group: 'Двойной угол',
    items: [
      { id: 'sin-2a', expr: 'sin 2\u03b1 = 2 sin \u03b1 cos \u03b1', text: 'sin 2\u03b1 = 2 sin \u03b1 cos \u03b1' },
      { id: 'cos-2a', expr: 'cos 2\u03b1 = cos\u00b2\u03b1 \u2212 sin\u00b2\u03b1', text: 'cos 2\u03b1 = cos\u00b2\u03b1 \u2212 sin\u00b2\u03b1 = 1 \u2212 2sin\u00b2\u03b1 = 2cos\u00b2\u03b1 \u2212 1' },
      { id: 'tg-2a', expr: 'tg 2\u03b1 = 2 tg \u03b1 / (1 \u2212 tg\u00b2\u03b1)', text: 'tg 2\u03b1 = 2 tg \u03b1 / (1 \u2212 tg\u00b2\u03b1)' },
      { id: 'ctg-2a', expr: 'ctg 2\u03b1 = (ctg\u00b2\u03b1 \u2212 1) / (2 ctg \u03b1)', text: 'ctg 2\u03b1 = (ctg\u00b2\u03b1 \u2212 1) / (2 ctg \u03b1)' },
    ],
  },
  {
    group: 'Сумма и разность',
    items: [
      { id: 'sin-ab', expr: 'sin(\u03b1 \u00b1 \u03b2) = sin \u03b1 cos \u03b2 \u00b1 cos \u03b1 sin \u03b2', text: 'sin(\u03b1 \u00b1 \u03b2) = sin \u03b1 cos \u03b2 \u00b1 cos \u03b1 sin \u03b2' },
      { id: 'cos-ab', expr: 'cos(\u03b1 \u2213 \u03b2) = cos \u03b1 cos \u03b2 \u2213 sin \u03b1 sin \u03b2', text: 'cos(\u03b1 \u2213 \u03b2) = cos \u03b1 cos \u03b2 \u2213 sin \u03b1 sin \u03b2 (знак меняется на противоположный)' },
      { id: 'tg-ab', expr: 'tg(\u03b1 \u00b1 \u03b2) = (tg \u03b1 \u00b1 tg \u03b2) / (1 \u2213 tg \u03b1 tg \u03b2)', text: 'tg(\u03b1 \u00b1 \u03b2) = (tg \u03b1 \u00b1 tg \u03b2) / (1 \u2213 tg \u03b1 \u00b7 tg \u03b2)' },
      { id: 'ctg-ab', expr: 'ctg(\u03b1 + \u03b2) = (ctg \u03b1 ctg \u03b2 \u2212 1) / (ctg \u03b1 + ctg \u03b2)', text: 'ctg(\u03b1 + \u03b2) = (ctg \u03b1 \u00b7 ctg \u03b2 \u2212 1) / (ctg \u03b1 + ctg \u03b2); ctg(\u03b1 \u2212 \u03b2) = (ctg \u03b1 \u00b7 ctg \u03b2 + 1) / (ctg \u03b2 \u2212 ctg \u03b1)' },
    ],
  },
];
