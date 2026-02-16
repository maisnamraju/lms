import { headers as getHeaders } from 'next/headers'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { redirect, notFound } from 'next/navigation'
import { LessonContent } from './LessonContent'

type Props = { params: Promise<{ courseId: string; lessonId: string }> }

export default async function LessonPage({ params }: Props) {
  const { courseId, lessonId } = await params
  const payload = await getPayload({ config: configPromise })
  const headers = await getHeaders()
  const { user } = await payload.auth({ headers })

  if (!user) redirect('/login')

  const enrollments = await payload.find({
    collection: 'enrollments',
    where: { and: [{ user: { equals: user.id } }, { course: { equals: courseId } }] },
    limit: 1,
  })

  if (enrollments.docs.length === 0) notFound()
  const enrollment = enrollments.docs[0]

  const lesson = await payload.findByID({ collection: 'lessons', id: lessonId, depth: 1 })
  if (!lesson) notFound()

  const progressResult = await payload.find({
    collection: 'lesson-progress',
    where: { and: [{ lesson: { equals: lessonId } }, { enrollment: { equals: enrollment.id } }] },
    limit: 1,
  })
  const progress = progressResult.docs[0] || null

  // Compute next lesson
  const modules = await payload.find({
    collection: 'modules',
    where: { course: { equals: courseId } },
    sort: 'order',
    limit: 100,
  })

  const allLessons: { id: string | number; title: string }[] = []
  for (const mod of modules.docs) {
    const lessons = await payload.find({
      collection: 'lessons',
      where: { module: { equals: mod.id } },
      sort: 'order',
      limit: 100,
      depth: 0,
    })
    for (const l of lessons.docs) {
      allLessons.push({ id: l.id, title: l.title })
    }
  }

  const currentIndex = allLessons.findIndex((l) => String(l.id) === String(lessonId))
  const nextLesson = currentIndex >= 0 && currentIndex < allLessons.length - 1
    ? allLessons[currentIndex + 1]
    : null

  const typeLabel = lesson.type === 'video' ? 'Video' : lesson.type === 'quiz' ? 'Quiz' : lesson.type === 'slide' ? 'Slides' : 'Reading'

  return (
    <div>
      {/* Lesson header */}
      <div className="flex items-center gap-3 mb-6">
        <h1 className="text-xl font-semibold text-text-heading">{lesson.title}</h1>
        <span className="status-badge bg-slate-50 text-text-subtle border border-border">{typeLabel}</span>
      </div>

      <LessonContent
        lesson={JSON.parse(JSON.stringify(lesson))}
        progress={progress ? JSON.parse(JSON.stringify(progress)) : null}
        enrollmentId={String(enrollment.id)}
        userId={String(user.id)}
        courseId={courseId}
        nextLesson={nextLesson ? { id: String(nextLesson.id), title: nextLesson.title } : null}
      />
    </div>
  )
}
