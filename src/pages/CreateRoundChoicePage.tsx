import { useNavigate } from 'react-router-dom'
<<<<<<< HEAD
=======
import { Card } from '@/components/ui'
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df

export function CreateRoundChoicePage() {
  const navigate = useNavigate()

  return (
    <div className="flex flex-col gap-4">
<<<<<<< HEAD
      <h2 className="text-xl font-bold text-brand">Create Round</h2>
      <p className="text-muted text-sm">How would you like to record this round?</p>

      <button
        type="button"
        onClick={() => navigate('/rounds/new/full')}
        className="w-full bg-brand hover:bg-brand-hover text-white rounded-xl px-5 py-4 text-left transition-colors"
      >
        <p className="font-bold text-lg mb-1">Full Round</p>
        <p className="text-sm text-white/70">
          Create a round on the TeeSheet, invite players, track live scoring hole-by-hole, and sign off on completion.
        </p>
      </button>

      <button
        type="button"
        onClick={() => navigate('/rounds/new/score')}
        className="w-full bg-brand hover:bg-brand-hover text-white rounded-xl px-5 py-4 text-left transition-colors"
      >
        <p className="font-bold text-lg mb-1">Enter Score</p>
        <p className="text-sm text-white/70">
          Quickly log a completed round by entering your total score. Great for rounds already played.
        </p>
=======
      <h2 className="text-xl font-bold text-white">Create Round</h2>
      <p className="text-gray-400 text-sm">How would you like to record this round?</p>

      <button type="button" onClick={() => navigate('/rounds/new/full')} className="w-full text-left">
        <Card className="p-5 hover:border-green-600 transition-colors">
          <p className="font-bold text-white text-lg mb-1">Full Round</p>
          <p className="text-sm text-gray-400">
            Create a round on the TeeSheet, invite players, track live scoring hole-by-hole, and sign off on completion.
          </p>
        </Card>
      </button>

      <button type="button" onClick={() => navigate('/rounds/new/score')} className="w-full text-left">
        <Card className="p-5 hover:border-green-600 transition-colors">
          <p className="font-bold text-white text-lg mb-1">Enter Score</p>
          <p className="text-sm text-gray-400">
            Quickly log a completed round by entering your total score. Great for rounds already played.
          </p>
        </Card>
>>>>>>> 889f3299339cda4a84f777fd435712cfbf4c18df
      </button>
    </div>
  )
}
