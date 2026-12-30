import { useState } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate, Navigate } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { loginSchema, LoginFormData } from '@/schemas/userSchemas'
import { List, ListInput, Button } from 'konsta/react'

export function LoginPage() {
  const { signIn, signInWithGoogle, currentUser, loading } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const { control, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  if (!loading && currentUser) return <Navigate to="/" replace />

  async function onSubmit(data: LoginFormData) {
    try {
      setError('')
      await signIn(data.email, data.password)
      navigate('/')
    } catch {
      setError('Invalid email or password')
    }
  }

  async function handleGoogle() {
    try {
      setError('')
      await signInWithGoogle()
      navigate('/')
    } catch {
      setError('Google sign-in failed')
    }
  }

  return (
    <div className="min-h-screen bg-white ios:bg-black flex flex-col items-center justify-center">
      <div className="w-full max-w-sm">
        <div className="px-8 mb-6">
          <img src="/images/events/2027_Dark.png" alt="USBROPEN" className="w-full h-auto mx-auto" />
        </div>

        {error && (
          <p className="text-red-500 text-sm text-center px-4 mb-2">{error}</p>
        )}

        <List insetIos strongIos>
          <Controller
            name="email"
            control={control}
            render={({ field }) => (
              <ListInput
                outline
                label="Email"
                type="email"
                placeholder="your@email.com"
                value={field.value}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => field.onChange(e.target.value)}
                onBlur={field.onBlur}
                info={errors.email?.message}
              />
            )}
          />
          <Controller
            name="password"
            control={control}
            render={({ field }) => (
              <ListInput
                outline
                label="Password"
                type="password"
                placeholder="••••••••"
                value={field.value}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => field.onChange(e.target.value)}
                onBlur={field.onBlur}
                info={errors.password?.message}
              />
            )}
          />
        </List>

        <div className="px-4 mt-2 flex flex-col gap-3">
          <Button rounded onClick={handleSubmit(onSubmit)} disabled={isSubmitting}>
            {isSubmitting ? 'Signing in…' : 'Sign In'}
          </Button>

          <div className="flex items-center gap-3">
            <hr className="flex-1 border-black/10 ios:border-white/10" />
            <span className="text-sm text-black/40 ios:text-white/40">or</span>
            <hr className="flex-1 border-black/10 ios:border-white/10" />
          </div>

          <Button outline rounded onClick={handleGoogle}>
            Continue with Google
          </Button>
        </div>

        <div className="mt-6 text-center text-sm text-black/50 ios:text-white/50 flex flex-col gap-2 pb-8">
          <Link to="/forgot-password" className="text-brand">
            Forgot password?
          </Link>
          <span>
            No account?{' '}
            <Link to="/register" className="text-brand font-semibold">
              Register
            </Link>
          </span>
        </div>
      </div>
    </div>
  )
}
