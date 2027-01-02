import { USBropenCard } from '@/components/ui/Card';
import { useNavigate } from 'react-router-dom'

const workspaces = [
  { label: 'Users', description: 'Manage user accounts and admin permissions', path: '/admin/users' },
  { label: 'Rounds', description: 'View and manage all active and pending rounds', path: '/admin/rounds' },
  { label: 'Events', description: 'View and manage all events', path: '/admin/events' },
  { label: 'Scores', description: 'Search, view, and edit all golfer scores', path: '/admin/scores' },
  { label: 'Bets', description: 'View and monitor all side bets across all rounds', path: '/admin/bets' },
  { label: 'Scramble Backfill', description: 'Assign tee data to completed scramble rounds', path: '/admin/scramble-backfill' },
  { label: 'Courses', description: 'Manage courses, merge duplicates, and link to API data', path: '/admin/link-courses' },
]

export function AdminPage() {
  const navigate = useNavigate()

  return (
    <>
      {workspaces.map((w) => (
        <USBropenCard
          header={w.label}
          body={w.description}
          onClick={() => navigate(w.path)}
        />
      ))}
    </>
  )
}



