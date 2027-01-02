import React from 'react'

interface Props {
  children: React.ReactNode
  className?: string
}

export function SectionLabel({ children, className }: Props) {
  return (
    <p className={`text-xs font-bold uppercase tracking-widest opacity-40 px-4 pt-1 ${className ?? ''}`}>
      {children}
    </p>
  )
}
