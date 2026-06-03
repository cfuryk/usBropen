import { ReactNode } from 'react'

interface Props {
  children: ReactNode
  className?: string
}

export function Card({ children, className = '' }: Props) {
  return (
<<<<<<< HEAD
    <div className={`bg-card-bg rounded-xl border border-card-border ${className}`}>
=======
    <div className={`bg-gray-800 rounded-xl border border-gray-700 ${className}`}>
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
      {children}
    </div>
  )
}
