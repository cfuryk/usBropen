import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
<<<<<<< HEAD
import { Link, useNavigate, Navigate } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
=======
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { inviteService } from '@/services/inviteService'
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
import { loginSchema, LoginFormData } from '@/schemas/userSchemas'
import { Input, Button, Alert } from '@/components/ui'

export function LoginPage() {
<<<<<<< HEAD
  const { signIn, signInWithGoogle, currentUser, loading } = useAuth()
  const navigate = useNavigate()
=======
  const { signIn, signInWithGoogle } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const inviteToken = (location.state as { inviteToken?: string } | null)?.inviteToken
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
  const [error, setError] = useState('')
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  })

<<<<<<< HEAD
  if (!loading && currentUser) return <Navigate to="/" replace />
=======
  async function afterAuth(uid: string) {
    if (inviteToken) {
      const result = await inviteService.fulfillInvite(inviteToken, uid)
      if (result) {
        const path = result.targetType === 'event'
          ? `/events/${result.targetId}`
          : `/rounds/${result.targetId}`
        navigate(path, { replace: true })
        return
      }
    }
    navigate('/')
  }
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df

  async function onSubmit(data: LoginFormData) {
    try {
      setError('')
<<<<<<< HEAD
      await signIn(data.email, data.password)
      navigate('/')
=======
      const cred = await signIn(data.email, data.password)
      await afterAuth(cred.user.uid)
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
    } catch {
      setError('Invalid email or password')
    }
  }

  async function handleGoogle() {
    try {
      setError('')
<<<<<<< HEAD
      await signInWithGoogle()
      navigate('/')
=======
      const cred = await signInWithGoogle()
      await afterAuth(cred.user.uid)
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
    } catch {
      setError('Google sign-in failed')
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
        <p className="text-center text-gray-400 mb-8">Sign in to your account</p>

>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
          {error && <Alert message={error} />}
          <Input label="Email" type="email" {...register('email')} error={errors.email?.message} />
          <Input label="Password" type="password" {...register('password')} error={errors.password?.message} />
          <Button type="submit" loading={isSubmitting} className="w-full">
            Sign In
          </Button>
        </form>

        <div className="my-4 flex items-center gap-3">
<<<<<<< HEAD
          <hr className="flex-1 border-card-border" />
          <span className="text-sm text-muted">or</span>
          <hr className="flex-1 border-card-border" />
=======
          <hr className="flex-1 border-gray-700" />
          <span className="text-sm text-gray-500">or</span>
          <hr className="flex-1 border-gray-700" />
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
        </div>

        <Button variant="secondary" onClick={handleGoogle} className="w-full">
          Continue with Google
        </Button>

<<<<<<< HEAD
        <div className="mt-6 text-center text-sm text-muted flex flex-col gap-2">
          <Link to="/forgot-password" className="text-brand hover:text-brand/70">
=======
        <div className="mt-6 text-center text-sm text-gray-500 flex flex-col gap-2">
          <Link to="/forgot-password" className="text-green-400 hover:text-green-300">
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
            Forgot password?
          </Link>
          <span>
            No account?{' '}
<<<<<<< HEAD
            <Link to="/register" className="text-brand font-semibold hover:text-brand/70">
=======
            <Link to="/register" className="text-green-400 font-semibold hover:text-green-300">
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
              Register
            </Link>
          </span>
        </div>
      </div>
    </div>
  )
}
