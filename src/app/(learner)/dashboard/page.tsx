import { headers as getHeaders } from 'next/headers'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { redirect } from 'next/navigation'
import Link from 'next/link'

export default async function LearnerDashboard() {
  const payload = await getPayload({ config: configPromise })
  const headers = await getHeaders()
  const { user } = await payload.auth({ headers })

  if (!user) redirect('/admin/login')

  const enrollments = await payload.find({
    collection: 'enrollments',
    where: { user: { equals: user.id } },
    depth: 1,
    limit: 50,
  })

  const compliance = await payload.find({
    collection: 'compliance-assignments',
    where: {
      or: [
        { assignedUsers: { contains: user.id } },
        ...(user.department
          ? [{ assignedDepartment: { equals: typeof user.department === 'object' ? user.department.id : user.department } }]
          : []),
      ],
    },
    depth: 1,
    limit: 50,
  })

  const inProgress = enrollments.docs.filter((e) => e.status === 'in_progress')
  const notStarted = enrollments.docs.filter((e) => e.status === 'not_started')
  const completed = enrollments.docs.filter((e) => e.status === 'completed')
  const overdue = compliance.docs.filter((c) => c.status === 'overdue')

  return (
    <div>
      <h2 className="text-2xl font-bold text-gray-900 mb-6">My Training Dashboard</h2>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
        <div className="bg-white rounded-lg border p-4">
          <p className="text-sm text-gray-500">In Progress</p>
          <p className="text-2xl font-bold text-blue-600">{inProgress.length}</p>
        </div>
        <div className="bg-white rounded-lg border p-4">
          <p className="text-sm text-gray-500">Not Started</p>
          <p className="text-2xl font-bold text-gray-600">{notStarted.length}</p>
        </div>
        <div className="bg-white rounded-lg border p-4">
          <p className="text-sm text-gray-500">Completed</p>
          <p className="text-2xl font-bold text-green-600">{completed.length}</p>
        </div>
        <div className="bg-white rounded-lg border p-4">
          <p className="text-sm text-gray-500">Overdue</p>
          <p className="text-2xl font-bold text-red-600">{overdue.length}</p>
        </div>
      </div>

      {overdue.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-8">
          <h3 className="text-lg font-semibold text-red-800 mb-2">Overdue Training</h3>
          {overdue.map((item) => (
            <div key={item.id} className="flex items-center justify-between py-2">
              <span className="text-red-700">
                {typeof item.course === 'object' ? item.course.title : 'Course'}
              </span>
              <span className="text-sm text-red-500">
                Due: {new Date(item.deadline).toLocaleDateString()}
              </span>
            </div>
          ))}
        </div>
      )}

      <h3 className="text-lg font-semibold text-gray-900 mb-4">My Courses</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {enrollments.docs.map((enrollment) => {
          const course = typeof enrollment.course === 'object' ? enrollment.course : null
          if (!course) return null

          return (
            <Link
              key={enrollment.id}
              href={`/dashboard/courses/${course.id}`}
              className="bg-white rounded-lg border hover:border-blue-300 transition-colors p-4 block"
            >
              <h4 className="font-medium text-gray-900 mb-2">{course.title}</h4>
              <div className="flex items-center justify-between">
                <span
                  className={`text-xs px-2 py-1 rounded-full ${
                    enrollment.status === 'completed'
                      ? 'bg-green-100 text-green-700'
                      : enrollment.status === 'in_progress'
                        ? 'bg-blue-100 text-blue-700'
                        : 'bg-gray-100 text-gray-700'
                  }`}
                >
                  {enrollment.status === 'not_started' ? 'Not Started' : enrollment.status === 'in_progress' ? 'In Progress' : 'Completed'}
                </span>
                <span className="text-sm text-gray-500">{enrollment.progress}%</span>
              </div>
              <div className="mt-2 w-full bg-gray-200 rounded-full h-2">
                <div className="bg-blue-600 h-2 rounded-full transition-all" style={{ width: `${enrollment.progress}%` }} />
              </div>
            </Link>
          )
        })}
        {enrollments.docs.length === 0 && (
          <p className="text-gray-500 col-span-full">No courses assigned yet.</p>
        )}
      </div>
    </div>
  )
}
