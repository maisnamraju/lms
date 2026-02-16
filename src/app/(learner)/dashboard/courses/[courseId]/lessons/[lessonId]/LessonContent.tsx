'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { QuizContent } from './QuizContent'
import { VideoPlayer } from './VideoPlayer'

type Props = {
  lesson: any
  progress: any
  enrollmentId: string
  userId: string
  courseId: string
  nextLesson: { id: string; title: string } | null
}

export function LessonContent({ lesson, progress, enrollmentId, userId, courseId, nextLesson }: Props) {
  const router = useRouter()
  const [isCompleting, setIsCompleting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const isCompleted = progress?.status === 'completed'

  async function markComplete() {
    setIsCompleting(true)
    setError(null)
    try {
      let res: Response
      if (progress) {
        res = await fetch(`/api/lesson-progress/${progress.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ status: 'completed' }),
        })
      } else {
        res = await fetch('/api/lesson-progress', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            user: Number(userId),
            lesson: lesson.id,
            enrollment: Number(enrollmentId),
            status: 'completed',
          }),
        })
      }
      if (!res.ok) {
        const body = await res.json().catch(() => null)
        throw new Error(body?.errors?.[0]?.message || `Failed to save progress (${res.status})`)
      }
      router.refresh()
    } catch (err) {
      console.error('Failed to mark complete:', err)
      setError(err instanceof Error ? err.message : 'Failed to save progress. Please try again.')
    } finally {
      setIsCompleting(false)
    }
  }

  return (
    <div className="card p-6">
      {lesson.type === 'video' && lesson.video && (
        <div className="mb-8">
          <VideoPlayer
            src={typeof lesson.video === 'object' ? lesson.video.url : ''}
            title={lesson.title}
          />
        </div>
      )}

      {(lesson.type === 'document' || lesson.type === 'slide') && lesson.document && (
        <div className="mb-6">
          <a
            href={typeof lesson.document === 'object' ? lesson.document.url : '#'}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary-light transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" />
            </svg>
            View Document
          </a>
        </div>
      )}

      {lesson.content && lesson.type !== 'quiz' && (
        <div className="prose prose-slate max-w-none mb-6">
          <p className="text-text-body">Rich text content renders here.</p>
        </div>
      )}

      {lesson.type === 'quiz' && (
        <QuizContent lesson={lesson} progress={progress} enrollmentId={enrollmentId} userId={userId} courseId={courseId} nextLesson={nextLesson} />
      )}

      {error && (
        <div className="mt-4 p-3 rounded-lg bg-danger-bg border border-danger-border text-danger text-sm">
          {error}
        </div>
      )}

      {!isCompleted && lesson.type !== 'quiz' && (
        <div className="flex items-center gap-3 mt-6 pt-6 border-t border-border">
          <button
            onClick={markComplete}
            disabled={isCompleting}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-success text-white text-sm font-medium rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
            </svg>
            {isCompleting ? 'Saving...' : 'Mark as Complete'}
          </button>
        </div>
      )}

      {isCompleted && (
        <div className="flex items-center gap-3 mt-6 pt-6 border-t border-border">
          <div className="status-badge bg-success-bg text-success">
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
            </svg>
            Completed
          </div>
          {nextLesson && (
            <Link
              href={`/dashboard/courses/${courseId}/lessons/${nextLesson.id}`}
              className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary-light transition-colors"
            >
              Next Lesson
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3" />
              </svg>
            </Link>
          )}
        </div>
      )}
    </div>
  )
}
