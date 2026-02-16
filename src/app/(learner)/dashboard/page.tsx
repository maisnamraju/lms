import { headers as getHeaders } from 'next/headers'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { redirect } from 'next/navigation'
import Link from 'next/link'

export default async function LearnerDashboard() {
  const payload = await getPayload({ config: configPromise })
  const headers = await getHeaders()
  const { user } = await payload.auth({ headers })

  if (!user) redirect('/login')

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

  const enrollmentIds = enrollments.docs.map((enrollment) => enrollment.id)
  const courseIds = enrollments.docs
    .map((enrollment) =>
      typeof enrollment.course === 'object' ? enrollment.course.id : enrollment.course,
    )
    .filter(Boolean)

  const modules = courseIds.length > 0
    ? await payload.find({
      collection: 'modules',
      where: { course: { in: courseIds } },
      limit: 1000,
      depth: 0,
    })
    : { docs: [] as any[] }

  const moduleCourseMap = new Map<string, string>()
  modules.docs.forEach((module) => {
    const moduleId = String(module.id)
    const moduleCourseId = typeof module.course === 'object' ? module.course.id : module.course
    moduleCourseMap.set(moduleId, String(moduleCourseId))
  })

  const moduleIds = modules.docs.map((module) => module.id)
  const lessons = moduleIds.length > 0
    ? await payload.find({
      collection: 'lessons',
      where: { module: { in: moduleIds } },
      limit: 5000,
      depth: 0,
    })
    : { docs: [] as any[] }

  const lessonIds = lessons.docs.map((lesson) => lesson.id)
  const progressDocs = enrollmentIds.length > 0 && lessonIds.length > 0
    ? await payload.find({
      collection: 'lesson-progress',
      where: {
        and: [
          { enrollment: { in: enrollmentIds } },
          { lesson: { in: lessonIds } },
          { status: { in: ['in_progress', 'completed'] } },
        ],
      },
      limit: 10000,
      depth: 0,
    })
    : { docs: [] as any[] }

  const lessonsPerCourse = new Map<string, number>()
  lessons.docs.forEach((lesson) => {
    const moduleId = String(typeof lesson.module === 'object' ? lesson.module.id : lesson.module)
    const courseId = moduleCourseMap.get(moduleId)
    if (!courseId) return
    lessonsPerCourse.set(courseId, (lessonsPerCourse.get(courseId) || 0) + 1)
  })

  const completedLessonIdsByEnrollment = new Map<string, Set<string>>()
  const startedByEnrollment = new Map<string, boolean>()
  progressDocs.docs.forEach((progress) => {
    const enrollmentId = String(
      typeof progress.enrollment === 'object' ? progress.enrollment.id : progress.enrollment,
    )
    const lessonId = String(typeof progress.lesson === 'object' ? progress.lesson.id : progress.lesson)
    startedByEnrollment.set(enrollmentId, true)

    if (progress.status === 'completed') {
      if (!completedLessonIdsByEnrollment.has(enrollmentId)) {
        completedLessonIdsByEnrollment.set(enrollmentId, new Set<string>())
      }
      completedLessonIdsByEnrollment.get(enrollmentId)?.add(lessonId)
    }
  })

  const enrollmentsWithProgress = enrollments.docs.map((enrollment) => {
    const enrollmentId = String(enrollment.id)
    const courseId = String(typeof enrollment.course === 'object' ? enrollment.course.id : enrollment.course)
    const totalLessons = lessonsPerCourse.get(courseId) || 0
    const completedCount = completedLessonIdsByEnrollment.get(enrollmentId)?.size || 0
    const computedProgress = totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0
    const progressPercent = Math.max(0, Math.min(100, computedProgress))
    const hasStarted = startedByEnrollment.get(enrollmentId) || false
    const computedStatus = progressPercent === 100 ? 'completed' : hasStarted ? 'in_progress' : 'not_started'

    return {
      ...enrollment,
      displayProgress: progressPercent,
      displayStatus: computedStatus,
    }
  })

  const inProgress = enrollmentsWithProgress.filter((e) => e.displayStatus === 'in_progress')
  const overdue = compliance.docs.filter((c) => c.status === 'overdue')
  const enrollmentProgressValues = enrollmentsWithProgress.map((enrollment) =>
    typeof enrollment.displayProgress === 'number' ? enrollment.displayProgress : 0,
  )

  const greeting = (() => {
    const hour = new Date().getHours()
    if (hour < 12) return 'Good morning'
    if (hour < 17) return 'Good afternoon'
    return 'Good evening'
  })()

  const firstName = user.name?.split(' ')[0] || 'there'
  const totalCourses = enrollmentsWithProgress.length
  const overallProgress = totalCourses > 0
    ? Math.round(enrollmentProgressValues.reduce((sum, value) => sum + value, 0) / totalCourses)
    : 0

  return (
    <div>
      {/* Header */}
      <div className="flex items-end justify-between mb-8">
        <div>
          <h1 className="text-2xl font-semibold text-text-heading">{greeting}, {firstName}</h1>
          <p className="text-text-muted text-sm mt-1">Track your training progress and continue where you left off.</p>
        </div>
        {totalCourses > 0 && (
          <div className="text-right hidden md:block">
            <p className="text-xs text-text-subtle uppercase tracking-wider font-medium">Overall Progress</p>
            <p className="text-2xl font-semibold text-text-heading">{overallProgress}%</p>
          </div>
        )}
      </div>

      {/* Overdue alert */}
      {overdue.length > 0 && (
        <div className="card mb-8 border-danger-border bg-danger-bg p-4">
          <div className="flex items-center gap-2 mb-2">
            <svg className="w-4 h-4 text-danger" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
            </svg>
            <h3 className="text-sm font-semibold text-danger">Overdue Training</h3>
          </div>
          {overdue.map((item) => (
            <div key={item.id} className="flex items-center justify-between py-1.5">
              <span className="text-sm text-text-body">{typeof item.course === 'object' ? item.course.title : 'Course'}</span>
              <span className="text-xs text-danger font-medium">Due {new Date(item.deadline).toLocaleDateString()}</span>
            </div>
          ))}
        </div>
      )}

      {/* Continue learning */}
      {inProgress.length > 0 && (
        <div className="mb-10">
          <h2 className="text-base font-semibold text-text-heading mb-4">Continue Learning</h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {inProgress.map((enrollment) => {
              const course = typeof enrollment.course === 'object' ? enrollment.course : null
              if (!course) return null
              const progressPercent = enrollment.displayProgress

              return (
                <Link
                  key={enrollment.id}
                  href={`/dashboard/courses/${course.id}`}
                  className="card card-hover p-5 block group"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-medium text-text-heading group-hover:text-primary transition-colors">{course.title}</h3>
                      {(course as any).description && (
                        <p className="text-sm text-text-muted mt-1 line-clamp-1">{(course as any).description}</p>
                      )}
                    </div>
                    <span className="text-lg font-semibold text-primary ml-4 flex-shrink-0">{progressPercent}%</span>
                  </div>
                  <div className="progress-track h-1.5">
                    <div className="progress-fill h-1.5" style={{ width: `${progressPercent}%` }} />
                  </div>
                  <div className="flex items-center justify-between mt-2">
                    <span className="status-badge bg-primary-50 text-primary">In Progress</span>
                    <span className="text-xs text-text-subtle flex items-center gap-1 group-hover:text-primary transition-colors">
                      Continue
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3" />
                      </svg>
                    </span>
                  </div>
                </Link>
              )
            })}
          </div>
        </div>
      )}

      {/* All courses */}
      <div>
        <h2 className="text-base font-semibold text-text-heading mb-4">All Courses</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {enrollmentsWithProgress.map((enrollment) => {
            const course = typeof enrollment.course === 'object' ? enrollment.course : null
            if (!course) return null
            const progressPercent = enrollment.displayProgress

            const isCompleted = enrollment.displayStatus === 'completed'
            const isInProg = enrollment.displayStatus === 'in_progress'

            return (
              <Link
                key={enrollment.id}
                href={`/dashboard/courses/${course.id}`}
                className="card card-hover p-5 block group"
              >
                <h3 className="font-medium text-text-heading group-hover:text-primary transition-colors mb-1">{course.title}</h3>
                {(course as any).description && (
                  <p className="text-sm text-text-muted mb-4 line-clamp-2">{(course as any).description}</p>
                )}
                <div className="flex items-center justify-between mb-2">
                  <span className={`status-badge ${isCompleted ? 'bg-success-bg text-success' :
                      isInProg ? 'bg-primary-50 text-primary' :
                        'bg-slate-50 text-text-subtle'
                    }`}>
                    {isCompleted ? 'Completed' : isInProg ? 'In Progress' : 'Not Started'}
                  </span>
                  <span className="text-xs font-medium text-text-muted">{progressPercent}%</span>
                </div>
                <div className="progress-track h-1.5">
                  <div className={`h-1.5 rounded-full transition-all duration-500 ${isCompleted ? 'progress-fill-success' : 'progress-fill'}`} style={{ width: `${progressPercent}%` }} />
                </div>
              </Link>
            )
          })}
          {enrollmentsWithProgress.length === 0 && (
            <div className="col-span-full card p-12 text-center">
              <svg className="w-12 h-12 text-text-subtle mx-auto mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 0 0 6 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 0 1 6 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 0 1 6-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0 0 18 18a8.967 8.967 0 0 0-6 2.292m0-14.25v14.25" />
              </svg>
              <p className="text-text-body font-medium">No courses assigned yet</p>
              <p className="text-text-muted text-sm mt-1">Contact your training manager to get started.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
