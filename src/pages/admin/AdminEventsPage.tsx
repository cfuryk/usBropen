import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { eventService } from '@/services/eventService'
import { Spinner, Card, Button } from '@/components/ui'
import { EventCard } from '@/components/round/EventCard'
import type { GolfEvent } from '@/types'

function RemoveUnlinkedButton({ event }: { event: GolfEvent }) {
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<string | null>(null)

  async function handleConfirm() {
    setBusy(true)
    try {
      const removed = await eventService.removeUnlinkedMembers(event.eventId)
      setResult(removed.length === 0 ? 'No unlinked members found.' : `Removed ${removed.length} member${removed.length === 1 ? '' : 's'}.`)
    } finally {
      setBusy(false)
      setConfirming(false)
    }
  }

  if (result) return <p className="text-xs text-muted mt-1">{result}</p>

  if (confirming) {
    return (
      <div className="flex items-center gap-2 mt-1">
        <span className="text-xs text-muted">Remove all unlinked members?</span>
        <button
          type="button"
          onClick={handleConfirm}
          disabled={busy}
          className="text-xs font-semibold text-red-400 hover:text-red-300 disabled:opacity-50"
        >
          {busy ? 'Removing…' : 'Confirm'}
        </button>
        <button
          type="button"
          onClick={() => setConfirming(false)}
          className="text-xs text-muted hover:text-brand"
        >
          Cancel
        </button>
      </div>
    )
  }

  return (
    <button
      type="button"
      onClick={() => setConfirming(true)}
      className="text-xs font-semibold text-red-400 hover:text-red-300 mt-1 text-left"
    >
      Remove Unlinked Members
    </button>
  )
}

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
        <h2 className="text-xl font-bold text-brand">Admin Events</h2>
        <Button variant="primary" size="sm" onClick={() => navigate('/admin')}>Back</Button>
      </div>
      {loading ? (
        <div className="flex justify-center py-12"><Spinner /></div>
      ) : events.length === 0 ? (
        <Card className="p-6 text-center">
          <p className="text-muted">No events found.</p>
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          {events.map((e) => (
            <div key={e.eventId} className="flex flex-col">
              <EventCard event={e} />
              <div className="px-1">
                <RemoveUnlinkedButton event={e} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
