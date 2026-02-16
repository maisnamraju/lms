'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

type Lesson = {
  id: number | string
  title: string
  type: string
  duration: number | null | undefined
  status: string
}

type Module = {
  id: number | string
  title: string
  order: number
  lessons: Lesson[]
}

type Props = {
  courseId: string
  modules: Module[]
}

const typeIcons: Record<string, React.ReactNode> = {
  video: (
    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.347a1.125 1.125 0 0 1 0 1.972l-11.54 6.347a1.125 1.125 0 0 1-1.667-.986V5.653Z" />
    </svg>
  ),
  quiz: (
    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.999-1.45 1.827v.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 5.25h.008v.008H12v-.008Z" />
    </svg>
  ),
  document: (
    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
    </svg>
  ),
}

const checkIcon = (
  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
    <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
  </svg>
)

export function CourseNav({ courseId, modules }: Props) {
  const pathname = usePathname()

  return (
    <nav className="py-2">
      {modules.map((mod, modIndex) => {
        const modCompleted = mod.lessons.filter((l) => l.status === 'completed').length
        const modTotal = mod.lessons.length
        const allDone = modCompleted === modTotal && modTotal > 0

        return (
          <div key={mod.id} className="mb-1">
            {/* Module header */}
            <div className="px-4 py-2 flex items-center gap-2">
              <span
                className={`w-5 h-5 rounded flex items-center justify-center text-[10px] font-semibold flex-shrink-0 ${
                  allDone
                    ? 'bg-success-bg text-success'
                    : 'bg-slate-100 text-text-subtle'
                }`}
              >
                {allDone ? checkIcon : modIndex + 1}
              </span>
              <span className="text-xs font-semibold text-text-muted uppercase tracking-wider truncate">
                {mod.title}
              </span>
              <span className="text-[10px] text-text-subtle ml-auto flex-shrink-0">
                {modCompleted}/{modTotal}
              </span>
            </div>

            {/* Lessons */}
            <ul>
              {mod.lessons.map((lesson) => {
                const lessonPath = `/dashboard/courses/${courseId}/lessons/${lesson.id}`
                const isActive = pathname === lessonPath
                const isCompleted = lesson.status === 'completed'
                const isInProgress = lesson.status === 'in_progress'

                return (
                  <li key={lesson.id}>
                    <Link
                      href={lessonPath}
                      className={`flex items-center gap-2.5 px-4 py-2 mx-2 rounded-md text-sm transition-colors ${
                        isActive
                          ? 'bg-primary-50 text-primary font-medium'
                          : 'text-text-body hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded flex items-center justify-center flex-shrink-0 ${
                          isCompleted
                            ? 'bg-success-bg text-success'
                            : isActive
                              ? 'bg-primary text-white'
                              : isInProgress
                                ? 'bg-primary-50 text-primary'
                                : 'bg-slate-100 text-text-subtle'
                        }`}
                      >
                        {isCompleted
                          ? checkIcon
                          : typeIcons[lesson.type] || typeIcons.document}
                      </span>
                      <span className="truncate text-[13px] leading-tight">{lesson.title}</span>
                      {lesson.duration && (
                        <span className="text-[10px] text-text-subtle ml-auto flex-shrink-0">
                          {lesson.duration}m
                        </span>
                      )}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        )
      })}
    </nav>
  )
}
