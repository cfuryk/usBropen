import { useState, useEffect } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useNavigate } from 'react-router-dom'
import { Timestamp } from 'firebase/firestore'
import { useAuth } from '@/hooks/useAuth'
import { useCourses } from '@/hooks/useCourses'
import { CourseSelector } from '@/components/course/CourseSelector'
import { localDateFromString } from '@/lib/formatters'
import { golferScoreService } from '@/services/golferScoreService'
import { userService } from '@/services/userService'
import type { UserProfile } from '@/types'
import { SelectListInput } from '@/components/ui'
import { List, ListInput, Button } from 'konsta/react'

const schema = z.object({
  courseId: z.string().min(1, 'Select a course'),
  teeId: z.string().min(1, 'Select a tee'),
  date: z.string().min(1, 'Select a date'),
  grossScore: z.coerce.number().int().min(50, 'Score seems too low').max(200, 'Score seems too high'),
})

type FormValues = z.infer<typeof schema>

export function SimpleScorePage() {
  const { currentUser, userProfile } = useAuth()
  const { courses } = useCourses()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [allUsers, setAllUsers] = useState<UserProfile[]>([])
  const [targetUid, setTargetUid] = useState<string>('')
  const isAdmin = userProfile?.isAdmin ?? false

  useEffect(() => {
    if (!currentUser) return
    setTargetUid(currentUser.uid)
    if (isAdmin) {
      userService.listAllUsers().then((users) => {
        setAllUsers(users.sort((a, b) => a.displayName.localeCompare(b.displayName)))
      })
    }
  }, [currentUser?.uid, isAdmin])

  const { handleSubmit, watch, control, setValue, formState: { errors, isSubmitting } } =
    useForm<FormValues>({
      resolver: zodResolver(schema),
      defaultValues: { date: new Date().toISOString().slice(0, 10), grossScore: undefined },
    })

  const selectedCourseId = watch('courseId')
  const selectedCourse = courses.find((c) => c.courseId === selectedCourseId)
  const teeOptions = selectedCourse?.tees.map((t) => ({ value: t.teeId, label: t.name })) ?? []

  async function onSubmit(data: FormValues) {
    if (!currentUser || !userProfile) return
    try {
      setError('')
      const course = courses.find((c) => c.courseId === data.courseId)
      const tee = course?.tees.find((t) => t.teeId === data.teeId)
      if (!course || !tee) { setError('Invalid course or tee selection.'); return }

      const golferId = targetUid || currentUser.uid
      const golfer = isAdmin && targetUid !== currentUser.uid
        ? allUsers.find((u) => u.uid === golferId)
        : userProfile
      if (!golfer) { setError('Selected golfer not found.'); return }

      await golferScoreService.addScoreFromSimple({
        golferId,
        golferName: golfer.displayName,
        roundId: null,
        courseId: data.courseId,
        courseName: course.name,
        teeId: data.teeId,
        teeName: tee.name,
        date: Timestamp.fromDate(localDateFromString(data.date)),
        grossScore: data.grossScore,
        courseRating: tee.rating,
        slope: tee.slope,
      })

      await userService.recalculateHandicap(golferId)
      navigate('/my-scores')
    } catch (e) {
      console.error('SimpleScorePage error:', e)
      setError('Failed to save score. Please try again.')
    }
  }

  return (
    //<div className="flex flex-col gap-3 pb-8">

      //{error && <p className="text-sm text-red-500 px-4">{error}</p>}
<>
      {error && <p className="text-sm text-red-500 px-4">{error}</p>}
      {/* All inputs in one card */}
      <List insetIos strongIos outline>
        {isAdmin && allUsers.length > 0 && (
          <SelectListInput
            label="Golfer"
            options={allUsers.map((u) => ({
              value: u.uid,
              label: u.displayName + (u.uid === currentUser?.uid ? ' (you)' : ''),
            }))}
            value={targetUid}
            onChange={setTargetUid}
          />
        )}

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

        <Controller
          name="date"
          control={control}
          render={({ field }) => (
            <ListInput
              outline
              label="Date Played"
              type="date"
              value={field.value}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => field.onChange(e.target.value)}
              onBlur={field.onBlur}
              info={errors.date?.message}
            />
          )}
        />

        <Controller
          name="grossScore"
          control={control}
          render={({ field }) => (
            <ListInput
              outline
              label="Score"
              type="number"
              placeholder="e.g. 92"
              value={field.value?.toString() ?? ''}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                field.onChange(e.target.value === '' ? undefined : Number(e.target.value))
              }
              onBlur={field.onBlur}
              info={errors.grossScore?.message}
            />
          )}
        />
      </List>

      <div className="px-4 flex flex-col gap-3">
        <Button rounded onClick={handleSubmit(onSubmit)} disabled={isSubmitting}>
          {isSubmitting ? 'Saving…' : 'Save Score'}
        </Button>
        <Button outline rounded onClick={() => navigate('/rounds/new')}>
          Cancel
        </Button>
      </div>
      </>
    //</div>
  )
}
