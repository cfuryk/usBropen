import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { useCourses } from '@/hooks/useCourses'
import { roundService } from '@/services/roundService'
import { groupService } from '@/services/groupService'
import { eventService } from '@/services/eventService'
import { courseService } from '@/services/courseService'
import { golfCourseApiService, type ApiCourse, type ApiTee } from '@/services/golfCourseApiService'
import { apiTeeToTee } from '@/lib/courseApiMapper'
import { ApiTeeSelector } from '@/components/course/ApiTeeSelector'
import { roundFormSchema, RoundFormValues, MatchFormValues } from '@/schemas/roundSchemas'
import { SelectListInput } from '@/components/ui'
import { CourseSelector } from '@/components/course/CourseSelector'
import { MatchForm } from '@/components/round/MatchForm'
import { Spinner } from '@/components/ui'
import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { List, ListInput, ListItem, Toggle, Button, Dialog, DialogButton } from 'konsta/react'

export function CreateRoundPage() {
  const { currentUser, userProfile } = useAuth()
  const { courses } = useCourses()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const eventId = searchParams.get('eventId') ?? undefined
  const [error, setError] = useState('')
  const [match, setMatch] = useState<MatchFormValues | null>(null)

  // Load-more-tees flow
  const [loadTeesOpen, setLoadTeesOpen] = useState(false)
  const [loadTeesStep, setLoadTeesStep] = useState<'loading' | 'select' | 'saving'>('loading')
  const [apiCourseData, setApiCourseData] = useState<ApiCourse | null>(null)
  const [selectedApiTees, setSelectedApiTees] = useState<ApiTee[]>([])
  const [loadTeesError, setLoadTeesError] = useState('')

  const { register, handleSubmit, watch, control, setValue, formState: { errors, isSubmitting } } = useForm<RoundFormValues>({
    resolver: zodResolver(roundFormSchema),
    defaultValues: {
      scoringFormat: 'individual',
      roundType: 'STROKE_GROSS',
      isPrivate: false,
      date: new Date().toISOString().slice(0, 10),
      time: '07:00',
    },
  })

  const selectedCourseId = watch('courseId')
  const selectedCourse = courses.find((c) => c.courseId === selectedCourseId)
  const isScramble = watch('scoringFormat') === 'scramble'
  const isPrivate = watch('isPrivate')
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

  const LOAD_MORE_SENTINEL = '__load_more__'
  const teeOptions = [
    ...(selectedCourse?.tees.map((t) => ({ value: t.teeId, label: t.name })) ?? []),
    ...(selectedCourse?.apiCourseId ? [{ value: LOAD_MORE_SENTINEL, label: '+ Load more tees from API' }] : []),
  ]

  async function openLoadTees() {
    if (!selectedCourse?.apiCourseId) return
    setLoadTeesOpen(true)
    setLoadTeesStep('loading')
    setLoadTeesError('')
    setApiCourseData(null)
    setSelectedApiTees([])
    try {
      const full = await golfCourseApiService.getCourse(selectedCourse.apiCourseId)
      if (!full) { setLoadTeesError('Failed to load course data.'); return }
      setApiCourseData(full)
      setLoadTeesStep('select')
    } catch {
      setLoadTeesError('Failed to load course data.')
    }
  }

  function toggleApiTee(tee: ApiTee) {
    setSelectedApiTees((prev) => {
      const exists = prev.some((t) => t.tee_name === tee.tee_name && t.course_rating === tee.course_rating)
      return exists
        ? prev.filter((t) => !(t.tee_name === tee.tee_name && t.course_rating === tee.course_rating))
        : [...prev, tee]
    })
  }

  async function handleSaveNewTees() {
    if (!selectedCourse || selectedApiTees.length === 0) return
    setLoadTeesStep('saving')
    for (const apiTee of selectedApiTees) {
      const tee = apiTeeToTee(apiTee)
      await courseService.addTee(selectedCourse.courseId, {
        name: tee.name, par: tee.par, yardage: tee.yardage,
        slope: tee.slope, rating: tee.rating, holes: tee.holes,
      })
    }
    setLoadTeesOpen(false)
  }

  // Filter API tees to only those not already saved locally
  const savedTeeNames = new Set(selectedCourse?.tees.map((t) => t.name.toLowerCase()) ?? [])
  const filteredApiCourse = apiCourseData ? {
    ...apiCourseData,
    tees: {
      male: (apiCourseData.tees?.male ?? []).filter((t) => !savedTeeNames.has(t.tee_name.toLowerCase())),
      female: (apiCourseData.tees?.female ?? []).filter((t) => !savedTeeNames.has(t.tee_name.toLowerCase())),
    },
  } : null

  const hostName = userProfile?.displayName ?? currentUser?.displayName ?? ''
  useEffect(() => {
    if (!selectedCourse) return
    const generated = `${hostName} @ ${selectedCourse.name}`.trim()
    setValue('name', generated, { shouldValidate: false })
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
        eventId,
        match ?? undefined,
        tee?.yardage,
        tee?.rating,
        tee?.slope,
        tee?.holes.length,
      )
      if (eventId) {
        await eventService.addRoundToEvent(eventId, roundId)
        await eventService.cascadeEventMembersToRound(eventId, roundId)
      }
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
      setError('Failed to create round. Please try again.')
    }
  }

  return (
    <form className="flex flex-col gap-3 pb-8">

      {error && <p className="text-sm text-red-500 px-4">{error}</p>}

      <List insetIos strongIos outline>
        {/* Round Name */}
        <ListInput
          outline
          label="Round Name"
          type="text"
          placeholder={namePlaceholder}
          info={errors.name?.message}
          {...register('name')}
        />

        {/* Course */}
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

        {/* Tee */}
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
                onChange={(val) => {
                  if (val === LOAD_MORE_SENTINEL) { openLoadTees(); return }
                  field.onChange(val)
                }}
                info={errors.teeId?.message}
              />
            )}
          />
        )}

        {/* Date */}
        <ListInput
          outline
          label="Date"
          type="date"
          info={errors.date?.message}
          {...register('date')}
        />

        {/* Tee Time — future rounds only */}
        {isFuture && (
          <ListInput
            outline
            label="Tee Time"
            type="time"
            {...register('time')}
          />
        )}

        {/* Private toggle */}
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

        {/* Scramble toggle */}
        <ListItem
          title={<span className="text-sm">Scramble</span>}
          subtitle={<span className="text-xs opacity-50">One score per group, gross only</span>}
          after={
            <Toggle
              checked={isScramble}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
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
          }
        />
      </List>

      {/* Match section */}
      {!isScramble && <MatchForm value={match} onChange={setMatch} />}

      <div className="px-4 mt-1">
        <Button rounded disabled={isSubmitting} onClick={handleSubmit(onSubmit)}>
          {isSubmitting ? 'Starting…' : 'Start Round'}
        </Button>
      </div>

      {createPortal(
        <Dialog opened={loadTeesOpen} onBackdropClick={() => setLoadTeesOpen(false)} title="Load More Tees">
          <div className="overflow-y-auto px-4 pb-2" style={{ maxHeight: '50vh' }}>
            {loadTeesStep === 'loading' && (
              <div className="flex items-center justify-center gap-3 py-8">
                <Spinner size="sm" />
                <p className="text-sm opacity-60">Loading tees…</p>
              </div>
            )}
            {loadTeesStep === 'saving' && (
              <div className="flex items-center justify-center gap-3 py-8">
                <Spinner size="sm" />
                <p className="text-sm opacity-60">Saving tees…</p>
              </div>
            )}
            {loadTeesError && (
              <p className="text-sm text-red-500 py-4">{loadTeesError}</p>
            )}
            {loadTeesStep === 'select' && filteredApiCourse && (
              (filteredApiCourse.tees?.male?.length ?? 0) === 0 && (filteredApiCourse.tees?.female?.length ?? 0) === 0 ? (
                <p className="text-sm opacity-60 py-4 text-center">All available tees are already loaded.</p>
              ) : (
                <ApiTeeSelector
                  course={filteredApiCourse}
                  selectedTees={selectedApiTees}
                  onToggle={toggleApiTee}
                />
              )
            )}
          </div>
          {loadTeesStep === 'select' && filteredApiCourse && (filteredApiCourse.tees?.male?.length ?? 0) + (filteredApiCourse.tees?.female?.length ?? 0) > 0 && (
            <DialogButton disabled={selectedApiTees.length === 0} onClick={handleSaveNewTees}>
              Add {selectedApiTees.length > 0 ? selectedApiTees.length : ''} Tee{selectedApiTees.length !== 1 ? 's' : ''}
            </DialogButton>
          )}
          <DialogButton onClick={() => setLoadTeesOpen(false)}>Cancel</DialogButton>
        </Dialog>,
        document.getElementById('root')!,
      )}

    </form>
  )
}
