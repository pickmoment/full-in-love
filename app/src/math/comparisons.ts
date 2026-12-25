import { display, type Lesson } from './lesson.ts'
export type Point = [number, number]
// Two checkpoints from each guide's exploration. Middle and high school reuse two ids.
const points: Record<string, [Point, Point]> = {
  prime: [
    [7, 2],
    [8, 2],
  ],
  groups: [
    [16, 16],
    [16, 17],
  ],
  coprime: [
    [8, 9],
    [8, 10],
  ],
  lcm: [
    [6, 5],
    [6, 6],
  ],
  absolute: [
    [-2, -5],
    [-2, 1],
  ],
  signed: [
    [-4, 3],
    [3, -4],
  ],
  minus: [
    [-3, -2],
    [-3, -4],
  ],
  times: [
    [-3, 2],
    [-3, -2],
  ],
  divide: [
    [3, 1],
    [3, 4],
  ],
  terms: [
    [2, 6],
    [4, 3],
  ],
  collect: [
    [4, 4],
    [5, 5],
  ],
  balance: [
    [3, 12],
    [3, 13],
  ],
  quadrant: [
    [4, 3],
    [4, 4],
  ],
  ratio: [
    [4, 6],
    [6, 4],
  ],
  direct: [
    [5, -2],
    [5, 2],
  ],
  reciprocal: [
    [12, 2],
    [12, 3],
  ],
  angles: [
    [35, 54],
    [35, 56],
  ],
  parallel: [
    [25, 65],
    [40, 50],
  ],
  construct: [
    [3, 4],
    [3, 9],
  ],
  congruent: [
    [30, 70],
    [70, 30],
  ],
  polygon: [
    [6, 0],
    [8, 0],
  ],
  arc: [
    [3, 8],
    [6, 4],
  ],
  sector: [
    [2, 12],
    [4, 3],
  ],
  solid: [
    [2, 4],
    [4, 1],
  ],
  pyramid: [
    [3, 2],
    [3, 6],
  ],
  cylinder: [
    [2, 2],
    [2, 4],
  ],
  cone: [
    [2, 6],
    [3, 4],
  ],
  sphere: [
    [4, 1],
    [2, 4],
  ],
  median: [
    [0, 10],
    [5, 5],
  ],
  histogram: [
    [2, 3],
    [4, 6],
  ],
  decimal: [
    [4, 0],
    [0, 4],
  ],
  repeat: [
    [3, 4],
    [3, 3],
  ],
  powers: [
    [1, 5],
    [3, 3],
  ],
  exponent: [
    [3, 1],
    [4, 4],
  ],
  monomial: [
    [2, 6],
    [3, 4],
  ],
  polynomial: [
    [5, 5],
    [4, 4],
  ],
  distribute: [
    [2, 5],
    [5, 2],
  ],
  budget: [
    [24, 7],
    [24, 8],
  ],
  reverse: [
    [2, 4],
    [2, 2],
  ],
  integerRange: [
    [2, 4],
    [3, 3],
  ],
  system: [
    [1, 5],
    [4, 8],
  ],
  eliminate: [
    [4, -2],
    [4, 2],
  ],
  substitute: [
    [1, 1],
    [1, 5],
  ],
  line: [
    [1, 2],
    [2, -1],
  ],
  slope: [
    [-3, 3],
    [3, -3],
  ],
  intercept: [
    [1, -4],
    [4, -4],
  ],
  parallelLines: [
    [2, 3],
    [2, 6],
  ],
  crossing: [
    [1, 6],
    [5, 6],
  ],
  triangle: [
    [50, 7],
    [70, 7],
  ],
  circumcenter: [
    [1, 5],
    [3, 3],
  ],
  incenter: [
    [24, 4],
    [30, 3],
  ],
  parallelogram: [
    [2, 6],
    [4, 4],
  ],
  rhombus: [
    [2, 6],
    [4, 4],
  ],
  trapezoid: [
    [2, 6],
    [3, 5],
  ],
  similar: [
    [4, 2],
    [4, 4],
  ],
  aa: [
    [1, 6],
    [3, 6],
  ],
  segments: [
    [2, 3],
    [4, 6],
  ],
  distance: [
    [2, 8],
    [5, 5],
  ],
  sumCases: [
    [4, 2],
    [3, 3],
  ],
  productCases: [
    [4, 5],
    [3, 6],
  ],
  chance: [
    [1, 3],
    [2, 4],
  ],
  root: [
    [2, 2],
    [8, 8],
  ],
  radical: [
    [2, 5],
    [5, 2],
  ],
  irrational: [
    [4, 8],
    [4, 9],
  ],
  radicalProduct: [
    [1, 1],
    [1, 2],
  ],
  radicalSum: [
    [1, 5],
    [2, 3],
  ],
  rationalize: [
    [6, 2],
    [6, 6],
  ],
  square: [
    [1, 7],
    [4, 4],
  ],
  difference: [
    [4, 3],
    [4, 5],
  ],
  factor: [
    [2, 6],
    [3, 4],
  ],
  zeros: [
    [-4, 4],
    [0, 0],
  ],
  complete: [
    [-2, 4],
    [2, 4],
  ],
  quadratic: [
    [-2, 1],
    [-2, 9],
  ],
  width: [
    [1, 2],
    [6, 2],
  ],
  curve: [
    [0, 9],
    [3, 9],
  ],
  translate: [
    [1, 2],
    [3, 2],
  ],
  axisOfSymmetry: [
    [0, -2],
    [1, -2],
  ],
  vertex: [
    [-2, 3],
    [2, 3],
  ],
  trig: [
    [1, 3],
    [3, 3],
  ],
  sinRatio: [
    [3, 1],
    [3, 6],
  ],
  cosRatio: [
    [3, 4],
    [4, 3],
  ],
  chord: [
    [10, 5],
    [10, 6],
  ],
  touch: [
    [7, 3],
    [9, 5],
  ],
  inscribed: [
    [170, 120],
    [170, 240],
  ],
  spread: [
    [0, 4],
    [2, 2],
  ],
  quartile: [
    [4, 1],
    [4, 6],
  ],
  box: [
    [2, 3],
    [4, 5],
  ],
  compareBox: [
    [2, 5],
    [5, 2],
  ],
  scatter: [
    [2, 0],
    [-2, 0],
  ],
  paired: [
    [1, 5],
    [5, 1],
  ],
  polySum: [
    [3, -2],
    [3, -3],
  ],
  polyProduct: [
    [-4, 0],
    [4, 0],
  ],
  dividePoly: [
    [2, -2],
    [1, -1],
  ],
  identity: [
    [1, 2],
    [2, 3],
  ],
  remainder: [
    [0, 2],
    [0, -2],
  ],
  factorRule: [
    [2, 0],
    [2, -2],
  ],
  cubic: [
    [1, 5],
    [3, 3],
  ],
  complex: [
    [2, 2],
    [2, -2],
  ],
  discriminant: [
    [2, 0],
    [2, 1],
  ],
  vieta: [
    [3, 1],
    [-3, 1],
  ],
  higher: [
    [4, 4],
    [5, 4],
  ],
  biquadratic: [
    [4, 1],
    [4, 4],
  ],
  simultaneous: [
    [3, 1],
    [3, 3],
  ],
  absIneq: [
    [1, 2],
    [3, 4],
  ],
  quadIneq: [
    [1, 1],
    [2, 2],
  ],
  range: [
    [2, 1],
    [2, 4],
  ],
  permutation: [
    [4, 3],
    [4, 4],
  ],
  combination: [
    [6, 2],
    [6, 4],
  ],
  choosePair: [
    [5, 5],
    [6, 4],
  ],
  block: [
    [2, 2],
    [2, 3],
  ],
  matrixSize: [
    [2, 5],
    [5, 2],
  ],
  matrixAdd: [
    [-1, -2],
    [0, 0],
  ],
  matrix: [
    [1, 4],
    [3, 1],
  ],
  matrixOrder: [
    [0, 4],
    [1, 4],
  ],
  length: [
    [-3, 4],
    [3, -4],
  ],
  section: [
    [-2, 4],
    [-3, 6],
  ],
  straight: [
    [-1, 3],
    [0, 0],
  ],
  normal: [
    [1, 4],
    [4, 4],
  ],
  lineDistance: [
    [0, 0],
    [4, -3],
  ],
  circle: [
    [-3, 3],
    [3, 3],
  ],
  circleLine: [
    [3, 3],
    [4, 3],
  ],
  reflection: [
    [1, 3],
    [3, 1],
  ],
  intersection: [
    [5, 6],
    [5, 5],
  ],
  sets: [
    [2, 3],
    [5, 3],
  ],
  counter: [
    [7, 7],
    [7, 6],
  ],
  logic: [
    [3, 5],
    [5, 3],
  ],
  composition: [
    [3, -2],
    [3, 2],
  ],
  inverse: [
    [4, 2],
    [4, 6],
  ],
  rational: [
    [6, 1],
    [6, 6],
  ],
  irrationalFn: [
    [-3, -2],
    [3, -2],
  ],
  power: [
    [4, 2],
    [2, 4],
  ],
  fractionPower: [
    [3, 1],
    [3, 2],
  ],
  expEq: [
    [-2, -1],
    [0, 0],
  ],
  expLess: [
    [1, 3],
    [1, 4],
  ],
  logarithm: [
    [2, 16],
    [4, 16],
  ],
  logRule: [
    [-4, 2],
    [2, -1],
  ],
  logEq: [
    [-2, -1],
    [-2, 1],
  ],
  logLess: [
    [-3, 2],
    [3, 2],
  ],
  radian: [
    [2, 3],
    [4, 6],
  ],
  sine: [
    [4, 2],
    [4, 4],
  ],
  cosWave: [
    [3, 0],
    [3, 4],
  ],
  tanWave: [
    [3, -1],
    [3, 1],
  ],
  wavePeriod: [
    [2, 3],
    [3, 2],
  ],
  waveEq: [
    [2, 3],
    [3, 2],
  ],
  sineRule: [
    [4, 3],
    [4, 6],
  ],
  cosine: [
    [6, 1],
    [6, 3],
  ],
  arithmetic: [
    [8, -1],
    [8, -2],
  ],
  geometric: [
    [2, 2],
    [2, -2],
  ],
  series: [
    [1, 5],
    [3, 5],
  ],
  geoSum: [
    [3, 2],
    [3, 3],
  ],
  sigma: [
    [2, 5],
    [1, 6],
  ],
  sumSquares: [
    [2, 3],
    [2, 4],
  ],
  recursive: [
    [1, 0],
    [0, 1],
  ],
  induction: [
    [1, 1],
    [3, 1],
  ],
  limit: [
    [1, 1],
    [2, -1],
  ],
  oneSided: [
    [1, -2],
    [-2, 1],
  ],
  continuous: [
    [-1, 2],
    [1, -2],
  ],
  infinite: [
    [1, 2],
    [2, 4],
  ],
  derivative: [
    [2, -2],
    [2, 0],
  ],
  polyDiff: [
    [1, -2],
    [1, 2],
  ],
  tangent: [
    [3, -2],
    [3, 2],
  ],
  minimum: [
    [-2, 4],
    [2, 4],
  ],
  stationary: [
    [4, -2],
    [4, 2],
  ],
  extrema: [
    [2, -3],
    [2, 3],
  ],
  acceleration: [
    [1, 6],
    [3, 2],
  ],
  anti: [
    [2, -3],
    [2, 3],
  ],
  integral: [
    [2, 1],
    [2, 3],
  ],
  fundamental: [
    [1, 1],
    [1, 3],
  ],
  area: [
    [2, 2],
    [1, 4],
  ],
  travel: [
    [2, 4],
    [4, 2],
  ],
  repPerm: [
    [2, 3],
    [3, 2],
  ],
  repComb: [
    [2, 1],
    [2, 6],
  ],
  samePerm: [
    [1, 5],
    [3, 3],
  ],
  binomial: [
    [5, 1],
    [5, 4],
  ],
  union: [
    [1, 2],
    [1, 5],
  ],
  conditional: [
    [2, 3],
    [4, 6],
  ],
  independent: [
    [1, 9],
    [5, 5],
  ],
  complement: [
    [5, 1],
    [5, 2],
  ],
  expectation: [
    [2, 10],
    [5, 4],
  ],
  varianceX: [
    [1, 7],
    [4, 10],
  ],
  binDist: [
    [6, 1],
    [6, 3],
  ],
  binVar: [
    [10, 2],
    [10, 8],
  ],
  normalDist: [
    [1, -2],
    [2, -4],
  ],
  sample: [
    [6, 1],
    [6, 4],
  ],
  estimate: [
    [2, 3],
    [4, 6],
  ],
  proportion: [
    [2, 3],
    [4, 6],
  ],
  seqLim: [
    [1, 2],
    [2, 4],
  ],
  seqRoot: [
    [2, 0],
    [4, -1],
  ],
  squeeze: [
    [1, -1],
    [6, -1],
  ],
  seqGeo: [
    [2, 8],
    [2, -8],
  ],
  partial: [
    [1, -4],
    [1, -3],
  ],
  telescope: [
    [6, 1],
    [6, 5],
  ],
  infiniteGeo: [
    [3, 5],
    [3, -5],
  ],
  bounce: [
    [4, 2],
    [4, 3],
  ],
  expDiff: [
    [4, -2],
    [4, 2],
  ],
  logDiff: [
    [6, 1],
    [6, 3],
  ],
  trigDiff: [
    [2, 2],
    [2, -2],
  ],
  productDiff: [
    [1, 3],
    [2, 2],
  ],
  quotient: [
    [2, 3],
    [4, 3],
  ],
  chain: [
    [1, 0],
    [6, 0],
  ],
  subInt: [
    [1, 2],
    [2, 2],
  ],
  parts: [
    [1, 1],
    [1, 4],
  ],
  focus: [
    [1, 4],
    [4, 4],
  ],
  ellipse: [
    [10, 1],
    [10, 6],
  ],
  hyperbola: [
    [3, 4],
    [4, 3],
  ],
  vector: [
    [1, 1],
    [1, 2],
  ],
  dot: [
    [2, -4],
    [2, -2],
  ],
  space: [
    [0, 0],
    [1, 0],
  ],
  sphereEq: [
    [1, 2],
    [-2, 1],
  ],
  projection: [
    [6, 6],
    [6, 9],
  ],
}
export function checkpoints(l: Lesson) {
  if (l.id === 'limit' && l.unit === '개') return points.budget
  if (l.id === 'circle' && l.dials[0][1] > 0) return points.inscribed
  return points[l.id]
}
export function direction(l: Lesson) {
  const [a, b] = checkpoints(l)
  return Math.sign(Number(display(l.value(...b))) - Number(display(l.value(...a))))
}
