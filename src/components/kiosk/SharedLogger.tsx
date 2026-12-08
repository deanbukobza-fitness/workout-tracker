import { redirect } from 'next/navigation'
import { findLoggerAthlete, loadLoggerData } from '@/lib/logger-data'
import KeyExerciseLogger from '@/components/logging/KeyExerciseLogger'

interface Props {
  athleteId: string
  exerciseId: string
  backHref: string
  finishHref: string
  // Where to go when the athlete or the exercise can't be used
  missingAthleteHref: string
  autoReturnSeconds?: number
}

// The key-exercise logger as its own page - used by the phone (QR) flow and
// the kiosk's direct links. The kiosk itself loads the same data through
// /api/kiosk/athletes/[id]/today, without leaving its screen.
export default async function SharedLogger({
  athleteId,
  exerciseId,
  backHref,
  finishHref,
  missingAthleteHref,
  autoReturnSeconds,
}: Props) {
  const athlete = await findLoggerAthlete(athleteId)
  if (!athlete) redirect(missingAthleteHref)
  const data = await loadLoggerData(athlete, exerciseId)
  if (!data) redirect(backHref)

  return (
    <KeyExerciseLogger
      {...data}
      start={{ exerciseId, athleteId, resumeToday: true }}
      backHref={backHref}
      finishHref={finishHref}
      autoReturnSeconds={autoReturnSeconds}
    />
  )
}
