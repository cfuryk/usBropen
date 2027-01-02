import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { createPortal } from 'react-dom'
import { useAuth } from '@/hooks/useAuth'
import { userService } from '@/services/userService'
import type { UserProfile } from '@/types'
import { Spinner } from '@/components/ui'
import { formatHandicap } from '@/lib/formatters'
import { Card, Toggle, Button, Dialog, DialogButton } from 'konsta/react'

export function AdminUsersPage() {
  const { currentUser } = useAuth()
  const navigate = useNavigate()
  const [users, setUsers] = useState<UserProfile[]>([])
  const [loading, setLoading] = useState(true)
  const [selfWarning, setSelfWarning] = useState(false)

  useEffect(() => {
    userService.listAllUsers().then((u) => {
      setUsers(u.sort((a, b) => a.displayName.localeCompare(b.displayName)))
      setLoading(false)
    })
  }, [])

  async function handleToggleAdmin(uid: string, isAdmin: boolean) {
    if (uid === currentUser?.uid) { setSelfWarning(true); return }
    await userService.setAdmin(uid, isAdmin)
    setUsers((prev) => prev.map((u) => u.uid === uid ? { ...u, isAdmin } : u))
  }

  async function handleToggleScramble(uid: string, scrambleAccess: boolean) {
    await userService.setScrambleAccess(uid, scrambleAccess)
    setUsers((prev) => prev.map((u) => u.uid === uid ? { ...u, scrambleAccess } : u))
  }

  return (
    <div className="flex flex-col">
      {loading ? (
        <div className="flex items-center justify-center pt-8"><Spinner /></div>
      ) : (
        <>
          <Button rounded onClick={() => navigate('/admin')}>Back</Button>
          {users.map((user) => {
            const isSelf = user.uid === currentUser?.uid
            const usbId = user.uid ? `USBO-${user.uid.slice(-6).toUpperCase()}` : '—'
            return (
              <Card outline
                key={user.uid ?? user.email}
              >
                <p className="font-bold text-base">
                  {user.displayName}
                  {isSelf && <span className="text-xs font-normal opacity-40 ml-1">(you)</span>}
                </p>
                <p className="text-sm opacity-40">{usbId}</p>
                <p className="text-sm opacity-50 mt-0.5">{user.email}</p>
                <p className="text-sm mt-0.5">
                  HCP: <span className="font-semibold">
                    {user.teeSheetHandicap != null ? formatHandicap(user.teeSheetHandicap) : '—'}
                  </span>
                </p>
                <div className="flex flex-col gap-3 mt-3 pt-3 border-t ios:border-white/10">
                  <Button rounded small onClick={() => navigate(`/golfer/${user.uid}`)}>
                    View Handicap Card
                  </Button>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-xs opacity-50">Admin</span>
                      <Toggle
                        checked={user.isAdmin ?? false}
                        onChange={() => handleToggleAdmin(user.uid, !user.isAdmin)}
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs opacity-50">Scramble</span>
                      <Toggle
                        checked={user.scrambleAccess ?? false}
                        onChange={() => handleToggleScramble(user.uid, !(user.scrambleAccess ?? false))}
                      />
                    </div>
                  </div>
                </div>
              </Card>
            )
          })}
        </>
      )}

      {createPortal(
        <Dialog
          opened={selfWarning}
          onBackdropClick={() => setSelfWarning(false)}
          title="Cannot remove your own admin"
          content="You cannot remove admin permissions from your own account. Ask another admin to do this."
          buttons={<DialogButton onClick={() => setSelfWarning(false)}>OK</DialogButton>}
        />,
        document.getElementById('root')!
      )}
    </div>
  )
}
