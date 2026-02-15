import { headers as getHeaders } from 'next/headers'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { redirect, notFound } from 'next/navigation'
import Link from 'next/link'
import { LessonContent } from './LessonContent'

type Props = { params: Promise<{ courseId: string; lessonId: string }> }

export default async function LessonPage({ params }: Props) {
  const { courseId, lessonId } = await params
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

  const lesson = await payload.findByID({ collection: 'lessons', id: lessonId, depth: 1 })
  if (!lesson) notFound()

  const progressResult = await payload.find({
    collection: 'lesson-progress',
    where: { and: [{ lesson: { equals: lessonId } }, { enrollment: { equals: enrollment.id } }] },
    limit: 1,
  })
  const progress = progressResult.docs[0] || null

  return (
    <div>
      <Link href={`/dashboard/courses/${courseId}`} className="text-blue-600 hover:underline text-sm mb-4 block">&larr; Back to Course</Link>
      <h2 className="text-2xl font-bold text-gray-900 mb-6">{lesson.title}</h2>
      <LessonContent
        lesson={JSON.parse(JSON.stringify(lesson))}
        progress={progress ? JSON.parse(JSON.stringify(progress)) : null}
        enrollmentId={String(enrollment.id)}
        userId={String(user.id)}
        courseId={courseId}
      />
    </div>
  )
}
