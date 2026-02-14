import { headers as getHeaders } from 'next/headers'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { redirect } from 'next/navigation'

export default async function CompliancePage() {
  const payload = await getPayload({ config: configPromise })
  const headers = await getHeaders()
  const { user } = await payload.auth({ headers })

  if (!user) redirect('/admin/login')

  const canView = ['admin', 'training_manager', 'department_manager'].includes(user.role)
  if (!canView) redirect('/')

  let where: any = {}
  if (user.role === 'department_manager' && user.department) {
    const deptId = typeof user.department === 'object' ? user.department.id : user.department
    where = { assignedDepartment: { equals: deptId } }
  }

  const assignments = await payload.find({
    collection: 'compliance-assignments',
    where,
    depth: 1,
    limit: 100,
  })

  const assignmentsWithStatus = await Promise.all(
    assignments.docs.map(async (assignment) => {
      const assignedUserIds = (assignment.assignedUsers || []).map((u: any) =>
        typeof u === 'object' ? u.id : u
      )
      const courseId = typeof assignment.course === 'object' ? assignment.course.id : assignment.course

      const enrollments = await payload.find({
        collection: 'enrollments',
        where: { and: [{ course: { equals: courseId } }, { user: { in: assignedUserIds } }] },
        depth: 1,
        limit: 1000,
      })

      const completed = enrollments.docs.filter((e) => e.status === 'completed').length
      const total = assignedUserIds.length

      return {
        ...assignment,
        completedCount: completed,
        totalCount: total,
        completionRate: total > 0 ? Math.round((completed / total) * 100) : 0,
      }
    })
  )

  return (
    <div>
      <h2 className="text-2xl font-bold text-gray-900 mb-6">Compliance Dashboard</h2>

      <div className="bg-white rounded-lg border">
        <table className="w-full">
          <thead>
            <tr className="border-b bg-gray-50">
              <th className="text-left px-4 py-3 text-sm font-medium text-gray-500">Course</th>
              <th className="text-left px-4 py-3 text-sm font-medium text-gray-500">Deadline</th>
              <th className="text-left px-4 py-3 text-sm font-medium text-gray-500">Status</th>
              <th className="text-left px-4 py-3 text-sm font-medium text-gray-500">Completion</th>
            </tr>
          </thead>
          <tbody>
            {assignmentsWithStatus.map((item: any) => {
              const course = typeof item.course === 'object' ? item.course : null
              const isOverdue = new Date(item.deadline) < new Date() && item.status !== 'completed'

              return (
                <tr key={item.id} className="border-b last:border-b-0">
                  <td className="px-4 py-3 text-gray-900">{course?.title || 'Unknown'}</td>
                  <td className="px-4 py-3 text-gray-600">{new Date(item.deadline).toLocaleDateString()}</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs px-2 py-1 rounded-full ${
                      isOverdue ? 'bg-red-100 text-red-700' :
                      item.status === 'completed' ? 'bg-green-100 text-green-700' :
                      'bg-yellow-100 text-yellow-700'
                    }`}>
                      {isOverdue ? 'Overdue' : item.status === 'completed' ? 'Completed' : 'Pending'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="w-24 bg-gray-200 rounded-full h-2">
                        <div className="bg-blue-600 h-2 rounded-full" style={{ width: `${item.completionRate}%` }} />
                      </div>
                      <span className="text-sm text-gray-500">{item.completedCount}/{item.totalCount}</span>
                    </div>
                  </td>
                </tr>
              )
            })}
            {assignmentsWithStatus.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-gray-500">No compliance assignments found.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
