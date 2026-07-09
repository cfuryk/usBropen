import { useState, useEffect } from 'react'
import { eventService } from '@/services/eventService'
import { userService } from '@/services/userService'
import { Button } from '@/components/ui'
import {
  FAIRNESS_STYLES,
  groupAvgHandicap,
  overallAvgHandicap,
  evaluateGroupFairness,
  buildBalancedGroups,
} from '@/lib/groupBalancer'
import type { GolfEvent, Match } from '@/types'
import type { TeamFormat } from '@/types/round'
import { BROPEN_2026_PARTICIPANTS } from '@/data/bropen2026Participants'

interface Participant {
  id: string
  name: string
  handicap: number | null
  linked: boolean
}

// For team formats: each group has Team A slots and Team B slots
interface PlanGroup {
  id: string
  teamA: Participant[]
  teamB: Participant[]
  members: Participant[] // used for INDIVIDUAL/SCRAMBLE (no teams)
}

interface Props {
  eventId: string
  defaultNumGroups: number
  match?: Match
  onClose: () => void
}

// How many players per team per group for each format
function playersPerTeam(teamFormat: TeamFormat): number {
  if (teamFormat === 'H2H_1V1') return 1
  if (teamFormat === 'H2H_2V2' || teamFormat === 'AGGREGATE') return 2
  return 0 // INDIVIDUAL — no teams
}

function isTeamFormat(teamFormat?: TeamFormat): boolean {
  return !!teamFormat && teamFormat !== 'INDIVIDUAL'
}

function buildEmptyGroups(n: number): PlanGroup[] {
  return Array.from({ length: n }, (_, i) => ({ id: String(i + 1), teamA: [], teamB: [], members: [] }))
}

export function GroupPlannerModal({ eventId, defaultNumGroups, match, onClose }: Props) {
  const [loading, setLoading] = useState(true)
  const [participants, setParticipants] = useState<Participant[]>([])
  const [numGroups, setNumGroups] = useState(defaultNumGroups)
  const [groups, setGroups] = useState<PlanGroup[]>([])
  const [unassigned, setUnassigned] = useState<Participant[]>([])
  const [selected, setSelected] = useState<{ id: string; slot: 'A' | 'B' | 'member' } | null>(null)

  const teamFormat = match?.teamFormat
  const useTeams = isTeamFormat(teamFormat)
  const perTeam = useTeams ? playersPerTeam(teamFormat!) : 0

  useEffect(() => {
    async function load() {
      const event = await eventService.getEvent(eventId)
      if (!event) { setLoading(false); return }
      // Only load profiles for users actually in the event — avoids false matches against all users
      const memberProfiles = await Promise.all(
        event.memberIds.map((uid) => userService.getProfile(uid))
      )
      const members = memberProfiles.filter(Boolean) as import('@/types').UserProfile[]
      const built = buildParticipants(event, members)
      setParticipants(built)
      setUnassigned(built)
      setGroups(buildEmptyGroups(defaultNumGroups))
      setLoading(false)
    }
    load()
  }, [eventId])

  useEffect(() => {
    if (participants.length === 0) return
    setGroups(buildEmptyGroups(numGroups))
    setUnassigned(participants)
    setSelected(null)
  }, [numGroups])

  function buildParticipants(event: GolfEvent, members: import('@/types').UserProfile[]): Participant[] {
    return BROPEN_2026_PARTICIPANTS.map((p) => {
      const emailKey = p.email.replace(/\./g, '_')
      const linkedUid = event.linkedParticipants?.[emailKey]
      const profile = members.find(
        (u) => u.uid === linkedUid || u.email.toLowerCase() === p.email.toLowerCase()
      )
      if (profile) {
        const hcp = event.handicaps[profile.uid] ?? profile.teeSheetHandicap ?? null
        return { id: profile.uid, name: profile.displayName, handicap: hcp, linked: true }
      }
      const pending = event.pendingHandicaps?.[emailKey] ?? null
      return { id: p.email, name: p.name, handicap: pending, linked: false }
    })
  }

  function findParticipant(id: string): Participant | undefined {
    return participants.find((p) => p.id === id)
  }

  function removeFromAll(id: string, gs: PlanGroup[], ua: Participant[]) {
    const newGs = gs.map((g) => ({
      ...g,
      teamA: g.teamA.filter((m) => m.id !== id),
      teamB: g.teamB.filter((m) => m.id !== id),
      members: g.members.filter((m) => m.id !== id),
    }))
    const newUa = ua.filter((p) => p.id !== id)
    return { newGs, newUa }
  }

  function handleTap(participantId: string, dest: { groupId: string; side: 'A' | 'B' | 'member' } | 'unassigned') {
    const participant = findParticipant(participantId)!

    if (!selected) {
      const side = dest === 'unassigned' ? 'member'
        : dest.side
      setSelected({ id: participantId, slot: side })
      return
    }

    if (selected.id === participantId) {
      setSelected(null)
      return
    }

    // Where is the selected participant currently?
    const selParticipant = findParticipant(selected.id)!

    // Swap: remove both from wherever they are, place each in the other's spot
    const afterRemoveSel = removeFromAll(selected.id, groups, unassigned)
    const afterRemoveBoth = removeFromAll(participantId, afterRemoveSel.newGs, afterRemoveSel.newUa)

    let finalGs = afterRemoveBoth.newGs
    let finalUa = afterRemoveBoth.newUa

    // Place tapped participant where selected was
    const selDest = dest === 'unassigned' ? 'unassigned' : null
    void selDest

    // Find where selected was
    const selWasUnassigned = unassigned.some((p) => p.id === selected.id)
    const selWasGroup = selWasUnassigned ? null : groups.find((g) =>
      g.teamA.some((m) => m.id === selected.id) ||
      g.teamB.some((m) => m.id === selected.id) ||
      g.members.some((m) => m.id === selected.id)
    )
    const selWasSide = selWasGroup
      ? selWasGroup.teamA.some((m) => m.id === selected.id) ? 'A'
        : selWasGroup.teamB.some((m) => m.id === selected.id) ? 'B'
        : 'member'
      : 'member'

    // Place selected participant at tap destination
    if (dest === 'unassigned') {
      finalUa = [...finalUa, selParticipant]
    } else {
      finalGs = finalGs.map((g) => {
        if (g.id !== dest.groupId) return g
        if (dest.side === 'A') return { ...g, teamA: [...g.teamA, selParticipant] }
        if (dest.side === 'B') return { ...g, teamB: [...g.teamB, selParticipant] }
        return { ...g, members: [...g.members, selParticipant] }
      })
    }

    // Place tapped participant at selected's old location
    if (selWasUnassigned) {
      finalUa = [...finalUa, participant]
    } else if (selWasGroup) {
      finalGs = finalGs.map((g) => {
        if (g.id !== selWasGroup.id) return g
        if (selWasSide === 'A') return { ...g, teamA: [...g.teamA, participant] }
        if (selWasSide === 'B') return { ...g, teamB: [...g.teamB, participant] }
        return { ...g, members: [...g.members, participant] }
      })
    } else {
      finalUa = [...finalUa, participant]
    }

    setGroups(finalGs)
    setUnassigned(finalUa)
    setSelected(null)
  }

  function handleAutoBalance() {
    const members = participants.map((p) => ({ uid: p.id, handicap: p.handicap }))

    if (useTeams) {
      // Split into Team A and Team B halves first (by handicap interleaving),
      // then balance each half across groups
      const sorted = [...members].sort((a, b) => (a.handicap ?? 0) - (b.handicap ?? 0))
      const teamA: typeof members = []
      const teamB: typeof members = []
      sorted.forEach((m, i) => (i % 2 === 0 ? teamA : teamB).push(m))
      const aAssign = buildBalancedGroups(teamA, numGroups)
      const bAssign = buildBalancedGroups(teamB, numGroups)
      const byId = Object.fromEntries(participants.map((p) => [p.id, p]))
      setGroups(buildEmptyGroups(numGroups).map((g, i) => ({
        ...g,
        teamA: (aAssign[i] ?? []).map((id) => byId[id]).filter(Boolean),
        teamB: (bAssign[i] ?? []).map((id) => byId[id]).filter(Boolean),
        members: [],
      })))
    } else {
      const assignments = buildBalancedGroups(members, numGroups)
      const byId = Object.fromEntries(participants.map((p) => [p.id, p]))
      setGroups(buildEmptyGroups(numGroups).map((g, i) => ({
        ...g,
        members: (assignments[i] ?? []).map((id) => byId[id]).filter(Boolean),
        teamA: [],
        teamB: [],
      })))
    }

    setUnassigned([])
    setSelected(null)
  }

  const allHcps = participants.map((p) => p.handicap)
  const overallAvg = overallAvgHandicap(allHcps)

  function renderParticipantBtn(m: Participant, dest: { groupId: string; side: 'A' | 'B' | 'member' } | 'unassigned', bgClass: string) {
    const isSelected = selected?.id === m.id
    return (
      <button
        key={m.id}
        onClick={() => handleTap(m.id, dest)}
        className={[
          'px-3 py-2 rounded-lg text-xs font-semibold text-left flex flex-col gap-0.5 transition-colors',
          isSelected ? 'ring-2 ring-offset-1 ring-brand' : bgClass,
        ].join(' ')}
        style={isSelected ? { backgroundColor: '#C4B47A', color: '#1a1a1a' } : undefined}
      >
        <span className="truncate">{m.name}</span>
        <span className={`font-normal ${isSelected ? '' : 'text-brand/60'}`}>
          {m.handicap != null ? `HCP ${m.handicap}` : 'No HCP'}
          {!m.linked && <span className="ml-1 text-amber-500">·unlinked</span>}
        </span>
      </button>
    )
  }

  if (loading) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
        <div className="bg-white rounded-2xl p-8">
          <div className="w-8 h-8 border-4 border-brand border-t-transparent rounded-full animate-spin mx-auto" />
        </div>
      </div>
    )
  }

  const formatLabel = !teamFormat || teamFormat === 'INDIVIDUAL' ? 'Foursomes'
    : teamFormat === 'H2H_1V1' ? '1v1 per group'
    : `${perTeam}v${perTeam} per group`

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 px-4 pb-4">
      <div className="w-full max-w-lg bg-white border border-card-border rounded-2xl flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between p-4 border-b border-card-border shrink-0">
          <div>
            <h2 className="font-bold text-brand text-lg">Group Planner</h2>
            <p className="text-xs text-muted mt-0.5">
              {formatLabel} · {selected ? 'tap another to swap' : 'tap to select'} · planning only
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-1">
              <span className="text-xs text-muted">Groups:</span>
              <select
                value={numGroups}
                onChange={(e) => setNumGroups(Number(e.target.value))}
                className="text-sm text-brand border border-card-border rounded-lg px-2 py-1 focus:outline-none focus:border-brand bg-white"
              >
                {[3,4,5,6,7,8].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
            <button
              onClick={handleAutoBalance}
              className="text-xs bg-brand text-white px-3 py-1.5 rounded-lg font-semibold hover:bg-brand-hover transition-colors"
            >
              Auto-Balance
            </button>
            <button onClick={onClose} className="text-muted hover:text-brand text-2xl leading-none">×</button>
          </div>
        </div>

        <div className="overflow-y-auto p-4 flex flex-col gap-4">
          {groups.map((g) => {
            const allMembers = useTeams ? [...g.teamA, ...g.teamB] : g.members
            const avg = groupAvgHandicap(allMembers.map((m) => m.handicap))
            const rating = avg != null && overallAvg != null ? evaluateGroupFairness(avg, overallAvg) : null
            return (
              <div key={g.id} className="bg-card-bg border border-card-border rounded-xl p-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-semibold text-brand">Group {g.id}</span>
                  <div className="flex items-center gap-2">
                    {avg != null && <span className="text-xs text-muted">AVG {avg.toFixed(1)}</span>}
                    {rating && (
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${FAIRNESS_STYLES[rating]}`}>
                        {rating}
                      </span>
                    )}
                  </div>
                </div>

                {useTeams ? (
                  <div className="flex gap-2">
                    {/* Team A */}
                    <div className="flex-1">
                      <p className="text-xs font-semibold text-brand/60 uppercase tracking-wide mb-1">Team A</p>
                      <div className="flex flex-col gap-1">
                        {g.teamA.map((m) => renderParticipantBtn(m, { groupId: g.id, side: 'A' }, 'bg-brand/10 text-brand hover:bg-brand/20'))}
                        {g.teamA.length < perTeam && (
                          <div className="h-10 rounded-lg border-2 border-dashed border-brand/20 flex items-center justify-center">
                            <span className="text-xs text-brand/30">empty</span>
                          </div>
                        )}
                      </div>
                    </div>
                    {/* Team B */}
                    <div className="flex-1">
                      <p className="text-xs font-semibold text-blue-500/70 uppercase tracking-wide mb-1">Team B</p>
                      <div className="flex flex-col gap-1">
                        {g.teamB.map((m) => renderParticipantBtn(m, { groupId: g.id, side: 'B' }, 'bg-blue-50 text-blue-700 hover:bg-blue-100'))}
                        {g.teamB.length < perTeam && (
                          <div className="h-10 rounded-lg border-2 border-dashed border-blue-200 flex items-center justify-center">
                            <span className="text-xs text-blue-300">empty</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2 min-h-[2.5rem]">
                    {g.members.map((m) => renderParticipantBtn(m, { groupId: g.id, side: 'member' }, 'bg-brand/10 text-brand hover:bg-brand/20'))}
                  </div>
                )}
              </div>
            )
          })}

          {unassigned.length > 0 && (
            <div className="bg-card-bg border border-dashed border-card-border rounded-xl p-3">
              <p className="text-xs text-muted uppercase tracking-wide mb-2">Unassigned ({unassigned.length})</p>
              <div className="grid grid-cols-2 gap-2">
                {unassigned.map((m) => renderParticipantBtn(m, 'unassigned', 'bg-amber-50 text-brand border border-amber-200 hover:bg-amber-100'))}
              </div>
            </div>
          )}
        </div>

        <div className="p-4 border-t border-card-border shrink-0">
          <Button variant="secondary" onClick={onClose} className="w-full">Close</Button>
        </div>
      </div>
    </div>
  )
}
