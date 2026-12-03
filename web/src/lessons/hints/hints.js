// Hint mode: every lesson diagram has a hint button that walks the learner
// through it one section at a time. Each step lights up one section (the
// rest fades) and says, in a card at the bottom:
//   about    what it is (every step has this)
//   do       what you can do with it
//   look     what to look for
//   effects  what changing it does to the other sections
// Steps may leave out do, look or effects when they don't apply.
//
// This file lists each diagram's steps in order, by the names its sections
// carry (data-hint-part), and where its words live in the dictionaries:
// <base>.<part>.title, .about, .do, .look and .effects. It has no browser
// code, so the dictionary check and the tests can read it in Node.
export const FIELDS = ['about', 'do', 'look', 'effects']

const XOR = {
  base: 'lessons.perceptron.xor.hints',
  // The sliders exist only with One perceptron; XorLayers leaves them out with Two layers.
  parts: ['controls', 'modes', 'network', 'working', 'sliders', 'chart'],
}

// By widget name, as in widgets/index.js.
export const HINTS = {
  'perceptron-walk': { base: 'lessons.perceptron.walk.hints', parts: ['diagram', 'formula', 'line', 'more', 'controls'] },
  'neuron-perceptron': { base: 'lessons.perceptron.compare.hints', parts: ['signals', 'neuron', 'perceptron', 'pairs'] },
  'xor-one': XOR,
  'xor-layers': XOR,
  'activation-curves': { base: 'lessons.perceptron.curves.hints', parts: ['functions', 'plot', 'slider', 'working'] },
  'one-learner': {
    base: 'lessons.perceptron.solo.hints',
    parts: ['table', 'controls', 'test', 'network', 'weights', 'rate', 'progress', 'chart', 'working'],
  },
  'truth-learner': {
    base: 'lessons.perceptron.learner.hints',
    parts: ['table', 'controls', 'test', 'network', 'weights', 'rate', 'progress', 'cases', 'activation', 'working'],
  },
}
