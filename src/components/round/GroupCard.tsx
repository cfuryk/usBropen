import { useNavigate } from 'react-router-dom'
import type { Group, UserProfile } from '@/types'
import { Card } from 'konsta/react'
import { colorMainBlue, colorMainRed } from '../layout/css'
import { Chip } from '@/components/ui/Chip'

interface Props {
  group: Group
  roundId: string
  currentUserId: string
  memberProfiles?: Record<string, UserProfile>
  courseHandicaps?: Record<string, number>
  isNetMatch?: boolean
}

type SlotEntry =
  | { type: 'uid'; uid: string }
  | { type: 'guest'; name: string }
  | { type: 'empty' }

export function GroupCard({ group, roundId, memberProfiles = {}, courseHandicaps = {}, isNetMatch = false }: Props) {
  const to = `/rounds/${roundId}/groups/${group.groupId}`
  const navigate = useNavigate()

  const teamA = new Set(group.teams?.teamA ?? [])
  const teamB = new Set(group.teams?.teamB ?? [])
  const hasTeams = teamA.size > 0 || teamB.size > 0

  let leftSlots: SlotEntry[]
  let rightSlots: SlotEntry[]

  if (hasTeams) {
    const emptySlot: SlotEntry = { type: 'empty' as const }
    const teamASlots: SlotEntry[] = [
      ...group.teams!.teamA.map((uid): SlotEntry => ({ type: 'uid', uid })),
      ...(group.guestTeams?.teamA ?? []).map((name): SlotEntry => ({ type: 'guest', name })),
      emptySlot, emptySlot,
    ].slice(0, 2)
    const teamBSlots: SlotEntry[] = [
      ...group.teams!.teamB.map((uid): SlotEntry => ({ type: 'uid', uid })),
      ...(group.guestTeams?.teamB ?? []).map((name): SlotEntry => ({ type: 'guest', name })),
      emptySlot, emptySlot,
    ].slice(0, 2)
    leftSlots  = teamASlots
    rightSlots = teamBSlots
  } else {
    const allPlayers: SlotEntry[] = [
      ...group.golferIds.map((uid): SlotEntry => ({ type: 'uid', uid })),
      ...(group.guestNames ?? []).map((name): SlotEntry => ({ type: 'guest', name })),
    ]
    const empties: SlotEntry[] = [{ type: 'empty' }, { type: 'empty' }, { type: 'empty' }, { type: 'empty' }]
    const padded: SlotEntry[] = [...allPlayers, ...empties].slice(0, 4)
    leftSlots  = [padded[0], padded[2]]
    rightSlots = [padded[1], padded[3]]
  }

  // Stroke advantage indicator: only shown for net matches with teams
  let strokeIndicator: { team: 'A' | 'B'; diff: number } | null = null
  if (isNetMatch && hasTeams && Object.keys(courseHandicaps).length > 0) {
    const sumA = (group.teams?.teamA ?? []).reduce((acc, uid) => acc + (courseHandicaps[uid] ?? 0), 0)
    const sumB = (group.teams?.teamB ?? []).reduce((acc, uid) => acc + (courseHandicaps[uid] ?? 0), 0)
    const diff = Math.abs(sumA - sumB)
    if (diff > 0) {
      strokeIndicator = { team: sumA > sumB ? 'A' : 'B', diff }
    }
  }

  function slotProps(slot: SlotEntry): { color: string } | null {
    if (slot.type === 'empty') return null
    if (slot.type === 'guest') return { color: '#f97316' }
    if (hasTeams) {
      if (teamA.has(slot.uid)) return { color: colorMainBlue }
      if (teamB.has(slot.uid)) return { color: colorMainRed }
    }
    return { color: colorMainBlue }
  }

  function slotLabel(slot: SlotEntry): React.ReactNode {
    if (slot.type === 'empty') return <span className="select-none">-</span>
    if (slot.type === 'guest') return slot.name
    return memberProfiles[slot.uid]?.displayName ?? '…'
  }

  function slotKey(slot: SlotEntry, ci: number, ri: number): string {
    if (slot.type === 'uid') return slot.uid
    if (slot.type === 'guest') return `guest-${slot.name}`
    return `empty-${ci}-${ri}`
  }

  return (
    <button type="button" onClick={() => navigate(to)} className="w-full text-left">
      <Card outline style={{ marginBottom: 0 }}>
        <div className="mb-3">
          <div className="flex items-center justify-between">
            <p className="font-semibold">{group.name ?? 'Group'}</p>
            {strokeIndicator && (
              <Chip
                label={`Team ${strokeIndicator.team} +${strokeIndicator.diff} strokes`}
                color={strokeIndicator.team === 'A' ? colorMainBlue : colorMainRed}
              />
            )}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {[leftSlots, rightSlots].map((col, ci) => (
            <div key={ci} className="flex flex-col gap-1.5">
              {hasTeams && (
                <Chip
                  label={`Team ${ci === 0 ? 'A' : 'B'}`}
                  color={ci === 0 ? colorMainBlue : colorMainRed}
                />
              )}
              {col.map((slot, ri) => {
                const props = slotProps(slot)
                if (!props) {
                  return (
                    <div
                      key={slotKey(slot, ci, ri)}
                      className="px-3 py-1.5 rounded-full text-xs font-semibold bg-black/5 ios:bg-white/5 text-black/20 ios:text-white/20"
                    >
                      <span className="select-none">-</span>
                    </div>
                  )
                }
                return (
                  <Chip
                    key={slotKey(slot, ci, ri)}
                    label={slotLabel(slot)}
                    color={props.color}
                    size="md"
                  />
                )
              })}
            </div>
          ))}
        </div>
      </Card>
    </button>
  )
}
