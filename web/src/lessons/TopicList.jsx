import { useTranslation } from 'react-i18next'
import Link from '../components/Link.jsx'
import './lessons.css'

// The lessons in one group, in order. Each opens at basePath/<lesson id>.
export default function TopicList({ title, intro, lessons, basePath }) {
  const { t } = useTranslation()

  return (
    <>
      <h1 className="dashboard__title">{title}</h1>
      <p className="topics__intro">{intro}</p>
      <ol className="topics" data-control="lessons">
        {lessons.map((lesson) => (
          <li key={lesson.id}>
            <Link to={`${basePath}/${lesson.id}`} className="topics__link">
              <span className="topics__number" aria-hidden="true">
                {lesson.number}
              </span>
              <span className="topics__text">
                <span className="topics__title">{t(`lessons.${lesson.id}.title`)}</span>
                <span className="topics__summary">{t(`lessons.${lesson.id}.description`)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </>
  )
}
