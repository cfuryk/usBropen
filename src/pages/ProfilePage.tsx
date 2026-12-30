import { useState, useEffect } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { userService } from '@/services/userService'
import { profileUpdateSchema, ProfileUpdateFormData } from '@/schemas/userSchemas'
import { formatHandicap } from '@/lib/formatters'
import { List, ListInput, Button } from 'konsta/react'

export function ProfilePage() {
    const { currentUser, userProfile } = useAuth()
    const [error, setError] = useState('')
    const navigate = useNavigate()
    const { control, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<ProfileUpdateFormData>({
        resolver: zodResolver(profileUpdateSchema),
        defaultValues: { displayName: '' },
    })

    useEffect(() => {
        if (userProfile) {
            reset({ displayName: userProfile.displayName ?? '' })
        }
    }, [userProfile, reset])

    async function onSubmit(data: ProfileUpdateFormData) {
        if (!currentUser) return
        try {
            setError('')
            await userService.updateProfile(currentUser.uid, data)
            navigate('/')
        } catch {
            setError('Failed to update profile.')
        }
    }

    return (
        <>
            {/*<BlockTitle>Profile</BlockTitle>*/}
            {error && <div className="px-4 py-2 text-red-500 text-sm">{error}</div>}
            <List outline insetIos strongIos>
                <Controller
                    name="displayName"
                    control={control}
                    render={({ field }) => (
                        <ListInput
                            outline
                            label="Display Name"
                            type="text"
                            placeholder="Your display name"
                            value={field.value}
                            onChange={(e: React.ChangeEvent<HTMLInputElement>) => field.onChange(e.target.value)}
                            onBlur={field.onBlur}
                            info={errors.displayName?.message}
                        />
                    )}
                />
                <ListInput disabled readOnly label="Email" value={userProfile?.email} />
                <ListInput disabled readOnly label="USBO Golfer ID" value={currentUser ? `USBO-${currentUser.uid.slice(-6).toUpperCase()}` : '—'} />
                <ListInput disabled readOnly label="USBO Handicap"
                    value={
                        userProfile?.teeSheetHandicap != null
                            ? formatHandicap(userProfile.teeSheetHandicap)
                            : 'Not enough rounds'
                    }
                />
            </List>
            <div className="px-4 mt-4">
                <Button rounded onClick={handleSubmit(onSubmit)} disabled={isSubmitting}>
                    {isSubmitting ? 'Saving...' : 'Save Changes'}
                </Button>
            </div>
        </>
    )
}