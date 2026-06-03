import { Timestamp } from 'firebase/firestore'

<<<<<<< HEAD
/** Combine a "YYYY-MM-DD" date string and optional "HH:MM" time string into a local Date. */
export function dateTimeFromFields(dateStr: string, timeStr?: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number)
  if (timeStr) {
    const [h, min] = timeStr.split(':').map(Number)
    return new Date(y, m - 1, d, h, min)
  }
  return new Date(y, m - 1, d)
}

=======
/** Parse "YYYY-MM-DD" as local midnight to avoid UTC offset shifting the date back a day. */
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
export function localDateFromString(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function formatDate(ts: Timestamp | string | Date): string {
  const date = ts instanceof Timestamp ? ts.toDate() : new Date(ts)
  return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
}

export function formatDateTime(ts: Timestamp | string | Date): string {
  const date = ts instanceof Timestamp ? ts.toDate() : new Date(ts)
  return date.toLocaleString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

<<<<<<< HEAD
export function formatTime(ts: Timestamp | string | Date): string {
  const date = ts instanceof Timestamp ? ts.toDate() : new Date(ts)
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

=======
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
export function formatHandicap(h: number): string {
  if (h < 0) return `+${Math.abs(h).toFixed(1)}`
  return h.toFixed(1)
}

export function roundTypeLabel(type: string): string {
  const labels: Record<string, string> = {
    STROKE_GROSS: 'Stroke (Gross)',
    STROKE_NET: 'Stroke (Net)',
    BEST_BALL_GROSS: '2-Man Best Ball (Gross)',
    BEST_BALL_NET: '2-Man Best Ball (Net)',
    TWO_TEAM_STROKE_GROSS: 'Two Team Stroke (Gross)',
    TWO_TEAM_STROKE_NET: 'Two Team Stroke (Net)',
    TWO_TEAM_BB_MATCH_GROSS: 'Two Team BB Match (Gross)',
    TWO_TEAM_BB_MATCH_NET: 'Two Team BB Match (Net)',
    TWO_TEAM_BB_STROKE_GROSS: 'Two Team BB Stroke (Gross)',
    TWO_TEAM_BB_STROKE_NET: 'Two Team BB Stroke (Net)',
    SCRAMBLE_GROSS: 'Scramble',
  }
  return labels[type] ?? type
}
