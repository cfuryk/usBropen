import { USBropenCard } from '@/components/ui/Card';
import { useNavigate } from 'react-router-dom'

export function CreateRoundChoicePage() {
  const navigate = useNavigate()

  return (
    <>
    <USBropenCard
      header="Full Round"
      body="Create a round on the TeeSheet, invite players, track live scoring hole-by-hole, and sign off on completion."
      onClick={() => navigate('/rounds/new/full')}
    />
    <USBropenCard
      header="Enter Score"
      body="Quickly log a completed round by entering your total score. Great for rounds already played."
      onClick={() => navigate('/rounds/new/score')}
    />
    </>
  )
}