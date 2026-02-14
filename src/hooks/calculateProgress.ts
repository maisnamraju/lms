import type { CollectionAfterChangeHook } from 'payload'

export const calculateProgress: CollectionAfterChangeHook = async ({
  doc,
  req,
  operation,
}) => {
  if (operation !== 'create' && operation !== 'update') return doc
  if (doc.status !== 'completed') return doc

  const { payload } = req
  const enrollmentId = typeof doc.enrollment === 'object' ? doc.enrollment.id : doc.enrollment

  // Get the enrollment to find the course
  const enrollment = await payload.findByID({
    collection: 'enrollments',
    id: enrollmentId,
    depth: 0,
  })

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

  if (moduleIds.length === 0) return doc

  const lessons = await payload.find({
    collection: 'lessons',
    where: { module: { in: moduleIds } },
    limit: 1000,
    depth: 0,
  })

  const totalLessons = lessons.totalDocs
  if (totalLessons === 0) return doc

  // Count completed lessons for this enrollment
  const completedProgress = await payload.find({
    collection: 'lesson-progress',
    where: {
      and: [
        { enrollment: { equals: enrollmentId } },
        { status: { equals: 'completed' } },
      ],
    },
    limit: 0,
    depth: 0,
  })

  const completedCount = completedProgress.totalDocs
  const progress = Math.round((completedCount / totalLessons) * 100)

  // Update enrollment
  const updateData: Record<string, any> = { progress }
  if (progress === 100) {
    updateData.status = 'completed'
    updateData.completedAt = new Date().toISOString()
  } else if (progress > 0) {
    updateData.status = 'in_progress'
  }

  await payload.update({
    collection: 'enrollments',
    id: enrollmentId,
    data: updateData,
  })

  return doc
}
