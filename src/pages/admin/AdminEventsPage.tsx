import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
<<<<<<< HEAD
import { eventService } from '@/services/eventService'
import { Spinner, Card, Button } from '@/components/ui'
import { EventCard } from '@/components/round/EventCard'
import type { GolfEvent } from '@/types'

=======
import { Link } from 'react-router-dom'
import { eventService } from '@/services/eventService'
import { Spinner, Card, Button, Badge } from '@/components/ui'
import { formatDate } from '@/lib/formatters'
import type { GolfEvent } from '@/types'

const statusVariant = { upcoming: 'yellow', active: 'green', completed: 'gray' } as const
const statusLabel = { upcoming: 'Upcoming', active: 'Active', completed: 'Completed' } as const

>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
export function AdminEventsPage() {
  const navigate = useNavigate()
  const [events, setEvents] = useState<GolfEvent[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    return eventService.onAllEventsSnapshot((e) => {
      setEvents(e)
      setLoading(false)
    })
  }, [])

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
<<<<<<< HEAD
        <h2 className="text-xl font-bold text-brand">Admin Events</h2>
=======
        <h2 className="text-xl font-bold text-white">Admin Events</h2>
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
        <Button variant="primary" size="sm" onClick={() => navigate('/admin')}>Back</Button>
      </div>
      {loading ? (
        <div className="flex justify-center py-12"><Spinner /></div>
      ) : events.length === 0 ? (
        <Card className="p-6 text-center">
<<<<<<< HEAD
          <p className="text-muted">No events found.</p>
=======
          <p className="text-gray-400">No events found.</p>
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          {events.map((e) => (
<<<<<<< HEAD
            <EventCard key={e.eventId} event={e} />
=======
            <Link key={e.eventId} to={`/events/${e.eventId}`} className="block">
              <Card className="p-4 hover:border-gray-500 transition-colors">
                <div className="flex items-start justify-between mb-1">
                  <div className="min-w-0 flex-1 mr-3">
                    <p className="font-semibold text-white truncate">{e.name}</p>
                    {e.description && <p className="text-sm text-gray-400 truncate">{e.description}</p>}
                  </div>
                  <Badge label={statusLabel[e.status]} variant={statusVariant[e.status]} />
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-xs text-gray-500">{formatDate(e.date)}</span>
                  <Badge label={e.type === 'single_round' ? 'Single Round' : 'Multi Round'} variant="gray" />
                  {e.isPrivate && <Badge label="Private" variant="purple" />}
                  <Badge label={`${e.memberIds?.length ?? 0} members`} variant="gray" />
                </div>
              </Card>
            </Link>
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
          ))}
        </div>
      )}
    </div>
  )
}
