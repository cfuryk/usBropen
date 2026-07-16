import { useEffect, useState } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate, useParams } from 'react-router-dom'
import { Timestamp } from 'firebase/firestore'
import { useRound } from '@/hooks/useRound'
import { useCourses } from '@/hooks/useCourses'
import { roundService } from '@/services/roundService'
import { userService } from '@/services/userService'
import { eventService } from '@/services/eventService'
import { groupService } from '@/services/groupService'
import { roundFormSchema, RoundFormValues, MatchFormValues } from '@/schemas/roundSchemas'
import { Input, Button, Alert, SelectField, Card, DateInput, Spinner } from '@/components/ui'
import { CourseSelector } from '@/components/course/CourseSelector'
import { MatchForm } from '@/components/round/MatchForm'
import { dateTimeFromFields } from '@/lib/formatters'

export function EditRoundPage() {
  const { roundId } = useParams<{ roundId: string }>()
  const { round, loading } = useRound(roundId!)
  const { courses } = useCourses()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [rules, setRules] = useState('')
  const [previewRules, setPreviewRules] = useState(false)
  const [match, setMatch] = useState<MatchFormValues | null>(null)
  const [roundMembers, setRoundMembers] = useState<{ uid: string; displayName: string; handicap: number | null }[]>([])

  const { register, handleSubmit, watch, control, setValue, reset, formState: { errors, isSubmitting } } =
    useForm<RoundFormValues>({
      resolver: zodResolver(roundFormSchema),
      defaultValues: { roundType: 'STROKE_GROSS', scoringFormat: 'individual', isPrivate: false, date: '', time: '' },
    })

  useEffect(() => {
    if (!round) return
    const d = round.date.toDate()
    const hh = String(d.getHours()).padStart(2, '0')
    const mm = String(d.getMinutes()).padStart(2, '0')
    reset({
      name: round.name,
      courseId: round.courseId,
      teeId: round.teeId,
      date: round.date.toDate().toISOString().slice(0, 10),
      time: `${hh}:${mm}`,
      roundType: round.roundType,
      scoringFormat: round.scoringFormat,
      isPrivate: round.isPrivate,
    })
    setRules(round.rules ?? '')
    setMatch(round.match
      ? {
          teamFormat: round.match.teamFormat,
          scoring: round.match.scoring,
          handicapPercent: round.match.handicapPercent,
          matchType: round.match.matchType,
          teamA: round.match.teamA ?? [],
          teamB: round.match.teamB ?? [],
          foursomes: round.match.foursomes ?? [],
        }
      : null
    )
  }, [round, reset])

  // Load member display names + handicaps for team builder.
  // Uses event handicaps when the round belongs to an event, otherwise teeSheetHandicap.
  useEffect(() => {
    if (!round || round.memberIds.length === 0) return
    async function load() {
      const [profiles, event] = await Promise.all([
        Promise.all(round!.memberIds.map((uid) => userService.getProfile(uid))),
        round!.eventId ? eventService.getEvent(round!.eventId) : Promise.resolve(null),
      ])
      const eventHandicaps = event?.handicaps ?? {}
      setRoundMembers(
        profiles
          .filter((p): p is NonNullable<typeof p> => p !== null)
          .map((p) => ({
            uid: p.uid,
            displayName: p.displayName,
            handicap: round!.eventId
              ? (eventHandicaps[p.uid] ?? null)
              : (round!.roundHandicaps?.[p.uid] ?? p.teeSheetHandicap),
          })),
      )
    }
    load()
  }, [round?.memberIds.join(','), round?.eventId])

  const selectedCourseId = watch('courseId')
  const selectedCourse = courses.find((c) => c.courseId === selectedCourseId)
  const teeOptions = selectedCourse?.tees.map((t) => ({ value: t.teeId, label: t.name })) ?? []
  const watchedDate = watch('date')
  const isFuture = !!watchedDate && watchedDate > new Date().toISOString().slice(0, 10)

  async function onSubmit(data: RoundFormValues) {
    if (!round) return
    try {
      setError('')
      const course = courses.find((c) => c.courseId === data.courseId)
      const tee = course?.tees.find((t) => t.teeId === data.teeId)
      await roundService.updateRound(round.roundId, {
        name: data.name,
        courseId: data.courseId,
        courseName: course?.name ?? round.courseName,
        teeId: data.teeId,
        teeName: tee?.name ?? round.teeName,
        ...(tee?.yardage != null ? { teeYardage: tee.yardage } : {}),
        ...(tee?.rating != null ? { teeRating: tee.rating } : {}),
        ...(tee?.slope != null ? { teeSlope: tee.slope } : {}),
        date: Timestamp.fromDate(dateTimeFromFields(data.date, data.time || undefined)),
        roundType: round.roundType,
        isPrivate: data.isPrivate,
        ...(rules.trim() ? { rules: rules.trim() } : { rules: '' }),
        ...(round.wager != null ? { wager: round.wager } : {}),
        ...(match != null ? {
          match: {
            teamFormat: match.teamFormat,
            scoring: match.scoring,
            matchType: match.matchType,
            ...(match.handicapPercent != null ? { handicapPercent: match.handicapPercent } : {}),
            ...(match.teamA != null ? { teamA: match.teamA } : {}),
            ...(match.teamB != null ? { teamB: match.teamB } : {}),
            ...(match.foursomes != null ? { foursomes: match.foursomes } : {}),
          }
        } : {}),
      })
      if (match?.foursomes && match.foursomes.length > 0) {
        await groupService.applyMatchFoursomes(round.roundId, match.foursomes)
      }
      navigate(`/rounds/${round.roundId}`)
    } catch (e) {
      console.error(e)
      setError('Failed to update round. Please try again.')
    }
  }

  if (loading) {
    return <div className="flex justify-center py-12"><Spinner /></div>
  }

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-xl font-bold text-brand">Edit Round</h2>
      <Card className="p-4">
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
          {error && <Alert message={error} />}
          <Input label="Round Name" {...register('name')} error={errors.name?.message} />
          <Controller
            name="courseId"
            control={control}
            render={({ field }) => (
              <CourseSelector
                value={field.value ?? ''}
                onChange={field.onChange}
                onImport={(_courseId, teeIds) => {
                  if (teeIds.length === 1) setValue('teeId', teeIds[0], { shouldValidate: true })
                }}
                error={errors.courseId?.message}
              />
            )}
          />
          {selectedCourse && (
            <Controller
              name="teeId"
              control={control}
              render={({ field }) => (
                <SelectField
                  label="Tee"
                  options={teeOptions}
                  placeholder="Select tees"
                  error={errors.teeId?.message}
                  {...field}
                />
              )}
            />
          )}
          <Controller
            name="date"
            control={control}
            render={({ field }) => (
              <DateInput
                label="Date"
                value={field.value}
                onChange={field.onChange}
                error={errors.date?.message}
              />
            )}
          />
          {isFuture && (
            <div className="flex flex-col gap-1">
              <label className="text-sm font-medium text-brand">Tee Time</label>
              <input
                type="time"
                {...register('time')}
                className="w-full rounded-lg border border-card-border bg-card-bg px-3 py-2 text-sm text-brand focus:outline-none focus:border-brand"
              />
            </div>
          )}
          <label className="flex items-center gap-2 text-sm text-brand">
            <input type="checkbox" {...register('isPrivate')} className="rounded" />
            Private round (only visible to invited players)
          </label>
          {round?.scoringFormat === 'scramble' ? (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-brand/10 border border-brand/30">
              <span className="text-xs font-semibold text-brand uppercase tracking-wide">Scramble · Gross</span>
              <span className="text-xs text-muted">(scoring format cannot be changed after creation)</span>
            </div>
          ) : (
            <MatchForm value={match} onChange={setMatch} roundMembers={roundMembers} />
          )}
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-brand">Pre-Round Rules / Announcements</label>
            <textarea
              value={rules}
              onChange={(e) => setRules(e.target.value)}
              placeholder={"Each line becomes a separate rule item shown to players before scoring.\ne.g.\nNo mulligans\nReady golf in effect\nHandicaps are stroke index based"}
              rows={5}
              className="w-full rounded-lg border border-card-border bg-card-bg px-3 py-2 text-sm text-brand focus:outline-none focus:border-brand resize-none"
            />
            <div className="flex items-center justify-between">
              <p className="text-xs text-muted">Leave blank to show no rules modal.</p>
              {rules.trim() && (
                <button
                  type="button"
                  onClick={() => setPreviewRules(true)}
                  className="text-xs text-brand hover:underline"
                >
                  Preview
                </button>
              )}
            </div>
          </div>
          {previewRules && (() => {
            const items = rules.trim().split('\n').filter((l) => l.trim())
            return (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
                <div className="w-full max-w-lg bg-white border border-card-border rounded-2xl flex flex-col overflow-hidden max-h-[85vh]">
                  <div className="bg-brand px-5 py-4 shrink-0">
                    <p className="text-xs text-white/60 uppercase tracking-widest font-semibold mb-0.5">Preview</p>
                    <h2 className="text-xl font-extrabold text-white">Pre-Round Rules</h2>
                  </div>
                  <div className="overflow-y-auto px-5 py-4 flex flex-col gap-3">
                    {items.map((rule, i) => (
                      <div key={i} className="flex items-start gap-3">
                        <span className="w-6 h-6 rounded-full bg-brand text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">{i + 1}</span>
                        <p className="text-sm text-brand leading-relaxed">{rule.trim()}</p>
                      </div>
                    ))}
                  </div>
                  <div className="px-5 py-4 border-t border-card-border shrink-0">
                    <button
                      type="button"
                      onClick={() => setPreviewRules(false)}
                      className="w-full h-11 rounded-xl bg-brand hover:bg-brand-hover text-white font-bold text-sm transition-colors"
                    >
                      Close Preview
                    </button>
                  </div>
                </div>
              </div>
            )
          })()}
          <div className="flex gap-2 mt-2">
            <Button type="submit" loading={isSubmitting} className="flex-1">
              Save Changes
            </Button>
            <Button type="button" variant="secondary" onClick={() => navigate(`/rounds/${roundId}`)} className="flex-1">
              Cancel
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
