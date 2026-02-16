'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

type Props = {
  lesson: any
  progress: any
  enrollmentId: string
  userId: string
  courseId: string
  nextLesson: { id: string; title: string } | null
}

export function QuizContent({ lesson, progress, enrollmentId, userId, courseId, nextLesson }: Props) {
  const router = useRouter()
  const quiz = lesson.quiz
  const questions = quiz?.questions || []
  const maxAttempts = quiz?.maxAttempts || 3
  const passingScore = quiz?.passingScore || 70
  const currentAttempts = progress?.attempts || 0

  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [submitted, setSubmitted] = useState(false)
  const [score, setScore] = useState<number | null>(progress?.quizScore ?? null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function selectAnswer(questionIndex: number, optionIndex: number) {
    if (submitted) return
    setAnswers((prev) => ({ ...prev, [questionIndex]: optionIndex }))
  }

  async function submitQuiz() {
    setIsSubmitting(true)
    setError(null)
    let correct = 0
    questions.forEach((q: any, i: number) => {
      const selectedOption = q.options?.[answers[i]]
      if (selectedOption?.isCorrect) correct++
    })

    const calculatedScore = Math.round((correct / questions.length) * 100)
    const passed = calculatedScore >= passingScore

    try {
      let res: Response
      if (progress) {
        res = await fetch(`/api/lesson-progress/${progress.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            quizScore: calculatedScore,
            attempts: currentAttempts + 1,
            status: passed ? 'completed' : 'in_progress',
          }),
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
            quizScore: calculatedScore,
            attempts: 1,
            status: passed ? 'completed' : 'in_progress',
          }),
        })
      }
      if (!res.ok) {
        const body = await res.json().catch(() => null)
        throw new Error(body?.errors?.[0]?.message || `Failed to save quiz (${res.status})`)
      }
      setScore(calculatedScore)
      setSubmitted(true)
      router.refresh()
    } catch (err) {
      console.error('Failed to submit quiz:', err)
      setError(err instanceof Error ? err.message : 'Failed to save quiz. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  function retryQuiz() {
    setAnswers({})
    setSubmitted(false)
    setScore(null)
  }

  if (progress?.status === 'completed') {
    return (
      <div className="text-center py-10">
        <div className="w-14 h-14 rounded-full bg-success-bg mx-auto mb-4 flex items-center justify-center">
          <svg className="w-7 h-7 text-success" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
          </svg>
        </div>
        <p className="text-lg font-semibold text-success mb-1">Passed</p>
        <p className="text-text-body">Score: {progress.quizScore}%</p>
        <p className="text-sm text-text-muted mt-1">Attempts: {progress.attempts}/{maxAttempts}</p>
        {nextLesson && (
          <Link
            href={`/dashboard/courses/${courseId}/lessons/${nextLesson.id}`}
            className="inline-flex items-center gap-2 mt-4 px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary-light transition-colors"
          >
            Next Lesson
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3" />
            </svg>
          </Link>
        )}
      </div>
    )
  }

  const canRetry = currentAttempts < maxAttempts && progress?.status !== 'completed'

  return (
    <div>
      {/* Quiz info bar */}
      <div className="flex items-center justify-between px-4 py-3 bg-slate-50 rounded-lg mb-6">
        <div className="flex items-center gap-4 text-sm text-text-muted">
          <span className="flex items-center gap-1.5">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 0 1 3 19.875v-6.75ZM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V8.625ZM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V4.125Z" />
            </svg>
            Passing: {passingScore}%
          </span>
          <span className="flex items-center gap-1.5">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182M2.985 19.644l3.181-3.182" />
            </svg>
            Attempts: {currentAttempts}/{maxAttempts}
          </span>
        </div>
        <span className="text-sm font-medium text-text-body">{questions.length} Questions</span>
      </div>

      {/* Questions */}
      <div className="space-y-5">
        {questions.map((q: any, qIndex: number) => (
          <div key={qIndex} className="border border-border rounded-lg p-5">
            <p className="text-sm font-medium text-text-heading mb-3">
              <span className="text-text-subtle mr-1.5">{qIndex + 1}.</span>
              {q.questionText}
            </p>
            <div className="space-y-2">
              {q.options?.map((option: any, oIndex: number) => {
                const isSelected = answers[qIndex] === oIndex
                const showResult = submitted
                const isCorrect = option.isCorrect

                return (
                  <button
                    key={oIndex}
                    onClick={() => selectAnswer(qIndex, oIndex)}
                    disabled={submitted}
                    className={`w-full text-left px-4 py-2.5 rounded-lg border text-sm transition-colors ${showResult && isCorrect
                        ? 'border-success bg-success-bg text-success'
                        : showResult && isSelected && !isCorrect
                          ? 'border-danger bg-danger-bg text-danger'
                          : isSelected
                            ? 'border-primary bg-primary-50 text-primary'
                            : 'border-border hover:border-border-hover text-text-body hover:bg-slate-50'
                      }`}
                  >
                    {option.text}
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Error message */}
      {error && (
        <div className="mt-4 p-3 rounded-lg bg-danger-bg border border-danger-border text-danger text-sm">
          {error}
        </div>
      )}

      {/* Submit button */}
      {!submitted && (
        <div className="mt-6 pt-6 border-t border-border">
          <button
            onClick={submitQuiz}
            disabled={isSubmitting || Object.keys(answers).length !== questions.length}
            className="px-5 py-2.5 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary-light transition-colors disabled:opacity-50"
          >
            {isSubmitting ? 'Submitting...' : 'Submit Answers'}
          </button>
        </div>
      )}

      {/* Result */}
      {submitted && score !== null && (
        <div className={`mt-6 p-5 rounded-lg border ${score >= passingScore ? 'bg-success-bg border-success-border' : 'bg-danger-bg border-danger-border'}`}>
          <div className="flex items-center gap-3 mb-2">
            {score >= passingScore ? (
              <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center">
                <svg className="w-4.5 h-4.5 text-success" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
                </svg>
              </div>
            ) : (
              <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center">
                <svg className="w-4.5 h-4.5 text-danger" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                </svg>
              </div>
            )}
            <div>
              <p className={`text-base font-semibold ${score >= passingScore ? 'text-success' : 'text-danger'}`}>
                {score}% — {score >= passingScore ? 'Passed' : 'Not Passed'}
              </p>
            </div>
          </div>
          {score < passingScore && canRetry && (
            <button
              onClick={retryQuiz}
              className="mt-3 px-4 py-2 bg-white border border-border rounded-lg text-sm font-medium text-text-body hover:bg-slate-50 transition-colors"
            >
              Try Again ({maxAttempts - currentAttempts - 1} attempts remaining)
            </button>
          )}
          {score >= passingScore && nextLesson && (
            <Link
              href={`/dashboard/courses/${courseId}/lessons/${nextLesson.id}`}
              className="inline-flex items-center gap-2 mt-3 px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary-light transition-colors"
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
