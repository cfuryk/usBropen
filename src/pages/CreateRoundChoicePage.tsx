import { Card } from 'konsta/react';
import { useNavigate } from 'react-router-dom'

export function CreateRoundChoicePage() {
  const navigate = useNavigate()

  return (
    <>
      <Card
        outline
        header="Full Round"
        onClick={() => navigate('/rounds/new/full')}
      >
        Create a round on the TeeSheet, invite players, track live scoring hole-by-hole, and sign off on completion.
      </Card>
      <Card
        outline
        header="Enter Score"
        onClick={() => navigate('/rounds/new/score')}
      >
        Quickly log a completed round by entering your total score. Great for rounds already played.
      </Card>
    </>
  )
}
