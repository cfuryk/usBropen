import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { scrambleService } from '@/services/scrambleService'
import type { ScrambleRound, ScramblePlayer } from '@/types/scramble'
import { Spinner } from '@/components/ui'

function formatToPar(diff: number): string {
  if (diff === 0) return 'E'
  return diff > 0 ? `+${diff}` : `${diff}`
}

function toParColor(diff: number): string {
  if (diff < 0) return 'text-green-600'
  if (diff > 0) return 'text-red-500'
  return 'text-brand'
}

function calcStats(rounds: ScrambleRound[]) {
  const completed = rounds.filter((r) => r.status === 'completed')
  const scores = completed.map((r) => ({
    total: Object.values(r.holes).reduce((sum, h) => sum + h.score, 0),
    par: r.coursePar ?? null,
  })).filter((s) => s.total > 0)

  const totals = scores.map((s) => s.total)
  const avg = totals.length ? Math.round((totals.reduce((a, b) => a + b, 0) / totals.length) * 10) / 10 : null
  const low = totals.length ? Math.min(...totals) : null
  const high = totals.length ? Math.max(...totals) : null
  const parScores = scores.filter((s) => s.par != null).map((s) => s.total - s.par!)
  const avgToPar = parScores.length ? Math.round((parScores.reduce((a, b) => a + b, 0) / parScores.length) * 10) / 10 : null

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

  const pctSums: Record<string, number> = {}
  const roundCounts: Record<string, number> = {}
  for (const r of completed) {
    let roundTotal = 0
    const roundShots: Record<string, number> = {}
    for (const hole of Object.values(r.holes)) {
      for (const shot of hole.shots) {
        if (shot.playerId !== 'NA') {
          roundShots[shot.playerId] = (roundShots[shot.playerId] ?? 0) + 1
          roundTotal++
        }
      }
    }
    if (roundTotal === 0) continue
    for (const pid of r.playerIds) {
      const pct = ((roundShots[pid] ?? 0) / roundTotal) * 100
      pctSums[pid] = (pctSums[pid] ?? 0) + pct
      roundCounts[pid] = (roundCounts[pid] ?? 0) + 1
    }
  }

  const perRoundUtilization = Object.entries(pctSums).map(([pid, sum]) => ({
    playerId: pid,
    avgPct: Math.round((sum / roundCounts[pid]) * 10) / 10,
    rounds: roundCounts[pid],
  })).sort((a, b) => b.avgPct - a.avgPct)

  const wins = completed.filter((r) => r.won).length
  const winPct = completed.length > 0 ? Math.round((wins / completed.length) * 100) : null

  return { avg, avgToPar, low, high, shotCounts, totalShots, perRoundUtilization, wins, winPct }
}

export function ScrambleHomePage() {
  const { currentUser } = useAuth()
  const [rounds, setRounds] = useState<ScrambleRound[]>([])
  const [players, setPlayers] = useState<ScramblePlayer[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!currentUser) return
    Promise.all([
      scrambleService.listRounds(),
      scrambleService.listPlayers(),
    ]).then(([r, p]) => {
      setRounds(r)
      setPlayers(p)
      setLoading(false)
    })
  }, [currentUser?.uid])

  if (loading) return <div className="flex justify-center pt-16"><Spinner size="lg" /></div>

  const completed = rounds.filter((r) => r.status === 'completed')
  const { avg, avgToPar, low, high, shotCounts, totalShots, perRoundUtilization, wins, winPct } = calcStats(rounds)

  const topShooters = Object.entries(shotCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([pid, count]) => ({
      name: players.find((p) => p.playerId === pid)?.name ?? pid,
      count,
      pct: totalShots > 0 ? Math.round((count / totalShots) * 100) : 0,
    }))

  const topPerRound = perRoundUtilization.slice(0, 3).map(({ playerId, avgPct, rounds: r }) => ({
    name: players.find((p) => p.playerId === playerId)?.name ?? playerId,
    avgPct,
    rounds: r,
  }))

  return (
    <div className="flex flex-col gap-4 pb-4">
      {/* Header */}
      <div className="bg-brand rounded-xl px-5 pt-5 pb-5 flex flex-col gap-3 text-white">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Summer Scramble Series</h1>
          <p className="text-sm text-white/70 mt-0.5">
            {completed.length} completed{rounds.filter(r => r.status === 'in_progress').length > 0 && ` · ${rounds.filter(r => r.status === 'in_progress').length} in progress`}
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            to="/scramble/rounds"
            className="flex-1 flex items-center justify-center h-9 rounded-lg bg-white/20 hover:bg-white/30 text-white font-semibold text-sm transition-colors"
          >
            Rounds
          </Link>
          <Link
            to="/scramble/stats"
            className="flex-1 flex items-center justify-center h-9 rounded-lg bg-white/20 hover:bg-white/30 text-white font-semibold text-sm transition-colors"
          >
            Player Stats
          </Link>
        </div>
      </div>

      {/* Season Stats */}
      {avg !== null && (
        <div className="bg-card-bg border border-card-border rounded-xl overflow-hidden">
          <div className="bg-brand px-4 py-2.5">
            <h3 className="text-xs font-bold uppercase tracking-widest text-white/80">Season Stats</h3>
          </div>
          <div className="divide-y divide-card-border">
            <div className="px-4 py-3 flex items-center justify-between">
              <span className="text-sm text-muted">Average Score</span>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-brand">{avg}</span>
                {avgToPar !== null && (
                  <span className={`text-xs font-semibold ${toParColor(avgToPar)}`}>({formatToPar(avgToPar)})</span>
                )}
              </div>
            </div>
            <div className="px-4 py-3 flex items-center justify-between">
              <span className="text-sm text-muted">Low Score</span>
              <span className="text-sm font-bold text-green-600">{low}</span>
            </div>
            <div className="px-4 py-3 flex items-center justify-between">
              <span className="text-sm text-muted">High Score</span>
              <span className="text-sm font-bold text-red-500">{high}</span>
            </div>
            {winPct !== null && (
              <div className="px-4 py-3 flex items-center justify-between">
                <span className="text-sm text-muted">Wins</span>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-brand">{wins}/{completed.length}</span>
                  <span className="text-xs font-semibold text-muted">({winPct}%)</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Top Shot Utilization */}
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

      {/* Top Shot Utilization Per Round */}
      {topPerRound.length > 0 && (
        <div className="bg-card-bg border border-card-border rounded-xl overflow-hidden">
          <div className="bg-brand px-4 py-2.5">
            <h3 className="text-xs font-bold uppercase tracking-widest text-white/80">Top Shot Utilization Per Round</h3>
          </div>
          <div className="divide-y divide-card-border">
            {topPerRound.map(({ name, avgPct, rounds: r }) => (
              <div key={name} className="px-4 py-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-sm text-brand">{name}</span>
                  <span className="text-xs text-muted">{r} {r === 1 ? 'round' : 'rounds'}</span>
                </div>
                <span className="text-sm font-bold text-brand">{avgPct}%</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <Link
        to="/scramble/new"
        className="flex items-center justify-center w-full bg-brand hover:bg-brand-hover text-white h-11 rounded-xl font-bold transition-colors text-sm"
      >
        + New Round
      </Link>
    </div>
  )
}
