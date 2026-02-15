import { getPayload } from 'payload'
import configPromise from '@payload-config'
import Link from 'next/link'

const categoryLabels: Record<string, string> = {
  onboarding: 'Onboarding',
  compliance: 'Compliance',
  technical: 'Technical',
  leadership: 'Leadership',
  safety: 'Safety',
  other: 'Other',
}

export default async function LandingPage() {
  const payload = await getPayload({ config: configPromise })

  const courses = await payload.find({
    collection: 'courses',
    where: { _status: { equals: 'published' } },
    limit: 50,
    sort: '-createdAt',
    overrideAccess: true,
  })

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-gray-50 to-gray-100" />
        <div className="relative max-w-6xl mx-auto px-6 py-24 md:py-32">
          <h1 className="text-4xl md:text-5xl font-semibold tracking-tight text-gray-900 max-w-2xl">
            Grow your skills, advance your career
          </h1>
          <p className="mt-4 text-lg text-gray-500 max-w-xl">
            Browse our catalog of professional training courses. From compliance to technical skills, find what you need to succeed.
          </p>
          <div className="mt-8 flex items-center gap-3">
            <a
              href="#courses"
              className="px-6 py-3 bg-gray-900 text-white text-sm font-medium rounded-lg hover:bg-gray-800 transition-colors"
            >
              Browse Courses
            </a>
            <Link
              href="/request-access"
              className="px-6 py-3 border border-gray-300 text-sm font-medium rounded-lg text-gray-700 hover:border-gray-400 transition-colors"
            >
              Request Access
            </Link>
          </div>
        </div>
      </section>

      {/* Course Catalog */}
      <section id="courses" className="max-w-6xl mx-auto px-6 py-16">
        <h2 className="text-2xl font-semibold tracking-tight text-gray-900 mb-8">
          All Courses
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {courses.docs.map((course) => (
            <Link
              key={course.id}
              href={`/courses/${course.id}`}
              className="group block border border-gray-200 rounded-xl p-6 hover:border-gray-300 hover:shadow-sm transition-all"
            >
              {course.category && (
                <span className="inline-block text-xs font-medium text-gray-500 uppercase tracking-wider mb-3">
                  {categoryLabels[course.category] || course.category}
                </span>
              )}
              <h3 className="text-lg font-medium text-gray-900 group-hover:text-gray-700 transition-colors">
                {course.title}
              </h3>
              {course.description && (
                <p className="mt-2 text-sm text-gray-500 line-clamp-2">
                  {course.description}
                </p>
              )}
              <div className="mt-4 flex items-center gap-4 text-xs text-gray-400">
                {course.estimatedDuration && (
                  <span>{course.estimatedDuration} min</span>
                )}
                <span className="text-gray-900 font-medium group-hover:underline">
                  View course →
                </span>
              </div>
            </Link>
          ))}
        </div>
        {courses.docs.length === 0 && (
          <p className="text-gray-400 text-center py-12">No courses available yet.</p>
        )}
      </section>
    </>
  )
}
