import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { draftMode } from 'next/headers'
import { notFound } from 'next/navigation'
import Link from 'next/link'

const categoryLabels: Record<string, string> = {
  onboarding: 'Onboarding',
  compliance: 'Compliance',
  technical: 'Technical',
  leadership: 'Leadership',
  safety: 'Safety',
  other: 'Other',
}

type Props = { params: Promise<{ courseId: string }> }

export default async function GuestCoursePage({ params }: Props) {
  const { courseId } = await params
  const { isEnabled: isDraft } = await draftMode()
  const payload = await getPayload({ config: configPromise })

  let course
  try {
    course = await payload.findByID({
      collection: 'courses',
      id: courseId,
      depth: 0,
      overrideAccess: true,
      draft: isDraft,
    })
  } catch {
    notFound()
  }

  if (!course || (!isDraft && course._status !== 'published')) notFound()

  const modules = await payload.find({
    collection: 'modules',
    where: { course: { equals: courseId } },
    sort: 'order',
    limit: 100,
    overrideAccess: true,
  })

  const modulesWithLessons = await Promise.all(
    modules.docs.map(async (mod) => {
      const lessons = await payload.find({
        collection: 'lessons',
        where: { module: { equals: mod.id } },
        sort: 'order',
        limit: 100,
        depth: 1,
        overrideAccess: true,
      })
      return { ...mod, lessons: lessons.docs }
    }),
  )

  // Find first video lesson for preview
  const firstVideoLesson = modulesWithLessons
    .flatMap((m) => m.lessons)
    .find((l) => l.type === 'video' && l.video)

  const videoUrl =
    firstVideoLesson?.video && typeof firstVideoLesson.video === 'object'
      ? firstVideoLesson.video.url
      : null

  const totalLessons = modulesWithLessons.reduce((sum, m) => sum + m.lessons.length, 0)

  return (
    <div className="max-w-4xl mx-auto px-6 py-12">
      {isDraft && (
        <div className="mb-6 flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50 px-4 py-3">
          <p className="text-sm font-medium text-amber-800">
            Preview Mode — This is a draft and not yet published.
          </p>
          <a
            href={`/exit-preview?url=/courses/${courseId}`}
            className="text-sm font-medium text-amber-700 underline hover:text-amber-900"
          >
            Exit Preview
          </a>
        </div>
      )}

      <Link href="/" className="text-sm text-gray-400 hover:text-gray-600 transition-colors mb-6 block">
        ← Back to courses
      </Link>

      {course.category && (
        <span className="inline-block text-xs font-medium text-gray-500 uppercase tracking-wider mb-2">
          {categoryLabels[course.category] || course.category}
        </span>
      )}

      <h1 className="text-3xl font-semibold tracking-tight text-gray-900 mb-3">
        {course.title}
      </h1>

      {course.description && (
        <p className="text-gray-500 text-lg mb-6 max-w-2xl">{course.description}</p>
      )}

      <div className="flex items-center gap-6 text-sm text-gray-400 mb-10">
        {course.estimatedDuration && <span>{course.estimatedDuration} min estimated</span>}
        <span>{modules.docs.length} modules</span>
        <span>{totalLessons} lessons</span>
      </div>

      {/* Video Preview */}
      {videoUrl && (
        <div className="mb-10">
          <h2 className="text-sm font-medium text-gray-500 uppercase tracking-wider mb-3">Preview</h2>
          <video
            controls
            className="w-full rounded-xl border border-gray-200"
            src={videoUrl}
          >
            Your browser does not support the video tag.
          </video>
        </div>
      )}

      {/* Course Outline */}
      <h2 className="text-sm font-medium text-gray-500 uppercase tracking-wider mb-4">Course Outline</h2>
      <div className="space-y-4">
        {modulesWithLessons.map((mod) => (
          <div key={mod.id} className="border border-gray-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3 bg-gray-50 border-b border-gray-100">
              <h3 className="font-medium text-gray-900">{mod.title}</h3>
            </div>
            <ul className="divide-y divide-gray-100">
              {mod.lessons.map((lesson: any) => (
                <li key={lesson.id} className="px-5 py-3 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="text-gray-400 text-sm">
                      {lesson.type === 'video'
                        ? '▶'
                        : lesson.type === 'quiz'
                          ? '?'
                          : '◻'}
                    </span>
                    <span className="text-sm text-gray-700">{lesson.title}</span>
                  </div>
                  {lesson.duration && (
                    <span className="text-xs text-gray-400">{lesson.duration} min</span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      {/* CTA */}
      <div className="mt-12 text-center border border-gray-200 rounded-xl p-8">
        <p className="text-gray-500 mb-4">Want to enroll in this course?</p>
        <Link
          href="/request-access"
          className="inline-block px-6 py-3 bg-gray-900 text-white text-sm font-medium rounded-lg hover:bg-gray-800 transition-colors"
        >
          Request Access
        </Link>
      </div>
    </div>
  )
}
