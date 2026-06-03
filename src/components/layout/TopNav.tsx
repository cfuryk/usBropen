import { useState, useRef, useEffect } from 'react'
<<<<<<< HEAD
import { Link } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'

const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent)
const isInStandaloneMode = () => ('standalone' in navigator) && (navigator as any).standalone

function IosInstallModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50" onClick={onClose}>
      <div
        className="bg-white rounded-t-2xl w-full max-w-lg p-6 pb-10 flex flex-col gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <p className="text-base font-bold text-brand">Install on iPhone</p>
          <button onClick={onClose} className="text-muted text-xl leading-none">&times;</button>
        </div>
        <p className="text-sm text-muted">Add this app to your home screen for the best experience:</p>
        <ol className="flex flex-col gap-3">
          <li className="flex items-start gap-3">
            <span className="w-6 h-6 rounded-full bg-brand text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">1</span>
            <span className="text-sm text-brand">Open this page in <strong>Safari</strong> (not Chrome or Firefox)</span>
          </li>
          <li className="flex items-start gap-3">
            <span className="w-6 h-6 rounded-full bg-brand text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">2</span>
            <span className="text-sm text-brand">Tap the <strong>Share</strong> button <span className="inline-block">⎋</span> at the bottom of the screen</span>
          </li>
          <li className="flex items-start gap-3">
            <span className="w-6 h-6 rounded-full bg-brand text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">3</span>
            <span className="text-sm text-brand">Scroll down and tap <strong>"Add to Home Screen"</strong></span>
          </li>
          <li className="flex items-start gap-3">
            <span className="w-6 h-6 rounded-full bg-brand text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">4</span>
            <span className="text-sm text-brand">Tap <strong>"Add"</strong> in the top right</span>
          </li>
        </ol>
        <button
          onClick={onClose}
          className="mt-2 h-9 w-full rounded-xl bg-brand text-white text-sm font-semibold"
        >
          Got it
        </button>
      </div>
    </div>
  )
}

export function TopNav() {
  const { currentUser, userProfile, signOut } = useAuth()
  const [open, setOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const [installPrompt, setInstallPrompt] = useState<Event | null>(null)
  const [showIosModal, setShowIosModal] = useState(false)

  const showIosInstall = isIos() && !isInStandaloneMode()
=======
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { useNotifications } from '@/hooks/useNotifications'
import { notificationService } from '@/services/notificationService'
import type { Notification } from '@/types'

export function TopNav() {
  const { currentUser, userProfile, signOut } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const notifRef = useRef<HTMLDivElement>(null)
  const { notifications, unreadCount } = useNotifications(currentUser?.uid ?? '')
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      const target = e.target as Node
      if (dropdownRef.current && !dropdownRef.current.contains(target)) setOpen(false)
<<<<<<< HEAD
=======
      if (notifRef.current && !notifRef.current.contains(target)) setNotifOpen(false)
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

<<<<<<< HEAD
  useEffect(() => {
    function handleBeforeInstallPrompt(e: Event) {
      e.preventDefault()
      setInstallPrompt(e)
    }
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    window.addEventListener('appinstalled', () => setInstallPrompt(null))
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    }
  }, [])

  async function handleInstall() {
    if (!installPrompt) return
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (installPrompt as any).prompt()
    setInstallPrompt(null)
    setOpen(false)
  }

=======
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
  const initials = userProfile?.displayName
    ? userProfile.displayName.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('')
    : '?'

<<<<<<< HEAD
  return (
    <>
    <header className="bg-brand sticky top-0 z-40">
      <div className="max-w-lg mx-auto px-4 h-14 flex items-center justify-between">
        <Link to="/" className="flex items-center">
          <img src="/images/events/USBROPEN.svg" alt="USBROPEN" className="h-8 w-auto" />
=======
  function handleNotifClick(n: Notification) {
    void notificationService.markRead(currentUser!.uid, n.notificationId)
    setNotifOpen(false)
    if (n.sideBetId) {
      navigate(`/rounds/${n.roundId}/side-bets/${n.sideBetId}`)
    } else {
      navigate(`/rounds/${n.roundId}`)
    }
  }

  return (
    <header className="bg-gray-900 border-b border-gray-800 sticky top-0 z-40">
      <div className="max-w-lg mx-auto px-4 h-14 flex items-center justify-between">
        <Link to="/" className="flex items-center">
          <img src="/images/Icon.svg" alt="TeeSheet" className="h-8 w-auto" />
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
        </Link>

        {currentUser ? (
          <div className="flex items-center gap-2">
<<<<<<< HEAD
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setOpen(!open)}
                className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center text-white font-bold text-sm hover:bg-white/30 transition-colors"
=======
            {/* Bell */}
            <div className="relative" ref={notifRef}>
              <button
                onClick={() => { setNotifOpen(!notifOpen); setOpen(false) }}
                className="relative w-9 h-9 flex items-center justify-center text-gray-400 hover:text-white transition-colors"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-5 w-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={1.75}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                  />
                </svg>
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full" />
                )}
              </button>

              {notifOpen && (
                <div className="fixed top-14 left-0 right-0 z-50 px-4 max-w-lg mx-auto">
                  <div className="bg-gray-800 border border-gray-700 rounded-xl shadow-xl flex flex-col max-h-96 overflow-hidden">
                    <div className="flex items-center justify-between px-4 py-2.5 border-b border-gray-700 shrink-0">
                      <span className="text-sm font-semibold text-white">Notifications</span>
                      <button
                        onClick={() => void notificationService.markAllRead(currentUser.uid, notifications)}
                        className="text-xs text-gray-400 hover:text-white transition-colors"
                      >
                        Mark all read
                      </button>
                    </div>
                    <div className="overflow-y-auto">
                      {notifications.length === 0 ? (
                        <p className="text-sm text-gray-500 text-center py-6">No notifications</p>
                      ) : (
                        notifications.map((n) => (
                          <button
                            key={n.notificationId}
                            type="button"
                            onClick={() => handleNotifClick(n)}
                            className={`w-full text-left px-4 py-3 border-b border-gray-700 last:border-0 hover:bg-gray-700 transition-colors ${
                              n.read ? 'opacity-60' : ''
                            }`}
                        >
                          <p className="text-sm font-medium text-white">{n.title}</p>
                          <p className="text-xs text-gray-400 mt-0.5 truncate">{n.body}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
                </div>
              )}
            </div>

            {/* Avatar */}
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => { setOpen(!open); setNotifOpen(false) }}
                className="w-9 h-9 rounded-full bg-green-600 flex items-center justify-center text-white font-bold text-sm hover:bg-green-700 transition-colors"
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
              >
                {initials}
              </button>

              {open && (
<<<<<<< HEAD
                <div className="absolute right-0 mt-2 w-48 bg-white border border-card-border rounded-xl shadow-xl py-1 z-50">
                  <div className="px-4 py-2 border-b border-card-border">
                    <p className="text-sm font-semibold text-brand">{userProfile?.displayName}</p>
                    <p className="text-xs text-muted">{currentUser.email}</p>
                    <p className="text-xs text-muted">v{__APP_VERSION__}</p>
=======
                <div className="absolute right-0 mt-2 w-48 bg-gray-800 border border-gray-700 rounded-xl shadow-xl py-1 z-50">
                  <div className="px-4 py-2 border-b border-gray-700">
                    <p className="text-sm font-semibold text-white">{userProfile?.displayName}</p>
                    <p className="text-xs text-gray-400">{currentUser.email}</p>
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
                  </div>
                  <Link
                    to="/profile"
                    onClick={() => setOpen(false)}
<<<<<<< HEAD
                    className="block px-4 py-2 text-sm text-brand hover:bg-card-bg"
=======
                    className="block px-4 py-2 text-sm text-gray-300 hover:bg-gray-700 hover:text-white"
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
                  >
                    Profile
                  </Link>
                  <Link
                    to="/my-scores"
                    onClick={() => setOpen(false)}
<<<<<<< HEAD
                    className="block px-4 py-2 text-sm text-brand hover:bg-card-bg"
                  >
                    My Scores
                  </Link>
=======
                    className="block px-4 py-2 text-sm text-gray-300 hover:bg-gray-700 hover:text-white"
                  >
                    My Scores
                  </Link>
                  <Link
                    to="/my-rounds"
                    onClick={() => setOpen(false)}
                    className="block px-4 py-2 text-sm text-gray-300 hover:bg-gray-700 hover:text-white"
                  >
                    My Rounds
                  </Link>
                  <Link
                    to="/my-events"
                    onClick={() => setOpen(false)}
                    className="block px-4 py-2 text-sm text-gray-300 hover:bg-gray-700 hover:text-white"
                  >
                    My Events
                  </Link>
                  <Link
                    to="/my-bets"
                    onClick={() => setOpen(false)}
                    className="block px-4 py-2 text-sm text-gray-300 hover:bg-gray-700 hover:text-white"
                  >
                    My Bets
                  </Link>
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
                  {userProfile?.isAdmin && (
                    <Link
                      to="/admin"
                      onClick={() => setOpen(false)}
<<<<<<< HEAD
                      className="block px-4 py-2 text-sm text-brand hover:bg-card-bg"
=======
                      className="block px-4 py-2 text-sm text-gray-300 hover:bg-gray-700 hover:text-white"
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
                    >
                      Admin
                    </Link>
                  )}
<<<<<<< HEAD
                  {installPrompt && (
                    <button
                      onClick={handleInstall}
                      className="block w-full text-left px-4 py-2 text-sm text-brand hover:bg-card-bg"
                    >
                      Install App
                    </button>
                  )}
                  {showIosInstall && (
                    <button
                      onClick={() => { setShowIosModal(true); setOpen(false) }}
                      className="block w-full text-left px-4 py-2 text-sm text-brand hover:bg-card-bg"
                    >
                      Install App
                    </button>
                  )}
                  <div className="border-t border-card-border mt-1">
                    <button
                      onClick={() => { signOut(); setOpen(false) }}
                      className="block w-full text-left px-4 py-2 text-sm text-danger hover:bg-card-bg"
=======
                  <div className="border-t border-gray-700 mt-1">
                    <button
                      onClick={() => { signOut(); setOpen(false) }}
                      className="block w-full text-left px-4 py-2 text-sm text-red-400 hover:bg-gray-700 hover:text-red-300"
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
                    >
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3">
<<<<<<< HEAD
            <Link to="/login" className="text-sm text-white/70 hover:text-white">
=======
            <Link to="/login" className="text-sm text-gray-400 hover:text-white">
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
              Sign in
            </Link>
            <Link
              to="/register"
<<<<<<< HEAD
              className="inline-flex items-center text-sm bg-white/20 hover:bg-white/30 text-white px-3 h-8 rounded-lg font-semibold transition-colors"
=======
              className="text-sm bg-green-600 hover:bg-green-700 text-white px-3 py-1.5 rounded-lg font-semibold transition-colors"
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
            >
              Register
            </Link>
          </div>
        )}
      </div>
    </header>
<<<<<<< HEAD
      {showIosModal && <IosInstallModal onClose={() => setShowIosModal(false)} />}
    </>
=======
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
  )
}
