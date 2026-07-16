import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { UserProfile } from '@/types'
import { Button } from '@/components/ui'
import { formatHandicap } from '@/lib/formatters'

interface Props {
  user: UserProfile
  isSelf: boolean
  onToggleAdmin: (isAdmin: boolean) => void
  onToggleScramble: (scrambleAccess: boolean) => void
}

export function UserRow({ user, isSelf, onToggleAdmin, onToggleScramble }: Props) {
  const [showSelfWarning, setShowSelfWarning] = useState(false)

  function handleClick() {
    if (isSelf) {
      setShowSelfWarning(true)
      return
    }
    onToggleAdmin(!user.isAdmin)
  }

  return (
    <>
      <div className="flex flex-col px-4 py-3 border-b border-card-border last:border-0 gap-2">
        <div className="flex items-center justify-between">
          <div>
            <p className="font-medium text-brand">
              {user.displayName} {isSelf && <span className="text-xs text-muted">(you)</span>}
            </p>
            <p className="text-xs text-muted">{user.email}</p>
            <p className="text-xs text-muted">
              HCP: <span className="text-brand font-medium">
                {user.teeSheetHandicap != null ? formatHandicap(user.teeSheetHandicap) : '-'}
              </span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to={`/golfer/${user.uid}`}
              className="inline-flex items-center px-2 h-7 rounded-lg border border-card-border text-xs font-semibold text-brand hover:bg-card-bg transition-colors"
            >
              View Card
            </Link>
            <Button
              variant={user.isAdmin ? 'danger' : 'secondary'}
              size="sm"
              onClick={handleClick}
            >
              {user.isAdmin ? 'Remove Admin' : 'Make Admin'}
            </Button>
          </div>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted">Summer Scramble Series</span>
          <button
            onClick={() => onToggleScramble(!(user.scrambleAccess ?? false))}
            className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
              user.scrambleAccess ? 'bg-brand' : 'bg-card-border'
            }`}
          >
            <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
              user.scrambleAccess ? 'translate-x-4.5' : 'translate-x-0.5'
            }`} />
          </button>
        </div>
      </div>

      {showSelfWarning && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
          <div className="bg-card-bg border border-card-border rounded-xl p-6 max-w-sm w-full flex flex-col gap-4">
            <p className="text-brand font-semibold">Cannot remove your own admin</p>
            <p className="text-sm text-muted">You cannot remove admin permissions from your own account. Ask another admin to do this.</p>
            <Button onClick={() => setShowSelfWarning(false)}>OK</Button>
          </div>
        </div>
      )}
    </>
  )
}
