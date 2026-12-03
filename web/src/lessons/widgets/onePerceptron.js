// The maths behind OnePerceptronLearner.jsx: one perceptron with two inputs
// and the step function learns a truth table by the perceptron learning rule,
// Rosenblatt's from the late 1950s. It checks one row at a time. If its answer
// is right, nothing changes; if it's wrong, each weight moves by R × E × its
// input and the bias by R × E, where E = Target − Output. No React here, so it
// can be tested on its own.
//
// Inputs are 0 or 1, and R and the starting numbers are whole tenths (the
// sliders move in 0.1s), so every number stays a whole number of tenths:
// every calculation on screen adds up exactly.

// The four cases, [I1, I2], in counting order: 00, 01, 10, 11.
export const CASES = [
  [0, 0],
  [0, 1],
  [1, 0],
  [1, 1],
]
export const START = [0, 0, 0] // W1, W2, B: it starts knowing nothing
export const START_ROW = 3 // the row it checks first: 1 1, which AND gets wrong at first
export const RATE = 0.1 // the learning rate at the start; the slider runs from 0.1 to 1
export const MAX_ROUNDS = 20 // a round checks all four rows

// Ready-made tables: the Target for each case, in CASES order.
export const PRESETS = {
  and: CASES.map(([i1, i2]) => (i1 && i2 ? 1 : 0)),
  or: CASES.map(([i1, i2]) => (i1 || i2 ? 1 : 0)),
  onlyI1: CASES.map(([i1]) => i1),
  xor: CASES.map(([i1, i2]) => (i1 !== i2 ? 1 : 0)), // one straight line can't split it
}

export const round = (value, places = 3) => {
  const result = Math.round(value * 10 ** places) / 10 ** places
  return result === 0 ? 0 : result // no "−0"
}

/**
 * Checking one row: the total T, the step's Output (1 if T is above 0), the
 * error E = Target − Output, and the weights and bias after this check.
 */
export function check([w1, w2, b], [i1, i2], target, rate = RATE) {
  const t = round(i1 * w1 + i2 * w2 + b)
  const output = t > 0 ? 1 : 0
  const e = target - output
  return { t, output, e, next: [round(w1 + rate * e * i1), round(w2 + rate * e * i2), round(b + rate * e)] }
}

/** The perceptron's answer for every case with these numbers. */
export function answers(params) {
  return CASES.map((inputs) => check(params, inputs, 0).output)
}

/**
 * Whether one straight line can split this table, so that one perceptron can
 * learn it. With two inputs that's every table except XOR and its opposite,
 * and trying the weights −1, 0 and 1 with a bias halfway between finds a line
 * for each of them.
 */
export function canSplit(targets) {
  const weights = [-1, 0, 1]
  const biases = [-1.5, -0.5, 0.5, 1.5]
  return weights.some((w1) =>
    weights.some((w2) => biases.some((b) => answers([w1, w2, b]).every((output, i) => output === targets[i]))),
  )
}

/**
 * Learning row by row from `state` ({ params, row, round, inRound, mistakes,
 * rate }) for one check: it checks `row`, then moves on to the next one
 * (after 1 1 comes 0 0 again). A round is four checks in a row, one of each
 * row, starting wherever the learner chose; `inRound` counts them (0 to 3).
 * The next state has `changes` (how much each number moved), and `stopped`
 * set to 'learned' after a round with no mistakes, or 'tooLong' after
 * MAX_ROUNDS rounds. A table that canSplit() can still reach 'tooLong' when
 * the weights start far off and the learning rate is small.
 */
export function learnOne(state, targets) {
  const { params, row, round: rounds, inRound = 0, mistakes, rate = RATE } = state
  const work = check(params, CASES[row], targets[row], rate)
  const wrong = mistakes + (work.e !== 0 ? 1 : 0)
  const changes = work.next.map((value, k) => round(value - params[k]))
  const next = { ...state, params: work.next, changes, row: (row + 1) % CASES.length, checks: (state.checks ?? 0) + 1, stopped: null }
  if (inRound < CASES.length - 1) return { ...next, inRound: inRound + 1, mistakes: wrong }
  if (wrong === 0) return { ...next, inRound: 0, mistakes: 0, stopped: 'learned' }
  if (rounds >= MAX_ROUNDS) return { ...next, inRound: 0, mistakes: 0, stopped: 'tooLong' }
  return { ...next, round: rounds + 1, inRound: 0, mistakes: 0 }
}
