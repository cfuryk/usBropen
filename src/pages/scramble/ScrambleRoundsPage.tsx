import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { scrambleService } from '@/services/scrambleService'
import type { ScrambleRound } from '@/types/scramble'
import { Spinner } from '@/components/ui'
import { formatDate } from '@/lib/formatters'

function formatToPar(diff: number): string {
  if (diff === 0) return 'E'
  return diff > 0 ? `+${diff}` : `${diff}`
}

function toParColor(diff: number): string {
  if (diff < 0) return 'text-green-600'
  if (diff > 0) return 'text-red-500'
  return 'text-brand'
}

export function ScrambleRoundsPage() {
  const { currentUser, userProfile } = useAuth()
  const navigate = useNavigate()
  const [rounds, setRounds] = useState<ScrambleRound[]>([])
  const [loading, setLoading] = useState(true)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)

  useEffect(() => {
    scrambleService.listRounds().then((r) => { setRounds(r); setLoading(false) })
  }, [])

  async function handleDelete(roundId: string) {
    setDeleting(roundId)
    await scrambleService.deleteRound(roundId)
    setRounds((prev) => prev.filter((r) => r.roundId !== roundId))
    setConfirmDelete(null)
    setDeleting(null)
  }

  function canDelete(r: ScrambleRound) {
    if (userProfile?.isAdmin) return true
    if (r.status === 'in_progress' && r.createdBy === currentUser?.uid) return true
    return false
  }

  if (loading) return <div className="flex justify-center pt-16"><Spinner size="lg" /></div>

  const completed = rounds.filter(r => r.status === 'completed')
  const inProgress = rounds.filter(r => r.status === 'in_progress')

  return (
    <div className="flex flex-col gap-4 pb-4">
      <div className="bg-brand rounded-xl px-5 pt-4 pb-5 text-white">
        <h1 className="text-xl font-extrabold">Rounds</h1>
        <p className="text-sm text-white/70 mt-0.5">
          {completed.length} completed{inProgress.length > 0 && ` · ${inProgress.length} in progress`}
        </p>
      </div>

      <div className="flex flex-col gap-2">
        {rounds.length === 0 ? (
          <div className="bg-card-bg border border-card-border rounded-xl px-4 py-6 text-center text-sm text-muted">
            No rounds yet.
          </div>
        ) : (
          rounds.map((r) => {
            const total = Object.values(r.holes).reduce((s, h) => s + h.score, 0)
            const holesPlayed = Object.values(r.holes).filter(h => h.score > 0).length
            const toPar = r.coursePar != null && total > 0 ? total - r.coursePar : null
            const deletable = canDelete(r)
            const confirming = confirmDelete === r.roundId

            return (
              <div
                key={r.roundId}
                onClick={() => navigate(r.status === 'completed' ? `/scramble/${r.roundId}/summary` : `/scramble/${r.roundId}`)}
                className="bg-card-bg border border-card-border rounded-xl overflow-hidden cursor-pointer"
              >
                <div className="bg-brand px-4 py-2.5 flex items-center justify-between">
                  <span className="text-sm font-bold text-white truncate">{r.courseName}</span>
                  <span className="text-xs text-white/70 shrink-0">{formatDate(r.date)}</span>
                </div>
                <div className="px-4 py-3 flex items-center justify-between">
                  <span className="text-sm text-muted">
                    {r.status === 'completed'
                      ? <>{total} strokes{toPar !== null && <span className={`ml-1.5 font-semibold ${toParColor(toPar)}`}>({formatToPar(toPar)})</span>} · 18 holes</>
                      : `${holesPlayed}/18 holes`}
                  </span>
                  <div className="flex items-center gap-2">
                    {r.won && <span className="text-xs bg-yellow-100 text-yellow-700 px-2 py-0.5 rounded-full font-semibold">Won</span>}
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                      r.status === 'completed' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'
                    }`}>
                      {r.status === 'completed' ? 'Complete' : 'In Progress'}
                    </span>
                    {deletable && !confirming && (
                      <button
                        onClick={(e) => { e.stopPropagation(); setConfirmDelete(r.roundId) }}
                        className="w-7 h-7 flex items-center justify-center rounded-full text-red-400 hover:bg-red-50 hover:text-red-600 transition-colors"
                      >
                        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                          <polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14H6L5 6" /><path d="M10 11v6M14 11v6" /><path d="M9 6V4h6v2" />
                        </svg>
                      </button>
                    )}
                    {confirming && (
                      <div onClick={(e) => e.stopPropagation()} className="flex items-center gap-1">
                        <button
                          onClick={() => handleDelete(r.roundId)}
                          disabled={deleting === r.roundId}
                          className="text-xs font-semibold text-white bg-red-500 hover:bg-red-600 px-2 py-1 rounded-lg disabled:opacity-50 transition-colors"
                        >
                          {deleting === r.roundId ? '…' : 'Delete'}
                        </button>
                        <button
                          onClick={() => setConfirmDelete(null)}
                          className="text-xs font-semibold text-muted border border-card-border px-2 py-1 rounded-lg hover:bg-card-bg transition-colors"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )
          })
        )}
      </div>

      <Link
        to="/scramble/new"
        className="flex items-center justify-center w-full bg-brand hover:bg-brand-hover text-white h-11 rounded-xl font-bold transition-colors text-sm"
      >
        + New Round
      </Link>
    </div>
  )
}
