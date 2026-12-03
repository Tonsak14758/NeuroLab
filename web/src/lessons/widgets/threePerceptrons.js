// The maths behind TruthTableLearner.jsx: three perceptrons with sigmoid,
// two hidden (H1, H2) and one output, that learn a truth table of three
// inputs (I1, I2, I3) by small nudges. No React here, so it can be tested
// on its own.
//
// The numbers are rounded the way they're shown, so every calculation on
// screen adds up exactly:
//   the loss to 4 decimal places;
//   Slope = (L′ − L) ÷ 0.1, where L′ is the loss with one number 0.1 bigger;
//   W′ = W − R × Slope, with a whole-number learning rate R (3 decimals).

// Every case of three inputs, in counting order: 000, 001, … 111.
export const ROWS = [0, 1, 2, 3, 4, 5, 6, 7].map((n) => [(n >> 2) & 1, (n >> 1) & 1, n & 1])

// The numbers that learn, in order: each perceptron's weights, then its bias.
export const PARAMS = [
  { node: 'h1', name: 'W1' },
  { node: 'h1', name: 'W2' },
  { node: 'h1', name: 'W3' },
  { node: 'h1', name: 'B' },
  { node: 'h2', name: 'W1' },
  { node: 'h2', name: 'W2' },
  { node: 'h2', name: 'W3' },
  { node: 'h2', name: 'B' },
  { node: 'out', name: 'W1' },
  { node: 'out', name: 'W2' },
  { node: 'out', name: 'B' },
]

// Where learning starts, and where Reset goes back to: small numbers, not an
// answer. From here every ready-made table but "odd number up" is learned,
// at every learning rate from 1 to 10 (the learner suite checks this).
export const START = [0.4, -0.9, -0.1, -0.9, 0.5, 0, 0, -0.7, -0.5, 0.1, -0.6]
export const NUDGE = 0.1
export const DONE_LOSS = 0.02 // learned: every row right and the loss under this
export const MAX_STEPS = 3000

// Ready-made tables: the Target for each row, in ROWS order.
export const PRESETS = {
  chooses: ROWS.map(([i1, i2, i3]) => (i1 ? i3 : i2)), // I1 chooses: I2 when 0, I3 when 1
  atLeastTwo: ROWS.map(([i1, i2, i3]) => (i1 + i2 + i3 >= 2 ? 1 : 0)),
  allThree: ROWS.map(([i1, i2, i3]) => (i1 && i2 && i3 ? 1 : 0)),
  odd: ROWS.map(([i1, i2, i3]) => (i1 + i2 + i3) % 2), // three perceptrons can't learn this one
}

export const round = (value, places) => {
  const result = Math.round(value * 10 ** places) / 10 ** places
  return result === 0 ? 0 : result // no "−0"
}
export const sigmoid = (t) => 1 / (1 + Math.exp(-t))

// The activation function: 'sigmoid', or 'none', where each perceptron passes
// its total straight on. With no activation function, big totals grow bigger
// at every layer, and learning soon makes the numbers explode: past EXPLODED,
// learning stops.
export const ACTIVATIONS = ['sigmoid', 'none']
export const EXPLODED = 1e6

/** One perceptron: inputs times weights, plus the bias, is T; the activation function gives the Output. */
function fire(weights, bias, inputs, activation) {
  const t = inputs.reduce((sum, value, i) => sum + value * weights[i], bias)
  return { t, output: activation === 'none' ? t : sigmoid(t) }
}

/** Every perceptron's total and output for one row of inputs. */
export function run(params, inputs, activation = 'sigmoid') {
  const h1 = fire(params.slice(0, 3), params[3], inputs, activation)
  const h2 = fire(params.slice(4, 7), params[7], inputs, activation)
  const out = fire(params.slice(8, 10), params[10], [h1.output, h2.output], activation)
  return { h1, h2, out }
}

/** The loss: the average of (Target − Output)² over the eight rows, to 4 decimals. */
export function lossOf(params, targets, activation = 'sigmoid') {
  const sum = ROWS.reduce((total, inputs, r) => total + (targets[r] - run(params, inputs, activation).out.output) ** 2, 0)
  return round(sum / ROWS.length, 4)
}

/** How many rows the network gets right: Output above 0.5 means 1. */
export function rightOf(params, targets, activation = 'sigmoid') {
  return ROWS.filter((inputs, r) => (run(params, inputs, activation).out.output > 0.5 ? 1 : 0) === targets[r]).length
}

/**
 * The next step, worked out for every number: the loss now (L), the loss
 * with that number 0.1 bigger (L′), the slope, and the number after the step.
 */
export function nextStep(params, targets, rate, activation = 'sigmoid') {
  const loss = lossOf(params, targets, activation)
  return params.map((value, k) => {
    const nudged = [...params]
    nudged[k] = round(value + NUDGE, 3)
    const after = lossOf(nudged, targets, activation)
    const slope = round((after - loss) / NUDGE, 3)
    return { before: value, loss, after, slope, next: round(value - rate * slope, 3) }
  })
}

/** Whether the numbers have exploded: the loss or a weight past EXPLODED, or no longer a number. */
export function exploded(params, targets, activation = 'sigmoid') {
  const loss = lossOf(params, targets, activation)
  return !Number.isFinite(loss) || loss > EXPLODED || params.some((value) => !Number.isFinite(value) || Math.abs(value) > EXPLODED)
}

/**
 * Whether learning should stop: 'exploded', 'learned', 'stuck' (no nudge
 * helps) or 'tooLong', else null.
 */
export function stopReason(params, targets, steps, work = null, activation = 'sigmoid') {
  if (exploded(params, targets, activation)) return 'exploded'
  if (rightOf(params, targets, activation) === ROWS.length && lossOf(params, targets, activation) < DONE_LOSS) return 'learned'
  if ((work ?? nextStep(params, targets, 1, activation)).every((w) => w.slope === 0)) return 'stuck'
  if (steps >= MAX_STEPS) return 'tooLong'
  return null
}

/**
 * True when the loss (`history`, one per step) has gone down by less than
 * 0.0001 over the last PATIENCE steps: learning has stopped getting anywhere,
 * e.g. when big weights have made H1 and H2 stop learning.
 */
export const PATIENCE = 200
export function stalled(history) {
  return history.length > PATIENCE && history[history.length - 1 - PATIENCE] - history.at(-1) < 0.0001
}

/**
 * The biggest total of a hidden perceptron, over every row: { node, row, t }.
 * Over BIG_TOTAL, sigmoid's curve is flat: the Output stays at 0 or 1 and a
 * nudge changes nothing, so that perceptron stops learning.
 */
export const BIG_TOTAL = 20
export function biggestTotal(params, activation = 'sigmoid') {
  let biggest = { node: 'h1', row: 0, t: 0 }
  ROWS.forEach((inputs, r) => {
    const net = run(params, inputs, activation)
    for (const node of ['h1', 'h2']) if (Math.abs(net[node].t) > Math.abs(biggest.t)) biggest = { node, row: r, t: net[node].t }
  })
  return biggest
}
