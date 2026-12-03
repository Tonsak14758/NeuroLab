import ActivationCurves from './ActivationCurves.jsx'
import NeuronCompare from './NeuronCompare.jsx'
import OnePerceptronLearner from './OnePerceptronLearner.jsx'
import PerceptronWalk from './PerceptronWalk.jsx'
import TruthTableLearner from './TruthTableLearner.jsx'
import XorLayers from './XorLayers.jsx'

// Interactive pieces that lesson text can include by name (see LessonText.jsx):
// as a block, { "widget": "<name>" }, or in a popup from a shortcut in the
// text, "[words](<name>)". `title` is the key of the piece's own title, which
// the popup shows in its header; the piece marks its title element with the
// class lesson-widget__title, so the popup can hide it instead of repeating it.
// `props`, if any, come after the title: two names can open one piece in
// different ways.
export const LESSON_WIDGETS = {
  'perceptron-walk': { Component: PerceptronWalk, title: 'lessons.perceptron.walk.title' },
  'neuron-perceptron': { Component: NeuronCompare, title: 'lessons.perceptron.compare.title' },
  // The staircase light: "One perceptron" first, as the text tries it first...
  'xor-one': { Component: XorLayers, title: 'lessons.perceptron.xor.title' },
  // ...and, from the text's example, "Two layers" with only switch 1 up.
  'xor-layers': { Component: XorLayers, title: 'lessons.perceptron.xor.title', props: { start: 'layers', switches: [1, 0] } },
  // Step, sigmoid and ReLU, on the Activation functions page.
  'activation-curves': { Component: ActivationCurves, title: 'lessons.perceptron.curves.title' },
  // On the Learning page: one perceptron learns from the learner's answers...
  'one-learner': { Component: OnePerceptronLearner, title: 'lessons.perceptron.solo.title' },
  // ...then three perceptrons learn a truth table.
  'truth-learner': { Component: TruthTableLearner, title: 'lessons.perceptron.learner.title' },
}
