import { Card } from 'konsta/react';
import { useNavigate } from 'react-router-dom'

const workspaces = [
  { label: 'Users', description: 'Manage user accounts and admin permissions', path: '/admin/users' },
  { label: 'Rounds', description: 'View and manage all active and pending rounds', path: '/admin/rounds' },
  { label: 'Events', description: 'View and manage all events', path: '/admin/events' },
  { label: 'Scores', description: 'Search, view, and edit all golfer scores', path: '/admin/scores' },
  { label: 'Bets', description: 'View and monitor all side bets across all rounds', path: '/admin/bets' },
  { label: 'Scramble Backfill', description: 'Assign tee data to completed scramble rounds', path: '/admin/scramble-backfill' },
]

export function AdminPage() {
  const navigate = useNavigate()

  return (
    <>
      {workspaces.map((w) => (
        <Card
          outline
          header={<p className="font-bold">{w.label}</p>}
          onClick={() => navigate(w.path)}
        >
          {w.description}
        </Card>
      ))}
    </>
  )
}



