import { useEffect, useState } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate, useParams } from 'react-router-dom'
import { Timestamp } from 'firebase/firestore'
import { createPortal } from 'react-dom'
import { useRound } from '@/hooks/useRound'
import { useCourses } from '@/hooks/useCourses'
import { roundService } from '@/services/roundService'
import { userService } from '@/services/userService'
import { eventService } from '@/services/eventService'
import { groupService } from '@/services/groupService'
import { roundFormSchema, RoundFormValues, MatchFormValues } from '@/schemas/roundSchemas'
import { Spinner, SelectListInput } from '@/components/ui'
import { CourseSelector } from '@/components/course/CourseSelector'
import { MatchForm } from '@/components/round/MatchForm'
import { dateTimeFromFields } from '@/lib/formatters'
import { List, ListInput, ListItem, Toggle, Button } from 'konsta/react'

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
  const isPrivate = watch('isPrivate')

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
    <form className="flex flex-col gap-3 pb-8">
      {error && <p className="text-sm text-red-500 px-4">{error}</p>}

      <List insetIos strongIos outline>
        <ListInput
          outline
          label="Round Name"
          type="text"
          placeholder="Round Name"
          info={errors.name?.message}
          {...register('name')}
        />

        <Controller
          name="courseId"
          control={control}
          render={({ field }) => (
            <CourseSelector
              standalone={false}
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
              <SelectListInput
                label="Tee"
                options={teeOptions}
                placeholder="Select tees"
                value={field.value ?? ''}
                onChange={field.onChange}
                info={errors.teeId?.message}
              />
            )}
          />
        )}

        <ListInput
          outline
          label="Date"
          type="date"
          info={errors.date?.message}
          {...register('date')}
        />

        {isFuture && (
          <ListInput
            outline
            label="Tee Time"
            type="time"
            {...register('time')}
          />
        )}

        <ListItem
          title={<span className="text-sm">Private round</span>}
          subtitle={<span className="text-xs opacity-50">Only visible to invited players</span>}
          after={
            <Toggle
              checked={!!isPrivate}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setValue('isPrivate', e.target.checked)
              }
            />
          }
        />
      </List>

      {round?.scoringFormat === 'scramble' ? (
        <div className="mx-4 flex items-center gap-2 px-3 py-2 rounded-lg bg-white/5 border border-white/10">
          <span className="text-xs font-semibold text-white/70 uppercase tracking-wide">Scramble · Gross</span>
          <span className="text-xs text-white/40">(scoring format cannot be changed after creation)</span>
        </div>
      ) : (
        <MatchForm value={match} onChange={setMatch} roundMembers={roundMembers} />
      )}

      <div className="mx-4 flex flex-col gap-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-white/50 px-1">Pre-Round Rules / Announcements</p>
        <textarea
          value={rules}
          onChange={(e) => setRules(e.target.value)}
          placeholder={"Each line becomes a separate rule item shown to players before scoring.\ne.g.\nNo mulligans\nReady golf in effect\nHandicaps are stroke index based"}
          rows={5}
          className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-white/30 focus:outline-none resize-none"
        />
        <div className="flex items-center justify-between px-1">
          <p className="text-xs text-white/40">Leave blank to show no rules modal.</p>
          {rules.trim() && (
            <button
              type="button"
              onClick={() => setPreviewRules(true)}
              className="text-xs text-primary hover:underline"
            >
              Preview
            </button>
          )}
        </div>
      </div>

      <div className="px-4 flex gap-2 mt-1">
        <Button rounded disabled={isSubmitting} onClick={handleSubmit(onSubmit)} className="flex-1">
          {isSubmitting ? 'Saving…' : 'Save Changes'}
        </Button>
        <Button rounded outline onClick={() => navigate(`/rounds/${roundId}`)} className="flex-1">
          Cancel
        </Button>
      </div>

      {createPortal(
        previewRules ? (() => {
          const items = rules.trim().split('\n').filter((l) => l.trim())
          return (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
              <div className="w-full max-w-lg bg-[#1c1c1e] border border-white/10 rounded-2xl flex flex-col overflow-hidden max-h-[85vh]">
                <div className="px-5 py-4 border-b border-white/10 shrink-0">
                  <p className="text-xs text-white/50 uppercase tracking-widest font-semibold mb-0.5">Preview</p>
                  <h2 className="text-xl font-extrabold text-white">Pre-Round Rules</h2>
                </div>
                <div className="overflow-y-auto px-5 py-4 flex flex-col gap-3">
                  {items.map((rule, i) => (
                    <div key={i} className="flex items-start gap-3">
                      <span className="w-6 h-6 rounded-full bg-primary text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">{i + 1}</span>
                      <p className="text-sm text-white leading-relaxed">{rule.trim()}</p>
                    </div>
                  ))}
                </div>
                <div className="px-5 py-4 border-t border-white/10 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPreviewRules(false)}
                    className="w-full h-11 rounded-xl bg-primary text-white font-bold text-sm"
                  >
                    Close Preview
                  </button>
                </div>
              </div>
            </div>
          )
        })() : null,
        document.getElementById('root')!,
      )}
    </form>
  )
}
