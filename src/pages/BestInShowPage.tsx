import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { eventService } from "@/services/eventService";
import { userService } from "@/services/userService";
import type { GolfEvent, UserProfile } from "@/types";
import { BROPEN_2026_PARTICIPANTS } from "@/data/bropen2026Participants";
import { Spinner } from "@/components/ui";

const PLACES = ["1st", "2nd", "3rd", "4th", "5th"];

export function BestInShowPage() {
  const { eventId } = useParams<{ eventId: string }>();
  const { currentUser, userProfile } = useAuth();
  const navigate = useNavigate();
  const [event, setEvent] = useState<GolfEvent | null>(null);
  const [memberProfiles, setMemberProfiles] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [locking, setLocking] = useState(false);
  const [confirmLock, setConfirmLock] = useState(false);

  const uid = currentUser!.uid;
  const isAdmin = userProfile?.isAdmin ?? false;

  useEffect(() => {
    if (!eventId) return;
    eventService.getEvent(eventId).then(async (e) => {
      setEvent(e);
      if (e?.bestInShowVotes?.[uid]) setSelected(e.bestInShowVotes[uid]);
      if (e?.memberIds?.length) {
        const profiles = await Promise.all(
          e.memberIds.map((id) => userService.getProfile(id)),
        );
        setMemberProfiles(profiles.filter(Boolean) as UserProfile[]);
      }
      setLoading(false);
    });
  }, [eventId]);

  async function handleSubmit() {
    if (!eventId || !selected) return;
    setSubmitting(true);
    await eventService.castBestInShowVote(eventId, uid, selected);
    setSubmitting(false);
    navigate(`/events/${eventId}`);
  }

  async function handleLock() {
    if (!eventId) return;
    setLocking(true);
    await eventService.lockBestInShow(eventId);
    setLocking(false);
    setConfirmLock(false);
    setEvent((e) => (e ? { ...e, bestInShowLocked: true } : e));
  }

  if (loading)
    return (
      <div className="flex justify-center pt-16">
        <Spinner size="lg" />
      </div>
    );
  if (!event)
    return <p className="text-center text-muted pt-16">Event not found.</p>;

  const isCreator = event.createdBy === uid;
  const canEdit = isCreator || isAdmin;
  const locked = !!event.bestInShowLocked;
  const myVote = event.bestInShowVotes?.[uid] ?? null;
  const votes = event.bestInShowVotes ?? {};
  const totalVotes = Object.keys(votes).length;

  // Results computation (excluding self-votes from tallies)
  const tallies: Record<string, number> = {};
  const selfVoterNames: string[] = [];

  if (locked || canEdit) {
    // Build uid→participantName map from all three sources:
    // 1. Explicit manual links (linkedParticipants)
    // 2. Email-matched member profiles
    const linkedMap: Record<string, string> = {};

    for (const profile of memberProfiles) {
      const byEmail = BROPEN_2026_PARTICIPANTS.find(
        (p) => p.email.toLowerCase() === profile.email.toLowerCase(),
      );
      if (byEmail) linkedMap[profile.uid] = byEmail.name;
    }

    if (event.linkedParticipants) {
      for (const [emailKey, linkedUid] of Object.entries(
        event.linkedParticipants,
      )) {
        const emailRestored = emailKey.replace(/_/g, ".");
        const participant = BROPEN_2026_PARTICIPANTS.find(
          (p) => p.email.toLowerCase() === emailRestored.toLowerCase(),
        );
        if (participant) linkedMap[linkedUid] = participant.name;
      }
    }

    for (const [voterUid, nomineeName] of Object.entries(votes)) {
      const voterName = linkedMap[voterUid];
      if (voterName && voterName === nomineeName) {
        selfVoterNames.push(voterName);
      } else {
        tallies[nomineeName] = (tallies[nomineeName] ?? 0) + 1;
      }
    }
  }

  const ranked = Object.entries(tallies)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 5);

  // Results view — locked, or admin preview
  const showResults = locked || (canEdit && totalVotes > 0);

  return (
    <div className="flex flex-col gap-4 pb-8">
      {/* Header */}
      <div className="bg-brand rounded-xl px-5 pt-4 pb-5 text-white">
        <p className="text-xs text-white/60 uppercase tracking-widest font-semibold">
          US Bropen 2026
        </p>
        <h1 className="text-xl font-extrabold mt-0.5">
          {locked ? "Best in Show Results" : "Best in Show - Vote"}
        </h1>
        {!locked && (
          <p className="text-sm text-white/70 mt-1">
            {myVote
              ? `Your current vote: ${myVote}`
              : "Who had the most memorable trip?"}
          </p>
        )}
        {locked && (
          <p className="text-sm text-white/70 mt-1">{totalVotes} votes cast</p>
        )}
      </div>

      {/* Results */}
      {showResults && (
        <>
          <div
            className={`border rounded-xl overflow-hidden ${locked ? "bg-yellow-50 border-yellow-500" : "bg-card-bg border-card-border"}`}
          >
            <div
              className={`px-4 py-2.5 ${locked ? "bg-yellow-500" : "bg-brand"}`}
            >
              <h3
                className={`text-xs font-bold uppercase tracking-widest ${locked ? "text-brand" : "text-white/80"}`}
              >
                {locked ? "Results" : "Preview (Admin Only)"}
              </h3>
            </div>
            <div className="divide-y divide-card-border">
              {ranked.length === 0 ? (
                <p className="px-4 py-3 text-sm text-brand">No votes yet.</p>
              ) : (
                ranked.map(([name, count], i) => (
                  <div key={name} className="px-4 py-3 flex items-center gap-3">
                    <span
                      className={`text-sm font-extrabold w-8 shrink-0 ${i === 0 ? "text-brand" : i === 1 ? "text-slate-400" : i === 2 ? "text-amber-600" : "text-muted"}`}
                    >
                      {PLACES[i]}
                    </span>
                    <span className="text-sm font-semibold text-brand flex-1">
                      {name}
                    </span>
                    <span className="text-sm font-bold text-brand">
                      {count}{" "}
                      <span className="font-normal text-muted">
                        {count === 1 ? "vote" : "votes"}
                      </span>
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {selfVoterNames.length > 0 && (
            <div className="bg-card-bg border border-brand rounded-xl overflow-hidden">
              <div className="bg-brand px-4 py-2.5">
                <h3 className="text-xs font-bold uppercase tracking-widest text-white/80">
                  Self-Absorbed Assholes
                </h3>
              </div>
              <div className="divide-y divide-card-border">
                {selfVoterNames.map((name) => (
                  <div key={name} className="px-4 py-3">
                    <span className="text-sm text-brand">{name}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Lock voting — admin only, not yet locked */}
          {canEdit && !locked && (
            <div>
              {confirmLock ? (
                <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 flex flex-col gap-3">
                  <p className="text-sm text-red-700 font-semibold">
                    Lock voting? This makes results public and cannot be undone.
                  </p>
                  <div className="flex gap-2">
                    <button
                      onClick={handleLock}
                      disabled={locking}
                      className="flex-1 h-9 rounded-lg bg-red-500 hover:bg-red-600 text-white font-bold text-sm disabled:opacity-50 transition-colors"
                    >
                      {locking ? "Locking…" : "Yes, Lock Voting"}
                    </button>
                    <button
                      onClick={() => setConfirmLock(false)}
                      className="flex-1 h-9 rounded-lg border border-card-border text-brand font-semibold text-sm hover:bg-card-bg transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => setConfirmLock(true)}
                  className="w-full h-10 rounded-xl border border-red-300 text-red-500 font-semibold text-sm hover:bg-red-50 transition-colors"
                >
                  Lock Voting & Publish Results
                </button>
              )}
            </div>
          )}
        </>
      )}

      {/* Voting UI — only shown when not locked */}
      {!locked && (
        <>
          <p className="text-sm text-muted px-1">Select one participant:</p>
          <div className="flex flex-col gap-2">
            {[...BROPEN_2026_PARTICIPANTS]
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((p) => {
                const isSelected = selected === p.name;
                return (
                  <button
                    key={p.name}
                    onClick={() => setSelected(p.name)}
                    className={`flex items-center gap-3 px-4 py-3 rounded-xl border-2 text-left transition-all ${
                      isSelected
                        ? "border-brand bg-brand/10"
                        : "border-card-border bg-card-bg hover:border-brand/40"
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full border-2 shrink-0 flex items-center justify-center transition-colors ${
                        isSelected
                          ? "border-brand bg-brand"
                          : "border-card-border"
                      }`}
                    >
                      {isSelected && (
                        <div className="w-2 h-2 rounded-full bg-white" />
                      )}
                    </div>
                    <span
                      className={`text-sm font-semibold ${isSelected ? "text-brand" : "text-brand"}`}
                    >
                      {p.name}
                    </span>
                  </button>
                );
              })}
          </div>

          <button
            onClick={handleSubmit}
            disabled={!selected || submitting}
            className="w-full h-11 rounded-xl bg-brand hover:bg-brand-hover disabled:opacity-40 text-white font-bold text-sm transition-colors"
          >
            {submitting
              ? "Submitting…"
              : myVote
                ? "Update Vote"
                : "Submit Vote"}
          </button>
        </>
      )}

      <button
        onClick={() => navigate(`/events/${eventId}`)}
        className="w-full h-10 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold text-sm transition-colors"
      >
        Back to Event
      </button>
    </div>
  );
}
