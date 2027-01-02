import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { userService } from "@/services/userService";
import { useRound } from "@/hooks/useRound";
import { useGroups } from "@/hooks/useGroup";
import { groupService } from "@/services/groupService";
import { roundService } from "@/services/roundService";
import { scoreService } from "@/services/scoreService";
import { golferScoreService } from "@/services/golferScoreService";
import { courseService } from "@/services/courseService";
import { eventService } from "@/services/eventService";
import { GroupCard } from "@/components/round/GroupCard";
import { EventRoundCard } from "@/components/round/RoundCard";
import { Spinner, Alert, SectionLabel, Chip } from "@/components/ui";
import { Button, Dialog, DialogButton, List, ListItem } from "konsta/react";
import { colorMainRed, colorMainBlue } from "@/components/layout/css";
import { matchPlayPoints, twoTeamAggregateScore } from "@/lib/scoring";
import { calculateCourseHandicap, applyHandicapPercent } from "@/lib/handicap";
import type { UserProfile, Score } from "@/types";
import { formatHandicap } from "@/lib/formatters";

function HandicapOverridePanel({
  memberIds, memberProfiles, roundHandicaps, roundId,
}: {
  memberIds: string[]
  memberProfiles: Record<string, UserProfile>
  roundHandicaps: Record<string, number>
  roundId: string
}) {
  const [editing, setEditing] = useState<string | null>(null)
  const [value, setValue] = useState('')
  const [saving, setSaving] = useState(false)

  async function handleSave(uid: string) {
    const str = value.trim()
    let parsed: number
    if (str.startsWith('+')) {
      parsed = -Math.abs(parseFloat(str.slice(1)))
    } else {
      parsed = parseFloat(str)
    }
    if (isNaN(parsed)) return
    setSaving(true)
    await roundService.setRoundHandicap(roundId, uid, parsed)
    setSaving(false)
    setEditing(null)
  }

  function startEdit(uid: string) {
    const current = roundHandicaps[uid] ?? memberProfiles[uid]?.teeSheetHandicap ?? 0
    setValue(formatHandicap(current))
    setEditing(uid)
  }

  return (
    <div>
      <SectionLabel>Handicap Overrides</SectionLabel>
      <List insetIos strongIos outline style={{marginTop: "20px", marginBottom: "20px"}}>
        {memberIds.map((uid) => {
          const profile = memberProfiles[uid]
          const displayName = profile?.displayName ?? '…'
          const teeSheetHcp = profile?.teeSheetHandicap
          const override = roundHandicaps[uid]
          const isEditing = editing === uid

          const hcpSubtitle = override != null
            ? <span className="text-xs">Override: <span className="text-blue-500 font-medium">{formatHandicap(override)}</span>{teeSheetHcp != null && <span className="ios:text-white/30"> (TS: {formatHandicap(teeSheetHcp)})</span>}</span>
            : teeSheetHcp != null
              ? <span className="text-xs ios:text-white/50">TeeSheet HCP: {formatHandicap(teeSheetHcp)}</span>
              : undefined

          return (
            <ListItem
              key={uid}
              title={<span className="text-sm">{displayName}</span>}
              subtitle={hcpSubtitle}
              after={
                isEditing ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="+0.3 or 5.4"
                      value={value}
                      onChange={(e) => setValue(e.target.value)}
                      autoFocus
                      className="w-20 text-sm text-right ios:text-white bg-transparent border-b ios:border-white/30 pb-0.5 focus:outline-none"
                    />
                    <button type="button" onClick={() => handleSave(uid)} disabled={saving}
                      className="text-xs font-semibold text-blue-500 disabled:opacity-50">
                      {saving ? '…' : 'Save'}
                    </button>
                    <button type="button" onClick={() => setEditing(null)} className="text-xs ios:text-white/40">✕</button>
                  </div>
                ) : (
                  <button type="button" onClick={() => startEdit(uid)} className="ios:text-white/30 hover:ios:text-white/60 transition-colors">
                    <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                    </svg>
                  </button>
                )
              }
            />
          )
        })}
        <div className="flex justify-center" style={{margin:"10px"}}>
          <Chip color={colorMainBlue}
            label={"Overrides are used for this round only"}
          />
        </div>
      </List>
    </div>
  )
}

export function RoundDetailPage() {
  const { roundId } = useParams<{ roundId: string }>();
  const { currentUser, userProfile } = useAuth();
  const { round, loading: roundLoading } = useRound(roundId!);
  const { groups, loading: groupsLoading } = useGroups(roundId!, round?.date);
  const [joining, setJoining] = useState(false);
  const [joinPickerOpen, setJoinPickerOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [activating, setActivating] = useState(false);
  const [savingTeams, setSavingTeams] = useState(false);
  const [confirmForceComplete, setConfirmForceComplete] = useState(false);
  const [forcingComplete, setForcingComplete] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [memberProfiles, setMemberProfiles] = useState<
    Record<string, UserProfile>
  >({});
  const [allScores, setAllScores] = useState<Score[]>([]);
  const [computedCourseHandicaps, setComputedCourseHandicaps] = useState<
    Record<string, number>
  >({});
  const navigate = useNavigate();

  useEffect(() => {
    if (!round) return;
    Promise.all(
      (round.memberIds ?? []).map((uid) =>
        userService.getProfile(uid).then((p) => ({ uid, p })),
      ),
    ).then((results) => {
      const map: Record<string, UserProfile> = {};
      for (const { uid, p } of results) {
        if (p) map[uid] = p;
      }
      setMemberProfiles(map);
    });
  }, [round]);

  useEffect(() => {
    if (!round || round.status === "pending" || groups.length === 0) return;
    Promise.all(
      groups.map((g) => scoreService.getAllScores(round.roundId, g.groupId)),
    ).then((results) => setAllScores(results.flat()));
  }, [round, groups]);

  // For pending rounds (no Score docs yet), compute courseHandicap from profiles + tee data
  useEffect(() => {
    if (
      !round ||
      round.match?.scoring !== "NET" ||
      round.memberIds.length === 0
    )
      return;
    async function compute() {
      const [course, event] = await Promise.all([
        courseService.getCourse(round!.courseId),
        round!.eventId
          ? eventService.getEvent(round!.eventId)
          : Promise.resolve(null),
      ]);
      const tee = course?.tees.find((t) => t.teeId === round!.teeId);
      if (!tee) return;
      const eventHandicaps = event?.handicaps ?? {};
      const handicapPercent =
        round!.match?.scoring === "NET"
          ? (round!.match.handicapPercent ?? 80)
          : 100;
      const profiles = await Promise.all(
        round!.memberIds.map((uid) => userService.getProfile(uid)),
      );
      const map: Record<string, number> = {};
      for (const p of profiles) {
        if (!p) continue;
        const hcpIndex = round!.eventId
          ? (eventHandicaps[p.uid] ?? 0)
          : (round!.roundHandicaps?.[p.uid] ?? p.teeSheetHandicap ?? 0);
        const raw = calculateCourseHandicap(
          hcpIndex,
          tee.slope,
          tee.rating,
          tee.par,
        );
        map[p.uid] = applyHandicapPercent(raw, handicapPercent);
      }
      setComputedCourseHandicaps(map);
    }
    compute();
  }, [
    round?.memberIds.join(","),
    round?.eventId,
    round?.courseId,
    round?.teeId,
    round?.match?.scoring,
  ]);

  if (roundLoading || groupsLoading) {
    return (
      <div className="flex items-center justify-center pt-16">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!round) {
    return <Alert message="Round not found." />;
  }

  const uid = currentUser!.uid;
  const isParticipant = round.memberIds?.includes(uid);
  const isCreator = round.createdBy === uid;
  const isAdmin = userProfile?.isAdmin ?? false;
  const canManage = (isCreator || isAdmin) && round.status === "pending";
  const userGroup = groups.find((g) => g.golferIds.includes(uid));
  const isCompleted = round.status === "completed";
  const isStandalone = !round.eventId;
  const isFull = isStandalone && (round.memberIds?.length ?? 0) >= 4;
  const allGroupsSigned =
    groups.length > 0 && groups.every((g) => g.status === "signed");
  const canForceComplete =
    isStandalone &&
    isCreator &&
    (round.status === "active" || (isCompleted && !allGroupsSigned));

  // Compute winner summary for completed rounds — only for team/match formats, not plain stroke play
  const isTeamOrMatchFormat =
    round.roundType.startsWith("TWO_TEAM") ||
    round.roundType.startsWith("BEST_BALL");
  const winnerSummary =
    isCompleted && allScores.length > 0 && isTeamOrMatchFormat
      ? computeWinner(round, groups, allScores)
      : null;

  async function handleJoin(targetGroupId?: string) {
    setJoining(true);
    setError("");
    try {
      if (targetGroupId) {
        await groupService.addGolferToGroup(round!.roundId, targetGroupId, uid);
        navigate(`/rounds/${round!.roundId}/groups/${targetGroupId}`);
      } else {
        const groupId = await groupService.createGroup(round!.roundId, uid);
        navigate(`/rounds/${round!.roundId}/groups/${groupId}`);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setJoining(false);
      setJoinPickerOpen(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      const memberIds = round!.memberIds ?? [];
      await golferScoreService.deleteScoresByRound(round!.roundId).catch(() => {
        /* best-effort */
      });
      await roundService.deleteRound(round!.roundId);
      Promise.all(
        memberIds.map((id) => userService.recalculateHandicap(id)),
      ).catch(() => {
        /* best-effort */
      });
      navigate("/");
    } catch {
      setError("Failed to delete round.");
      setDeleting(false);
      setConfirmDelete(false);
    }
  }

  async function handleTeamToggle(memberId: string) {
    if (!round) return;
    const current = round.teamAssignments ?? {};
    const currentSide = current[memberId];
    const updated = { ...current };
    if (currentSide === undefined) updated[memberId] = "A";
    else if (currentSide === "A") updated[memberId] = "B";
    else delete updated[memberId];
    setSavingTeams(true);
    await roundService.updateTeamAssignments(
      round.roundId,
      updated as Record<string, "A" | "B">,
    );
    setSavingTeams(false);
  }

  async function handleActivate() {
    if (!round) return;
    setActivating(true);
    setError("");
    try {
      await roundService.activateRound(round.roundId);
    } catch {
      setError("Failed to activate round.");
    } finally {
      setActivating(false);
    }
  }

  async function handleForceComplete() {
    if (!round) return;
    setForcingComplete(true);
    setError("");
    try {
      await roundService.forceCompleteRound(round.roundId);
      setConfirmForceComplete(false);
    } catch {
      setError("Failed to complete round.");
    } finally {
      setForcingComplete(false);
    }
  }

  async function handleReset() {
    if (!round) return;
    setResetting(true);
    setError("");
    try {
      await roundService.resetRound(round.roundId);
      setConfirmReset(false);
    } catch {
      setError("Failed to reset round.");
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Back to event */}
      {round.eventId && (
        <Button outline rounded onClick={() => navigate(`/events/${round.eventId}`)} style={{ marginBottom: 0 }}>
          Back to Event
        </Button>
      )}
      {/* Header */}
      <EventRoundCard round={round} noLink showTeeDetails />

      {error && <Alert message={error} />}

      {/* Two Team assignment — creator only, pending only */}
      {round.scoringFormat === "two_team" &&
        isCreator &&
        round.status === "pending" &&
        round.memberIds?.length > 0 && (
          <div>
            <h2 className="text-sm font-semibold text-muted uppercase tracking-wide mb-3">
              Team Assignment
            </h2>
            <div className="bg-card-bg border border-card-border rounded-xl divide-y divide-card-border">
              {round.memberIds.map((mid) => {
                const side = round.teamAssignments?.[mid];
                return (
                  <div
                    key={mid}
                    className="flex items-center justify-between px-4 py-3"
                  >
                    <span className="text-sm text-brand">
                      {memberProfiles[mid]?.displayName ?? "…"}
                    </span>
                    <button
                      onClick={() => handleTeamToggle(mid)}
                      disabled={savingTeams}
                      className={`w-8 h-8 rounded-lg text-sm font-bold border-2 transition-colors ${
                        side === "A"
                          ? "border-brand bg-brand/10 text-brand"
                          : side === "B"
                            ? "border-blue-500 bg-blue-500/20 text-blue-400"
                            : "border-card-border bg-card-bg text-muted"
                      }`}
                    >
                      {side ?? "-"}
                    </button>
                  </div>
                );
              })}
            </div>
            <p className="text-xs text-muted mt-2 text-center">
              Tap to cycle: unassigned → A → B
            </p>
          </div>
        )}

      {/* Handicap overrides — standalone pending rounds, creator only */}
      {isStandalone && isCreator && round.status === "pending" && round.memberIds?.length > 0 && (
        <HandicapOverridePanel
          memberIds={round.memberIds}
          memberProfiles={memberProfiles}
          roundHandicaps={round.roundHandicaps ?? {}}
          roundId={round.roundId}
        />
      )}

      {/* Winner banner + leaderboard button for completed rounds */}
      {isCompleted && !round.simpleGrossScore && (
        <div className="flex flex-col gap-4">
          {winnerSummary && (
            <div className="bg-card-bg border border-card-border rounded-xl px-4 py-3 flex flex-col gap-2">
              <div className="flex items-center gap-3">
                <span className="text-xl">🏆</span>
                <div>
                  <p className="text-xs text-muted uppercase tracking-wide font-semibold">
                    Winner
                  </p>
                  <p className="text-brand font-semibold">
                    {winnerSummary.label}
                  </p>
                </div>
              </div>
            </div>
          )}
          <div className="flex gap-3">
            <Button rounded onClick={() => navigate(`/rounds/${round.roundId}/summary?from=round`)} style={{ marginBottom: 0 }}>
              Scores
            </Button>
          </div>
        </div>
      )}

      {/* Activate Round — creator or admin, pending */}
      {round.status === "pending" &&
        (isCreator || isAdmin) &&
        groups.length > 0 && (
          <Button rounded disabled={activating} onClick={handleActivate} style={{ marginBottom: 0 }}>
            {activating ? "Activating…" : "Activate Round"}
          </Button>
        )}

      {/* Go to Scorecard — active round, user has a group */}
      {round.status === "active" &&
        userGroup &&
        (userGroup.status === "active" || userGroup.status === "pending") && (
          <Button rounded onClick={() => navigate(`/rounds/${round.roundId}/groups/${userGroup.groupId}/scorecard`)} style={{ marginBottom: 0 }}>
            Go to Scorecard
          </Button>
        )}

      {/* Groups */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <SectionLabel>Groups ({groups.length})</SectionLabel>        
          {!isParticipant && round.status === "pending" && !isFull && (
            <Button small rounded disabled={joining} onClick={() => {
              const hasSpace = groups.some((g) => g.golferIds.length + (g.guestNames?.length ?? 0) < 4);
              hasSpace ? setJoinPickerOpen(true) : handleJoin();
            }} style={{ marginBottom: 0 }}>
              {joining ? "…" : "+ Join Round"}
            </Button>
          )}
          {!isParticipant && round.status === "pending" && isFull && (
            <span className="text-xs text-muted">Round full (4/4)</span>
          )}
          {isParticipant && !userGroup && round.status === "pending" && (
            <Button small rounded disabled={joining} onClick={() => {
              const hasSpace = groups.some((g) => g.golferIds.length + (g.guestNames?.length ?? 0) < 4);
              hasSpace ? setJoinPickerOpen(true) : handleJoin();
            }} style={{ marginBottom: 0 }}>
              {joining ? "…" : "+ New Group"}
            </Button>
          )}
        </div>

        {groups.length === 0 ? (
          <p className="text-muted text-sm text-center py-6">
            No groups yet.{" "}
            {round.status === "pending" ? "Be the first to join!" : ""}
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            {groups.map((g) => {
              const scoreDocHandicaps = Object.fromEntries(
                allScores
                  .filter((s) => g.golferIds.includes(s.golferId))
                  .map((s) => [s.golferId, s.courseHandicap]),
              );
              const courseHandicaps =
                Object.keys(scoreDocHandicaps).length > 0
                  ? scoreDocHandicaps
                  : computedCourseHandicaps;
              return (
                <GroupCard
                  key={g.groupId}
                  group={g}
                  roundId={round.roundId}
                  currentUserId={uid}
                  memberProfiles={memberProfiles}
                  courseHandicaps={courseHandicaps}
                  isNetMatch={round.match?.scoring === "NET"}
                />
              );
            })}
          </div>
        )}
      </div>

      {/* Creator/admin actions */}
      {canManage && (
        <>
          <Button outline rounded onClick={() => navigate(`/rounds/${round.roundId}/edit`)} style={{ marginBottom: 0 }}>
            Edit Round
          </Button>
          <Button outline rounded onClick={() => navigate(`/invite-golfers?targetType=round&targetId=${round.roundId}&roundName=${encodeURIComponent(round.name)}`)} style={{ marginBottom: 0 }}>
            Invite Golfers
          </Button>
          {(groups.length > 0) && (
            <Button outline rounded onClick={() => navigate(`/rounds/${round.roundId}/groups/manage`)} style={{ marginBottom: 0 }}>
              Manage Groups
            </Button>
          )}
        </>
      )}

      {/* Force complete — creator only, active or auto-closed standalone round with unsigned groups */}
      {canForceComplete &&
        (confirmForceComplete ? (
          <div className="flex flex-col gap-2 rounded-xl border border-orange-200 bg-orange-50 p-4">
            <p className="text-sm text-brand text-center font-semibold">
              Mark round as complete?
            </p>
            <p className="text-xs text-muted text-center">
              Players who haven't signed will be skipped. This cannot be undone.
            </p>
            <div className="flex gap-2 mt-1">
              <div className="flex-1">
                <Button rounded disabled={forcingComplete} onClick={handleForceComplete} style={{ marginBottom: 0 }}>
                  {forcingComplete ? "…" : "Yes, complete round"}
                </Button>
              </div>
              <div className="flex-1">
                <Button outline rounded onClick={() => setConfirmForceComplete(false)} style={{ marginBottom: 0 }}>
                  Cancel
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <Button outline rounded onClick={() => setConfirmForceComplete(true)} style={{ marginBottom: 0 }}>
            Mark Round Complete
          </Button>
        ))}

      {(canManage || isAdmin) && (
        <>
          <Button
            outline
            rounded
            onClick={() => setConfirmReset(true)}
            style={{ marginBottom: 0 }}
          >
            Reset Round
          </Button>
          <Dialog
            opened={confirmReset}
            onBackdropClick={() => setConfirmReset(false)}
            title="Reset Round"
            content="This will delete all scores and trash talk messages, and reset the round to pending. This cannot be undone."
            buttons={
              <>
                <DialogButton onClick={() => setConfirmReset(false)}>Cancel</DialogButton>
                <DialogButton onClick={handleReset} strong colors={{ textIos: colorMainRed }}>
                  {resetting ? "…" : "Reset"}
                </DialogButton>
              </>
            }
          />
          <Button
            rounded
            onClick={() => setConfirmDelete(true)}
            style={{ marginBottom: 0 }}
            colors={{ fillBgIos: 'bg-[#F63431]', fillActiveBgIos: 'active:bg-[#c0211e]', fillTextIos: 'text-white' }}
          >
            Delete Round
          </Button>
          <Dialog
            opened={confirmDelete}
            onBackdropClick={() => setConfirmDelete(false)}
            title="Delete Round"
            content="Delete this round? This cannot be undone."
            buttons={
              <>
                <DialogButton onClick={() => setConfirmDelete(false)}>Cancel</DialogButton>
                <DialogButton onClick={handleDelete} strong colors={{ textIos: colorMainRed }}>
                  {deleting ? "…" : "Delete"}
                </DialogButton>
              </>
            }
          />
        </>
      )}

      {joinPickerOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 px-4 pb-4">
          <div className="w-full max-w-lg bg-white border border-card-border rounded-2xl flex flex-col">
            <div className="flex items-center justify-between p-4 border-b border-card-border">
              <h2 className="font-bold text-brand text-lg">Join a Group</h2>
              <button
                type="button"
                onClick={() => setJoinPickerOpen(false)}
                className="text-muted hover:text-brand transition-colors text-2xl leading-none"
              >
                ×
              </button>
            </div>
            <div className="p-4 flex flex-col gap-3">
              {groups
                .filter((g) => g.golferIds.length + (g.guestNames?.length ?? 0) < 4)
                .map((g) => (
                  <button
                    key={g.groupId}
                    type="button"
                    disabled={joining}
                    onClick={() => handleJoin(g.groupId)}
                    className="w-full text-left bg-card-bg border border-card-border rounded-xl px-4 py-3 hover:border-brand/50 transition-colors"
                  >
                    <p className="text-brand font-semibold">
                      {g.name ?? "Group"}
                    </p>
                    <p className="text-xs text-muted mt-0.5">
                      {g.golferIds.length + (g.guestNames?.length ?? 0)} / 4 players
                    </p>
                  </button>
                ))}
              <button
                type="button"
                disabled={joining}
                onClick={() => handleJoin()}
                className="w-full text-left bg-card-bg border border-card-border rounded-xl px-4 py-3 hover:border-brand/50 transition-colors"
              >
                <p className="text-brand font-semibold">+ Create New Group</p>
                <p className="text-xs text-muted mt-0.5">
                  Start a new group by yourself
                </p>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Winner computation ────────────────────────────────────────────────────────

function computeWinner(
  round: import("@/types").Round,
  groups: import("@/types").Group[],
  allScores: Score[],
): { label: string; winnerCount: number } | null {
  const rt = round.roundType;
  const useNet = rt.includes("NET");
  const assignments = round.teamAssignments ?? {};

  // Individual stroke play
  if (rt === "STROKE_GROSS" || rt === "STROKE_NET") {
    const sorted = [...allScores].sort(
      (a, b) =>
        ((useNet ? a.totalNet : a.totalGross) ?? 999) -
        ((useNet ? b.totalNet : b.totalGross) ?? 999),
    );
    if (sorted.length === 0) return null;
    const minScore = useNet ? sorted[0].totalNet : sorted[0].totalGross;
    const winners = sorted.filter(
      (s) => (useNet ? s.totalNet : s.totalGross) === minScore,
    );
    const label =
      winners.length === 1
        ? `${winners[0].golferName} (${minScore})`
        : `Tie — ${winners.map((s) => s.golferName).join(" / ")} (${minScore})`;
    return { label, winnerCount: winners.length };
  }

  // Individual best ball
  if (rt === "BEST_BALL_GROSS" || rt === "BEST_BALL_NET") {
    const pairs: { names: string; total: number }[] = [];
    for (const group of groups) {
      for (const teamIds of [
        group.teams?.teamA ?? [],
        group.teams?.teamB ?? [],
      ]) {
        if (teamIds.length === 0) continue;
        const names = teamIds
          .map(
            (id) => allScores.find((s) => s.golferId === id)?.golferName ?? id,
          )
          .join(" / ");
        const members = allScores.filter((s) => teamIds.includes(s.golferId));
        if (members.length === 0) continue;
        const total = Math.min(
          ...members.map((s) => (useNet ? s.totalNet : s.totalGross) ?? 999),
        );
        pairs.push({ names, total });
      }
    }
    pairs.sort((a, b) => a.total - b.total);
    if (pairs.length === 0) return null;
    const minTotal = pairs[0].total;
    const winnerPairs = pairs.filter((p) => p.total === minTotal);
    return {
      label: `${winnerPairs.map((p) => p.names).join(" / ")} (${minTotal})`,
      winnerCount: winnerPairs.length,
    };
  }

  // Two team best ball stroke — compare sum of best totals per team
  if (rt === "TWO_TEAM_BB_STROKE_GROSS" || rt === "TWO_TEAM_BB_STROKE_NET") {
    const scoreA = twoTeamAggregateScore("A", assignments, allScores, useNet);
    const scoreB = twoTeamAggregateScore("B", assignments, allScores, useNet);
    if (scoreA === scoreB)
      return { label: "Tie - Team A and Team B", winnerCount: 2 };
    return scoreA < scoreB
      ? { label: `Team A (${scoreA})`, winnerCount: 1 }
      : { label: `Team B (${scoreB})`, winnerCount: 1 };
  }

  // Two team match play — also handles rounds with match.matchType === 'BEST_BALL'
  if (rt === "TWO_TEAM_BB_MATCH_GROSS" || rt === "TWO_TEAM_BB_MATCH_NET" ||
      (round.match?.matchType === 'BEST_BALL')) {
    let totalA = 0, totalB = 0;
    for (const group of groups) {
      const teamAIds = Object.keys(assignments).length > 0
        ? group.golferIds.filter((id) => assignments[id] === "A")
        : (group.teams?.teamA ?? []);
      const teamBIds = Object.keys(assignments).length > 0
        ? group.golferIds.filter((id) => assignments[id] === "B")
        : (group.teams?.teamB ?? []);
      if (teamAIds.length === 0 && teamBIds.length === 0) continue;
      const groupScores = allScores.filter((sc) =>
        group.golferIds.includes(sc.golferId),
      );
      const { aPoints, bPoints } = matchPlayPoints(
        teamAIds,
        teamBIds,
        groupScores,
        [],
        useNet,
      );
      totalA += aPoints > bPoints ? 1 : aPoints === bPoints ? 0.5 : 0;
      totalB += bPoints > aPoints ? 1 : aPoints === bPoints ? 0.5 : 0;
    }
    if (totalA === totalB)
      return {
        label: `Tie - Team A and Team B (${totalA} pts each)`,
        winnerCount: 2,
      };
    return totalA > totalB
      ? { label: `Team A (${totalA} pts)`, winnerCount: 1 }
      : { label: `Team B (${totalB} pts)`, winnerCount: 1 };
  }

  return null;
}
