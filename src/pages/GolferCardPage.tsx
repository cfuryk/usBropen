import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { userService } from '@/services/userService'
import { golferScoreService } from '@/services/golferScoreService'
import type { UserProfile } from '@/types'
import type { GolferScore } from '@/types/golferScore'
import { formatHandicap } from '@/lib/formatters'
import { Spinner } from '@/components/ui'
import { Timestamp } from 'firebase/firestore'

function formatScoreDate(date: Timestamp): string {
  const d = date.toDate()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  const y = String(d.getFullYear()).slice(-2)
  return `${m}/${day}/${y}`
}

export function GolferCardPage() {
  const { uid: targetUid } = useParams<{ uid: string }>()
  useAuth()
  const navigate = useNavigate()
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [scores, setScores] = useState<GolferScore[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!targetUid) return
    Promise.all([
      userService.getProfile(targetUid),
      golferScoreService.getScoresForUser(targetUid),
    ]).then(([p, s]) => {
      setProfile(p)
      setScores(s)
      setLoading(false)
    })
  }, [targetUid])

  if (loading) return <div className="flex justify-center pt-16"><Spinner size="lg" /></div>
  if (!profile) return <p className="text-center text-muted pt-16">Golfer not found.</p>

  const completed = scores.filter((s) => s.grossScore > 0)
  const grossScores = completed.map((s) => s.grossScore)
  const best = grossScores.length ? Math.min(...grossScores) : null
  const avg = grossScores.length
    ? Math.round((grossScores.reduce((a, b) => a + b, 0) / grossScores.length) * 10) / 10
    : null
  const usbId = `USBO-${targetUid?.slice(-6).toUpperCase()}`

  const slots: (GolferScore | null)[] = Array.from({ length: 20 }, (_, i) => completed[i] ?? null)
  const rows = [slots.slice(0, 4), slots.slice(4, 8), slots.slice(8, 12), slots.slice(12, 16), slots.slice(16, 20)]

  return (
    <div className="flex flex-col gap-4 pb-8">
      {/* Single unified card */}
      <div className="bg-card-bg border border-card-border rounded-xl overflow-hidden">

        {/* Blue header */}
        <div className="bg-brand px-4 pt-3 pb-3 text-white">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-base font-extrabold leading-tight truncate">{profile.displayName}</p>
              <p className="text-xs text-white/50 leading-tight">{usbId}</p>
            </div>
            <img
              src="/images/events/USBROPEN.svg"
              alt="US Bropen"
              className="h-8 w-auto object-contain shrink-0"
            />
          </div>
          <div className="flex items-center justify-between mt-2">
            <div>
              <span className="text-xs text-white/50">HCP </span>
              <span className="text-sm font-extrabold">
                {profile.teeSheetHandicap != null ? formatHandicap(profile.teeSheetHandicap) : '-'}
              </span>
            </div>
            {completed.length > 0 && (
              <div className="flex items-center gap-3">
                <div>
                  <span className="text-xs text-white/50">Rounds </span>
                  <span className="text-sm font-bold">{completed.length}</span>
                </div>
                <div>
                  <span className="text-xs text-white/50">Best </span>
                  <span className="text-sm font-bold">{best ?? '-'}</span>
                </div>
                <div>
                  <span className="text-xs text-white/50">Avg </span>
                  <span className="text-sm font-bold">{avg ?? '-'}</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Score grid */}
        <div className="p-3 flex flex-col gap-1">
          {rows.map((row, ri) => (
            <div key={ri} className="grid grid-cols-4 gap-1">
              {row.map((s, ci) => (
                <div
                  key={ci}
                  className="rounded-lg px-1.5 py-1.5 flex flex-col items-center justify-center gap-0.5 border border-card-border bg-brand/5 h-10"
                >
                  {s ? (
                    <>
                      <p className="text-base font-extrabold text-brand leading-none">{s.grossScore}</p>
                      <div className="flex items-center justify-between w-full gap-1 mt-0.5">
                        <p className="text-[9px] text-muted leading-none">{formatScoreDate(s.date)}</p>
                        <p className="text-[9px] text-brand/60 leading-none">{formatHandicap(s.differential)}</p>
                      </div>
                    </>
                  ) : null}
                </div>
              ))}
            </div>
          ))}
        </div>

        {completed.length === 0 && (
          <p className="px-4 pb-4 text-sm text-muted text-center">No scores posted yet.</p>
        )}
      </div>

      <button
        onClick={() => navigate(-1)}
        className="w-full h-10 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold text-sm transition-colors"
      >
        Back
      </button>
    </div>
  )
}
