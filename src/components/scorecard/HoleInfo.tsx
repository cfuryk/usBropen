import type React from 'react'
import type { Hole } from '@/types'
import { formatHandicap } from '@/lib/formatters'
import { colorMainBlue, colorMainRed, colorMainWhite } from '../layout/css'
import { Stepper } from 'konsta/react'

interface Props {
  hole: Hole
  currentScore: number | null
  onSelect: (score: number) => void
  strokes?: number
  navigation: React.ReactNode
  hammerBar?: React.ReactNode
  golferName?: string
  courseHandicap?: number
  vsPar?: number | null
  holesPlayed?: number
  totalGross?: number | null
  isLocked?: boolean
  totalHoles?: number
}

export function HoleInfo({ hole, currentScore, onSelect, navigation, hammerBar, golferName, courseHandicap, vsPar, holesPlayed, totalGross, isLocked, totalHoles = 18 }: Props) {

  function scoreTextColor(score: number): string {
    const diff = score - hole.par
    const base = 'text-xl font-bold'
    if (diff <= -1) return `${base} text-[#F63431]`
    if (diff === 0) return `${base} text-white`
    return `${base} text-[#317EFE]`
  }

  function vsParLabel(v: number) {
    if (v === 0) return 'E'
    return v > 0 ? `+${v}` : `${v}`
  }

  function thruLabel() {
    if (holesPlayed === undefined) return '-'
    if (holesPlayed === totalHoles && isLocked) return 'F'
    return `${holesPlayed}`
  }

  function adjust(delta: number) {
    onSelect(Math.max(1, (currentScore ?? hole.par) + delta))
  }

  return (
    <div className="ios:bg-[#1c1c1e] border ios:border-white/20 rounded-xl overflow-hidden">
      {/* Player stat header */}
      {golferName && (
        <div className="px-4 py-3 border-b ios:border-white/10">
          <div className="flex items-center justify-between">
            <div>
              <p className="ios:text-[17px] font-semibold leading-tight">{golferName}</p>
              {courseHandicap !== undefined && (
                <p className="text-xs ios:text-white/60">Handicap: {formatHandicap(courseHandicap)}</p>
              )}
            </div>
            <div className="flex gap-4 text-center">
              <div>
                <p className="text-xs text-white/60 uppercase tracking-wide">Round</p>
                <p
                  className="text-sm font-bold"
                  style={{ color: vsPar !== null && vsPar !== undefined ? (vsPar < 0 ? colorMainRed : vsPar > 0 ? colorMainBlue : colorMainWhite) : 'rgba(255,255,255,0.6)' }}
                >
                  {vsPar !== null && vsPar !== undefined ? vsParLabel(vsPar) : '-'}
                </p>
              </div>
              <div>
                <p className="text-xs text-white/60 uppercase tracking-wide">Thru</p>
                <p className="text-sm font-bold text-white">{thruLabel()}</p>
              </div>
              <div>
                <p className="text-xs text-white/60 uppercase tracking-wide">Total</p>
                <p className="text-sm font-bold text-white">{totalGross ?? '-'}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="px-4 py-2">
      {/* Hole stats row */}
      <div className="flex items-center justify-between mb-2">
        <div className="text-center">
          <p className="text-xs ios:text-white/60 uppercase tracking-wide">Hole</p>
          <p className="text-xl font-black" style={{color:colorMainBlue}}>{hole.number}</p>
        </div>
        <div className="flex gap-5 text-center">
          <div>
            <p className="text-xs ios:text-white/60 uppercase tracking-wide">Par</p>
            <p className="text-xl font-bold" style={{color: colorMainBlue}}>{hole.par}</p>
          </div>
          <div>
            <p className="text-xs ios:text-white/60 uppercase tracking-wide">Yards</p>
            <p className="text-xl font-bold" style={{color: colorMainBlue}}>{hole.yardage}</p>
          </div>
          <div>
            <p className="text-xs ios:text-white/60 uppercase tracking-wide">HCP</p>
            <p className="text-xl font-bold" style={{color: colorMainBlue}}>{hole.handicap}</p>
          </div>
        </div>
      </div>
      
      {/* Score stepper */}
      <div className="flex items-center justify-center py-1">
        <Stepper
          large
          rounded
          value={currentScore ?? hole.par}
          onMinus={() => adjust(-1)}
          onPlus={() => adjust(1)}
          colors={{
            textIos: currentScore !== null ? scoreTextColor(currentScore) : 'text-xl font-bold text-white',
          }}
        />
      </div>

      <div className="mt-2 pt-1">
        {hammerBar && (
          <>
            {hammerBar}
            <div className="border-t border-card-border mt-2 mb-2" />
          </>
        )}
        {navigation}
      </div>
      </div>
    </div>
  )
}
