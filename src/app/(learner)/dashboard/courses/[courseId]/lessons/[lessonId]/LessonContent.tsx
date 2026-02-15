'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { QuizContent } from './QuizContent'

type Props = {
  lesson: any
  progress: any
  enrollmentId: string
  userId: string
  courseId: string
}

export function LessonContent({ lesson, progress, enrollmentId, userId, courseId }: Props) {
  const router = useRouter()
  const [isCompleting, setIsCompleting] = useState(false)
  const isCompleted = progress?.status === 'completed'

  async function markComplete() {
    setIsCompleting(true)
    try {
      if (progress) {
        await fetch(`/api/lesson-progress/${progress.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'completed' }),
        })
      } else {
        await fetch('/api/lesson-progress', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            user: userId,
            lesson: lesson.id,
            enrollment: enrollmentId,
            status: 'completed',
          }),
        })
      }
      router.refresh()
    } catch (err) {
      console.error('Failed to mark complete:', err)
    } finally {
      setIsCompleting(false)
    }
  }

  return (
    <div className="bg-white rounded-lg border p-6">
      {lesson.type === 'video' && lesson.video && (
        <div className="mb-6">
          <video controls className="w-full rounded-lg" src={typeof lesson.video === 'object' ? lesson.video.url : ''}>
            Your browser does not support the video tag.
          </video>
        </div>
      )}

      {(lesson.type === 'document' || lesson.type === 'slide') && lesson.document && (
        <div className="mb-6">
          <a href={typeof lesson.document === 'object' ? lesson.document.url : '#'} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
            View Document
          </a>
        </div>
      )}

      {lesson.content && lesson.type !== 'quiz' && (
        <div className="prose max-w-none mb-6">
          <p className="text-gray-600">Rich text content renders here.</p>
        </div>
      )}

      {lesson.type === 'quiz' && (
        <QuizContent lesson={lesson} progress={progress} enrollmentId={enrollmentId} userId={userId} />
      )}

      {!isCompleted && lesson.type !== 'quiz' && (
        <button onClick={markComplete} disabled={isCompleting} className="mt-4 px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50">
          {isCompleting ? 'Saving...' : 'Mark as Complete'}
        </button>
      )}

      {isCompleted && (
        <div className="mt-4 flex items-center gap-2 text-green-700">
          <span>Completed</span>
        </div>
      )}
    </div>
  )
}
