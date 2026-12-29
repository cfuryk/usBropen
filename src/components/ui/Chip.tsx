interface ChipProps {
  label: React.ReactNode
  color: string
  size?: 'sm' | 'md'
  className?: string
}

export function Chip({ label, color, size = 'sm', className = '' }: ChipProps) {
  return (
    <span
      className={`text-xs font-semibold rounded-full ${size === 'sm' ? 'px-2.5 py-0.5' : 'px-3 py-1.5'} ${className}`}
      style={{ color, backgroundColor: `${color}22` }}
    >
      {label}
    </span>
  )
}
