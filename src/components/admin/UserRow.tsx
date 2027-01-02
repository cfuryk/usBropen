import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { UserProfile } from '@/types'
import { formatHandicap } from '@/lib/formatters'
import { ListItem, Toggle, Button, Dialog, DialogButton } from 'konsta/react'
import { colorMainRed } from '@/components/layout/css'

interface Props {
  user: UserProfile
  isSelf: boolean
  onToggleAdmin: (isAdmin: boolean) => void
  onToggleScramble: (scrambleAccess: boolean) => void
}

export function UserRow({ user, isSelf, onToggleAdmin, onToggleScramble }: Props) {
  const [showSelfWarning, setShowSelfWarning] = useState(false)

  function handleAdminToggle() {
    if (isSelf) { setShowSelfWarning(true); return }
    onToggleAdmin(!user.isAdmin)
  }

  const hcp = user.teeSheetHandicap != null ? formatHandicap(user.teeSheetHandicap) : '—'

  return (
    <>
      {/* Name / email / hcp row */}
      <ListItem
        title={
          <span className="text-sm font-medium">
            {user.displayName}
            {isSelf && <span className="text-xs ios:text-white/40 ml-1">(you)</span>}
          </span>
        }
        subtitle={
          <span className="text-xs ios:text-white/50">
            {user.email} · HCP: <span className="text-blue-500 font-medium">{hcp}</span>
          </span>
        }
        after={
          <div className="flex items-center gap-2">
            <Link
              to={`/golfer/${user.uid}`}
              className="text-xs font-semibold text-blue-500 ios:border ios:border-blue-500/40 rounded-lg px-2 py-1"
            >
              View Card
            </Link>
            <Button
              small
              outline={!user.isAdmin}
              rounded
              colors={user.isAdmin ? { fillBgIos: colorMainRed } : undefined}
              onClick={handleAdminToggle}
            >
              {user.isAdmin ? 'Remove Admin' : 'Make Admin'}
            </Button>
          </div>
        }
      />
      {/* Scramble access toggle row */}
      <ListItem
        title={<span className="text-sm">Summer Scramble Series</span>}
        after={
          <Toggle
            checked={user.scrambleAccess ?? false}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => onToggleScramble(e.target.checked)}
          />
        }
      />

      <Dialog opened={showSelfWarning} onBackdropClick={() => setShowSelfWarning(false)}
        title="Cannot remove your own admin">
        <p className="text-sm ios:text-white/60 px-4 pb-2">
          You cannot remove admin permissions from your own account. Ask another admin to do this.
        </p>
        <DialogButton onClick={() => setShowSelfWarning(false)}>OK</DialogButton>
      </Dialog>
    </>
  )
}
