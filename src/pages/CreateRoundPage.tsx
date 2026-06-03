import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
<<<<<<< HEAD
import { useNavigate, useSearchParams } from 'react-router-dom'
=======
import { useNavigate } from 'react-router-dom'
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
import { useAuth } from '@/hooks/useAuth'
import { useCourses } from '@/hooks/useCourses'
import { roundService } from '@/services/roundService'
import { groupService } from '@/services/groupService'
<<<<<<< HEAD
import { eventService } from '@/services/eventService'
import { roundFormSchema, RoundFormValues, MatchFormValues } from '@/schemas/roundSchemas'
import { Input, Button, Alert, SelectField, Card, DateInput } from '@/components/ui'
import { CourseSelector } from '@/components/course/CourseSelector'
import { MatchForm } from '@/components/round/MatchForm'
=======
import { roundFormSchema, RoundFormValues } from '@/schemas/roundSchemas'
import { Input, Button, Alert, SelectField, Card, DateInput } from '@/components/ui'
import { CourseSelector } from '@/components/course/CourseSelector'
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
import { useState, useEffect } from 'react'

export function CreateRoundPage() {
  const { currentUser, userProfile } = useAuth()
  const { courses } = useCourses()
  const navigate = useNavigate()
<<<<<<< HEAD
  const [searchParams] = useSearchParams()
  const eventId = searchParams.get('eventId') ?? undefined
  const [error, setError] = useState('')
  const [match, setMatch] = useState<MatchFormValues | null>(null)
=======
  const [error, setError] = useState('')
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df

  const { register, handleSubmit, watch, control, setValue, formState: { errors, isSubmitting } } = useForm<RoundFormValues>({
    resolver: zodResolver(roundFormSchema),
    defaultValues: {
      scoringFormat: 'individual',
      roundType: 'STROKE_GROSS',
      isPrivate: false,
      date: new Date().toISOString().slice(0, 10),
<<<<<<< HEAD
      time: '07:00',
=======
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
    },
  })

  const selectedCourseId = watch('courseId')
<<<<<<< HEAD
  const selectedCourse = courses.find((c) => c.courseId === selectedCourseId)
  const isScramble = watch('scoringFormat') === 'scramble'
  const watchedDate = watch('date')
  const isFuture = watchedDate > new Date().toISOString().slice(0, 10)

  const namePlaceholder = (() => {
    const options = [
      'Weekend Warriors',
      'A Game of Whack Fuck',
      'Saturdays Are For the Boys',
      'Edward Fore Tee Hands',
      'Drunk Driver',
      'The Mulligan Mafia',
      'Fore Skins',
      'Hazard Hunters',
      'Glizzy Gobblers',
    ]
    return `Ex: ${options[Math.floor(Math.random() * options.length)]}`
  })()
=======
  const roundName = watch('name')
  const selectedCourse = courses.find((c) => c.courseId === selectedCourseId)
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
  const teeOptions = selectedCourse?.tees.map((t) => ({ value: t.teeId, label: t.name })) ?? []

  // Auto-fill round name from host name + course name whenever either changes,
  // but only if the user hasn't manually edited the name field
  const hostName = userProfile?.displayName ?? currentUser?.displayName ?? ''
  useEffect(() => {
    if (!selectedCourse) return
    const generated = `${hostName} @ ${selectedCourse.name}`.trim()
<<<<<<< HEAD
    setValue('name', generated, { shouldValidate: false })
=======
    if (!roundName || roundName === watch('name')) {
      setValue('name', generated, { shouldValidate: false })
    }
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCourseId, hostName])

  async function onSubmit(data: RoundFormValues) {
    if (!currentUser) return
    try {
      setError('')
      const course = courses.find((c) => c.courseId === data.courseId)
      const tee = course?.tees.find((t) => t.teeId === data.teeId)
      const roundId = await roundService.createRound(
        data,
        currentUser.uid,
        course?.name ?? '',
        tee?.name ?? '',
<<<<<<< HEAD
        eventId,
        match ?? undefined,
        tee?.yardage,
        tee?.rating,
        tee?.slope,
      )
      if (eventId) {
        await eventService.addRoundToEvent(eventId, roundId)
        await eventService.cascadeEventMembersToRound(eventId, roundId)
      }
      // Create the creator's group first, then fill remaining members into groups of 4.
      // If a match with foursomes is configured, those replace the auto-filled groups.
      if (match?.foursomes && match.foursomes.length > 0) {
        await groupService.applyMatchFoursomes(roundId, match.foursomes)
      } else {
        await groupService.createGroup(roundId, currentUser.uid)
        if (eventId) {
          const event = await eventService.getEvent(eventId)
          if (event && event.memberIds.length > 1) {
            await groupService.fillGroupsFromMembers(roundId, event.memberIds, currentUser.uid)
          }
        }
      }
      navigate(`/rounds/${roundId}`)
    } catch (e) {
      console.error('createRound error:', e)
=======
      )
      const groupId = await groupService.createGroup(roundId, currentUser.uid)
      navigate(`/rounds/${roundId}/groups/${groupId}`)
    } catch {
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
      setError('Failed to create round. Please try again.')
    }
  }

  return (
    <div className="flex flex-col gap-4">
<<<<<<< HEAD
      <h1 className="text-2xl font-bold text-brand">Start Round</h1>
=======
      <h1 className="text-2xl font-bold text-white">Start Round</h1>
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df

      {error && <Alert message={error} />}

      <Card className="p-4">
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
<<<<<<< HEAD
          <Input
              label="Round Name"
              {...register('name')}
              error={errors.name?.message}
              placeholder={namePlaceholder}
            />
=======
          {roundName && (
            <Input
              label="Round Name"
              {...register('name')}
              error={errors.name?.message}
              placeholder="e.g. Saturday Morning"
            />
          )}
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df

          {/* Course */}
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
                minToday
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
=======
          <label className="flex items-center gap-2 text-sm text-gray-300">
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
            <input type="checkbox" {...register('isPrivate')} className="rounded" />
            Private round (only visible to invited players)
          </label>

<<<<<<< HEAD
          <label className="flex items-center gap-2 text-sm text-brand">
            <input
              type="checkbox"
              className="rounded"
              checked={isScramble}
              onChange={(e) => {
                if (e.target.checked) {
                  setValue('scoringFormat', 'scramble')
                  setValue('roundType', 'SCRAMBLE_GROSS')
                  setMatch(null)
                } else {
                  setValue('scoringFormat', 'individual')
                  setValue('roundType', 'STROKE_GROSS')
                }
              }}
            />
            Scramble — one score per group, gross only
          </label>

          {!isScramble && <MatchForm value={match} onChange={setMatch} />}

=======
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
          <Button type="submit" loading={isSubmitting} className="w-full mt-2">
            Start Round
          </Button>
        </form>
      </Card>
    </div>
  )
}
