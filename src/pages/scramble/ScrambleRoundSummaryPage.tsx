import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { scrambleService } from "@/services/scrambleService";
import { useAuth } from "@/hooks/useAuth";
import type { ScrambleRound, ScramblePlayer, ShotType } from "@/types/scramble";
import { SHOT_TYPE_LABELS } from "@/types/scramble";
import { Spinner } from "@/components/ui";
import { formatDate } from "@/lib/formatters";

const PROXIMITY_TYPES: ShotType[] = [
  "tee_drive",
  "tee_par3",
  "approach",
  "chip",
];

interface PlayerTypeStat {
  name: string;
  playerId: string;
  count: number;
  proximity?: { avg: number; closest: number; n: number };
  greensDriven?: number;
  puttLength?: { avg: number; total: number; n: number };
}

function buildStats(round: ScrambleRound, players: ScramblePlayer[]) {
  const holes = Object.values(round.holes);
  const total = holes.reduce((s, h) => s + h.score, 0);

  const shotCounts: Record<string, number> = {};
  let totalShots = 0;

  // Per-type shot counts
  const byType: Record<ShotType, Record<string, number>> = {} as Record<
    ShotType,
    Record<string, number>
  >;
  // Proximity per type per player
  const proximityByTypePlayer: Partial<
    Record<ShotType, Record<string, number[]>>
  > = {};
  // Greens driven per player (tee_drive as pre-putt shot)
  const greensDriven: Record<string, number> = {};
  // Putt lengths per player
  const puttLengthByPlayer: Record<string, number[]> = {};

  for (const hole of holes) {
    const firstPuttIdx = hole.shots.findIndex(
      (s) => s.type === "putt" || s.type === "tap_in",
    );
    const prePuttIdx = firstPuttIdx > 0 ? firstPuttIdx - 1 : -1;

    for (let i = 0; i < hole.shots.length; i++) {
      const shot = hole.shots[i];
      if (shot.playerId !== "NA") {
        shotCounts[shot.playerId] = (shotCounts[shot.playerId] ?? 0) + 1;
        totalShots++;
        if (!byType[shot.type]) byType[shot.type] = {};
        byType[shot.type][shot.playerId] =
          (byType[shot.type][shot.playerId] ?? 0) + 1;
      }

      if (
        i === prePuttIdx &&
        PROXIMITY_TYPES.includes(shot.type) &&
        shot.proximity != null &&
        shot.playerId !== "NA"
      ) {
        if (!proximityByTypePlayer[shot.type])
          proximityByTypePlayer[shot.type] = {};
        const map = proximityByTypePlayer[shot.type]!;
        if (!map[shot.playerId]) map[shot.playerId] = [];
        map[shot.playerId].push(shot.proximity);

        if (shot.type === "tee_drive") {
          greensDriven[shot.playerId] = (greensDriven[shot.playerId] ?? 0) + 1;
        }
      }

      if (
        i === firstPuttIdx &&
        shot.proximity != null &&
        shot.playerId !== "NA"
      ) {
        if (!puttLengthByPlayer[shot.playerId])
          puttLengthByPlayer[shot.playerId] = [];
        puttLengthByPlayer[shot.playerId].push(shot.proximity);
      }
    }
  }

  const utilization = players
    .map((p) => ({
      name: p.name,
      playerId: p.playerId,
      count: shotCounts[p.playerId] ?? 0,
      pct:
        totalShots > 0
          ? Math.round(((shotCounts[p.playerId] ?? 0) / totalShots) * 100)
          : 0,
    }))
    .sort((a, b) => b.count - a.count);

  // Build enriched per-type breakdown
  const shotTypes = (Object.keys(SHOT_TYPE_LABELS) as ShotType[]).filter(
    (t) => t !== "tap_in" && byType[t],
  );
  const shotTypeBreakdown = shotTypes
    .map((type) => {
      const proxMap = proximityByTypePlayer[type] ?? {};
      const ranked: PlayerTypeStat[] = players
        .map((p) => {
          const count = byType[type]?.[p.playerId] ?? 0;
          const proxVals = proxMap[p.playerId];
          const proximity = proxVals?.length
            ? {
                avg:
                  Math.round(
                    (proxVals.reduce((a, b) => a + b, 0) / proxVals.length) *
                      10,
                  ) / 10,
                closest: Math.min(...proxVals),
                n: proxVals.length,
              }
            : undefined;
          const greensDrivenCount =
            type === "tee_drive" ? (greensDriven[p.playerId] ?? 0) : undefined;
          const puttVals =
            type === "putt" ? puttLengthByPlayer[p.playerId] : undefined;
          const puttLength = puttVals?.length
            ? {
                avg:
                  Math.round(
                    (puttVals.reduce((a, b) => a + b, 0) / puttVals.length) *
                      10,
                  ) / 10,
                total:
                  Math.round(puttVals.reduce((a, b) => a + b, 0) * 10) / 10,
                n: puttVals.length,
              }
            : undefined;
          return {
            name: p.name,
            playerId: p.playerId,
            count,
            proximity,
            greensDriven: greensDrivenCount,
            puttLength,
          };
        })
        .filter((p) => p.count > 0)
        .sort((a, b) => b.count - a.count);
      return { type, label: SHOT_TYPE_LABELS[type], ranked };
    })
    .filter((t) => t.ranked.length > 0);

  return { total, utilization, totalShots, shotTypeBreakdown };
}

export function ScrambleRoundSummaryPage() {
  const { roundId } = useParams<{ roundId: string }>();
  const navigate = useNavigate();
  const { userProfile } = useAuth();
  const [round, setRound] = useState<ScrambleRound | null>(null);
  const [players, setPlayers] = useState<ScramblePlayer[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [togglingWon, setTogglingWon] = useState(false);

  useEffect(() => {
    if (!roundId) return;
    Promise.all([
      scrambleService.getRound(roundId),
      scrambleService.listPlayers(),
    ]).then(([r, p]) => {
      setRound(r);
      if (r) setPlayers(p.filter((pl) => r.playerIds.includes(pl.playerId)));
      setLoading(false);
    });
  }, [roundId]);

  async function handleDelete() {
    if (!roundId) return;
    setDeleting(true);
    await scrambleService.deleteRound(roundId);
    navigate("/scramble");
  }

  async function handleToggleWon() {
    if (!roundId || !round) return;
    setTogglingWon(true);
    const next = !(round.won ?? false);
    await scrambleService.setWon(roundId, next);
    setRound((r) => (r ? { ...r, won: next } : r));
    setTogglingWon(false);
  }

  if (loading)
    return (
      <div className="flex justify-center pt-16">
        <Spinner size="lg" />
      </div>
    );
  if (!round)
    return <p className="text-center text-muted pt-16">Round not found.</p>;

  const { total, utilization, totalShots, shotTypeBreakdown } = buildStats(
    round,
    players,
  );

  const toPar = round.coursePar != null ? total - round.coursePar : null;
  const toParStr =
    toPar === null
      ? null
      : toPar === 0
        ? "E"
        : toPar > 0
          ? `+${toPar}`
          : `${toPar}`;
  const toParColor =
    toPar === null
      ? ""
      : toPar < 0
        ? "text-green-300"
        : toPar > 0
          ? "text-red-300"
          : "text-white/80";

  return (
    <div className="flex flex-col gap-4 pb-4">
      {/* Header */}
      <div className="bg-brand rounded-xl px-5 pt-4 pb-5 text-white">
        <p className="text-xs text-white/60 uppercase tracking-widest font-semibold">
          {formatDate(round.date)}
        </p>
        <h1 className="text-xl font-extrabold mt-0.5 truncate">
          {round.courseName}
        </h1>
        <div className="flex items-center gap-3 mt-2 text-sm text-white/80">
          <span>
            {total} strokes
            {toParStr && (
              <span className={`ml-1.5 font-bold ${toParColor}`}>
                ({toParStr})
              </span>
            )}{" "}
            · 18 holes
          </span>
          <span className="text-xs bg-white/20 px-2 py-0.5 rounded-full font-semibold">
            Complete
          </span>
          {round.won && (
            <span className="text-xs bg-yellow-400 text-yellow-900 px-2 py-0.5 rounded-full font-bold">
              Won
            </span>
          )}
        </div>
        <button
          onClick={handleToggleWon}
          disabled={togglingWon}
          className="mt-3 flex items-center gap-2 text-sm text-white/80 hover:text-white transition-colors disabled:opacity-50"
        >
          <span
            className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${round.won ? "bg-yellow-400 border-yellow-400" : "border-white/50 bg-white/10"}`}
          >
            {round.won && (
              <svg
                className="w-3 h-3 text-yellow-900"
                viewBox="0 0 12 12"
                fill="none"
                stroke="currentColor"
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="2,6 5,9 10,3" />
              </svg>
            )}
          </span>
          We won this round
        </button>
      </div>

      {/* Shot Utilization */}
      <div className="bg-card-bg border border-card-border rounded-xl overflow-hidden">
        <div className="bg-brand px-4 py-2.5">
          <h3 className="text-xs font-bold uppercase tracking-widest text-white/80">
            Shot Utilization
          </h3>
        </div>
        <div className="divide-y divide-card-border">
          {utilization.map(({ name, count, pct }) => (
            <div
              key={name}
              className="px-4 py-3 flex items-center justify-between"
            >
              <span className="text-sm text-brand">{name}</span>
              <span className="text-sm font-bold text-brand">
                {count} <span className="font-normal text-muted">({pct}%)</span>
              </span>
            </div>
          ))}
          {totalShots === 0 && (
            <p className="px-4 py-3 text-sm text-muted">
              No shot data recorded.
            </p>
          )}
        </div>
      </div>

      {/* Per shot type — enriched */}
      {shotTypeBreakdown.map(({ type, label, ranked }) => {
        const hasProximity = ranked.some((p) => p.proximity);
        const hasGreensDriven =
          type === "tee_drive" && ranked.some((p) => (p.greensDriven ?? 0) > 0);
        const hasPuttLength =
          type === "putt" && ranked.some((p) => p.puttLength);
        return (
          <div
            key={type}
            className="bg-card-bg border border-card-border rounded-xl overflow-hidden"
          >
            <div className="bg-brand/80 px-4 py-2.5">
              <h3 className="text-xs font-bold uppercase tracking-widest text-white/80">
                {label}
              </h3>
            </div>
            <div className="divide-y divide-card-border">
              {ranked.map(
                (
                  { name, count, proximity, greensDriven: gd, puttLength },
                  i,
                ) => (
                  <div
                    key={name}
                    className="px-4 py-2.5 flex items-center gap-3"
                  >
                    <span className="text-xs font-bold text-muted w-4">
                      {i + 1}
                    </span>
                    <span className="text-sm text-brand flex-1">{name}</span>
                    <div className="flex flex-col items-end gap-0.5">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-brand">
                          {count}
                        </span>
                        {hasGreensDriven && (
                          <span className="text-xs text-muted">
                            {(gd ?? 0) > 0 ? `${gd} GD` : ""}
                          </span>
                        )}
                      </div>
                      {hasProximity && proximity && (
                        <span className="text-xs text-muted">
                          {proximity.avg} ft avg · {proximity.closest} ft
                          closest
                        </span>
                      )}
                      {hasProximity && !proximity && (
                        <span className="text-xs text-muted">-</span>
                      )}
                      {hasPuttLength && puttLength && (
                        <span className="text-xs text-muted">
                          {puttLength.avg} ft avg · {puttLength.total} ft total
                        </span>
                      )}
                      {hasPuttLength && !puttLength && (
                        <span className="text-xs text-muted">-</span>
                      )}
                    </div>
                  </div>
                ),
              )}
            </div>
          </div>
        );
      })}

      {/* Edit button */}
      <button
        onClick={() => navigate(`/scramble/${roundId}`)}
        className="flex items-center justify-center w-full h-11 rounded-xl border border-brand text-brand font-bold text-sm hover:bg-brand/5 transition-colors"
      >
        Edit Round
      </button>

      {/* Delete — admin only */}
      {userProfile?.isAdmin && !confirming && (
        <button
          onClick={() => setConfirming(true)}
          className="flex items-center justify-center w-full h-11 rounded-xl border border-red-300 text-red-500 font-bold text-sm hover:bg-red-50 transition-colors"
        >
          Delete Round
        </button>
      )}
      {userProfile?.isAdmin && confirming && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 flex flex-col gap-3">
          <p className="text-sm text-red-700 font-semibold">
            Delete this round? This cannot be undone.
          </p>
          <div className="flex gap-2">
            <button
              onClick={handleDelete}
              disabled={deleting}
              className="flex-1 h-9 rounded-lg bg-red-500 hover:bg-red-600 text-white font-bold text-sm disabled:opacity-50 transition-colors"
            >
              {deleting ? "Deleting…" : "Yes, Delete"}
            </button>
            <button
              onClick={() => setConfirming(false)}
              className="flex-1 h-9 rounded-lg border border-card-border text-brand font-semibold text-sm hover:bg-card-bg transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
