import { useState } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { registerSchema, RegisterFormData } from '@/schemas/userSchemas'
import { List, ListInput, Button } from 'konsta/react'

export function RegisterPage() {
  const { register: registerUser } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const { control, handleSubmit, formState: { errors, isSubmitting } } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
    defaultValues: { displayName: '', email: '', password: '', confirmPassword: '' },
  })

  async function onSubmit(data: RegisterFormData) {
    try {
      setError('')
      await registerUser(data.email, data.password, data.displayName)
      navigate('/')
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Registration failed'
      setError(msg)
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
            name="displayName"
            control={control}
            render={({ field }) => (
              <ListInput
                outline
                label="Name"
                type="text"
                placeholder="Your name"
                value={field.value}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => field.onChange(e.target.value)}
                onBlur={field.onBlur}
                info={errors.displayName?.message}
              />
            )}
          />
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
          <Controller
            name="confirmPassword"
            control={control}
            render={({ field }) => (
              <ListInput
                outline
                label="Confirm Password"
                type="password"
                placeholder="••••••••"
                value={field.value}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => field.onChange(e.target.value)}
                onBlur={field.onBlur}
                info={errors.confirmPassword?.message}
              />
            )}
          />
        </List>

        <div className="px-4 mt-2 flex flex-col gap-3">
          <Button rounded onClick={handleSubmit(onSubmit)} disabled={isSubmitting}>
            {isSubmitting ? 'Creating account…' : 'Create Account'}
          </Button>
        </div>

        <div className="mt-6 text-center text-sm text-black/50 ios:text-white/50 pb-8">
          Already have an account?{' '}
          <Link to="/login" className="text-brand font-semibold">
            Sign In
          </Link>
        </div>
      </div>
    </div>
  )
}
