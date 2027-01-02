import { useState, useEffect } from "react"
import { useParams, useNavigate } from "react-router-dom"
import { createPortal } from "react-dom"
import { useAuth } from "@/hooks/useAuth"
import { eventService } from "@/services/eventService"
import { userService } from "@/services/userService"
import type { GolfEvent, UserProfile } from "@/types"
import { BROPEN_PARTICIPANTS } from "@/data/bropenParticipants"
import { Spinner } from "@/components/ui"
import { List, ListItem, Button, Dialog, DialogButton } from "konsta/react"
import { CheckCircleIcon } from "@heroicons/react/24/solid"
import { colorMainBlue } from "@/components/layout/css"

const PLACES = ["1st", "2nd", "3rd", "4th", "5th"]
const PLACE_COLORS = ["#F5A623", "#9CA3AF", "#B45309", "#6B7280", "#6B7280"]

export function BestInShowPage() {
  const { eventId } = useParams<{ eventId: string }>()
  const { currentUser, userProfile } = useAuth()
  const navigate = useNavigate()
  const [event, setEvent] = useState<GolfEvent | null>(null)
  const [memberProfiles, setMemberProfiles] = useState<UserProfile[]>([])
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [locking, setLocking] = useState(false)
  const [confirmLock, setConfirmLock] = useState(false)
  const [unlocking, setUnlocking] = useState(false)
  const [confirmUnlock, setConfirmUnlock] = useState(false)
  const [clearing, setClearing] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)

  const uid = currentUser!.uid
  const isAdmin = userProfile?.isAdmin ?? false

  useEffect(() => {
    if (!eventId) return
    eventService.getEvent(eventId).then(async (e) => {
      setEvent(e)
      if (e?.bestInShowVotes?.[uid]) setSelected(e.bestInShowVotes[uid])
      if (e?.memberIds?.length) {
        const profiles = await Promise.all(
          e.memberIds.map((id) => userService.getProfile(id)),
        )
        setMemberProfiles(profiles.filter(Boolean) as UserProfile[])
      }
      setLoading(false)
    })
  }, [eventId])

  async function handleSubmit() {
    if (!eventId || !selected) return
    setSubmitting(true)
    await eventService.castBestInShowVote(eventId, uid, selected)
    setSubmitting(false)
    navigate(`/events/${eventId}`)
  }

  async function handleLock() {
    if (!eventId) return
    setLocking(true)
    await eventService.lockBestInShow(eventId)
    setLocking(false)
    setConfirmLock(false)
    setEvent((e) => (e ? { ...e, bestInShowLocked: true } : e))
  }

  async function handleUnlock() {
    if (!eventId) return
    setUnlocking(true)
    await eventService.unlockBestInShow(eventId)
    setUnlocking(false)
    setConfirmUnlock(false)
    setEvent((e) => (e ? { ...e, bestInShowLocked: false } : e))
  }

  async function handleClearVotes() {
    if (!eventId) return
    setClearing(true)
    await eventService.clearBestInShowVotes(eventId)
    setClearing(false)
    setConfirmClear(false)
    setSelected(null)
    setEvent((e) => (e ? { ...e, bestInShowVotes: undefined } : e))
  }

  if (loading)
    return (
      <div className="flex justify-center pt-16">
        <Spinner size="lg" />
      </div>
    )
  if (!event)
    return <p className="text-center opacity-50 pt-16">Event not found.</p>

  const isCreator = event.createdBy === uid
  const canEdit = isCreator || isAdmin
  const locked = !!event.bestInShowLocked
  const myVote = event.bestInShowVotes?.[uid] ?? null
  const votes = event.bestInShowVotes ?? {}
  const totalVotes = Object.keys(votes).length

  const tallies: Record<string, number> = {}
  const selfVoterNames: string[] = []

  if (locked || canEdit) {
    const linkedMap: Record<string, string> = {}
    for (const profile of memberProfiles) {
      const byEmail = BROPEN_PARTICIPANTS.find(
        (p) => p.email.toLowerCase() === profile.email.toLowerCase(),
      )
      if (byEmail) linkedMap[profile.uid] = byEmail.name
    }
    if (event.linkedParticipants) {
      for (const [emailKey, linkedUid] of Object.entries(event.linkedParticipants)) {
        const emailRestored = emailKey.replace(/_/g, ".")
        const participant = BROPEN_PARTICIPANTS.find(
          (p) => p.email.toLowerCase() === emailRestored.toLowerCase(),
        )
        if (participant) linkedMap[linkedUid] = participant.name
      }
    }
    for (const [voterUid, nomineeName] of Object.entries(votes)) {
      const voterName = linkedMap[voterUid]
      if (voterName && voterName === nomineeName) {
        selfVoterNames.push(voterName)
      } else {
        tallies[nomineeName] = (tallies[nomineeName] ?? 0) + 1
      }
    }
  }

  const ranked = Object.entries(tallies)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 5)

  const showResults = locked || (canEdit && totalVotes > 0)

  return (
    <div className="flex flex-col gap-2 pb-8">

      {/* Header */}
      <div className="flex items-start gap-3 px-1 pb-2">
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-extrabold leading-tight mt-0.5">Best in Show</h1>
          <p className="text-sm opacity-50 mt-0.5">
            {locked
              ? `Results locked · ${totalVotes} votes cast`
              : myVote
                ? `Your vote: ${myVote}`
                : "Whose involvement or performance in whatever way, made this trip the most memorable?"}
          </p>
        </div>
      </div>

      {/* Results */}
      {showResults && (
        <>
          <p className="text-xs font-bold uppercase tracking-widest opacity-40 px-4 pt-1">
            {locked ? "Results" : "Preview — Admin Only"}
          </p>
          <List insetIos strongIos>
            {ranked.length === 0 ? (
              <ListItem title={<span className="text-sm">No votes yet</span>} />
            ) : (
              ranked.map(([name, count], i) => (
                <ListItem
                  key={name}
                  media={
                    <span className="text-xs font-extrabold w-7 text-center tabular-nums" style={{ color: PLACE_COLORS[i] }}>
                      {PLACES[i]}
                    </span>
                  }
                  title={<span className="text-sm">{name}</span>}
                  after={
                    <span className="text-xs opacity-50 tabular-nums">
                      {count} {count === 1 ? "vote" : "votes"}
                    </span>
                  }
                />
              ))
            )}
          </List>

          {selfVoterNames.length > 0 && (
            <>
              <p className="text-xs font-bold uppercase tracking-widest opacity-40 px-4 pt-1">
                Assholes Who Picked Themselves
              </p>
              <List insetIos strongIos>
                {selfVoterNames.map((name) => (
                  <ListItem key={name} title={<span className="text-sm">{name}</span>} />
                ))}
              </List>
            </>
          )}

          {canEdit && !locked && (
            <div className="px-4 pt-1">
              <Button outline rounded onClick={() => setConfirmLock(true)}>
                Lock Voting & Publish Results
              </Button>
            </div>
          )}

          {canEdit && locked && (
            <div className="px-4 pt-1">
              <Button outline rounded onClick={() => setConfirmUnlock(true)}>
                Unlock Voting
              </Button>
            </div>
          )}

          {canEdit && (
            <div className="px-4 pt-1">
              <Button outline rounded onClick={() => setConfirmClear(true)}>
                Clear All Votes
              </Button>
            </div>
          )}
        </>
      )}

      {/* Voting list */}
      {!locked && (
        <>
          <List insetIos strongIos outline style={{marginTop: "0px", marginBottom: "0px"}}>
            {[...BROPEN_PARTICIPANTS]
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((p) => {
                const isSelected = selected === p.name
                return (
                  <ListItem
                    key={p.name}
                    title={<span className="text-sm">{p.name}</span>}
                    link
                    chevron={false}
                    onClick={() => setSelected(p.name)}
                    after={
                      isSelected
                        ? <CheckCircleIcon className="w-5 h-5" style={{ color: colorMainBlue }} />
                        : undefined
                    }
                  />
                )
              })}
          </List>
          <div className="px-4 pt-1 flex flex-col gap-3">
            <Button rounded onClick={handleSubmit} disabled={!selected || submitting}>
              {submitting ? "Submitting…" : myVote ? "Update Vote" : "Submit Vote"}
            </Button>
          </div>
        </>
      )}

      <div className="px-4 pt-1">
        <Button outline rounded onClick={() => navigate(`/events/${eventId}`)}>
          Back to Event
        </Button>
      </div>

      {createPortal(
        <Dialog
          opened={confirmLock}
          onBackdropClick={() => setConfirmLock(false)}
          title="Lock Voting?"
          content="This publishes results to all participants and cannot be undone."
          buttons={
            <>
              <DialogButton onClick={() => setConfirmLock(false)}>Cancel</DialogButton>
              <DialogButton strong onClick={handleLock}>
                {locking ? "Locking…" : "Lock Voting"}
              </DialogButton>
            </>
          }
        />,
        document.getElementById('root')!
      )}

      {createPortal(
        <Dialog
          opened={confirmClear}
          onBackdropClick={() => setConfirmClear(false)}
          title="Clear All Votes?"
          content="This permanently removes every vote. Participants will need to vote again."
          buttons={
            <>
              <DialogButton onClick={() => setConfirmClear(false)}>Cancel</DialogButton>
              <DialogButton strong onClick={handleClearVotes}>
                {clearing ? "Clearing…" : "Clear Votes"}
              </DialogButton>
            </>
          }
        />,
        document.getElementById('root')!
      )}

      {createPortal(
        <Dialog
          opened={confirmUnlock}
          onBackdropClick={() => setConfirmUnlock(false)}
          title="Unlock Voting?"
          content="This will hide results and allow participants to change their votes."
          buttons={
            <>
              <DialogButton onClick={() => setConfirmUnlock(false)}>Cancel</DialogButton>
              <DialogButton strong onClick={handleUnlock}>
                {unlocking ? "Unlocking…" : "Unlock Voting"}
              </DialogButton>
            </>
          }
        />,
        document.getElementById('root')!
      )}
    </div>
  )
}
