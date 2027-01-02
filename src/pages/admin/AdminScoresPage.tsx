import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { golferScoreService } from "@/services/golferScoreService";
import { Spinner, SectionLabel } from "@/components/ui";
import { formatDate, formatHandicap } from "@/lib/formatters";
import type { GolferScore } from "@/types";
import { List, ListInput, ListItem, Button } from "konsta/react";

export function AdminScoresPage() {
  const navigate = useNavigate();
  const [scores, setScores] = useState<GolferScore[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterName, setFilterName] = useState("");
  const [filterCourse, setFilterCourse] = useState("");
  const [filterDate, setFilterDate] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editGross, setEditGross] = useState("");
  const [editNet, setEditNet] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    return golferScoreService.onAllScoresSnapshot((s) => {
      setScores(s);
      setLoading(false);
    });
  }, []);

  const filtered = useMemo(() => {
    return scores.filter((s) => {
      if (filterName && !s.golferName.toLowerCase().includes(filterName.toLowerCase())) return false;
      if (filterCourse && !s.courseName.toLowerCase().includes(filterCourse.toLowerCase())) return false;
      if (filterDate) {
        const scoreDate = s.date.toDate().toISOString().slice(0, 10);
        if (scoreDate !== filterDate) return false;
      }
      return true;
    });
  }, [scores, filterName, filterCourse, filterDate]);

  function startEdit(s: GolferScore) {
    setEditingId(s.scoreId);
    setEditGross(String(s.grossScore));
    setEditNet(s.netScore != null ? String(s.netScore) : "");
  }

  async function handleSave(s: GolferScore) {
    const gross = parseInt(editGross);
    if (isNaN(gross)) return;
    const net = editNet !== "" ? parseInt(editNet) : null;
    setSaving(true);
    await golferScoreService.updateScore(s.scoreId, { grossScore: gross, netScore: net });
    setSaving(false);
    setEditingId(null);
  }

  const hasFilters = filterName || filterCourse || filterDate;

  return (
    <div className="flex flex-col gap-4">
      <Button rounded onClick={() => navigate("/admin")}>Back</Button>

      {/* Filters */}
      <div>
        <SectionLabel className="mb-1">Filters</SectionLabel>
        <List insetIos strongIos>
          <ListInput
            outline label="Golfer name" type="text"
            value={filterName}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFilterName(e.target.value)}
          />
          <ListInput
            outline label="Course name" type="text"
            value={filterCourse}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFilterCourse(e.target.value)}
          />
          <ListInput
            outline label="Date" type="date"
            value={filterDate}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFilterDate(e.target.value)}
          />
        </List>
        {hasFilters && (
          <button
            className="text-xs text-blue-500 w-full text-center mt-1"
            onClick={() => { setFilterName(""); setFilterCourse(""); setFilterDate(""); }}
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Scores */}
      {loading ? (
        <div className="flex justify-center py-8"><Spinner /></div>
      ) : filtered.length === 0 ? (
        <p className="text-xs ios:text-white/40 text-center py-6">No scores found.</p>
      ) : (
        <div>
          <SectionLabel className="mb-1">{filtered.length} Score{filtered.length !== 1 ? 's' : ''}</SectionLabel>
          <List insetIos strongIos>
            {filtered.map((s) => (
              <ListItem
                  key={s.scoreId}
                  title={
                    <div className="flex flex-col gap-0.5 py-0.5">
                      <p className="text-sm font-semibold truncate">{s.golferName}</p>
                      <p className="text-xs ios:text-white/50 truncate">{s.courseName}</p>
                      <p className="text-xs ios:text-white/50">{formatDate(s.date)}</p>
                      <p className="text-xs ios:text-white/50">{s.teeName}</p>
                      <p className="text-xs ios:text-white/50">{s.source === 'simple' ? 'Simple' : 'Full Round'}</p>
                    </div>
                  }
                  after={
                    editingId === s.scoreId ? (
                      <div className="flex flex-col gap-1.5 items-end self-stretch justify-between">
                        <div className="flex flex-col gap-1.5 items-end">
                          <div className="flex items-center gap-2">
                            <span className="text-xs ios:text-white/50">Gross</span>
                            <input type="number" value={editGross}
                              onChange={(e) => setEditGross(e.target.value)}
                              className="w-16 text-sm text-right ios:text-white bg-transparent border-b border-white/30 pb-0.5 focus:outline-none"
                            />
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs ios:text-white/50">Net</span>
                            <input type="number" value={editNet} placeholder="—"
                              onChange={(e) => setEditNet(e.target.value)}
                              className="w-16 text-sm text-right ios:text-white bg-transparent border-b border-white/30 pb-0.5 focus:outline-none"
                            />
                          </div>
                        </div>
                        <div className="flex gap-3">
                          <button type="button" onClick={() => handleSave(s)} disabled={saving}
                            className="text-xs font-semibold text-blue-500 disabled:opacity-50">
                            {saving ? '…' : 'Save'}
                          </button>
                          <button type="button" onClick={() => setEditingId(null)}
                            className="text-xs ios:text-white/40">
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col items-end self-stretch justify-between py-0.5">
                        <div className="flex flex-col items-end gap-0.5">
                          <span className="text-2xl font-bold">{s.grossScore}</span>
                          {s.netScore != null && <span className="text-xs ios:text-white/50">Net {s.netScore}</span>}
                          <span className="text-xs ios:text-white/50">Diff {formatHandicap(s.differential)}</span>
                        </div>
                        <button type="button" onClick={() => startEdit(s)}
                          className="text-xs text-blue-500">
                          Edit
                        </button>
                      </div>
                    )
                  }
                />
            ))}
          </List>
        </div>
      )}
    </div>
  );
}
