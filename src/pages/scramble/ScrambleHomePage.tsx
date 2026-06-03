import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { scrambleService } from '@/services/scrambleService'
import type { ScrambleRound, ScramblePlayer } from '@/types/scramble'
import { Spinner } from '@/components/ui'
import { formatDate } from '@/lib/formatters'

function calcStats(rounds: ScrambleRound[]) {
  const completed = rounds.filter((r) => r.status === 'completed')
  const scores = completed.map((r) => {
    const holes = Object.values(r.holes)
    return holes.reduce((sum, h) => sum + h.score, 0)
  }).filter((s) => s > 0)

  const avg = scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : null
  const low = scores.length ? Math.min(...scores) : null
  const high = scores.length ? Math.max(...scores) : null

  // Shot utilization across all completed rounds
  const shotCounts: Record<string, number> = {}
  let totalShots = 0
  for (const r of completed) {
    for (const hole of Object.values(r.holes)) {
      for (const shot of hole.shots) {
        if (shot.playerId !== 'NA') {
          shotCounts[shot.playerId] = (shotCounts[shot.playerId] ?? 0) + 1
          totalShots++
        }
      }
    }
  }

  return { avg, low, high, shotCounts, totalShots }
}

export function ScrambleHomePage() {
  const { currentUser } = useAuth()
  const [rounds, setRounds] = useState<ScrambleRound[]>([])
  const [players, setPlayers] = useState<ScramblePlayer[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!currentUser) return
    Promise.all([
      scrambleService.listRounds(currentUser.uid),
      scrambleService.listPlayers(),
    ]).then(([r, p]) => {
      setRounds(r)
      setPlayers(p)
      setLoading(false)
    })
  }, [currentUser?.uid])

  if (loading) return <div className="flex justify-center pt-16"><Spinner size="lg" /></div>

  const { avg, low, high, shotCounts, totalShots } = calcStats(rounds)

  const topShooters = Object.entries(shotCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([pid, count]) => ({
      name: players.find((p) => p.playerId === pid)?.name ?? pid,
      count,
      pct: totalShots > 0 ? Math.round((count / totalShots) * 100) : 0,
    }))

  return (
    <div className="flex flex-col gap-4 pb-4">
      <div className="bg-brand rounded-xl px-5 pt-5 pb-6 flex flex-col gap-1 text-white">
        <h1 className="text-2xl font-extrabold tracking-tight">Summer Scramble Series</h1>
        <p className="text-sm text-white/70">{rounds.filter(r => r.status === 'completed').length} rounds completed</p>
      </div>

      {/* Stats */}
      {avg !== null && (
        <div className="bg-card-bg border border-card-border rounded-xl overflow-hidden">
          <div className="bg-brand px-4 py-2.5">
            <h3 className="text-xs font-bold uppercase tracking-widest text-white/80">Season Stats</h3>
          </div>
          <div className="divide-y divide-card-border">
            <div className="px-4 py-3 flex items-center justify-between">
              <span className="text-sm text-muted">Average Score</span>
              <span className="text-sm font-bold text-brand">{avg}</span>
            </div>
            <div className="px-4 py-3 flex items-center justify-between">
              <span className="text-sm text-muted">Low Score</span>
              <span className="text-sm font-bold text-green-600">{low}</span>
            </div>
            <div className="px-4 py-3 flex items-center justify-between">
              <span className="text-sm text-muted">High Score</span>
              <span className="text-sm font-bold text-red-500">{high}</span>
            </div>
          </div>
        </div>
      )}

      {/* Shot Utilization */}
      {topShooters.length > 0 && (
        <div className="bg-card-bg border border-card-border rounded-xl overflow-hidden">
          <div className="bg-brand px-4 py-2.5">
            <h3 className="text-xs font-bold uppercase tracking-widest text-white/80">Top Shot Utilization</h3>
          </div>
          <div className="divide-y divide-card-border">
            {topShooters.map(({ name, count, pct }) => (
              <div key={name} className="px-4 py-3 flex items-center justify-between">
                <span className="text-sm text-brand">{name}</span>
                <span className="text-sm font-bold text-brand">{count} <span className="font-normal text-muted">({pct}%)</span></span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Rounds list */}
      <div className="flex flex-col gap-2">
        <h2 className="text-xs font-bold uppercase tracking-widest text-muted px-1">Rounds</h2>
        {rounds.length === 0 ? (
          <div className="bg-card-bg border border-card-border rounded-xl px-4 py-6 text-center text-sm text-muted">
            No rounds yet. Start one below!
          </div>
        ) : (
          rounds.map((r) => {
            const total = Object.values(r.holes).reduce((s, h) => s + h.score, 0)
            const holesPlayed = Object.keys(r.holes).length
            return (
              <Link
                key={r.roundId}
                to={`/scramble/${r.roundId}`}
                className="bg-card-bg border border-card-border rounded-xl overflow-hidden block"
              >
                <div className="bg-brand px-4 py-2.5 flex items-center justify-between">
                  <span className="text-sm font-bold text-white truncate">{r.courseName}</span>
                  <span className="text-xs text-white/70 shrink-0">{formatDate(r.date)}</span>
                </div>
                <div className="px-4 py-3 flex items-center justify-between">
                  <span className="text-sm text-muted">
                    {r.status === 'completed' ? `${total} strokes · 18 holes` : `${holesPlayed}/18 holes`}
                  </span>
                  <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                    r.status === 'completed'
                      ? 'bg-green-100 text-green-700'
                      : 'bg-amber-100 text-amber-700'
                  }`}>
                    {r.status === 'completed' ? 'Complete' : 'In Progress'}
                  </span>
                </div>
              </Link>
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
