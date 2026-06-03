import { ButtonHTMLAttributes, ReactNode } from 'react'

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost'
  size?: 'sm' | 'md' | 'lg'
  loading?: boolean
  children: ReactNode
}

const variantClasses = {
<<<<<<< HEAD
  primary: 'bg-brand text-white hover:bg-brand-hover disabled:opacity-50',
  secondary: 'bg-btn-secondary text-brand hover:bg-btn-secondary-hover disabled:opacity-50',
  danger: 'bg-danger text-white hover:bg-danger-hover disabled:opacity-50',
  ghost: 'bg-transparent text-brand hover:bg-btn-secondary disabled:opacity-50',
}

const sizeClasses = {
  sm: 'h-8 px-3 text-sm',
  md: 'h-9 px-4 text-sm',
  lg: 'h-9 px-6 text-sm',
=======
  primary: 'bg-green-600 text-white hover:bg-green-700 disabled:bg-green-900 disabled:text-green-600',
  secondary: 'bg-gray-700 text-white border border-gray-600 hover:bg-gray-600 disabled:opacity-50',
  danger: 'bg-red-600 text-white hover:bg-red-700 disabled:opacity-50 disabled:hover:bg-red-600',
  ghost: 'bg-transparent text-green-400 hover:bg-gray-800 disabled:opacity-50',
}

const sizeClasses = {
  sm: 'px-3 py-1.5 text-sm',
  md: 'px-4 py-2 text-base',
  lg: 'px-6 py-3 text-lg',
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  children,
  disabled,
  className = '',
  ...props
}: Props) {
  return (
    <button
      disabled={disabled || loading}
<<<<<<< HEAD
      className={`inline-flex items-center justify-center rounded-xl font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-brand focus:ring-offset-2 focus:ring-offset-white disabled:cursor-not-allowed ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
=======
      className={`rounded-lg font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-green-600 focus:ring-offset-2 focus:ring-offset-gray-900 disabled:cursor-not-allowed ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
      {...props}
    >
      {loading ? <span className="animate-pulse">Loading...</span> : children}
    </button>
  )
}
