// Lessons have these topics, in this order: a plain-language explanation, its
// summary, an interactive visualisation, a small challenge, a short quiz. A
// lesson can list fewer (`topics`). `slug` is the topic's part of a lesson
// page's address; its name is lessons.topics.<id> in the dictionaries.
export const TOPICS = [
  { id: 'explanation', slug: 'explanation' },
  { id: 'summary', slug: 'summary' },
  { id: 'tryIt', slug: 'try-it' },
  { id: 'challenge', slug: 'challenge' },
  { id: 'quiz', slug: 'quiz' },
]

// The groups in Learning, in teaching order. Each is a child tab of Learning
// with the same id (dashboard/tabs.js), named by `label`, with its intro at
// lessons.<id>.intro. A group with `ownNumbers` numbers its lessons by
// themselves, under that name ("Pre-knowledge 1"), so they don't count as
// lessons: the perceptron stays Lesson 1.
export const GROUPS = [
  { id: 'pre-knowledge', label: 'dashboard.learning.preKnowledge', ownNumbers: 'lessons.preKnowledgeNumber' },
  { id: 'basics', label: 'dashboard.learning.basics' },
  { id: 'neural-networks', label: 'dashboard.learning.neuralNetworks' },
]

// Every lesson in teaching order, with its group. Its title and one-line
// description are in the dictionaries at lessons.<id>.title and .description.
//
// A topic is one page, with its text at lessons.<id>.<topic>, unless
// `subtopics` splits it: then each subtopic is a page of its own, with its
// title and text at lessons.<id>.<topic>.<subtopic>.title and .text. The
// Summary has the same subtopics as the Explanation, with the same titles,
// and its text at lessons.<id>.summary.<subtopic>.
const LIST = [
  { id: 'why-machine-learning', group: 'pre-knowledge', topics: ['explanation', 'summary'] },
  { id: 'why-neural-networks', group: 'pre-knowledge', topics: ['explanation', 'summary'] },
  { id: 'maths', group: 'pre-knowledge', topics: ['explanation', 'summary'] },
  { id: 'variables', group: 'pre-knowledge', topics: ['explanation', 'summary'] },
  { id: 'how-lessons-work', group: 'pre-knowledge', topics: ['explanation', 'summary'] },
  { id: 'perceptron', group: 'basics', subtopics: { explanation: ['what', 'history', 'multi-layer', 'activation', 'learning'] } },
  { id: 'linear-regression', group: 'basics' },
  { id: 'gradient-descent', group: 'basics' },
  { id: 'logistic-regression', group: 'basics' },
  { id: 'multi-class', group: 'basics' },
  { id: 'multi-layer-networks', group: 'neural-networks' },
  { id: 'overfitting', group: 'neural-networks' },
  { id: 'cnns', group: 'neural-networks' },
]

// A lesson's number counts the lessons so far, leaving out groups with their
// own numbers; `numberLabel` is the key that shows it ("Lesson {{number}}").
export const LESSONS = (() => {
  let lessons = 0
  const own = {}
  return LIST.map((lesson) => {
    const group = GROUPS.find((g) => g.id === lesson.group)
    if (group.ownNumbers) {
      own[group.id] = (own[group.id] ?? 0) + 1
      return { ...lesson, number: own[group.id], numberLabel: group.ownNumbers }
    }
    lessons += 1
    return { ...lesson, number: lessons, numberLabel: 'lessons.number' }
  })
})()

/** The lessons in one group, in teaching order. */
export function lessonsIn(group) {
  return LESSONS.filter((lesson) => lesson.group === group)
}

/** A lesson's topics, in order. */
export function topicsOf(lesson) {
  return lesson.topics ? TOPICS.filter((topic) => lesson.topics.includes(topic.id)) : TOPICS
}

/** A topic's subtopics in a lesson: the Summary has the Explanation's. */
export function subtopicsOf(lesson, topicId) {
  return lesson.subtopics?.[topicId === 'summary' ? 'explanation' : topicId] ?? []
}

/**
 * A lesson's pages in reading order: each topic, or each of its subtopics.
 * A page is { topic, subtopic, path }, where subtopic is null for a topic
 * page and path is its address after the lesson's, e.g. 'explanation/what'
 * or 'try-it'.
 */
export function lessonPages(lesson) {
  return topicsOf(lesson).flatMap((topic) => {
    const subtopics = subtopicsOf(lesson, topic.id)
    return subtopics.length > 0
      ? subtopics.map((subtopic) => ({ topic, subtopic, path: `${topic.slug}/${subtopic}` }))
      : [{ topic, subtopic: null, path: topic.slug }]
  })
}

/**
 * The page at `path` (the address after the lesson's). An unknown subtopic
 * gives its topic's first page; an unknown or empty path, the lesson's first.
 */
export function findPage(pages, path = '') {
  const [slug, subtopic] = path.split('/')
  const inTopic = pages.filter((page) => page.topic.slug === slug)
  return inTopic.find((page) => page.subtopic === subtopic) ?? inTopic[0] ?? pages[0]
}

/**
 * Where a page's words are in the dictionaries: `title` (null for a topic
 * page, which is named after its topic) and `text`.
 */
export function pageKeys(lesson, page) {
  const base = `lessons.${lesson.id}`
  if (!page.subtopic) return { title: null, text: `${base}.${page.topic.id}` }
  return {
    title: `${base}.explanation.${page.subtopic}.title`,
    text: page.topic.id === 'summary' ? `${base}.summary.${page.subtopic}` : `${base}.${page.topic.id}.${page.subtopic}.text`,
  }
}

// Learning's address; its child tabs are the groups (dashboard/tabs.js).
const LEARNING = '/dashboard/learning'

/** The address of a group's list. */
export function groupAddress(group) {
  return `${LEARNING}/${group.id ?? group}`
}

/** The address of a lesson's page (its first page if none is given). */
export function lessonAddress(lesson, page = lessonPages(lesson)[0]) {
  return `${LEARNING}/${lesson.group}/${lesson.id}/${page.path}`
}

/**
 * Where a link in lesson text goes, "[words](/target)" (see LessonText.jsx):
 *   /perceptron/explanation/history   a page of a lesson
 *   /perceptron/summary               a topic's first page
 *   /linear-regression                a lesson's first page
 *   /pre-knowledge                    a group's list of lessons
 * The address in the app, or null if there's no such page.
 */
export function linkAddress(target) {
  const [id, slug, subtopic, ...extra] = String(target).replace(/^\//, '').split('/')
  if (extra.length > 0) return null
  const lesson = LESSONS.find((l) => l.id === id)
  if (lesson) {
    const pages = lessonPages(lesson)
    const page = !slug ? pages[0] : pages.find((p) => p.topic.slug === slug && (subtopic ? p.subtopic === subtopic : true))
    return page ? lessonAddress(lesson, page) : null
  }
  const group = GROUPS.find((g) => g.id === id)
  return group && !slug ? groupAddress(group) : null
}

/**
 * What an address in Learning shows: { group } for a group's list, plus
 * { lesson, page } for a lesson page. Null outside Learning.
 */
export function placeOf(address) {
  const [dashboard, learning, groupId, lessonId, ...rest] = String(address).split('/').slice(1)
  if (`/${dashboard}/${learning}` !== LEARNING) return null
  const group = GROUPS.find((g) => g.id === groupId)
  if (!group) return null
  const lesson = LESSONS.find((l) => l.id === lessonId && l.group === group.id)
  if (!lesson) return { group }
  return { group, lesson, page: findPage(lessonPages(lesson), rest.join('/')) }
}
