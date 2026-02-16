import type { Endpoint } from 'payload'
import { addDataAndFileToRequest, headersWithCors } from 'payload'

export const bulkEnrollEndpoint: Endpoint = {
  path: '/bulk-enroll',
  method: 'post',
  handler: async (req) => {
    if (!req.user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }

    if (!['admin', 'training_manager'].includes(req.user.role)) {
      return Response.json({ error: 'Forbidden' }, { status: 403 })
    }

    await addDataAndFileToRequest(req)
    const { courseId, departmentId, userIds } = req.data as {
      courseId: string
      departmentId?: string
      userIds?: string[]
    }

    if (!courseId) {
      return Response.json({ error: 'courseId is required' }, { status: 400 })
    }

    let targetUserIds: string[] = userIds || []

    if (departmentId) {
      const usersInDept = await req.payload.find({
        collection: 'users',
        where: { department: { equals: departmentId } },
        limit: 1000,
        depth: 0,
      })
      targetUserIds = usersInDept.docs.map((u) => String(u.id))
    }

    if (targetUserIds.length === 0) {
      return Response.json({ error: 'No users to enroll' }, { status: 400 })
    }

    // Check for existing enrollments to avoid duplicates
    const existing = await req.payload.find({
      collection: 'enrollments',
      where: {
        and: [
          { course: { equals: courseId } },
          { user: { in: targetUserIds } },
        ],
      },
      limit: 1000,
      depth: 0,
    })

    const existingUserIds = new Set(
      existing.docs.map((e) => String(typeof e.user === 'object' ? e.user.id : e.user))
    )
    const newUserIds = targetUserIds.filter((id) => !existingUserIds.has(id))

    const enrollments = await Promise.all(
      newUserIds.map((userId) =>
        req.payload.create({
          collection: 'enrollments',
          data: {
            user: Number(userId),
            course: Number(courseId),
            enrolledBy: Number(req.user!.id),
          },
        })
      )
    )

    return Response.json(
      { enrolled: enrollments.length, skipped: targetUserIds.length - newUserIds.length },
      { headers: headersWithCors({ headers: new Headers(), req }) }
    )
  },
}
