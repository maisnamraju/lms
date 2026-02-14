'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

type Props = {
  lesson: any
  progress: any
  enrollmentId: string
  userId: string
}

export function QuizContent({ lesson, progress, enrollmentId, userId }: Props) {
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

  function selectAnswer(questionIndex: number, optionIndex: number) {
    if (submitted) return
    setAnswers((prev) => ({ ...prev, [questionIndex]: optionIndex }))
  }

  async function submitQuiz() {
    setIsSubmitting(true)
    let correct = 0
    questions.forEach((q: any, i: number) => {
      const selectedOption = q.options?.[answers[i]]
      if (selectedOption?.isCorrect) correct++
    })

    const calculatedScore = Math.round((correct / questions.length) * 100)
    setScore(calculatedScore)
    setSubmitted(true)
    const passed = calculatedScore >= passingScore

    try {
      if (progress) {
        await fetch(`/api/lesson-progress/${progress.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            quizScore: calculatedScore,
            attempts: currentAttempts + 1,
            status: passed ? 'completed' : 'in_progress',
          }),
        })
      } else {
        await fetch('/api/lesson-progress', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            user: userId,
            lesson: lesson.id,
            enrollment: enrollmentId,
            quizScore: calculatedScore,
            attempts: 1,
            status: passed ? 'completed' : 'in_progress',
          }),
        })
      }
      router.refresh()
    } catch (err) {
      console.error('Failed to submit quiz:', err)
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
      <div className="text-center py-8">
        <div className="text-green-600 text-4xl mb-2">Passed</div>
        <p className="text-gray-600">Score: {progress.quizScore}%</p>
        <p className="text-sm text-gray-500">Attempts: {progress.attempts}/{maxAttempts}</p>
      </div>
    )
  }

  const canRetry = currentAttempts < maxAttempts && progress?.status !== 'completed'

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-gray-500">Passing score: {passingScore}% | Attempts: {currentAttempts}/{maxAttempts}</p>
      </div>

      <div className="space-y-6">
        {questions.map((q: any, qIndex: number) => (
          <div key={qIndex} className="bg-gray-50 rounded-lg p-4">
            <p className="font-medium text-gray-900 mb-3">{qIndex + 1}. {q.questionText}</p>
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
                    className={`w-full text-left px-4 py-2 rounded-lg border transition-colors ${
                      showResult && isCorrect ? 'border-green-500 bg-green-50' :
                      showResult && isSelected && !isCorrect ? 'border-red-500 bg-red-50' :
                      isSelected ? 'border-blue-500 bg-blue-50' :
                      'border-gray-200 hover:border-gray-300'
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

      {!submitted && (
        <button
          onClick={submitQuiz}
          disabled={isSubmitting || Object.keys(answers).length !== questions.length}
          className="mt-6 px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
        >
          {isSubmitting ? 'Submitting...' : 'Submit Quiz'}
        </button>
      )}

      {submitted && score !== null && (
        <div className={`mt-6 p-4 rounded-lg ${score >= passingScore ? 'bg-green-50' : 'bg-red-50'}`}>
          <p className={`text-lg font-semibold ${score >= passingScore ? 'text-green-700' : 'text-red-700'}`}>
            Score: {score}% — {score >= passingScore ? 'Passed!' : 'Not Passed'}
          </p>
          {score < passingScore && canRetry && (
            <button onClick={retryQuiz} className="mt-2 px-4 py-2 bg-white border rounded-lg hover:bg-gray-50">
              Try Again ({maxAttempts - currentAttempts - 1} attempts remaining)
            </button>
          )}
        </div>
      )}
    </div>
  )
}
