export function Spinner({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const s = { sm: 'h-4 w-4', md: 'h-8 w-8', lg: 'h-12 w-12' }[size]
  return (
<<<<<<< HEAD
    <div className={`${s} animate-spin rounded-full border-4 border-card-border border-t-brand`} />
=======
    <div className={`${s} animate-spin rounded-full border-4 border-gray-700 border-t-green-500`} />
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
  )
}
