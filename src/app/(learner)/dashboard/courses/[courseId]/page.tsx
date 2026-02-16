import { headers as getHeaders } from 'next/headers'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { redirect, notFound } from 'next/navigation'
import Link from 'next/link'

type Props = { params: Promise<{ courseId: string }> }

export default async function CoursePage({ params }: Props) {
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
          return { ...lesson, progress: progress.docs[0] || null }
        })
      )

      return { ...mod, lessons: lessonsWithProgress }
    })
  )

  const totalLessons = modulesWithLessons.reduce((sum, mod) => sum + mod.lessons.length, 0)
  const completedLessons = modulesWithLessons.reduce(
    (sum, mod) => sum + mod.lessons.filter((l: any) => l.progress?.status === 'completed').length,
    0,
  )
  const progressPercent = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0

  return (
    <div>
      {/* Course header card */}
      <div className="card p-6 mb-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-semibold text-text-heading mb-1">{course.title}</h1>
            {course.description && <p className="text-sm text-text-muted leading-relaxed">{course.description}</p>}
          </div>
          <div className="flex items-center gap-6 flex-shrink-0">
            <div className="text-center">
              <p className="text-2xl font-semibold text-text-heading">{progressPercent}%</p>
              <p className="text-xs text-text-muted">Complete</p>
            </div>
            <div className="h-10 w-px bg-border" />
            <div className="text-center">
              <p className="text-2xl font-semibold text-text-heading">{completedLessons}<span className="text-base text-text-muted font-normal">/{totalLessons}</span></p>
              <p className="text-xs text-text-muted">Lessons</p>
            </div>
          </div>
        </div>
        <div className="mt-4">
          <div className="progress-track h-2">
            <div className={`h-2 rounded-full transition-all duration-500 ${progressPercent === 100 ? 'progress-fill-success' : 'progress-fill'}`} style={{ width: `${progressPercent}%` }} />
          </div>
        </div>
        <div className="mt-4">
          <Link
            href={`/dashboard/courses/${courseId}/leaderboard`}
            className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:text-primary-light transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 18.75h-9m9 0a3 3 0 0 1 3 3h-15a3 3 0 0 1 3-3m9 0v-4.5A3.375 3.375 0 0 0 13.125 10.875h-2.25A3.375 3.375 0 0 0 7.5 14.25v4.5m6-12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
            </svg>
            View Leaderboard
          </Link>
        </div>
      </div>

      {/* Modules */}
      <div className="space-y-4">
        {modulesWithLessons.map((mod, modIndex) => {
          const modCompleted = mod.lessons.filter((l: any) => l.progress?.status === 'completed').length
          const modTotal = mod.lessons.length
          return (
            <div key={mod.id} className="card overflow-hidden">
              <div className="px-5 py-3.5 border-b border-border bg-slate-50/50 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-semibold text-text-subtle bg-white border border-border w-6 h-6 rounded flex items-center justify-center">
                    {modIndex + 1}
                  </span>
                  <h3 className="text-sm font-semibold text-text-heading">{mod.title}</h3>
                </div>
                <span className="text-xs text-text-muted">{modCompleted} of {modTotal} completed</span>
              </div>
              <ul className="divide-y divide-border">
                {mod.lessons.map((lesson: any) => {
                  const isCompleted = lesson.progress?.status === 'completed'
                  const isInProgress = lesson.progress?.status === 'in_progress'
                  const typeLabel = lesson.type === 'video' ? 'Video' : lesson.type === 'quiz' ? 'Quiz' : lesson.type === 'slide' ? 'Slides' : 'Reading'

                  return (
                    <li key={lesson.id}>
                      <Link
                        href={`/dashboard/courses/${courseId}/lessons/${lesson.id}`}
                        className="flex items-center justify-between px-5 py-3 hover:bg-slate-50 transition-colors group"
                      >
                        <div className="flex items-center gap-3">
                          <div className={`w-7 h-7 rounded-md flex items-center justify-center ${isCompleted ? 'bg-success-bg text-success' :
                              isInProgress ? 'bg-primary-50 text-primary' :
                                'bg-slate-50 text-text-subtle'
                            }`}>
                            {isCompleted ? (
                              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
                              </svg>
                            ) : lesson.type === 'video' ? (
                              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.347a1.125 1.125 0 0 1 0 1.972l-11.54 6.347a1.125 1.125 0 0 1-1.667-.986V5.653Z" />
                              </svg>
                            ) : lesson.type === 'quiz' ? (
                              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.999-1.45 1.827v.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 5.25h.008v.008H12v-.008Z" />
                              </svg>
                            ) : (
                              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
                              </svg>
                            )}
                          </div>
                          <div>
                            <span className="text-sm text-text-body group-hover:text-primary transition-colors">{lesson.title}</span>
                            <span className="text-xs text-text-subtle ml-2">{typeLabel}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {lesson.progress?.quizScore !== undefined && lesson.progress?.quizScore !== null && (
                            <span className="text-xs text-text-muted">{lesson.progress.quizScore}%</span>
                          )}
                          <span className={`status-badge text-[11px] ${isCompleted ? 'bg-success-bg text-success' :
                              isInProgress ? 'bg-primary-50 text-primary' :
                                'bg-slate-50 text-text-subtle'
                            }`}>
                            {isCompleted ? 'Done' : isInProgress ? 'In Progress' : 'Not Started'}
                          </span>
                        </div>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </div>
          )
        })}
      </div>
    </div>
  )
}
