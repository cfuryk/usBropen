import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { scrambleService } from "@/services/scrambleService";
import { courseService } from "@/services/courseService";
import type { Course } from "@/types";
import type { ScrambleRound } from "@/types/scramble";
import { Spinner, SectionLabel } from "@/components/ui";
import { SelectListInput } from "@/components/ui/SelectListInput";
import { formatDate } from "@/lib/formatters";
import { Button, List, ListItem } from "konsta/react";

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
      <Button rounded onClick={() => navigate("/admin")}>Back</Button>

      {loading ? (
        <Spinner />
      ) : rounds.length === 0 ? (
        <List insetIos strongIos>
          <ListItem
            title="All done!"
            subtitle="All completed rounds have a tee assigned."
          />
        </List>
      ) : (
        <>
          <SectionLabel>{rounds.length} round{rounds.length !== 1 ? "s" : ""} need a tee assigned</SectionLabel>
          <List insetIos strongIos>
            {rounds.map((r) => {
              const course = courses.find((c) => c.courseId === r.courseId);
              const teeOptions = (course?.tees ?? []).map((t) => ({
                value: t.teeId,
                label: `${t.name} (Par ${t.par})`,
              }));
              return (
                <ListItem
                  key={r.roundId}
                  title={<span className="text-sm font-semibold">{r.courseName}</span>}
                  subtitle={<span className="text-xs ios:text-white/50">{formatDate(r.date)}</span>}
                  footer={
                    teeOptions.length === 0 ? (
                      <span className="text-xs ios:text-white/40 italic">No tees found for this course.</span>
                    ) : (
                      <div className="flex items-end gap-2 pt-1">
                        <div className="flex-1">
                          <SelectListInput
                            label="Tee"
                            options={teeOptions}
                            value={selections[r.roundId] ?? ""}
                            placeholder="Select tee"
                            onChange={(v) => setSelections((p) => ({ ...p, [r.roundId]: v }))}
                          />
                        </div>
                        <Button
                          small
                          rounded
                          onClick={() => handleSave(r.roundId)}
                          disabled={!selections[r.roundId] || saving[r.roundId]}
                        >
                          {saving[r.roundId] ? "…" : "Save"}
                        </Button>
                      </div>
                    )
                  }
                />
              );
            })}
          </List>
        </>
      )}
    </div>
  );
}
