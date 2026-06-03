<<<<<<< HEAD
import { useEffect, useState } from 'react'
=======
import { useEffect } from 'react'
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate, useParams } from 'react-router-dom'
import { Timestamp } from 'firebase/firestore'
import { useRound } from '@/hooks/useRound'
import { useCourses } from '@/hooks/useCourses'
import { roundService } from '@/services/roundService'
<<<<<<< HEAD
import { userService } from '@/services/userService'
import { eventService } from '@/services/eventService'
import { groupService } from '@/services/groupService'
import { roundFormSchema, RoundFormValues, MatchFormValues } from '@/schemas/roundSchemas'
import { Input, Button, Alert, SelectField, Card, DateInput, Spinner } from '@/components/ui'
import { CourseSelector } from '@/components/course/CourseSelector'
import { MatchForm } from '@/components/round/MatchForm'
import { dateTimeFromFields } from '@/lib/formatters'
=======
import { roundFormSchema, RoundFormValues } from '@/schemas/roundSchemas'
import { Input, Button, Alert, SelectField, Card, DateInput, Spinner } from '@/components/ui'
import { CourseSelector } from '@/components/course/CourseSelector'
import { localDateFromString } from '@/lib/formatters'
import { useState } from 'react'

const roundTypeOptions = [
  { value: 'STROKE_GROSS', label: 'Stroke Play (Gross)' },
  { value: 'STROKE_NET', label: 'Stroke Play (Net)' },
  { value: 'BEST_BALL_GROSS', label: 'Best Ball (Gross) - 2v2' },
  { value: 'BEST_BALL_NET', label: 'Best Ball (Net) - 2v2' },
]
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df

export function EditRoundPage() {
  const { roundId } = useParams<{ roundId: string }>()
  const { round, loading } = useRound(roundId!)
  const { courses } = useCourses()
  const navigate = useNavigate()
  const [error, setError] = useState('')
<<<<<<< HEAD
  const [match, setMatch] = useState<MatchFormValues | null>(null)
  const [roundMembers, setRoundMembers] = useState<{ uid: string; displayName: string; handicap: number | null }[]>([])
=======
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df

  const { register, handleSubmit, watch, control, setValue, reset, formState: { errors, isSubmitting } } =
    useForm<RoundFormValues>({
      resolver: zodResolver(roundFormSchema),
<<<<<<< HEAD
      defaultValues: { roundType: 'STROKE_GROSS', scoringFormat: 'individual', isPrivate: false, date: '', time: '' },
=======
      defaultValues: { roundType: 'STROKE_GROSS', isPrivate: false, date: '' },
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
    })

  useEffect(() => {
    if (!round) return
<<<<<<< HEAD
    const d = round.date.toDate()
    const hh = String(d.getHours()).padStart(2, '0')
    const mm = String(d.getMinutes()).padStart(2, '0')
=======
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
    reset({
      name: round.name,
      courseId: round.courseId,
      teeId: round.teeId,
      date: round.date.toDate().toISOString().slice(0, 10),
<<<<<<< HEAD
      time: `${hh}:${mm}`,
      roundType: round.roundType,
      scoringFormat: round.scoringFormat,
      isPrivate: round.isPrivate,
    })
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
              : p.teeSheetHandicap,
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
=======
      roundType: round.roundType,
      isPrivate: round.isPrivate,
      wager: round.wager ?? undefined,
    })
  }, [round, reset])

  const selectedCourseId = watch('courseId')
  const selectedCourse = courses.find((c) => c.courseId === selectedCourseId)
  const teeOptions = selectedCourse?.tees.map((t) => ({ value: t.teeId, label: t.name })) ?? []
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df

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
<<<<<<< HEAD
        ...(tee?.yardage != null ? { teeYardage: tee.yardage } : {}),
        ...(tee?.rating != null ? { teeRating: tee.rating } : {}),
        ...(tee?.slope != null ? { teeSlope: tee.slope } : {}),
        date: Timestamp.fromDate(dateTimeFromFields(data.date, data.time || undefined)),
        roundType: round.roundType,
        isPrivate: data.isPrivate,
        ...(round.wager != null ? { wager: round.wager } : {}),
        ...(match != null ? { match } : {}),
      })
      if (match?.foursomes && match.foursomes.length > 0) {
        await groupService.applyMatchFoursomes(round.roundId, match.foursomes)
      }
      navigate(`/rounds/${round.roundId}`)
    } catch (e) {
      console.error(e)
=======
        date: Timestamp.fromDate(localDateFromString(data.date)),
        roundType: data.roundType,
        isPrivate: data.isPrivate,
        wager: data.wager && data.wager > 0 ? data.wager : undefined,
      })
      navigate(`/rounds/${round.roundId}`)
    } catch {
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
      setError('Failed to update round. Please try again.')
    }
  }

  if (loading) {
    return <div className="flex justify-center py-12"><Spinner /></div>
  }

  return (
    <div className="flex flex-col gap-4">
<<<<<<< HEAD
      <h2 className="text-xl font-bold text-brand">Edit Round</h2>
=======
      <h2 className="text-xl font-bold text-white">Edit Round</h2>
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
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
<<<<<<< HEAD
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
=======
          <Controller
            name="roundType"
            control={control}
            render={({ field }) => (
              <SelectField label="Round Type" options={roundTypeOptions} error={errors.roundType?.message} {...field} />
            )}
          />
          <label className="flex items-center gap-2 text-sm text-gray-300">
            <input type="checkbox" {...register('isPrivate')} className="rounded" />
            Private round (only visible to invited players)
          </label>
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-gray-300">Wager per Person (optional)</label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">$</span>
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="0.00"
                {...register('wager')}
                className="w-full bg-gray-700 border border-gray-600 rounded-lg pl-7 pr-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <p className="text-xs text-gray-500">Each player antes in. Winner(s) split the pot.</p>
          </div>
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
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
