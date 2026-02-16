import { headers as getHeaders } from 'next/headers'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { redirect, notFound } from 'next/navigation'
import Link from 'next/link'
import { CourseNav } from './CourseNav'

type Props = {
  children: React.ReactNode
  params: Promise<{ courseId: string }>
}

export default async function CourseLayout({ children, params }: Props) {
  const { courseId } = await params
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

  const course = await payload.findByID({ collection: 'courses', id: courseId, depth: 0 })

  const modules = await payload.find({
    collection: 'modules',
    where: { course: { equals: courseId } },
    sort: 'order',
    limit: 100,
  })

  const modulesWithLessons = await Promise.all(
    modules.docs.map(async (mod) => {
      const lessons = await payload.find({
        collection: 'lessons',
        where: { module: { equals: mod.id } },
        sort: 'order',
        limit: 100,
        depth: 0,
      })

      const lessonsWithProgress = await Promise.all(
        lessons.docs.map(async (lesson) => {
          const progress = await payload.find({
            collection: 'lesson-progress',
            where: { and: [{ lesson: { equals: lesson.id } }, { enrollment: { equals: enrollment.id } }] },
            limit: 1,
          })
          return {
            id: lesson.id,
            title: lesson.title,
            type: lesson.type,
            duration: lesson.duration,
            status: progress.docs[0]?.status || 'not_started',
          }
        }),
      )

      return { id: mod.id, title: mod.title, order: mod.order, lessons: lessonsWithProgress }
    }),
  )

  const totalLessons = modulesWithLessons.reduce((sum, mod) => sum + mod.lessons.length, 0)
  const completedLessons = modulesWithLessons.reduce(
    (sum, mod) => sum + mod.lessons.filter((l) => l.status === 'completed').length,
    0,
  )
  const progressPercent = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0

  return (
    <div className="flex gap-0 -mx-6 -mt-8">
      {/* Left sidebar navigation */}
      <aside className="w-72 flex-shrink-0 border-r border-border bg-white sticky top-14 h-[calc(100vh-3.5rem)] overflow-y-auto">
        {/* Course header */}
        <div className="p-4 border-b border-border">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs text-text-muted hover:text-primary transition-colors mb-3"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" />
            </svg>
            Back to Dashboard
          </Link>
          <h2 className="text-sm font-semibold text-text-heading leading-snug">{course.title}</h2>
          <div className="mt-3 flex items-center gap-2">
            <div className="flex-1 progress-track h-1.5">
              <div
                className={`h-1.5 rounded-full transition-all duration-500 ${progressPercent === 100 ? 'progress-fill-success' : 'progress-fill'}`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <span className="text-[11px] font-medium text-text-muted whitespace-nowrap">
              {completedLessons}/{totalLessons}
            </span>
          </div>
          <Link
            href={`/dashboard/courses/${courseId}/leaderboard`}
            className="mt-3 flex items-center gap-2 text-xs font-medium text-primary hover:text-primary-light transition-colors"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 18.75h-9m9 0a3 3 0 0 1 3 3h-15a3 3 0 0 1 3-3m9 0v-4.5A3.375 3.375 0 0 0 13.125 10.875h-2.25A3.375 3.375 0 0 0 7.5 14.25v4.5m6-12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
            </svg>
            Leaderboard
          </Link>
        </div>

        {/* Module & lesson list */}
        <CourseNav courseId={courseId} modules={modulesWithLessons} />
      </aside>

      {/* Main content */}
      <div className="flex-1 min-w-0 px-6 py-8">{children}</div>
    </div>
  )
}
