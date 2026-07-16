import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { scrambleService } from "@/services/scrambleService";
import { courseService } from "@/services/courseService";
import type { Course } from "@/types";
import type { ScrambleRound } from "@/types/scramble";
import { Spinner, Button } from "@/components/ui";
import { formatDate } from "@/lib/formatters";

export function AdminScrambleBackfillPage() {
  const navigate = useNavigate();
  const [rounds, setRounds] = useState<ScrambleRound[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [selections, setSelections] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<Record<string, boolean>>({});

  useEffect(() => {
    Promise.all([
      scrambleService.listRounds(),
      courseService.listCourses(),
    ]).then(([r, c]) => {
      setRounds(
        r.filter((round) => round.status === "completed" && !round.teeId),
      );
      setCourses(c);
      setLoading(false);
    });
  }, []);

  async function handleSave(roundId: string) {
    const teeId = selections[roundId];
    if (!teeId) return;
    setSaving((p) => ({ ...p, [roundId]: true }));
    await scrambleService.backfillTeeId(roundId, teeId);
    setSaving((p) => ({ ...p, [roundId]: false }));
    setRounds((prev) => prev.filter((r) => r.roundId !== roundId));
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate("/admin")}
          className="text-muted hover:text-brand transition-colors"
        >
          <svg
            className="w-5 h-5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
          >
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </button>
        <h1 className="text-xl font-bold text-brand">Scramble Tee Backfill</h1>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      ) : rounds.length === 0 ? (
        <div className="bg-card-bg border border-card-border rounded-xl px-4 py-8 text-center">
          <p className="text-sm font-semibold text-brand">All done!</p>
          <p className="text-sm text-muted mt-1">
            All completed rounds have a tee assigned.
          </p>
        </div>
      ) : (
        <>
          <p className="text-sm text-muted">
            {rounds.length} round{rounds.length !== 1 ? "s" : ""} need a tee
            assigned.
          </p>
          <div className="bg-card-bg border border-card-border rounded-xl overflow-hidden">
            <div className="divide-y divide-card-border">
              {rounds.map((r) => {
                const course = courses.find((c) => c.courseId === r.courseId);
                const teeOptions = course?.tees ?? [];
                return (
                  <div
                    key={r.roundId}
                    className="px-4 py-3 flex flex-col gap-2"
                  >
                    <div>
                      <p className="text-sm font-semibold text-brand">
                        {r.courseName}
                      </p>
                      <p className="text-xs text-muted">{formatDate(r.date)}</p>
                    </div>
                    {teeOptions.length === 0 ? (
                      <p className="text-xs text-muted italic">
                        No tees found for this course.
                      </p>
                    ) : (
                      <div className="flex items-center gap-2">
                        <select
                          value={selections[r.roundId] ?? ""}
                          onChange={(e) =>
                            setSelections((p) => ({
                              ...p,
                              [r.roundId]: e.target.value,
                            }))
                          }
                          className="flex-1 text-sm text-brand bg-white border border-card-border rounded-lg px-3 py-1.5 focus:outline-none focus:border-brand"
                        >
                          <option value="">- Select tee -</option>
                          {teeOptions.map((t) => (
                            <option key={t.teeId} value={t.teeId}>
                              {t.name} (Par {t.par})
                            </option>
                          ))}
                        </select>
                        <Button
                          size="sm"
                          onClick={() => handleSave(r.roundId)}
                          disabled={!selections[r.roundId] || saving[r.roundId]}
                        >
                          {saving[r.roundId] ? "…" : "Save"}
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
