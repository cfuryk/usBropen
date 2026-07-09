import { useState, useEffect } from 'react'
import { scrambleService } from '@/services/scrambleService'
import type { ScrambleRound, ScramblePlayer, ShotType } from '@/types/scramble'
import { SHOT_TYPE_LABELS } from '@/types/scramble'
import { Spinner } from '@/components/ui'

const PROXIMITY_TYPES: ShotType[] = ['tee_drive', 'tee_par3', 'approach', 'chip']

interface PlayerStats {
  playerId: string
  name: string
  roundsPlayed: number
  totalShots: number
  totalShotsPct: number
  avgShotsPctPerRound: number
  byType: Partial<Record<ShotType, { count: number; proximity?: { avg: number; closest: number }; greensDriven?: number; puttLength?: { avg: number; total: number } }>>
}

function buildPlayerStats(rounds: ScrambleRound[], players: ScramblePlayer[]): PlayerStats[] {
  const completed = rounds.filter((r) => r.status === 'completed')

  const totalShotsAll: Record<string, number> = {}
  let grandTotal = 0
  const byType: Record<string, Partial<Record<ShotType, number>>> = {}
  const proximityByTypePlayer: Record<string, Partial<Record<ShotType, number[]>>> = {}
  const greensDriven: Record<string, number> = {}
  const puttLengths: Record<string, number[]> = {}
  const pctSums: Record<string, number> = {}
  const roundCounts: Record<string, number> = {}

  for (const r of completed) {
    const roundShots: Record<string, number> = {}

    for (const hole of Object.values(r.holes)) {
      const firstPuttIdx = hole.shots.findIndex((s) => s.type === 'putt' || s.type === 'tap_in')
      const prePuttIdx = firstPuttIdx > 0 ? firstPuttIdx - 1 : -1

      for (let i = 0; i < hole.shots.length; i++) {
        const shot = hole.shots[i]
        if (shot.playerId !== 'NA') {
          totalShotsAll[shot.playerId] = (totalShotsAll[shot.playerId] ?? 0) + 1
          grandTotal++
          roundShots[shot.playerId] = (roundShots[shot.playerId] ?? 0) + 1
          if (!byType[shot.playerId]) byType[shot.playerId] = {}
          byType[shot.playerId][shot.type] = (byType[shot.playerId][shot.type] ?? 0) + 1
        }

        if (i === prePuttIdx && PROXIMITY_TYPES.includes(shot.type) && shot.proximity != null && shot.playerId !== 'NA') {
          if (!proximityByTypePlayer[shot.playerId]) proximityByTypePlayer[shot.playerId] = {}
          if (!proximityByTypePlayer[shot.playerId][shot.type]) proximityByTypePlayer[shot.playerId][shot.type] = []
          proximityByTypePlayer[shot.playerId][shot.type]!.push(shot.proximity)
          if (shot.type === 'tee_drive') greensDriven[shot.playerId] = (greensDriven[shot.playerId] ?? 0) + 1
        }

        if (i === firstPuttIdx && shot.proximity != null && shot.playerId !== 'NA') {
          if (!puttLengths[shot.playerId]) puttLengths[shot.playerId] = []
          puttLengths[shot.playerId].push(shot.proximity)
        }
      }
    }

    const rTotal = Object.values(roundShots).reduce((a, b) => a + b, 0)
    for (const pid of r.playerIds) {
      const pct = rTotal > 0 ? ((roundShots[pid] ?? 0) / rTotal) * 100 : 0
      pctSums[pid] = (pctSums[pid] ?? 0) + pct
      roundCounts[pid] = (roundCounts[pid] ?? 0) + 1
    }
  }

  return players
    .filter((p) => roundCounts[p.playerId])
    .map((p) => {
      const pid = p.playerId
      const rounds = roundCounts[pid] ?? 0
      const totalShots = totalShotsAll[pid] ?? 0
      const totalShotsPct = grandTotal > 0 ? Math.round((totalShots / grandTotal) * 100) : 0
      const avgShotsPctPerRound = rounds > 0 ? Math.round((pctSums[pid] ?? 0) / rounds * 10) / 10 : 0

      const typeStats: PlayerStats['byType'] = {}
      const allTypes = Object.keys(SHOT_TYPE_LABELS) as ShotType[]
      for (const type of allTypes) {
        const count = byType[pid]?.[type] ?? 0
        if (count === 0 && type !== 'putt') continue
        const proxVals = proximityByTypePlayer[pid]?.[type]
        const proximity = proxVals?.length
          ? { avg: Math.round((proxVals.reduce((a, b) => a + b, 0) / proxVals.length) * 10) / 10, closest: Math.min(...proxVals) }
          : undefined
        const gd = type === 'tee_drive' ? (greensDriven[pid] ?? 0) : undefined
        const pVals = type === 'putt' ? puttLengths[pid] : undefined
        const puttLength = pVals?.length
          ? { avg: Math.round((pVals.reduce((a, b) => a + b, 0) / pVals.length) * 10) / 10, total: Math.round(pVals.reduce((a, b) => a + b, 0) * 10) / 10 }
          : undefined
        if (count > 0) typeStats[type] = { count, proximity, greensDriven: gd, puttLength }
      }

      return { playerId: pid, name: p.name, roundsPlayed: rounds, totalShots, totalShotsPct, avgShotsPctPerRound, byType: typeStats }
    })
    .sort((a, b) => b.totalShots - a.totalShots)
}

export function ScramblePlayerStatsPage() {
  const [rounds, setRounds] = useState<ScrambleRound[]>([])
  const [players, setPlayers] = useState<ScramblePlayer[]>([])
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([scrambleService.listRounds(), scrambleService.listPlayers()]).then(([r, p]) => {
      setRounds(r)
      setPlayers(p)
      setLoading(false)
      if (p.length) setSelected(p[0].playerId)
    })
  }, [])

  if (loading) return <div className="flex justify-center pt-16"><Spinner size="lg" /></div>

  const stats = buildPlayerStats(rounds, players)
  const playerStat = stats.find((s) => s.playerId === selected)

  const completedRounds = rounds.filter(r => r.status === 'completed')

  return (
    <div className="flex flex-col gap-4 pb-4">
      <div className="bg-brand rounded-xl px-5 pt-4 pb-5 text-white">
        <h1 className="text-xl font-extrabold">Player Stats</h1>
        <p className="text-sm text-white/70 mt-0.5">{completedRounds.length} rounds · all time</p>
      </div>

      {/* Player selector */}
      <div className="flex gap-2 flex-wrap">
        {stats.map((s) => (
          <button
            key={s.playerId}
            onClick={() => setSelected(s.playerId)}
            className={`px-3 h-8 rounded-full text-sm font-semibold transition-colors ${
              selected === s.playerId ? 'bg-brand text-white' : 'bg-card-bg border border-card-border text-brand'
            }`}
          >
            {s.name}
          </button>
        ))}
      </div>

      {playerStat ? (
        <div className="flex flex-col gap-3">
          {/* Overview */}
          <div className="bg-card-bg border border-card-border rounded-xl overflow-hidden">
            <div className="bg-brand px-4 py-2.5">
              <h3 className="text-xs font-bold uppercase tracking-widest text-white/80">{playerStat.name} — Overview</h3>
            </div>
            <div className="divide-y divide-card-border">
              <div className="px-4 py-3 flex items-center justify-between">
                <span className="text-sm text-muted">Rounds Played</span>
                <span className="text-sm font-bold text-brand">{playerStat.roundsPlayed}</span>
              </div>
              <div className="px-4 py-3 flex items-center justify-between">
                <span className="text-sm text-muted">Total Shots Used</span>
                <span className="text-sm font-bold text-brand">{playerStat.totalShots} <span className="font-normal text-muted">({playerStat.totalShotsPct}%)</span></span>
              </div>
              <div className="px-4 py-3 flex items-center justify-between">
                <span className="text-sm text-muted">Avg Utilization / Round</span>
                <span className="text-sm font-bold text-brand">{playerStat.avgShotsPctPerRound}%</span>
              </div>
            </div>
          </div>

          {/* Per shot type */}
          {(Object.keys(SHOT_TYPE_LABELS) as ShotType[])
            .filter((t) => t !== 'tap_in' && playerStat.byType[t])
            .map((type) => {
              const ts = playerStat.byType[type]!
              return (
                <div key={type} className="bg-card-bg border border-card-border rounded-xl overflow-hidden">
                  <div className="bg-brand/80 px-4 py-2.5">
                    <h3 className="text-xs font-bold uppercase tracking-widest text-white/80">{SHOT_TYPE_LABELS[type]}</h3>
                  </div>
                  <div className="divide-y divide-card-border">
                    <div className="px-4 py-3 flex items-center justify-between">
                      <span className="text-sm text-muted">Shots Used</span>
                      <span className="text-sm font-bold text-brand">{ts.count}</span>
                    </div>
                    {type === 'tee_drive' && (ts.greensDriven ?? 0) > 0 && (
                      <div className="px-4 py-3 flex items-center justify-between">
                        <span className="text-sm text-muted">Greens Driven</span>
                        <span className="text-sm font-bold text-brand">{ts.greensDriven}</span>
                      </div>
                    )}
                    {ts.proximity && (
                      <>
                        <div className="px-4 py-3 flex items-center justify-between">
                          <span className="text-sm text-muted">Avg Proximity</span>
                          <span className="text-sm font-bold text-brand">{ts.proximity.avg} ft</span>
                        </div>
                        <div className="px-4 py-3 flex items-center justify-between">
                          <span className="text-sm text-muted">Closest</span>
                          <span className="text-sm font-bold text-green-600">{ts.proximity.closest} ft</span>
                        </div>
                      </>
                    )}
                    {ts.puttLength && (
                      <>
                        <div className="px-4 py-3 flex items-center justify-between">
                          <span className="text-sm text-muted">Avg Putt Length</span>
                          <span className="text-sm font-bold text-brand">{ts.puttLength.avg} ft</span>
                        </div>
                        <div className="px-4 py-3 flex items-center justify-between">
                          <span className="text-sm text-muted">Total Putt Footage</span>
                          <span className="text-sm font-bold text-brand">{ts.puttLength.total} ft</span>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )
            })}
        </div>
      ) : (
        <p className="text-sm text-muted text-center py-8">No stats yet.</p>
      )}
    </div>
  )
}
