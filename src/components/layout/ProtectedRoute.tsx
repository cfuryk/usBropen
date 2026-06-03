import { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { Spinner } from '@/components/ui'

interface Props {
  children: ReactNode
  requireAdmin?: boolean
}

export function ProtectedRoute({ children, requireAdmin = false }: Props) {
  const { currentUser, userProfile, loading } = useAuth()

  if (loading) {
    return (
<<<<<<< HEAD
      <div className="min-h-screen flex items-center justify-center bg-white">
=======
      <div className="min-h-screen flex items-center justify-center bg-gray-900">
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
        <Spinner size="lg" />
      </div>
    )
  }

  if (!currentUser) {
    return <Navigate to="/login" replace />
  }

  // For admin routes, wait for profile before deciding (avoids false redirect)
  if (requireAdmin && userProfile === null) {
    return (
<<<<<<< HEAD
      <div className="min-h-screen flex items-center justify-center bg-white">
=======
      <div className="min-h-screen flex items-center justify-center bg-gray-900">
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
        <Spinner size="lg" />
      </div>
    )
  }

  if (requireAdmin && !userProfile?.isAdmin) {
    return <Navigate to="/" replace />
  }

  return <>{children}</>
}
