import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { useCourses } from '@/hooks/useCourses'
import { scrambleService } from '@/services/scrambleService'
import { CourseSelector } from '@/components/course/CourseSelector'
import type { ScramblePlayer } from '@/types/scramble'
import { Spinner, SelectField } from '@/components/ui'

export function ScrambleRoundSetupPage() {
  const { currentUser } = useAuth()
  const { courses } = useCourses()
  const navigate = useNavigate()

  const [courseId, setCourseId] = useState('')
  const [teeId, setTeeId] = useState('')
  const [players, setPlayers] = useState<ScramblePlayer[]>([])
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [newName, setNewName] = useState('')
  const [addingNew, setAddingNew] = useState(false)
  const [saving, setSaving] = useState(false)
  const [loadingPlayers, setLoadingPlayers] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    scrambleService.listPlayers().then((p) => {
      setPlayers(p)
      setLoadingPlayers(false)
    })
  }, [])

  const selectedCourse = courses.find((c) => c.courseId === courseId)
  const teeOptions = selectedCourse?.tees.map((t) => ({ value: t.teeId, label: `${t.name} (Par ${t.par})` })) ?? []

  // Auto-select tee when only one exists
  useEffect(() => {
    if (selectedCourse?.tees.length === 1) setTeeId(selectedCourse.tees[0].teeId)
    else setTeeId('')
  }, [courseId])

  function togglePlayer(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  async function handleAddPlayer() {
    if (!newName.trim() || !currentUser) return
    setAddingNew(true)
    const player = await scrambleService.createPlayer(newName.trim(), currentUser.uid)
    setPlayers((prev) => [...prev, player].sort((a, b) => a.name.localeCompare(b.name)))
    setSelectedIds((prev) => [...prev, player.playerId])
    setNewName('')
    setAddingNew(false)
  }

  async function handleStart() {
    if (!courseId || selectedIds.length === 0 || !currentUser) return
    setError('')
    if (selectedIds.length < 2) { setError('Select at least 2 players.'); return }
    setSaving(true)
    const tee = selectedCourse?.tees.find((t) => t.teeId === teeId)
    const coursePar = tee?.par ?? null
    const roundId = await scrambleService.createRound(courseId, selectedCourse?.name ?? '', coursePar, teeId || null, selectedIds, currentUser.uid)
    navigate(`/scramble/${roundId}`)
  }

  return (
    <div className="flex flex-col gap-4 pb-4">
      <h1 className="text-xl font-bold text-brand">New Scramble Round</h1>

      <CourseSelector value={courseId} onChange={setCourseId} />

      {selectedCourse && teeOptions.length > 1 && (
        <SelectField
          label="Tee"
          options={teeOptions}
          placeholder="Select tees"
          value={teeId}
          onChange={(v) => setTeeId(v)}
        />
      )}

      <div className="bg-card-bg border border-card-border rounded-xl overflow-hidden">
        <div className="bg-brand px-4 py-2.5">
          <h3 className="text-xs font-bold uppercase tracking-widest text-white/80">Select Players</h3>
        </div>
        {loadingPlayers ? (
          <div className="flex justify-center py-6"><Spinner /></div>
        ) : (
          <div className="divide-y divide-card-border">
            {players.map((p) => (
              <button
                key={p.playerId}
                onClick={() => togglePlayer(p.playerId)}
                className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-brand/5 transition-colors"
              >
                <div className={`w-5 h-5 rounded border-2 flex items-center justify-center shrink-0 transition-colors ${
                  selectedIds.includes(p.playerId) ? 'bg-brand border-brand' : 'border-card-border'
                }`}>
                  {selectedIds.includes(p.playerId) && (
                    <svg className="w-3 h-3 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3}>
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  )}
                </div>
                <span className="text-sm text-brand">{p.name}</span>
              </button>
            ))}
            <div className="px-4 py-3 flex items-center gap-2">
              <input
                type="text"
                placeholder="Add new player…"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddPlayer()}
                className="flex-1 text-sm bg-transparent text-brand placeholder-muted focus:outline-none border-b border-card-border pb-0.5"
              />
              <button
                onClick={handleAddPlayer}
                disabled={!newName.trim() || addingNew}
                className="text-xs font-semibold text-brand disabled:opacity-40 hover:text-brand-hover transition-colors"
              >
                {addingNew ? '…' : '+ Add'}
              </button>
            </div>
          </div>
        )}
      </div>

      {error && <p className="text-sm text-red-500 text-center">{error}</p>}

      <button
        onClick={handleStart}
        disabled={!courseId || selectedIds.length < 2 || saving}
        className="flex items-center justify-center w-full bg-brand hover:bg-brand-hover disabled:opacity-40 text-white h-11 rounded-xl font-bold transition-colors text-sm"
      >
        {saving ? 'Starting…' : `Start Round (${selectedIds.length} players)`}
      </button>
    </div>
  )
}
