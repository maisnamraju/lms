import { headers as getHeaders } from 'next/headers'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { redirect, notFound } from 'next/navigation'

type Props = { params: Promise<{ courseId: string }> }

export default async function LeaderboardPage({ params }: Props) {
  const { courseId } = await params
  const payload = await getPayload({ config: configPromise })
  const headers = await getHeaders()
  const { user } = await payload.auth({ headers })

  if (!user) redirect('/login')

  // Verify current user is enrolled
  const myEnrollment = await payload.find({
    collection: 'enrollments',
    where: { and: [{ user: { equals: user.id } }, { course: { equals: courseId } }] },
    limit: 1,
  })
  if (myEnrollment.docs.length === 0) notFound()

  // Fetch all enrollments for this course (override access to see all users)
  const enrollments = await payload.find({
    collection: 'enrollments',
    where: { course: { equals: courseId } },
    depth: 1,
    limit: 500,
    overrideAccess: true,
  })

  // For each enrollment, sum quiz scores from lesson-progress
  const leaderboardData = await Promise.all(
    enrollments.docs.map(async (enrollment) => {
      const progressRecords = await payload.find({
        collection: 'lesson-progress',
        where: {
          and: [
            { enrollment: { equals: enrollment.id } },
            { quizScore: { exists: true } },
          ],
        },
        limit: 500,
        overrideAccess: true,
      })

      const totalQuizScore = progressRecords.docs.reduce(
        (sum, p) => sum + (p.quizScore || 0),
        0,
      )
      const quizCount = progressRecords.docs.filter((p) => p.quizScore != null).length

      const enrollmentUser =
        typeof enrollment.user === 'object' && enrollment.user
          ? enrollment.user
          : null

      return {
        userId: enrollmentUser?.id ?? enrollment.user,
        name: enrollmentUser
          ? `${(enrollmentUser as any).firstName || ''} ${(enrollmentUser as any).lastName || ''}`.trim() ||
            (enrollmentUser as any).email
          : 'Unknown User',
        totalQuizScore,
        quizCount,
        completionPercent: enrollment.progress ?? 0,
      }
    }),
  )

  // Sort by total quiz score desc, then completion % as tiebreaker
  leaderboardData.sort((a, b) => {
    if (b.totalQuizScore !== a.totalQuizScore) return b.totalQuizScore - a.totalQuizScore
    return b.completionPercent - a.completionPercent
  })

  // Assign ranks
  const ranked = leaderboardData.map((entry, index) => ({
    ...entry,
    rank: index + 1,
  }))

  const myRank = ranked.find((r) => String(r.userId) === String(user.id))

  return (
    <div>
      <h1 className="text-xl font-semibold text-text-heading mb-6">Leaderboard</h1>

      {/* Current user rank card */}
      {myRank && (
        <div className="card p-5 mb-6 border-primary border-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-full bg-primary-50 text-primary flex items-center justify-center text-lg font-bold">
                #{myRank.rank}
              </div>
              <div>
                <p className="text-sm font-semibold text-text-heading">Your Ranking</p>
                <p className="text-xs text-text-muted">{myRank.name}</p>
              </div>
            </div>
            <div className="flex items-center gap-6 text-center">
              <div>
                <p className="text-lg font-semibold text-text-heading">{myRank.totalQuizScore}</p>
                <p className="text-[11px] text-text-muted">Quiz Score</p>
              </div>
              <div>
                <p className="text-lg font-semibold text-text-heading">{myRank.completionPercent}%</p>
                <p className="text-[11px] text-text-muted">Complete</p>
              </div>
              <div>
                <p className="text-lg font-semibold text-text-heading">{myRank.quizCount}</p>
                <p className="text-[11px] text-text-muted">Quizzes</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Leaderboard table */}
      <div className="card overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border bg-slate-50/50">
              <th className="text-left text-xs font-semibold text-text-muted px-5 py-3 w-16">Rank</th>
              <th className="text-left text-xs font-semibold text-text-muted px-5 py-3">Name</th>
              <th className="text-right text-xs font-semibold text-text-muted px-5 py-3">Quiz Score</th>
              <th className="text-right text-xs font-semibold text-text-muted px-5 py-3">Completion</th>
              <th className="text-right text-xs font-semibold text-text-muted px-5 py-3">Quizzes</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {ranked.map((entry) => {
              const isCurrentUser = String(entry.userId) === String(user.id)
              return (
                <tr
                  key={String(entry.userId)}
                  className={isCurrentUser ? 'bg-primary-50/50' : 'hover:bg-slate-50'}
                >
                  <td className="px-5 py-3">
                    <span className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-bold ${
                      entry.rank === 1
                        ? 'bg-amber-100 text-amber-700'
                        : entry.rank === 2
                          ? 'bg-slate-200 text-slate-600'
                          : entry.rank === 3
                            ? 'bg-orange-100 text-orange-700'
                            : 'bg-slate-50 text-text-subtle'
                    }`}>
                      {entry.rank}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    <span className={`text-sm ${isCurrentUser ? 'font-semibold text-primary' : 'text-text-body'}`}>
                      {entry.name}
                      {isCurrentUser && <span className="text-xs text-text-muted ml-1.5">(You)</span>}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-right text-sm font-medium text-text-heading">
                    {entry.totalQuizScore}
                  </td>
                  <td className="px-5 py-3 text-right text-sm text-text-muted">
                    {entry.completionPercent}%
                  </td>
                  <td className="px-5 py-3 text-right text-sm text-text-muted">
                    {entry.quizCount}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {ranked.length === 0 && (
          <div className="text-center py-10 text-sm text-text-muted">No enrollments yet.</div>
        )}
      </div>
    </div>
  )
}
