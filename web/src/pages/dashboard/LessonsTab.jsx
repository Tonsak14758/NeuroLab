import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import LessonPage from '../../lessons/LessonPage.jsx'
import { LESSONS, findPage, lessonPages, lessonsIn } from '../../lessons/lessons.js'
import TopicList from '../../lessons/TopicList.jsx'
import { navigate } from '../../router.js'

// Learning > a group (tab.group): the list of its lessons, or one page of a
// lesson at <the tab's address>/<lesson id>/<topic>[/<subtopic>]. Previous and
// Next run through every lesson in teaching order, across the groups.
export default function LessonsTab({ tab, subpath, basePath }) {
  const { t } = useTranslation()
  const lessons = lessonsIn(tab.group)
  const [lessonId, ...rest] = (subpath ?? '').split('/')
  const lesson = lessons.find((l) => l.id === lessonId)
  const pages = lesson ? lessonPages(lesson) : []
  const page = lesson ? findPage(pages, rest.join('/')) : null
  const index = LESSONS.indexOf(lesson)

  // An unknown lesson shows the list; a lesson's address without a page, or
  // with an unknown one, shows its first page. Show the address of what's on
  // screen.
  const shown = subpath ? `${basePath}/${subpath}` : basePath
  const current = lesson ? `${basePath}/${lesson.id}/${page.path}` : basePath
  useEffect(() => {
    if (shown !== current) navigate(current, { replace: true })
  }, [shown, current])

  if (!lesson) {
    return <TopicList title={t(tab.label)} intro={t(`lessons.${tab.group}.intro`)} lessons={lessons} basePath={basePath} />
  }
  return (
    <LessonPage
      lesson={lesson}
      pages={pages}
      page={page}
      previousLesson={LESSONS[index - 1]}
      nextLesson={LESSONS[index + 1]}
      basePath={basePath}
      groupTitle={t(tab.label)}
    />
  )
}
