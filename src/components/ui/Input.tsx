import { InputHTMLAttributes, forwardRef } from 'react'

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
}

export const Input = forwardRef<HTMLInputElement, Props>(
  ({ label, error, className = '', id, ...props }, ref) => {
    const inputId = id ?? label?.toLowerCase().replace(/\s/g, '-')
    return (
      <div className="flex flex-col gap-1">
        {label && (
<<<<<<< HEAD
          <label htmlFor={inputId} className="text-sm font-medium text-brand">
=======
          <label htmlFor={inputId} className="text-sm font-medium text-gray-300">
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
            {label}
          </label>
        )}
        <input
          id={inputId}
          ref={ref}
<<<<<<< HEAD
          className={`rounded-lg border bg-white px-3 py-2 text-base text-brand placeholder-muted focus:outline-none focus:ring-2 focus:ring-brand ${
            error ? 'border-red-500' : 'border-card-border'
          } ${className}`}
          {...props}
        />
        {error && <p className="text-xs text-danger">{error}</p>}
=======
          className={`rounded-lg border bg-gray-900 px-3 py-2 text-base text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-green-500 ${
            error ? 'border-red-500' : 'border-gray-600'
          } ${className}`}
          {...props}
        />
        {error && <p className="text-xs text-red-400">{error}</p>}
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
      </div>
    )
  },
)
Input.displayName = 'Input'
