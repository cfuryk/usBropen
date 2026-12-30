import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useRound } from '@/hooks/useRound'
import { useGroups } from '@/hooks/useGroup'
import { userService } from '@/services/userService'
import { groupService } from '@/services/groupService'
import { eventService } from '@/services/eventService'
import { Button, Card } from 'konsta/react'
import { Spinner } from '@/components/ui'
import { Chip } from '@/components/ui'
import { TabBar } from '@/components/ui/TabBar'
import { colorMainBlue, colorMainRed } from '@/components/layout/css'
import {
  groupAvgHandicap,
  overallAvgHandicap,
  evaluateGroupFairness,
  worstRating,
  buildBalancedGroups,
} from '@/lib/groupBalancer'
import type { UserProfile, Group } from '@/types'
import type { Match } from '@/types'
import type { TeamFormat } from '@/types/round'

// ─── shared types ────────────────────────────────────────────────────────────

interface Participant {
  id: string
  name: string
  handicap: number | null
  linked: boolean
}

interface PlanGroup {
  id: string
  teamA: Participant[]
  teamB: Participant[]
  members: Participant[]
}

// ─── helpers ─────────────────────────────────────────────────────────────────

function getHandicap(uid: string, profiles: Record<string, UserProfile>, eventHandicaps?: Record<string, number>): number | null {
  if (eventHandicaps && uid in eventHandicaps) return eventHandicaps[uid]
  return profiles[uid]?.teeSheetHandicap ?? null
}

function playersPerTeam(teamFormat: TeamFormat): number {
  if (teamFormat === 'H2H_1V1') return 1
  if (teamFormat === 'H2H_2V2' || teamFormat === 'AGGREGATE') return 2
  return 0
}

function isTeamFormat(teamFormat?: TeamFormat): boolean {
  return !!teamFormat && teamFormat !== 'INDIVIDUAL'
}

function buildEmptyPlanGroups(n: number): PlanGroup[] {
  return Array.from({ length: n }, (_, i) => ({ id: String(i + 1), teamA: [], teamB: [], members: [] }))
}

// ─── ManageGroupsPage ─────────────────────────────────────────────────────────

export function ManageGroupsPage() {
  const { roundId } = useParams<{ roundId: string }>()
  const navigate = useNavigate()
  const { round, loading: roundLoading } = useRound(roundId!)
  const { groups, loading: groupsLoading } = useGroups(roundId!)
  const [profiles, setProfiles] = useState<Record<string, UserProfile>>({})
  const [eventHandicaps, setEventHandicaps] = useState<Record<string, number>>({})
  const [profilesLoading, setProfilesLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('manage')

  useEffect(() => {
    if (!round) return
    async function load() {
      setProfilesLoading(true)
      const allIds = [...new Set([
        ...groups.flatMap(g => g.golferIds),
        ...(round!.memberIds ?? []),
      ])]
      const results = await Promise.all(allIds.map(uid => userService.getProfile(uid).then(p => ({ uid, p }))))
      const map: Record<string, UserProfile> = {}
      for (const { uid, p } of results) {
        if (p) map[uid] = p
      }
      setProfiles(map)
      if (round!.eventId) {
        const event = await eventService.getEvent(round!.eventId)
        if (event) setEventHandicaps(event.handicaps ?? {})
      }
      setProfilesLoading(false)
    }
    load()
  }, [round?.roundId, round?.memberIds?.length])

  const loading = roundLoading || groupsLoading || profilesLoading

  const tabs = [
    { key: 'plan', label: 'Plan' },
    { key: 'manage', label: 'Manage' },
  ]

  if (loading || !round) {
    return (
      <div className="flex items-center justify-center h-64">
        <Spinner size="lg" />
      </div>
    )
  }

  const hcps = Object.keys(eventHandicaps).length > 0 ? eventHandicaps : undefined

  return (
    <div className="flex flex-col">
      <div className="sticky top-0 z-30 bg-white ios:bg-black">
        <div className="px-4 pt-3 pb-1">
          <Button outline rounded onClick={() => navigate(`/rounds/${roundId}`)} style={{ marginBottom: 0 }}>
            Back to Round
          </Button>
        </div>
        <TabBar tabs={tabs} active={activeTab} onChange={setActiveTab} />
      </div>

      <div className="px-4 pt-4 pb-8 flex flex-col gap-3">
        {activeTab === 'plan' && (
          <PlanTab
            roundId={round.roundId}
            groups={groups}
            profiles={profiles}
            eventHandicaps={hcps}
            allMemberIds={round.memberIds ?? []}
            match={round.match}
            onCommitted={() => setActiveTab('manage')}
          />
        )}
        {activeTab === 'manage' && (
          <ManageTab
            roundId={round.roundId}
            groups={groups}
            profiles={profiles}
            eventHandicaps={hcps}
            allMemberIds={round.memberIds ?? []}
            isScramble={round.scoringFormat === 'scramble'}
          />
        )}
      </div>
    </div>
  )
}

// ─── PlanTab ──────────────────────────────────────────────────────────────────

function PlanTab({
  roundId, groups, profiles, eventHandicaps, allMemberIds, match, onCommitted,
}: {
  roundId: string
  groups: Group[]
  profiles: Record<string, UserProfile>
  eventHandicaps?: Record<string, number>
  allMemberIds: string[]
  match?: Match
  onCommitted: () => void
}) {
  const teamFormat = match?.teamFormat
  const useTeams = isTeamFormat(teamFormat)
  const perTeam = useTeams ? playersPerTeam(teamFormat!) : 0

  const participants: Participant[] = allMemberIds.map(uid => ({
    id: uid,
    name: profiles[uid]?.displayName ?? '…',
    handicap: getHandicap(uid, profiles, eventHandicaps),
    linked: true,
  }))

  const defaultCount = Math.max(groups.length || 1, Math.ceil(allMemberIds.length / 4))
  const [numGroups, setNumGroups] = useState(defaultCount)
  const [planGroups, setPlanGroups] = useState<PlanGroup[]>(buildEmptyPlanGroups(defaultCount))
  const [unassigned, setUnassigned] = useState<Participant[]>(participants)
  const [selected, setSelected] = useState<{ id: string; slot: 'A' | 'B' | 'member' } | null>(null)
  const [committing, setCommitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    setPlanGroups(buildEmptyPlanGroups(numGroups))
    setUnassigned(participants)
    setSelected(null)
  }, [numGroups])

  const overallAvg = overallAvgHandicap(participants.map(p => p.handicap))

  function removeFromAll(id: string, gs: PlanGroup[], ua: Participant[]) {
    return {
      newGs: gs.map(g => ({
        ...g,
        teamA: g.teamA.filter(m => m.id !== id),
        teamB: g.teamB.filter(m => m.id !== id),
        members: g.members.filter(m => m.id !== id),
      })),
      newUa: ua.filter(p => p.id !== id),
    }
  }

  function handleTap(participantId: string, dest: { groupId: string; side: 'A' | 'B' | 'member' } | 'unassigned') {
    const participant = participants.find(p => p.id === participantId)!
    if (!selected) {
      setSelected({ id: participantId, slot: dest === 'unassigned' ? 'member' : dest.side })
      return
    }
    if (selected.id === participantId) { setSelected(null); return }

    const selParticipant = participants.find(p => p.id === selected.id)!
    const afterSel = removeFromAll(selected.id, planGroups, unassigned)
    const afterBoth = removeFromAll(participantId, afterSel.newGs, afterSel.newUa)
    let finalGs = afterBoth.newGs
    let finalUa = afterBoth.newUa

    // Place selected at tap destination
    if (dest === 'unassigned') {
      finalUa = [...finalUa, selParticipant]
    } else {
      finalGs = finalGs.map(g => {
        if (g.id !== dest.groupId) return g
        if (dest.side === 'A') return { ...g, teamA: [...g.teamA, selParticipant] }
        if (dest.side === 'B') return { ...g, teamB: [...g.teamB, selParticipant] }
        return { ...g, members: [...g.members, selParticipant] }
      })
    }

    // Place tapped participant at selected's old location
    const selWasUnassigned = unassigned.some(p => p.id === selected.id)
    const selWasGroup = selWasUnassigned ? null : planGroups.find(g =>
      g.teamA.some(m => m.id === selected.id) ||
      g.teamB.some(m => m.id === selected.id) ||
      g.members.some(m => m.id === selected.id)
    )
    const selWasSide = selWasGroup
      ? selWasGroup.teamA.some(m => m.id === selected.id) ? 'A'
        : selWasGroup.teamB.some(m => m.id === selected.id) ? 'B' : 'member'
      : 'member'

    if (selWasUnassigned) {
      finalUa = [...finalUa, participant]
    } else if (selWasGroup) {
      finalGs = finalGs.map(g => {
        if (g.id !== selWasGroup.id) return g
        if (selWasSide === 'A') return { ...g, teamA: [...g.teamA, participant] }
        if (selWasSide === 'B') return { ...g, teamB: [...g.teamB, participant] }
        return { ...g, members: [...g.members, participant] }
      })
    } else {
      finalUa = [...finalUa, participant]
    }

    setPlanGroups(finalGs)
    setUnassigned(finalUa)
    setSelected(null)
  }

  function handleAutoBalance() {
    const members = participants.map(p => ({ uid: p.id, handicap: p.handicap }))
    if (useTeams) {
      const sorted = [...members].sort((a, b) => (a.handicap ?? 0) - (b.handicap ?? 0))
      const teamA: typeof members = []
      const teamB: typeof members = []
      sorted.forEach((m, i) => (i % 2 === 0 ? teamA : teamB).push(m))
      const aAssign = buildBalancedGroups(teamA, numGroups)
      const bAssign = buildBalancedGroups(teamB, numGroups)
      const byId = Object.fromEntries(participants.map(p => [p.id, p]))
      setPlanGroups(buildEmptyPlanGroups(numGroups).map((g, i) => ({
        ...g,
        teamA: (aAssign[i] ?? []).map(id => byId[id]).filter(Boolean),
        teamB: (bAssign[i] ?? []).map(id => byId[id]).filter(Boolean),
        members: [],
      })))
    } else {
      const assignments = buildBalancedGroups(members, numGroups)
      const byId = Object.fromEntries(participants.map(p => [p.id, p]))
      setPlanGroups(buildEmptyPlanGroups(numGroups).map((g, i) => ({
        ...g,
        members: (assignments[i] ?? []).map(id => byId[id]).filter(Boolean),
        teamA: [],
        teamB: [],
      })))
    }
    setUnassigned([])
    setSelected(null)
  }

  async function handleCommit() {
    setCommitting(true)
    setError('')
    try {
      const existingGroupIds = groups.map(g => g.groupId)
      const assignments = planGroups.map((pg, i) => {
        const allMembers = [...pg.teamA, ...pg.teamB, ...pg.members].filter(m => m.linked)
        return { groupId: existingGroupIds[i] ?? '', golferIds: allMembers.map(m => m.id) }
      })

      if (numGroups > groups.length) {
        // Need to create missing groups first
        for (let i = groups.length; i < numGroups; i++) {
          const firstId = assignments[i]?.golferIds[0]
          if (firstId) await groupService.createGroup(roundId, firstId)
        }
        setError('New groups created — commit again to finalise.')
        setCommitting(false)
        return
      }

      await groupService.rebalanceGroups(
        roundId,
        assignments.filter(a => a.groupId),
      )

      // Commit team assignments if team format
      if (useTeams) {
        await Promise.all(
          planGroups.map((pg, i) => {
            const gid = existingGroupIds[i]
            if (!gid) return Promise.resolve()
            return groupService.updateGroupTeams(
              roundId, gid,
              { teamA: pg.teamA.filter(m => m.linked).map(m => m.id), teamB: pg.teamB.filter(m => m.linked).map(m => m.id) },
              { teamA: [], teamB: [] },
            )
          })
        )
      }

      onCommitted()
    } catch {
      setError('Failed to commit groups.')
    } finally {
      setCommitting(false)
    }
  }

  function renderBtn(m: Participant, dest: { groupId: string; side: 'A' | 'B' | 'member' } | 'unassigned', bgStyle: React.CSSProperties) {
    const isSelected = selected?.id === m.id
    return (
      <button
        key={m.id}
        onClick={() => handleTap(m.id, dest)}
        className={[
          'px-3 py-2 rounded-lg text-xs font-semibold text-left flex flex-col gap-0.5 transition-colors border',
          isSelected ? 'ring-2 ring-offset-1' : '',
        ].join(' ')}
        style={isSelected
          ? { backgroundColor: `${colorMainBlue}33`, color: colorMainBlue, borderColor: colorMainBlue }
          : bgStyle
        }
      >
        <span className="truncate">{m.name}</span>
        <span className="font-normal opacity-60">{m.handicap != null ? `HCP ${m.handicap}` : 'No HCP'}</span>
      </button>
    )
  }

  const memberBg: React.CSSProperties = { backgroundColor: `${colorMainBlue}11`, color: colorMainBlue, borderColor: `${colorMainBlue}33` }
  const teamABg: React.CSSProperties = { backgroundColor: `${colorMainBlue}11`, color: colorMainBlue, borderColor: `${colorMainBlue}33` }
  const teamBBg: React.CSSProperties = { backgroundColor: `${colorMainRed}11`, color: colorMainRed, borderColor: `${colorMainRed}33` }
  const unassignedBg: React.CSSProperties = { backgroundColor: '#f9731611', color: '#f97316', borderColor: '#f9731633' }

  return (
    <>
      {/* Controls */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex items-center gap-1.5">
          <span className="text-xs opacity-50">Groups:</span>
          <select
            value={numGroups}
            onChange={e => setNumGroups(Number(e.target.value))}
            className="text-sm border ios:border-white/20 rounded-lg px-2 py-1 focus:outline-none bg-transparent"
            style={{ color: colorMainBlue, borderColor: `${colorMainBlue}44` }}
          >
            {[2,3,4,5,6,7,8,9,10].map(n => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
        <Button outline rounded small onClick={handleAutoBalance} style={{ marginBottom: 0 }}>
          Auto-Balance
        </Button>
        {selected && (
          <span className="text-xs opacity-50 italic">
            {profiles[selected.id]?.displayName ?? '…'} selected — tap another to swap
          </span>
        )}
      </div>

      {error && <p className="text-xs" style={{ color: colorMainRed }}>{error}</p>}

      {/* Plan groups */}
      {planGroups.map(g => {
        const allMembers = useTeams ? [...g.teamA, ...g.teamB] : g.members
        const avg = groupAvgHandicap(allMembers.map(m => m.handicap))
        const rating = avg != null && overallAvg != null ? evaluateGroupFairness(avg, overallAvg) : null
        return (
          <Card key={g.id} outline contentWrapPadding="" style={{ marginBottom: 0 }}>
            <div className="px-4 pt-2.5 pb-2 border-b ios:border-white/10 flex items-center justify-between">
              <span className="text-xs font-semibold opacity-40 uppercase tracking-wider">Group {g.id}</span>
              <div className="flex items-center gap-1.5">
                {avg != null && <span className="text-xs opacity-40">AVG {avg.toFixed(1)}</span>}
                {rating && <Chip label={rating} color={rating === 'Great' ? '#41f631' : rating === 'Good' ? colorMainBlue : rating === 'Fair' ? '#f97316' : colorMainRed} />}
              </div>
            </div>
            <div className="p-3">
              {useTeams ? (
                <div className="flex gap-2">
                  <div className="flex-1">
                    <p className="text-xs font-semibold uppercase tracking-wide mb-1.5 opacity-40">Team A</p>
                    <div className="flex flex-col gap-1.5">
                      {g.teamA.map(m => renderBtn(m, { groupId: g.id, side: 'A' }, teamABg))}
                      {g.teamA.length < perTeam && (
                        <div className="h-10 rounded-lg border border-dashed border-black/10 ios:border-white/10 flex items-center justify-center">
                          <span className="text-xs opacity-20">empty</span>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex-1">
                    <p className="text-xs font-semibold uppercase tracking-wide mb-1.5 opacity-40" style={{ color: colorMainRed }}>Team B</p>
                    <div className="flex flex-col gap-1.5">
                      {g.teamB.map(m => renderBtn(m, { groupId: g.id, side: 'B' }, teamBBg))}
                      {g.teamB.length < perTeam && (
                        <div className="h-10 rounded-lg border border-dashed border-black/10 ios:border-white/10 flex items-center justify-center">
                          <span className="text-xs opacity-20">empty</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-1.5">
                  {g.members.map(m => renderBtn(m, { groupId: g.id, side: 'member' }, memberBg))}
                </div>
              )}
            </div>
          </Card>
        )
      })}

      {/* Unassigned */}
      {unassigned.length > 0 && (
        <Card outline contentWrapPadding="" style={{ marginBottom: 0 }}>
          <div className="px-4 pt-2.5 pb-2 border-b ios:border-white/10">
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: '#f97316', opacity: 0.7 }}>
              Unassigned ({unassigned.length})
            </span>
          </div>
          <div className="p-3 grid grid-cols-2 gap-1.5">
            {unassigned.map(m => renderBtn(m, 'unassigned', unassignedBg))}
          </div>
        </Card>
      )}

      {/* Commit */}
      <Button rounded onClick={handleCommit} disabled={committing || unassigned.length > 0} style={{ marginBottom: 0 }}>
        {committing ? 'Committing…' : unassigned.length > 0 ? `${unassigned.length} player${unassigned.length !== 1 ? 's' : ''} unassigned` : 'Commit to Round'}
      </Button>
    </>
  )
}

// ─── ManageTab ────────────────────────────────────────────────────────────────

interface ManageSelection {
  golferId: string
  groupId: string
}

function ManageTab({
  roundId, groups, profiles, eventHandicaps, allMemberIds, isScramble,
}: {
  roundId: string
  groups: Group[]
  profiles: Record<string, UserProfile>
  eventHandicaps?: Record<string, number>
  allMemberIds: string[]
  isScramble: boolean
}) {
  const [selected, setSelected] = useState<ManageSelection | null>(null)
  const [swapping, setSwapping] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [removingGuest, setRemovingGuest] = useState<string | null>(null)
  const [assigningTeam, setAssigningTeam] = useState<string | null>(null)
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null)
  const [editingName, setEditingName] = useState('')
  const [savingName, setSavingName] = useState(false)
  const [error, setError] = useState('')

  async function handleRemoveGuest(groupId: string, guestName: string) {
    setRemovingGuest(`${groupId}:${guestName}`)
    try { await groupService.removeGuestFromGroup(roundId, groupId, guestName) }
    catch { setError('Failed to remove guest.') }
    finally { setRemovingGuest(null) }
  }

  async function handleSetGolferTeam(groupId: string, uid: string, team: 'A' | 'B') {
    const group = groups.find(g => g.groupId === groupId)
    if (!group?.teams) return
    const key = `${groupId}:uid:${uid}`
    setAssigningTeam(key)
    try {
      const newTeamA = team === 'A' ? [...group.teams.teamA.filter(id => id !== uid), uid] : group.teams.teamA.filter(id => id !== uid)
      const newTeamB = team === 'B' ? [...group.teams.teamB.filter(id => id !== uid), uid] : group.teams.teamB.filter(id => id !== uid)
      await groupService.updateGroupTeams(roundId, groupId, { teamA: newTeamA, teamB: newTeamB }, group.guestTeams ?? { teamA: [], teamB: [] })
    } catch { setError('Failed to assign team.') }
    finally { setAssigningTeam(null) }
  }

  async function handleSetGuestTeam(groupId: string, guestName: string, team: 'A' | 'B') {
    const group = groups.find(g => g.groupId === groupId)
    if (!group?.teams) return
    const key = `${groupId}:guest:${guestName}`
    setAssigningTeam(key)
    try {
      const current = group.guestTeams ?? { teamA: [], teamB: [] }
      const newTeamA = team === 'A' ? [...current.teamA.filter(n => n !== guestName), guestName] : current.teamA.filter(n => n !== guestName)
      const newTeamB = team === 'B' ? [...current.teamB.filter(n => n !== guestName), guestName] : current.teamB.filter(n => n !== guestName)
      await groupService.updateGroupTeams(roundId, groupId, group.teams, { teamA: newTeamA, teamB: newTeamB })
    } catch { setError('Failed to assign guest team.') }
    finally { setAssigningTeam(null) }
  }

  async function handleTap(golferId: string, groupId: string) {
    if (swapping || generating) return
    setError('')
    if (!selected) { setSelected({ golferId, groupId }); return }
    if (selected.golferId === golferId) { setSelected(null); return }
    setSwapping(true)
    try {
      const selIsUnassigned = selected.groupId === '__unassigned__'
      const tapIsUnassigned = groupId === '__unassigned__'
      if (selIsUnassigned && !tapIsUnassigned) {
        await groupService.addGolferToGroup(roundId, groupId, selected.golferId)
      } else if (!selIsUnassigned && !tapIsUnassigned) {
        await groupService.swapGolfers(roundId, selected, { golferId, groupId })
      }
    } catch { setError('Failed to move player.') }
    finally { setSwapping(false); setSelected(null) }
  }

  async function handleSaveName(groupId: string) {
    const trimmed = editingName.trim()
    if (!trimmed) return
    setSavingName(true)
    try { await groupService.updateGroupName(roundId, groupId, trimmed) }
    catch { setError('Failed to rename group.') }
    finally { setSavingName(false); setEditingGroupId(null) }
  }

  async function handleGenerate() {
    setGenerating(true)
    setError('')
    setSelected(null)
    try {
      const assignedUids = new Set(groups.flatMap(g => g.golferIds))
      const unassignedUids = allMemberIds.filter(uid => !assignedUids.has(uid))
      const allUids = [...groups.flatMap(g => g.golferIds), ...unassignedUids]
      const members = allUids.map(uid => ({ uid, handicap: getHandicap(uid, profiles, eventHandicaps) }))
      const targetGroups = Math.max(groups.length, Math.ceil(allUids.length / 4))
      const newAssignments = buildBalancedGroups(members, targetGroups)
      if (targetGroups > groups.length) {
        for (let i = groups.length; i < targetGroups; i++) {
          const firstUid = newAssignments[i]?.[0]
          if (firstUid) await groupService.createGroup(roundId, firstUid)
        }
        setError('New groups created — tap Generate again to rebalance.')
        setGenerating(false)
        return
      }
      await groupService.rebalanceGroups(
        roundId,
        groups.map((g, i) => ({ groupId: g.groupId, golferIds: newAssignments[i] ?? [] })),
      )
    } catch { setError('Failed to generate groups.') }
    finally { setGenerating(false) }
  }

  const allUids = groups.flatMap(g => g.golferIds)
  const overall = isScramble ? overallAvgHandicap(allUids.map(uid => getHandicap(uid, profiles, eventHandicaps))) : null
  const groupStats = groups.map(g => {
    const avg = isScramble ? groupAvgHandicap(g.golferIds.map(uid => getHandicap(uid, profiles, eventHandicaps))) : null
    const fairness = isScramble && avg != null && overall != null ? evaluateGroupFairness(avg, overall) : null
    return { avg, fairness }
  })
  const overallFairness = isScramble ? worstRating(groupStats.map(s => s.fairness)) : null

  const assignedIds = new Set(groups.flatMap(g => g.golferIds))
  const unassigned = allMemberIds.filter(uid => !assignedIds.has(uid))

  return (
    <>
      {/* Controls */}
      <div className="flex items-center gap-2 flex-wrap">
        {isScramble && (
          <Button outline rounded small onClick={handleGenerate} disabled={generating || swapping} style={{ marginBottom: 0 }}>
            {generating ? 'Generating…' : 'Generate Balanced'}
          </Button>
        )}
        {overallFairness && <Chip label={overallFairness} color={overallFairness === 'Great' ? '#41f631' : overallFairness === 'Good' ? colorMainBlue : overallFairness === 'Fair' ? '#f97316' : colorMainRed} />}
        {selected && (
          <span className="text-xs opacity-50 italic">
            {profiles[selected.golferId]?.displayName ?? '…'} selected — tap another to swap
          </span>
        )}
      </div>

      {error && <p className="text-xs" style={{ color: colorMainRed }}>{error}</p>}

      {/* Live groups */}
      {groups.map((group, gi) => {
        const { avg, fairness } = groupStats[gi]
        return (
          <Card key={group.groupId} outline contentWrapPadding="" style={{ marginBottom: 0 }}>
            <div className="px-4 pt-2.5 pb-2 border-b ios:border-white/10 flex items-center justify-between">
              {editingGroupId === group.groupId ? (
                <div className="flex items-center gap-1 flex-1 mr-2">
                  <input
                    autoFocus
                    value={editingName}
                    onChange={e => setEditingName(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') handleSaveName(group.groupId); if (e.key === 'Escape') setEditingGroupId(null) }}
                    disabled={savingName}
                    className="flex-1 text-xs font-semibold border rounded px-2 py-0.5 bg-transparent focus:outline-none"
                    style={{ borderColor: colorMainBlue, color: colorMainBlue }}
                    maxLength={40}
                  />
                  <button onClick={() => handleSaveName(group.groupId)} disabled={savingName} className="text-xs font-semibold disabled:opacity-50" style={{ color: colorMainBlue }}>
                    {savingName ? '…' : 'Save'}
                  </button>
                  <button onClick={() => setEditingGroupId(null)} className="text-xs opacity-40 hover:opacity-80">✕</button>
                </div>
              ) : (
                <button
                  onClick={() => { setEditingGroupId(group.groupId); setEditingName(group.name ?? `Group ${gi + 1}`) }}
                  className="text-xs font-semibold uppercase tracking-wider opacity-40 hover:opacity-70 flex items-center gap-1 transition-opacity"
                >
                  {group.name ?? `Group ${gi + 1}`}
                  <svg className="w-2.5 h-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L6.832 19.82a4.5 4.5 0 01-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 011.13-1.897L16.862 4.487z" />
                  </svg>
                </button>
              )}
              <div className="flex items-center gap-1.5 shrink-0">
                {avg != null && <span className="text-xs opacity-40">AVG {avg.toFixed(1)}</span>}
                {fairness && <Chip label={fairness} color={fairness === 'Great' ? '#41f631' : fairness === 'Good' ? colorMainBlue : fairness === 'Fair' ? '#f97316' : colorMainRed} />}
              </div>
            </div>

            <div className="p-3">
              <div className="grid grid-cols-2 gap-1.5">
                {group.golferIds.map(gid => {
                  const isSelected = selected?.golferId === gid
                  const name = profiles[gid]?.displayName ?? '…'
                  const hcp = getHandicap(gid, profiles, eventHandicaps)
                  const onTeamA = group.teams?.teamA.includes(gid)
                  const onTeamB = group.teams?.teamB.includes(gid)
                  const hasTeams = group.teams !== null
                  const isAssigning = assigningTeam === `${group.groupId}:uid:${gid}`
                  return (
                    <button
                      key={gid}
                      onClick={() => handleTap(gid, group.groupId)}
                      disabled={swapping || generating}
                      className="px-3 py-2 rounded-lg text-xs font-semibold text-left flex flex-col gap-0.5 transition-colors border disabled:opacity-50"
                      style={isSelected
                        ? { backgroundColor: `${colorMainBlue}33`, color: colorMainBlue, borderColor: colorMainBlue }
                        : { backgroundColor: `${colorMainBlue}11`, color: colorMainBlue, borderColor: `${colorMainBlue}33` }
                      }
                    >
                      <span className="truncate">{name}</span>
                      {isScramble && <span className="font-normal opacity-60">{hcp != null ? `HCP ${hcp}` : 'No HCP'}</span>}
                      {hasTeams && (
                        <div className="flex gap-1 mt-0.5" onClick={e => e.stopPropagation()}>
                          <button
                            onClick={() => void handleSetGolferTeam(group.groupId, gid, 'A')}
                            disabled={isAssigning}
                            className="px-1.5 py-0.5 rounded text-[10px] font-bold transition-colors disabled:opacity-50"
                            style={onTeamA
                              ? { backgroundColor: colorMainBlue, color: '#fff' }
                              : { backgroundColor: `${colorMainBlue}22`, color: colorMainBlue }
                            }
                          >A</button>
                          <button
                            onClick={() => void handleSetGolferTeam(group.groupId, gid, 'B')}
                            disabled={isAssigning}
                            className="px-1.5 py-0.5 rounded text-[10px] font-bold transition-colors disabled:opacity-50"
                            style={onTeamB
                              ? { backgroundColor: colorMainRed, color: '#fff' }
                              : { backgroundColor: `${colorMainRed}22`, color: colorMainRed }
                            }
                          >B</button>
                        </div>
                      )}
                    </button>
                  )
                })}
              </div>

              {(group.guestNames ?? []).length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {(group.guestNames ?? []).map(name => {
                    const removeKey = `${group.groupId}:${name}`
                    const isRemoving = removingGuest === removeKey
                    const isAssigning = assigningTeam === `${group.groupId}:guest:${name}`
                    const hasTeams = group.teams !== null
                    const onTeamA = group.guestTeams?.teamA.includes(name)
                    const onTeamB = group.guestTeams?.teamB.includes(name)
                    return (
                      <div key={removeKey} className="flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold border" style={{ backgroundColor: '#f9731611', color: '#f97316', borderColor: '#f9731633' }}>
                        {hasTeams && (
                          <>
                            <button onClick={() => void handleSetGuestTeam(group.groupId, name, 'A')} disabled={isAssigning || isRemoving} className="px-1.5 py-0.5 rounded text-[10px] font-bold disabled:opacity-50" style={onTeamA ? { backgroundColor: colorMainBlue, color: '#fff' } : { backgroundColor: `${colorMainBlue}22`, color: colorMainBlue }}>A</button>
                            <button onClick={() => void handleSetGuestTeam(group.groupId, name, 'B')} disabled={isAssigning || isRemoving} className="px-1.5 py-0.5 rounded text-[10px] font-bold disabled:opacity-50" style={onTeamB ? { backgroundColor: colorMainRed, color: '#fff' } : { backgroundColor: `${colorMainRed}22`, color: colorMainRed }}>B</button>
                          </>
                        )}
                        <span>{name}</span>
                        <button onClick={() => void handleRemoveGuest(group.groupId, name)} disabled={isRemoving || isAssigning} className="opacity-50 hover:opacity-100 disabled:opacity-30 leading-none">
                          {isRemoving ? '…' : '✕'}
                        </button>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </Card>
        )
      })}

      {/* Unassigned members */}
      {unassigned.length > 0 && (
        <Card outline contentWrapPadding="" style={{ marginBottom: 0 }}>
          <div className="px-4 pt-2.5 pb-2 border-b ios:border-white/10">
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: '#f97316', opacity: 0.7 }}>
              Not yet assigned ({unassigned.length})
            </span>
          </div>
          <div className="p-3 grid grid-cols-2 gap-1.5">
            {unassigned.map(uid => {
              const isSelected = selected?.golferId === uid
              return (
                <button
                  key={uid}
                  onClick={() => handleTap(uid, '__unassigned__')}
                  disabled={swapping || generating}
                  className="px-3 py-2 rounded-lg text-xs font-semibold text-left transition-colors border disabled:opacity-50"
                  style={isSelected
                    ? { backgroundColor: `${colorMainBlue}33`, color: colorMainBlue, borderColor: colorMainBlue }
                    : { backgroundColor: '#f9731611', color: '#f97316', borderColor: '#f9731633' }
                  }
                >
                  {profiles[uid]?.displayName ?? '…'}
                </button>
              )
            })}
          </div>
        </Card>
      )}
    </>
  )
}
