import { useState } from "react";
import { createPortal } from "react-dom";
import { useAuth } from "@/hooks/useAuth";
import { useCourses } from "@/hooks/useCourses";
import { courseService } from "@/services/courseService";
import { golfCourseApiService, type ApiCourse, type ApiTee } from "@/services/golfCourseApiService";
import { apiTeeToTee, displayCourseName } from "@/lib/courseApiMapper";
import { CourseSearchBox } from "./CourseSearchBox";
import { ApiTeeSelector } from "./ApiTeeSelector";
import { Spinner, SelectListInput } from "@/components/ui";
import { List, Button } from "konsta/react";

const IMPORT_SENTINEL = "__import__";
const TRUNCATE_MAX = 38;

function truncate(str: string) {
  return str.length > TRUNCATE_MAX ? str.slice(0, TRUNCATE_MAX - 1) + "…" : str;
}

interface Props {
  value: string;
  onChange: (courseId: string) => void;
  onImport?: (courseId: string, teeIds: string[]) => void;
  error?: string;
  label?: string;
  /** true (default): wraps in its own List card. false: renders bare for use inside a parent List. */
  standalone?: boolean;
}

type ImportStep = "search" | "loading" | "select-tees" | "saving";

export function CourseSelector({
  value,
  onChange,
  onImport,
  error,
  label = "Course",
  standalone = true,
}: Props) {
  const { currentUser } = useAuth();
  const { courses } = useCourses();
  const [importOpen, setImportOpen] = useState(false);
  const [importStep, setImportStep] = useState<ImportStep>("search");
  const [apiCourse, setApiCourse] = useState<ApiCourse | null>(null);
  const [selectedTees, setSelectedTees] = useState<ApiTee[]>([]);
  const [importError, setImportError] = useState("");

  async function handleApiCourseSelect(course: ApiCourse) {
    setImportStep("loading");
    setImportError("");
    const full = await golfCourseApiService.getCourse(course.id);
    if (!full) {
      setImportError("Failed to load course details. Please try again.");
      setImportStep("search");
      return;
    }
    setApiCourse(full);
    setSelectedTees([]);
    setImportStep("select-tees");
  }

  function toggleTee(tee: ApiTee) {
    setSelectedTees((prev) => {
      const exists = prev.some(
        (t) => t.tee_name === tee.tee_name && t.course_rating === tee.course_rating,
      );
      return exists
        ? prev.filter(
            (t) => !(t.tee_name === tee.tee_name && t.course_rating === tee.course_rating),
          )
        : [...prev, tee];
    });
  }

  async function handleImport() {
    if (!currentUser || !apiCourse || selectedTees.length === 0) return;
    setImportStep("saving");
    setImportError("");
    try {
      const tees = selectedTees.map(apiTeeToTee);
      const name = displayCourseName(apiCourse);
      const { courseId, teeIds } = await courseService.createCourseWithTees(name, tees, currentUser.uid, apiCourse.id);
      onChange(courseId);
      onImport?.(courseId, teeIds);
      closeImport();
    } catch {
      setImportError("Failed to save course. Please try again.");
      setImportStep("select-tees");
    }
  }

  function closeImport() {
    setImportOpen(false);
    setImportStep("search");
    setApiCourse(null);
    setSelectedTees([]);
    setImportError("");
  }

  const sortedCourses = [...courses]
    .sort((a, b) => (a.name ?? "").localeCompare(b.name ?? ""))
    .filter((c, i, arr) => arr.findIndex((x) => x.name === c.name) === i);

  const options = [
    ...sortedCourses.map((c) => ({ value: c.courseId, label: truncate(c.name) })),
    { value: IMPORT_SENTINEL, label: "+ Course not listed? Search & add it" },
  ];

  function handleChange(val: string) {
    if (val === IMPORT_SENTINEL) {
      setImportOpen(true);
    } else {
      onChange(val);
    }
  }

  const importSheet = createPortal(
    importOpen ? (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
        <div className="w-full max-w-lg bg-[#1c1c1e] border border-white/10 rounded-2xl flex flex-col overflow-hidden max-h-[85vh]">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 shrink-0">
            <div className="w-14">
              {importStep === "select-tees" && (
                <button
                  className="text-sm text-blue-400 font-medium"
                  onClick={() => { setImportStep("search"); setApiCourse(null); setSelectedTees([]); }}
                >
                  ← Back
                </button>
              )}
            </div>
            <span className="text-sm font-semibold text-white">Add Course</span>
            <div className="w-14 text-right">
              <button className="text-sm text-blue-400 font-medium" onClick={closeImport}>
                Done
              </button>
            </div>
          </div>

          {/* Content */}
          <div className="overflow-y-auto p-4 flex flex-col gap-3">
            {importError && <p className="text-sm text-red-500">{importError}</p>}

            {importStep === "search" && (
              <CourseSearchBox onSelect={handleApiCourseSelect} />
            )}

            {importStep === "loading" && (
              <div className="flex items-center justify-center gap-3 py-8">
                <Spinner size="sm" />
                <p className="text-sm opacity-60">Loading course details…</p>
              </div>
            )}

            {importStep === "select-tees" && apiCourse && (
              <>
                <ApiTeeSelector
                  course={apiCourse}
                  selectedTees={selectedTees}
                  onToggle={toggleTee}
                />
                <div className="flex gap-2 pt-1">
                  <Button
                    small outline rounded
                    onClick={() => { setImportStep("search"); setApiCourse(null); }}
                    className="flex-1"
                  >
                    Back
                  </Button>
                  <Button
                    small rounded
                    disabled={selectedTees.length === 0}
                    onClick={handleImport}
                    className="flex-1"
                  >
                    Save &amp; Select
                  </Button>
                </div>
              </>
            )}

            {importStep === "saving" && (
              <div className="flex items-center justify-center gap-3 py-8">
                <Spinner size="sm" />
                <p className="text-sm opacity-60">Saving course…</p>
              </div>
            )}
          </div>
        </div>
      </div>
    ) : null,
    document.getElementById("root")!,
  );

  const field = (
    <SelectListInput
      label={label}
      options={options}
      value={value || ""}
      onChange={handleChange}
      placeholder="Select a course"
      info={error}
    />
  );

  if (standalone) {
    return (
      <>
        <List insetIos strongIos>{field}</List>
        {importSheet}
      </>
    );
  }

  return (
    <>
      {field}
      {importSheet}
    </>
  );
}
