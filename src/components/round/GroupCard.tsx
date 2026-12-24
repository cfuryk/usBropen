import { useNavigate } from 'react-router-dom'
import type { Group, UserProfile } from '@/types'
import { Card } from '@/components/ui'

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

  function slotClass(slot: SlotEntry): string {
    if (slot.type === 'empty') return 'bg-brand/10 text-card-border'
    if (slot.type === 'guest') return 'bg-orange-50 text-orange-600 border border-orange-200'
    if (hasTeams) {
      if (teamA.has(slot.uid)) return 'bg-brand/20 text-brand border border-brand/30'
      if (teamB.has(slot.uid)) return 'bg-danger/20 text-danger border border-danger/30'
    }
    return 'bg-brand/10 text-brand'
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
      <Card className="p-4 hover:border-card-border transition-colors">
        <div className="mb-3">
          <div className="flex items-center justify-between">
            <p className="font-semibold text-brand">{group.name ?? 'Group'}</p>
            {strokeIndicator && (
              <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                strokeIndicator.team === 'A'
                  ? 'bg-brand/20 text-brand'
                  : 'bg-danger/20 text-danger'
              }`}>
                Team {strokeIndicator.team} +{strokeIndicator.diff} strokes
              </span>
            )}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {[leftSlots, rightSlots].map((col, ci) => (
            <div key={ci} className="flex flex-col gap-1.5">
              {hasTeams && (
                <span className={`text-xs font-semibold ${ci === 0 ? 'text-brand' : 'text-danger'}`}>
                  Team {ci === 0 ? 'A' : 'B'}
                </span>
              )}
              {col.map((slot, ri) => (
                <div
                  key={slotKey(slot, ci, ri)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold truncate min-w-0 ${slotClass(slot)}`}
                >
                  {slotLabel(slot)}
                </div>
              ))}
            </div>
          ))}
        </div>
      </Card>
    </button>
  )
}
