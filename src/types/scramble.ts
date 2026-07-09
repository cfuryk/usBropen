import { Timestamp } from 'firebase/firestore'

export type ShotType = 'tee_drive' | 'tee_par3' | 'approach' | 'chip' | 'putt' | 'tap_in'

export const SHOT_TYPE_LABELS: Record<ShotType, string> = {
  tee_drive: 'Tee Shot – Drive',
  tee_par3: 'Tee Shot – Par 3',
  approach: 'Approach',
  chip: 'Chip',
  putt: 'Putt',
  tap_in: 'NA Putt',
}

export interface ScrambleShot {
  type: ShotType
  playerId: string  // 'NA' for tap-ins
  proximity?: number  // feet — approach/chip/tee = proximity to hole; putt = putt length
}

export interface ScrambleHole {
  score: number
  shots: ScrambleShot[]
}

export interface ScramblePlayer {
  playerId: string
  name: string
  createdBy: string
}

export interface ScrambleRound {
  roundId: string
  courseId: string
  courseName: string
  teeId?: string
  coursePar?: number
  date: Timestamp
  playerIds: string[]
  holes: Record<number, ScrambleHole>
  status: 'in_progress' | 'completed'
  won?: boolean
  createdBy: string
  createdAt: Timestamp
  updatedAt: Timestamp
}
