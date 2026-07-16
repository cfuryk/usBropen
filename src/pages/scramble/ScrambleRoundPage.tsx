import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { scrambleService } from "@/services/scrambleService";
import { courseService } from "@/services/courseService";
import type {
  ScrambleRound,
  ScramblePlayer,
  ScrambleShot,
  ShotType,
} from "@/types/scramble";
import type { Hole } from "@/types";
import { SHOT_TYPE_LABELS } from "@/types/scramble";
import { Spinner } from "@/components/ui";
import { formatDate } from "@/lib/formatters";

const HOLES = Array.from({ length: 18 }, (_, i) => i + 1);

const PROXIMITY_TYPES: ShotType[] = [
  "tee_drive",
  "tee_par3",
  "approach",
  "chip",
];

function ShotRow({
  index,
  shot,
  players,
  showProximity,
  proximityLabel,
  proximityReadOnly,
  onChange,
  onRemove,
}: {
  index: number;
  shot: ScrambleShot;
  players: ScramblePlayer[];
  showProximity: boolean;
  proximityLabel: string;
  proximityReadOnly: boolean;
  onChange: (s: ScrambleShot) => void;
  onRemove: () => void;
}) {
  const isTapIn = shot.type === "tap_in";
  return (
    <div className="flex flex-col gap-1 py-2">
      <div className="flex items-center gap-2">
        <span className="text-xs text-muted w-4 shrink-0">{index + 1}</span>
        <select
          value={shot.type}
          onChange={(e) => {
            const t = e.target.value as ShotType;
            onChange({
              ...shot,
              type: t,
              playerId:
                t === "tap_in"
                  ? "NA"
                  : shot.playerId === "NA"
                    ? ""
                    : shot.playerId,
            });
          }}
          className="flex-1 text-xs text-brand bg-card-bg border border-card-border rounded-lg px-2 py-1.5 focus:outline-none focus:border-brand"
        >
          {(Object.entries(SHOT_TYPE_LABELS) as [ShotType, string][]).map(
            ([val, label]) => (
              <option key={val} value={val}>
                {label}
              </option>
            ),
          )}
        </select>
        {!isTapIn && (
          <select
            value={shot.playerId}
            onChange={(e) => onChange({ ...shot, playerId: e.target.value })}
            className="flex-1 text-xs text-brand bg-card-bg border border-card-border rounded-lg px-2 py-1.5 focus:outline-none focus:border-brand"
          >
            <option value="">- Player -</option>
            {players.map((p) => (
              <option key={p.playerId} value={p.playerId}>
                {p.name}
              </option>
            ))}
          </select>
        )}
        {isTapIn && (
          <span className="flex-1 text-xs text-muted italic px-2">NA</span>
        )}
        <button
          onClick={onRemove}
          className="text-muted hover:text-red-500 transition-colors shrink-0"
        >
          <svg
            className="w-4 h-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
          >
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>
      {showProximity && (
        <div className="flex items-center gap-2 pl-6">
          <span className="text-xs text-muted w-24 shrink-0">
            {proximityLabel}
          </span>
          {proximityReadOnly ? (
            <span className="text-xs text-muted italic">
              {shot.proximity != null ? `${shot.proximity} ft` : "-"}
            </span>
          ) : (
            <>
              <input
                type="number"
                min="0"
                step="0.5"
                placeholder="-"
                value={shot.proximity ?? ""}
                onChange={(e) => {
                  const val =
                    e.target.value === ""
                      ? undefined
                      : parseFloat(e.target.value);
                  onChange({ ...shot, proximity: val });
                }}
                className="w-20 text-xs text-brand bg-card-bg border border-card-border rounded-lg px-2 py-1 focus:outline-none focus:border-brand"
              />
              <span className="text-xs text-muted">ft</span>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function HoleCard({
  hole,
  score,
  shots,
  players,
  holeInfo,
  onChange,
}: {
  hole: number;
  score: number;
  shots: ScrambleShot[];
  players: ScramblePlayer[];
  holeInfo?: Hole;
  onChange: (score: number, shots: ScrambleShot[]) => void;
}) {
  // Index of first putt, and the shot immediately before it
  const firstPuttIdx = shots.findIndex(
    (s) => s.type === "putt" || s.type === "tap_in",
  );
  const prePuttIdx = firstPuttIdx > 0 ? firstPuttIdx - 1 : -1;

  function handleScoreChange(val: number) {
    const s = Math.max(1, val);
    const current = shots.length;
    if (s > current) {
      const added = Array.from({ length: s - current }, () => ({
        type: "putt" as ShotType,
        playerId: "",
      }));
      onChange(s, [...shots, ...added]);
    } else {
      onChange(s, shots.slice(0, s));
    }
  }

  function updateShot(i: number, shot: ScrambleShot) {
    const next = [...shots];
    next[i] = shot;
    // When proximity is set on the pre-putt shot, mirror it to the first putt
    if (i === prePuttIdx && firstPuttIdx !== -1) {
      next[firstPuttIdx] = { ...next[firstPuttIdx], proximity: shot.proximity };
    }
    onChange(score, next);
  }

  function removeShot(i: number) {
    const next = shots.filter((_, idx) => idx !== i);
    onChange(Math.max(1, next.length), next);
  }

  function addShot() {
    const next = [...shots, { type: "putt" as ShotType, playerId: "" }];
    onChange(next.length, next);
  }

  return (
    <div className="bg-card-bg border border-card-border rounded-xl overflow-hidden">
      <div className="bg-brand px-4 py-2.5 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <span className="text-sm font-bold text-white">Hole {hole}</span>
          {holeInfo && (
            <>
              <span className="text-xs text-white/60">Par {holeInfo.par}</span>
              <span className="text-xs text-white/60">
                {holeInfo.yardage} yds
              </span>
              <span className="text-xs text-white/60">
                HCP {holeInfo.handicap}
              </span>
            </>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => handleScoreChange(score - 1)}
            disabled={score <= 1}
            className="w-7 h-7 rounded-full bg-white/20 text-white font-bold flex items-center justify-center disabled:opacity-30"
          >
            −
          </button>
          <span className="text-white font-bold w-6 text-center">
            {score || "-"}
          </span>
          <button
            onClick={() => handleScoreChange(score + 1)}
            className="w-7 h-7 rounded-full bg-white/20 text-white font-bold flex items-center justify-center"
          >
            +
          </button>
        </div>
      </div>
      {score > 0 && (
        <div className="px-4 divide-y divide-card-border">
          {shots.map((shot, i) => {
            const isPrePutt =
              i === prePuttIdx && PROXIMITY_TYPES.includes(shot.type);
            const isFirstPutt = i === firstPuttIdx;
            const showProx = isPrePutt || isFirstPutt;
            const proxLabel = isFirstPutt ? "Putt Length" : "Prox to Pin";
            return (
              <ShotRow
                key={i}
                index={i}
                shot={shot}
                players={players}
                showProximity={showProx}
                proximityLabel={proxLabel}
                proximityReadOnly={isFirstPutt}
                onChange={(s) => updateShot(i, s)}
                onRemove={() => removeShot(i)}
              />
            );
          })}
          {shots.length < score && (
            <button
              onClick={addShot}
              className="w-full py-2 text-xs text-brand/60 hover:text-brand text-left transition-colors"
            >
              + Add shot
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function ScrambleRoundPage() {
  const { roundId } = useParams<{ roundId: string }>();
  const navigate = useNavigate();
  const [round, setRound] = useState<ScrambleRound | null>(null);
  const [players, setPlayers] = useState<ScramblePlayer[]>([]);
  const [holes, setHoles] = useState<
    Record<number, { score: number; shots: ScrambleShot[] }>
  >({});
  const [holeData, setHoleData] = useState<Record<number, Hole>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [activeHole, setActiveHole] = useState(1);

  useEffect(() => {
    if (!roundId) return;
    Promise.all([
      scrambleService.getRound(roundId),
      scrambleService.listPlayers(),
    ]).then(async ([r, p]) => {
      if (r) {
        setRound(r);
        const init: Record<number, { score: number; shots: ScrambleShot[] }> =
          {};
        for (let h = 1; h <= 18; h++) {
          init[h] = r.holes[h] ?? { score: 0, shots: [] };
        }
        setHoles(init);
        const firstOpen =
          HOLES.find((h) => !r.holes[h] || r.holes[h].score === 0) ?? 1;
        setActiveHole(firstOpen);

        if (r.teeId) {
          const course = await courseService.getCourse(r.courseId);
          const tee = course?.tees.find((t) => t.teeId === r.teeId);
          if (tee?.holes?.length) {
            const map: Record<number, Hole> = {};
            for (const h of tee.holes) map[h.number] = h;
            setHoleData(map);
          }
        }
      }
      setPlayers(p.filter((p2) => r?.playerIds.includes(p2.playerId)));
      setLoading(false);
    });
  }, [roundId]);

  async function handleHoleChange(
    holeNum: number,
    score: number,
    shots: ScrambleShot[],
  ) {
    setHoles((prev) => ({ ...prev, [holeNum]: { score, shots } }));
  }

  async function saveHole(holeNum: number) {
    if (!roundId) return;
    const h = holes[holeNum];
    if (!h || h.score === 0) return;
    setSaving(holeNum);
    await scrambleService.saveHole(roundId, holeNum, h);
    setSaving(null);
  }

  async function handleSubmit() {
    if (!roundId) return;
    setSubmitting(true);
    // Save all unsaved holes
    for (const holeNum of HOLES) {
      const h = holes[holeNum];
      if (h && h.score > 0) {
        await scrambleService.saveHole(roundId, holeNum, h);
      }
    }
    await scrambleService.completeRound(roundId);
    navigate("/scramble");
  }

  if (loading)
    return (
      <div className="flex justify-center pt-16">
        <Spinner size="lg" />
      </div>
    );
  if (!round)
    return <p className="text-center text-muted pt-16">Round not found.</p>;

  const total = HOLES.reduce((sum, h) => sum + (holes[h]?.score ?? 0), 0);
  const holesComplete = HOLES.filter((h) => holes[h]?.score > 0).length;
  const allDone = holesComplete === 18;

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
          <span>{holesComplete}/18 holes</span>
          {total > 0 && <span>· {total} strokes</span>}
        </div>
      </div>

      {/* Hole selector */}
      <div className="flex gap-1.5 flex-wrap">
        {HOLES.map((h) => {
          const done = (holes[h]?.score ?? 0) > 0;
          return (
            <button
              key={h}
              onClick={() => setActiveHole(h)}
              className={`w-9 h-9 rounded-lg text-sm font-bold transition-colors ${
                h === activeHole
                  ? "bg-brand text-white"
                  : done
                    ? "bg-green-100 text-green-700"
                    : "bg-card-bg border border-card-border text-muted"
              }`}
            >
              {h}
            </button>
          );
        })}
      </div>

      {/* Active hole card */}
      <HoleCard
        hole={activeHole}
        score={holes[activeHole]?.score ?? 0}
        shots={holes[activeHole]?.shots ?? []}
        players={players}
        holeInfo={holeData[activeHole]}
        onChange={(score, shots) => handleHoleChange(activeHole, score, shots)}
      />

      {/* Save + Next */}
      <div className="flex gap-2">
        <button
          onClick={() => saveHole(activeHole)}
          disabled={!holes[activeHole]?.score || saving === activeHole}
          className="flex-1 h-10 rounded-xl border border-brand text-brand font-semibold text-sm disabled:opacity-40 hover:bg-brand/5 transition-colors"
        >
          {saving === activeHole ? "Saving…" : "Save Hole"}
        </button>
        {activeHole < 18 && (
          <button
            onClick={async () => {
              await saveHole(activeHole);
              setActiveHole((h) => h + 1);
            }}
            disabled={!holes[activeHole]?.score || saving === activeHole}
            className="flex-1 h-10 rounded-xl bg-brand text-white font-semibold text-sm disabled:opacity-40 hover:bg-brand-hover transition-colors"
          >
            Save &amp; Next
          </button>
        )}
      </div>

      {/* Submit */}
      {round.status !== "completed" && (
        <button
          onClick={handleSubmit}
          disabled={!allDone || submitting}
          className="w-full h-11 rounded-xl bg-green-600 hover:bg-green-700 disabled:opacity-40 text-white font-bold text-sm transition-colors"
        >
          {submitting
            ? "Submitting…"
            : allDone
              ? "Submit Round"
              : `${18 - holesComplete} holes remaining`}
        </button>
      )}

      {round.status === "completed" && (
        <div className="text-center text-sm font-semibold text-green-600 py-2">
          Round complete · {total} strokes
        </div>
      )}
    </div>
  );
}
