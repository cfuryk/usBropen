import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
<<<<<<< HEAD
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
=======
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { inviteService } from '@/services/inviteService'
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
import { registerSchema, RegisterFormData } from '@/schemas/userSchemas'
import { Input, Button, Alert } from '@/components/ui'

export function RegisterPage() {
  const { register: registerUser } = useAuth()
  const navigate = useNavigate()
<<<<<<< HEAD
=======
  const location = useLocation()
  const inviteToken = (location.state as { inviteToken?: string } | null)?.inviteToken
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
  const [error, setError] = useState('')
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
  })

  async function onSubmit(data: RegisterFormData) {
    try {
      setError('')
      await registerUser(data.email, data.password, data.displayName)
<<<<<<< HEAD
=======
      if (inviteToken) {
        // currentUser is set by AuthContext after registerUser — get uid from Firebase directly
        const { getAuth } = await import('firebase/auth')
        const uid = getAuth().currentUser?.uid
        if (uid) {
          const result = await inviteService.fulfillInvite(inviteToken, uid)
          if (result) {
            const path = result.targetType === 'event'
              ? `/events/${result.targetId}`
              : `/rounds/${result.targetId}`
            navigate(path, { replace: true })
            return
          }
        }
      }
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
      navigate('/')
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Registration failed'
      setError(msg)
    }
  }

  return (
<<<<<<< HEAD
    <div className="min-h-screen bg-white flex flex-col items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-4">
          <img src="/images/events/USBROPEN_LOGIN3.png" alt="USBROPEN" className="w-3/4 h-auto mx-auto" />
        </div>
=======
    <div className="min-h-screen bg-gray-900 flex flex-col items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <h1 className="text-3xl font-black text-white text-center mb-2">TeeSheet</h1>
        <p className="text-center text-gray-400 mb-8">Create your account</p>

>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
          {error && <Alert message={error} />}
          <Input label="Name" type="text" {...register('displayName')} error={errors.displayName?.message} />
          <Input label="Email" type="email" {...register('email')} error={errors.email?.message} />
          <Input label="Password" type="password" {...register('password')} error={errors.password?.message} />
          <Input label="Confirm Password" type="password" {...register('confirmPassword')} error={errors.confirmPassword?.message} />
          <Button type="submit" loading={isSubmitting} className="w-full">
            Create Account
          </Button>
        </form>

<<<<<<< HEAD
        <p className="mt-6 text-center text-sm text-muted">
          Already have an account?{' '}
          <Link to="/login" className="text-brand font-semibold hover:text-brand/70">
=======
        <p className="mt-6 text-center text-sm text-gray-500">
          Already have an account?{' '}
          <Link to="/login" className="text-green-400 font-semibold hover:text-green-300">
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
            Sign In
          </Link>
        </p>
      </div>
    </div>
  )
}
