import type { CollectionAfterChangeHook } from 'payload'

export const calculateProgress: CollectionAfterChangeHook = async ({
  doc,
  previousDoc,
  req,
  operation,
}) => {
  if (operation !== 'create' && operation !== 'update' && operation !== 'delete') return doc

  const { payload } = req
  const progressDoc = doc || previousDoc
  if (!progressDoc?.enrollment) return doc

  const enrollmentId =
    typeof progressDoc.enrollment === 'object' ? progressDoc.enrollment.id : progressDoc.enrollment

  // Get the enrollment to find the course
  let enrollment: any
  try {
    enrollment = await payload.findByID({
      collection: 'enrollments',
      id: enrollmentId,
      depth: 0,
    })
  } catch {
    return doc
  }

  const courseId = typeof enrollment.course === 'object' ? enrollment.course.id : enrollment.course

  // Get all modules for this course
  const modules = await payload.find({
    collection: 'modules',
    where: { course: { equals: courseId } },
    limit: 100,
    depth: 0,
  })

  // Get all lessons for these modules
  const moduleIds = modules.docs.map((m) => m.id)

  if (moduleIds.length === 0) {
    await payload.update({
      collection: 'enrollments',
      id: enrollmentId,
      data: { progress: 0, status: 'not_started', completedAt: null },
    })
    return doc
  }

  const lessons = await payload.find({
    collection: 'lessons',
    where: { module: { in: moduleIds } },
    limit: 1000,
    depth: 0,
  })

  const totalLessons = lessons.totalDocs
  if (totalLessons === 0) {
    await payload.update({
      collection: 'enrollments',
      id: enrollmentId,
      data: { progress: 0, status: 'not_started', completedAt: null },
    })
    return doc
  }

  const lessonIds = lessons.docs.map((lesson) => lesson.id)

  // Count completed lessons for this enrollment
  const completedProgress = await payload.find({
    collection: 'lesson-progress',
    where: {
      and: [
        { enrollment: { equals: enrollmentId } },
        { lesson: { in: lessonIds } },
        { status: { equals: 'completed' } },
      ],
    },
    limit: 1000,
    depth: 0,
  })

  const completedLessonIds = new Set(
    completedProgress.docs.map((progress) =>
      typeof progress.lesson === 'object' ? progress.lesson.id : progress.lesson,
    ),
  )

  const startedProgress = await payload.find({
    collection: 'lesson-progress',
    where: {
      and: [
        { enrollment: { equals: enrollmentId } },
        { lesson: { in: lessonIds } },
        { status: { in: ['in_progress', 'completed'] } },
      ],
    },
    limit: 1,
    depth: 0,
  })

  const completedCount = completedLessonIds.size
  const progress = Math.min(100, Math.round((completedCount / totalLessons) * 100))
  const hasStarted = startedProgress.totalDocs > 0

  // Update enrollment
  const updateData: Record<string, any> = { progress }
  if (progress === 100) {
    updateData.status = 'completed'
    updateData.completedAt = new Date().toISOString()
  } else if (hasStarted) {
    updateData.status = 'in_progress'
    updateData.completedAt = null
  } else {
    updateData.status = 'not_started'
    updateData.completedAt = null
  }

  await payload.update({
    collection: 'enrollments',
    id: enrollmentId,
    data: updateData,
  })

  return doc
}
