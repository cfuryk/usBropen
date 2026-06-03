import { Outlet, Link, useLocation } from 'react-router-dom'
import { TopNav } from './TopNav'
import { useAuth } from '@/hooks/useAuth'

export function AppShell() {
  const { userProfile } = useAuth()
  const { pathname } = useLocation()
  const hasScramble = userProfile?.scrambleAccess === true

  return (
    <div className="flex flex-col min-h-dvh bg-white">
      <TopNav />
      <main className={`flex-1 pt-4 px-4 max-w-lg mx-auto w-full ${hasScramble ? 'pb-20' : 'pb-8'}`}>
        <Outlet />
      </main>
      {hasScramble && (
        <div className="fixed bottom-0 left-0 right-0 z-40 flex justify-center">
          <div className="w-full max-w-lg px-4 pb-4 pt-2 bg-white border-t border-card-border">
            <Link
              to="/scramble"
              className={`flex items-center justify-center w-full h-11 rounded-xl font-bold text-sm transition-colors ${
                pathname.startsWith('/scramble')
                  ? 'bg-brand text-white'
                  : 'bg-brand/10 text-brand hover:bg-brand/20'
              }`}
            >
              Summer Scramble Series
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
