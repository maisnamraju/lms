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

  if (!user) redirect('/admin/login')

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

  return (
    <div>
      <Link href="/dashboard" className="text-blue-600 hover:underline text-sm mb-4 block">&larr; Back to Dashboard</Link>
      <h2 className="text-2xl font-bold text-gray-900 mb-2">{course.title}</h2>
      {course.description && <p className="text-gray-600 mb-6">{course.description}</p>}

      <div className="bg-white rounded-lg border p-4 mb-6">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium text-gray-700">Overall Progress</span>
          <span className="text-sm text-gray-500">{enrollment.progress}%</span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-3">
          <div className="bg-blue-600 h-3 rounded-full transition-all" style={{ width: `${enrollment.progress}%` }} />
        </div>
      </div>

      <div className="space-y-6">
        {modulesWithLessons.map((mod) => (
          <div key={mod.id} className="bg-white rounded-lg border">
            <div className="px-4 py-3 border-b bg-gray-50">
              <h3 className="font-semibold text-gray-900">{mod.title}</h3>
            </div>
            <ul>
              {mod.lessons.map((lesson: any) => (
                <li key={lesson.id} className="border-b last:border-b-0">
                  <Link
                    href={`/dashboard/courses/${courseId}/lessons/${lesson.id}`}
                    className="flex items-center justify-between px-4 py-3 hover:bg-gray-50"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-lg">
                        {lesson.type === 'video' ? '\uD83C\uDFAC' : lesson.type === 'document' ? '\uD83D\uDCC4' : lesson.type === 'quiz' ? '\uD83D\uDCDD' : lesson.type === 'slide' ? '\uD83D\uDCCA' : '\uD83D\uDCDA'}
                      </span>
                      <span className="text-gray-900">{lesson.title}</span>
                    </div>
                    <span className={`text-xs px-2 py-1 rounded-full ${
                      lesson.progress?.status === 'completed' ? 'bg-green-100 text-green-700' :
                      lesson.progress?.status === 'in_progress' ? 'bg-blue-100 text-blue-700' :
                      'bg-gray-100 text-gray-700'
                    }`}>
                      {lesson.progress?.status === 'completed' ? 'Done' : lesson.progress?.status === 'in_progress' ? 'In Progress' : 'Not Started'}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  )
}
