import { useState } from 'react'
import { MatchFormValues } from '@/schemas/roundSchemas'
import { TeamFormat } from '@/types/round'
import { List, ListInput, ListItem, Button } from 'konsta/react'
import { CheckCircleIcon } from '@heroicons/react/24/solid'
import { colorMainBlue } from '@/components/layout/css'
import { SectionLabel } from '@/components/ui'

interface RoundMember {
  uid: string
  displayName: string
  handicap: number | null
}

interface SlotRef {
  foursomeIndex: number
  team: 'A' | 'B'
  slotIndex: number
}

interface Props {
  value: MatchFormValues | null
  onChange: (v: MatchFormValues | null) => void
  roundMembers?: RoundMember[]
}

// ---------------------------------------------------------------------------
// Team fairness helpers
// ---------------------------------------------------------------------------

type FairnessRating = 'Great' | 'Good' | 'Fair' | 'Poor'
const RATING_ORDER: FairnessRating[] = ['Great', 'Good', 'Fair', 'Poor']

function downgrade(rating: FairnessRating, steps: number): FairnessRating {
  const idx = Math.min(RATING_ORDER.indexOf(rating) + steps, RATING_ORDER.length - 1)
  return RATING_ORDER[idx]
}

export function evaluateTeamFairness(
  teamA: RoundMember[],
  teamB: RoundMember[],
): FairnessRating | null {
  const withHcp = [...teamA, ...teamB].filter((m) => m.handicap != null)
  if (withHcp.length < 2 || teamA.length === 0 || teamB.length === 0) return null

  const hcpA = teamA.map((m) => m.handicap ?? 0)
  const hcpB = teamB.map((m) => m.handicap ?? 0)
  const T1 = hcpA.reduce((s, h) => s + h, 0)
  const T2 = hcpB.reduce((s, h) => s + h, 0)
  const F = T1 + T2
  if (F === 0) return 'Great'

  const HIR = Math.abs(T1 - T2) / F
  let rating: FairnessRating =
    HIR <= 0.025 ? 'Great' :
    HIR <= 0.050 ? 'Good' :
    HIR <= 0.075 ? 'Fair' : 'Poor'

  const N = Math.min(teamA.length, teamB.length)
  const K = Math.max(1, Math.round(N * 0.33))
  const sortedA = [...hcpA].sort((a, b) => a - b)
  const sortedB = [...hcpB].sort((a, b) => a - b)
  const sumK = (arr: number[], fromEnd = false) =>
    (fromEnd ? arr.slice(-K) : arr.slice(0, K)).reduce((s, v) => s + v, 0)

  const topImbalance = Math.abs(sumK(sortedA) - sumK(sortedB))
  const bottomImbalance = Math.abs(sumK(sortedA, true) - sumK(sortedB, true))

  let penaltySteps = 0
  if (topImbalance > 2.5 * K) penaltySteps += 2
  else if (topImbalance > 1.5 * K) penaltySteps += 1
  if (bottomImbalance > 3.0 * K) penaltySteps += 1
  if (penaltySteps > 0) rating = downgrade(rating, penaltySteps)

  return rating
}

export function buildFairTeams(
  members: RoundMember[],
): { teamA: string[]; teamB: string[]; foursomes: { teamA: string[]; teamB: string[] }[] } {
  const sorted = [...members].sort((a, b) => (a.handicap ?? 0) - (b.handicap ?? 0))
  const teamA: RoundMember[] = []
  const teamB: RoundMember[] = []

  sorted.forEach((p, i) => {
    const cycle = i % 4
    if (cycle === 0 || cycle === 3) teamA.push(p)
    else teamB.push(p)
  })

  let sumA = teamA.reduce((s, m) => s + (m.handicap ?? 0), 0)
  let sumB = teamB.reduce((s, m) => s + (m.handicap ?? 0), 0)
  let improved = true
  while (improved) {
    improved = false
    for (let i = 0; i < teamA.length; i++) {
      for (let j = 0; j < teamB.length; j++) {
        const hA = teamA[i].handicap ?? 0
        const hB = teamB[j].handicap ?? 0
        const newSumA = sumA - hA + hB
        const newSumB = sumB - hB + hA
        if (Math.abs(newSumA - newSumB) < Math.abs(sumA - sumB)) {
          const tmp = teamA[i]; teamA[i] = teamB[j]; teamB[j] = tmp
          sumA = newSumA; sumB = newSumB; improved = true
        }
      }
    }
  }

  const foursomes: { teamA: string[]; teamB: string[] }[] = []
  const maxLen = Math.max(teamA.length, teamB.length)
  for (let i = 0; i < maxLen; i += 2) {
    foursomes.push({
      teamA: teamA.slice(i, i + 2).map((m) => m.uid),
      teamB: teamB.slice(i, i + 2).map((m) => m.uid),
    })
  }

  return {
    teamA: teamA.map((m) => m.uid),
    teamB: teamB.map((m) => m.uid),
    foursomes,
  }
}

// ---------------------------------------------------------------------------
// UI helpers
// ---------------------------------------------------------------------------

const FAIRNESS_STYLES: Record<FairnessRating, string> = {
  Great: 'bg-green-500 text-white',
  Good:  'bg-blue-400 text-white',
  Fair:  'bg-yellow-400 text-black',
  Poor:  'bg-red-500 text-white',
}

const MATCH_TYPES_BY_FORMAT: Record<TeamFormat, { value: string; label: string }[]> = {
  INDIVIDUAL: [
    { value: 'STROKE', label: 'Stroke' },
    { value: 'NASSAU', label: 'Nassau' },
    { value: 'MATCH_PLAY', label: 'Match Play' },
  ],
  AGGREGATE: [
    { value: 'STROKE', label: 'Stroke' },
    { value: 'BEST_BALL', label: 'Best Ball' },
  ],
  H2H_1V1: [
    { value: 'STROKE', label: 'Stroke' },
    { value: 'NASSAU', label: 'Nassau' },
    { value: 'MATCH_PLAY', label: 'Match Play' },
  ],
  H2H_2V2: [
    { value: 'STROKE', label: 'Stroke' },
    { value: 'NASSAU', label: 'Nassau' },
    { value: 'BEST_BALL', label: 'Best Ball' },
    { value: 'HIGH_LOW', label: 'High Low' },
  ],
}

const TEAM_FORMAT_OPTIONS: { value: TeamFormat; label: string; description: string }[] = [
  { value: 'AGGREGATE', label: 'Aggregate Team', description: 'Combined team score counts' },
  { value: 'H2H_1V1', label: 'Head to Head (1 vs 1)', description: 'One player vs one player' },
  { value: 'H2H_2V2', label: 'Head to Head (2 vs 2)', description: 'Two players vs two players' },
]

function defaultMatch(): MatchFormValues {
  return { teamFormat: 'INDIVIDUAL', scoring: 'GROSS', matchType: 'STROKE', teamA: [], teamB: [], foursomes: [] }
}

function SegToggle({ options, active, onSelect }: {
  options: { value: string; label: string }[]
  active: string
  onSelect: (v: string) => void
}) {
  return (
    <div className="flex rounded-lg overflow-hidden border border-white/15">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onSelect(opt.value)}
          className={`px-3 py-1 text-xs font-semibold transition-colors ${
            opt.value === active
              ? 'bg-blue-600 text-white'
              : 'bg-white/10 text-white/60 hover:bg-white/20'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function MatchForm({ value, onChange, roundMembers = [] }: Props) {
  const [selectedSlot, setSelectedSlot] = useState<SlotRef | null>(null)
  const [selectedUnassignedUid, setSelectedUnassignedUid] = useState<string | null>(null)

  if (value === null) {
    return (
      <div className="px-4">
        <Button outline rounded onClick={() => onChange(defaultMatch())}>
          + Add Match to Round
        </Button>
      </div>
    )
  }

  function set<K extends keyof MatchFormValues>(key: K, val: MatchFormValues[K]) {
    onChange({ ...value!, [key]: val })
  }

  function handleTeamFormatChange(teamFormat: TeamFormat) {
    const firstType = MATCH_TYPES_BY_FORMAT[teamFormat][0].value as MatchFormValues['matchType']
    onChange({ ...value!, teamFormat, matchType: firstType, teamA: [], teamB: [], foursomes: [] })
    setSelectedSlot(null); setSelectedUnassignedUid(null)
  }

  function handleScoringChange(scoring: 'GROSS' | 'NET') {
    onChange({ ...value!, scoring, handicapPercent: scoring === 'NET' ? (value!.handicapPercent ?? 80) : undefined })
  }

  function handleAutoBuild() {
    const result = buildFairTeams(roundMembers)
    onChange({ ...value!, teamA: result.teamA, teamB: result.teamB, foursomes: result.foursomes })
    setSelectedSlot(null); setSelectedUnassignedUid(null)
  }

  const foursomes = value.foursomes ?? []

  function getUidAtSlot(slot: SlotRef): string | null {
    const fs = foursomes[slot.foursomeIndex]
    if (!fs) return null
    const arr = slot.team === 'A' ? fs.teamA : fs.teamB
    return arr[slot.slotIndex] ?? null
  }

  function setUidAtSlot(fsList: typeof foursomes, slot: SlotRef, uid: string | null): typeof foursomes {
    return fsList.map((fs, fi) => {
      if (fi !== slot.foursomeIndex) return fs
      const arr = slot.team === 'A' ? [...fs.teamA] : [...fs.teamB]
      if (uid === null) arr.splice(slot.slotIndex, 1)
      else arr[slot.slotIndex] = uid
      return slot.team === 'A' ? { ...fs, teamA: arr } : { ...fs, teamB: arr }
    })
  }

  function handleSlotClick(slot: SlotRef) {
    const uid = getUidAtSlot(slot)

    if (selectedSlot === null && selectedUnassignedUid === null) {
      setSelectedSlot(slot); setSelectedUnassignedUid(null); return
    }

    if (selectedUnassignedUid !== null) {
      if (uid === null) {
        const updated = setUidAtSlot(foursomes, slot, selectedUnassignedUid)
        const allA = updated.flatMap((fs) => fs.teamA)
        const allB = updated.flatMap((fs) => fs.teamB)
        onChange({ ...value!, foursomes: updated, teamA: allA, teamB: allB })
      } else {
        let updated = setUidAtSlot(foursomes, slot, selectedUnassignedUid)
        void uid
        const allA = updated.flatMap((fs) => fs.teamA)
        const allB = updated.flatMap((fs) => fs.teamB)
        onChange({ ...value!, foursomes: updated, teamA: allA, teamB: allB })
      }
      setSelectedUnassignedUid(null); setSelectedSlot(null); return
    }

    if (selectedSlot !== null) {
      const isSameSlot = selectedSlot.foursomeIndex === slot.foursomeIndex &&
        selectedSlot.team === slot.team && selectedSlot.slotIndex === slot.slotIndex
      if (isSameSlot) { setSelectedSlot(null); return }

      const uidA = getUidAtSlot(selectedSlot)
      const uidB = uid
      let updated = [...foursomes]
      updated = setUidAtSlot(updated, selectedSlot, uidB)
      updated = setUidAtSlot(updated, slot, uidA)
      updated = updated.map((fs) => ({ teamA: fs.teamA.filter(Boolean), teamB: fs.teamB.filter(Boolean) }))
      const allA = updated.flatMap((fs) => fs.teamA)
      const allB = updated.flatMap((fs) => fs.teamB)
      onChange({ ...value!, foursomes: updated, teamA: allA, teamB: allB })
      setSelectedSlot(null)
    }
  }

  function handleUnassignedClick(uid: string) {
    if (selectedUnassignedUid === uid) { setSelectedUnassignedUid(null); return }

    if (selectedSlot !== null) {
      const occupant = getUidAtSlot(selectedSlot)
      let updated = setUidAtSlot(foursomes, selectedSlot, uid)
      void occupant
      updated = updated.map((fs) => ({ teamA: fs.teamA.filter(Boolean), teamB: fs.teamB.filter(Boolean) }))
      const allA = updated.flatMap((fs) => fs.teamA)
      const allB = updated.flatMap((fs) => fs.teamB)
      onChange({ ...value!, foursomes: updated, teamA: allA, teamB: allB })
      setSelectedSlot(null); setSelectedUnassignedUid(null); return
    }

    setSelectedUnassignedUid(uid); setSelectedSlot(null)
  }

  const isTeams = value.teamFormat !== 'INDIVIDUAL'
  const matchTypeOptions = MATCH_TYPES_BY_FORMAT[value.teamFormat]
  const placedUids = new Set(foursomes.flatMap((fs) => [...fs.teamA, ...fs.teamB]))
  const teamAUids = new Set(value.teamA ?? [])
  const teamBUids = new Set(value.teamB ?? [])
  const unassigned = roundMembers.filter(
    (m) => (teamAUids.has(m.uid) || teamBUids.has(m.uid)) && !placedUids.has(m.uid),
  )
  const assignedA = roundMembers.filter((m) => teamAUids.has(m.uid))
  const assignedB = roundMembers.filter((m) => teamBUids.has(m.uid))
  const fairness = assignedA.length > 0 && assignedB.length > 0
    ? evaluateTeamFairness(assignedA, assignedB) : null

  return (
    <div className="flex flex-col">

      {/* Header */}
      <div className="flex items-center justify-between px-4">
      <Button small outline rounded onClick={() => onChange(null)}>
          Remove Match
        </Button>
      </div>

      {/* Teams + Scoring toggles */}
      <List insetIos strongIos outline>
        <ListItem
          title={<span className="text-sm">Teams</span>}
          after={
            <SegToggle
              options={[{ value: 'no', label: 'No' }, { value: 'yes', label: 'Yes' }]}
              active={isTeams ? 'yes' : 'no'}
              onSelect={(v) => handleTeamFormatChange(v === 'yes' ? 'H2H_2V2' : 'INDIVIDUAL')}
            />
          }
        />
        <ListItem
          title={<span className="text-sm">Scoring</span>}
          after={
            <SegToggle
              options={[{ value: 'GROSS', label: 'Gross' }, { value: 'NET', label: 'Net' }]}
              active={value.scoring}
              onSelect={(v) => handleScoringChange(v as 'GROSS' | 'NET')}
            />
          }
        />
      </List>

      {/* Handicap % — NET only */}
      {value.scoring === 'NET' && (
        <List insetIos strongIos outline>
          <ListInput
            outline
            label="Handicap Percent"
            type="number"
            min="0"
            max="100"
            step="1"
            value={(value.handicapPercent ?? 80).toString()}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              set('handicapPercent', Number(e.target.value))
            }
            info="Portion of handicap applied to net scores."
          />
        </List>
      )}

      {/* Team Format — teams only */}
      {isTeams && (
        <>
          <SectionLabel>Team Format</SectionLabel>
          <List insetIos strongIos outline>
            {TEAM_FORMAT_OPTIONS.map((opt) => (
              <ListItem
                key={opt.value}
                title={<span className="text-sm">{opt.label}</span>}
                subtitle={
                  value.teamFormat !== opt.value
                    ? <span className="text-xs opacity-50">{opt.description}</span>
                    : undefined
                }
                link
                chevron={false}
                onClick={() => handleTeamFormatChange(opt.value)}
                after={
                  value.teamFormat === opt.value
                    ? <CheckCircleIcon className="w-5 h-5 shrink-0" style={{ color: colorMainBlue }} />
                    : undefined
                }
              />
            ))}
          </List>
        </>
      )}

      {/* Match Type */}
      <SectionLabel>Match Type</SectionLabel>
      <List insetIos strongIos outline>
        {matchTypeOptions.map((opt) => (
          <ListItem
            key={opt.value}
            title={<span className="text-sm">{opt.label}</span>}
            link
            chevron={false}
            onClick={() => set('matchType', opt.value as MatchFormValues['matchType'])}
            after={
              value.matchType === opt.value
                ? <CheckCircleIcon className="w-5 h-5 shrink-0" style={{ color: colorMainBlue }} />
                : undefined
            }
          />
        ))}
      </List>

      {/* Team Builder — teams only */}
      {isTeams && (
        <div className="flex flex-col gap-2 px-4">
          {/* Header row */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <p className="text-xs font-bold uppercase tracking-widest opacity-40">Team Builder</p>
              {fairness && (
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${FAIRNESS_STYLES[fairness]}`}>
                  {fairness}
                </span>
              )}
            </div>
            {roundMembers.length > 0 && (
              <Button small outline rounded onClick={handleAutoBuild}>
                Generate Fairest Teams
              </Button>
            )}
          </div>

          <p className="text-xs font-semibold text-center" style={{ color: '#C4B47A' }}>
            Tap players to swap
          </p>

          {/* Overall team averages */}
          {(assignedA.length > 0 || assignedB.length > 0) && (() => {
            const avg = (members: RoundMember[]) => {
              const hcps = members.map((m) => m.handicap).filter((h): h is number => h != null)
              return hcps.length > 0 ? (hcps.reduce((s, h) => s + h, 0) / hcps.length).toFixed(1) : '-'
            }
            return (
              <div className="grid grid-cols-2 gap-2">
                {(['A', 'B'] as const).map((team) => {
                  const members = team === 'A' ? assignedA : assignedB
                  return (
                    <div key={team} className={`rounded-lg px-3 py-1.5 text-xs flex items-center justify-between ${team === 'A' ? 'bg-blue-500/15 border border-blue-500/30' : 'bg-red-500/15 border border-red-500/30'}`}>
                      <span className={`font-semibold ${team === 'A' ? 'text-blue-400' : 'text-red-400'}`}>
                        Team {team}
                      </span>
                      <span className={team === 'A' ? 'text-blue-400' : 'text-red-400'}>
                        AVG GHIN {avg(members)}
                      </span>
                    </div>
                  )
                })}
              </div>
            )
          })()}

          {/* Foursome cards */}
          <div className="bg-[#3A6280] rounded-lg p-3 flex flex-col gap-3">
            {roundMembers.length === 0 ? (
              <p className="text-xs text-white/70 italic">
                You can assign teams after players have joined the round.
              </p>
            ) : (
              <>
                {foursomes.map((fs, fi) => (
                  <div key={fi} className="bg-white/10 rounded-lg p-2 flex flex-col gap-1.5">
                    <span className="text-xs font-semibold text-white/70 uppercase tracking-wide">
                      Group {fi + 1}
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      {(['A', 'B'] as const).map((team) => {
                        const slots = team === 'A' ? fs.teamA : fs.teamB
                        const displaySlots = Array.from({ length: 2 }, (_, si) => slots[si] ?? null)
                        const groupMembers = slots
                          .map((uid) => roundMembers.find((m) => m.uid === uid))
                          .filter((m): m is RoundMember => m != null)
                        const hcps = groupMembers.map((m) => m.handicap).filter((h): h is number => h != null)
                        const avg = hcps.length > 0
                          ? (hcps.reduce((s, h) => s + h, 0) / hcps.length).toFixed(1) : null
                        return (
                          <div key={team} className="flex flex-col gap-1">
                            <div className="flex items-center justify-between">
                              <span className={`text-xs font-semibold uppercase tracking-wide ${team === 'A' ? 'text-blue-300' : 'text-red-300'}`}>
                                Team {team}
                              </span>
                              {avg !== null && (
                                <span className="text-xs text-white/50">AVG GHIN {avg}</span>
                              )}
                            </div>
                            {displaySlots.map((uid, si) => {
                              const member = uid ? roundMembers.find((m) => m.uid === uid) : null
                              const isSelected = selectedSlot?.foursomeIndex === fi &&
                                selectedSlot?.team === team && selectedSlot?.slotIndex === si
                              return (
                                <button key={si} type="button"
                                  onClick={() => handleSlotClick({ foursomeIndex: fi, team, slotIndex: si })}
                                  style={isSelected ? { backgroundColor: '#C4B47A', color: '#1a1a1a' } : undefined}
                                  className={`w-full text-left rounded px-2 py-1 text-xs transition-colors border ${
                                    isSelected ? 'border-transparent' :
                                    member
                                      ? team === 'A'
                                        ? 'bg-blue-500/20 text-white border-blue-500/30 hover:bg-blue-500/30'
                                        : 'bg-red-500/20 text-white border-red-500/30 hover:bg-red-500/30'
                                      : 'bg-white/5 text-white/30 border-white/10 hover:bg-white/10'
                                  }`}>
                                  {member ? (
                                    <>
                                      <div className="font-medium">{member.displayName}</div>
                                      <div className={isSelected ? '' : 'text-white/60'}>
                                        {member.handicap != null ? `HCP ${member.handicap}` : 'No HCP'}
                                      </div>
                                    </>
                                  ) : (
                                    <span className="italic">Empty slot</span>
                                  )}
                                </button>
                              )
                            })}
                          </div>
                        )
                      })}
                    </div>
                  </div>
                ))}

                {/* Unassigned players */}
                {unassigned.length > 0 && (
                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs font-semibold text-white/70 uppercase tracking-wide">Unassigned</span>
                    <div className="grid grid-cols-2 gap-2">
                      {unassigned.map((m) => {
                        const isSelected = selectedUnassignedUid === m.uid
                        const isTeamA = teamAUids.has(m.uid)
                        return (
                          <button key={m.uid} type="button"
                            onClick={() => handleUnassignedClick(m.uid)}
                            style={isSelected ? { backgroundColor: '#C4B47A', color: '#1a1a1a' } : undefined}
                            className={`text-left rounded-lg px-2 py-1.5 text-xs border transition-colors ${
                              isSelected ? 'border-transparent' :
                              isTeamA
                                ? 'bg-blue-500/20 text-white border-blue-500/30 hover:bg-blue-500/30'
                                : 'bg-red-500/20 text-white border-red-500/30 hover:bg-red-500/30'
                            }`}>
                            <div className="font-medium">{m.displayName}</div>
                            <div className={isSelected ? '' : 'text-white/60'}>
                              {m.handicap != null ? `HCP ${m.handicap}` : 'No HCP'}
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}

                {/* No team assigned */}
                {(() => {
                  const noTeam = roundMembers.filter((m) => !teamAUids.has(m.uid) && !teamBUids.has(m.uid))
                  if (noTeam.length === 0) return null
                  return (
                    <div className="flex flex-col gap-1.5">
                      <span className="text-xs font-semibold text-white/70 uppercase tracking-wide">No Team Assigned</span>
                      <div className="grid grid-cols-2 gap-2">
                        {noTeam.map((m) => (
                          <div key={m.uid}
                            className="flex items-center justify-between bg-white/10 rounded-lg px-2 py-1.5 text-xs text-white">
                            <div>
                              <div>{m.displayName}</div>
                              <div className="text-white/50">{m.handicap != null ? `HCP ${m.handicap}` : 'No HCP'}</div>
                            </div>
                            <div className="flex items-center gap-1 ml-1 shrink-0">
                              <button type="button"
                                onClick={() => onChange({ ...value!, teamA: [...(value.teamA ?? []), m.uid] })}
                                className="bg-blue-600 text-white text-xs font-semibold px-2 py-0.5 rounded hover:bg-blue-700 transition-colors"
                                title="Add to Team A">A
                              </button>
                              <button type="button"
                                onClick={() => onChange({ ...value!, teamB: [...(value.teamB ?? []), m.uid] })}
                                className="bg-red-600 text-white text-xs font-semibold px-2 py-0.5 rounded hover:bg-red-700 transition-colors"
                                title="Add to Team B">B
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )
                })()}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
