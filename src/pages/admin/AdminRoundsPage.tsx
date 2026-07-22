import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { roundService } from '@/services/roundService'
import { RoundCard } from '@/components/round/RoundCard'
import { Spinner, Card, Button } from '@/components/ui'
import type { Round } from '@/types'

const COMPLETED_PAGE_SIZE = 20

export function AdminRoundsPage() {
  const navigate = useNavigate()
  const [rounds, setRounds] = useState<Round[]>([])
  const [seededRounds, setSeededRounds] = useState<Round[]>([])
  const [completedRounds, setCompletedRounds] = useState<Round[]>([])
  const [loading, setLoading] = useState(true)
  const [seedOpen, setSeedOpen] = useState(true)
  const [completedOpen, setCompletedOpen] = useState(false)

  useEffect(() => {
    roundService.getSeededRounds().then(setSeededRounds)
    return roundService.onActiveRoundsSnapshot((r) => {
      setRounds(r)
      setLoading(false)
    })
  }, [])

  useEffect(() => {
    if (!completedOpen) return
    return roundService.onRecentCompletedRoundsSnapshot(COMPLETED_PAGE_SIZE, setCompletedRounds)
  }, [completedOpen])

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-brand">Admin Rounds</h2>
        <Button variant="primary" size="sm" onClick={() => navigate('/admin')}>Back</Button>
      </div>

      {seededRounds.length > 0 && (
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => setSeedOpen((v) => !v)}
            className="flex items-center gap-2 text-sm font-semibold text-yellow-400 hover:text-yellow-300 transition-colors text-left"
          >
            <span>{seedOpen ? '▾' : '▸'}</span>
            Seed Rounds ({seededRounds.length})
          </button>
          {seedOpen && (
            <div className="flex flex-col gap-3">
              {seededRounds.map((r) => (
                <RoundCard key={r.roundId} round={r} currentUserId="" showStatus />
              ))}
            </div>
          )}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-12"><Spinner /></div>
      ) : rounds.length === 0 ? (
        <Card className="p-6 text-center">
          <p className="text-muted">No active or pending rounds.</p>
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          {rounds.map((r) => (
            <RoundCard key={r.roundId} round={r} currentUserId="" showStatus />
          ))}
        </div>
      )}

      {/* Completed rounds toggle */}
      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={() => setCompletedOpen((v) => !v)}
          className="flex items-center gap-2 text-sm font-semibold text-muted hover:text-brand transition-colors text-left"
        >
          <span>{completedOpen ? '▾' : '▸'}</span>
          Completed Rounds {completedOpen && completedRounds.length > 0 ? `(${completedRounds.length})` : ''}
        </button>
        {completedOpen && (
          completedRounds.length === 0
            ? <Card className="p-4 text-center"><p className="text-muted text-sm">No completed rounds found.</p></Card>
            : <div className="flex flex-col gap-3">
                {completedRounds.map((r) => (
                  <RoundCard key={r.roundId} round={r} currentUserId="" showStatus />
                ))}
                {completedRounds.length === COMPLETED_PAGE_SIZE && (
                  <p className="text-xs text-muted text-center">Showing most recent {COMPLETED_PAGE_SIZE} completed rounds.</p>
                )}
              </div>
        )}
      </div>
    </div>
  )
}
