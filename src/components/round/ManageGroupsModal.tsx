import { useState, useEffect } from 'react'
import type { Group } from '@/types'
import type { UserProfile } from '@/types'
import { userService } from '@/services/userService'
import { groupService } from '@/services/groupService'
import { Button } from '@/components/ui'
import {
  FAIRNESS_STYLES,
  groupAvgHandicap,
  overallAvgHandicap,
  evaluateGroupFairness,
  worstRating,
  buildBalancedGroups,
} from '@/lib/groupBalancer'

interface Props {
  roundId: string
  groups: Group[]
  onClose: () => void
  isScramble?: boolean
  memberProfiles?: Record<string, UserProfile>
  eventHandicaps?: Record<string, number>
  allMemberIds?: string[]
}

interface Selection {
  golferId: string
  groupId: string
}

// Local helper — resolves handicap for a uid from profiles/eventHandicaps
function getHandicap(uid: string, profiles: Record<string, UserProfile>, eventHandicaps?: Record<string, number>): number | null {
  if (eventHandicaps && uid in eventHandicaps) return eventHandicaps[uid]
  return profiles[uid]?.teeSheetHandicap ?? null
}

export function ManageGroupsModal({ roundId, groups, onClose, isScramble, memberProfiles = {}, eventHandicaps, allMemberIds }: Props) {
  const [profiles, setProfiles] = useState<Record<string, UserProfile>>(memberProfiles)
  const [selected, setSelected] = useState<Selection | null>(null)
  const [swapping, setSwapping] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [removingGuest, setRemovingGuest] = useState<string | null>(null)
  const [assigningTeam, setAssigningTeam] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null)
  const [editingName, setEditingName] = useState('')
  const [savingName, setSavingName] = useState(false)

  useEffect(() => {
    // If parent didn't supply profiles (non-scramble path), fetch them
    if (Object.keys(memberProfiles).length > 0) {
      setProfiles(memberProfiles)
      return
    }
    const allIds = [...new Set(groups.flatMap((g) => g.golferIds))]
    Promise.all(allIds.map((uid) => userService.getProfile(uid).then((p) => ({ uid, p })))).then(
      (results) => {
        const map: Record<string, UserProfile> = {}
        for (const { uid, p } of results) {
          if (p) map[uid] = p
        }
        setProfiles(map)
      },
    )
  }, [groups, memberProfiles])

  // Keep profiles in sync if parent's map updates
  useEffect(() => {
    if (Object.keys(memberProfiles).length > 0) setProfiles(memberProfiles)
  }, [memberProfiles])

  async function handleRemoveGuest(groupId: string, guestName: string) {
    setRemovingGuest(`${groupId}:${guestName}`)
    try {
      await groupService.removeGuestFromGroup(roundId, groupId, guestName)
    } catch {
      setError('Failed to remove guest.')
    } finally {
      setRemovingGuest(null)
    }
  }

  async function handleSetGolferTeam(groupId: string, uid: string, team: 'A' | 'B') {
    const group = groups.find((g) => g.groupId === groupId)
    if (!group?.teams) return
    const key = `${groupId}:uid:${uid}`
    setAssigningTeam(key)
    try {
      const newTeamA = team === 'A'
        ? [...group.teams.teamA.filter((id) => id !== uid), uid]
        : group.teams.teamA.filter((id) => id !== uid)
      const newTeamB = team === 'B'
        ? [...group.teams.teamB.filter((id) => id !== uid), uid]
        : group.teams.teamB.filter((id) => id !== uid)
      await groupService.updateGroupTeams(roundId, groupId, { teamA: newTeamA, teamB: newTeamB }, group.guestTeams ?? { teamA: [], teamB: [] })
    } catch {
      setError('Failed to assign team.')
    } finally {
      setAssigningTeam(null)
    }
  }

  async function handleSetGuestTeam(groupId: string, guestName: string, team: 'A' | 'B') {
    const group = groups.find((g) => g.groupId === groupId)
    if (!group?.teams) return
    const key = `${groupId}:guest:${guestName}`
    setAssigningTeam(key)
    try {
      const current = group.guestTeams ?? { teamA: [], teamB: [] }
      const newTeamA = team === 'A'
        ? [...current.teamA.filter((n) => n !== guestName), guestName]
        : current.teamA.filter((n) => n !== guestName)
      const newTeamB = team === 'B'
        ? [...current.teamB.filter((n) => n !== guestName), guestName]
        : current.teamB.filter((n) => n !== guestName)
      await groupService.updateGroupTeams(roundId, groupId, group.teams, { teamA: newTeamA, teamB: newTeamB })
    } catch {
      setError('Failed to assign guest team.')
    } finally {
      setAssigningTeam(null)
    }
  }

  async function handleTap(golferId: string, groupId: string) {
    if (swapping || generating) return
    setError('')

    if (!selected) {
      setSelected({ golferId, groupId })
      return
    }

    if (selected.golferId === golferId) {
      setSelected(null)
      return
    }

    setSwapping(true)
    try {
      const selIsUnassigned = selected.groupId === '__unassigned__'
      const tapIsUnassigned = groupId === '__unassigned__'

      if (selIsUnassigned && !tapIsUnassigned) {
        // Move unassigned player into the tapped group
        await groupService.addGolferToGroup(roundId, groupId, selected.golferId)
      } else if (!selIsUnassigned && !tapIsUnassigned) {
        await groupService.swapGolfers(roundId, selected, { golferId, groupId })
      }
      // Unassigned → unassigned or group → unassigned: no-op
    } catch {
      setError('Failed to move player.')
    } finally {
      setSwapping(false)
      setSelected(null)
    }
  }

  async function handleSaveName(groupId: string) {
    const trimmed = editingName.trim()
    if (!trimmed) return
    setSavingName(true)
    try {
      await groupService.updateGroupName(roundId, groupId, trimmed)
    } catch {
      setError('Failed to rename group.')
    } finally {
      setSavingName(false)
      setEditingGroupId(null)
    }
  }

  async function handleGenerate() {
    setGenerating(true)
    setError('')
    setSelected(null)
    try {
      // Include all members — those in groups + unassigned
      const assignedUids = new Set(groups.flatMap((g) => g.golferIds))
      const unassignedUids = (allMemberIds ?? []).filter((uid) => !assignedUids.has(uid))
      const allUids = [...groups.flatMap((g) => g.golferIds), ...unassignedUids]
      const members = allUids.map((uid) => ({ uid, handicap: getHandicap(uid, profiles, eventHandicaps) }))

      // Use enough groups to keep max 4 per group, min existing group count
      const targetGroups = Math.max(groups.length, Math.ceil(allUids.length / 4))
      const newAssignments = buildBalancedGroups(members, targetGroups)

      // Rebalance existing groups — if we need more groups, create them first
      const existingGroupIds = groups.map((g) => g.groupId)
      if (targetGroups > groups.length) {
        for (let i = groups.length; i < targetGroups; i++) {
          const firstUid = newAssignments[i]?.[0]
          if (firstUid) {
            await groupService.createGroup(roundId, firstUid)
          }
        }
        // Fetch updated groups after creation
        setError('New groups created — reopen to rebalance all.')
        setGenerating(false)
        return
      }

      await groupService.rebalanceGroups(
        roundId,
        existingGroupIds.map((groupId, i) => ({ groupId, golferIds: newAssignments[i] ?? [] })),
      )
    } catch {
      setError('Failed to generate groups.')
    } finally {
      setGenerating(false)
    }
  }

  // ---------------------------------------------------------------------------
  // Scramble fairness computations (reactive on groups + profiles)
  // ---------------------------------------------------------------------------
  const allUids = groups.flatMap((g) => g.golferIds)
  const overall = isScramble ? overallAvgHandicap(allUids.map((uid) => getHandicap(uid, profiles, eventHandicaps))) : null

  const groupStats = groups.map((g) => {
    const avg = isScramble ? groupAvgHandicap(g.golferIds.map((uid) => getHandicap(uid, profiles, eventHandicaps))) : null
    const fairness = isScramble && avg != null && overall != null
      ? evaluateGroupFairness(avg, overall)
      : null
    return { avg, fairness }
  })

  const overallFairness = isScramble
    ? worstRating(groupStats.map((s) => s.fairness))
    : null

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 px-4 pb-4">
      <div className="w-full max-w-lg bg-white border border-card-border rounded-2xl flex flex-col max-h-[80vh]">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-card-border shrink-0">
          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-bold text-brand text-lg">Manage Groups</h2>
              {overallFairness && (
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${FAIRNESS_STYLES[overallFairness]}`}>
                  {overallFairness}
                </span>
              )}
            </div>
            <p className="text-xs text-muted">
              {selected
                ? `${profiles[selected.golferId]?.displayName ?? '…'} selected — tap a group player to swap or assign`
                : 'Tap a player to select, then tap another to swap or assign'}
            </p>
          </div>
          <div className="flex items-center gap-2 ml-3 shrink-0">
            {isScramble && (
              <button
                type="button"
                onClick={handleGenerate}
                disabled={generating || swapping}
                className="text-xs bg-brand text-white px-3 py-1.5 rounded-lg font-semibold hover:bg-brand-hover transition-colors disabled:opacity-50"
              >
                {generating ? 'Generating…' : 'Generate Balanced Groups'}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="text-muted hover:text-brand transition-colors text-2xl leading-none"
            >
              ×
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-4 flex flex-col gap-4">
          {error && <p className="text-sm text-danger">{error}</p>}

          {groups.map((group, gi) => {
            const { avg, fairness } = groupStats[gi]
            return (
              <div key={group.groupId} className="bg-card-bg border border-card-border rounded-xl p-3">
                {/* Group header */}
                <div className="flex items-center justify-between mb-2">
                  {editingGroupId === group.groupId ? (
                    <div className="flex items-center gap-1 flex-1 mr-2">
                      <input
                        autoFocus
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleSaveName(group.groupId)
                          if (e.key === 'Escape') setEditingGroupId(null)
                        }}
                        disabled={savingName}
                        className="flex-1 text-sm font-semibold border border-brand rounded px-2 py-0.5 text-brand focus:outline-none"
                        maxLength={40}
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveName(group.groupId)}
                        disabled={savingName}
                        className="text-xs bg-brand text-white px-2 py-0.5 rounded font-semibold disabled:opacity-50"
                      >
                        {savingName ? '…' : 'Save'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingGroupId(null)}
                        className="text-xs text-muted hover:text-brand px-1"
                      >
                        ✕
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => { setEditingGroupId(group.groupId); setEditingName(group.name ?? `Group ${gi + 1}`) }}
                      className="font-semibold text-brand text-left hover:underline flex items-center gap-1"
                      title="Rename group"
                    >
                      {group.name ?? `Group ${gi + 1}`}
                      <svg className="w-3 h-3 text-brand/50" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L6.832 19.82a4.5 4.5 0 01-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 011.13-1.897L16.862 4.487z" />
                      </svg>
                    </button>
                  )}
                  <div className="flex items-center gap-2 shrink-0">
                    {avg != null && (
                      <span className="text-xs text-muted">AVG GHIN {avg.toFixed(1)}</span>
                    )}
                    {fairness && (
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${FAIRNESS_STYLES[fairness]}`}>
                        {fairness}
                      </span>
                    )}
                  </div>
                </div>

                {group.golferIds.length === 0 ? (
                  <p className="text-xs text-muted">No players</p>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {group.golferIds.map((gid) => {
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
                          type="button"
                          onClick={() => handleTap(gid, group.groupId)}
                          disabled={swapping || generating}
                          className={[
                            'px-3 py-2 rounded-lg text-xs font-semibold truncate transition-colors text-left flex flex-col gap-0.5',
                            isSelected
                              ? 'ring-2 ring-offset-1'
                              : 'bg-brand/10 text-brand hover:bg-brand/20',
                            swapping || generating ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer',
                          ].join(' ')}
                          style={isSelected ? { backgroundColor: '#C4B47A', color: '#1a1a1a' } : undefined}
                        >
                          <span className="truncate">{name}</span>
                          {isScramble && (
                            <span className={`font-normal ${isSelected ? '' : 'text-brand/60'}`}>
                              {hcp != null ? `HCP ${hcp}` : 'No HCP'}
                            </span>
                          )}
                          {hasTeams && (
                            <div
                              className="flex gap-1 mt-0.5"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                onClick={() => void handleSetGolferTeam(group.groupId, gid, 'A')}
                                disabled={isAssigning}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-colors disabled:opacity-50 ${
                                  onTeamA ? 'bg-brand text-white' : 'bg-brand/20 text-brand hover:bg-brand/40'
                                }`}
                              >A</button>
                              <button
                                type="button"
                                onClick={() => void handleSetGolferTeam(group.groupId, gid, 'B')}
                                disabled={isAssigning}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-colors disabled:opacity-50 ${
                                  onTeamB ? 'bg-danger text-white' : 'bg-danger/20 text-danger hover:bg-danger/40'
                                }`}
                              >B</button>
                            </div>
                          )}
                        </button>
                      )
                    })}
                  </div>
                )}

                {/* Guest members */}
                {(group.guestNames ?? []).length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {(group.guestNames ?? []).map((name) => {
                      const removeKey = `${group.groupId}:${name}`
                      const isRemoving = removingGuest === removeKey
                      const isAssigning = assigningTeam === `${group.groupId}:guest:${name}`
                      const hasTeams = group.teams !== null
                      const onTeamA = group.guestTeams?.teamA.includes(name)
                      const onTeamB = group.guestTeams?.teamB.includes(name)
                      return (
                        <div
                          key={removeKey}
                          className="flex items-center gap-1 bg-orange-50 border border-orange-200 text-orange-700 rounded-full px-2.5 py-1 text-xs font-semibold"
                        >
                          {hasTeams && (
                            <>
                              <button
                                type="button"
                                onClick={() => void handleSetGuestTeam(group.groupId, name, 'A')}
                                disabled={isAssigning || isRemoving}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-colors disabled:opacity-50 ${
                                  onTeamA ? 'bg-brand text-white' : 'bg-brand/20 text-brand hover:bg-brand/40'
                                }`}
                              >A</button>
                              <button
                                type="button"
                                onClick={() => void handleSetGuestTeam(group.groupId, name, 'B')}
                                disabled={isAssigning || isRemoving}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-colors disabled:opacity-50 ${
                                  onTeamB ? 'bg-danger text-white' : 'bg-danger/20 text-danger hover:bg-danger/40'
                                }`}
                              >B</button>
                            </>
                          )}
                          <span>{name}</span>
                          <button
                            type="button"
                            onClick={() => void handleRemoveGuest(group.groupId, name)}
                            disabled={isRemoving || isAssigning}
                            className="text-orange-400 hover:text-orange-700 transition-colors disabled:opacity-50 leading-none"
                            title="Remove guest"
                          >
                            {isRemoving ? '…' : '✕'}
                          </button>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}

          {/* Unassigned members — in memberIds but not in any group */}
          {(() => {
            const assignedIds = new Set(groups.flatMap((g) => g.golferIds))
            const unassigned = (allMemberIds ?? []).filter((uid) => !assignedIds.has(uid))
            if (unassigned.length === 0) return null
            return (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3">
                <p className="text-xs font-semibold text-amber-700 uppercase tracking-wide mb-2">
                  Not yet assigned ({unassigned.length})
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {unassigned.map((uid) => {
                    const isSelected = selected?.golferId === uid
                    return (
                      <button
                        key={uid}
                        type="button"
                        onClick={() => handleTap(uid, '__unassigned__')}
                        disabled={swapping || generating}
                        className={[
                          'px-3 py-2 rounded-lg text-xs font-semibold truncate transition-colors text-left flex flex-col gap-0.5',
                          isSelected ? 'ring-2 ring-offset-1' : 'bg-white border border-amber-200 text-brand hover:bg-amber-50',
                          swapping || generating ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer',
                        ].join(' ')}
                        style={isSelected ? { backgroundColor: '#C4B47A', color: '#1a1a1a' } : undefined}
                      >
                        {profiles[uid]?.displayName ?? '…'}
                      </button>
                    )
                  })}
                </div>
              </div>
            )
          })()}
        </div>

        <div className="p-4 border-t border-card-border shrink-0">
          <Button variant="secondary" onClick={onClose} className="w-full">
            Done
          </Button>
        </div>
      </div>
    </div>
  )
}
