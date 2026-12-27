import { useState, useEffect } from 'react'
import { collection, query, where, getDocs } from 'firebase/firestore'
import { db } from '@/config/firebase'
import { useMyScores } from '@/hooks/useMyScores'
import { useAuth } from '@/hooks/useAuth'
import { Spinner } from '@/components/ui'
import { formatDate, formatHandicap } from '@/lib/formatters'
import { Card, Button } from 'konsta/react'
import { useNavigate } from 'react-router-dom'

function useScorecardLink(roundId: string | null, uid: string | undefined) {
  const [link, setLink] = useState<string | null>(null)
  useEffect(() => {
    if (!roundId || !uid) return
    getDocs(query(collection(db, 'rounds', roundId, 'groups'), where('golferIds', 'array-contains', uid)))
      .then((snap) => {
        if (!snap.empty) setLink(`/rounds/${roundId}/groups/${snap.docs[0].id}/sign`)
      })
      .catch(() => {})
  }, [roundId, uid])
  return link
}

function ScorecardLink({ roundId, uid }: { roundId: string; uid: string }) {
  const link = useScorecardLink(roundId, uid)
  const navigate = useNavigate()
  if (!link) return null
  return (
    <Button rounded onClick={() => navigate(link)}>
      View Scorecard
    </Button>
  )
}

export function MyScoresPage() {
  const { scores, loading } = useMyScores()
  const { currentUser, userProfile } = useAuth()

  return (
    <div className="flex flex-col">
      {loading ? (
        <div className="flex items-center justify-center pt-8">
          <Spinner />
        </div>
      ) : scores.length === 0 ? (
        <Card>
          <p className="text-center py-4">No scores recorded yet.</p>
        </Card>
      ) : (
        <>
          {scores.map((s) => (
            <Card outline key={s.scoreId}
            header={<div className="flex items-start justify-between mb-3">
              <p className="font-bold truncate">{s.courseName}</p>
              <p className="font-bold">{s.grossScore}</p>
            </div>}
            footer={
              s.source === 'full' && s.roundId && currentUser && (
                <ScorecardLink roundId={s.roundId} uid={currentUser.uid} />
              )
            }
            >
              <div className="flex items-start justify-between mb-3">
                <div>
                  Tees: {s.teeName}<br/>
                  Date: {formatDate(s.date)}<br/>
                </div>
                <div>
                  <p className="opacity-50">
                    Differential: <span className="opacity-100 font-medium">{formatHandicap(s.differential)}</span>
                  </p>
                  {s.netScore != null
                    ? <span className="opacity-50">Net: {s.netScore}</span>
                    : userProfile?.teeSheetHandicap != null
                      ? <span className="opacity-50">Net: ~{s.grossScore - Math.round(userProfile.teeSheetHandicap)}</span>
                      : null
                  }
                </div>
                </div>
            </Card>
          ))}
        </>
      )}
    </div>
  )
}
