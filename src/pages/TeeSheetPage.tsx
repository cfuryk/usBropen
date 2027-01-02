import { useState, useEffect } from 'react'
import { useAuth } from "@/hooks/useAuth";
import { USBROPEN_EVENT_ID } from "@/config/usbropen";
import { Button, Card } from 'konsta/react';
import { useNavigate } from 'react-router-dom'
import { Spinner, Chip } from "@/components/ui";
import { USBropenCard } from "@/components/ui/Card";
import { colorMainWhite } from "@/components/layout/css";
import { collection, query, where, getDocs, onSnapshot } from 'firebase/firestore'
import { db } from '@/config/firebase'
import type { Round } from '@/types'

function useActiveRound(uid: string | null): { round: Round; groupId: string } | null {
  const [result, setResult] = useState<{ round: Round; groupId: string } | null>(null)

  useEffect(() => {
    if (!uid) { setResult(null); return }

    const q = query(
      collection(db, 'rounds'),
      where('memberIds', 'array-contains', uid),
      where('status', '==', 'active'),
    )

    const unsub = onSnapshot(q, async (roundSnap) => {
      if (roundSnap.empty) { setResult(null); return }

      const rounds = roundSnap.docs
        .map(d => ({ roundId: d.id, ...d.data() }) as Round)
        .sort((a, b) => b.date.seconds - a.date.seconds)
      const round = rounds[0]

      const groupSnap = await getDocs(query(
        collection(db, 'rounds', round.roundId, 'groups'),
        where('golferIds', 'array-contains', uid),
      ))
      if (groupSnap.empty) { setResult(null); return }

      setResult({ round, groupId: groupSnap.docs[0].id })
    })

    return unsub
  }, [uid])

  return result
}

export function TeeSheetPage() {
  const navigate = useNavigate();
  const { loading: authLoading, currentUser } = useAuth();
  const activeRound = useActiveRound(currentUser?.uid ?? null)

  if (authLoading) {
    return (
      <Spinner/>
    );
  }

  return (
    <>
      {/* US BROPEN EVENT CARD */}
      <Card
        outline
        onClick={() => navigate(`/events/${USBROPEN_EVENT_ID}`)}
        footer={
          <div className="flex justify-around w-full">
            <Chip label="April 8-11" color={colorMainWhite} />
            <Chip label="6 Rounds" color={colorMainWhite} />
          </div>
        }
      >
        <div
          className="ios:-mx-4 ios:-mt-4 h-32 p-4 flex items-end text-white ios:font-bold bg-cover bg-center material:rounded-xl mb-4 material:text-[22px]"
          style={{
            backgroundImage:
            'url(/images/events/pinehurst.jpg)',
          }}
        >
        </div>
        <img
          src="/images/events/2027_Dark.png"
          alt="US BROPEN 2027"
          className="h-36 w-auto object-contain"
        />
      </Card>

      {/* ROUND IN PROGRESS */}
      {activeRound && (
        <Card outline
          >
            <p className="font-bold truncate">{activeRound.round.courseName}</p>
            <p style={{marginBottom:"10px"}}>
              {activeRound.round.date.toDate().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
            </p>
                          <Button
                small
                rounded
                onClick={() => navigate(`/rounds/${activeRound.round.roundId}/groups/${activeRound.groupId}/scorecard`)}
              >
                Continue
              </Button>
        </Card>
      )}

      {/* AD-HOC ROUND AND SCORES */}
      {/*<Card
        outline
        header="Track Your Handicap"
        footer={
        <Button
        rounded
        onClick={() => navigate("/rounds/new")}
        >
          Play Round or Enter Score
        </Button>
        }
      >
            We use handicap index to build the balanced teams for our matches.
            For those that do not have a GHIN (handicap index), the US Bropen
            app enables you to use an electronic scorecard to track your rounds
            leading up to the trip, to get a handicap.
      </Card>*/}
      <USBropenCard
        body="Use the US Bropen app to track your scores and get a handicap index."
        footer={
          <Button
            rounded
            onClick={() => navigate("/rounds/new")}
            >
              Play Single Round
          </Button>
        }
      />
    </>
  );
}
