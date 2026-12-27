import { Preloader } from 'konsta/react'

export function Spinner({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const s = { sm: 'w-6 h-6', md: 'w-10 h-10', lg: 'w-16 h-16' }[size]
  return (
    <div className="w-full h-full flex items-center justify-center">
      <Preloader className={s} />
    </div>
  )
}
